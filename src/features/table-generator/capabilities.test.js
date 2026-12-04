/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE CAPABILITIES TESTS                                                           ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка незалежності опційних механізмів.                                          ║
 * ║ ЗАЛЕЖНОСТІ: Node test, model, serving-language, export, Magic parser.                             ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                       ║
 * ║ ПРИНЦИП: Кожний off має окремий сценарій.                                                         ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTableCapabilities } from './capabilities.js';
import { createTableModel } from './model.js';
import { getTableResult } from './export.js';
import { isServingValueInvalid } from './serving-language.js';
import { parseMagicSource } from './magic-parser.js';

test('disabled language switch has no model API; draft language survives', () => {
  const model = createTableModel({ languageSwitch: false });
  assert.equal(model.setLanguage, undefined);
  const source = createTableModel({ languageSwitch: true });
  source.setLanguage('ua');
  model.restore(source.getSnapshot());
  assert.equal(model.getLanguage(), 'ua');
});
test('spacing and language guards work independently in UI policy and export', () => {
  const model = createTableModel({ languageSwitch: true });
  model.setLanguage('ua');
  const id = model.getSnapshot().entries[0].id;
  for (const [value, overrides, invalid] of [
    ['100грам', { servingSpacing: false, servingLanguageGuard: true }, false],
    ['100грамм', { servingSpacing: false, servingLanguageGuard: true }, true],
    ['100 грамм', { servingSpacing: true, servingLanguageGuard: false }, false],
    ['100грамм', { servingSpacing: true, servingLanguageGuard: false }, true],
    ['100грамм', { servingLanguageGuard: false, servingSpacing: false }, false],
  ]) {
    const caps = resolveTableCapabilities(overrides);
    model.updateEntry(id, { value });
    assert.equal(isServingValueInvalid(value, 'ua', caps), invalid);
    assert.equal(Boolean(getTableResult(model.getSnapshot(), caps).errors.length), invalid);
  }
  model.updateEntry(id, { value: '' });
  assert.equal(getTableResult(model.getSnapshot(), { requiredServingGuard: false }).errors.length, 0);
  assert.equal(getTableResult(model.getSnapshot(), { requiredServingGuard: true }).errors[0].code, 'missing-serving');
  model.updateEntry(id, { name: 'Пищевая ценность' });
  assert.equal(getTableResult(model.getSnapshot(), { requiredServingGuard: false, servingLanguageGuard: true }).errors[0].code, 'serving-language');
});
test('disabled spacing survives language switch and Magic import', () => {
  const model = createTableModel({ languageSwitch: true, servingSpacing: false });
  model.updateEntry(model.getSnapshot().entries[0].id, { value: '100грамм' });
  model.setLanguage('ua');
  assert.equal(model.getSnapshot().entries[0].value, '100грам');
  const raw = 'Serving size: 100грамм';
  assert.equal(parseMagicSource(raw, 'ua', { servingSpacing: false, magicServingTranslation: true }).rows[0].fields.value, '100грам');
  assert.equal(parseMagicSource(raw, 'ua', { servingSpacing: true, magicServingTranslation: false }).rows[0].fields.value, '100 грамм');
  assert.equal(parseMagicSource(raw, 'ua', { magicServingTranslation: false, servingSpacing: false }).rows[0].fields.value, '100грамм');
});
test('adjacent separator guard is optional in mutations and draft restoration', () => {
  const model = createTableModel({ adjacentSeparatorGuard: false });
  assert.ok(model.addEntry({ kind: 'separator' }));
  assert.ok(model.addEntry({ kind: 'separator' }));
  assert.equal(model.canAdd('separator'), true);
  const restored = createTableModel({ adjacentSeparatorGuard: false });
  restored.restore(model.getSnapshot());
  assert.equal(restored.getSnapshot().entries.length, 3);
  assert.throws(() => createTableModel({ adjacentSeparatorGuard: true }).restore(model.getSnapshot()), TypeError);
  assert.throws(() => resolveTableCapabilities({ typo: false }), TypeError);
});
