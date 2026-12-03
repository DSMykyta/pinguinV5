/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW MANIFEST
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тимчасова черга виправлення описів.
 * ║ ЗАЛЕЖНОСТІ: Page Registry.
 * ║ ПУБЛІЧНИЙ API: manifest, TABS.
 * ║ ПРИНЦИП: Окреме lazy-підключення без зміни Shell.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export const TABS = Object.freeze([
  { id: 'pending', label: 'До виконання' },
  { id: 'done', label: 'Виконані' },
]);
export const manifest = Object.freeze({
  id: 'catalog-review',
  title: 'Перевірка описів',
  route: '/catalog-review',
  type: 'tool',
  navigation: { icon: 'file-text', order: 6, tabs: TABS },
  shellControls: { quickActions: false },
  load: () => import('./index.js'),
});
