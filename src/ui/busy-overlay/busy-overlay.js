/**
 * PINGUIN NEXT — BUSY OVERLAY
 * ПРИЗНАЧЕННЯ: Блокувальний стан реальної асинхронної операції.
 * ЗАЛЕЖНОСТІ: native dialog, animation frames, AbortSignal.
 * ПУБЛІЧНИЙ API: runWithBusyOverlay(task, { label, signal, delay }).
 * ПРИНЦИП: Не знає про Shell, таблиці, модель або конкретну операцію.
 */

// Two frames leave a paint opportunity before synchronous work. A timeout
// prevents a background tab from hanging indefinitely on throttled rAF.
function yieldToPaint(view, signal) {
  return new Promise(resolve => {
    if (signal?.aborted) { resolve(); return; }
    let frame = null;
    let timer = null;
    function finish() {
      if (frame !== null) view.cancelAnimationFrame(frame);
      if (timer !== null) view.clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      resolve();
    }
    signal?.addEventListener('abort', finish, { once: true });
    timer = view.setTimeout(finish, 100);
    frame = view.requestAnimationFrame(() => {
      frame = view.requestAnimationFrame(finish);
    });
  });
}

export async function runWithBusyOverlay(task, { label = 'Обробка', signal, delay = 200 } = {}) {
  if (typeof task !== 'function' || typeof label !== 'string' || !label.trim() ||
      !Number.isFinite(delay) || delay < 0)
    throw new TypeError('Busy overlay requires task and label');
  if (signal?.aborted) return;
  const doc = document;
  const view = doc.defaultView;
  const origin = doc.activeElement;
  const overlay = doc.createElement('dialog');
  overlay.className = 'pg-busy-overlay';
  overlay.dataset.pgState = 'pending';
  overlay.setAttribute('aria-label', label);
  const indicator = doc.createElement('span');
  indicator.className = 'pg-busy-overlay__indicator';
  indicator.setAttribute('role', 'progressbar');
  indicator.setAttribute('aria-label', label);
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
