/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE MAGIC TESTS                                     ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє імпорт етикеток, чернетку й експорт.           ║
 * ║ ЗАЛЕЖНОСТІ: Node Test, Magic Parser, Table Model, Table Export.       ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                         ║
 * ║ ПРИНЦИП: Формати виробників покриті незалежно від верстки сайтів.      ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMagicSource } from './magic-parser.js';
import { createTableModel } from './model.js';
import { getTableResult } from './export.js';

test('uses the labeled per-serving column and keeps group order in an OstroVit-style TSV', () => {
  const result = parseMagicSource([
    'Пищевая ценность',
    'Вес нетто продукта: 400 г',
    'Объем порции: 10 г',
    'Ативные ингредиенты\tНа 100 г\tНа 1 порцию',
    'L-лейцин\t20 000 мг\t2 000 мг',
    'EAA SUPPORT\t\t',
    'L-аргинин\t2 700 мг\t270 мг',
  ].join('\n'));
  assert.equal(result.choseServing, true);
  assert.deepEqual(result.rows.map(({ fields, hints }) => [fields.name, fields.value, fields.kind, hints]), [
    ['Пищевая ценность', '10 г', 'header', []],
    ['L-лейцин', '2 000 мг', undefined, ['EAA']],
    ['EAA SUPPORT', undefined, 'subheader', []],
    ['L-аргинин', '270 мг', undefined, []],
  ]);
});

test('matches a sized BioTech-style column to the serving in Markdown', () => {
  const { rows } = parseMagicSource([
    'Розмір порції:',
    '1 мірна ложка (25 г)',
    '| Nutrition Declaration | 100 g | RI** (100 g) | 25 g |',
    '| --- | --- | --- | --- |',
    '| Energy | 1590 kJ / 375 kcal | 19% | 398 kJ / 94 kcal |',
  ].join('\n'), 'ua');
  assert.deepEqual(rows.map(({ fields }) => [fields.name, fields.value]), [
    ['Харчова цінність', '1 мірна ложка (25 г)'],
    ['Energy', '398 kJ / 94 kcal'],
  ]);
});

test('keeps percentages inside names and ingredients, while excluding the labeled Daily Value column', () => {
  const { rows } = parseMagicSource([
    'Supplement Facts',
    'Serving size: 1 Veg Capsule',
    'Description\tAmount per Serving\t% Daily Value',
    'Vitamin A (95% as Retinyl Palmitate)\t1,500 mcg\t167%',
    'Vitamin D (as Ergocalciferol)\t10 mcg (400 IU)\t50%',
    'Folate\t680 mcg DFE (400 mcg folic acid)\t170%',
    '†Daily Value not established.',
    'Other ingredients: rice flour, oil 0,2%',
    'Warning: see label.',
  ].join('\n'));
  assert.equal(rows[1].fields.name, 'Vitamin A (95% as Retinyl Palmitate)');
  assert.equal(rows[1].fields.value, '1,500 mcg');
  assert.deepEqual(rows[2].hints, ['D2 · ергокальциферол']);
  assert.equal(rows[3].review, false);
  assert.equal(rows[3].fields.value, '680 mcg DFE (400 mcg folic acid)');
  assert.ok(rows.some(({ fields }) => fields.name === 'rice flour, oil 0,2%'));
  assert.ok(rows.some(({ fields }) => fields.name === 'Warning: see label.'));
  assert.ok(rows.every(({ fields }) => !fields.name?.includes('Daily Value')));
});

test('retains unfamiliar values, units, decimal punctuation and unresolved columns for review', () => {
  const { rows } = parseMagicSource([
    'Пептиди 10–20 mg',
    'Вітамін D3',
    '≤ 5,25 мкг (210 IU)',
    'Enzyme 2 500 HUT/400 мг',
    'Bacteria 5 × 10^9 CFU†',
    'Білок 25 г 50%',
    'Невідомий інгредієнт\t2 000 mg\t100 mg',
    'Unknown 999 local-unit',
  ].join('\n'), 'ua');
  assert.deepEqual(rows.map(({ fields, review }) => [fields.name, fields.value, review]), [
    ['Пептиди', '10–20 mg', false],
    ['Вітамін D3', '≤ 5,25 мкг (210 IU)', false],
    ['Enzyme', '2 500 HUT/400 мг', false],
    ['Bacteria', '5 × 10^9 CFU†', false],
    ['Білок', '25 г 50%', true],
    ['Невідомий інгредієнт', '2 000 mg · 100 mg', true],
    ['Unknown 999 local-unit', '', true],
  ]);
});

