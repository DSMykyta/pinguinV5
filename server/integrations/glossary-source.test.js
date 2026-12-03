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
import {MORPHOLOGY_SHEET_COLUMNS,CONNECTOR_COLUMNS,NORMALIZATION_COLUMNS} from '../../src/core/glossary-rules.js';
const extra={ScientificNames:INVARIANT_COLUMNS,BrandedIngredients:INVARIANT_COLUMNS,Morphology:MORPHOLOGY_SHEET_COLUMNS,Connectors:CONNECTOR_COLUMNS,Normalization:NORMALIZATION_COLUMNS};
const byGid={'1010':extra.ScientificNames,'1011':extra.BrandedIngredients,'1012':extra.Morphology,'1013':extra.Connectors,'1014':extra.Normalization};
test('private dictionary reads fixed ranges, rechecks permission on cache hits',async()=>{
 const calls=[];
 const load=createGlossarySource({mode:'authenticated',environment:{SPREADSHEET_ID_TRANSLATIONS:'private-book'},
  authorize:p=>p?.allowed===true,getAccessToken:()=> 'token',
  fetcher:async url=>{
   const path=decodeURIComponent(url.pathname);calls.push(path);
   const additional=Object.keys(extra).find(n=>path.includes("'"+n+"'"));
   const values=additional?[extra[additional]]:path.includes("'Units'")?[TERM_COLUMNS,[58,'unit','г','г','g','','','','','','unit.g']]:path.includes("'Invariants'")?[INVARIANT_COLUMNS,[521,'brand','PepForm®','','']]:path.includes("'Corrections'")?[CORRECTION_COLUMNS]:path.includes("'Terms'")?[TERM_COLUMNS,['ingredient.milk','ingredient','молоко','молоко','milk']]:
     [FORM_COLUMNS,['serving.gram','грам','грамм','gram','грам','грам','грам','грамм','грамм','грамм','grams']];
   return {ok:true,json:async()=>({values})};
  }});
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.deepEqual(calls,[]);
 const snapshot=await load({allowed:true});
 assert.equal(snapshot.terms[1][4],'milk');
 assert.deepEqual(calls.sort(),["BrandedIngredients'!A1:E10000","Connectors'!A1:L10000","Corrections'!A1:K10000","Invariants'!A1:E10000","Morphology'!A1:L20000","Normalization'!A1:F10000","ScientificNames'!A1:E10000","ServingForms'!A1:O10000","Terms'!A1:K10000","Units'!A1:K10000"].map(s=>"/v4/spreadsheets/private-book/values/'"+s));
 await assert.rejects(load({allowed:false}),/forbidden/);
 assert.equal(await load({allowed:true}),snapshot);
 assert.equal(calls.length,10);
});

test('public glossary reads both actual tab GIDs, validates snapshot, and refresh bypasses cache',async()=>{
 const calls=[];
 const csv=rows=>rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const load=createGlossarySource({mode:'public',environment:{},authorize:p=>p?.allowed===true,fetcher:async url=>{
  const gid=url.searchParams.get('gid');calls.push(gid);assert.equal(url.searchParams.has('range'),false);
  const rows=byGid[gid]?[byGid[gid]]:gid==='1004'?[TERM_COLUMNS,[58,'unit','г','г','g','','','','','','unit.g']]:gid==='1005'?[INVARIANT_COLUMNS,[521,'brand','PepForm®','','']]:gid==='1006'?[CORRECTION_COLUMNS]:gid==='965192279'?[TERM_COLUMNS,[1,'ingredient','какао-порошок','какао-порошок','cocoa powder']]:
    [FORM_COLUMNS,[1,'грам','грамм','gram','грам','грам','грам','грамм','грамм','грамм','grams']];
  return {ok:true,headers:new Headers({'content-type':'text/csv; charset=utf-8'}),text:async()=>csv(rows)};
 }});
 const principal={allowed:true};
 const first=await load(principal);
 assert.equal(first.terms[1][4],'cocoa powder');
 assert.equal(await load(principal),first);
 const second=await load(principal,{force:true});assert.notEqual(second,first);
 assert.deepEqual(calls.sort(),['1001','1001','1004','1004','1005','1005','1006','1006','1010','1010','1011','1011','1012','1012','1013','1013','1014','1014','965192279','965192279']);
});
