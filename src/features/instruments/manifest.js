/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — INSTRUMENTS MANIFEST                                                                ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє робочу сторінку таблиць.                                                ║
 * ║ ЗАЛЕЖНОСТІ: Page Registry, index.js.                                                               ║
 * ║ ПУБЛІЧНИЙ API: manifest.                                                                           ║
 * ║ ПРИНЦИП: Демонстраційний маршрут /tools не підміняється.                                           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { loadGlossary } from '../../core/glossary.js';

export const TABS = Object.freeze([
  { id: 'tables', label: 'Таблиці' },
]);

export const manifest = Object.freeze({
  id: 'instruments',
  title: 'Таблиці',
  route: '/instruments',
  type: 'tool',
  navigation: { icon: 'table-2', order: 0, tabs: TABS },
  load: async () => {
    const [,page]=await Promise.all([loadGlossary(),import('./index.js')]);
    return page;
  },
});
