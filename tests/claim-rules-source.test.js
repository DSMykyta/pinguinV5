/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM RULES SHEET SOURCE TESTS                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє правила, межі фраз і винятки.                                                ║
 * ║ ЗАЛЕЖНОСТІ: Node test, claim-rules.js.                                                              ║
 * ║ ПУБЛІЧНИЙ API: Node test.                                                                           ║
 * ║ ПРИНЦИП: Збіг зберігає текст і точні зміщення.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaimRulesLoader } from '../src/core/claim-rules-source.js';
import { scanClaimText } from '../src/core/claim-rules.js';

const header = ['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'];
const entry = ['example','prohibited','phrase','uk','лікує артрит','','Лікувальна обіцянка','','','true'];
const result = rows => new Response(JSON.stringify({ rows, potentiallyTruncated: false }), {
  headers: { 'content-type': 'application/json' },
});

test('loads rules through the shared Sheets endpoint and refreshes on demand', async () => {
  let requests = 0;
  const load = createClaimRulesLoader({ fetcher: async url => {
    assert.equal(url, '/api/sheets-read?source=translationBannedClaims');
    requests++;
    return result([header, entry]);
  }});
  const rules = await load();
  assert.equal(scanClaimText('Лікує артрит.', rules)[0].ruleId, 'example');
  assert.equal(await load(), rules);
  assert.equal(requests, 1);
  await load({ force: true });
  assert.equal(requests, 2);
});

test('rejects empty and truncated input instead of passing an empty rule set', async () => {
  const empty = createClaimRulesLoader({ fetcher: async () => result([header]) });
  await assert.rejects(empty(), /немає увімкнених/i);
  const truncated = createClaimRulesLoader({ fetcher: async () => new Response(
    JSON.stringify({ rows: [header, entry], potentiallyTruncated: true }),
    { headers: { 'content-type': 'application/json' } },
  ) });
  await assert.rejects(truncated(), /неповні/i);
});

test('loads only legal and needs-review rules even if legacy internal rules are enabled', async () => {
  const internal = ['internal-test','internal','phrase','uk','при','','Старий перелік','','','true'];
  const load = createClaimRulesLoader({ fetcher: async () => result([header, entry, internal]) });
  const rules = await load();
  assert.equal(rules.length, 1);
  assert.deepEqual(scanClaimText('При прийманні.', rules), []);
});
