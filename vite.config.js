/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LOCAL GLOSSARY DEVELOPMENT
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Локальна серверна інтеграція для dev/preview.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: Vite config.
 * ║ ПРИНЦИП: Server only, fail closed.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { defineConfig, loadEnv } from 'vite';
import { createGlossarySource } from './server/integrations/glossary-source.js';

const loopback=address=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const localHost=host=>/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host??'');
function glossaryPlugin(environment){
  const authorize=principal=>principal?.local===true;
  const read=createGlossarySource({environment,authorize});
  function install(server){
    server.middlewares.use(async(req,res,next)=>{
      if ((req.url ?? '').split('?')[0] !== '/api/glossary') return next();
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
      if(req.method!=='GET')return send(405,{error:'method'});
      if(!loopback(req.socket.remoteAddress)||!localHost(req.headers.host)||
        (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host&&req.headers.origin!=='https://'+req.headers.host)||
        (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])))
        return send(403,{error:'forbidden'});
      if(!environment.SPREADSHEET_ID_TRANSLATIONS)return send(200,{available:false,reason:'not-configured'});
      try{return send(200,await read({local:true}));}
      catch{console.warn('Glossary source unavailable');return send(503,{error:'unavailable'});}
    });
  }
  return {name:'pg-local-glossary',configureServer:install,configurePreviewServer:install};
}
export default defineConfig(({mode})=>({plugins:[glossaryPlugin({...loadEnv(mode,process.cwd(),''),...process.env})]}));
