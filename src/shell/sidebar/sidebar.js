/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SIDEBAR                                                                             ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Будує навігацію та керування темою.                                                   ║
 * ║ ЗАЛЕЖНОСТІ: UI button, UI icon, список сторінок.                                                   ║
 * ║ ПУБЛІЧНИЙ API: createSidebar().                                                                    ║
 * ║ ПРИНЦИП: Навігація отримує маршрути як дані.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../../ui/icon/icon.js';
import { createIconButton } from '../../ui/button/button.js';
import { hasTabChoices } from '../../ui/tabs/tabs.js';
import { createDisclosure } from '../../ui/disclosure/disclosure.js';
import { createMenu } from '../../ui/menu/menu.js';
import { bindInstallButton } from '../../core/pwa.js';

const THEME_LABELS = Object.freeze({
  light: 'Світла',
  dark: 'Темна',
  system: 'Системна',
});

const THEME_ICONS = Object.freeze({
  light: 'sun',
  dark: 'moon',
  system: 'monitor',
});

function shouldInterceptNavigation(event) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function createSidebarLink(page, onNavigate) {
  const link = document.createElement('a');
  const label = page.navigation.label ?? page.title;
  link.href = page.route;
  link.className = 'pg-sidebar__link pg-button--nav-item';
  link.setAttribute('aria-label', label);
  // Visible navigation labels must not repeat themselves in tooltips.
  link.dataset.pgTooltipCollapsed = label;
  link.append(createIcon(page.navigation.icon));

  const text = document.createElement('span');
  text.className = 'pg-sidebar__link-text';
  text.textContent = label;
  link.append(text);
  link.addEventListener('click', event => {
    if (!shouldInterceptNavigation(event)) return;
    event.preventDefault();
    onNavigate(page.route);
  });
  return link;
}

