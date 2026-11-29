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

export const manifest = Object.freeze({
  id: 'instruments',
  title: 'Інструменти',
  route: '/instruments',
  type: 'tool',
  navigation: { icon: 'layers', order: 0 },
  load: async () => { await loadGlossary(); return import('./index.js'); },
});
