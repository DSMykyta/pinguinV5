/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING LANGUAGE TESTS                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Двомовні одиниці порції та форми випуску.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: isServingHeader(), translateServing(), isServingLanguageInvalid().                                                                 ║
 * ║ ПРИНЦИП: Точні числові форми, без машинного перекладу.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateServing, isServingLanguageInvalid, isServingHeader, normalizeServingSpacing } from './serving-language.js';
import { createTableModel } from './model.js';
test('editorial grams, exact numeric strings and plural forms', () => {
  for (const [input, ua, ru] of [
    ['100 грамм','100 грам','100 грамм'],
    ['1,5 грамм','1,5 грам','1,5 грамм'],
    ['1 капсула','1 капсула','1 капсула'],
    ['2 капсулы','2 капсули','2 капсулы'],
    ['5 вегакапсул','5 вегакапсул','5 вегакапсул'],
    ['22 каплеты','22 каплети','22 каплеты'],
    ['12 пакетиков','12 пакетиків','12 пакетиков'],
    ['21 таблетка','21 таблетка','21 таблетка'],
    ['2 жевательные таблетки','2 жувальні таблетки','2 жевательные таблетки'],
    ['2 капсулы + 1 таблетка','2 капсули + 1 таблетка','2 капсулы + 1 таблетка'],
    ['1 порция (100 грамм)','1 порція (100 грам)','1 порция (100 грамм)'],
    ['25 мл','25 мл','25 мл'],
    ['0','0','0'],
    ['произвольный текст','произвольный текст','произвольный текст'],
    ['1,5 таблетки','1,5 таблетки','1,5 таблетки'],
  ]) {
    assert.equal(translateServing(input,'ua'),ua);
    assert.equal(translateServing(ua,'ru'),ru);
  }
  assert.equal(isServingLanguageInvalid('100 грамм','ua'),true);
  assert.equal(isServingLanguageInvalid('100 грам','ua'),false);
  assert.equal(isServingLanguageInvalid('100 грам','ru'),true);
  assert.equal(isServingLanguageInvalid('2 капсул','ua'),true);
  assert.equal(isServingLanguageInvalid('невідомий текст','ua'),false);
});
test('switch translates only serving header and persists through restore', () => {
  const model = createTableModel();
  const id = model.getSnapshot().entries[0].id;
  model.updateEntry(id,{value:'100 грамм'});
  const other = model.addEntry({name:'Білки',value:'5 грамм'});
  assert.equal(isServingHeader(other),false);
  model.setLanguage('ua');
  assert.equal(model.getSnapshot().entries[0].value,'100 грам');
  assert.equal(model.getSnapshot().entries[1].value,'5 грамм');
  const restored = createTableModel();
  restored.restore(model.getSnapshot());
  restored.setLanguage('ru');
  assert.equal(restored.getSnapshot().entries[0].value,'100 грамм');
});


test('joined serving units are recognized and spacing is repaired without guessing', () => {
  for (const [input, spaced, ua, ru] of [
    ['100грамм','100 грамм','100 грам','100 грамм'],
    ['100таблеток','100 таблеток','100 таблеток','100 таблеток'],
    ['2капсулы','2 капсулы','2 капсули','2 капсулы'],
    ['1,5грамм','1,5 грамм','1,5 грам','1,5 грамм'],
    ['1 000грамм','1 000 грамм','1 000 грам','1 000 грамм'],
    ['1порция (100грамм)','1 порция (100 грамм)','1 порція (100 грам)','1 порция (100 грамм)'],
    ['25мл','25 мл','25 мл','25 мл'],
    ['1,5таблетки','1,5 таблетки','1,5 таблетки','1,5 таблетки'],
  ]) {
    assert.equal(normalizeServingSpacing(input), spaced);
    assert.equal(translateServing(input, 'ua'), ua);
    assert.equal(translateServing(input, 'ru'), ru);
    assert.equal(isServingLanguageInvalid(input, 'ua'), true);
    assert.equal(isServingLanguageInvalid(input, 'ru'), true);
    assert.equal(normalizeServingSpacing(spaced), spaced);
  }
  for (const unknown of ['100невідомих одиниць', 'B12', '2Xtreme', '100', '25\u00a0мл']) {
    assert.equal(normalizeServingSpacing(unknown), unknown);
  }
  assert.equal(isServingLanguageInvalid('100 грамм','ua'), true);
  assert.equal(isServingLanguageInvalid('100 таблеток','ua'), false);
});


test('abbreviated serving quantities round trip through EN',()=>{
 for(const [ua,en] of [['40 г','40 g'],['100 мг','100 mg'],['250 мкг','250 mcg'],['25 мл','25 ml'],['1 порція (40 г)','1 serving (40 g)']]){
 assert.equal(translateServing(ua,'en'),en);
 assert.equal(translateServing(en,'ua'),ua);
 assert.equal(translateServing(translateServing(en,'ru'),'ua'),ua);
 }
});
