/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINTS TESTS                                                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка маси, EAA, контексту та вимикачів.                                                    ║
 * ║ ЗАЛЕЖНОСТІ: Node test, Mass, Row Hints, Capabilities, Model, Magic Parser.                                   ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                                  ║
 * ║ ПРИНЦИП: Тести похідних даних без DOM.                                                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMassGrams, parseServingMassGrams } from './mass.js';
import { isEssentialAminoAcid } from './essential-amino-acids.js';
import { getTableRowHints } from './row-hints.js';
import { resolveTableCapabilities } from './capabilities.js';
import { createTableModel } from './model.js';
import { parseMagicSource } from './magic-parser.js';

test('SI mass, decimal comma and explicit serving total', () => {
  assert.equal(parseMassGrams('250 мг'), .25);
  assert.equal(parseMassGrams('1 000 мкг'), .001);
  assert.equal(parseMassGrams('1,5 г'), 1.5);
  assert.equal(parseMassGrams('0.05 kg'), 50);
  assert.equal(parseMassGrams('0 г'), 0);
  assert.equal(parseServingMassGrams('2 капсули (50 г)'), 50);
  for (const value of ['2 капсули', '50 мл', '1,250 г', '<5 г', '5–10 г', '5 г / 10 г', '5 IU', '0 г']) {
    assert.equal(parseServingMassGrams(value), null, value);
  }
});

test('exact EAA aliases, never substrings or group titles', () => {
  for (const name of ['Гістидин', 'Изолейцин', 'L-лейцин', 'lysine', 'Метіонін', 'Фенилаланин', 'Треонін', 'tryptophan', 'Валін']) {
    assert.equal(isEssentialAminoAcid(name), true, name);
  }
  for (const name of ['Гліцин', 'EAA SUPPORT', 'суміш лейцину', 'лейцинова суміш', 'isoleucine blend']) {
    assert.equal(isEssentialAminoAcid(name), false, name);
  }
});

test('uses template aliases and separate sugar quantities; recalculates sections', () => {
  const model = createTableModel();
  const head = model.getSnapshot().entries[0];
  model.updateEntry(head.id, { value: '50 г' });
  const add = (name, value) => model.addEntry({ name, value });
  const protein = add('Білки', '25 г');
  const sugar = add('- сахар', '250 мг');
  const addedSugar = add('Доданий цукор', '125 мг');
  const fat = add('насичені жири', '0 г');
  const calorie = add('Калорії', '25 ккал');
  const amino = add('L-leucine', '500 мг');
  const bad = add('Сіль', '51 г');
  model.addEntry({ kind: 'separator' });
  const withoutServing = add('Білок', '10 г');
  const otherServing = model.addEntry({ kind: 'header', name: 'Харчова цінність', value: '20 г' });
  const carbohydrate = add('Total carbohydrates', '10 г');
  const read = overrides => getTableRowHints(model.getSnapshot().entries, resolveTableCapabilities(overrides));
  let hints = read();
  assert.equal(hints.get(protein.id).massShare, '50%');
  assert.equal(hints.get(sugar.id).massShare, '0,5%');
  assert.equal(hints.get(addedSugar.id).massShare, '0,25%');
  assert.equal(hints.get(fat.id).massShare, '0%');
  assert.equal(hints.get(amino.id).essential, true);
  assert.equal(hints.get(carbohydrate.id).massShare, '50%');
  for (const entry of [calorie, bad, withoutServing]) assert.equal(hints.has(entry.id), false);
  model.updateEntry(head.id, { value: '2 капсули' });
  model.updateEntry(otherServing.id, { value: '40 г' });
  hints = read();
  assert.equal(hints.has(protein.id), false);
  assert.equal(hints.get(amino.id).essential, true);
  assert.equal(hints.get(carbohydrate.id).massShare, '25%');
  assert.equal(read({ nutrientMassShare: false }).get(amino.id).essential, true);
  assert.equal(read({ essentialAminoAcidHints: false }).has(amino.id), false);
  assert.equal(read({ nutrientMassShare: false, essentialAminoAcidHints: false }).size, 0);
  model.updateEntry(carbohydrate.id, { layout: 'single' });
  assert.equal(read().has(carbohydrate.id), false);
});

test('Magic EAA uses the same optional owner without disabling vitamin forms', () => {
  const raw = 'L-leucine 2 мг\nVitamin A (as Retinyl Palmitate) 325 мкг';
  const active = parseMagicSource(raw, 'ua');
  const disabled = parseMagicSource(raw, 'ua', { essentialAminoAcidHints: false });
  assert.ok(active.rows.some(row => row.hints.includes('EAA')));
  assert.ok(!disabled.rows.some(row => row.hints.includes('EAA')));
  assert.ok(disabled.rows.some(row => row.hints.some(hint => hint.includes('пальмітат'))));
});
