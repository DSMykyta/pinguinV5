/**
 * ╔ PINGUIN NEXT — HOSTED CATALOG REVIEW
 * ╠ ПРИЗНАЧЕННЯ: Спільні галочки на захищеному Vercel Preview.
 * ║ ЗАЛЕЖНОСТІ: Vercel Deployment Protection, GitHub ReviewStore.
 * ║ ПУБЛІЧНИЙ API: GET/PUT /api/catalog-review-completion.
 * ║ ПРИНЦИП: Лише дозвіл Preview і окремий серверний токен; Production вимкнено.
 * ╚
 */
import { createGitHubReviewStore } from '../server/integrations/catalog-review-store.js';
import { serveReviewCompletion } from '../server/integrations/catalog-review-handler.js';

export default function handler(req, res) {
  const host = req.headers.host;
  const env = process.env;
  const enabled = env.VERCEL_ENV === 'preview' && env.CATALOG_REVIEW_SYNC_ENABLED === '1' &&
    env.VERCEL_GIT_COMMIT_REF === 'work' && env.CATALOG_REVIEW_GITHUB_TOKEN &&
    typeof host === 'string' && host.endsWith('.vercel.app') &&
    [env.VERCEL_URL, env.VERCEL_BRANCH_URL].includes(host);
  return serveReviewCompletion(req, res, {
    store: enabled ? createGitHubReviewStore({ token: env.CATALOG_REVIEW_GITHUB_TOKEN }) : null,
    origin: enabled ? 'https://' + host : null,
  });
}
