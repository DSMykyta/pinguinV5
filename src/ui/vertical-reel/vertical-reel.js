/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — VERTICAL REEL                                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Вертикальна зміна значень у нерухомому вікні.                                         ║
 * ║ ЗАЛЕЖНОСТІ: DOM, CSS, Web Animations.                                                              ║
 * ║ ПУБЛІЧНИЙ API: createVerticalReel(), mountTextReel().                                              ║
 * ║ ПРИНЦИП: Одна spatial анімація для тексту та іконок.                                               ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

export function createVerticalReel({ items, index = 1, size = '1lh', align = 'center' }) {
  if (items.length !== 2 || ![0, 1].includes(index)) throw new TypeError('Reel needs two slots');
  const element = document.createElement('span');
  element.className = 'pg-vertical-reel';
  element.dataset.pgAlign = align;
  element.setAttribute('aria-hidden', 'true');
  element.style.setProperty('--pg-reel-size', size);
  const track = document.createElement('span');
  track.className = 'pg-vertical-reel__track';
  for (const item of items) {
    const slot = document.createElement('span');
    slot.className = 'pg-vertical-reel__slot';
    slot.append(item);
    track.append(slot);
  }
  element.append(track);
  function setIndex(next) {
    if (![0, 1].includes(next)) throw new RangeError('Invalid reel position');
    element.dataset.pgIndex = String(next);
  }
  setIndex(index);
  return Object.freeze({ element, track, setIndex });
}

