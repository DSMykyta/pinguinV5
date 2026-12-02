/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TEXT EDITOR MANIFEST MANIFEST                                                 ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє робочий текстовий редактор.                                                  ║
 * ║ ЗАЛЕЖНОСТІ: Page Registry, index.js.                                                               ║
 * ║ ПУБЛІЧНИЙ API: manifest.                                                   ║
 * ║ ПРИНЦИП: Один компонент редактора для демо та робочої сторінки.                                   ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export const TABS = Object.freeze([
  { id: 'editor', label: 'Тексти', scroll: 'contained' },
]);

export const manifest = Object.freeze({
  id: 'text-editor',
  title: 'Текстовий редактор',
  route: '/text-editor',
  type: 'tool',
  navigation: { icon: 'file-text', order: 5, tabs: TABS },
  shellControls: { headerActions: false, quickActions: false },
  load: () => import('./index.js'),
});
