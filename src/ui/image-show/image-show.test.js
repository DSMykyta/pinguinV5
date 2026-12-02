/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE SHOW TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка розміщення preview у viewport.
 * ║ ЗАЛЕЖНОСТІ: node:test, node:assert/strict, ImageShow.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Чиста геометрія без DOM.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {imageShowPosition} from './image-show.js';
test('preview flips at viewport edges',()=>{
  assert.deepEqual(imageShowPosition(20,20,100,100,800,600),{left:40,top:40});
  assert.deepEqual(imageShowPosition(790,590,100,100,800,600),{left:670,top:470});
});
