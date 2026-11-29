/**
 * PINGUIN NEXT — CORRECTION SUGGESTIONS
 * ПРИЗНАЧЕННЯ: Локальні дії біля точного текстового діапазону.
 * ЗАЛЕЖНОСТІ: shared Badge, Reveal Panel, нейтральний Range API.
 * ПУБЛІЧНИЙ API: createCorrectionSuggestions().
 * ПРИНЦИП: Не змінює contenteditable, не читає Sheets і не містить словника.
 */
import { createBadge } from '../../ui/badge/badge.js';
import { createRevealPanel } from '../../ui/reveal-panel/reveal-panel.js';

export function createCorrectionSuggestions({target,reel,onApply}){
  const host=reel.element,view=target.ownerDocument.defaultView;
  const controller=new AbortController(),{signal}=controller;
  const records=new Map();
  let frame=0,active=null,hideTimer=0;
  function schedule(){if(!frame)frame=view.requestAnimationFrame(()=>{frame=0;position();});}
  function remove(record){record.reveal.destroy();record.anchor.remove();}
  function position(){
    const box=host.getBoundingClientRect();
    if(!box.width||!target.isConnected)return;
    const occupied=[];
    for(const [id,r] of records){
      const range=reel.range(r.start,r.end),rect=range&&Array.from(range.getClientRects()).filter(x=>x.width&&x.height).at(-1);
      if(!rect){r.anchor.hidden=true;continue;}
      r.anchor.hidden=false;
      r.reveal.setVisible(true);
      const width=r.button.getBoundingClientRect().width||r.button.scrollWidth;
      const height=r.button.getBoundingClientRect().height||23;
      const left=rect.right+6,top=rect.top+(rect.height-height)/2;
      const suffix=reel.range(r.end,target.textContent.length);
      const following=suffix?Array.from(suffix.getClientRects()):[];
      const collides=(x,y)=>[...following,...occupied].some(q=>x<q.right&&x+width>q.left&&y<q.bottom&&y+height>q.top);
      const fits=left+width<=box.right&&!collides(left,top);
      if(!fits&&active!==id&&target.ownerDocument.activeElement!==r.button){
        r.anchor.hidden=true;continue;
      }
      // A crowded multiline range gets its local action above the word on hover.
      // Never cover the source text with an inline button.
      const x=fits?left:Math.max(box.left,Math.min(rect.left,box.right-width));
      const y=fits?top:rect.top-height-4;
      r.anchor.style.left=x-box.left+'px';r.anchor.style.top=y-box.top+'px';
      occupied.push({left:x,top:y,right:x+width,bottom:y+height});
      r.reveal.setVisible(true);
    }
  }
  function sync(parts){
    const next=new Set();let offset=0;
    for(const part of parts){
      const start=offset,end=start+part.source.length;offset=end;
      if(part.status!=='correction'||!part.suggestion)continue;
      const id=part.correctionId+':'+start+':'+part.source+':'+part.suggestion;
      next.add(id);
      if(records.has(id))continue;
      const button=target.ownerDocument.createElement('button');
      button.type='button';button.dataset.pgCorrection='';button.className='pg-button';
      button.setAttribute('aria-label','Замінити '+part.source+' на '+part.suggestion);
      Object.assign(button.style,{minBlockSize:'0',height:'auto',padding:'0',border:'0',background:'transparent',whiteSpace:'nowrap'});
      const badge=createBadge({variant:'text',tone:'warning',appearance:'soft',value:part.suggestion,decorative:true});
      button.append(badge.element);
      const anchor=target.ownerDocument.createElement('span');
      Object.assign(anchor.style,{position:'absolute',zIndex:'2',whiteSpace:'nowrap'});
      const reveal=createRevealPanel({element:button,direction:'right',initialVisible:false});
      anchor.append(reveal.mountElement);host.append(anchor);
      const record={anchor,button,reveal,start,end,source:part.source,suggestion:part.suggestion};
      records.set(id,record);
      button.addEventListener('pointerdown',e=>e.preventDefault(),{signal});
      button.addEventListener('click',()=>{
        if(target.textContent.slice(start,end)!==record.source){schedule();return;}
        onApply({start,end,source:record.source,suggestion:record.suggestion});
      },{signal});
    }
    for(const [id,r] of records)if(!next.has(id)){remove(r);records.delete(id);}
    schedule();
  }
  host.addEventListener('pointerenter',()=>view.clearTimeout(hideTimer),{signal});
  host.addEventListener('pointermove',e=>{
    if(e.target.closest?.('[data-pg-correction]'))return;
    let next=null;
    for(const [id,r] of records){
      const range=reel.range(r.start,r.end);
      if(range&&Array.from(range.getClientRects()).some(q=>e.clientX>=q.left&&e.clientX<=q.right&&e.clientY>=q.top&&e.clientY<=q.bottom)){next=id;break;}
    }
    if(next!==active){active=next;schedule();}
  },{signal});
  host.addEventListener('pointerleave',()=>{view.clearTimeout(hideTimer);hideTimer=view.setTimeout(()=>{active=null;schedule();},200);},{signal});
  target.addEventListener('keydown',e=>{
    if(e.altKey&&e.key==='ArrowDown'&&records.size){
      e.preventDefault();const ids=[...records.keys()];active=ids[(ids.indexOf(active)+1)%ids.length];position();records.get(active)?.button.focus();
    }
  },{signal});
  const resize=new view.ResizeObserver(schedule);resize.observe(host);
  view.addEventListener('resize',schedule,{signal});
  return {sync,destroy(){controller.abort();view.clearTimeout(hideTimer);resize.disconnect();if(frame)view.cancelAnimationFrame(frame);for(const r of records.values())remove(r);records.clear();}};
}
