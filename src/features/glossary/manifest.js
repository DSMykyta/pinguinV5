/**
 * ╔ PINGUIN NEXT — GLOSSARY MANIFEST
 * ╠ ПРИЗНАЧЕННЯ: Окрема сторінка глосаріїв наприкінці меню.
 * ║ ЗАЛЕЖНОСТІ: Page Registry, glossary snapshot, shared Tabs.
 * ║ ПУБЛІЧНИЙ API: manifest, TABS.
 * ║ ПРИНЦИП: Чинні колекції та один транспорт.
 * ╚
 */
import { loadGlossary } from '../../core/glossary.js';
export const TABS = Object.freeze([
  { id: 'glossary', label: 'Глосарій', scroll: 'contained' },
  { id: 'serving-forms', label: 'Форми випуску', scroll: 'contained' },
  { id: 'e-additives', label: 'E-добавки', scroll: 'contained' },
]);
export const manifest = Object.freeze({
  id: 'glossary',
  title: 'Глосарій',
  route: '/glossary',
  type: 'collection',
  navigation: { icon: 'file-text', order: 30, tabs: TABS },
  load: async () => { await loadGlossary(); return import('./page.js'); },
});
