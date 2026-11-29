/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — INSTRUMENTS PAGE                                                                    ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція незалежних робочих інструментів.                                           ║
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, table-generator.                                                          ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                               ║
 * ║ ПРИНЦИП: Спільний Shell і локальна навігація, без демонстрацій.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTabs } from '../../ui/tabs/tabs.js';
import { createTableGenerator } from '../table-generator/index.js';

export function mount(host, { localNavigation, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions }) {
  const generator = createTableGenerator();
  // At narrow widths keep the same live group in the existing tab row,
  // avoiding overlap with the fixed header controls and mobile title.
  const narrow = window.matchMedia('(max-width: 640px)');
  function placeResultActions() {
    if (narrow.matches) localNavigation.append(generator.resultActions);
    else generator.headerActions.prepend(generator.resultActions);
  }
  narrow.addEventListener('change', placeResultActions);
  const tabs = createTabs({
    idPrefix: 'pg-instruments',
    label: 'Інструменти',
    navHost: localNavigation,
    items: [{ id: 'tables', label: 'Таблиці', content: generator.element }],
    onChange: () => {
      setAsideContext(generator.getAsideContext());
      setHeaderActions(generator.headerActions);
      placeResultActions();
    },
  });
  setSearchEntries([]);
  setSearchContext(false);
  host.replaceChildren(tabs.element);
  return () => {
    narrow.removeEventListener('change', placeResultActions);
    setHeaderActions(null);
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
