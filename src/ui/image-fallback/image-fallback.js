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
import { planFallbacks, imagePreviewUrl } from './image-policy.js';

// Vite emits local hashed URLs, not image bytes in JavaScript; future uploads
// in this exact folder are included automatically at the next build.
const assets = Object.values(import.meta.glob(
  '/docs/references/cards/images/*.{webp,png,jpg,jpeg}',
  { eager:true, query:'?url&no-inline', import:'default' },
)).sort();
const sessionSeed=Math.floor(Math.random()*0x100000000)>>>0;
const assigned=new Map();

export function createFallbackPlan(keys){
  return planFallbacks(keys,assets,sessionSeed);
}
function pickImage(key,preferred){
  if(preferred&&assets.includes(preferred)){assigned.set(key,preferred);return preferred;}
  return assigned.get(key)||createFallbackPlan([key]).get(key)||'';
}

export function createDisplayImage({src='',alt='',key,loading='lazy',allowFallback=true,fallbackSrc,size='tile'}={}){
  if(typeof key!=='string'||!key.trim())throw new TypeError('Display image requires a stable record key');
  const image=document.createElement('img');
  image.loading=loading;
  image.decoding='async';
  if(size==='thumbnail')image.dataset.pgImageThumbnail='';
  image.referrerPolicy='no-referrer';
  const original=typeof src==='string'?src.trim():'';
  const preview=original?imagePreviewUrl(original,size):'';
  const fallback=allowFallback?pickImage(key,fallbackSrc):'';
  let retried=false;
  function unavailable(){
    image.removeAttribute('src');
    image.remove();
  }
  function useFallback(){
    if(!fallback){unavailable();return;}
    image.dataset.pgImageFallback='true';
    image.alt='';
    image.fetchPriority='low';
    image.src=fallback;
  }
  image.addEventListener('error',()=>{
    if(image.dataset.pgImageFallback==='true'){unavailable();return;}
    if(!retried&&preview!==original&&original){
      retried=true;image.src=original;return;
    }
    useFallback();
  });
  if(original){
    image.alt=alt;
    if(size==='thumbnail')image.fetchPriority='low';
    image.src=preview;
  }else if(allowFallback)useFallback();
  return image;
}

export function createDisplayPhoto({fit='cover',...options}={}){
  return createPhotoCharm({image:createDisplayImage(options),variant:'slot',fit});
}
