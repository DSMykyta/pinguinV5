/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CONTEXT POPOVER                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Створює компактне контекстне меню.                                                    ║
 * ║ ЗАЛЕЖНОСТІ: Shared Link, Button, SizeTransition.                                                                    ║
 * ║ ПУБЛІЧНИЙ API: createAside(), setPinned(), setContext().                                                                      ║
 * ║ ПРИНЦИП: Закріплення змінює лише layout; вигляд aside залишається незмінним.                                                              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createLink } from '../../ui/link/link.js';
import { createIconButton } from '../../ui/button/button.js';
import { createSizeTransition } from '../../ui/size-transition/size-transition.js';

export const DEFAULT_LINKS = Object.freeze([
  { label: 'Код проєкту', url: 'https://github.com/DSMykyta/pinguinV5/tree/work', icon: 'code' },
  { label: 'Правила компонентів', url: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/conventions.md', icon: 'file-text' },
]);

/**
 * Transient popover by default; pinning only reserves space in the Shell grid.
 */
export function createAside({ onPinToggle }) {
  const aside = document.createElement('aside');
  aside.id = 'pg-aside-panel';
  aside.className = 'pg-aside pg-scrollbar';
  aside.setAttribute('aria-label', 'Контекстне меню');
  aside.setAttribute('aria-hidden', 'true');
  aside.inert = true;
  const controller = new AbortController();
  function syncScrolled() { aside.dataset.pgScrolled = String(aside.scrollTop > 0.5); }
  syncScrolled();
  aside.addEventListener('scroll', syncScrolled, { passive: true, signal: controller.signal });

  const title = document.createElement('h2');
  title.className = 'pg-aside__heading';
  title.textContent = 'Проєкт';
  const header = document.createElement('div');
  header.className = 'pg-aside__header';

  const pinButton = createIconButton({
    label: 'Закріпити панель',
    icon: 'pin',
    action: 'aside-pin', tooltip: true,
    variant: 'mini',
    onClick: onPinToggle,
  });
  pinButton.setAttribute('aria-pressed', 'false');
  pinButton.setAttribute('aria-controls', 'pg-aside-panel');
  header.append(title, pinButton);
  aside.append(header);

  const controlsHost = document.createElement('div');
  controlsHost.className = 'pg-aside__controls';
  controlsHost.hidden = true;

  const list = document.createElement('nav');
  list.className = 'pg-aside__list';
  list.setAttribute('aria-label', 'Посилання проєкту');

  const sizeMotion = createSizeTransition({ element: aside });

  function setContext(context) {
    return sizeMotion.change(() => {
    const heading = context?.title || 'Проєкт';
    const links = context?.links ?? [];
    title.textContent = heading;
    list.setAttribute('aria-label', 'Посилання: ' + heading);
    list.replaceChildren();
    const controls = context?.controls ?? null;
    if (controls !== null && !(controls instanceof HTMLElement)) {
      throw new TypeError('Aside controls must be an HTMLElement or null');
    }
    controlsHost.replaceChildren(...(controls ? [controls] : []));
    controlsHost.hidden = !controls;
    list.hidden = Boolean(controls) || links.length === 0;
    syncScrolled();
    for (const link of links) {
    const item = createLink({
      label: link.label, href: link.url, icon: link.icon,
      variant: 'row', newTab: true,
    });
    item.classList.add('pg-aside__item');
    list.append(item);
  }
    // New content enters from the pinned upper edge while the aside's
    // container height interpolates. Hidden/closed panels skip both motions.
    const active = controls ? controlsHost : list;
    if (aside.isConnected && !aside.inert &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
        typeof active.animate === 'function') {
      active.animate([
        { opacity: 0, transform: 'translateY(-6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 220, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
    });
  }

  setContext(null);

  aside.append(list, controlsHost);

  function setPinned(isPinned, isNarrow) {
    pinButton.hidden = isNarrow;
    pinButton.setAttribute('aria-pressed', String(isPinned));
    const label = isPinned ? 'Відкріпити панель' : 'Закріпити панель';
    pinButton.setAttribute('aria-label', label);
    pinButton.dataset.pgTooltip = label;
  }

  return {
    element: aside, pinButton, setPinned, setContext,
    destroy() { controller.abort(); sizeMotion.destroy(); },
  };
}
