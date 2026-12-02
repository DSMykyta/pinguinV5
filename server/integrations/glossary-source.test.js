/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY SOURCE TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка обмежених діапазонів та кешу.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Server only, fail closed.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlossarySource} from './glossary-source.js';
import {TERM_COLUMNS,FORM_COLUMNS,CORRECTION_COLUMNS,INVARIANT_COLUMNS} from '../../src/core/glossary.js';
test('private dictionary reads fixed ranges, rechecks permission on cache hits',async()=>{
 const calls=[];
 const load=createGlossarySource({mode:'authenticated',environment:{SPREADSHEET_ID_TRANSLATIONS:'private-book'},
  authorize:p=>p?.allowed===true,getAccessToken:()=> 'token',
  fetcher:async url=>{
   const path=decodeURIComponent(url.pathname);calls.push(path);
   const values=path.includes("'Units'")?[TERM_COLUMNS,[58,'unit','г','г','g','','','','','','unit.g']]:path.includes("'Invariants'")?[INVARIANT_COLUMNS,[521,'brand','PepForm®','','']]:path.includes("'Corrections'")?[CORRECTION_COLUMNS]:path.includes("'Terms'")?[TERM_COLUMNS,['ingredient.milk','ingredient','молоко','молоко','milk']]:
     [FORM_COLUMNS,['serving.gram','грам','грамм','gram','грам','грам','грам','грамм','грамм','грамм','grams']];
   return {ok:true,json:async()=>({values})};
  }});
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.deepEqual(calls,[]);
 const snapshot=await load({allowed:true});
 assert.equal(snapshot.terms[1][4],'milk');
 assert.deepEqual(calls.sort(),["/v4/spreadsheets/private-book/values/'Corrections'!A1:K10000","/v4/spreadsheets/private-book/values/'Invariants'!A1:E10000","/v4/spreadsheets/private-book/values/'ServingForms'!A1:O10000","/v4/spreadsheets/private-book/values/'Terms'!A1:K10000","/v4/spreadsheets/private-book/values/'Units'!A1:K10000"]);
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.equal(await load({allowed:true}),snapshot);
 assert.equal(calls.length,5);
});

test('public glossary reads both actual tab GIDs, validates snapshot, and refresh bypasses cache',async()=>{
 const calls=[];
 const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const load=createGlossarySource({mode:'public',environment:{},authorize:p=>p?.allowed===true,fetcher:async url=>{
  const gid=url.searchParams.get('gid');calls.push(gid);assert.equal(url.searchParams.has('range'),false);
  const rows=gid==='1004'?[TERM_COLUMNS,[58,'unit','г','г','g','','','','','','unit.g']]:gid==='1005'?[INVARIANT_COLUMNS,[521,'brand','PepForm®','','']]:gid==='1006'?[CORRECTION_COLUMNS]:gid==='965192279'?[TERM_COLUMNS,[1,'ingredient','какао-порошок','какао-порошок','cocoa powder']]:
    [FORM_COLUMNS,[1,'грам','грамм','gram','грам','грам','грам','грамм','грамм','грамм','grams']];
  return {ok:true,headers:new Headers({'content-type':'text/csv; charset=utf-8'}),text:async()=>csv(rows)};
 }});
 const principal={allowed:true};
 const first=await load(principal);
 assert.equal(first.terms[1][4],'cocoa powder');
 assert.equal(await load(principal),first);
 const second=await load(principal,{force:true});assert.notEqual(second,first);
 assert.deepEqual(calls.sort(),['1001','1001','1004','1004','1005','1005','1006','1006','965192279','965192279']);
});
