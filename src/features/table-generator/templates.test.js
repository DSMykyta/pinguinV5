/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR TEMPLATE TESTS                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Двомовні шаблони складу.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: getTemplateEntries(), translateTemplateName().                                                                 ║
 * ║ ПРИНЦИП: Точний порядок legacy, без DOM або стану.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTableModel } from './model.js';
import { getTemplateEntries, getLabelTranslationSegments } from './templates.js';

test('Russian lists match approved nutrition hierarchy', () => {
  const expected = {"nutrition":["Калории","Жиры","- насыщенные","- транс-жиры","Холестерин","Углеводы","- сахар","Пищевые волокна","Белок","Соль"],"vitamins":["Витамин A","Витамин C","Витамин D","Витамин E","Витамин K","Витамин B1","Витамин B2","Витамин B3","Витамин B5","Витамин B6","Витамин B7","Витамин B9","Витамин B12"],"aminos":["Аланин","Аргинин","Аспарагин","Аспарагиновая кислота","Цистеин","Глутамин","Глутаминовая кислота","Глицин","Гистидин","Изолейцин","Лейцин","Лизин","Метионин","Фенилаланин","Пролин","Серин","Треонин","Триптофан","Тирозин","Валин"]};
  for (const [type, names] of Object.entries(expected)) {
    assert.deepEqual(getTemplateEntries(type, 'ru'), names.map(name => ({ name, isTemplate: true })));
    const added = createTableModel().addTemplate(type);
    assert.deepEqual(added.map(row => row.name), names);
    assert.equal(added.every(row => row.value === '' && row.kind === 'data' && row.isTemplate), true);
  }
});
test('block formats and existing separator reuse', () => {
  const model = createTableModel();
  const gap = model.addEntry({ kind: 'separator' });
  const added = model.addTemplate('ingredients');
  assert.equal(added.length, 2);
  assert.equal(added[0].name, 'Ингредиенты');
  assert.equal(added[0].kind, 'header');
  assert.equal(added[0].layout, 'single');
  assert.equal(added[1].inputMode, 'field');
  assert.equal(added[1].layout, 'single');
  assert.equal(model.getSnapshot().entries[1].id, gap.id);
  const warning = model.addTemplate('warning');
  assert.equal(warning[0].kind, 'separator');
  assert.equal(warning[1].bold, true);
  assert.equal(warning[1].inputMode, 'field');
  assert.equal(warning[1].name, '');
  const composition = model.addTemplate('composition');
  assert.equal(composition[1].bold, true);
  assert.equal(composition[1].name, 'Состав может незначительно отличаться в зависимости от вкуса');
});
test('both languages, exact names and values survive changes and restore', () => {
  const model = createTableModel();
  model.setLanguage('ua');
  const nutrition = model.addTemplate('nutrition');
  const vitamins = model.addTemplate('vitamins');
  const aminos = model.addTemplate('aminos');
  const ingredients = model.addTemplate('ingredients');
  const composition = model.addTemplate('composition');
  assert.deepEqual([nutrition.length, vitamins.length, aminos.length], [10, 13, 20]);
  assert.equal(nutrition[0].name, 'Калорії');
  assert.equal(vitamins[0].name, 'Вітамін A');
  assert.equal(aminos[0].name, 'Аланін');
  assert.equal(ingredients[1].name, 'Інгредієнти');
  assert.equal(composition[1].name, 'Склад може незначно відрізнятися залежно від смаку');
  model.updateEntry(nutrition[0].id, { value: '0' });
  model.updateEntry(nutrition[1].id, { name: 'Моя назва' });
  model.updateEntry(ingredients[2].id, { name: 'Целюлоза' });
  const manual = model.addEntry({ name: 'Білок' });
  const before = model.getSnapshot();
  const restored = createTableModel();
  restored.restore(before);
  restored.setLanguage('ru');
  const byId = id => restored.getSnapshot().entries.find(row => row.id === id);
  assert.equal(byId(nutrition[0].id).name, 'Калории');
  assert.equal(byId(nutrition[0].id).value, '0');
  assert.equal(byId(nutrition[1].id).name, 'Моя назва');
  assert.equal(byId(vitamins[0].id).name, 'Витамин A');
  assert.equal(byId(aminos[0].id).name, 'Аланин');
  assert.equal(byId(ingredients[1].id).name, 'Ингредиенты');
  assert.equal(byId(ingredients[2].id).name, 'Целюлоза');
  assert.equal(byId(composition[1].id).name, 'Состав может незначительно отличаться в зависимости от вкуса');
  assert.equal(byId(manual.id).name, 'Белок');
  restored.setLanguage('ua');
  const after=restored.getSnapshot();
  assert.deepEqual(after.entries,before.entries);
  assert.equal(after.language,before.language);
  assert.deepEqual(after.nameSources,[{id:ingredients[2].id,lang:'ua',text:'Целюлоза',scope:'ingredient'}]);
});

