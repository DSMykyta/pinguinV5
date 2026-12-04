/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — DRAG REORDER                                                                        ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Непрозоре переміщення реальних елементів вертикального списку.                        ║
 * ║ ЗАЛЕЖНОСТІ: DOM Pointer Events, CSS tokens.                                                        ║
 * ║ ПУБЛІЧНИЙ API: mountDragReorder({container, itemSelector, onMove}).                                ║
 * ║ ПРИНЦИП: Один механізм; дані, модель та вигляд елементів належать споживачу.                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const HANDLE = '[data-pg-drag-handle]';
const THRESHOLD = 4;
const SCROLL_EDGE = 48;
const SCROLL_SPEED = 720;

// Signed pixels per second; the speed increases towards the nearest edge.
export function getDragScrollVelocity(y, top, bottom) {
  const edge = Math.min(SCROLL_EDGE, (bottom - top) / 2);
  if (edge <= 0) return 0;
  const above = Math.max(0, Math.min(1, (top + edge - y) / edge));
  const below = Math.max(0, Math.min(1, (y - bottom + edge) / edge));
  return SCROLL_SPEED * (below - above);
}

// Natural layout centers, not hit tests on moving or animated elements.
export function getDragDestination(centers, from, center) {
  return centers.reduce((index, value, i) => index + (i !== from && value < center ? 1 : 0), 0);
}

