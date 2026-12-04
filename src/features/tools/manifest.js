/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TOOLS MANIFEST                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє тестову сторінку з локальною навігацією інструментів.                       ║
 * ║ ЗАЛЕЖНОСТІ: Завантаження модуля tools/index.js.                                                    ║
 * ║ ПУБЛІЧНИЙ API: manifest.                                                                           ║
 * ║ ПРИНЦИП: Навігаційний тест не видає себе за готовий редактор.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

export const TABS = Object.freeze([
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

export const manifest = Object.freeze({
  id: 'tools',
  title: 'Інструменти',
  route: '/tools',
  type: 'tool',
  navigation: { icon: 'layers', label: 'Демонстрації', order: 10, tabs: TABS },
  load: () => import('./index.js'),
});
