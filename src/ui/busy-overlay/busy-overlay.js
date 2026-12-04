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

export async function runWithBusyOverlay(task, { label = 'Обробка', signal, delay = 200, variant = 'material' } = {}) {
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
