/**
 * ╔ PINGUIN NEXT — LOCAL AUTHENTICATED API PROXY
 * ╠ ПРИЗНАЧЕННЯ: Локальний work використовує реальний спільний backend.
 * ║ ЗАЛЕЖНОСТІ: Node fetch, loopback HTTP.
 * ║ ПУБЛІЧНИЙ API: createLocalApiProxy(), verifyLocalApiSession().
 * ║ ПРИНЦИП: Фіксований HTTPS upstream, без публічного fallback або секретів.
 * ╚
 */
const upstream = 'https://pinguin-v5.vercel.app';
const allowed = new Set(['/api/auth','/api/glossary','/api/sheets-read']);
const loopback = address => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const localHost = host => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? '');
const sessionCookies=req=>String(req.headers.cookie??'').split(';').map(part=>part.trim()).filter(part=>/^__Host-pg-(?:access|refresh)=/.test(part));
const forwardSessionCookies=(response,res)=>{
  const cookies=response.headers.getSetCookie().filter(value=>/^__Host-pg-(?:access|refresh)=/.test(value));
  if(cookies.length)res.setHeader('Set-Cookie',cookies);
};
// Local private operations use exactly the same production session verifier;
// no local bypass, second JWT configuration or caller-supplied role.
export async function verifyLocalApiSession(req,res,{fetcher=globalThis.fetch}={}){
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
export function createLocalApiProxy({fetcher=globalThis.fetch}={}) {
  return async (req,res,next) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (!allowed.has(url.pathname)) return next();
    const send = (status,error) => {
      res.statusCode=status;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      res.end(JSON.stringify({error}));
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
      const response=await fetcher(upstream+url.pathname+url.search,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(45000)});
      res.statusCode=response.status;
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Type','application/json; charset=utf-8');
      forwardSessionCookies(response,res);
      res.end(await response.text());
    }catch{return send(503,'Authenticated backend unavailable');}
  };
}
