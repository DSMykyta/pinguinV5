/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLIPBOARD TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка реального буфера і повторного запису.
 * ║ ЗАЛЕЖНОСТІ: Node test, Clipboard.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Без browser globals або збереження буфера.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyText } from './clipboard.js';

test('same buffer is skipped, alternating and external changes are copied', async () => {
  let current = '', writes = 0;
  const clipboard = { readText: async () => current, writeText: async value => {current=value;writes++;} };
  const copy = value => copyText(value,{clipboard});
  assert.equal(await copy('HTML'),'written');
  assert.equal(await copy('HTML'),'unchanged');
  assert.equal(await copy('BR'),'written');
  assert.equal(await copy('HTML'),'written');
  current='external';
  assert.equal(await copy('HTML'),'written');
  assert.equal(writes,4);
});
test('unreadable clipboard never implies unchanged; write failures propagate', async () => {
  let writes = 0;
  const clipboard = {readText:async()=>{throw Error('denied');},writeText:async()=>{writes++;}};
  assert.equal(await copyText('A',{clipboard}),'written');
  assert.equal(await copyText('A',{clipboard}),'written');
  assert.equal(writes,2);
  clipboard.writeText=async()=>{throw Error('denied');};
  await assert.rejects(copyText('A',{clipboard}),/denied/);
});
test('concurrent identical requests share one successful write', async () => {
  let writes = 0;
  const clipboard = {readText:async()=>'',writeText:async()=>{writes++;}};
  assert.deepEqual(await Promise.all([copyText('A',{clipboard}),copyText('A',{clipboard})]),['written','unchanged']);
  assert.equal(writes,1);
});
