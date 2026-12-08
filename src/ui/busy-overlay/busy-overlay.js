/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BUSY OVERLAY                                                                       ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Блокувальний стан реальної асинхронної операції.                                     ║
 * ║ ЗАЛЕЖНОСТІ: native dialog, animation frames, AbortSignal.                                         ║
 * ║ ПУБЛІЧНИЙ API: runWithBusyOverlay(task, { label, signal, delay }), createMaterialLoader({label}).                                ║
 * ║ ПРИНЦИП: Не знає про Shell, таблиці, модель або конкретну операцію.                               ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { yieldToPaint } from '../../core/yield-to-paint.js';
import { createThinkingProgress } from '../thinking-progress/thinking-progress.js';

const DEFAULT_LOADING_DELAY = 200;

function createIndicator(doc,label){
  const indicator=doc.createElement('span');
  indicator.className='pg-busy-overlay__indicator';
  indicator.setAttribute('role','progressbar');
  indicator.setAttribute('aria-label',label);
  return indicator;
}

// The existing Material shape, without modal, veil or focus capture.
export function createMaterialLoader({label='Завантаження'}={}){
  if(typeof label!=='string'||!label.trim())throw new TypeError('Loader label is required');
  const element=document.createElement('div');
  element.className='pg-material-loader';
  element.dataset.pgState='visible';
  element.append(createIndicator(document,label));
  return Object.freeze({element,destroy(){element.remove();}});
}

// Non-modal loading of an empty region (route or initial session).
// Own only the indicator and ARIA state; never delay the real operation.
let regionSequence=0;
export function mountMaterialLoading(region,{label='Завантаження',delay=DEFAULT_LOADING_DELAY}={}){
  if(!Number.isFinite(delay)||delay<0)throw new TypeError('Invalid loading delay');
  const loader=createMaterialLoader({label});
  const indicator=loader.element.firstElementChild;
  const view=region.ownerDocument.defaultView;
  indicator.id='pg-material-loading-'+(++regionSequence);
  const previousBusy=region.getAttribute('aria-busy');
  const previousDescription=region.getAttribute('aria-describedby');
  const description=[previousDescription,indicator.id].filter(Boolean).join(' ');
  region.setAttribute('aria-busy','true');
  region.replaceChildren();
  let disposed=false,visible=false,timer=null;
  function reveal(){
    timer=null;
    if(disposed)return;
    visible=true;
    region.setAttribute('aria-describedby',description);
    region.append(loader.element);
  }
  if(delay===0)reveal();
  else timer=view.setTimeout(reveal,delay);
  return Object.freeze({
    isVisible:()=>visible&&!disposed,
    destroy(){
      if(disposed)return;
      disposed=true;
      if(timer!==null)view.clearTimeout(timer);
      timer=null;
      loader.destroy();
      if(visible&&region.getAttribute('aria-describedby')===description){
        if(previousDescription===null)region.removeAttribute('aria-describedby');
        else region.setAttribute('aria-describedby',previousDescription);
      }
      if(previousBusy===null)region.removeAttribute('aria-busy');
      else region.setAttribute('aria-busy',previousBusy);
    },
  });
}

export async function runWithBusyOverlay(task, { label = 'Обробка', signal, delay = DEFAULT_LOADING_DELAY, variant = 'material' } = {}) {
  if (typeof task !== 'function' || typeof label !== 'string' || !label.trim() ||
      !Number.isFinite(delay) || delay < 0 || !['material','thinking'].includes(variant))
    throw new TypeError('Busy overlay requires task and label');
  if (signal?.aborted) return;
  const doc = document;
  const view = doc.defaultView;
  const origin = doc.activeElement;
  const overlay = doc.createElement('dialog');
  overlay.className = 'pg-busy-overlay';
  overlay.dataset.pgState = 'pending';
  overlay.dataset.pgVariant = variant;
  overlay.setAttribute('aria-label', label);
  const thinking = variant === 'thinking' ? createThinkingProgress({label}) : null;
  const indicator = thinking?.element ?? createIndicator(doc,label);
  indicator.tabIndex = -1;
  indicator.autofocus = true;
  overlay.append(indicator);
  overlay.addEventListener('cancel', event => event.preventDefault());
  let closed = false;
  let revealTimer = null;
  function reveal() {
    revealTimer = null;
    if (!closed && !signal?.aborted) overlay.dataset.pgState = 'visible';
  }
  function close() {
    if (closed) return;
    closed = true;
    if (revealTimer !== null) view.clearTimeout(revealTimer);
    revealTimer = null;
    if (overlay.open) overlay.close();
    thinking?.destroy();
    overlay.remove();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
  }
  signal?.addEventListener('abort', close, { once: true });
  try {
    doc.body.append(overlay);
    overlay.showModal();
    // Block conflicting input immediately, but show feedback only if work
    // is still running after the grace period. No artificial minimum wait.
    if (delay === 0) reveal();
    else revealTimer = view.setTimeout(reveal, delay);
    const paint = () => yieldToPaint(view, signal);
    await paint();
    if (!signal?.aborted) return await task({ yieldToPaint: paint });
  } finally {
    signal?.removeEventListener('abort', close);
    close();
  }
}
