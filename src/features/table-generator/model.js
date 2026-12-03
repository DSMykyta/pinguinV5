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

import { getTemplateEntries, translateTemplateName, normalizeTemplateName, getIngredientRowIds as collectIngredientRowIds } from './templates.js';
import { isServingHeader, isBasisHeader, isAminoProfileBasis, translateAminoProfileTitle, translateServing } from './serving-language.js';
import { isQuantityCell, translateQuantity } from './nutrition-quantity.js';
import { resolveTableCapabilities } from './capabilities.js';
import { getNutrientKey } from './nutrition-labels.js';
import { termName, findTerm, translateGlossaryText, translateCompositionName } from '../../core/glossary.js';

const NUTRITION_TITLE = Object.freeze({ ua: 'Харчова цінність', ru: 'Пищевая ценность', en: 'Nutrition facts' });
const nutritionTitle = lang => termName('section.nutrition',lang,NUTRITION_TITLE[lang]);
const isNutritionTitle = name => Object.values(NUTRITION_TITLE).includes(name) || findTerm(name,['section'])?.systemKey === 'section.nutrition';
// Repair the reserved facts title from earlier imports without changing
// row order, ID, value or the user's free-text/merged sections.
function normalizeImportedServing(entry) {
  if ((entry.kind ?? 'data') === 'data' && isAminoProfileBasis(entry)) {
    return { ...entry, kind: 'subheader', isTemplate: false };
  }
  return ['data', 'subheader'].includes(entry.kind ?? 'data') &&
    (entry.layout ?? 'two') === 'two' && isNutritionTitle(entry.name)
    ? { ...entry, kind: 'header', isTemplate: false } : entry;
}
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
    const schemaValue = key === 'preserveSource' ? false
      : Object.hasOwn(DEFAULT_ENTRY, key) ? DEFAULT_ENTRY[key] : undefined;
    const type = typeof schemaValue;
    if (type === 'undefined' ||
      (Object.hasOwn(ENUMS, key) ? !ENUMS[key].includes(value) : typeof value !== type)) {
      throw new TypeError('Invalid entry field: ' + key);
    }
  }
}

