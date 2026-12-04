/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET COLUMN TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє перестановки, пропуски й колізії.
 * ║ ЗАЛЕЖНОСТІ: Node.js test, Sheet Columns.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Стабільні ID, без Google API.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSheetColumns,projectSheetRows,matchesSheetColumns } from './sheet-columns.js';
const schema=['local_id','notation','parent_id'];
test('keys survive arbitrary physical order, blank columns and sparse cells',()=>{
  const rows=[['parent_id','','notation','local_id'],['7','','Line','9'],['','','Root','7']];
  const layout=resolveSheetColumns(rows[0],schema);
  assert.equal(layout.index('local_id'),3);
  assert.deepEqual(projectSheetRows(rows,schema),[schema,['9','Line','7'],['7','Root','']]);
});
test('duplicate missing and unnamed populated headers fail closed',()=>{
  for(const row of [['local_id','local_id','notation','parent_id'],['notation','parent_id'],['local_id','notation','parent_id','bad']])
    assert.equal(matchesSheetColumns(row,schema),false);
  assert.throws(()=>projectSheetRows([['local_id','','notation','parent_id'],['9','unmapped','Line','7']],schema),/unnamed/);
});
test('documented legacy optional suffix is order-independent',()=>{
  assert.deepEqual(projectSheetRows([['notation','local_id'],['Root',7]],schema,{widths:[2,3]}),[schema.slice(0,2),[7,'Root']]);
});
