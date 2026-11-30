/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO CHARM                                                ║
 * ╠═══════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Чітке зображення з декоративним розмитим відбитком позаду.    ║
 * ║ ЗАЛЕЖНОСТІ: Немає; тільки DOM і CSS.                                      ║
 * ║ ПУБЛІЧНИЙ API: createPhotoCharm(), mountPhotoCharmHover(), setSrc(), setEnabled(), destroy().     ║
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
  element.append(aura,image);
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
  }
  function clearAura(){aura.removeAttribute('src');currentSrc='';}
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
      element.remove();
    },
  });
}

/** Single click-through glow for the hovered card; outside all scroll clips. */
export function mountPhotoCharmHover(root,{tileSelector,cardSelector,signal}={}){
  const doc=root.ownerDocument,win=doc.defaultView;
  const glow=doc.createElement('div');
  if(typeof glow.showPopover!=='function')return ()=>{};
  glow.className='pg-photo-charm__glow';
  glow.setAttribute('popover','manual');
  glow.setAttribute('aria-hidden','true');
  glow.inert=true;
  const image=doc.createElement('img');
  image.alt='';image.decoding='async';image.referrerPolicy='no-referrer';
  glow.append(image);
  const fine=win.matchMedia('(hover:hover) and (pointer:fine)');
  let tile=null,frame=0,until=0,geometry='';
  let lastX=null,lastY=null;
  // Layout changes and scrolling can dispatch pointerover without real movement.
  // Only an actual change of pointer coordinates may activate another glow.
  function clear(){
    tile=null;until=0;geometry='';
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;
    if(glow.matches(':popover-open'))glow.hidePopover();
    glow.remove();
    image.removeAttribute('src');
  }
  function update(){
    frame=0;
    if(!tile||!tile.isConnected||!root.contains(tile)||
      !tile.contains(doc.elementFromPoint(lastX,lastY))){clear();return;}
    const slot=tile.querySelector('[data-pg-photo-variant="slot"][data-pg-enabled="true"]');
    const source=slot?.querySelector('.pg-photo-charm__image');
    const card=tile.querySelector(cardSelector);
    if(source?.complete&&source.naturalWidth&&card){
      const p=slot.getBoundingClientRect(),b=card.getBoundingClientRect();
      const r=root.getBoundingClientRect();
      const left=r.left+root.clientLeft,top=r.top+root.clientTop;
      // Do not paint the image of a scrolled-out tile above opaque navigation.
      // The photo itself must be visible; only its soft halo may cross the edge.
      if(p.width<=0||p.height<=0||p.top<top-1||p.left<left-1||
        p.right>left+root.clientWidth+1||p.bottom>top+root.clientHeight+1){clear();return;}
      if(p.width>0&&p.height>0){
        const gutter=64,x=p.left-gutter,y=p.top-gutter;
        const values=[x,y,p.width+2*gutter,p.height+2*gutter,b.left-x,b.top-y,b.width,b.height];
        const next=values.join(',');
        if(next!==geometry){
          geometry=next;
          const props=['left','top','width','height','--pg-photo-glow-card-x','--pg-photo-glow-card-y','--pg-photo-glow-card-w','--pg-photo-glow-card-h'];
          props.forEach((key,i)=>glow.style.setProperty(key,values[i]+'px'));
        }
        const src=source.currentSrc||source.src;
        if(image.getAttribute('src')!==src)image.src=src;
        if(!glow.isConnected)doc.body.append(glow);
        if(!glow.matches(':popover-open'))glow.showPopover();
      }
    }
    if(win.performance.now()<until)frame=win.requestAnimationFrame(update);
  }
  function refresh(duration=0){
    until=Math.max(until,win.performance.now()+duration);
    if(!frame)frame=win.requestAnimationFrame(update);
  }
  function move(event){
    if(!fine.matches||event.pointerType==='touch')return;
    if(event.clientX===lastX&&event.clientY===lastY)return;
    lastX=event.clientX;lastY=event.clientY;
    const next=event.target instanceof win.Element?event.target.closest(tileSelector):null;
    if(!next||!root.contains(next)){clear();return;}
    if(tile!==next){
      clear();
      if(!next.querySelector('[data-pg-photo-variant="slot"]'))return;
      tile=next;refresh(600);
    }else refresh();
  }
  function leave(event){
    if(tile&&(!(event.relatedTarget instanceof win.Node)||!tile.contains(event.relatedTarget)))clear();
  }
  const options={signal};
  root.addEventListener('pointermove',move,options);
  doc.addEventListener('pointermove',event=>{
    if(event.pointerType!=='touch'&&!root.contains(event.target)){
      lastX=event.clientX;lastY=event.clientY;
      if(tile)clear();
    }
  },{capture:true,signal});
  root.addEventListener('pointerout',leave,options);
  root.addEventListener('pointerleave',clear,options);
  root.addEventListener('pointerdown',clear,options);
  root.addEventListener('pointercancel',clear,options);
  root.addEventListener('wheel',clear,{passive:true,signal});
  root.addEventListener('load',event=>{if(tile?.contains(event.target))refresh();},{capture:true,signal});
  doc.addEventListener('scroll',clear,{capture:true,passive:true,signal});
  win.addEventListener('resize',clear,options);
  doc.addEventListener('visibilitychange',clear,options);
  // A sidebar/aside resize can move the collection independently of window resize.
  const resizeObserver=new win.ResizeObserver(clear);
  resizeObserver.observe(root);
  signal?.addEventListener('abort',()=>resizeObserver.disconnect(),{once:true});
  win.addEventListener('blur',clear,options);
  fine.addEventListener('change',clear,options);
  signal?.addEventListener('abort',clear,{once:true});
  return clear;
}
