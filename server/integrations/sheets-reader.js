/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEETS READER
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Обмежене серверне читання словників через Google REST.
 * ║ ЗАЛЕЖНОСТІ: Node.js, injected credentials/authorization.
 * ║ ПУБЛІЧНИЙ API: createSheetsReader()
 * ║ ПРИНЦИП: Server only, fail closed, no arbitrary ranges.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { resolveReadSource } from './sheet-sources.js';

export function createSheetsReader({ getAccessToken, authorize, fetcher = globalThis.fetch,
  environment = process.env } = {}) {
  if (typeof getAccessToken !== 'function' || typeof authorize !== 'function' ||
      typeof fetcher !== 'function') {
    throw new TypeError('Token provider, authorizer and fetch are required');
  }

  return Object.freeze({
    async read(key, principal) {
      // Principal must come from a future trusted server session, not request JSON.
      if (!principal || await authorize(principal, key) !== true) {
        throw new Error('Sheet read forbidden');
      }
      const source = resolveReadSource(key, environment);
      const token = await getAccessToken();
      if (typeof token !== 'string' || !token.trim()) throw new Error('Missing Google access token');
      const url = new URL('https://sheets.googleapis.com/v4/spreadsheets/' +
        encodeURIComponent(source.spreadsheetId) + '/values/' + encodeURIComponent(source.range));
      url.searchParams.set('valueRenderOption', 'UNFORMATTED_VALUE');
      const response = await fetcher(url, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Google Sheets read failed: ' + response.status);
      const result = await response.json();
      if (!result || !Array.isArray(result.values) ||
          !result.values.every(row => Array.isArray(row) &&
            row.every(cell => ['string', 'number', 'boolean'].includes(typeof cell)))) {
        throw new Error('Invalid Sheets response');
      }
      return { rows: result.values, potentiallyTruncated: result.values.length >= source.maxRows };
    },
  });
}
