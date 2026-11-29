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
  const tabs = createTabs({
    idPrefix: 'pg-instruments',
    label: 'Інструменти',
    navHost: localNavigation,
    items: [{ id: 'tables', label: 'Таблиці', content: generator.element }],
    onChange: () => {
      setAsideContext(generator.getAsideContext());
      setHeaderActions(generator.headerActions);
      localNavigation.append(generator.resultActions);
    },
  });
  setSearchEntries([]);
  setSearchContext(false);
  host.replaceChildren(tabs.element);
  return () => {
    setHeaderActions(null);
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
