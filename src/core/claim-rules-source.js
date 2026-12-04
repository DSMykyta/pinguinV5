/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM RULES SOURCE
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Читає реєстр перевірки описів із Глосарію.
 * ║ ЗАЛЕЖНОСТІ: Єдиний транспорт Sheets та парсер правил.
 * ║ ПУБЛІЧНИЙ API: loadClaimRules(), createClaimRulesLoader().
 * ║ ПРИНЦИП: Відсутність правил є помилкою, а не успішною перевіркою.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */
import { parseClaimRules } from './claim-rules.js';
import { readPublicSheet, SHEETS_ACCESS_MODE } from './sheet-access.js';

const SOURCE = 'translationBannedClaims';
const MAX_AGE = 2 * 60_000;

export function createClaimRulesLoader({ fetcher = globalThis.fetch, now = Date.now } = {}) {
  let cache = null;
  let request = null;

  async function fetchRules() {
    const response = await fetcher('/api/sheets-read?source=' + SOURCE, {
      headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(35_000),
    });
    const json = response.headers.get('content-type')?.includes('application/json');
    let data;
    if (response.ok && json) data = await response.json();
    else {
      const error = json ? await response.json().catch(() => null) : null;
      if (SHEETS_ACCESS_MODE !== 'public' ||
          !(response.status === 404 || (response.ok && !json) ||
            (response.status === 503 && error?.retryable === true))) {
        throw new Error(error?.reason ?? 'Не вдалося прочитати BannedClaims (HTTP ' + response.status + ')');
      }
      data = await readPublicSheet(SOURCE, { fetcher });
    }
    if (data?.potentiallyTruncated !== false) throw new Error('Правила неповні або перевищено межу реєстру.');
    const loaded = parseClaimRules(data.rows);
    const rules = loaded.filter(rule => rule.level === 'prohibited' || rule.level === 'review');
    if (!rules.length) throw new Error('У BannedClaims немає увімкнених правил.');
    cache = { rules, expires: now() + MAX_AGE };
    return rules;
  }

  return async function load({ force = false } = {}) {
    if (request) return request;
    if (!force && cache && cache.expires > now()) return cache.rules;
    cache = null;
    request = fetchRules().finally(() => { request = null; });
    return request;
  };
}

export const loadClaimRules = createClaimRulesLoader();
