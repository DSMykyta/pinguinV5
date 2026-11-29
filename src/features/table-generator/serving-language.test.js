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
import { translateServing, isServingLanguageInvalid, isServingHeader } from './serving-language.js';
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
