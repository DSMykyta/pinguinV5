/**
 * ╔ PINGUIN NEXT — SHARED BODY CROSSFADE
 * ╠ ПРИЗНАЧЕННЯ: Чинна анімація тіла колекцій, спільна для незалежних областей.
 * ║ ЗАЛЕЖНОСТІ: DOM, Web Animations API, motion tokens.
 * ║ ПУБЛІЧНИЙ API: createBodyTransition({element}).
 * ║ ПРИНЦИП: Синхронна модель, інертний вихідний шар, без нового motion skin.
 * ╚
 */
export function createBodyTransition({element}) {
  const win=element.ownerDocument.defaultView;
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  let exit=null,enter=null;
  const moves=new Set();
  function cancel(){
    for(const move of moves)move.cancel();
    moves.clear();
    enter?.cancel();enter=null;
    if(exit){const old=exit;exit=null;old.animation?.cancel();old.cleanup?.();old.layer.remove();}
  }
  function canAnimate(){
    return element.isConnected&&element.getClientRects().length>0&&
      !reduced.matches&&typeof element.animate==='function';
  }
  function options(spatial=false){
    const style=win.getComputedStyle(element);
    const token=style.getPropertyValue(spatial?'--pg-motion-spatial-selection-duration':'--pg-motion-effects-normal-duration').trim();
    const duration=parseFloat(token)*(token.endsWith('ms')?1:1000);
    return {duration:Number.isFinite(duration)?duration:210,
      easing:style.getPropertyValue(spatial?'--pg-motion-spatial-ease':'--pg-motion-effects-ease').trim()||'ease-out',fill:'both'};
  }
  function play(next,incoming){
    if(!next)return;
    if(!canAnimate()){next.cleanup?.();next.layer.remove();return;}
    exit=next;
    const direction=next.direction;
    const spatial=direction===1||direction===-1;
    const timing=options(spatial);
    const axis=next.axis==='x'?'X':'Y';
    const distance=Number.isFinite(next.distance)&&next.distance>0?next.distance:100;
    const unit=Number.isFinite(next.distance)&&next.distance>0?'px':'%';
    const translate=sign=>'translate'+axis+'('+(sign*distance)+unit+')';
    const exitFrames=spatial
      ?[{transform:translate(0),opacity:next.opacity},{transform:translate(-direction),opacity:0}]
      :[{opacity:next.opacity},{opacity:0}];
    next.animation=next.layer.animate(exitFrames,timing);
    if(incoming){
      const enterFrames=spatial
        ?[{transform:translate(direction),opacity:0},{transform:translate(0),opacity:1}]
        :[{opacity:next.incomingOpacity},{opacity:1}];
      const current=incoming.animate(enterFrames,timing);
      enter=current;
      current.finished.then(()=>{if(enter===current){enter=null;current.cancel();}}).catch(()=>{});
    }
    next.animation.finished.then(()=>{
      if(exit!==next)return;
      exit=null;next.cleanup?.();next.layer.remove();
    }).catch(()=>{});
  }
  // Snapshot a bounded real visual surface; caller supplies content and cleanup.
  // Coordinates are measured, never a new component layout/skin.
  function capture(outgoing,{content=outgoing,cleanup,viewport=outgoing}={}){
    if(!canAnimate()||!outgoing?.getClientRects().length)return null;
    const root=element.getBoundingClientRect(),rect=viewport.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return null;
    const opacity=Number(win.getComputedStyle(outgoing).opacity);
    const layer=element.ownerDocument.createElement('div');
    layer.className='pg-body-transition__exit';layer.inert=true;layer.setAttribute('aria-hidden','true');
    Object.assign(layer.style,{left:rect.left-root.left+'px',top:rect.top-root.top+'px',width:rect.width+'px',height:rect.height+'px'});
    layer.append(content);element.append(layer);
    return {layer,cleanup,opacity,incomingOpacity:exit?1-opacity:0};
  }
  // Move surviving keyed surfaces from measured old bounds to their new
  // slots. Individual transform properties preserve the destination's own
  // CSS transform (e.g. a scaled gallery preview).
  function reposition(items){
    if(!canAnimate())return;
    for(const {element:target,from} of items){
      if(!target.isConnected)continue;
      const to=target.getBoundingClientRect();
      if(!to.width||!to.height||!from.rect.width||!from.rect.height)continue;
      const dx=from.rect.left+from.rect.width/2-to.left-to.width/2;
      const dy=from.rect.top+from.rect.height/2-to.top-to.height/2;
      const sx=from.rect.width/to.width,sy=from.rect.height/to.height;
      const opacity=Number(win.getComputedStyle(target).opacity);
      if(Math.abs(dx)<.5&&Math.abs(dy)<.5&&Math.abs(sx-1)<.01&&Math.abs(sy-1)<.01&&Math.abs(from.opacity-opacity)<.01)continue;
      const move=target.animate([
        {translate:dx+'px '+dy+'px',scale:sx+' '+sy,opacity:from.opacity},
        {translate:'0px 0px',scale:'1 1',opacity}
      ],options(true));
      moves.add(move);
      move.finished.then(()=>{if(moves.delete(move))move.cancel();}).catch(()=>{moves.delete(move);});
    }
  }
  // Entry only (e.g. an initially empty list) uses the identical timing.
  function appear(incoming){
    if(!canAnimate())return;
    const current=incoming.animate([{opacity:0},{opacity:1}],options());enter=current;
    current.finished.then(()=>{if(enter===current){enter=null;current.cancel();}}).catch(()=>{});
  }
  const onMotionChange=()=>{if(reduced.matches)cancel();};
  reduced.addEventListener('change',onMotionChange);
  return Object.freeze({canAnimate,isRunning:()=>Boolean(exit)||moves.size>0,capture,play,appear,reposition,cancel,
    destroy(){cancel();reduced.removeEventListener('change',onMotionChange);}});
}
