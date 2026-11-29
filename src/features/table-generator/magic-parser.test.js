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
