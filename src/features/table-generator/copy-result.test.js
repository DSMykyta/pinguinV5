/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE COPY TESTS                                                                    ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка успішного та відхиленого clipboard.                                         ║
 * ║ ЗАЛЕЖНОСТІ: Node test, injected clipboard.                                                         ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                        ║
 * ║ ПРИНЦИП: No false success.                                                                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyTableResult } from './copy-result.js';
const result = {html:'<table><tbody><tr><td>A</td></tr></tbody></table>', br:'A<br>', errors:[]};
test('copies literal source for each format, reports success only after resolution', async () => {
  for (const format of ['html','br']) {
    const notifications = [], writes = [];
    let complete;
    const pending = copyTableResult({result,format,writeText:value => {writes.push(value);return new Promise(resolve=>{complete=resolve;});},notify:(message,options)=>notifications.push(options.type)});
    assert.deepEqual(writes,[result[format]]);
    assert.deepEqual(notifications,[]);
    complete();
    assert.equal(await pending,true);
    assert.deepEqual(notifications,['success']);
  }
});
test('blocks validation failures and reports actual clipboard rejection', async () => {
  const messages = [];
  let writes = 0;
  const notify = (message, options) => messages.push([message,options.type]);
  const writeText = async () => {writes++;throw Error('denied');};
  assert.equal(await copyTableResult({result:{...result,errors:[{message:'missing'}]},format:'html',writeText,notify}),false);
  assert.equal(writes,0);
  assert.deepEqual(messages,[['missing','error']]);
  assert.equal(await copyTableResult({result,format:'br',writeText,notify}),false);
  assert.equal(writes,1);
  assert.deepEqual(messages.at(-1),['Помилка копіювання','error']);
});
