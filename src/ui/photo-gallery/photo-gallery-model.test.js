/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY MODEL TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Регресії порядку, назв, лімітів та успадкування.
 * ║ ЗАЛЕЖНОСТІ: node:test, node:assert/strict, модель галереї.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Без DOM та мережі.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePhotoUrls,resolveVariantPhotos,photoFilename,validatePhotoFile,movePhoto,MAX_PHOTO_BYTES } from './photo-gallery-model.js';
test('photo inheritance preserves all three main rules',()=>{
  assert.deepEqual(parsePhotoUrls('["a","b"]'),['a','b']);
  assert.deepEqual(resolveVariantPhotos([],['a','b']),['a','b']);
  assert.deepEqual(resolveVariantPhotos(['v'],['a','b']),['v','b']);
  assert.deepEqual(resolveVariantPhotos(['v','w'],['a','b']),['v','w']);
});
test('reorder changes main photo and derived names without mutating input',()=>{
  const photos=[{url:'a.png'},{url:'b.webp'}];
  const next=movePhoto(photos,1,0);
  assert.equal(photos[0].url,'a.png');assert.equal(next[0].url,'b.webp');
  assert.equal(photoFilename('Brand Product',0,next[0]),'Brand-Product_1.webp');
  assert.equal(photoFilename('',1,{file:{name:'x.jpg',type:'image/jpeg'}}),'photo_2.jpg');
});
test('legacy size limit and mime rules',()=>{
  assert.equal(validatePhotoFile({size:MAX_PHOTO_BYTES,type:'image/png'}),'');
  assert.ok(validatePhotoFile({size:MAX_PHOTO_BYTES+1,type:'image/png'}));
  assert.ok(validatePhotoFile({size:10,type:'text/plain'}));
});
