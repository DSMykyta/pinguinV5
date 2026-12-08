/**
 * ╔ PINGUIN NEXT — HOSTED CATALOG REVIEW
 * ╠ ПРИЗНАЧЕННЯ: Спільні галочки на захищеному Vercel Preview.
 * ║ ЗАЛЕЖНОСТІ: Vercel Deployment Protection, Google Sheets ReviewStore.
 * ║ ПУБЛІЧНИЙ API: GET/PUT /api/catalog-review-completion.
 * ║ ПРИНЦИП: Лише дозвіл Preview і серверний Service Account; Production вимкнено.
 * ╚
 */
import { createSheetsReviewStore } from '../server/integrations/catalog-review-store.js';
import { createServiceAccountToken } from '../server/integrations/glossary-source.js';
import { session } from '../server/auth/session.js';
import { serveReviewCompletion } from '../server/integrations/catalog-review-handler.js';

const store = createSheetsReviewStore({getAccessToken:createServiceAccountToken(process.env,globalThis.fetch,{scope:'https://www.googleapis.com/auth/spreadsheets'})});
export default function handler(req, res) {
  const host = req.headers.host;
  const env = process.env;
  const enabled = env.VERCEL_ENV === 'preview' && env.CATALOG_REVIEW_SYNC_ENABLED === '1' &&
    env.VERCEL_GIT_COMMIT_REF === 'work' &&
    typeof host === 'string' && host.endsWith('.vercel.app') &&
    [env.VERCEL_URL, env.VERCEL_BRANCH_URL].includes(host);
  return serveReviewCompletion(req, res, {
    store: enabled ? store : null,
    authorize: async (request,response) => {
      const account=await session.read(request,response);
      return request.method==='GET'?['admin','editor','viewer'].includes(account?.role):['admin','editor'].includes(account?.role);
    },
    origin: enabled ? 'https://' + host : null,
  });
}