export function createTableModel(overrides) {
  const capabilities = resolveTableCapabilities(overrides);
  let sequence = 0;
  let language = 'ru';
  let entries = [];
  // Authored names live independently of the rendered language view.
  let nameSources = new Map();
  const listeners = new Set();
  function notify() { for (const listener of listeners) listener(); }
  function make(fields) {
    validate(fields);
    return { ...DEFAULT_ENTRY, ...fields, id: 'entry-' + (++sequence) };
  }
  function indexOf(id) {
    const index = entries.findIndex(entry => entry.id === id);
    if (index < 0) throw new RangeError('Unknown entry: ' + id);
    return index;
  }
  // Structural rules belong to the document, not the visual gap or the drag UI.
  function validOrder(list) {
    return !capabilities.adjacentSeparatorGuard || !list.some((entry, index) => entry.kind === 'separator' && list[index - 1]?.kind === 'separator');
  }
  function canInsert(index, kind) {
    return !capabilities.adjacentSeparatorGuard || kind !== 'separator' || (entries[index - 1]?.kind !== 'separator' && entries[index]?.kind !== 'separator');
  }
  function canAdd(kind = 'data') {
    return canInsert(entries.length, kind);
  }
  function canSetKind(id, kind) {
    const index = indexOf(id);
    return !capabilities.adjacentSeparatorGuard || kind !== 'separator' || (entries[index - 1]?.kind !== 'separator' && entries[index + 1]?.kind !== 'separator');
  }
  function canRemove(id) {
    const index = indexOf(id);
    return entries.length > 1 && (!capabilities.adjacentSeparatorGuard || !(entries[index - 1]?.kind === 'separator' && entries[index + 1]?.kind === 'separator'));
  }
  function movedOrder(id, index) {
    const from = indexOf(id);
    if (!Number.isInteger(index) || index < 0 || index >= entries.length) throw new RangeError('Invalid destination');
    const next = entries.slice();
    next.splice(index, 0, next.splice(from, 1)[0]);
    return next;
  }
  function canMove(id, index) {
    return validOrder(movedOrder(id, index));
  }
  function addEntry(fields = {}) {
    validate(fields);
    if (!canAdd(fields.kind)) return false;
    const entry = make(fields);
    entries.push(entry);
    notify();
    return { ...entry };
  }
  function addEntries(fieldsList) {
    if (!Array.isArray(fieldsList)) throw new TypeError('Expected row list');
    fieldsList.forEach(validate);
    if (!validOrder([...entries, ...fieldsList])) return false;
    if (!fieldsList.length) return [];
    const added = fieldsList.map(make);
    entries.push(...added);
    notify();
    return added.map(entry => ({ ...entry }));
  }
  function importEntries(fieldsList) {
    if (!Array.isArray(fieldsList)) throw new TypeError('Expected row list');
    fieldsList.forEach(validate);
    fieldsList = fieldsList.map(normalizeImportedServing);
    if (!fieldsList.length || !validOrder(fieldsList) || fieldsList[0].kind === 'separator' ||
        fieldsList.at(-1).kind === 'separator') return false;

    const first = entries[0];
    const incoming = fieldsList[0];
    const placeholder = entries.length === 1 && isServingHeader(first) && first.layout === 'two' &&
      !first.value && !first.bold && !first.italic && !first.isTemplate &&
      first.inputMode === 'row' && !first.preserveSource;
    const next = placeholder ? [] : entries.slice();
    const section = next.slice(next.findLastIndex(entry => entry.kind === 'separator') + 1);
    const sameServing = isServingHeader(incoming) && section.some(entry =>
      isServingHeader(entry) && entry.value === incoming.value && entry.layout === 'two');
    const startsSection = isServingHeader(incoming) || isAminoProfileBasis(incoming) || incoming.kind === 'header';
    const added = fieldsList.slice(sameServing ? 1 : 0).map(make);
    if (!added.length) return false;
    if (placeholder && isServingHeader(incoming)) added[0].id = first.id;
    const firstId = added[0].id;
    if (startsSection && !sameServing && section.length) added.unshift(make({ kind: 'separator' }));
    entries = [...next, ...added];
    notify();
    return { firstId, replacesPlaceholder: placeholder, added: added.map(entry => ({ ...entry })) };
  }
  function addTemplate(type) {
    const fields = getTemplateEntries(type, language);
    if (capabilities.adjacentSeparatorGuard && entries.at(-1)?.kind === 'separator' && fields[0]?.kind === 'separator') fields.shift();
    return addEntries(fields);
  }
  function insertEntry(id, position, fields = {}) {
    if (!['above', 'below'].includes(position)) throw new RangeError('Invalid position');
    const index = indexOf(id) + (position === 'below' ? 1 : 0);
    validate(fields);
    if (!canInsert(index, fields.kind)) return false;
    const entry = make(fields);
    entries.splice(index, 0, entry);
    notify();
    return { ...entry };
  }
  function updateEntry(id, fields) {
    validate(fields);
    const index = indexOf(id);
    if (!canSetKind(id, fields.kind ?? entries[index].kind)) return false;
    const previous = entries[index];
    const updated = { ...previous, ...fields };
    if (['name','kind','layout','inputMode','isTemplate'].some(key => updated[key] !== previous[key])) nameSources.delete(id);
    entries[index] = updated;
    notify();
    return { ...entries[index] };
  }
  function removeEntry(id) {
    const index = indexOf(id);
    if (!canRemove(id)) return false;
    entries.splice(index, 1);
    nameSources.delete(id);
    notify();
    return true;
  }
  function moveEntry(id, index) {
    const next = movedOrder(id, index);
    if (!validOrder(next)) return false;
    entries = next;
    notify();
    return true;
  }
  function restore(snapshot) {
    if (!snapshot || ![1,2].includes(snapshot.version) || !Array.isArray(snapshot.entries) || !snapshot.entries.length) {
      throw new TypeError('Invalid table draft');
    }
    const ids = new Set();
    let maxId = sequence;
    const next = snapshot.entries.map(record => {
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('Invalid draft row');
      const { id, ...fields } = record;
      validate(fields);
      if (Object.keys(DEFAULT_ENTRY).some(key => !Object.hasOwn(fields, key)) ||
          typeof id !== 'string' || !/^entry-[1-9][0-9]*$/.test(id) ||
          !Number.isSafeInteger(Number(id.slice(6))) || Number(id.slice(6)) >= Number.MAX_SAFE_INTEGER ||
          ids.has(id)) throw new TypeError('Invalid draft row identity or fields');
      ids.add(id);
      maxId = Math.max(maxId, Number(id.slice(6)));
      return normalizeImportedServing({ ...fields, name: normalizeTemplateName(fields), id });
    });
    if (!validOrder(next)) throw new TypeError('Adjacent separators in draft');
    const restoredLanguage = snapshot.language ?? (['ua','en'].find(lang => next.some(row => row.kind === 'header' && row.name === nutritionTitle(lang))) ?? 'ru');
    if (!Object.hasOwn(NUTRITION_TITLE, restoredLanguage)) throw new TypeError('Invalid table language');
    const restoredSources = new Map();
    if (snapshot.version === 2) {
      if (!Array.isArray(snapshot.nameSources)) throw new TypeError('Invalid name sources');
      for (const record of snapshot.nameSources) {
        if (!record || typeof record !== 'object' || Array.isArray(record) ||
            Object.keys(record).length !== 4 || !ids.has(record.id) || restoredSources.has(record.id) ||
            !Object.hasOwn(NUTRITION_TITLE, record.lang) || typeof record.text !== 'string' ||
            !['ingredient','quantity'].includes(record.scope)) throw new TypeError('Invalid name source');
        const row = next.find(entry => entry.id === record.id);
        if (restoredLanguage === record.lang && row.name !== record.text) throw new TypeError('Inconsistent source name');
        restoredSources.set(record.id, { lang: record.lang, text: record.text, scope: record.scope });
      }
    }
    entries = next;
    nameSources = restoredSources;
    language = restoredLanguage;
    sequence = maxId;
    notify();
  }
  function getIngredientRowIds() { return collectIngredientRowIds(entries); }
  function nameScope(entry, ingredientRows) {
    if (entry.kind !== 'data' || entry.isTemplate || isBasisHeader(entry) || isAminoProfileBasis(entry)) return null;
    if (ingredientRows.has(entry.id)) return 'ingredient';
    if (entry.layout === 'two' && !getNutrientKey(entry.name) &&
        !findTerm(entry.name, ['nutrient','vitamin','amino_acid'])) return 'quantity';
    return null;
  }
  function setLanguage(next) {
    if (!Object.hasOwn(NUTRITION_TITLE, next)) throw new TypeError('Invalid table language');
    if (language === next) return [];
    const previous = language;
    language = next;
    const changed = [];
    const ingredientRows=getIngredientRowIds();
    entries = entries.map(entry => {
      const scope = nameScope(entry, ingredientRows);
      let source = nameSources.get(entry.id);
      if (source?.scope !== scope) {
        nameSources.delete(entry.id);
        source = null;
      }
      if (scope && !source) {
        source = { lang: previous, text: entry.name, scope };
        nameSources.set(entry.id, source);
      }
      const basis = source ? { ...entry, name: source.text } : entry;
      const grammatical=source&&source.lang!==next?translateCompositionName(source.text,source.lang,next):null;
      const name = source?.lang === next ? source.text
        : grammatical ? grammatical.text
        : isAminoProfileBasis(entry) ? translateAminoProfileTitle(entry.name, next)
        : entry.kind === 'header' && isNutritionTitle(entry.name)
        ? nutritionTitle(next) : ingredientRows.has(entry.id)
          ? translateGlossaryText(basis.name,next) : translateTemplateName(basis, source?.lang ?? previous, next);
      const value = isBasisHeader(entry)
        ? translateServing(entry.value, next, { normalizeSpacing: capabilities.servingSpacing })
        : capabilities.nutrientQuantityLanguage && isQuantityCell(entry)
          ? translateQuantity(entry.value, next, entry.name) : entry.value;
      if (name === entry.name && value === entry.value) return entry;
      const updated = { ...entry, name, value };
      changed.push({ ...updated });
      return updated;
    });
    notify();
    return changed;
  }
  function reset() {
    entries = [];
    nameSources.clear();
    return addEntry({ kind: 'header', name: nutritionTitle(language) });
  }
  reset();
  return Object.freeze({
    getSnapshot: () => ({ version: 2, language, entries: entries.map(entry => ({ ...entry })),
      nameSources: [...nameSources].map(([id, source]) => ({ id, ...source })) }),
    addEntry, addEntries, importEntries, addTemplate, insertEntry, updateEntry, removeEntry, moveEntry, reset,
    canAdd, canSetKind, canRemove, canMove, restore,
    ...(capabilities.languageSwitch ? { setLanguage } : {}),
    getLanguage: () => language,
    getIngredientRowIds,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
}