test('reassembles flattened columns only where the values match identified headers', () => {
  const { rows } = parseMagicSource([
    'Serving size: 10 g',
    'Active ingredients Per 100 g Per serving % Daily Value',
    'L-leucine',
    '20 000 mg',
    '2 000 mg',
    '†',
    'L-valine 10 000 mg 1 000 mg 25%',
    'Unlabeled comparison\t42 mg\t2%',
  ].join('\n'));
  assert.equal(rows[1].fields.value, '2 000 mg');
  assert.equal(rows[2].fields.value, '1 000 mg');
  assert.equal(rows[3].review, true);
  assert.match(rows[3].fields.value, /2%/);
});

test('imports atomically, keeps different servings separate, and round-trips punctuation in both exports', () => {
  const model = createTableModel();
  const initial = model.getSnapshot().entries[0];
  let changes = 0;
  model.subscribe(() => changes++);
  const importText = text => model.importEntries(parseMagicSource(text).rows.map(row => row.fields));
  importText('Serving size: 25 g\nVitamin A 1,500 mcg');
  importText('Serving size: 50 g\nVitamin A ≤ 0,250 мг');
  const snapshot = model.getSnapshot();
  assert.equal(changes, 2);
  assert.equal(snapshot.entries[0].id, initial.id);
  assert.deepEqual(snapshot.entries.map(row => row.kind), ['header', 'data', 'separator', 'header', 'data']);
  assert.equal(model.importEntries([{ kind: 'separator' }]), false);
  assert.deepEqual(model.getSnapshot(), snapshot);
  const restored = createTableModel();
  restored.restore(snapshot);
  const { html, br, errors } = getTableResult(restored.getSnapshot());
  assert.deepEqual(errors, []);
  for (const output of [html, br]) {
    assert.match(output, /1,500 mcg/);
    assert.match(output, /≤ 0,250 мг/);
  }
});

test('keeps one-gummy amounts distinct from the two daily-value columns on a Ukrainian label', () => {
  const serving = '1 жувальна таблетка (4–8 років), 2 жувальні таблетки (від 9 років)';
  const basis = 'Кількість в одній жувальній мармеладці';
  const folate = '306 мкг DFE (180 мкг фолієвої кислоти)';
  const source = [
    ['Поживна цінність', '', '', ''],
    ['Розмір порції: ' + serving, '', '', ''],
    ['Порцій в упаковці: 60, 30', '', '', ''],
    ['', basis, '% від добової норми на 1 жувальну мармеладку†', '% від добової норми на 2 жувальні таблетки†'],
    ['Калорії', '10', '', ''],
    ['Усього цукру', '1\u00a0г', '**', '**'],
    ['Містить 1\u00a0г доданого цукру', '', '2\u00a0%', '4\u00a0%'],
    ['Вітамін A (у вигляді ретинілпальмітату)', '325 мкг', '36%', '72%'],
    ['Вітамін E (у вигляді DL-альфа-токоферилацетату)', '9,5 мг', '63%', '127%'],
    ['Ніацин (у вигляді нікотинаміду)', '9 мг', '56%', '113%'],
    ['Фолат', folate, '77%', '153%'],
    ['* Відсоток від добової норми за умови споживання 2000 калорій на день.', '', '', ''],
  ].map(cells => cells.join('\t')).join('\n');

  const result = parseMagicSource(source, 'ua');
  const { rows } = result;
  assert.ok(rows.every(row => !row.review));
  assert.deepEqual(rows.map(({ fields }) => [fields.name, fields.value]), [
    ['Харчова цінність', serving],
    [basis, undefined],
    ['Калорії', '10'],
    ['- цукор', '1\u00a0г'],
    ['Доданий цукор', '1\u00a0г'],
    ['Вітамін A (у вигляді ретинілпальмітату)', '325 мкг'],
    ['Вітамін E (у вигляді DL-альфа-токоферилацетату)', '9,5 мг'],
    ['Ніацин (у вигляді нікотинаміду)', '9 мг'],
    ['Фолат', folate],
  ]);
  assert.deepEqual(rows.slice(-4).map(({ hints }) => hints), [
    ['A · ретиніл пальмітат'], ['E · ацетат токоферилу'], ['B3 · ніацинамід'], ['B9 · фолієва кислота'],
  ]);

  const model = createTableModel();
  model.setLanguage('ua');
  model.importEntries(rows.map(row => row.fields));
  const { html, br, errors } = getTableResult(model.getSnapshot());
  assert.deepEqual(errors, []);
  assert.match(html, /<th colspan="2">Кількість в одній жувальній мармеладці<\/th>/u);
  for (const output of [html, br]) {
    assert.match(output, /Доданий цукор/u);
    assert.doesNotMatch(output, /Порцій в упаковці|153%/u);
  }
});

