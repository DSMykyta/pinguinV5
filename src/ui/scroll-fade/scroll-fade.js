/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SCROLL FADE
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Динамічні краї на існуючих scrollports.
 * ║ ЗАЛЕЖНОСТІ: DOM, ResizeObserver, MutationObserver, scroll-fade.css.
 * ║ ПУБЛІЧНИЙ API: getScrollFadeHeights(), mountScrollFade().
 * ║ ПРИНЦИП: Один власник fade; native scroll і DOM вмісту незмінні.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const mounted = new WeakSet();
const clamp = (value, limit) => Math.min(limit, Math.max(0, value));

export function getScrollFadeHeights({ scrollTop, scrollHeight, clientHeight }, maxFadeHeight = 76) {
  const range = Math.max(0, scrollHeight - clientHeight);
  const limit = Math.min(maxFadeHeight, clientHeight / 2);
  const position = clamp(scrollTop, range);
  return range > 1 && limit > 0
    ? { top: position <= 1 ? 0 : clamp(position, limit),
        bottom: range - position <= 1 ? 0 : clamp(range - position, limit) }
    : { top: 0, bottom: 0 };
}

export function mountScrollFade(frame, { scrollers, maxFadeHeight = 76, topAnchor, bottomAnchor } = {}) {
  if (!frame || !Array.isArray(scrollers) || !scrollers.length ||
      scrollers.some(node => !node || node === frame || !frame.contains(node)) ||
      [topAnchor, bottomAnchor].some(node => node && !frame.contains(node)) ||
      !Number.isFinite(maxFadeHeight) || maxFadeHeight < 0) {
    throw new TypeError('Invalid ScrollFade configuration');
  }
  if (mounted.has(frame)) throw new Error('ScrollFade already mounted');
  const view = frame.ownerDocument.defaultView;
  const abort = new AbortController();
  const keys = ['--pg-scroll-fade-top', '--pg-scroll-fade-bottom', '--pg-scroll-fade-gutter-left', '--pg-scroll-fade-gutter-right'];
  const old = keys.map(key => [frame.style.getPropertyValue(key), frame.style.getPropertyPriority(key)]);
  const attributes = [[frame, 'data-pg-scroll-fade', topAnchor || bottomAnchor ? 'glass' : 'plain'],
    ...(topAnchor ? [[topAnchor, 'data-pg-scroll-fade-anchor', 'top']] : []),
    ...(bottomAnchor ? [[bottomAnchor, 'data-pg-scroll-fade-anchor', 'bottom']] : [])];
  const previous = attributes.map(([node, attr, value]) => {
    const prior = node.getAttribute(attr);
    node.setAttribute(attr, value);
    return prior;
  });
  let pending = null;
  let destroyed = false;
  function update() {
    pending = null;
    if (destroyed) return;
    const active = scrollers.find(node => !node.hidden && node.clientHeight > 0);
    const { top, bottom } = active ? getScrollFadeHeights(active, maxFadeHeight) : { top: 0, bottom: 0 };
    let left = 0, right = 0;
    if (active && !topAnchor && !bottomAnchor) {
      const css = view.getComputedStyle(active);
      const borderLeft = parseFloat(css.borderLeftWidth) || 0;
      const borderRight = parseFloat(css.borderRightWidth) || 0;
      left = Math.max(0, active.clientLeft - borderLeft);
      right = Math.max(0, active.offsetWidth - active.clientWidth - borderLeft - borderRight - left);
    }
    [top, bottom, left, right].forEach((value, i) => {
      const next = value + 'px';
      if (frame.style.getPropertyValue(keys[i]) !== next) frame.style.setProperty(keys[i], next);
    });
  }
  function refresh() {
    if (!destroyed && pending === null) pending = view.requestAnimationFrame(update);
  }
  const resize = new view.ResizeObserver(refresh);
  function observeContent() {
    resize.disconnect();
    resize.observe(frame);
    for (const node of scrollers) {
      resize.observe(node);
      for (const child of node.children) resize.observe(child);
    }
  }
  const mutation = new view.MutationObserver(records => {
    if (records.some(record => record.type === 'childList')) observeContent();
    refresh();
  });
  for (const node of scrollers) {
    node.addEventListener('scroll', refresh, { passive: true, signal: abort.signal });
    node.addEventListener('input', refresh, { signal: abort.signal });
    node.addEventListener('load', refresh, { capture: true, signal: abort.signal });
    mutation.observe(node, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  }
  observeContent();
  view.addEventListener('resize', refresh, { signal: abort.signal });
  mounted.add(frame);
  update();
  return Object.freeze({
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (pending !== null) view.cancelAnimationFrame(pending);
      abort.abort();
      resize.disconnect();
      mutation.disconnect();
      attributes.forEach(([node, attr], i) => {
        if (previous[i] === null) node.removeAttribute(attr);
        else node.setAttribute(attr, previous[i]);
      });
      keys.forEach((key, i) => {
        if (old[i][0]) frame.style.setProperty(key, ...old[i]);
        else frame.style.removeProperty(key);
      });
      mounted.delete(frame);
    },
  });
}
