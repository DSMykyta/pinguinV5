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
import { createGlossaryView } from '../glossary/index.js';

export function mount(host, { localNavigation, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext }) {
  const generator = createTableGenerator();
  let active = 'tables';
  const glossary = createGlossaryView({onAvailabilityChange(){
    if(active==='glossary')syncGlossaryContext();
  }});
  function syncGlossaryContext(){
    const available=glossary.isAvailable();
    setAsideContext(available?glossary.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?glossary.headerActions:null,'after-search');
    setSearchContext(available?glossary.getSearchContext():false);
    setFooterContent(available?glossary.footerContent:null);
    setPageFabContext(available?glossary.getPageFabContext():null);
  }
  // At narrow widths keep the same live group in the existing tab row,
  // avoiding overlap with the fixed header controls and mobile title.
  const narrow = window.matchMedia('(max-width: 640px)');
  function placeResultActions() {
    if (active !== 'tables') { generator.glossaryNotice.remove(); generator.headerActions.prepend(generator.resultActions); return; }
    if (narrow.matches) localNavigation.append(generator.resultActions);
    else generator.headerActions.prepend(generator.resultActions);
    localNavigation.append(generator.glossaryNotice);
  }
  narrow.addEventListener('change', placeResultActions);
  const tabs = createTabs({
    idPrefix: 'pg-instruments',
    label: 'Інструменти',
    navHost: localNavigation,
    items: [{ id: 'tables', label: 'Таблиці', content: generator.element },
      { id: 'glossary', label: 'Глосарій', content: glossary.element, scroll: 'contained' }],
    onChange: id => {
      active = id;
      if (id === 'glossary') {
        placeResultActions();
        glossary.render();
        syncGlossaryContext();
      } else {
        setAsideContext(generator.getAsideContext());
        setHeaderActions(generator.headerActions);
        setFooterContent(null);
        setPageFabContext(null);
        setSearchContext(false);
        generator.refreshLayout();
        placeResultActions();
      }
    },
  });
  setSearchEntries([]);
  host.replaceChildren(tabs.element);
  return () => {
    narrow.removeEventListener('change', placeResultActions);
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    glossary.destroy();
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