export function createSidebar({ pages, onToggle, onNavigate, onCycleTheme, homeRoute = pages[0]?.route ?? '/instruments', onLogout, onAccount, accountName = '', accountRoleBadge = null, canManageUsers = false, onLogin }) {
  const sidebar = document.createElement('aside');
  sidebar.id = 'pg-sidebar-panel';
  sidebar.className = 'pg-sidebar';
  sidebar.setAttribute('aria-label', 'Головна навігація');

  const top = document.createElement('div');
  top.className = 'pg-sidebar__top';

  const toggle = createIconButton({
    label: 'Згорнути навігацію',
    icon: 'panel-left',
    action: 'sidebar-toggle', tooltip: true,
    onClick: onToggle,
  });
  toggle.classList.add('pg-sidebar__toggle', 'pg-icon-button--corner');
  toggle.setAttribute('aria-controls', 'pg-sidebar-panel');

  const brand = document.createElement('a');
  brand.href = homeRoute;
  brand.className = 'pg-sidebar__brand';
  brand.setAttribute('aria-label', 'Pinguin — на головну');
  brand.textContent = 'pinguin';
  brand.addEventListener('click', event => {
    if (!shouldInterceptNavigation(event)) return;
    event.preventDefault();
    onNavigate(brand.getAttribute('href'));
  });
  top.append(toggle, brand);

  const nav = document.createElement('nav');
  nav.className = 'pg-sidebar__nav pg-scrollbar';
  nav.setAttribute('aria-label', 'Інструменти');

  const links = new Map();
  const groups = new Map();
  for (const page of pages) {
    const link = createSidebarLink(page, onNavigate);
    links.set(page.route, link);
    nav.append(link);
    if (hasTabChoices(page.navigation.tabs)) {
      const content = document.createElement('div');
      const shortcuts = document.createElement('div');
      shortcuts.className = 'pg-sidebar__shortcuts';
      for (const tab of page.navigation.tabs) {
        const shortcut = document.createElement('button');
        shortcut.type = 'button';
        shortcut.className = 'pg-button--nav-item';
        shortcut.textContent = tab.label;
        shortcut.addEventListener('click', () => onNavigate(page.route, tab.id));
        shortcuts.append(shortcut);
      }
      content.append(shortcuts);
      const disclosure = createDisclosure({
        label: page.navigation.label ?? page.title, content, expanded: false,
        count: page.navigation.tabs.length,
      });
      disclosure.element.classList.add('pg-sidebar__group');
      groups.set(page.route, { content, disclosure });
      link.classList.add('pg-sidebar__group-link');
      nav.append(disclosure.element);
    }
  }

  // A single outlet for the active route's local navigation. Hidden routes
  // retain direct access to their own tabs without adding a global route link.
  const localNavigation = document.createElement('div');
  localNavigation.className = 'pg-sidebar__local-nav pg-sidebar__local-outlet';
  nav.append(localNavigation);

  const bottom = document.createElement('div');
  bottom.className = 'pg-sidebar__bottom';

  const themeButton = createIconButton({
    label: 'Змінити тему',
    icon: 'monitor',
    action: 'theme-cycle', variant: 'corner', tooltip: true,
    onClick: onCycleTheme,
  });
  themeButton.classList.add('pg-sidebar__theme-button');
  bottom.append(themeButton);
  const installButton = createIconButton({
    label: 'Встановити Pinguin', icon: 'download', action: 'install-pwa',
    variant: 'corner', tooltip: true,
  });
  installButton.classList.add('pg-sidebar__install-button');
  const disposeInstallButton = bindInstallButton(installButton);
  bottom.append(installButton);
  if(onLogin)bottom.append(createIconButton({label:'Увійти',icon:'person',action:'local-login',variant:'corner',tooltip:true,onClick:onLogin}));
  const accountItems = [
    ...(onAccount ? [{label:'Профіль', value:'profile', icon:'person'}] : []),
    ...(canManageUsers ? [{label:'Користувачі',value:'users',icon:'table-2'}] : []),
    ...(onLogout ? [{label:'Вийти', value:'logout', icon:'logout'}] : []),
  ];
  const accountMenu = accountItems.length ? createMenu({
    label: 'Кабінет',
    heading: accountName, headingAccessory:accountRoleBadge,
    items: accountItems,
    onSelect(value) {
      if (value === 'profile') onAccount?.(accountMenu.trigger,accountMenu.setHeading);
      if (value === 'users' && canManageUsers) onNavigate('/users');
      if (value === 'logout') onLogout?.();
    },
  }) : null;
  if (accountMenu) {
    // Compose the shared Menu trigger with the existing corner IconButton skin.
    const {element, trigger} = accountMenu;
    trigger.classList.remove('pg-button', 'pg-button--outline');
    trigger.classList.add('pg-icon-button', 'pg-icon-button--corner');
    trigger.replaceChildren(createIcon('person'));
    trigger.setAttribute('aria-label', 'Кабінет');
    trigger.dataset.pgAction = 'account';
    trigger.dataset.pgTooltip = 'Кабінет';
    trigger.setAttribute('data-pg-tooltip-always', '');
    bottom.append(element);
  }
  sidebar.append(top, nav, bottom);

  let displayedTheme = null;

  function setTheme(theme) {
    if (displayedTheme === theme) return;
    displayedTheme = theme;
    themeButton.dataset.pgTheme = theme;
    themeButton.replaceChildren(createIcon(THEME_ICONS[theme]));
    const label = 'Тема: ' + THEME_LABELS[theme];
    themeButton.setAttribute('aria-label', label);
    themeButton.dataset.pgTooltip = label;
  }

  function setActiveRoute(route) {
    const group = groups.get(route);
    if (!group) nav.append(localNavigation);
    else if (localNavigation.parentElement !== group.content) {
      group.content.append(localNavigation);
      group.disclosure.setExpanded(true);
    }
    for (const [path, link] of links) {
      if (path === route) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  return { element: sidebar, brand, toggleButton: toggle,
    themeButton, localNavigation, setTheme, setActiveRoute,
    closeAccountMenu: () => accountMenu?.close(),
    destroy: () => { disposeInstallButton(); accountMenu?.destroy(); } };
}
