/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LANGUAGE CHARM TEST                                                                 ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка алфавітів та нейтральних символів.                                          ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, LanguageCharm.                                                      ║
 * ║ ПУБЛІЧНИЙ API: node --test src/ui/compound-field/language-charm.test.js                            ║
 * ║ ПРИНЦИП: Тести чистої логіки без DOM.                                                              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countForeignLetters } from './language-charm.js';

test('RU and UA reject only foreign Cyrillic letters', () => {
  assert.equal(countForeignLetters('Протеїн', 'ru'), 1);
  assert.equal(countForeignLetters('Протеин', 'ru'), 0);
  assert.equal(countForeignLetters('ІЇЄҐ', 'ru'), 4);
  assert.equal(countForeignLetters('ЁЪЫЭ', 'uk'), 4);
  assert.equal(countForeignLetters('Протеїн', 'ua'), 0);
  assert.equal(countForeignLetters('Протеин', 'uk'), 0);
  assert.equal(countForeignLetters('и\u0306', 'ru'), 0);
  assert.equal(countForeignLetters('ї', 'ru'), 1);
});
test('Latin, formulas, symbols and numbers work in all languages', () => {
  for (const lang of ['uk', 'ru', 'en']) {
    assert.equal(countForeignLetters('Protein; L-Arginine; β; H₂O; 100% café', lang), 0);
  }
  assert.equal(countForeignLetters('Протеин', 'en'), 7);
  assert.equal(countForeignLetters('', 'en'), 0);
  assert.throws(() => countForeignLetters('test', 'xx'), TypeError);
});
