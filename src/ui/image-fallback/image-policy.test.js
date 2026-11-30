/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE POLICY TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка неповторюваних фото і URL.
 * ║ ЗАЛЕЖНОСТІ: node:test, node:assert, image-policy.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Детерміновані тести без мережі.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planFallbacks,imagePreviewUrl} from './image-policy.js';

test('40 assets never repeat within any consecutive 40 slots, even after reorder',()=>{
  const assets=Array.from({length:40},(_,i)=>'asset-'+i);
  const keys=Array.from({length:365},(_,i)=>'E'+i);
  for(const order of [keys,[...keys].reverse(),keys.filter((_,i)=>i%3===0)]){
    const plan=planFallbacks(order,assets,123);
    assert.deepEqual(plan,planFallbacks(order,assets,123));
    const values=order.map(key=>plan.get(key));
    for(let i=0;i<values.length;i++)assert.equal(new Set(values.slice(i,i+40)).size,Math.min(40,values.length-i));
  }
});
test('small or empty pool is safe',()=>{
  assert.equal(planFallbacks(['a'],[]).size,0);
  assert.deepEqual([...planFallbacks(['a','b','c'],['x','x','y']).values()].filter((v,i,a)=>i&&v===a[i-1]),[]);
  assert.deepEqual([...planFallbacks(['a','b'],['x']).values()],['x','x']);
});
test('only recognized Wikimedia originals receive standard preview widths',()=>{
  const src='https://upload.wikimedia.org/wikipedia/commons/a/a5/Titanium%28IV%29_oxide.jpg';
  assert.equal(imagePreviewUrl(src,'thumbnail'),'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Titanium%28IV%29_oxide.jpg/120px-Titanium%28IV%29_oxide.jpg');
  assert.equal(imagePreviewUrl(src,'tile'),'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Titanium%28IV%29_oxide.jpg/500px-Titanium%28IV%29_oxide.jpg');
  assert.equal(imagePreviewUrl(src,'original'),src);
  for(const url of ['https://example.org/test.jpg','https://upload.wikimedia.org/wikipedia/commons/a/a5/a.svg','https://upload.wikimedia.org/wikipedia/commons/a/a5/a.jpg?x=1','https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/a.jpg/120px-a.jpg'])assert.equal(imagePreviewUrl(url),url);
});
