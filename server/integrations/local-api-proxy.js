/**
 * ╔ PINGUIN NEXT — LOCAL AUTHENTICATED API PROXY
 * ╠ ПРИЗНАЧЕННЯ: Локальний work використовує реальний спільний backend.
 * ║ ЗАЛЕЖНОСТІ: Node fetch, loopback HTTP.
 * ║ ПУБЛІЧНИЙ API: createLocalApiProxy(), verifyLocalApiSession(), requestLocalBackend().
 * ║ ПРИНЦИП: Фіксований HTTPS upstream, без публічного fallback або секретів.
 * ╚
 */
import { request as httpsRequest } from 'node:https';
const upstream = 'https://pinguin-v5.vercel.app';

// Node's HTTPS transport avoids the undici fetch dispatcher and preserves
// separate Set-Cookie headers on all supported Node versions. Never retry a
// submitted login, disable TLS validation, follow redirects or expose secrets.
export function requestLocalBackend(url,options={}){
  const target=new URL(url);
  if(target.origin!==upstream)throw new Error('Invalid backend origin');
  return new Promise((resolve,reject)=>{
    const req=httpsRequest(target,{method:options.method??'GET',headers:options.headers,
      family:4,signal:options.signal,rejectUnauthorized:true},res=>{
      const chunks=[];let length=0;
      res.on('data',chunk=>{
        length+=chunk.length;
        if(length>16_000_000){req.destroy(new Error('Backend response too large'));return;}
        chunks.push(chunk);
      });
      res.on('error',reject);
      res.on('aborted',()=>reject(new Error('Backend response aborted')));
      res.on('end',()=>{
        const headers=new Headers();
        for(const [key,value] of Object.entries(res.headers)){
          if(key==='set-cookie')continue;
          if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
        }
        const cookies=res.headers['set-cookie']??[];
        Object.defineProperty(headers,'getSetCookie',{value:()=>cookies});
        const status=res.statusCode??502;
        if(status>=300&&status<400)return reject(Object.assign(new Error('Unexpected backend redirect'),{code:'BACKEND_REDIRECT'}));
        const bytes=Buffer.concat(chunks);
        resolve({status,ok:status>=200&&status<300,headers,
          text:async()=>bytes.toString('utf8'),json:async()=>JSON.parse(bytes.toString('utf8'))});
      });
    });
    req.on('error',reject);
    req.end(options.body);
  });
}
function backendDiagnostic(error){
  const code=String(error?.cause?.code??error?.code??error?.name??'');
  return /^(?:E[A-Z0-9_]+|UND_ERR_[A-Z_]+|BACKEND_REDIRECT|AbortError|TimeoutError|TypeError)$/.test(code)?code:'BACKEND_UNAVAILABLE';
}
const allowed = new Set(['/api/auth','/api/glossary','/api/sheets-read']);
const loopback = address => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const localHost = host => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? '');
const sessionCookies=req=>String(req.headers.cookie??'').split(';').map(part=>part.trim()).filter(part=>/^__Host-pg-(?:access|refresh)=/.test(part));
const forwardSessionCookies=(response,res)=>{
  const cookies=(response.headers.getSetCookie?.()??[]).filter(value=>/^__Host-pg-(?:access|refresh)=/.test(value));
  if(cookies.length)res.setHeader('Set-Cookie',cookies);
};
// Local private operations use exactly the same production session verifier;
// no local bypass, second JWT configuration or caller-supplied role.
export async function verifyLocalApiSession(req,res,{fetcher=requestLocalBackend}={}){
  const origin=(req.socket.encrypted?'https://':'http://')+req.headers.host;
  if(!loopback(req.socket.remoteAddress)||!localHost(req.headers.host)||
    (req.headers.origin&&req.headers.origin!==origin)||
    (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])))return null;
  const cookies=sessionCookies(req);
  if(!cookies.length)return null;
  try{
    const response=await fetcher(upstream+'/api/auth',{method:'POST',headers:{
      Accept:'application/json','Content-Type':'application/json',Origin:upstream,
      'Sec-Fetch-Site':'same-origin',Cookie:cookies.join('; ')
    },body:JSON.stringify({action:'verify'}),redirect:'error',signal:AbortSignal.timeout(25000)});
    forwardSessionCookies(response,res);
    if(!response.ok)return null;
    const {user}=await response.json();
    return user?.id&&['admin','editor','viewer'].includes(user.role)?user:null;
  }catch{return null;}
}
export function createLocalApiProxy({fetcher=requestLocalBackend}={}) {
  return async (req,res,next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!allowed.has(url.pathname)) return next();
    const send = (status,error,code) => {
      res.statusCode=status;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      res.end(JSON.stringify({error,...(code?{code}:{})}));
    };
    const origin = (req.socket.encrypted?'https://':'http://') + req.headers.host;
    if (!loopback(req.socket.remoteAddress) || !localHost(req.headers.host) ||
        (req.headers.origin && req.headers.origin!==origin) ||
        (req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])))
      return send(403,'Forbidden');
    const post=req.method==='POST';
    if (url.pathname==='/api/auth' ? !post : req.method!=='GET' && !(post&&url.pathname==='/api/glossary'))
      return send(405,'Method not allowed');
    if (post && (req.headers.origin!==origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')))
      return send(403,'Forbidden');
    try {
      const headers={Accept:'application/json'};
      for(const key of ['content-type','x-pg-refresh']) if(req.headers[key]) headers[key]=req.headers[key];
      const cookies=sessionCookies(req);
      if(cookies.length)headers.Cookie=cookies.join('; ');
      if(post){headers.Origin=upstream;headers['Sec-Fetch-Site']='same-origin';}
      let body;
      if(post){
        const chunks=[];let length=0;
        for await(const chunk of req){length+=chunk.length;if(length>64000)return send(413,'Request too large');chunks.push(chunk);}
        body=Buffer.concat(chunks);
      }
      const response=await fetcher(upstream+url.pathname+url.search,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(url.pathname==='/api/auth'?20000:45000)});
      if(!/^application\/json(?:;|$)/i.test(response.headers.get('content-type')??''))return send(502,'Unexpected backend response','BACKEND_NON_JSON');
      res.statusCode=response.status;
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Type','application/json; charset=utf-8');
      forwardSessionCookies(response,res);
      res.end(await response.text());
    }catch(error){const code=backendDiagnostic(error); console.warn('Local Pinguin API:',url.pathname,code); return send(503,'Authenticated backend unavailable',code);}
  };
}
