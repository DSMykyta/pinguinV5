/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR EDITOR                                                              ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція початкових редагованих рядків.                                             ║
 * ║ ЗАЛЕЖНОСТІ: Спільні Input і PageView, модель через аргумент.                                       ║
 * ║ ПУБЛІЧНИЙ API: createTableEditor(model).                                                           ║
 * ║ ПРИНЦИП: Оновлення моделі без перемонтування поля при введенні.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPageView } from '../../ui/page/page.js';
import { createInput } from '../../ui/input/input.js';

export function createTableEditor(model) {
  const page = createPageView({ title: 'Таблиці' });
  const rows = document.createElement('div');
  rows.className = 'pg-table-generator__rows';
  page.body.append(rows);
  const controls = [];

  function appendEntry(entry) {
    const row = document.createElement('div');
    row.className = 'pg-table-generator__row';
    row.dataset.pgEntryId = entry.id;
    row.dataset.pgEntryKind = entry.kind;
    const name = createInput({
      label: 'Назва', labelPresentation: 'sr-only', errorPresentation: 'sr-only',
      placeholder: 'Введіть значення', value: entry.name, autocomplete: 'off',
      onInput: value => model.updateEntry(entry.id, { name: value }),
    });
    const value = createInput({
      label: 'Кількість', labelPresentation: 'sr-only', errorPresentation: 'sr-only',
      placeholder: 'Введіть кількість', value: entry.value, autocomplete: 'off',
      onInput: text => model.updateEntry(entry.id, { value: text }),
    });
    controls.push(name, value);
    row.append(name.element, value.element);
    rows.append(row);
    return row;
  }
  for (const entry of model.getSnapshot().entries) appendEntry(entry);

  return Object.freeze({
    element: page.element,
    addRow() { appendEntry(model.addEntry()); },
    destroy() {
      for (const control of controls.splice(0)) control.destroy();
      page.element.remove();
    },
  });
}
