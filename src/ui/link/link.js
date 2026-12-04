/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LINK FACTORY                                                                            ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Створює нативні посилання з опційною іконкою та новою вкладкою.                           ║
 * ║ ЗАЛЕЖНОСТІ: ../icon/icon.js; DOM URL.                                                                  ║
 * ║ ПУБЛІЧНИЙ API: createLink(), externalLinkHint.                                     ║
 * ║ ПРИНЦИП: Зберігає браузерну навігацію та відхиляє небезпечні URL.                                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';
import { createBadge } from '../badge/badge.js';
import { createTooltipSurface } from '../tooltip/tooltip.js';
import { positionPopup } from '../position/position-popup.js';
import { dismissOnOutsideScroll } from '../position/dismiss-on-scroll.js';

function externalUrl(element) {
  if (element.closest('[data-pg-tooltip-interactive]')) return '';
  try {
    const url = new URL(element.getAttribute('href') ?? '', element.ownerDocument.baseURI);
    const origin = new URL(element.ownerDocument.URL).origin;
    return ['http:', 'https:'].includes(url.protocol) && url.origin !== origin ? url.href : '';
  } catch {
    return '';
  }
}

// Generic shared Tooltip consumes this provider; Link owns no popup or listeners.
export const externalLinkHint = Object.freeze({
  selector: 'a[href]:not([class]), a.pg-link[href]',
  text: externalUrl,
});

export function createLink({ label, href, variant = 'inline', icon, newTab = false }) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Link requires a label');
  if (typeof href !== 'string' || !href.trim()) throw new TypeError('Link requires an href');
  if (!['inline', 'row'].includes(variant)) throw new TypeError('Unknown link variant');
  const url = new URL(href, document.baseURI);
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
    throw new TypeError('Unsupported link protocol');
  }
  const link = document.createElement('a');
  link.className = variant === 'row' ? 'pg-link pg-link--row' : 'pg-link';
  link.setAttribute('href', href);
  if (icon && variant === 'row') {
    const leading = createIcon(icon);
    leading.classList.add('pg-link__leading');
    link.append(leading);
  }
  const text = document.createElement('span');
  text.className = 'pg-link__label';
  text.textContent = label;
  link.append(text);
  if (newTab) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', label + ' (відкриється у новій вкладці)');
  }
  if (newTab || externalUrl(link)) {
    const indicator = createIcon('arrow-up');
    indicator.classList.add('pg-link__indicator');
    link.append(indicator);
  }
  return link;
}

/** First numbered link and the existing Text Badge +N. Hidden links retain native navigation. */
export function createLinkGroup({ links, label = 'Джерела', signal } = {}) {
  if (!Array.isArray(links) || !links.length) throw new TypeError('Link group needs links');
  const element = document.createElement('span');
  element.className = 'pg-link__group';
  const first = createLink({ ...links[0], label: links[0].label ?? '1', newTab: true });
  element.append(first);
  if (links.length === 1) return element;
  const more = createBadge({ variant: 'text', value: '+' + (links.length - 1), action: true }).element;
  more.setAttribute('aria-label', label + ': ще ' + (links.length - 1));
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-haspopup', 'dialog');
  const panel = createTooltipSurface({ text: '' });
  panel.dataset.pgTooltipInteractive = '';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', label);
  panel.hidden = true;
  const supportsPopover = typeof panel.showPopover === 'function';
  if (supportsPopover) panel.setAttribute('popover', 'manual');
  for (const link of links.slice(1)) {
    panel.append(createLink({ ...link, label: link.href, newTab: true }));
  }
  element.append(more, panel);
  let openEvents = null, timer = null, scrollDismiss = null;
  const doc = element.ownerDocument, win = doc.defaultView;
  const belongs = node => node instanceof Node && (more.contains(node) || panel.contains(node));
  function cancelLeave() { if (timer !== null) win.clearTimeout(timer); timer = null; }
  function close(restore = false) {
    cancelLeave();
    if (!openEvents) return;
    openEvents.abort(); openEvents = null; scrollDismiss = null;
    if (supportsPopover && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
    panel.classList.remove('pg-tooltip--visible');
    more.setAttribute('aria-expanded', 'false');
    if (restore && more.isConnected) more.focus({ preventScroll: true });
  }
  function leave() {
    cancelLeave();
    if (!openEvents) return;
    timer = win.setTimeout(() => {
      timer = null;
      if (!more.matches(':hover') && !panel.matches(':hover') &&
          !panel.contains(doc.activeElement)) close();
    }, 220);
  }
  function open(keyboard = false) {
    cancelLeave();
    if (signal?.aborted || !element.isConnected) return;
    if (!openEvents) {
      openEvents = new AbortController();
      const options = { signal: openEvents.signal };
      panel.hidden = false;
      if (supportsPopover) panel.showPopover();
      panel.classList.add('pg-tooltip--visible');
      more.setAttribute('aria-expanded', 'true');
      const position = () => positionPopup({ anchor: more, popup: panel, align: 'end',
        matchWidth: false, minWidth: 170, maxWidth: 420, preferredWidth: 360, maxHeight: 320, gap: 4 });
      position();
      scrollDismiss = dismissOnOutsideScroll({ popup: panel, isOpen: () => !!openEvents,
        dismiss: () => close(), signal: openEvents.signal });
      scrollDismiss.arm();
      doc.addEventListener('pointerdown', event => { if (!belongs(event.target)) close(); }, options);
      doc.addEventListener('focusin', event => { if (!belongs(event.target)) close(); }, options);
      doc.addEventListener('keydown', event => {
        if (event.key === 'Escape') { if (belongs(event.target)) event.stopPropagation(); close(belongs(event.target)); }
      }, options);
      doc.addEventListener('pg:modal-change', () => close(), options);
      win.addEventListener('resize', position, options);
    }
    if (keyboard) panel.querySelector('a')?.focus({ preventScroll: true });
  }
  const hover = event => event.pointerType === 'mouse' || event.pointerType === 'pen';
  more.addEventListener('pointerenter', event => { if (hover(event)) open(); });
  more.addEventListener('pointerleave', event => { if (hover(event)) leave(); });
  panel.addEventListener('pointerenter', cancelLeave);
  panel.addEventListener('pointerleave', leave);
  more.addEventListener('click', event => {
    if (event.detail === 0) open(true);
    else if (openEvents && !more.matches(':hover')) close();
    else open();
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('a[href]')) close();
  });
  signal?.addEventListener('abort', () => close(), { once: true });
  return element;
}
