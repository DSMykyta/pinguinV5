/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TOOLS NAVIGATION TEST                                                              ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє демонстраційні вкладки, незалежні області та контекст aside.                            ║
 * ║ ЗАЛЕЖНОСТІ: UI page, UI tabs, контекстні callbacks від Shell.                                           ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                               ║
 * ║ ПРИНЦИП: Окремі вкладки й контекст; жодних макетів непрацюючих редакторів.                        ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { showWelcomeDialog } from '../../ui/welcome-dialog/welcome-dialog.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { createPageView } from '../../ui/page/page.js';
import { createToastDemo } from './toast-demo.js';
import { createWaveProgressDemo } from './wave-progress-demo.js';
import { createThinkingProgressDemo } from './thinking-progress-demo.js';
import { createRichTextEditorDemo } from './rich-text-editor-demo.js';
import { createDialogDemo } from './dialog-demo.js';
import { createInputDemo } from './input-demo.js';
import { createFieldDemo } from './field-demo.js';
import { createAdvancedFieldDemo } from './advanced-field-demo.js';
import { createListboxDemo } from './listbox-demo.js';
import { createMenuDemo } from './menu-demo.js';
import { createButtonDemo } from './button-demo.js';
import { createLinkDemo } from './link-demo.js';
import { createBadgeDemo } from './badge-demo.js';
import { createComplexStructuresDemo } from './complex-structures-demo.js';
import { createImageFieldDemo } from './image-field-demo.js';
import { createDataViewsDemo } from './data-views-demo.js';
import { createMediaLibraryDemo } from './media-library-demo.js';
import { createSectionNavigatorDemo } from './section-navigator-demo.js';
import { createHolographicFoilDemo } from './holographic-foil-demo.js';
import { createFocusCarouselDemo } from './focus-carousel-demo.js';
import { createPhotoGalleryDemo } from './photo-gallery-demo.js';
import './photo-gallery-demo.css';
import './focus-carousel-demo.css';
import './holographic-foil-demo.css';
import './toast-demo.css';
import './wave-progress-demo.css';
import './thinking-progress-demo.css';
import './rich-text-editor-demo.css';
import './dialog-demo.css';
import './input-demo.css';
import './field-demo.css';
import './advanced-field-demo.css';
import './listbox-demo.css';
import './menu-demo.css';
import './button-demo.css';
import './link-demo.css';
import './badge-demo.css';
import './complex-structures-demo.css';
import './image-field-demo.css';
import './data-views-demo.css';
import './media-library-demo.css';

const TABS = Object.freeze([
  {
    id: 'tables',
    label: 'Таблиці',
    icon: 'table-2',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/tree/legacy/js/generators/generator-table',
    sourceLabel: 'Генератор у legacy',
  },
  {
    id: 'data-views',
    label: 'Макети даних',
    icon: 'layout-grid',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/collection-view.md',
    sourceLabel: 'Специфікація таблиць і плиток',
  },
  {
    id: 'media-library',
    label: 'Медіатека',
    icon: 'layout-grid',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/collection-view.md',
    sourceLabel: 'Незалежні колекції',
  },
  {
    id: 'elements',
    label: 'Елементи',
    icon: 'layout-grid',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/overview.md',
    sourceLabel: 'Спільні UI-компоненти',
  },
  {
    id: 'complex-structures',
    label: 'Складні структури',
    icon: 'layers',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/compound-field.md',
    sourceLabel: 'Складені поля',
  },
  {
    id: 'texts',
    label: 'Тексти',
    icon: 'file-text',
    scroll: 'contained',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/rich-text-editor.md',
    sourceLabel: 'Текстовий редактор',
  },
  {
    id: 'navigation',
    label: 'Переходи',
    icon: 'layers',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/section-navigator.md',
    sourceLabel: 'Дослідження переходів',
  },
  {
    id: 'effects',
    label: 'Ефекти',
    icon: 'layers',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/mechanism-registry.md',
    sourceLabel: 'Реєстр усіх механізмів',
  },
  {
    id: 'photos',
    label: 'Фото',
    icon: 'layout-grid',
    sourceUrl: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/photo-gallery.md',
    sourceLabel: 'PhotoGallery / ImageShow',
  },
]);

