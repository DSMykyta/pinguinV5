/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє структуру, порожній реєстр, читання.
 * ║ ЗАЛЕЖНОСТІ: Node.js test, Brands.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Без звернень до живої книги.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAND_COLUMNS, parseBrands, splitBrands, loadBrands } from './brands.js';
const row=['1','','Example','EX; Example Nutrition','https://example.org','США','Короткий опис','Краткое описание'];
test('empty registry and valid records',()=>{
  assert.deepEqual(parseBrands([BRAND_COLUMNS]),[]);
  assert.deepEqual(parseBrands([BRAND_COLUMNS,row])[0],{id:'1',parentId:'',name:'Example',aliases:'EX; Example Nutrition',sourceUrl:'https://example.org',countryUk:'США',descriptionShortUk:'Короткий опис',descriptionShortRu:'Краткое описание',photoUrl:''});
  assert.throws(()=>parseBrands([BRAND_COLUMNS,row,row]),/повторний/);
  assert.throws(()=>parseBrands([['bad'],row]),/структура/);
  assert.throws(()=>parseBrands([BRAND_COLUMNS,[...row.slice(0,4),'javascript:alert(1)']]),/джерело/);
});
test('reads new glossary tab using shared local endpoint',async()=>{
  const records=await loadBrands({fetcher:async url=>{
    assert.equal(url,'/api/sheets-read?source=translationBrands');
    return {ok:true,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({rows:[BRAND_COLUMNS,row],potentiallyTruncated:false})};
  }});
  assert.equal(records.length,1);
});

test('brand lines resolve parent IDs independently of row order',()=>{
  const line=['2','1','Example Line'];
  const records=parseBrands([BRAND_COLUMNS,line,row]);
  assert.equal(records[0].parentId,'1');
  assert.equal(records[1].parentId,'');
  assert.throws(()=>parseBrands([BRAND_COLUMNS,line]),/Невідомий parent_id/);
  assert.throws(()=>parseBrands([BRAND_COLUMNS,['1','1','Example']]),/Циклічний parent_id/);
  assert.throws(()=>parseBrands([BRAND_COLUMNS,['1','2','Example'],line]),/Циклічний parent_id/);
});

test('brand identity and parent link survive reordered physical columns',()=>{
  const reorder=values=>[...BRAND_COLUMNS].reverse().map(key=>values[BRAND_COLUMNS.indexOf(key)]??'');
  const line=['2','1','Example Line'];
  assert.deepEqual(parseBrands([reorder(BRAND_COLUMNS),reorder(line),reorder(row)]),parseBrands([BRAND_COLUMNS,line,row]));
});

test('Brands accepts optional HTTPS logo and the original eight-column schema',()=>{
  assert.equal(parseBrands([BRAND_COLUMNS.slice(0,8),row])[0].photoUrl,'');
  assert.equal(parseBrands([BRAND_COLUMNS,[...row,'https://example.org/logo.webp']])[0].photoUrl,'https://example.org/logo.webp');
  assert.throws(()=>parseBrands([BRAND_COLUMNS,[...row,'javascript:alert(1)']]),/фото/);
});

test('brands and lines are disjoint and parent names resolve by stable ID',()=>{
 const groups=splitBrands(parseBrands([BRAND_COLUMNS,['2','1','Example Line'],row]));
 assert.deepEqual(groups.brands.map(x=>x.id),['1']);
 assert.deepEqual(groups.lines.map(x=>[x.id,x.parentId,x.parentName]),[['2','1','Example']]);
});
