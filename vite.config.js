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
import { createGlossarySource,createServiceAccountToken } from './server/integrations/glossary-source.js';
import { createSheetTransport } from './server/integrations/sheet-transport.js';
import { SHEETS_ACCESS_MODE } from './src/core/sheet-access.js';

const loopback=address=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const localHost=host=>/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host??'');
function glossaryPlugin(environment){
  const authorize=principal=>principal?.local===true;
  const read=createGlossarySource({environment,authorize});
  const transport=createSheetTransport({environment,authorize,getAccessToken:createServiceAccountToken(environment)});
  function install(server){
    server.middlewares.use(async(req,res,next)=>{
      const url=new URL(req.url??'/', 'http://localhost');
      if(!['/api/glossary','/api/sheets-read'].includes(url.pathname))return next();
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      const send=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data));};
      if(req.method!=='GET')return send(405,{error:'method'});
      if(!loopback(req.socket.remoteAddress)||!localHost(req.headers.host)||
        (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host&&req.headers.origin!=='https://'+req.headers.host)||
        (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site'])))
        return send(403,{error:'forbidden'});
      if(SHEETS_ACCESS_MODE==='authenticated'&&!environment.SPREADSHEET_ID_TRANSLATIONS&&url.pathname==='/api/glossary')return send(200,{available:false,reason:'not-configured'});
      try{
        if(url.pathname==='/api/sheets-read')return send(200,await transport.read(url.searchParams.get('source'),{local:true}));
        return send(200,await read({local:true},{force:url.searchParams.get('refresh')==='1'}));
      }
      catch(error){
        // Do not log credentials or downloaded data. The class of failure is
        // needed to diagnose access, HTTP errors and invalid schema separately.
        const message=String(error?.message??'');
        const reason=/Public Google Sheets read failed: \d+/.exec(message)?.[0]??
          (/Expected public CSV/.test(message)?'Expected public CSV':/Invalid glossary|Conflicting serving|Duplicate template|Invalid template/.test(message)?'Invalid glossary schema':/range|CSV/i.test(message)?'Invalid CSV or range':'Google Sheets network or configuration error');
        console.warn('Glossary source unavailable:',reason);
        return send(503,{error:'unavailable',reason});
      }
    });
  }
  return {name:'pg-local-glossary',configureServer:install,configurePreviewServer:install};
}
export default defineConfig(({mode})=>({plugins:[glossaryPlugin({...loadEnv(mode,process.cwd(),''),...process.env})]}));
