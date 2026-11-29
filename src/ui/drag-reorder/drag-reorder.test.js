/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — DRAG REORDER TESTS                                                                  ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє обчислення місця в вертикальному списку.                                    ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, drag-reorder.js.                                                    ║
 * ║ ПУБЛІЧНИЙ API: node --test src/ui/drag-reorder/drag-reorder.test.js.                               ║
 * ║ ПРИНЦИП: Незалежна від DOM геометрія; браузерні тести окремо.                                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDragDestination, getDragScrollVelocity } from './drag-reorder.js';

test('drag stays in its slot until the next natural center is crossed', () => {
  const centers = [20, 60, 100, 140];
  assert.equal(getDragDestination(centers, 1, 60), 1);
  assert.equal(getDragDestination(centers, 1, 99), 1);
  assert.equal(getDragDestination(centers, 1, 101), 2);
  assert.equal(getDragDestination(centers, 1, 19), 0);
});
test('variable row heights and either edge map to a valid index', () => {
  const centers = [15, 70, 155, 210];
  assert.equal(getDragDestination(centers, 2, -100), 0);
  assert.equal(getDragDestination(centers, 2, 500), 3);
  assert.equal(getDragDestination(centers, 2, 71), 2);
  assert.equal(getDragDestination(centers, 2, 69), 1);
  assert.equal(getDragDestination([20], 0, 100), 0);
});


test('edge scroll is proportional, symmetric and bounded', () => {
  assert.equal(getDragScrollVelocity(150, 100, 400), 0);
  assert.equal(getDragScrollVelocity(124, 100, 400), -360);
  assert.equal(getDragScrollVelocity(376, 100, 400), 360);
  assert.equal(getDragScrollVelocity(50, 100, 400), -720);
  assert.equal(getDragScrollVelocity(450, 100, 400), 720);
  assert.equal(getDragScrollVelocity(110, 100, 120), 0);
  assert.equal(getDragScrollVelocity(100, 100, 100), 0);
});
