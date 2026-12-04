/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET ACCESS TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірки єдиного каталогу й транспорту.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Єдина конфігурація, без секретів у клієнті.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import {publicSheetBooks,readPublicSheet,readSheet,readLocalSheet,resolveSheetOperation} from './sheet-access.js';
test('verified public catalog contains 44 sheet sources and never exposes private users or price',async()=>{
 assert.equal(Object.values(publicSheetBooks).reduce((n,b)=>n+Object.keys(b.sheets).length,0),44);
 for(const key of ['users.Users','price.Price','tasks','__proto__','main.NotExists'])
  assert.throws(()=>resolveSheetOperation(key),/Unsupported/);
 const data=await readPublicSheet('main.Brands',{fetcher:async(url,options)=>{
  assert.equal(url.hostname,'docs.google.com');assert.equal(url.searchParams.get('gid'),'653695455');
  assert.equal(options.credentials,'omit');
  return {ok:true,headers:new Headers({'Content-Type':'text/csv'}),text:async()=> 'id,name\r\n1,"brand, inc"\r\n'};
 }});
 assert.deepEqual(data,{rows:[['id','name'],['1','brand, inc']],potentiallyTruncated:false});
 await assert.rejects(readPublicSheet('translationTerms',{fetcher:async()=>({ok:true,headers:new Headers({'Content-Type':'text/html'})})}),/Expected public CSV/);
});
test('authenticated client never falls back to public or sends a token to Google',async()=>{
 await assert.rejects(readSheet('banned',{mode:'authenticated',fetcher:()=>assert.fail('network')}),/session required/);
 await assert.rejects(readSheet('banned',{mode:'authenticated',token:'test',fetcher:async(url,opts)=>{
  assert.equal(url,'/api/sheets-read?source=banned');assert.equal(opts.headers.Authorization,'Bearer test');
  return {ok:false,status:403};
 }}),/403/);
});

test('translation CSV requests the actual tab without an out-of-grid range',async()=>{
 for(const [operation,gid] of [['translationTerms','965192279'],['translationForms','1001'],['translationUnits','1004'],['translationCorrections','1006'],['translationEAdditives','1007'],['translationEAdditiveGuide','1016'],['translationBannedClaims','208671340'],['translationBrands','1015']]){
  const result=await readPublicSheet(operation,{fetcher:async(url,opts)=>{
   assert.equal(url.searchParams.get('gid'),gid);
   assert.equal(url.searchParams.has('range'),false);
   assert.equal(opts.credentials,'omit');
   return {ok:true,headers:new Headers({'Content-Type':'text/csv; charset=utf-8'}),text:async()=> 'id,name,,,,,,,,,,,,\r\n1,coffee,,,,,,,,,,,,'};
  }});
  assert.equal(result.rows[1][1],'coffee');
  assert.equal(result.potentiallyTruncated,false);
 }
});


test('public translation reads ignore stale local writer ID and retry transient failures',async()=>{
 let calls=0;
 const result=await readPublicSheet('translationEAdditives',{environment:{SPREADSHEET_ID_TRANSLATIONS:'old-book'},fetcher:async url=>{
  assert.ok(url.pathname.includes(publicSheetBooks.translations.id));
  if(++calls===1)throw new TypeError('fetch failed');
  return {ok:true,headers:new Headers({'content-type':'text/csv'}),text:async()=> 'e_code,name\nE100,Curcumin'};
 }});
 assert.equal(calls,2);assert.equal(result.rows[1][0],'E100');
 calls=0;
 await assert.rejects(readPublicSheet('translationEAdditives',{fetcher:async()=>{calls++;return {ok:false,status:403};}}),/403/);
 assert.equal(calls,1);
});

test('known local operation missing on an older server can read the registered public tab',async()=>{
 const calls=[];
 const data=await readLocalSheet('translationBrands',{fetcher:async url=>{
  calls.push(String(url));
  if(calls.length===1)return {ok:false,status:404,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({error:'unsupported-source',reason:'Перезапустіть npm run dev.'})};
  assert.equal(url.searchParams.get('gid'),'1015');
  return {ok:true,headers:new Headers({'Content-Type':'text/csv'}),text:async()=> 'local_id,notation\n1,Example'};
 }});
 assert.equal(calls.length,2);assert.equal(data.rows[1][1],'Example');
});

test('older local server generic unavailable uses the existing public reader for known sources',async()=>{
 const calls=[];
 const data=await readLocalSheet('translationBrands',{fetcher:async url=>{
  calls.push(String(url));
  if(calls.length===1)return {ok:false,status:503,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({error:'unavailable',reason:'Google Sheets network or configuration error',retryable:false})};
  assert.equal(url.searchParams.get('gid'),'1015');
  return {ok:true,headers:new Headers({'Content-Type':'text/csv'}),text:async()=> 'local_id,notation\n1,Example'};
 }});
 assert.equal(calls.length,2);assert.equal(data.rows[1][1],'Example');
});
test('local authorization and schema failures never fall back to public CSV',async()=>{
 for(const [status,reason] of [[403,'forbidden'],[503,'Invalid CSV or range'],[503,'Public Google Sheets read failed: 403']]){
  let calls=0;
  await assert.rejects(readLocalSheet('translationBrands',{fetcher:async()=>{
   calls++;return {ok:false,status,headers:new Headers({'Content-Type':'application/json'}),json:async()=>({error:'unavailable',reason,retryable:false})};
  }}),new RegExp(reason));
  assert.equal(calls,1);
 }
});
