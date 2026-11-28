/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR MODEL                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Модель впорядкованих записів складу.                                                  ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: createTableModel().                                                                 ║
 * ║ ПРИНЦИП: Семантичний стан незалежний від DOM, CSS і сховища.                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const KINDS = new Set(['data', 'header', 'subheader', 'heading', 'separator']);
const LAYOUTS = new Set(['two', 'merged', 'single']);
const INPUT_MODES = new Set(['row', 'field']);
const DEFAULT_ENTRY = Object.freeze({
  kind: 'data', name: '', value: '', layout: 'two',
  inputMode: 'row', bold: false, italic: false, isTemplate: false,
});
const ENTRY_KEYS = new Set(Object.keys(DEFAULT_ENTRY));

function validatePatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new TypeError('Expected entry fields');
  for (const key of Object.keys(patch)) {
    if (!ENTRY_KEYS.has(key)) throw new TypeError('Unknown entry field: ' + key);
    const value = patch[key];
    if (key === 'kind' ? !KINDS.has(value)
      : key === 'layout' ? !LAYOUTS.has(value)
      : key === 'inputMode' ? !INPUT_MODES.has(value)
      : typeof value !== typeof DEFAULT_ENTRY[key]) throw new TypeError('Invalid entry field: ' + key);
  }
}

export function createTableModel() {
  let sequence = 0;
  let entries = [];
  function createEntry(fields = {}) {
    validatePatch(fields);
    return { ...DEFAULT_ENTRY, ...fields, id: 'entry-' + (++sequence) };
  }
  function indexOf(id) {
    const index = entries.findIndex(entry => entry.id === id);
    if (index < 0) throw new RangeError('Unknown entry: ' + id);
    return index;
  }
  function addEntry(fields = {}) {
    const entry = createEntry(fields);
    entries.push(entry);
    return { ...entry };
  }
  function insertEntry(id, position, fields = {}) {
    if (!['above', 'below'].includes(position)) throw new RangeError('Invalid insert position');
    const index = indexOf(id) + (position === 'below' ? 1 : 0);
    const entry = createEntry(fields);
    entries.splice(index, 0, entry);
    return { ...entry };
  }
  function updateEntry(id, patch) {
    validatePatch(patch);
    const index = indexOf(id);
    entries[index] = { ...entries[index], ...patch };
    return { ...entries[index] };
  }
  function removeEntry(id) {
    const index = indexOf(id);
    if (entries.length === 1) return false;
    entries.splice(index, 1);
    return true;
  }
  function moveEntry(id, toIndex) {
    const from = indexOf(id);
    if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= entries.length) throw new RangeError('Invalid entry index');
    if (from !== toIndex) entries.splice(toIndex, 0, entries.splice(from, 1)[0]);
  }
  function reset() {
    entries = [];
    return addEntry({ kind: 'header', name: 'Пищевая ценность' });
  }
  reset();
  return Object.freeze({
    getSnapshot: () => ({ version: 1, entries: entries.map(entry => ({ ...entry })) }),
    addEntry, insertEntry, updateEntry, removeEntry, moveEntry, reset,
  });
}
