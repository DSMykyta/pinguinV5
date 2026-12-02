/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — DISCLOSURE                                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Незалежна група з кнопкою згортання.                                                  ║
 * ║ ЗАЛЕЖНОСТІ: Shared Button, Icon, DOM.                                                              ║
 * ║ ПУБЛІЧНИЙ API: createDisclosure({label, content, expanded, count}).                                ║
 * ║ ПРИНЦИП: Власник передає вміст; немає залежності від Aside.                                        ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';

let sequence = 0;

export function createDisclosure({ label, content, expanded = true, count } = {}) {
  if (typeof label !== 'string' || !label.trim() || !(content instanceof HTMLElement)) {
    throw new TypeError('Disclosure requires a label and content');
  }
  const controller = new AbortController();
  const element = document.createElement('section');
  element.className = 'pg-disclosure';
  const heading = document.createElement('h3');
  heading.className = 'pg-disclosure__heading';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'pg-button pg-button--disclosure pg-disclosure__trigger';
  trigger.dataset.pgAlign = 'start';
  trigger.dataset.pgAction = 'disclosure-toggle';
  const chevron = document.createElement('span');
  chevron.className = 'pg-disclosure__chevron';
  chevron.setAttribute('aria-hidden', 'true');
  chevron.append(createIcon('chevron-right'));
  trigger.append(document.createTextNode(label));
  const itemCount = Number.isSafeInteger(count) && count > 0
    ? document.createElement('span') : null;
  if (itemCount) {
    itemCount.className = 'pg-disclosure__count';
    itemCount.setAttribute('aria-hidden', 'true');
    itemCount.textContent = '· ' + count;
    trigger.append(itemCount);
  }
  trigger.append(chevron);
  heading.append(trigger);
  const panel = document.createElement('div');
  panel.className = 'pg-disclosure__panel';
  panel.id = 'pg-disclosure-panel-' + (++sequence);
  trigger.setAttribute('aria-controls', panel.id);
  const inner = document.createElement('div');
  inner.className = 'pg-disclosure__inner';
  inner.append(content);
  panel.append(inner);
  element.append(heading, panel);
  function setExpanded(next) {
    const open = Boolean(next);
    if (!open && panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
    if (itemCount) itemCount.hidden = open;
    element.dataset.pgExpanded = String(open);
    trigger.setAttribute('aria-expanded', String(open));
    panel.inert = !open;
    panel.setAttribute('aria-hidden', String(!open));
  }
  setExpanded(expanded);
  trigger.addEventListener('click', () => setExpanded(trigger.getAttribute('aria-expanded') !== 'true'), { signal: controller.signal });
  return Object.freeze({
    element, trigger, panel, setExpanded,
    getExpanded: () => trigger.getAttribute('aria-expanded') === 'true',
    destroy() { controller.abort(); },
  });
}
