/**
 * ╔ PINGUIN NEXT — LOCAL API PROXY TESTS
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє allowlist, same-origin і передачу сесії.
 * ║ ЗАЛЕЖНОСТІ: Node test, mock HTTPS upstream.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Жодних реальних акаунтів чи секретів.
 * ╚
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalApiProxy,verifyLocalApiSession,requestLocalBackend} from '../../server/integrations/local-api-proxy.js';
const origin='http://localhost:5173';
function req({url='/api/auth',method='POST',headers={},remoteAddress='127.0.0.1',body='{"action":"verify"}'}={}) {
  return {url,method,headers:{host:'localhost:5173',origin,'content-type':'application/json',cookie:'other=private; __Host-pg-access=test',...headers},socket:{remoteAddress},async *[Symbol.asyncIterator](){yield Buffer.from(body);}};
}
function res(){return {headers:{},statusCode:0,setHeader(k,v){this.headers[k]=v;},end(body){this.body=JSON.parse(body);}};}
test('local API uses fixed HTTPS upstream and forwards only shared session cookies',async()=>{
  const proxy=createLocalApiProxy({fetcher:async(url,options)=>{
    assert.equal(url,'https://pinguin-v5.vercel.app/api/auth');
    assert.equal(options.headers.Origin,'https://pinguin-v5.vercel.app');
    assert.equal(options.headers.Cookie,'__Host-pg-access=test');
    assert.equal(options.redirect,'error');
    assert.deepEqual(JSON.parse(options.body.toString()),{action:'verify'});
    const headers=new Headers({'Content-Type':'application/json'});headers.append('Set-Cookie','__Host-pg-access=renewed; Secure; HttpOnly; Path=/');headers.append('Set-Cookie','unrelated=1');
    return new Response('{"user":{"id":"test"}}',{headers});
  }});
  const output=res();await proxy(req(),output,()=>assert.fail('not handled'));
  assert.equal(output.statusCode,200);
  assert.deepEqual(output.headers['Set-Cookie'],['__Host-pg-access=renewed; Secure; HttpOnly; Path=/']);
});
test('local proxy rejects remote and cross-origin access and has no private arbitrary endpoints',async()=>{
  const proxy=createLocalApiProxy({fetcher:()=>assert.fail('network')});
  for(const input of [req({remoteAddress:'192.0.2.1'}),req({headers:{origin:'https://evil.example'}}),req({headers:{host:'evil.example'}})]) {
    const output=res();await proxy(input,output,()=>assert.fail());assert.equal(output.statusCode,403);
  }
  let next=false;await proxy(req({url:'/api/other'}),res(),()=>{next=true;});assert.equal(next,true);
});

test('local private API verifies the shared session and forwards only account cookies',async()=>{
  const output=res();
  let calls=0;
  const fetcher=async(url,options)=>{
    calls++;
    assert.equal(url,'https://pinguin-v5.vercel.app/api/auth');
    assert.equal(options.headers.Cookie,'__Host-pg-access=test');
    assert.equal(options.headers.Origin,'https://pinguin-v5.vercel.app');
    assert.deepEqual(JSON.parse(options.body),{action:'verify'});
    return Response.json({user:{id:'u1',role:'editor'}});
  };
  assert.equal(await verifyLocalApiSession(req({headers:{cookie:''}}),output,{fetcher}),null);
  assert.equal(await verifyLocalApiSession(req({remoteAddress:'192.0.2.1'}),output,{fetcher}),null);
  assert.equal(calls,0);
  assert.deepEqual(await verifyLocalApiSession(req(),output,{fetcher}),{id:'u1',role:'editor'});
  assert.equal(calls,1);
  assert.equal(await verifyLocalApiSession(req(),output,{fetcher:async()=>Response.json({}, {status:401})}),null);
});

test('local auth proxy rejects upstream HTML and exposes only safe transport diagnostics',async()=>{
  const html=createLocalApiProxy({fetcher:async()=>new Response('<html>upstream error</html>',{status:502,headers:{'Content-Type':'text/html'}})});
  const first=res();await html(req(),first,()=>assert.fail());assert.equal(first.statusCode,502);assert.equal(first.body.code,'BACKEND_NON_JSON');
  const fail=createLocalApiProxy({fetcher:async()=>{throw Object.assign(new Error('private details'),{code:'ECONNRESET'});}});
  const second=res();await fail(req(),second,()=>assert.fail());assert.equal(second.statusCode,503);assert.equal(second.body.code,'ECONNRESET');
  assert.equal(JSON.stringify(second.body).includes('private details'),false);
  assert.throws(()=>requestLocalBackend('https://example.org/api/auth'),/Invalid backend origin/);
});
