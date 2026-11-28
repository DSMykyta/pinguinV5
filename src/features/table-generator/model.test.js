/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR MODEL TESTS                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка ізоляції і семантики.                                                       ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, model.js.                                                           ║
 * ║ ПУБЛІЧНИЙ API: node --test src/features/table-generator/model.test.js.                             ║
 * ║ ПРИНЦИП: Перевіряє модель без DOM.                                                                 ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTableModel } from './model.js';

test('initial row and independent documents', () => {
  const a = createTableModel();
  const b = createTableModel();
  const snapshot = a.getSnapshot();
  assert.deepEqual(snapshot, { version: 1, entries: [{
    kind: 'header', name: 'Пищевая ценность', value: '', layout: 'two', inputMode: 'row',
    bold: false, italic: false, isTemplate: false, id: 'entry-1',
  }] });
  a.updateEntry(snapshot.entries[0].id, { value: '25 г' });
  assert.equal(b.getSnapshot().entries[0].value, '');
});

test('plain input and snapshots do not mutate other records', () => {
  const model = createTableModel();
  const entry = model.addEntry({ name: 'Білки', value: '0' });
  entry.value = 'bad';
  const snapshot = model.getSnapshot();
  snapshot.entries[1].name = 'bad';
  assert.equal(model.getSnapshot().entries[1].name, 'Білки');
  assert.equal(model.getSnapshot().entries[1].value, '0');
});

test('order, insert, remove, reset preserve identity and last row', () => {
  const model = createTableModel();
  const first = model.getSnapshot().entries[0];
  assert.equal(model.removeEntry(first.id), false);
  const second = model.addEntry({ name: 'A' });
  const third = model.insertEntry(second.id, 'above', { name: 'B' });
  model.moveEntry(second.id, 0);
  assert.deepEqual(model.getSnapshot().entries.map(x => x.id), [second.id, first.id, third.id]);
  assert.equal(model.removeEntry(third.id), true);
  assert.notEqual(model.reset().id, first.id);
});

test('validation does not partially apply changes or lose a hidden value', () => {
  const model = createTableModel();
  const row = model.addEntry({ name: 'A', value: 'B' });
  model.updateEntry(row.id, { layout: 'single', inputMode: 'field' });
  const before = model.getSnapshot();
  assert.throws(() => model.updateEntry(row.id, { name: 'C', layout: 'bad' }), TypeError);
  assert.throws(() => model.updateEntry(row.id, { id: 'other' }), TypeError);
  assert.deepEqual(model.getSnapshot(), before);
  assert.equal(before.entries[1].value, 'B');
});


test('adjacent separators cannot be appended, inserted or created by changing kind', () => {
  const model = createTableModel();
  const gap = model.addEntry({ kind: 'separator' });
  const before = model.getSnapshot();
  assert.equal(model.canAdd('separator'), false);
  assert.equal(model.addEntry({ kind: 'separator' }), false);
  assert.equal(model.insertEntry(gap.id, 'above', { kind: 'separator' }), false);
  assert.equal(model.insertEntry(gap.id, 'below', { kind: 'separator' }), false);
  assert.equal(model.updateEntry(before.entries[0].id, { kind: 'separator' }), false);
  assert.deepEqual(model.getSnapshot(), before);
  const data = model.addEntry({ name: 'A' });
  const nextGap = model.addEntry({ kind: 'separator' });
  assert.equal(model.canSetKind(data.id, 'separator'), false);
  assert.equal(model.canSetKind(nextGap.id, 'separator'), true);
});

test('deletion and moves cannot join two separators; valid moves retain data', () => {
  const model = createTableModel();
  const first = model.getSnapshot().entries[0];
  const left = model.addEntry({ kind: 'separator' });
  const middle = model.addEntry({ name: 'keep' });
  const right = model.addEntry({ kind: 'separator' });
  const last = model.addEntry({ name: 'end' });
  const before = model.getSnapshot();
  assert.equal(model.canRemove(middle.id), false);
  assert.equal(model.removeEntry(middle.id), false);
  assert.equal(model.canMove(right.id, 2), false);
  assert.equal(model.moveEntry(right.id, 2), false);
  assert.equal(model.moveEntry(middle.id, 4), false);
  assert.deepEqual(model.getSnapshot(), before);
  assert.equal(model.moveEntry(right.id, 4), true);
  assert.equal(model.removeEntry(middle.id), true);
  assert.deepEqual(model.getSnapshot().entries.map(x => x.id), [first.id,left.id,last.id,right.id]);
});