export function mountDragReorder({ container, itemSelector, onMove }) {
  const doc = container?.ownerDocument;
  const view = doc?.defaultView;
  if (!view || typeof itemSelector !== 'string' || typeof onMove !== 'function') {
    throw new TypeError('Drag reorder requires a container, item selector and onMove');
  }
  const controller = new view.AbortController();
  const { signal } = controller;
  let session = null;
  let settling = null;
  let suppressClick = false;
  let disposed = false;
  const items = () => Array.from(container.children).filter(item => item.matches(itemSelector));

  function clearItem(item) {
    delete item.dataset.pgDragItem;
    item.style.removeProperty('--pg-drag-y');
  }
  function clearSettling() {
    if (!settling) return;
    const previous = settling;
    settling = null;
    previous.animation.cancel();
    clearItem(previous.item);
  }
  function commit(item, to) {
    const list = items();
    const from = list.indexOf(item);
    if (from < 0 || !Number.isInteger(to) || to < 0 || to >= list.length || to === from) return false;
    // The callback commits application data; this module alone moves DOM nodes.
    if (onMove({ item, from, to }) === false) return false;
    const reference = list.filter(node => node !== item)[to] ?? null;
    if (typeof container.moveBefore === 'function') container.moveBefore(item, reference);
    else container.insertBefore(item, reference);
    return true;
  }
  function settle(item, oldTop) {
    if (!item.isConnected || view.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof item.animate !== 'function') return;
    const delta = oldTop - item.getBoundingClientRect().top;
    if (Math.abs(delta) < 1) return;
    const style = view.getComputedStyle(container);
    const time = style.getPropertyValue('--pg-motion-spatial-fast-duration').trim();
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000) || 150;
    item.dataset.pgDragItem = 'settling';
    const animation = item.animate([{ translate: '0 ' + delta + 'px' }, { translate: '0 0px' }], {
      duration, easing: style.getPropertyValue('--pg-motion-spatial-fast-ease').trim() || 'ease-out',
    });
    settling = { item, animation };
    animation.onfinish = () => {
      if (settling?.animation !== animation) return;
      settling = null;
      clearItem(item);
    };
  }
  function render() {
    const s = session;
    if (!s?.active) return;
    const drift = container.getBoundingClientRect().top - s.containerTop -
      (container.scrollTop - s.scrollTop);
    const delta = s.y - s.startY - drift;
    const origin = s.rects[s.from];
    const center = origin.top + origin.height / 2 + delta;
    s.to = getDragDestination(s.centers, s.from, center);
    s.item.style.setProperty('--pg-drag-y', delta + 'px');
    // Shift only the intervening siblings; the active item retains its layout slot.
    const down = s.from + 1 < s.list.length ? s.rects[s.from + 1].top - origin.top : 0;
    const up = s.from > 0 ? origin.bottom - s.rects[s.from - 1].bottom : 0;
    s.list.forEach((item, index) => {
      if (item === s.item) return;
      const shift = s.to > s.from && index > s.from && index <= s.to ? -down
        : s.to < s.from && index >= s.to && index < s.from ? up : 0;
      item.style.setProperty('--pg-drag-y', shift + 'px');
    });
  }
  // Discover existing scrollports, never create a second scroll container.
  function scrollports() {
    const result = [];
    for (let node = container; node; node = node.parentElement) {
      if (node === doc.scrollingElement) continue;
      if (/^(auto|scroll|overlay)$/.test(view.getComputedStyle(node).overflowY)) result.push(node);
    }
    if (doc.scrollingElement) result.push(doc.scrollingElement);
    return result;
  }
  function visibleBounds(node) {
    let top = 0, bottom = view.innerHeight, left = 0, right = view.innerWidth;
    for (let parent = node; parent && parent !== doc.scrollingElement; parent = parent.parentElement) {
      const style = view.getComputedStyle(parent);
      if (parent !== node && !/(auto|scroll|overlay|hidden|clip)/.test(style.overflowY)) continue;
      const rect = parent.getBoundingClientRect();
      top = Math.max(top, rect.top + parent.clientTop);
      bottom = Math.min(bottom, rect.top + parent.clientTop + parent.clientHeight);
      left = Math.max(left, rect.left + parent.clientLeft);
      right = Math.min(right, rect.left + parent.clientLeft + parent.clientWidth);
    }
    return { top, bottom, left, right };
  }
  function autoScroll(s, time) {
    if (session !== s || !s.active) return;
    const elapsed = s.lastFrame === null ? 0 : Math.min(40, time - s.lastFrame);
    s.lastFrame = time;
    for (const port of s.ports) {
      const bounds = visibleBounds(port);
      if (s.x < bounds.left || s.x > bounds.right) continue;
      const velocity = getDragScrollVelocity(s.y, bounds.top, bounds.bottom);
      const limit = port.scrollHeight - port.clientHeight;
      if (!velocity || limit <= 0 || (velocity < 0 && port.scrollTop <= 0) ||
          (velocity > 0 && port.scrollTop >= limit - 1)) continue;
      // Carry subpixel motion across frames: do not stall on high-refresh displays.
      if (s.scrollPort !== port || Math.sign(velocity) !== Math.sign(s.velocity)) s.remainder = 0;
      s.scrollPort = port;
      s.velocity = velocity;
      const distance = s.remainder + velocity * elapsed / 1000;
      const step = Math.trunc(distance);
      s.remainder = distance - step;
      if (step) {
        port.scrollBy({ top: step, behavior: 'instant' });
        render();
      }
      break;
    }
    s.frame = view.requestAnimationFrame(next => autoScroll(s, next));
  }
  function start(s) {
    // Capture the stable container rather than a row or handle that may be moved.
    try { container.setPointerCapture(s.id); } catch { return false; }
    s.active = true;
    container.dataset.pgDragState = 'active';
    s.list.forEach(item => { item.dataset.pgDragItem = item === s.item ? 'active' : 'shifting'; });
    container.dispatchEvent(new view.CustomEvent('pg:drag-start', { bubbles: true }));
    s.frame = view.requestAnimationFrame(time => autoScroll(s, time));
    return true;
  }
  function finish({ accept = false, animate = true } = {}) {
    const s = session;
    if (!s) return;
    session = null;
    s.events.abort();
    if (s.frame) view.cancelAnimationFrame(s.frame);
    if (!s.active) return;
    const oldTop = s.item.getBoundingClientRect().top;
    suppressClick = true;
    delete container.dataset.pgDragState;
    s.list.forEach(clearItem);
    if (container.hasPointerCapture(s.id)) container.releasePointerCapture(s.id);
    if (accept) commit(s.item, s.to);
    if (animate && !disposed) settle(s.item, oldTop);
    container.dispatchEvent(new view.CustomEvent('pg:drag-end', { bubbles: true }));
  }
  function pointerDown(event) {
    if (disposed || session || event.button !== 0 || event.isPrimary === false) return;
    suppressClick = false;
    const handle = event.target.closest?.(HANDLE);
    if (!handle || !container.contains(handle) || handle.matches(':disabled, [aria-disabled="true"]')) return;
    const list = items();
    const from = list.findIndex(item => item.contains(handle));
    if (from < 0 || list.length < 2) return;
    clearSettling();
    const rects = list.map(item => item.getBoundingClientRect());
    const events = new view.AbortController();
    session = {
      id: event.pointerId, item: list[from], list, from, to: from, rects,
      centers: rects.map(rect => rect.top + rect.height / 2),
      startY: event.clientY, y: event.clientY, x: event.clientX,
      ports: scrollports(), frame: 0, lastFrame: null, remainder: 0, scrollPort: null, velocity: 0,
      containerTop: container.getBoundingClientRect().top, scrollTop: container.scrollTop,
      active: false, events,
    };
    const listen = (target, type, fn, options = {}) => target.addEventListener(type, fn, { ...options, signal: events.signal });
    listen(view, 'pointermove', e => {
      const s = session;
      if (!s || e.pointerId !== s.id) return;
      s.y = e.clientY;
      s.x = e.clientX;
      if (!s.active) {
        if (Math.abs(s.y - s.startY) < THRESHOLD) return;
        if (!start(s)) { finish(); return; }
      }
      if (e.cancelable) e.preventDefault();
      render();
    }, { passive: false });
    listen(view, 'pointerup', e => {
      if (e.pointerId !== session?.id) return;
      if (session.active) {
        session.y = e.clientY;
        render();
      }
      finish({ accept: true });
    });
    listen(view, 'pointercancel', e => {
      if (e.pointerId === session?.id) finish();
    });
    listen(container, 'lostpointercapture', e => {
      if (e.target === container && e.pointerId === session?.id) finish();
    });
    listen(view, 'keydown', e => {
      if (e.key !== 'Escape' || !session?.active) return;
      e.preventDefault();
      finish();
    });
    listen(view, 'blur', () => finish());
    listen(view, 'resize', () => finish({ animate: false }));
    listen(doc, 'visibilitychange', () => { if (doc.hidden) finish({ animate: false }); });
    listen(view, 'scroll', render, { capture: true, passive: true });
  }

  // Keyboard access belongs to the shared handle, not to a feature menu.
  container.addEventListener('keydown', event => {
    if (session || !['ArrowUp', 'ArrowDown'].includes(event.key) ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const handle = event.target.closest?.(HANDLE);
    if (!handle || handle.matches(':disabled, [aria-disabled="true"]')) return;
    const list = items();
    const from = list.findIndex(item => item.contains(handle));
    if (from < 0) return;
    event.preventDefault();
    clearSettling();
    if (commit(list[from], from + (event.key === 'ArrowUp' ? -1 : 1))) {
      handle.focus({ preventScroll: true });
      handle.scrollIntoView({ block: 'nearest' });
    }
  }, { signal });
  container.addEventListener('pointerdown', pointerDown, { signal });
  container.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, signal });
  container.addEventListener('dragstart', event => {
    if (event.target.closest?.(HANDLE)) event.preventDefault();
  }, { signal });

  return Object.freeze({
    move(item, to) {
      if (session) return false;
      clearSettling();
      return commit(item, to);
    },
    cancel() { finish(); },
    destroy() {
      disposed = true;
      finish({ animate: false });
      clearSettling();
      controller.abort();
    },
  });
}
