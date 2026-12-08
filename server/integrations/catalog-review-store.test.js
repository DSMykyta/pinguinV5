import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { serveReviewCompletion } from './catalog-review-handler.js';
import { completedIds, createLocalReviewStore, createGitHubReviewStore, createSheetsReviewStore, createPublicReviewStore, REVIEW_SHEET_ID } from './catalog-review-store.js';

const original = {
  '188': { ua: 'Опис', ru: 'Описание', sources: ['https://example.com'] },
  '42': { ua: 'Інший', ru: 'Другой' },
  '8': { ua: 'Немає пари' },
};

test('one reviews.json retains descriptions while two clients set and clear flags', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'catalog-review-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'reviews.json');
  await writeFile(file, JSON.stringify(original));
  const first = createLocalReviewStore(file), second = createLocalReviewStore(file);
  await Promise.all([first.set('188', true), second.set('42', true)]);
  assert.deepEqual(completedIds(await first.read()), ['42', '188']);
  await second.set('188', false);
  assert.deepEqual(completedIds(await first.read()), ['42']);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {
    ...original, '188': { ...original['188'], completed: false }, '42': { ...original['42'], completed: true },
  });
  await assert.rejects(first.set('8', true), { status: 404 });
  await assert.rejects(first.set('188', 'true'), { status: 400 });
});

test('GitHub conflict re-reads the latest editorial batch before saving completed', async () => {
  let reviews = original, nextConflict = true, writes = 0;
  const store = createGitHubReviewStore({ token: 'test', fetcher: async (url, init = {}) => {
    assert.match(url, /repos\/DSMykyta\/pinguinV5\/contents\/src\/features\/catalog-review\/reviews\.json/);
    const buffer = Buffer.from(JSON.stringify(reviews));
    if (init.method !== 'PUT') return new Response(buffer);
    const sha = createHash('sha1').update('blob ' + buffer.length + '\0').update(buffer).digest('hex');
    const body = JSON.parse(init.body);
    assert.equal(body.branch, 'work');
    assert.equal(body.sha, sha);
    writes++;
    if (nextConflict) {
      nextConflict = false;
      reviews = { ...reviews, '188': { ...reviews['188'], ua: 'Нова редакція' } };
      return Response.json({}, { status: 409 });
    }
    reviews = JSON.parse(Buffer.from(body.content, 'base64'));
    return Response.json({});
  }});
  await store.set('188', true);
  assert.equal(writes, 2);
  assert.equal(reviews['188'].ua, 'Нова редакція');
  assert.equal(reviews['188'].completed, true);
});


test('endpoint rejects cross-origin and disabled deployments before touching storage', async () => {
  let writes = 0;
  const store = { set: async () => { writes++; } };
  const origin = 'https://preview.example';
  const ok = { method: 'PUT', headers: { origin, 'content-type': 'application/json' },
    body: { id: '188', completed: true } };
  async function respond(req, options) {
    let data;
    const res = { setHeader() {}, end(content) { data = JSON.parse(content); } };
    await serveReviewCompletion(req, res, options);
    return [res.statusCode, data];
  }
  assert.equal((await respond({ ...ok, headers: { ...ok.headers, origin: 'https://other.example' } },
    { origin, store }))[0], 403);
  assert.equal((await respond(ok, { origin: null, store: null }))[0], 503);
  assert.equal(writes, 0);
  assert.deepEqual(await respond(ok, { origin, store }), [200, { id: '188', completed: true }]);
  assert.equal(writes, 1);
});


