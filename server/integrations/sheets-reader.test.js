/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEETS READER TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє обмеження джерел і помилки читання.
 * ║ ЗАЛЕЖНОСТІ: Node.js, injected credentials/authorization.
 * ║ ПУБЛІЧНИЙ API: Node.js test
 * ║ ПРИНЦИП: Server only, fail closed, no arbitrary ranges.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetSources, resolveReadSource } from './sheet-sources.js';
import { createSheetsReader } from './sheets-reader.js';

const environment = { SPREADSHEET_ID: 'test-book' };
test('inventory contains six books, 49 sheets; only dictionary operations resolve', () => {
  assert.equal(Object.keys(sheetSources).length, 6);
  assert.equal(Object.values(sheetSources).reduce((n, book) => n + book.sheets.length, 0), 49);
  assert.equal(resolveReadSource('banned', environment).range, "'Banned'!A1:Z10000");
  for (const key of ['Users', 'tasks', 'constructor', '__proto__', 'Banned!A1', 'unknown']) {
    assert.throws(() => resolveReadSource(key, environment), /Unsupported/);
  }
  assert.throws(() => resolveReadSource('glossary', {}), /not configured/);
});

test('denied read does not request credentials or network', async () => {
  const reader = createSheetsReader({
    authorize: () => false, getAccessToken: () => assert.fail('token'),
    fetcher: () => assert.fail('network'), environment,
  });
  await assert.rejects(reader.read('banned', {}), /forbidden/);
  await assert.rejects(reader.read('banned', null), /forbidden/);
});

test('authorized read uses fixed range and marks bound', async () => {
  const reader = createSheetsReader({
    authorize: () => true, getAccessToken: () => 'test-token', environment,
    fetcher: async (url, options) => {
      assert.equal(url.hostname, 'sheets.googleapis.com');
      assert.equal(decodeURIComponent(url.pathname), "/v4/spreadsheets/test-book/values/'Glossary'!A1:Z10000");
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      return { ok: true, json: async () => ({ values: [['local_id'], ['id']] }) };
    },
  });
  assert.deepEqual(await reader.read('glossary', {}), {
    rows: [['local_id'], ['id']], potentiallyTruncated: false,
  });
});

test('Google failure and malformed data fail closed', async () => {
  const config = { authorize: () => true, getAccessToken: () => 'test-token', environment };
  const failure = createSheetsReader({ ...config, fetcher: async () => ({ ok: false, status: 403 }) });
  await assert.rejects(failure.read('banned', {}), /403/);
  const malformed = createSheetsReader({ ...config,
    fetcher: async () => ({ ok: true, json: async () => ({ values: ['invalid'] }) }),
  });
  await assert.rejects(malformed.read('banned', {}), /Invalid/);
});

test('translation source reads an entire allowlisted tab so relocated keys are not clipped',()=>{
  assert.equal(resolveReadSource('translationBrands',{SPREADSHEET_ID_TRANSLATIONS:'test-book'}).range,"'Brands'");
});