test('leaves multiple genuine amount columns for review and extracts an explicitly embedded sugar value', () => {
  const result = parseMagicSource('Ingredient\tAmount in 1 gummy\tAmount in 2 gummies\t% Daily Value\nVitamin A\t325 mcg\t650 mcg\t72%');
  assert.equal(result.rows[0].review, true);
  assert.equal(result.rows[0].fields.value, 'Amount in 1 gummy: 325 mcg · Amount in 2 gummies: 650 mcg');
  const { rows } = parseMagicSource('Includes 0 g Added Sugars');
  assert.equal(rows[0].fields.name, 'Added Sugars');
  assert.equal(rows[0].fields.value, '0 g');
  assert.equal(rows[0].review, false);
});

test('aligns copied daily-value headings after the amount column when the heading lost its empty cells', () => {
  const daily = '% від добової норми на 1 жувальну мармеладку†\t% від добової норми на 2 жувальні таблетки†';
  const nutrients = [
    'Калорії\t10\t\t',
    'Усього вуглеводів\t3\u00a0г\t1\u00a0%\t2\u00a0%',
    'Усього цукру\t1\u00a0г\t**\t**',
    'Містить 1\u00a0г доданого цукру\t\t2\u00a0%\t4\u00a0%',
    'Вітамін A\t325\u00a0мкг\t36\u00a0%\t72\u00a0%',
  ];

  for (const prefix of ['', '\t', '\t\t']) {
    const { rows } = parseMagicSource(['Поживна цінність', 'Розмір порції: 1 жувальна таблетка',
      prefix + daily, ...nutrients].join('\n'), 'ua');
    assert.deepEqual(rows.map(({ fields, review }) => [fields.name, fields.value, review]), [
      ['Харчова цінність', '1 жувальна таблетка', false],
      ['Калорії', '10', false],
      ['Вуглеводи', '3\u00a0г', false],
      ['- цукор', '1\u00a0г', false],
      ['Доданий цукор', '1\u00a0г', false],
      ['Вітамін A', '325\u00a0мкг', false],
    ]);
  }
});

test('leaves daily-value columns unresolved when the source has an extra unlabeled amount', () => {
  const { rows } = parseMagicSource([
    '% Daily Value for 1 gummy\t% Daily Value for 2 gummies',
    'Vitamin A\t325 mcg\t650 mcg\t36%\t72%',
    'Vitamin B12\t1.4 mcg\t2.8 mcg\t58%\t117%',
  ].join('\n'));
  assert.deepEqual(rows.map(({ fields, review }) => [fields.value, review]), [
    ['325 mcg · 650 mcg · 36% · 72%', true],
    ['1.4 mcg · 2.8 mcg · 58% · 117%', true],
  ]);
});