test('hyphen prefixes have no leading space in either language, including restored drafts', () => {
  for (const language of ['ua', 'ru']) {
    const model = createTableModel();
    model.setLanguage(language);
    const rows = model.addTemplate('nutrition');
    const stock = rows.filter(row => row.name.startsWith('- '));
    const fiber = rows.find(row => /волокна/u.test(row.name));
    assert.ok(fiber && !fiber.name.startsWith('-'));
    assert.equal(stock.length, 3);
    model.updateEntry(stock[0].id, { value: '0' });
    const manual = model.addEntry({ name: ' - сахар' });
    const edited = model.addEntry({ name: ' - моя назва', isTemplate: true });
    const expected = model.getSnapshot();
    const old = model.getSnapshot();
    old.entries.find(row => row.id === fiber.id).name = language === 'ua' ? ' - харчові волокна' : '- пищевые волокна';
    old.entries.forEach(row => { if (stock.some(s => s.id === row.id)) row.name = ' ' + row.name; });
    const restored = createTableModel();
    restored.restore(old);
    assert.deepEqual(restored.getSnapshot(), expected);
    restored.setLanguage(language === 'ua' ? 'ru' : 'ua');
    const after = restored.getSnapshot().entries;
    assert.equal(after.filter(row => row.name.startsWith('- ')).length, 4);
    assert.equal(after.find(row => row.id === stock[0].id).value, '0');
    assert.equal(after.find(row => row.id === manual.id).name, language === 'ua' ? '- сахар' : '- цукор');
    assert.equal(after.find(row => row.id === edited.id).name, edited.name);
  }
});


test('optional polyols translate in both directions without changing the default nutrition template', () => {
  const model = createTableModel();
  model.setLanguage('ua');
  const manual = model.addEntry({ name: '- поліоли', value: '4.6 г' });
  const imported = model.addEntry({ name: '- поліоли', value: '0 г', isTemplate: true, preserveSource: true });
  const custom = model.addEntry({ name: 'Поліоли (мальтитол)', value: '2 г' });
  const text = model.addEntry({ name: '- поліоли', layout: 'single' });
  const byId = id => model.getSnapshot().entries.find(row => row.id === id);
  model.setLanguage('ru');
  assert.equal(byId(manual.id).name, '- полиолы');
  assert.equal(byId(imported.id).name, '- полиолы');
  assert.equal(byId(manual.id).value, '4.6 г');
  assert.equal(byId(custom.id).name, custom.name);
  assert.equal(byId(text.id).name, text.name);
  model.setLanguage('ua');
  assert.equal(byId(manual.id).name, '- поліоли');
  assert.equal(byId(imported.id).name, '- поліоли');
  assert.equal(getTemplateEntries('nutrition', 'ua').length, 10);
});

test('mixed-language fat labels translate regardless of template origin, without changing amounts or custom text', () => {
  const model = createTableModel();
  model.setLanguage('ua');
  const manual = model.addEntry({ name: 'Жиры', value: '7.45 г' });
  const imported = model.addEntry({ name: 'Жиры', value: '0 г', isTemplate: true, preserveSource: true });
  const template = model.addEntry({ name: 'Жири', value: '2 г', isTemplate: true });
  const alias = model.addEntry({ name: 'total fat', value: '1 г' });
  const custom = model.addEntry({ name: 'Жири (рослинні)', value: '3 г' });
  const ingredients = model.addEntry({ name: 'Жири', layout: 'single' });
  const restored = createTableModel();
  restored.restore(model.getSnapshot());
  const byId = id => restored.getSnapshot().entries.find(row => row.id === id);
  for (const [language, expected] of [['ru', 'Жиры'], ['ua', 'Жири'], ['ru', 'Жиры']]) {
    restored.setLanguage(language);
    for (const row of [manual, imported, template, alias]) {
      assert.deepEqual(byId(row.id), { ...row, name: expected });
    }
    assert.deepEqual(byId(custom.id), custom);
    assert.deepEqual(byId(ingredients.id), ingredients);
  }
});

test('unrecognized spelling of a two-column amino label is diagnostic; known template is not',()=>{
  assert.deepEqual(getLabelTranslationSegments('Tyrosine','en'),[]);
  const segments=getLabelTranslationSegments('Тирозін','en');
  assert.equal(segments.map(p=>p.source).join(''),'Тирозін');
  assert.ok(segments.some(p=>p.status==='unknown'));
  assert.deepEqual(getLabelTranslationSegments('Тирозин','ua'),[]);
});
