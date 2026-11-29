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
import {TERM_COLUMNS,FORM_COLUMNS} from '../../src/core/glossary.js';
test('private dictionary reads fixed ranges, rechecks permission on cache hits',async()=>{
 const calls=[];
 const load=createGlossarySource({mode:'authenticated',environment:{SPREADSHEET_ID_TRANSLATIONS:'private-book'},
  authorize:p=>p?.allowed===true,getAccessToken:()=> 'token',
  fetcher:async url=>{
   const path=decodeURIComponent(url.pathname);calls.push(path);
   const values=path.includes("'Terms'")?[TERM_COLUMNS,['ingredient.milk','ingredient','молоко','молоко','milk']]:
     [FORM_COLUMNS,['serving.gram','грам','грамм','gram','грам','грам','грам','грамм','грамм','грамм','grams']];
   return {ok:true,json:async()=>({values})};
  }});
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.deepEqual(calls,[]);
 const snapshot=await load({allowed:true});
 assert.equal(snapshot.terms[1][4],'milk');
 assert.deepEqual(calls.sort(),["/v4/spreadsheets/private-book/values/'ServingForms'!A1:L10000","/v4/spreadsheets/private-book/values/'Terms'!A1:K10000"]);
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.equal(await load({allowed:true}),snapshot);
 assert.equal(calls.length,2);
});
