/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — YIELD TO PAINT                                                                     ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Поступитися браузеру для малювання між порціями роботи.                              ║
 * ║ ЗАЛЕЖНОСТІ: Window, AbortSignal.                                                                  ║
 * ║ ПУБЛІЧНИЙ API: yieldToPaint(view, signal).                                                        ║
 * ║ ПРИНЦИП: Без UI, стану операції або залежностей від feature.                                      ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */
// Two frames leave a paint opportunity before synchronous work. A timeout
// prevents a background tab from hanging indefinitely on throttled rAF.
export function yieldToPaint(view, signal) {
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

