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

function externalUrl(element) {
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