test('Magic uses the existing template labels without changing quantities or merging distinct nutrients', () => {
  const source = [
    'Розмір порції: 1 жувальна таблетка',
    'Калорії 10',
    'Усього вуглеводів 2 г',
    'Усього цукру 1 г',
    'Містить 1 г доданого цукру',
    'Total Fat 0 г',
    'Saturated Fat 0 г',
    'Dietary Fiber 0 г',
    'Protein 0,25 г',
    'Sodium 5 мг',
    'Vitamin A (as Retinyl Palmitate) 325 мкг',
    'L-leucine 2 мг',
  ].join('\n');
  const result = parseMagicSource(source, 'ua');
  assert.deepEqual(result.rows.map(({fields}) => [fields.name, fields.value]), [
    ['Харчова цінність','1 жувальна таблетка'], ['Калорії','10'],
    ['Вуглеводи','2 г'], ['- цукор','1 г'], ['Доданий цукор','1 г'],
    ['Жири','0 г'], ['- насичені','0 г'], ['Харчові волокна','0 г'], ['Білок','0,25 г'],
    ['Sodium','5 мг'], ['Vitamin A (as Retinyl Palmitate)','325 мкг'], ['L-leucine','2 мг'],
  ]);
  const model = createTableModel({ languageSwitch: true });
  model.setLanguage('ua');
  model.importEntries(result.rows.map(row => row.fields));
  model.setLanguage('ru');
  const entries = model.getSnapshot().entries;
  assert.deepEqual(entries.slice(1,5).map(row => row.name), ['Калории','Углеводы','- сахар','Доданий цукор']);
  assert.equal(entries[8].value, '0,25 г');
  const raw = parseMagicSource(source, 'ua', { magicTemplateNormalization: false });
  assert.equal(raw.rows[2].fields.name, 'Усього вуглеводів');
  assert.equal(raw.rows[3].fields.name, 'Усього цукру');
  assert.equal(raw.rows[2].fields.isTemplate, undefined);
  assert.equal(raw.rows[2].fields.value, '2 г');
});


test('ingredient paragraphs use one shared template field and preserve paragraph breaks in export', () => {
  const paragraphs = ['Крохмальна патока, цукор, вода, пектин.', 'Не містить яєць, пшениці (глютену), молока.', 'Обробляється на підприємстві з продуктами, що містять рибу.'];
  const source = 'Інші інгредієнти\n' + paragraphs.join('\n\n') + '\n\nhttps://sport-atlet.ua/';
  const { rows } = parseMagicSource(source, 'ua');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].fields.name, 'Інгредієнти');
  assert.equal(rows[0].fields.layout, 'single');
  assert.equal(rows[1].fields.name, paragraphs.join('\n\n'));
  assert.equal(rows[1].fields.inputMode, 'field');
  assert.equal(rows[1].fields.layout, 'single');
  const model = createTableModel({ languageSwitch: true });
  model.setLanguage('ua');
  model.importEntries(rows.map(row => row.fields));
  const result = getTableResult(model.getSnapshot());
  for (const output of [result.html, result.br]) {
    assert.match(output, /пектин\.<br><br>Не містить/);
    assert.match(output, /молока\.<br><br>Обробляється/);
    assert.doesNotMatch(output, /sport-atlet/);
  }
  assert.equal(parseMagicSource(source, 'ua', { magicIngredientBlock: false }).rows[0].fields.name, 'Інші інгредієнти');
  assert.equal(parseMagicSource(source, 'ua', { magicTemplateNormalization: false }).rows[0].fields.name, 'Інші інгредієнти');
});


test('Magic recognizes copied local nutrition titles as real serving headers', () => {
  const cases = [
    ['Харчова цінність\t50 грам','ua','50 грам'],
    ['Харчова цінність 50 грам','ua','50 грам'],
    ['Харчова цінність    50 грам','ua','50 грам'],
    ['| Харчова цінність | 50 грам |','ua','50 грам'],
    ['**Харчова цінність**\t50 грам','ua','50 грам'],
    ['Пищевая ценность\t50 грамм','ru','50 грамм'],
    ['Пищевая ценность\t50 грамм','ua','50 грам'],
    ['Харчова цінність\n50 грам','ua','50 грам'],
    ['Харчова цінність\nРозмір порції: 50 грам','ua','50 грам'],
    ['Харчова цінність','ua',''],
  ];
  for (const [first,language,amount] of cases) {
    const result = parseMagicSource(first+'\nЖири\t7.45 г\nБілок\t12.5 г', language);
    const headers = result.rows.filter(row=>row.fields.kind==='header');
    assert.equal(headers.length,1,first);
    assert.equal(result.rows[0].fields.kind,'header',first);
    assert.equal(headers[0].fields.name,language==='ua'?'Харчова цінність':'Пищевая ценность');
    assert.equal(headers[0].fields.value,amount);
    const model=createTableModel();
    model.setLanguage(language);
    model.importEntries(result.rows.map(row=>row.fields));
    assert.equal(getTableResult(model.getSnapshot()).errors.length,amount?0:1,first);
  }
});


