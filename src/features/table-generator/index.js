/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція автономного редактора складу.                                              ║
 * ║ ЗАЛЕЖНОСТІ: model.js, editor.js, aside.js, table-generator.css.                                    ║
 * ║ ПУБЛІЧНИЙ API: createTableGenerator().                                                             ║
 * ║ ПРИНЦИП: Кожна інстанція володіє моделлю та lifecycle; Shell монтує контекст.                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTableModel } from './model.js';
import { createTableEditor } from './editor.js';
import { createTableAside } from './aside.js';
import './table-generator.css';

export function createTableGenerator() {
  const model = createTableModel();
  const editor = createTableEditor(model);
  const aside = createTableAside({ onAddRow: editor.addRow });
  return Object.freeze({
    element: editor.element,
    getSnapshot: model.getSnapshot,
    getAsideContext: () => ({
      title: 'Таблиці',
      controls: aside.element,
      // Preserve the existing real FAB links until Magic has its direct action.
      links: [
        { label: 'Генератор у legacy', url: 'https://github.com/DSMykyta/pinguinV5/tree/legacy/js/generators/generator-table', icon: 'code' },
        { label: 'Правила компонентів', url: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/conventions.md', icon: 'file-text' },
      ],
    }),
    destroy() { aside.destroy(); editor.destroy(); },
  });
}
