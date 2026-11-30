/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE FALLBACK                                             ║
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Спільний декоративний fallback для відсутніх/битих фото.     ║
 * ║ ЗАЛЕЖНОСТІ: DOM, Vite asset URLs, Photo Charm.                 ║
 * ║ ПУБЛІЧНИЙ API: createDisplayImage(), createDisplayPhoto().                  ║
 * ║ ПРИНЦИП: Не змінює модель запису, не видає декор за справжнє фото.          ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { createPhotoCharm } from '../photo-charm/photo-charm.js';

// Vite emits local hashed URLs, not image bytes in JavaScript; future uploads
// in this exact folder are included automatically at the next build.
const assets = Object.values(import.meta.glob(
  '/docs/references/cards/images/*.{webp,png,jpg,jpeg}',
  { eager:true, query:'?url&no-inline', import:'default' },
)).sort();
const sessionSeed=Math.floor(Math.random()*0x100000000)>>>0;

function pickImage(key){
  if(!assets.length)return '';
  let hash=2166136261;
  for(const char of String(key))hash=Math.imul(hash^char.codePointAt(0),16777619);
  return assets[((hash^sessionSeed)>>>0)%assets.length];
}

export function createDisplayImage({src='',alt='',key,loading='lazy'}={}){
  if(typeof key!=='string'||!key.trim())throw new TypeError('Display image requires a stable record key');
  const image=document.createElement('img');
  image.loading=loading;
  image.decoding='async';
  image.referrerPolicy='no-referrer';
  const fallback=pickImage(key);
  function useFallback(){
    image.dataset.pgImageFallback='true';
    image.alt='';
    if(fallback)image.src=fallback;
    else image.removeAttribute('src');
  }
  image.addEventListener('error',()=>{
    if(image.dataset.pgImageFallback==='true'||!fallback){
      image.removeAttribute('src');
      image.remove();
      return;
    }
    useFallback();
  });
  if(typeof src==='string'&&src.trim()){
    image.alt=alt;
    image.src=src;
  }else useFallback();
  return image;
}

/** The same resolved source, decorated by the existing Photo Charm owner. */
export function createDisplayPhoto({fit='contain',...options}={}){
  return createPhotoCharm({image:createDisplayImage(options),variant:'slot',fit});
}
