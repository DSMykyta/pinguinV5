/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PAGINATION                                                                           ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реалізація pagination із самостійним контрактом.                                       ║
 * ║ ЗАЛЕЖНОСТІ: node:test, node:assert/strict, ./pagination.js                                          ║
 * ║ ПУБЛІЧНИЙ API: Набір тестів Node.js.                                                                ║
 * ║ ПРИНЦИП: Ізольована поведінка, без зв'язків між features.                                           ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {getPageNumbers,DEFAULT_PAGE_SIZES,formatPaginationStatus} from './pagination.js';

test('legacy page pattern produces first, adjacent pages, ellipsis and last',()=>{
  assert.deepEqual(getPageNumbers(1,1),[1]);
  assert.deepEqual(getPageNumbers(7,4),[1,2,3,4,5,6,7]);
  assert.deepEqual(getPageNumbers(10,5),[1,'…',4,5,6,'…',10]);
  assert.deepEqual(getPageNumbers(10,1),[1,2,3,4,5,'…',10]);
  assert.deepEqual(getPageNumbers(10,9),[1,'…',6,7,8,9,10]);
});
test('page generation ignores invalid totals/pages and owns no global state',()=>{
  assert.deepEqual(getPageNumbers(0,1),[]);
  assert.deepEqual(getPageNumbers(4,9),[]);
  assert.deepEqual(DEFAULT_PAGE_SIZES,[10,25,50,100,0]);
});

test('optional additional count uses parentheses without changing page math',()=>{
  const state={start:0,end:48,total:48};
  assert.equal(formatPaginationStatus(state),'Показано 48 з 48');
  assert.equal(formatPaginationStatus(state,73),'Показано 48 з 48 (73)');
  assert.equal(formatPaginationStatus({start:25,end:48,total:48},73),'Показано 23 з 48 (73)');
  assert.equal(formatPaginationStatus({start:0,end:0,total:0},0),'Показано 0 з 0 (0)');
});