export function mount(host, { setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext, localNavigation, registerLocalTabs }) {
  // Each tab owns a separate persistent workspace (not shared placeholder DOM).
  const tablePage = createPageView({ title: 'Таблиці' });
  const waveProgressDemo = createWaveProgressDemo();
  const thinkingProgressDemo = createThinkingProgressDemo();
  const welcome = document.createElement('button');
  welcome.type = 'button';
  welcome.className = 'pg-button pg-button--secondary';
  welcome.dataset.pgAction = 'welcome-dialog';
  welcome.textContent = 'Вітання Pinguin V6 — showWelcomeDialog()';
  welcome.addEventListener('click', () => { void showWelcomeDialog(); });
  tablePage.body.append(createToastDemo(), waveProgressDemo.element,
    thinkingProgressDemo.element, welcome);
  // The table itself is the page surface; there is no duplicate title or card.
  let activeCollectionId=null;
  const dataViewsDemo = createDataViewsDemo({onPresentationChange:()=>syncActiveCollection('data-views')});
  const mediaLibraryDemo = createMediaLibraryDemo({onPresentationChange:()=>syncActiveCollection('media-library')});
  // Separate collections own their own rows, selection sets, pagination and tiles.
  const collections = new Map([
    ['data-views', dataViewsDemo],
    ['media-library', mediaLibraryDemo],
  ]);
  function syncActiveCollection(id){
    if(activeCollectionId!==id)return;
    const collection=collections.get(id),available=collection.isAvailable();
    setHeaderActions(available?collection.headerActions:null);
    setFooterContent(available?collection.footerContent:null);
    setPageFabContext(available?collection.getPageFabContext():null);
    setSearchContext(available?collection.getSearchContext():false);
    setAsideContext(available?collection.getAsideContext():{unavailable:true,links:[]});
  }
  const elementsPage = createPageView({ title: 'Елементи' });
  const complexStructuresPage = createPageView({ title: 'Складні структури' });
  const complexStructuresDemo = createComplexStructuresDemo();
  complexStructuresPage.body.append(complexStructuresDemo.element);
  const richTextEditorDemo = createRichTextEditorDemo();
  const fieldDemo = createFieldDemo();
  const advancedDemo = createAdvancedFieldDemo();
  const listboxDemo = createListboxDemo();
  const menuDemo = createMenuDemo();
  const buttonDemo = createButtonDemo();
  const imageDemo = createImageFieldDemo();
  elementsPage.body.append(createDialogDemo(), createInputDemo(), fieldDemo.element, advancedDemo.element, listboxDemo.element, buttonDemo.element, createLinkDemo(), createBadgeDemo(), menuDemo.element, imageDemo.element);
  const navigationDemo = createSectionNavigatorDemo();
  const effectsPage = createPageView({ title: 'Ефекти' });
  const foilDemo = createHolographicFoilDemo();
  const carouselDemo = createFocusCarouselDemo();
  const photoGalleryDemo = createPhotoGalleryDemo();
  effectsPage.body.append(foilDemo.element, carouselDemo.element);
  const pageByTab = new Map([
    ['tables', tablePage],
    ['data-views', dataViewsDemo.element],
    ['media-library', mediaLibraryDemo.element],
    ['elements', elementsPage],
    ['complex-structures', complexStructuresPage],
    ['texts', richTextEditorDemo.element],
    ['navigation', navigationDemo.element],
    ['effects', effectsPage],
    ['photos', photoGalleryDemo.element],
  ]);

  const tabs = createTabs({
    idPrefix: 'pg-tools',
    label: 'Інструменти',
    navHost: localNavigation,
    items: TABS.map(item => ({
      id: item.id,
      label: item.label,
      scroll: item.scroll,
      // Content and future editor state belong exclusively to this panel.
      content: pageByTab.get(item.id) instanceof HTMLElement
        ? pageByTab.get(item.id) : pageByTab.get(item.id).element,
    })),
    onChange(id) {
      const collection = collections.get(id);
      activeCollectionId=collection?id:null;
      if(collection){syncActiveCollection(id);return;}
      setHeaderActions(null);setFooterContent(null);setPageFabContext(null);setSearchContext(false);
      const item = TABS.find(tab => tab.id === id);
      setAsideContext({
        title: item.label,
        links: [
          { label: item.sourceLabel, url: item.sourceUrl, icon: 'code' },
          { label: 'Правила компонентів',
            url: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/conventions.md',
            icon: 'file-text' },
        ],
      });
    },
  });

  registerLocalTabs(tabs);
  setSearchEntries(TABS.map(item => ({
    id: 'tab:' + item.id,
    label: item.label,
    group: 'Інструменти',
    activate: () => tabs.activate(item.id),
  })));

  // Tabs control independent panels inside the approved Shell workspace.
  host.replaceChildren(tabs.element);
  // One native page scrollbar; no scrollable card nested inside the workspace.
  navigationDemo.setScrollContainer(tabs.element.querySelector('#pg-tools-panel-navigation'));


  return () => {
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    waveProgressDemo.destroy();
    thinkingProgressDemo.destroy();
    dataViewsDemo.destroy();
    mediaLibraryDemo.destroy();
    richTextEditorDemo.destroy();
    navigationDemo.destroy();
    foilDemo.destroy();
    carouselDemo.destroy();
    photoGalleryDemo.destroy();
    complexStructuresDemo.destroy();
    fieldDemo.destroy();
    advancedDemo.destroy();
    listboxDemo.destroy();
    menuDemo.destroy();
    buttonDemo.destroy();
    imageDemo.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
