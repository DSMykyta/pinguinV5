/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR PAGE                                                                    ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція окремого генератора таблиць.                                           ║
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, table-generator.                                                          ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                               ║
 * ║ ПРИНЦИП: Спільний Shell і локальна навігація, без демонстрацій.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTabs } from '../../ui/tabs/tabs.js';
import { TABS } from './manifest.js';
import { createTableGenerator } from '../table-generator/index.js';

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext }) {
  const generator = createTableGenerator();
  const tabs = createTabs({
    idPrefix: 'pg-instruments',
    label: 'Таблиці',
    navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: generator.element })),
    onChange() {
      setAsideContext(generator.getAsideContext());
      setHeaderActions(generator.headerActions);
      setFooterContent(null);
      setPageFabContext(null);
      setSearchContext(false);
      generator.refreshLayout();
      localNavigation.append(generator.glossaryNotice);
    },
  });
  registerLocalTabs(tabs);
  setSearchEntries([]);
  host.replaceChildren(tabs.element);
  return () => {
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
