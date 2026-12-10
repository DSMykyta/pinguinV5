/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY SOURCE
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Обмежений серверний snapshot приватного реєстру.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: createGlossarySource(), createServiceAccountToken().
 * ║ ПРИНЦИП: Server only, fail closed.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createSheetTransport } from './sheet-transport.js';
import { SHEETS_ACCESS_MODE, glossaryReadOperations, assembleGlossarySnapshot } from '../../src/core/sheet-access.js';
import { createGlossary } from '../../src/core/glossary.js';

// Retry only idempotent Sheets reads, never mutations or authentication writes.
export async function fetchSheetsRead(fetcher,url,options={}){
  for(let attempt=0;;attempt++){
    const response=await fetcher(url,options);
    if(![429,500,502,503,504].includes(response.status)||attempt>=2)return response;
    await response.body?.cancel?.().catch(()=>{});
    await new Promise(resolve=>setTimeout(resolve,1000*2**attempt+Math.floor(Math.random()*250)));
    options.signal?.throwIfAborted();
  }
}
export function createServiceAccountToken(environment,fetcher=globalThis.fetch,{scope='https://www.googleapis.com/auth/spreadsheets.readonly'}={}){
  let cached=null,pending=null;
  return async function getAccessToken(){
    if(cached&&cached.until>Date.now()+60000)return cached.token;
    if(pending)return pending;
    pending=(async()=>{
      let email=environment.GOOGLE_SERVICE_ACCOUNT_EMAIL,key=environment.GOOGLE_PRIVATE_KEY;
      if(environment.GOOGLE_APPLICATION_CREDENTIALS){
        const account=JSON.parse(await readFile(environment.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
        if(account.type!=='service_account')throw new Error('Service account required');
        email=account.client_email;key=account.private_key;
      }
      if(typeof email!=='string'||typeof key!=='string'||!email||!key)throw new Error('Google credentials not configured');
      const endpoint='https://oauth2.googleapis.com/token',now=Math.floor(Date.now()/1000);
      const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
      const body=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:email,scope,aud:endpoint,iat:now,exp:now+3600});
      const signature=createSign('RSA-SHA256').update(body).sign(key.replace(/\\n/g,'\n')).toString('base64url');
      const res=await fetcher(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:body+'.'+signature})});
      if(!res.ok)throw new Error('Google authorization failed');
      const data=await res.json();
      if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in))throw new Error('Invalid Google token response');
      cached={token:data.access_token,until:Date.now()+data.expires_in*1000};return cached.token;
    })().finally(()=>{pending=null;});
    return pending;
  };
}
export function createGlossarySource({environment=process.env,authorize,getAccessToken=createServiceAccountToken(environment),fetcher=globalThis.fetch,ttl=60000,mode=SHEETS_ACCESS_MODE}={}){
  const reader=createSheetTransport({mode,environment,authorize,getAccessToken,fetcher});
  const operations=Object.values(glossaryReadOperations);
  let cache=null,pending=null,generation=0;
  const read = async (principal,{force=false}={})=>{
    if(!principal)throw new Error('Glossary read forbidden');
    for(const op of operations)if(await authorize(principal,op)!==true)throw new Error('Glossary read forbidden');
    if(!force&&cache&&cache.until>Date.now())return cache.snapshot;
    if(pending)return pending;
    const start=generation;
    const task=(async()=>{
      const snapshot=assembleGlossarySnapshot(await Promise.all(operations.map(op=>reader.read(op,principal))));
      createGlossary(snapshot);
      if(start===generation)cache={snapshot,until:Date.now()+ttl};
      return start===generation?snapshot:cache?.snapshot??snapshot;
    })().finally(()=>{if(pending===task)pending=null;});
    pending=task;return task;
  };
  read.acceptSnapshot=snapshot=>{generation++;pending=null;cache={snapshot,until:Date.now()+ttl};};
  return read;
}
