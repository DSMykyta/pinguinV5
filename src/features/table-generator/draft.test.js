/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE DRAFT TESTS                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка відновлення, запису та помилок сховища.                                     ║
 * ║ ЗАЛЕЖНОСТІ: Node test, model, draft.                                                               ║
 * ║ ПУБЛІЧНИЙ API: node --test src/features/table-generator/draft.test.js.                             ║
 * ║ ПРИНЦИП: Ізольоване сховище без браузера.                                                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTableModel } from './model.js';
import { createTableDraft, TABLE_DRAFT_KEY } from './draft.js';

function memory() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
test('flush and remount restore model, including hidden values and order', () => {
  const storage = memory();
  const model = createTableModel();
  const draft = createTableDraft({ model, getStorage: () => storage });
  const row = model.addEntry({ name: 'Білки', value: '0', layout: 'merged' });
  model.moveEntry(row.id, 0);
  model.updateEntry(row.id, { italic: true, inputMode: 'field' });
  draft.destroy();
  const next = createTableModel();
  const restored = createTableDraft({ model: next, getStorage: () => storage });
  assert.deepEqual(next.getSnapshot(), model.getSnapshot());
  restored.destroy();
});
test('reset flush cannot resurrect pending text and does not touch legacy', () => {
  const storage = memory();
  storage.setItem('tableGeneratorSession', 'legacy');
  const model = createTableModel();
  const draft = createTableDraft({ model, getStorage: () => storage });
  model.updateEntry(model.getSnapshot().entries[0].id, { value: 'old' });
  model.reset();
  assert.equal(draft.flush(), true);
  draft.destroy();
  const saved = JSON.parse(storage.getItem(TABLE_DRAFT_KEY));
  assert.deepEqual(saved, model.getSnapshot());
  assert.equal(saved.entries[0].value, '');
  assert.equal(storage.getItem('tableGeneratorSession'), 'legacy');
});
test('invalid or unavailable storage keeps editor usable and reports errors', () => {
  const storage = memory();
  storage.setItem(TABLE_DRAFT_KEY, '{bad');
  const model = createTableModel();
  let errors = 0;
  const draft = createTableDraft({ model, getStorage: () => storage, onError: () => errors++ });
  assert.equal(errors, 1);
  assert.equal(model.getSnapshot().entries.length, 1);
  draft.destroy();
  assert.equal(storage.getItem(TABLE_DRAFT_KEY), '{bad');
  const blocked = createTableDraft({ model, getStorage: () => { throw Error('blocked'); }, onError: () => errors++ });
  model.addEntry();
  assert.equal(blocked.flush(), false);
  assert.equal(errors, 2);
  blocked.destroy();
});
test('explicit storage namespaces do not mix independent instances', () => {
  const storage = memory();
  const a = createTableModel(), b = createTableModel();
  const one = createTableDraft({ model: a, getStorage: () => storage, key: 'a' });
  const two = createTableDraft({ model: b, getStorage: () => storage, key: 'b' });
  a.addEntry({ name: 'A' });
  b.addEntry({ name: 'B' });
  one.destroy(); two.destroy();
  assert.equal(JSON.parse(storage.getItem('a')).entries[1].name, 'A');
  assert.equal(JSON.parse(storage.getItem('b')).entries[1].name, 'B');
});

test('language alone persists with custom headings', () => {
  const storage = memory();
  const model = createTableModel();
  const draft = createTableDraft({ model, getStorage: () => storage });
  model.updateEntry(model.getSnapshot().entries[0].id, { name: 'Custom' });
  model.setLanguage('ua');
  draft.destroy();
  const restored = createTableModel();
  const next = createTableDraft({ model: restored, getStorage: () => storage });
  assert.equal(restored.getLanguage(), 'ua');
  assert.equal(restored.getSnapshot().entries[0].name, 'Custom');
  next.destroy();
});
