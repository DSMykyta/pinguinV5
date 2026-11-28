/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR MODEL                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Впорядкований документ складу.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: createTableModel().                                                                 ║
 * ║ ПРИНЦИП: Текст і семантика належать моделі, не DOM.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const DEFAULT_ENTRY = Object.freeze({
  kind: 'data', name: '', value: '', layout: 'two', inputMode: 'row',
  bold: false, italic: false, isTemplate: false,
});
const ENUMS = {
  kind: ['data', 'header', 'subheader', 'heading', 'separator'],
  layout: ['two', 'merged', 'single'],
  inputMode: ['row', 'field'],
};
function validate(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw new TypeError('Expected entry fields');
  for (const [key, value] of Object.entries(fields)) {
    if (!Object.hasOwn(DEFAULT_ENTRY, key) ||
      (Object.hasOwn(ENUMS, key) ? !ENUMS[key].includes(value) : typeof value !== typeof DEFAULT_ENTRY[key])) {
      throw new TypeError('Invalid entry field: ' + key);
    }
  }
}

export function createTableModel() {
  let sequence = 0;
  let entries = [];
  function make(fields) {
    validate(fields);
    return { ...DEFAULT_ENTRY, ...fields, id: 'entry-' + (++sequence) };
  }
  function indexOf(id) {
    const index = entries.findIndex(entry => entry.id === id);
    if (index < 0) throw new RangeError('Unknown entry: ' + id);
    return index;
  }
  function addEntry(fields = {}) {
    const entry = make(fields);
    entries.push(entry);
    return { ...entry };
  }
  function insertEntry(id, position, fields = {}) {
    if (!['above', 'below'].includes(position)) throw new RangeError('Invalid position');
    const index = indexOf(id) + (position === 'below' ? 1 : 0);
    const entry = make(fields);
    entries.splice(index, 0, entry);
    return { ...entry };
  }
  function updateEntry(id, fields) {
    validate(fields);
    const index = indexOf(id);
    entries[index] = { ...entries[index], ...fields };
    return { ...entries[index] };
  }
  function removeEntry(id) {
    const index = indexOf(id);
    if (entries.length === 1) return false;
    entries.splice(index, 1);
    return true;
  }
  function moveEntry(id, index) {
    const from = indexOf(id);
    if (!Number.isInteger(index) || index < 0 || index >= entries.length) throw new RangeError('Invalid destination');
    if (from !== index) entries.splice(index, 0, entries.splice(from, 1)[0]);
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
