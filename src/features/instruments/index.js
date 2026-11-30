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
import { createEAdditivesView } from '../e-additives/index.js';

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext }) {
  const generator = createTableGenerator();
  let active = 'tables';
  const glossary = createGlossaryView({onAvailabilityChange(){
    if(active==='glossary')syncCollectionContext(glossary);
  }});
  const additives = createEAdditivesView({onAvailabilityChange(){
    if(active==='e-additives')syncCollectionContext(additives);
  }});
  function syncCollectionContext(collection){
    const available=collection.isAvailable();
    setAsideContext(available?collection.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?collection.headerActions:null,'after-search');
    setSearchContext(available?collection.getSearchContext():false);
    setFooterContent(available?collection.footerContent:null);
    setPageFabContext(available?collection.getPageFabContext():null);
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
      { id: 'glossary', label: 'Глосарій', content: glossary.element, scroll: 'contained' },
      { id: 'e-additives', label: 'E-добавки', content: additives.element, scroll: 'contained' }],
    onChange: id => {
      active = id;
      if (id === 'glossary') {
        placeResultActions();
        glossary.render();
        syncCollectionContext(glossary);
      } else if (id === 'e-additives') {
        placeResultActions();
        syncCollectionContext(additives);
        void additives.load();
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
  registerLocalTabs(tabs);
  setSearchEntries([]);
  host.replaceChildren(tabs.element);
  return () => {
    narrow.removeEventListener('change', placeResultActions);
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    glossary.destroy();
    additives.destroy();
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
