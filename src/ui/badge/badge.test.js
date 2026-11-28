/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BADGE UNIT TEST                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє форматування числового Badge.                                                   ║
 * ║ ЗАЛЕЖНОСТІ: node:test, node:assert, badge.js.                                                          ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                            ║
 * ║ ПРИНЦИП: DOM не потрібний для pure formatter.                                                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBadgeCount } from './badge.js';

test('badge count handles zero and maximum without losing the source number', () => {
  assert.equal(formatBadgeCount(0), '0');
  assert.equal(formatBadgeCount(1), '1');
  assert.equal(formatBadgeCount(99), '99');
  assert.equal(formatBadgeCount(100), '99+');
  assert.equal(formatBadgeCount(1000, 999), '999+');
  for (const invalid of [-1, 1.5, NaN, Infinity, '1', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => formatBadgeCount(invalid), RangeError);
  }
  assert.throws(() => formatBadgeCount(1, 0), RangeError);
});
