/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHELL VIEW                                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Синхронізує панелі, тему і aria-атрибути.                                             ║
 * ║ ЗАЛЕЖНОСТІ: core/theme, передані DOM елементи.                                                     ║
 * ║ ПУБЛІЧНИЙ API: createShellView().                                                                  ║
 * ║ ПРИНЦИП: Лише стан інтерфейсу, без логіки маршрутизації.                                           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { applyTheme } from '../core/theme.js';

export function createShellView({ shell, workspace, sidebar, aside, asideFab, backdrop, mobileNavButton,
  contextButton, preferences, viewport, systemColor }) {
  return function renderShellView(mobileNavOpen, mobileAsideOpen, asideAvailable = true) {
    const isNarrow = viewport.matches;
    const isPinned = asideAvailable && !isNarrow && preferences.asidePinned;
    const isAsideVisible = asideAvailable && (isNarrow ? mobileAsideOpen : preferences.asideOpen || isPinned);
    const isNavVisible = !isNarrow || mobileNavOpen;
    const isOverlayOpen = isNarrow && mobileNavOpen;

    shell.dataset.pgSidebarState = preferences.sidebarCollapsed ? 'collapsed' : 'expanded';
    shell.dataset.pgAsideState = isAsideVisible ? 'open' : 'closed';
    shell.dataset.pgAsideMode = isPinned ? 'docked' : 'floating';
    shell.dataset.pgMobileNav = mobileNavOpen ? 'open' : 'closed';
    shell.dataset.pgOverlayState = isOverlayOpen ? 'open' : 'closed';

    applyTheme(document.documentElement, preferences.theme, systemColor.matches);
    document.body.dataset.pgOverlay = isOverlayOpen ? 'open' : 'closed';

    aside.element.inert = !isAsideVisible;
    aside.element.setAttribute('aria-hidden', String(!isAsideVisible));
    sidebar.element.inert = !isNavVisible;
    sidebar.brand.inert = !isNarrow && preferences.sidebarCollapsed;

    workspace.inert = isOverlayOpen;
    asideFab.element.inert = isOverlayOpen;
    backdrop.inert = !isOverlayOpen;
    backdrop.setAttribute('aria-hidden', String(!isOverlayOpen));

    sidebar.toggleButton.setAttribute('aria-expanded',
      String(isNarrow ? mobileNavOpen : !preferences.sidebarCollapsed));
    sidebar.toggleButton.setAttribute('aria-label',
      isNarrow ? 'Закрити меню' :
        preferences.sidebarCollapsed ? 'Розгорнути навігацію' : 'Згорнути навігацію');

    mobileNavButton.setAttribute('aria-expanded', String(mobileNavOpen));
    mobileNavButton.setAttribute('aria-label',
      mobileNavOpen ? 'Закрити меню' : 'Відкрити меню');

    contextButton.setAttribute('aria-expanded', String(isAsideVisible));
    contextButton.setAttribute('aria-label',
      isAsideVisible ? 'Закрити контекстне меню' : 'Відкрити контекстне меню');

    sidebar.setTheme(preferences.theme);
    aside.setPinned(isPinned, isNarrow);
  };
}