// The editable node remains the only accessible value and hit target.
// Range-based painting leaves the real plaintext editor and its caret intact.
function rangeRegistry(target,name){
  const view=target.ownerDocument.defaultView,registry=view.CSS?.highlights;
  const ranges=[];
  function clear(){
    const group=registry?.get(name);
    for(const range of ranges)group?.delete(range);
    ranges.length=0;
    if(group?.size===0)registry.delete(name);
  }
  function add(range){
    if(!registry||!view.Highlight)return false;
    let group=registry.get(name);
    if(!group){group=new view.Highlight();registry.set(name,group);}
    group.add(range);ranges.push(range);return true;
  }
  return {clear,add,supported:Boolean(registry&&view.Highlight)};
}
function textRange(target,start,end){
  if(start<0||end<=start||end>target.textContent.length)return null;
  const walker=target.ownerDocument.createTreeWalker(target,4);
  const range=target.ownerDocument.createRange();let node,offset=0,started=false;
  while((node=walker.nextNode())){
    const next=offset+node.length;
    if(!started&&start<next){range.setStart(node,start-offset);started=true;}
    if(started&&end<=next){range.setEnd(node,end-offset);return range;}
    offset=next;
  }
  return null;
}
export function mountTextReel(target) {
  const element = document.createElement('span');
  element.className = 'pg-vertical-reel__text-host';
  element.append(target);
  const controller = new AbortController();
  let active = null,partMotion=[];
  const warnings=rangeRegistry(target,'pg-untranslated');
  const errors=rangeRegistry(target,'pg-text-error');
  const hiddenRanges=rangeRegistry(target,'pg-reel-hidden');
  function cancelParts(){
    for(const motion of partMotion)motion.element.remove();
    partMotion=[];hiddenRanges.clear();
  }
  function cancel() {
    cancelParts();
    if (!active) return;
    active.element.remove();
    active = null;
    delete element.dataset.pgRolling;
  }
  element.addEventListener('pointerdown', cancel, { capture: true, signal: controller.signal });
  target.addEventListener('focus', cancel, { signal: controller.signal });
  target.addEventListener('input', cancel, { signal: controller.signal });
  function replace(value, { animate = true } = {}) {
    const previous = target.textContent;
    cancel();
    if (previous === value) return;
    if (!animate) { target.textContent = value; return; }
    const view = target.ownerDocument.defaultView;
    const height = target.getBoundingClientRect().height;
    const style = view.getComputedStyle(target);
    // Preserve the editor's exact whitespace and font geometry. A plain span
    // otherwise collapses a leading space differently from contenteditable.
    const textStyle = Object.fromEntries([
      'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch',
      'line-height', 'letter-spacing', 'word-spacing', 'white-space',
      'overflow-wrap', 'word-break', 'text-align', 'text-indent', 'text-transform',
      'direction', 'tab-size',
    ].map(property => [property, style.getPropertyValue(property)]));
    target.textContent = value;
    if (!height || !target.isConnected || target.matches(':focus') ||
        view.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const motion = createVerticalReel({ items: [value, previous], index: 1, size: height + 'px', align: 'start' });
    for (const slot of motion.track.children) {
      for (const [property, value] of Object.entries(textStyle)) slot.style.setProperty(property, value);
    }
    active = motion;
    element.dataset.pgRolling = 'true';
    element.append(motion.element);
    motion.track.getBoundingClientRect();
    motion.setIndex(0);
    view.getComputedStyle(motion.track).transform;
    const transitions = motion.track.getAnimations();
    if (!transitions.length) { cancel(); return; }
    Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
      if (active === motion) cancel();
    });
  }
  function setUntranslated(parts){
    warnings.clear();errors.clear();
    let offset=0,count=0,errorCount=0;
    for(const part of parts){
      const end=offset+part.source.length;
      if(['unknown','ambiguous','translated','correction'].includes(part.status)){
        const registry=part.status==='correction'?errors:warnings;
        if(part.status==='correction')errorCount++;else count++;
        for(const span of part.warningRanges??[{start:0,end:part.source.length}]){
          const range=textRange(target,offset+span.start,offset+span.end);
          if(range)registry.add(range);
        }
      }
      offset=end;
    }
    if(count)target.dataset.pgUntranslated=String(count);
    else delete target.dataset.pgUntranslated;
    if(errorCount)target.dataset.pgTextErrors=String(errorCount);
    else delete target.dataset.pgTextErrors;
  }
  function replaceParts(value,parts,{animate=true}={}){
    const previous=target.textContent;
    cancel();warnings.clear();errors.clear();target.textContent=value;
    const view=target.ownerDocument.defaultView;
    if(!animate||!hiddenRanges.supported||!target.isConnected||target.matches(':focus')||
       view.matchMedia('(prefers-reduced-motion: reduce)').matches||previous===value||
       parts.map(p=>p.source).join('')!==previous||parts.map(p=>p.text).join('')!==value)return;
    const host=element.getBoundingClientRect(),style=view.getComputedStyle(target);
    const textStyle=['font-family','font-size','font-weight','font-style','font-stretch','line-height','letter-spacing','word-spacing','text-transform','direction','tab-size'];
    // A wrapped match is shown immediately rather than rolling/clipping a
    // paragraph. The real final text remains the only editable value.
    for(const part of parts.filter(p=>p.status==='translated'&&p.source!==p.text).slice(0,40)){
      const range=textRange(target,part.start,part.end);
      const rects=range?[...range.getClientRects()].filter(r=>r.width&&r.height):[];
      if(rects.length!==1)continue;
      const rect=rects[0],line=parseFloat(style.lineHeight)||rect.height;
      if(!hiddenRanges.add(range))continue;
      const motion=createVerticalReel({items:[part.text,part.source],index:1,size:line+'px',align:'start'});
      motion.element.dataset.pgReelPart='';
      Object.assign(motion.element.style,{left:rect.left-host.left+'px',right:'auto',
        top:rect.top-host.top+(rect.height-line)/2+'px',bottom:'auto',width:rect.width+'px'});
      for(const slot of motion.track.children)
        for(const property of textStyle)slot.style.setProperty(property,style.getPropertyValue(property));
      partMotion.push(motion);element.append(motion.element);
    }
    if(!partMotion.length)return;
    const batch=partMotion;
    element.getBoundingClientRect();
    for(const motion of batch)motion.setIndex(0);
    view.getComputedStyle(batch[0].track).transform;
    const transitions=batch.flatMap(motion=>motion.track.getAnimations());
    if(!transitions.length){cancelParts();return;}
    Promise.allSettled(transitions.map(animation=>animation.finished)).then(()=>{
      if(partMotion===batch)cancelParts();
    });
  }
  return Object.freeze({
    element, replace, replaceParts, setUntranslated, cancel,
    range:(start,end)=>textRange(target,start,end),
    destroy() { cancel(); warnings.clear(); errors.clear(); controller.abort(); },
  });
}