test('Magic recognizes optional polyol labels in either language', () => {
  for (const [language, expected] of [['ua', '- поліоли'], ['ru', '- полиолы']]) {
    for (const name of ['- поліоли', '- полиолы', 'Polyols', 'Sugar alcohols']) {
      const { rows } = parseMagicSource(name + '\t4.6 г', language);
      assert.equal(rows[0].fields.name, expected);
      assert.equal(rows[0].fields.value, '4.6 г');
      assert.equal(rows[0].fields.isTemplate, true);
    }
  }
});

test('HydroBeef spore count and separate amino profile basis survive Magic and export', () => {
  const source = 'Харчова цінність\t40 грам\nЖири\t1 г\nLactoSpore™\t350 млн спор\nСередній амінокислотний профіль\t100 грам\nАланін\t9100 мг\nАргінін\t7500 мг';
  const parsed = parseMagicSource(source, 'ua');
  const spore = parsed.rows.find(r => r.fields.name === 'LactoSpore™');
  assert.equal(spore.fields.value, '350 млн спор');
  assert.equal(spore.review, false);
  const profile = parsed.rows.find(r => r.fields.name === 'Середній амінокислотний профіль');
  assert.equal(profile.fields.kind, 'subheader');
  assert.equal(profile.fields.value, '100 грам');
  assert.equal(profile.review, false);
  assert.equal(parsed.rows[parsed.rows.indexOf(profile) - 1].fields.kind, 'separator');
  assert.equal(parsed.rows.filter(r => r.fields.kind === 'separator').length, 1);
  for (const label of ['Середній амінокислотний профіль 100 грам', 'Середній амінокислотний профіль    100 грам']) {
    const row = parseMagicSource(label, 'ua').rows[0];
    assert.equal(row.fields.kind, 'subheader');
    assert.equal(row.fields.value, '100 грам');
  }
  const model = createTableModel();
  model.setLanguage('ua');
  model.importEntries(parsed.rows.map(r => r.fields));
  let result = getTableResult(model.getSnapshot());
  assert.equal(result.errors.length, 0);
  assert.match(result.html, /<\/tbody><\/table><table><tbody><tr><th>Середній амінокислотний профіль<\/th><th>100 грам<\/th>/);
  assert.match(result.br, /Середній амінокислотний профіль 100 грам/);
  const draft = model.getSnapshot();
  const entry = draft.entries.find(r => r.kind === 'subheader');
  entry.kind = 'data';
  model.restore(draft);
  assert.equal(model.getSnapshot().entries.find(r => r.id === entry.id).kind, 'subheader');
  model.setLanguage('ru');
  const translated = model.getSnapshot().entries.find(r => r.id === entry.id);
  assert.equal(translated.name, 'Средний аминокислотный профиль');
  assert.equal(translated.value, '100 грамм');
  assert.equal(getTableResult(model.getSnapshot()).errors.length, 0);
  model.updateEntry(entry.id, { value: '100 мл' });
  assert.ok(getTableResult(model.getSnapshot()).errors.some(e => e.id === entry.id));
});


test('separate amino profile import reuses section boundaries without leading or duplicate separators', () => {
  const source = 'Середній амінокислотний профіль\t100 грам\nАланін\t9100 мг';
  const parsed = parseMagicSource(source, 'ua').rows.map(row => row.fields);
  assert.deepEqual(parsed.map(row => row.kind ?? 'data'), ['subheader', 'data']);
  for (const existingSeparator of [false, true]) {
    const model = createTableModel();
    model.setLanguage('ua');
    model.updateEntry(model.getSnapshot().entries[0].id, { value: '40 грам' });
    model.addEntry({ name: 'Білок', value: '31 г' });
    if (existingSeparator) model.addEntry({ kind: 'separator' });
    assert.ok(model.importEntries(parsed));
    assert.deepEqual(model.getSnapshot().entries.map(row => row.kind), ['header', 'data', 'separator', 'subheader', 'data']);
  }
  const empty = createTableModel();
  assert.ok(empty.importEntries(parsed));
  assert.deepEqual(empty.getSnapshot().entries.map(row => row.kind), ['subheader', 'data']);
});
