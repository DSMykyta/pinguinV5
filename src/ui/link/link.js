/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LINK FACTORY                                                                            ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Створює нативні посилання та глобальні групи посилань.                           ║
 * ║ ЗАЛЕЖНОСТІ: ../icon/icon.js; DOM URL.                                                                  ║
 * ║ ПУБЛІЧНИЙ API: createLink(), createLinkGroup(), externalLinkHint.                                     ║
 * ║ ПРИНЦИП: Зберігає браузерну навігацію та відхиляє небезпечні URL.                                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';
import { createIconButton } from '../button/button.js';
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

/** One link icon button, all native links in the shared interactive Tooltip. */
let groupSequence = 0;
export function createLinkGroup({ links, label = 'Джерела', signal } = {}) {
  if (!Array.isArray(links) || !links.length) throw new TypeError('Link group needs links');
  const element = document.createElement('span');
  element.className = 'pg-link__group';
  const more = createIconButton({ label: label + ': ' + links.length, icon: 'link', variant: 'mini', tone: 'secondary', appearance: 'soft' });
  more.setAttribute('aria-label', label + ': ' + links.length);
  more.setAttribute('aria-expanded', 'false');
  more.setAttribute('aria-haspopup', 'dialog');
  const panel = createTooltipSurface({ text: '' });
  panel.id = 'pg-link-group-' + (++groupSequence);
  more.setAttribute('aria-controls', panel.id);
  panel.dataset.pgTooltipInteractive = '';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', label);
  panel.hidden = true;
  const supportsPopover = typeof panel.showPopover === 'function';
  if (supportsPopover) panel.setAttribute('popover', 'auto');
  let currentGroup = null;
  let section = null;
  for (const entry of links) {
    const group = entry.group ?? '';
    if (!section || group !== currentGroup) {
      currentGroup = group;
      section = document.createElement('section');
      section.className = 'pg-link__group-section';
      if (group) {
        const heading = document.createElement('span');
        heading.className = 'pg-link__group-heading';
        heading.textContent = group;
        section.setAttribute('aria-label', group);
        section.append(heading);
      }
      panel.append(section);
    }
    const item = document.createElement('div');
    item.className = 'pg-link__group-item';
    if (entry.label && entry.label !== entry.href) {
      const caption = document.createElement('span');
      caption.className = 'pg-link__group-label';
      caption.textContent = entry.label;
      item.append(caption);
    }
    const link = createLink({ href: entry.href, label: entry.href, newTab: true });
    if (entry.label && entry.label !== entry.href) link.setAttribute('aria-label', entry.label + ': ' + entry.href + ' (відкриється у новій вкладці)');
    item.append(link);
    section.append(item);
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
        matchWidth: false, minWidth: 170, maxWidth: 420, preferredWidth: 320, maxHeight: 420, gap: 4 });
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
      const observer = new MutationObserver(() => {
        if (!element.isConnected || element.closest('[hidden], [inert]')) close();
      });
      observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'inert'] });
      openEvents.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    if (keyboard) panel.querySelector('a')?.focus({ preventScroll: true });
  }
  const hover = event => event.pointerType === 'mouse' || event.pointerType === 'pen';
  more.addEventListener('pointerenter', event => { if (hover(event)) open(); });
  more.addEventListener('pointerleave', event => { if (hover(event)) leave(); });
  panel.addEventListener('toggle', event => { if (event.newState === 'closed' && openEvents && !panel.matches(':popover-open')) close(); });
  panel.addEventListener('pointerenter', cancelLeave);
  panel.addEventListener('pointerleave', leave);
  more.addEventListener('click', event => {
    if (event.detail === 0) open(true);
    else open();
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('a[href]')) win.setTimeout(() => close(), 0);
  });
  signal?.addEventListener('abort', () => close(), { once: true });
  return element;
}