test('Sheets audit resolves reordered columns and rows by exact local_id; only the boolean cell changes', async () => {
  const keys=['audit','name_ua','local_id','new_description_ru','new_description_ua','available','product_url','etalon_id','violation_level'];
  let rows=[[false,'First','536,537','RU','UA',true,'https://etalon.sport-atlet.ua/p/run/h=table','495,496','high'],
    [false,'Second','123','','',false,'','123','critical']];
  const writes=[];
  const store=createSheetsReviewStore({getAccessToken:async()=> 'test',fetcher:async (raw,init={})=>{
    const url=new URL(raw);
    if(url.pathname.endsWith(':batchUpdate')){
      const item=JSON.parse(init.body).requests[0].updateCells;
      assert.equal(item.start.sheetId,REVIEW_SHEET_ID);
      assert.equal(item.fields,'userEnteredValue');
      assert.equal(item.start.columnIndex,0);
      rows[item.start.rowIndex-1][item.start.columnIndex]=item.rows[0].values[0].userEnteredValue.boolValue;
      writes.push(item);
      return Response.json({});
    }
    if(url.pathname.includes('/values/'))return Response.json({values:[keys]});
    const ranges=url.searchParams.getAll('ranges');
    return Response.json({valueRanges:ranges.map(range=>{
      const letter=range.match(/!([A-Z]+)1:/)[1];
      const i=letter.charCodeAt(0)-65;
      return {values:[[keys[i],...rows.map(row=>row[i])]]};
    })});
  }});
  const snapshot=await store.snapshot();
  assert.equal(snapshot.rows[0].ready,true);
  assert.equal(snapshot.rows[0].ids[0],'536,537');
  assert.equal(Object.hasOwn(snapshot.rows[0],'ua'),false);
  rows.reverse();
  await store.set('536,537',true);
  assert.equal(writes[0].start.rowIndex,2);
  assert.deepEqual((await store.snapshot()).completed,['536,537']);
  assert.deepEqual(await store.detail('536,537'),{id:'536,537',ua:'UA',ru:'RU'});
  await store.set('536,537',false);
  assert.deepEqual((await store.snapshot()).completed,[]);
  await assert.rejects(store.set('123',true),{status:409});
  assert.equal(writes.length,2);
});

test('completion API denies unverified sessions and viewer writes before storage',async()=>{
  let calls=0;
  const store={snapshot:async()=>{calls++;return {completed:[],rows:[]};},set:async()=>{calls++;}};
  const origin='http://localhost:5173';
  const response=()=>({statusCode:0,setHeader(){},end(){}});
  const req={method:'PUT',headers:{origin,'content-type':'application/json'},body:{id:'188',completed:true}};
  const res=response();
  await serveReviewCompletion(req,res,{store,origin,authorize:async()=>false});
  assert.equal(res.statusCode,403);
  assert.equal(calls,0);
});

test('public catalog reader projects actual CSV headers without login and cannot write',async()=>{
  const csv='audit,local_id,category_id,etalon_id,product_url,available,violation_level,name_ua,new_description_ua,new_description_ru\r\nFALSE,"536,537",78,495,https://etalon.sport-atlet.ua/p/run/h=table,TRUE,critical,Product,"<p>UA, text</p>","<p>RU</p>"\r\nTRUE,123,78,124,,FALSE,high,Done,,';
  let reads=0;
  const store=createPublicReviewStore({fetcher:async(raw,options)=>{
    reads++;const url=new URL(raw);
    assert.equal(url.origin,'https://docs.google.com');
    assert.equal(url.searchParams.get('gid'),String(REVIEW_SHEET_ID));
    assert.equal(options.credentials,'omit');
    assert.equal(options.method,undefined);
    return new Response(csv,{headers:{'content-type':'text/csv'}});
  }});
  const data=await store.snapshot();
  assert.equal(data.writable,false);
  assert.equal(data.rows.length,2);
  assert.equal(data.rows[0].ids[0],'536,537');
  assert.equal(data.rows[0].available,true);
  assert.deepEqual(data.completed,['123']);
  assert.deepEqual(await store.detail('536,537'),{id:'536,537',ua:'<p>UA, text</p>',ru:'<p>RU</p>'});
  assert.throws(()=>store.set('536,537',true),{status:503});
  assert.equal(reads,2);
});

test('hosted production review requires a session and disables viewer writes',async()=>{
  const {createHostedReviewHandler}=await import('../../api/catalog-review-completion.js');
  let role=null,writes=0;
  const host='pinguin-v5.vercel.app';
  const handler=createHostedReviewHandler({environment:{VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main'},
    accountSession:{read:async()=>role?{role}:null},
    store:{snapshot:async()=>({writable:true,completed:[],rows:[]}),set:async()=>{writes++;}}
  });
  const call=async(method,origin='https://'+host)=>{
    let data;const res={setHeader(){},end(body){data=JSON.parse(body);}};
    await handler({method,headers:{host,origin,'content-type':'application/json'},body:{id:'188',completed:true}},res);
    return [res.statusCode,data];
  };
  assert.equal((await call('GET'))[0],403);
  role='viewer';
  assert.equal((await call('GET'))[1].writable,false);
  assert.equal((await call('PUT'))[0],403);
  role='editor';
  assert.equal((await call('GET'))[1].writable,true);
  assert.equal((await call('PUT','https://example.org'))[0],403);
  assert.equal((await call('PUT'))[0],200);
  assert.equal(writes,1);
});
