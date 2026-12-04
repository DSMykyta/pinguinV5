/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGES PAGE
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція двох автономних редакторів.
 * ║ ЗАЛЕЖНОСТІ: Tabs, Image Editor, Image Comparison.
 * ║ ПУБЛІЧНИЙ API: mount(host, context).
 * ║ ПРИНЦИП: Shell володіє навігацією, Aside і FAB.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTabs } from '../../ui/tabs/tabs.js';
import { createImageEditor } from './image-editor.js';
import { createImageComparison } from './image-comparison.js';
import { TABS } from './manifest.js';
import './images.css';

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext }) {
  const tools = { processing: createImageEditor(), comparison: createImageComparison() };
  const tabs = createTabs({
    idPrefix: 'pg-images', label: 'Зображення', navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: tools[tab.id].element })),
    onChange(id) {
      const tool = tools[id];
      setAsideContext(tool.getAsideContext());
      setHeaderActions(tool.headerActions ?? null);
      setSearchContext(false);
      setFooterContent(null);
      setPageFabContext(null);
      tool.refresh?.();
    },
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  return () => {
    setHeaderActions(null);
    setAsideContext(null);
    tabs.destroy();
    Object.values(tools).forEach(tool => tool.destroy());
    host.replaceChildren();
  };
}
