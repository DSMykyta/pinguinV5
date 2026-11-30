/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO CHARM                                                ║
 * ╠═══════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Чітке зображення з декоративним розмитим відбитком позаду.    ║
 * ║ ЗАЛЕЖНОСТІ: Немає; тільки DOM і CSS.                                      ║
 * ║ ПУБЛІЧНИЙ API: createPhotoCharm(), setSrc(), setEnabled(), destroy().     ║
 * ║ ПРИНЦИП: Ефект не володіє файлами, URL та логікою завантаження.           ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

export function createPhotoCharm({src,alt='',enabled=true,image:providedImage=null,variant='default',fit='cover'}={}) {
  if(!['default','slot'].includes(variant)||!['cover','contain'].includes(fit))throw new TypeError('Unsupported Photo Charm geometry');
  if(providedImage!==null&&!(providedImage instanceof HTMLImageElement))throw new TypeError('Photo Charm requires an image element');
  const element=document.createElement('div');
  element.className='pg-photo-charm';
  element.dataset.pgPhotoVariant=variant;
  element.dataset.pgPhotoFit=fit;
  const aura=document.createElement('img');
  aura.className='pg-photo-charm__aura';
  aura.alt='';
  aura.setAttribute('aria-hidden','true');
  aura.decoding='async';
  const image=providedImage??document.createElement('img');
  image.classList.add('pg-photo-charm__image');
  if(providedImage){aura.loading=image.loading;aura.referrerPolicy=image.referrerPolicy;}
  image.decoding='async';
  // A separate clipped fill preserves the complete foreground when aspect
  // ratios differ. The existing aura is reserved for the outside glow.
  const fill=variant==='slot'?document.createElement('div'):null;
  const fillImage=fill?document.createElement('img'):null;
  if(fill){
    fill.className='pg-photo-charm__fill';
    fill.setAttribute('aria-hidden','true');
    fillImage.alt='';fillImage.decoding='async';
    fillImage.loading=image.loading;
    fillImage.referrerPolicy=image.referrerPolicy;
    fill.append(fillImage);
    element.append(aura,fill,image);
  }else element.append(aura,image);
  let currentSrc='';
  let isEnabled=false;
  let destroyed=false;

  function setSrc(nextSrc,nextAlt=image.alt) {
    if(destroyed)throw new Error('Photo Charm was destroyed');
    if(typeof nextSrc!=='string'||!nextSrc.trim()) {
      throw new TypeError('Photo Charm requires a nonempty image src');
    }
    if(typeof nextAlt!=='string')throw new TypeError('Photo Charm alt must be text');
    currentSrc=nextSrc;
    image.alt=nextAlt;
    // Both layers share one source; the browser can reuse its image cache.
    image.src=currentSrc;
    aura.src=currentSrc;
    if(fillImage)fillImage.src=currentSrc;
  }
  function setEnabled(next) {
    if(destroyed)throw new Error('Photo Charm was destroyed');
    isEnabled=Boolean(next);
    element.dataset.pgEnabled=String(isEnabled);
  }
  // A managed display image owns its source/fallback. Mirror only a successfully
  // loaded foreground; never request the failed primary again for the aura.
  function syncLoadedImage(){
    if(destroyed||!image.complete||!image.naturalWidth)return;
    currentSrc=image.getAttribute('src')??'';
    if(currentSrc&&aura.getAttribute('src')!==currentSrc)aura.src=currentSrc;
    if(fillImage&&currentSrc&&fillImage.getAttribute('src')!==currentSrc)fillImage.src=currentSrc;
  }
  function clearAura(){aura.removeAttribute('src');fillImage?.removeAttribute('src');currentSrc='';}
  if(providedImage){
    image.addEventListener('load',syncLoadedImage);
    image.addEventListener('error',clearAura);
    syncLoadedImage();
  }else setSrc(src,alt);
  setEnabled(enabled);
  return Object.freeze({
    element,image,
    setSrc,setEnabled,
    getSrc:()=>currentSrc,
    getEnabled:()=>isEnabled,
    destroy() {
      if(destroyed)return;
      destroyed=true;
      image.removeEventListener('load',syncLoadedImage);
      image.removeEventListener('error',clearAura);
      image.removeAttribute('src');
      aura.removeAttribute('src');
      fillImage?.removeAttribute('src');
      element.remove();
    },
  });
}
