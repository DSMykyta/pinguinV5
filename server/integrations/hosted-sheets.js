/**
 * ╔ PINGUIN NEXT — HOSTED SHEETS
 * ╠ ПРИЗНАЧЕННЯ: Спільний авторизований transport для hosted API.
 * ║ ЗАЛЕЖНОСТІ: account session, sheet transport, glossary source.
 * ║ ПУБЛІЧНИЙ API: createHostedSheetsHandler().
 * ║ ПРИНЦИП: Лише allowlist; немає публічного fallback або відкритого writer.
 * ╚
 */
import { session as accountSession } from '../auth/session.js';
import { sendJson } from '../auth/handler.js';
import { createServiceAccountToken, createGlossarySource } from './glossary-source.js';
import { createSheetTransport } from './sheet-transport.js';
import { resolveSheetOperation } from '../../src/core/sheet-access.js';
import { isWorkPreview } from './release-mode.js';

export function createHostedSheetsHandler(kind,{environment=process.env,session=accountSession,
  getAccessToken=createServiceAccountToken(environment),fetcher=globalThis.fetch}={}) {
  const authorize = account => ['admin','editor','viewer'].includes(account?.role);
  const options = {mode:'authenticated',environment,authorize,getAccessToken,fetcher};
  const transport = createSheetTransport(options);
  const glossary = createGlossarySource(options);
  return async (req,res) => {
    // Work preview keeps its existing public CSV fallback. Production is always authenticated.
    if (isWorkPreview(environment))
      return sendJson(res,404,{error:'Not available in work preview'});
    if (req.method !== 'GET') return sendJson(res,405,{error:'Read only'});
    try {
      const account = await session.read(req,res);
      if (!account) return sendJson(res,401,{error:'Authentication required'});
      if (!authorize(account)) return sendJson(res,403,{error:'Insufficient permissions'});
      if (kind === 'glossary') return sendJson(res,200,await glossary(account,{force:req.headers['x-pg-refresh']==='1'}));
      const key = new URL(req.url,'https://localhost').searchParams.get('source');
      try { resolveSheetOperation(key); } catch { return sendJson(res,404,{error:'Unsupported sheet source'}); }
      return sendJson(res,200,await transport.read(key,account));
    } catch { return sendJson(res,503,{error:'Google Sheets unavailable',retryable:false,reason:'Авторизоване джерело недоступне.'}); }
  };
}
