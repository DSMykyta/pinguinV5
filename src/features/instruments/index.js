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
import { TABS } from './manifest.js';
import { createTableGenerator } from '../table-generator/index.js';
import { createGlossaryView } from '../glossary/index.js';
import { createEAdditivesView } from '../e-additives/index.js';
import { createServingFormsView } from '../serving-forms/index.js';
import { createBrandsView } from '../brands/index.js';

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext }) {
  const generator = createTableGenerator();
  let active = 'tables';
  const glossary = createGlossaryView({onAvailabilityChange(){
    if(active==='glossary')syncCollectionContext(glossary);
  }});
  const forms = createServingFormsView({onAvailabilityChange(){
    if(active==='serving-forms')syncCollectionContext(forms);
  }});
  const additives = createEAdditivesView({onAvailabilityChange(){
    if(active==='e-additives')syncCollectionContext(additives);
  }});
  const brands = createBrandsView({onAvailabilityChange(){
    if(active==='brands')syncCollectionContext(brands);
  }});
  function syncCollectionContext(collection){
    const available=collection.isAvailable();
    setAsideContext(available?collection.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?collection.headerActions:null,'after-search');
    setSearchContext(available?collection.getSearchContext():false);
    setFooterContent(available?collection.footerContent:null);
    setPageFabContext(available?collection.getPageFabContext():null);
  }
  // Shell owns adaptive action placement. Only the recovery notice stays
  // in the local content row; the same result group lives in headerActions.
  function placeResultActions() {
    if (active !== 'tables') { generator.glossaryNotice.remove(); return; }
    localNavigation.append(generator.glossaryNotice);
  }
  const tabContent = {
    tables: generator.element,
    glossary: glossary.element,
    'serving-forms': forms.element,
    'e-additives': additives.element,
    brands: brands.element,
  };
  const tabs = createTabs({
    idPrefix: 'pg-instruments',
    label: 'Інструменти',
    navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: tabContent[tab.id] })),
    onChange: id => {
      active = id;
      if (id === 'glossary') {
        placeResultActions();
        glossary.render();
        syncCollectionContext(glossary);
      } else if (id === 'serving-forms') {
        placeResultActions();
        syncCollectionContext(forms);
        void forms.load();
      } else if (id === 'e-additives') {
        placeResultActions();
        syncCollectionContext(additives);
        void additives.load();
      } else if (id === 'brands') {
        placeResultActions();
        syncCollectionContext(brands);
        void brands.load();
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
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    glossary.destroy();
    additives.destroy();
    forms.destroy();
    brands.destroy();
    generator.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
