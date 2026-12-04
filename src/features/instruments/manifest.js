/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — INSTRUMENTS MANIFEST                                                                ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє робочу сторінку інструментів.                                                ║
 * ║ ЗАЛЕЖНОСТІ: Page Registry, index.js.                                                               ║
 * ║ ПУБЛІЧНИЙ API: manifest.                                                                           ║
 * ║ ПРИНЦИП: Демонстраційний маршрут /tools не підміняється.                                           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { loadGlossary } from '../../core/glossary.js';

export const TABS = Object.freeze([
  { id: 'tables', label: 'Таблиці' },
  { id: 'glossary', label: 'Глосарій', scroll: 'contained' },
  { id: 'serving-forms', label: 'Форми випуску', scroll: 'contained' },
  { id: 'e-additives', label: 'E-добавки', scroll: 'contained' },
  { id: 'brands', label: 'Бренди', scroll: 'contained' },
]);

export const manifest = Object.freeze({
  id: 'instruments',
  title: 'Інструменти',
  route: '/instruments',
  type: 'tool',
  navigation: { icon: 'layers', order: 0, tabs: TABS },
  load: async () => { await loadGlossary(); return import('./index.js'); },
});
