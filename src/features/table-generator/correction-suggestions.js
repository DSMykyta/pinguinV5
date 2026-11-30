/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CORRECTION SUGGESTIONS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Локальні дії біля точного текстового діапазону.
 * ║ ЗАЛЕЖНОСТІ: Shared Badge, Button, positionPopup, Range API.
 * ║ ПУБЛІЧНИЙ API: createCorrectionSuggestions().
 * ║ ПРИНЦИП: Не змінює contenteditable, не читає Sheets і не містить словника.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */
import { createBadge } from '../../ui/badge/badge.js';
import { setButtonColor } from '../../ui/button/button.js';
import { positionPopup } from '../../ui/position/position-popup.js';

// A single active action per document, even when moving between cells.
const openActions=new WeakMap();

export function createCorrectionSuggestions({target,reel,onApply}){
  const host=reel.element,doc=target.ownerDocument,view=doc.defaultView;
  const controller=new AbortController(),{signal}=controller;
  const records=new Map();
  let frame=0,active=null,hideTimer=0,dismissed=null;
  const contains=(r,x,y)=>r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  const rectsFor=r=>Array.from(reel.range(r.start,r.end)?.getClientRects()??[]).filter(q=>q.width&&q.height);
  function cancelHide(){view.clearTimeout(hideTimer);hideTimer=0;}
  function close(){
    cancelHide();
    const r=records.get(active);
    if(r){
      if(r.button.matches(':popover-open'))r.button.hidePopover();
      r.button.hidden=true;
    }
    active=null;
    if(openActions.get(doc)===close)openActions.delete(doc);
    doc.removeEventListener('pointermove',trackPointer,true);
    doc.removeEventListener('keydown',dismissKey,true);
    doc.removeEventListener('pointerdown',outsidePress,true);
    doc.removeEventListener('pg:modal-change',close);
    doc.removeEventListener('pg:drag-start',close);
    view.removeEventListener('scroll',close,true);
  }
  function deferHide(){
    if(hideTimer||active===null)return;
    hideTimer=view.setTimeout(()=>{
      hideTimer=0;
      if(records.get(active)?.button===doc.activeElement)return;
      close();
    },350);
  }
  function hit(x,y){
    for(const [id,r] of records){
      const index=rectsFor(r).findIndex((q,i)=>contains(q,x,y)||contains(r.badges[i]?.getBoundingClientRect(),x,y));
      if(index!==-1)return {id,index};
    }
    return null;
  }
  function inBridge(r,x,y){
    const anchor=r.badges[r.line]?.getBoundingClientRect();
    if(!anchor||r.button.hidden)return false;
    const popup=r.button.getBoundingClientRect();
    return contains({left:Math.min(anchor.left,popup.left),right:Math.max(anchor.right,popup.right),
      top:Math.min(anchor.top,popup.top),bottom:Math.max(anchor.bottom,popup.bottom)},x,y);
  }
  function trackPointer(e){
    const r=records.get(active);
    if(!r)return;
    if(r.button.contains(e.target)){cancelHide();return;}
    const match=host.contains(e.target)?hit(e.clientX,e.clientY):null;
    if(match&&match.id!==active){activate(match.id,match.index);return;}
    if(inBridge(r,e.clientX,e.clientY))cancelHide();
    else deferHide();
  }
  function dismissKey(e){
    if(e.key!=='Escape'||active===null)return;
    const r=records.get(active),focused=r?.button===doc.activeElement;
    dismissed=active;close();
    if(focused)target.focus({preventScroll:true});
    e.preventDefault();e.stopPropagation();
  }
  function outsidePress(e){
    const r=records.get(active);
    if(r?.button.contains(e.target))return;
    if(!host.contains(e.target)||!hit(e.clientX,e.clientY))close();
  }
  function activate(id,line=0){
    if(id===dismissed)return;
    const r=records.get(id);
    if(!r||!target.isConnected||target.closest('[hidden],[inert]'))return;
    cancelHide();
    if(active===id){if(r.line!==line){r.line=line;position();}return;}
    openActions.get(doc)?.();
    active=id;r.line=line;openActions.set(doc,close);
    r.button.hidden=false;
    if(typeof r.button.showPopover==='function')r.button.showPopover();
    doc.addEventListener('pointermove',trackPointer,{capture:true,signal});
    doc.addEventListener('keydown',dismissKey,{capture:true,signal});
    doc.addEventListener('pointerdown',outsidePress,{capture:true,signal});
    doc.addEventListener('pg:modal-change',close,{signal});
    doc.addEventListener('pg:drag-start',close,{signal});
    view.addEventListener('scroll',close,{capture:true,signal});
    position();
  }
  function schedule(){if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;position();});}
  function position(){
    const box=host.getBoundingClientRect();
    if(!box.width||!target.isConnected){close();return;}
    for(const [id,r] of records){
      const rects=rectsFor(r);
      while(r.badges.length>rects.length)r.badges.pop().remove();
      while(r.badges.length<rects.length){
        // The existing Text Badge supplies the surface and its spacing.
        // Keep the real editable word as the only text; this is paint only.
        const badge=createBadge({variant:'text',value:r.source,tone:'danger',appearance:'soft',decorative:true}).element;
        badge.replaceChildren();
        badge.dataset.pgCorrectionBadge='';
        Object.assign(badge.style,{position:'absolute',zIndex:'-1',pointerEvents:'none'});
        host.append(badge);r.badges.push(badge);
      }
      rects.forEach((rect,i)=>{
        const badge=r.badges[i],style=view.getComputedStyle(badge);
        const left=parseFloat(style.paddingLeft),right=parseFloat(style.paddingRight);
        const height=Math.max(rect.height+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom),
          parseFloat(style.minBlockSize)||0);
        Object.assign(badge.style,{
          left:rect.left-box.left+host.scrollLeft-left+'px',
          top:rect.top-box.top+host.scrollTop+(rect.height-height)/2+'px',
          width:rect.width+left+right+'px',height:height+'px',
        });
      });
      if(active!==id)continue;
      const anchor=r.badges[Math.min(r.line,rects.length-1)];
      if(!anchor){close();continue;}
      r.button.style.width='max-content';
      const width=r.button.offsetWidth;
      positionPopup({anchor,popup:r.button,matchWidth:false,minWidth:0,maxWidth:500,
        preferredWidth:width,align:'center',gap:6,preferAbove:true});
    }
  }
  function remove(r){r.button.remove();for(const badge of r.badges)badge.remove();}
  function sync(parts){
    const next=new Set();let offset=0;
    for(const part of parts){
      const start=offset,end=start+part.source.length;offset=end;
      if(part.status!=='correction'||!part.suggestion)continue;
      const id=part.correctionId+':'+start+':'+part.source+':'+part.suggestion;
      next.add(id);
      if(records.has(id))continue;
      const button=doc.createElement('button');
      button.type='button';button.dataset.pgCorrection='';
      button.className='pg-button pg-button--pill';button.hidden=true;
      setButtonColor(button,{tone:'danger',appearance:'soft'});
      // Native popover placement only; the shared Button owns the skin.
      Object.assign(button.style,{position:'fixed',inset:'auto',margin:'0'});
      button.textContent=part.suggestion;
      button.setAttribute('aria-label','Замінити '+part.source+' на '+part.suggestion);
      if(typeof button.showPopover==='function')button.setAttribute('popover','manual');
      host.append(button);
      const r={button,badges:[],line:0,start,end,source:part.source,suggestion:part.suggestion};
      records.set(id,r);
      button.addEventListener('pointerenter',cancelHide,{signal});
      button.addEventListener('pointerleave',deferHide,{signal});
      button.addEventListener('focus',cancelHide,{signal});
      button.addEventListener('blur',deferHide,{signal});
      button.addEventListener('pointerdown',e=>e.preventDefault(),{signal});
      button.addEventListener('click',()=>{
        if(target.textContent.slice(start,end)!==r.source){close();return;}
        close();
        onApply({start,end,source:r.source,suggestion:r.suggestion});
      },{signal});
    }
    for(const [id,r] of records)if(!next.has(id)){
      if(active===id)close();
      if(dismissed===id)dismissed=null;
      remove(r);records.delete(id);
    }
    schedule();
  }
  host.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||e.target.closest('[data-pg-correction]'))return;
    const match=hit(e.clientX,e.clientY);
    if(dismissed!==null&&match?.id!==dismissed)dismissed=null;
    if(match)activate(match.id,match.index);
    else if(active!==null&&!inBridge(records.get(active),e.clientX,e.clientY))deferHide();
  },{signal});
  host.addEventListener('pointerleave',e=>{
    dismissed=null;
    if(active!==null&&!inBridge(records.get(active),e.clientX,e.clientY))deferHide();
  },{signal});
  target.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    const match=hit(e.clientX,e.clientY);
    if(match){dismissed=null;activate(match.id,match.index);}
  },{signal});
  target.addEventListener('keydown',e=>{
    if(e.altKey&&e.key==='ArrowDown'&&records.size){
      e.preventDefault();dismissed=null;
      const ids=[...records.keys()];activate(ids[(ids.indexOf(active)+1)%ids.length]);
      records.get(active)?.button.focus({preventScroll:true});
    }
  },{signal});
  const resize=new view.ResizeObserver(schedule);resize.observe(host);resize.observe(target);
  view.addEventListener('resize',schedule,{signal});
  return {sync,destroy(){close();controller.abort();resize.disconnect();if(frame)view.cancelAnimationFrame(frame);for(const r of records.values())remove(r);records.clear();}};
}
