/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E-ADDITIVES TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка схеми, незалежного джерела та помилок.
 * ║ ЗАЛЕЖНОСТІ: Node.js test.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Незалежний реєстр; без дублювання UI і даних.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { E_ADDITIVE_COLUMNS,parseEAdditives,loadEAdditives,E_ADDITIVE_GUIDE_COLUMNS,parseEAdditiveGuide,loadEAdditiveGuide } from './e-additives.js';
const row=['E101(i)','Рибофлавін','Рибофлавин','Riboflavin','Вітамін B2','','','https://example.org'];
test('existing eight-column and extended eleven-column additive records',()=>{
  const old=parseEAdditives([E_ADDITIVE_COLUMNS.slice(0,8),row]);
  assert.equal(old[0].code,'E101(i)');
  assert.equal(old[0].type,'');
  const next=parseEAdditives([E_ADDITIVE_COLUMNS,[...row,'Барвник','Коротко','Розлого']]);
  assert.equal(next[0].type,'Барвник');
  assert.equal(next[0].longDescription,'Розлого');
  assert.throws(()=>parseEAdditives([E_ADDITIVE_COLUMNS,row,row]),/повторний/);
  assert.throws(()=>parseEAdditives([['bad'],row]),/структура/);
});
test('loads only the additive registry using existing sheet endpoint',async()=>{
  const rows=await loadEAdditives({fetcher:async url=>{
    assert.equal(url,'/api/sheets-read?source=translationEAdditives');
    return {ok:true,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({rows:[E_ADDITIVE_COLUMNS.slice(0,8),row],potentiallyTruncated:false})};
  }});
  assert.equal(rows.length,1);
});


test('photos are optional HTTPS URLs and retain legacy eleven-column compatibility',()=>{
  assert.equal(parseEAdditives([E_ADDITIVE_COLUMNS.slice(0,11),[...row,'Барвник','Коротко','Розлого']])[0].photoUrl,'');
  const full=[...row,'Барвник','Коротко','Розлого','https://example.org/photo.jpg'];
  assert.equal(parseEAdditives([E_ADDITIVE_COLUMNS,full])[0].photoUrl,full.at(-1));
  for(const url of ['javascript:alert(1)','data:image/png;base64,AA','http://example.org/photo.jpg','https://user:password@example.org/p.jpg'])
    assert.throws(()=>parseEAdditives([E_ADDITIVE_COLUMNS,[...full.slice(0,-1),url]]),/фото/);
});

test('source types become individual unique values for shared collection facets',()=>{
  const [record]=parseEAdditives([E_ADDITIVE_COLUMNS,[...row,'Антизлежувач; Емульгатор; Стабілізатор; Емульгатор','Коротко','Розлого']]);
  assert.deepEqual(record.types,['Антизлежувач','Емульгатор','Стабілізатор']);
  assert.ok(Object.isFrozen(record.types));
});


test('EAdditives retries through the public source only for a transient local transport failure',async()=>{
 let calls=0;
 const result=await loadEAdditives({fetcher:async url=>{
  calls++;
  if(typeof url==='string')return {ok:false,status:503,headers:new Headers({'content-type':'application/json'}),json:async()=>({retryable:true,reason:'Google Sheets public transport unavailable'})};
  assert.equal(url.searchParams.get('gid'),'1007');
  return {ok:true,headers:new Headers({'content-type':'text/csv'}),text:async()=>[E_ADDITIVE_COLUMNS,row].map(r=>r.join(',')).join('\n')};
 }});
 assert.equal(result.length,1);assert.equal(calls,2);
});

test('EAdditives reads rearranged columns without changing fields',()=>{
  const source=[E_ADDITIVE_COLUMNS,[...row,'Барвник','Коротко','Розлого','']];
  const reverse=source.map(values=>E_ADDITIVE_COLUMNS.map((_,i)=>values[E_ADDITIVE_COLUMNS.length-1-i]??''));
  assert.deepEqual(parseEAdditives(reverse),parseEAdditives(source));
});


test('E guide reads independent sheet, handles moved columns and rejects unsafe sources',async()=>{
  const values=['example','Група','Опис','Приклад','https://example.org/guide'];
  const source=[E_ADDITIVE_GUIDE_COLUMNS,values];
  const result=await loadEAdditiveGuide({fetcher:async url=>{
    assert.equal(url,'/api/sheets-read?source=translationEAdditiveGuide');
    return {ok:true,headers:new Headers({'content-type':'application/json'}),json:async()=>({rows:source,potentiallyTruncated:false})};
  }});
  assert.equal(result[0].title,'Група');
  assert.deepEqual(parseEAdditiveGuide(source.map(r=>[...r].reverse())),result);
  assert.throws(()=>parseEAdditiveGuide([E_ADDITIVE_GUIDE_COLUMNS,[...values.slice(0,-1),'javascript:alert(1)']]));
  assert.throws(()=>parseEAdditiveGuide([E_ADDITIVE_GUIDE_COLUMNS,values,values]));
  assert.throws(()=>parseEAdditiveGuide([E_ADDITIVE_GUIDE_COLUMNS]));
});
