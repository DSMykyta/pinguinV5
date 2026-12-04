/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE RENDERING TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє геометрію, MIME і перенесені правила.
 * ║ ЗАЛЕЖНОСТІ: Node test.
 * ║ ПУБЛІЧНИЙ API: Unit tests.
 * ║ ПРИНЦИП: Без UI і Canvas браузера.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { imageDimensions, fittedRect, wrapText, encodeImage, comparisonHit } from './image-rendering.js';
import { buildDownloadFileName, createDownloadNameRegistry, getComparisonFilename } from './image-filenames.js';
test('resize, canvas, square and bounds',()=>{
  assert.deepEqual(imageDimensions(300,200,'resize',150,100),{width:150,height:100});
  assert.deepEqual(imageDimensions(300,200,'canvas',500,undefined),{width:500,height:200});
  assert.deepEqual(imageDimensions(300,200,'square'),{width:300,height:300});
  assert.throws(()=>imageDimensions(300,200,'resize',8192,8192),RangeError);
  assert.throws(()=>imageDimensions(300,200,'resize',0,100),RangeError);
});
test('comparison fit and scale preserve aspect',()=>{
  assert.deepEqual(fittedRect(200,100,0,275,500,450),{x:0,y:375,width:500,height:250});
  assert.deepEqual(fittedRect(200,100,0,275,500,450,2),{x:-250,y:250,width:1000,height:500});
  assert.deepEqual(wrapText('один два три',value=>value.length,8),['один два','три']);
});
test('reject unsupported output rather than mislabel PNG',async()=>{
  await assert.rejects(encodeImage({toBlob:done=>done(new Blob([],{type:'image/png'}))},'image/avif'));
  const blob=await encodeImage({toBlob:done=>done(new Blob(['ok'],{type:'image/png'}))},'image/png');
  assert.equal(blob.type,'image/png');
});
test('legacy output names include dimensions and unique suffix',()=>{
  const registry=createDownloadNameRegistry(),item={baseName:'product'};
  assert.equal(buildDownloadFileName(item,'jpg',registry,100,200),'product_100x200.jpg');
  assert.equal(buildDownloadFileName(item,'jpg',registry,100,200),'product-1_100x200.jpg');
});

test('comparison filename follows legacy transliteration',()=>{
  assert.equal(getComparisonFilename('НОВИЙ ДИЗАЙН ТОВАРУ'),'novyy-dyzayn-tovaru.jpg');
});

test('comparison hit regions match the exported image geometry',()=>{
  assert.deepEqual(comparisonHit(500,100,2),{kind:'title'});
  assert.deepEqual(comparisonHit(250,500,2),{kind:'photo',index:0});
  assert.deepEqual(comparisonHit(500,500,2),{kind:'arrow'});
  assert.deepEqual(comparisonHit(750,500,2),{kind:'photo',index:1});
  assert.deepEqual(comparisonHit(850,750,3),{kind:'label',index:2});
  assert.deepEqual(comparisonHit(500,900,3),{kind:'footer'});
});
