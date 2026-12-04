/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE SHOW
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Глобальний opt-in preview зображень при наведенні.
 * ║ ЗАЛЕЖНОСТІ: DOM, Popover API, спільна popup surface.
 * ║ ПУБЛІЧНИЙ API: initImageShow(), imageShowPosition().
 * ║ ПРИНЦИП: Один popup на документ, незалежний від галереї або сторінки.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

export function imageShowPosition(x,y,width,height,viewportWidth,viewportHeight) {
  const gap=20,edge=4;
  return {left:Math.max(edge,Math.min(x+gap+width+edge>viewportWidth?x-width-gap:x+gap,viewportWidth-width-edge)),
    top:Math.max(edge,Math.min(y+gap+height+edge>viewportHeight?y-height-gap:y+gap,viewportHeight-height-edge))};
}
export function initImageShow({doc=document,view=window,delay=1000}={}) {
  const controller=new view.AbortController(),{signal}=controller;
  let target=null,popup=null,timer=null,frame=null,observer=null,x=0,y=0;
  const selector='img[data-pg-image-show], img[show]';
  function hide(){
    view.clearTimeout(timer);timer=null;
    if(frame!==null)view.cancelAnimationFrame(frame);frame=null;
    observer?.disconnect();observer=null;
    popup?.remove();popup=null;target=null;
  }
  function position(){
    frame=null;
    if(!target?.isConnected||!target.getClientRects().length){hide();return;}
    if(!popup)return;
    const rect=popup.getBoundingClientRect();
    const pos=imageShowPosition(x,y,rect.width,rect.height,view.innerWidth,view.innerHeight);
    popup.style.left=pos.left+'px';popup.style.top=pos.top+'px';
  }
  function schedule(){if(frame===null)frame=view.requestAnimationFrame(position);}
  function show(){
    timer=null;
    if(!target?.isConnected||!target.getClientRects().length||!target.naturalWidth){hide();return;}
    popup=doc.createElement('div');popup.className='pg-image-show pg-popup-surface';
    popup.setAttribute('popover','manual');popup.setAttribute('aria-hidden','true');
    const img=doc.createElement('img');img.alt='';img.src=target.currentSrc||target.src;
    img.addEventListener('load',schedule,{once:true});
    popup.append(img);doc.body.append(popup);
    if(typeof popup.showPopover==='function')popup.showPopover();else popup.removeAttribute('popover');
    position();
  }
  doc.addEventListener('pointerover',event=>{
    if(event.pointerType==='touch')return;
    const next=event.target.closest?.(selector);
    if(!next||next===target)return;
    hide();target=next;x=event.clientX;y=event.clientY;
    observer=new view.MutationObserver(()=>{
      if(!target?.isConnected||!target.getClientRects().length)hide();
    });
    observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','class','aria-hidden']});
    timer=view.setTimeout(show,delay);
  },{signal});
  doc.addEventListener('pointerout',event=>{if(event.target===target&&event.relatedTarget!==target)hide();},{signal});
  doc.addEventListener('pointermove',event=>{x=event.clientX;y=event.clientY;if(popup)schedule();},{signal,passive:true});
  for(const type of ['scroll','pointerdown','pg:modal-change'])doc.addEventListener(type,hide,{signal,capture:true});
  doc.addEventListener('keydown',event=>{if(event.key==='Escape')hide();},{signal});
  view.addEventListener('resize',hide,{signal});view.addEventListener('blur',hide,{signal});
  return ()=>{hide();controller.abort();};
}
