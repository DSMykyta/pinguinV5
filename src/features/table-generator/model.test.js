/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR MODEL TESTS                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Контроль незалежності й семантики записів.                                            ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, model.js.                                                           ║
 * ║ ПУБЛІЧНИЙ API: node --test src/features/table-generator/model.test.js.                             ║
 * ║ ПРИНЦИП: Тести моделі без DOM.                                                                     ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTableModel } from './model.js';

test('initial document matches legacy and is instance-local', () => {
  const first = createTableModel();
  const second = createTableModel();
  const initial = first.getSnapshot();
  assert.equal(initial.version, 1);
  assert.equal(initial.entries.length, 1);
  assert.deepEqual(initial.entries[0], {
    id: 'entry-1', kind: 'header', name: 'Пищевая ценность', value: '',
    layout: 'two', inputMode: 'row', bold: false, italic: false, isTemplate: false,
  });
  first.updateEntry(initial.entries[0].id, { value: '25 г' });
  assert.equal(second.getSnapshot().entries[0].value, '');
});

test('snapshots and returned entries cannot mutate the model', () => {
  const model = createTableModel();
  const returned = model.addEntry({ name: 'Білки' });
  returned.name = 'other';
  const snapshot = model.getSnapshot();
  snapshot.entries[1].name = 'other';
  snapshot.entries.pop();
  assert.equal(model.getSnapshot().entries[1].name, 'Білки');
});

test('insert and reorder preserve stable IDs and values', () => {
  const model = createTableModel();
  const first = model.getSnapshot().entries[0];
  const a = model.addEntry({ name: 'A', value: '0' });
  const b = model.insertEntry(a.id, 'above', { name: 'B' });
  model.moveEntry(a.id, 0);
  assert.deepEqual(model.getSnapshot().entries.map(x => x.id), [a.id, first.id, b.id]);
  assert.equal(model.getSnapshot().entries[0].value, '0');
  assert.equal(model.removeEntry(b.id), true);
});

test('type changes preserve both cell values and reject invalid fields atomically', () => {
  const model = createTableModel();
  const entry = model.addEntry({ name: 'A', value: 'B' });
  model.updateEntry(entry.id, { kind: 'subheader', layout: 'merged', inputMode: 'field' });
  const before = model.getSnapshot();
  assert.throws(() => model.updateEntry(entry.id, { name: 'new', layout: 'bad' }), TypeError);
  assert.throws(() => model.updateEntry(entry.id, { id: 'other' }), TypeError);
  assert.deepEqual(model.getSnapshot(), before);
  assert.equal(before.entries[1].value, 'B');
});

test('last row cannot be removed and reset does not reuse an ID', () => {
  const model = createTableModel();
  const id = model.getSnapshot().entries[0].id;
  assert.equal(model.removeEntry(id), false);
  const next = model.reset();
  assert.notEqual(next.id, id);
  assert.equal(model.getSnapshot().entries.length, 1);
  assert.equal(next.name, 'Пищевая ценность');
  assert.throws(() => model.moveEntry(next.id, 2), RangeError);
});
