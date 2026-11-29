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
export function mountTextReel(target) {
  const element = document.createElement('span');
  element.className = 'pg-vertical-reel__text-host';
  element.append(target);
  const controller = new AbortController();
  let active = null;
  function cancel() {
    if (!active) return;
    active.element.remove();
    active = null;
    delete element.dataset.pgRolling;
  }
  element.addEventListener('pointerdown', cancel, { capture: true, signal: controller.signal });
  target.addEventListener('focus', cancel, { signal: controller.signal });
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
  return Object.freeze({
    element, replace, cancel,
    destroy() { cancel(); controller.abort(); },
  });
}
