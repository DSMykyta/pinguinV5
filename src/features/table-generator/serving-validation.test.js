/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING VALIDATION TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Коректні та некоректні розміри порції.
 * ║ ЗАЛЕЖНОСТІ: Node test, Serving Validation, Capabilities.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Перевіряє незалежні правила.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseServing, getServingIssue } from './serving-validation.js';
import { resolveTableCapabilities } from './capabilities.js';

test('strict serving grammar and mass only when explicit', () => {
  for (const value of ['100 грам','2 капсули','2 капсули (1,5 грам)','25 мл','0,5 таблетки','2 капсули + 1 таблетка','1 мірна ложка (30 грам)']) assert.ok(parseServing(value), value);
  for (const value of ['','100','0 грам','-5 грам','грам','25 абв','2 капсули +','100 грам (','100 ккал','1,250 грам','0 капсул (5 грам)','1 капсула (0 грам)','5 грам (2 грам)']) assert.equal(parseServing(value),null,value);
  assert.equal(parseServing('2 капсули (5 грам)').massGrams,5);
  assert.equal(parseServing('25 мл').massGrams,null);
  assert.equal(parseServing('2 капсули + 1 таблетка').massGrams,null);
});
test('structure, language and required checks can be disabled independently', () => {
  const row = { kind:'header', layout:'two', name:'Харчова цінність', value:'100' };
  const issue = (value, overrides={}) => getServingIssue({...row,value},'ua',resolveTableCapabilities(overrides))?.code ?? null;
  assert.equal(issue('100'),'serving-structure');
  assert.equal(issue('100',{servingStructureGuard:false}),null);
  assert.equal(issue('100 грамм',{servingStructureGuard:false}),'serving-language');
  assert.equal(issue('100 грамм',{servingLanguageGuard:false}),null);
  assert.equal(issue('100грам',{servingSpacing:false}),null);
  assert.equal(issue(''),'missing-serving');
  assert.equal(issue('',{requiredServingGuard:false}),null);
  assert.equal(issue('0,5 капсулы'),'serving-language');
  assert.equal(issue('0,5 капсули'),null);
});


test('age-qualified alternative servings preserve legitimate imported labels without inferring mass', () => {
  const value = '1 жувальна таблетка (4–8 років), 2 жувальні таблетки (від 9 років)';
  const row = { kind:'header', layout:'two', name:'Харчова цінність', value };
  assert.equal(getServingIssue(row,'ua',resolveTableCapabilities()),null);
  assert.equal(parseServing(value).massGrams,null);
  assert.equal(parseServing('1 капсула (4–8 років), 2 капсули'),null);
  assert.ok(parseServing('1 жувальна мармеладка'));
  assert.equal(parseServing('1 капсула (8–4 років)'),null);
});
