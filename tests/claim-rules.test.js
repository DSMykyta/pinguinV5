/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM RULES TESTS                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє правила, межі фраз і винятки.                                                ║
 * ║ ЗАЛЕЖНОСТІ: Node test, claim-rules.js.                                                              ║
 * ║ ПУБЛІЧНИЙ API: Node test.                                                                           ║
 * ║ ПРИНЦИП: Збіг зберігає текст і точні зміщення.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { parseClaimRules, scanClaimText } from '../src/core/claim-rules.js';

const headers = ['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'];
const rule = (id, level, kind, pattern, exclude = '', enabled = true) =>
  [id, level, kind, 'uk', pattern, exclude, 'Причина', 'https://example.org/rule', 'ст. 4', enabled];

test('literal token boundaries, apostrophes, original UTF-16 offsets and source attribution', () => {
  const rules = parseClaimRules([headers, rule('a', 'review', 'phrase', "ЗДОРОВ’Я СЕРЦЯ|ігредієнт")]);
  const text = "❤️ Для ЗДОРОВ'Я\u00a0серця, а не нездоров’я серця.";
  const [hit] = scanClaimText(text, rules);
  assert.equal(hit.matchedText, "ЗДОРОВ'Я\u00a0серця");
  assert.equal(hit.start, text.indexOf('ЗДОРОВ'));
  assert.equal(hit.end, hit.start + hit.matchedText.length);
  assert.equal(hit.ruleId, 'a');
  assert.equal(hit.sourceUrl, 'https://example.org/rule');
  assert.equal(hit.sourceRef, 'ст. 4');
  assert.equal(scanClaimText(text, rules).length, 1);
});

test('context templates handle bounded gaps, word prefixes and sentence boundaries', () => {
  const rules = parseClaimRules([headers, rule('a', 'prohibited', 'template', 'позбав* ... бол*|схудн* ... кг')]);
  assert.deepEqual(scanClaimText('Позбавляє навіть сильного болю, а також схуднете на 5 кг.', rules)
      .map(hit => hit.matchedText), ['Позбавляє навіть сильного болю','схуднете на 5 кг']);
  assert.equal(scanClaimText('Позбавляє. Інша причина болю. Позбавляє один два три чотири п’ять болю.', rules).length, 0);
  assert.equal(scanClaimText('Позбавляє\nболю.', rules).length, 0);
});

test('negations suppress only overlapping occurrences in their own clause', () => {
  const rules = parseClaimRules([headers, rule('a', 'prohibited', 'template', 'лікув*', 'не призначений для лікування|не для лікування')]);
  const text = 'Не для лікування, але виробник обіцяє лікувати. Інша заявка щодо лікування.';
  assert.deepEqual(scanClaimText(text, rules).map(hit => hit.matchedText), ['лікувати','лікування']);
});

test('stronger and then longer matches win overlaps, with stable ordering', () => {
  const rules = parseClaimRules([headers,
    rule('a', 'internal', 'phrase', 'лікує артрит'),
    rule('b', 'prohibited', 'phrase', 'лікує'),
    rule('c', 'prohibited', 'phrase', 'лікує артрит'),
    rule('d', 'review', 'phrase', 'доза'),
    rule('e', 'prohibited', 'phrase', 'доза', '', false)]);
  assert.deepEqual(scanClaimText('Лікує артрит; доза.', rules).map(hit => hit.ruleId), ['c','d']);
});

test('invalid schemas and unsupported template syntax fail closed', () => {
  assert.throws(() => parseClaimRules([['pattern'], ['антиоксидант']]), /rule_id/);
  assert.throws(() => parseClaimRules([headers, rule('a','review','template','(a+)+')]), /a/);
  assert.throws(() => parseClaimRules([headers, rule('a','review','template','по* ... лікув*')]), /a/);
  assert.throws(() => parseClaimRules([headers, rule('a','review','phrase','тест'), rule('a','review','phrase','інший')]), /a/);
});

test('conditional claim templates match a quantity, not arbitrary words', () => {
  const rows = [
    ['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'],
    ['weight-test','prohibited','template','uk','схудн* ... # кг','','Кількість втраченої ваги','','','true'],
  ];
  const rules = parseClaimRules(rows);
  assert.equal(scanClaimText('Ви схуднете на 2,5 кг за тиждень.', rules)[0].matchedText, 'схуднете на 2,5 кг');
  assert.equal(scanClaimText('Ви схуднете. Упаковка 2 кг.', rules).length, 0);
  assert.equal(scanClaimText('Товар масою 2 кг.', rules).length, 0);
});

test('multiword claims match Ukrainian inflection changes and ignore neutral instructions', () => {
  const rows = [
    ['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'],
    ['inflammation','prohibited','template','uk','зменш* ... інтенсивн* ... запальн* процес*','не зменшує','Лікувальна обіцянка','','','true'],
    ['mobility','review','template','uk','підвищ* ... рухлив* ... суглоб*','','Умови твердження','','','true'],
  ];
  const rules = parseClaimRules(rows);
  assert.equal(scanClaimText('Зменшує інтенсивність запальних процесів.', rules)[0].level, 'prohibited');
  assert.equal(scanClaimText('Для підвищення рухливості суглобів.', rules)[0].level, 'review');
  assert.deepEqual(scanClaimText('Не зменшує інтенсивність запальних процесів. При наявності протипоказань.', rules), []);
  assert.deepEqual(scanClaimText('Склад: незамінні амінокислоти, 90 мг вітаміну С. Состав: незаменимые аминокислоты.', rules), []);
});

test('claim rules are independent of physical column order',()=>{
  const rows=[headers,rule('a','review','phrase','тест')];
  const reverse=rows.map(row=>headers.map((_,i)=>row[headers.length-1-i]??''));
  assert.deepEqual(parseClaimRules(reverse),parseClaimRules(rows));
});
