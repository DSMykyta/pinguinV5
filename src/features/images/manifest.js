/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGES MANIFEST
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє дві вкладки зображень.
 * ║ ЗАЛЕЖНОСТІ: Page Registry.
 * ║ ПУБЛІЧНИЙ API: manifest, TABS.
 * ║ ПРИНЦИП: Lazy import; спільний Shell.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export const TABS = Object.freeze([
  { id: 'processing', label: 'Обробка', scroll: 'contained' },
  { id: 'comparison', label: 'Порівняння' },
]);
export const manifest = Object.freeze({
  id: 'images', title: 'Зображення', route: '/images', type: 'tool',
  navigation: { icon: 'crop-portrait', order: 5.5, tabs: TABS },
  load: () => import('./index.js'),
});
