/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція редактора складу і контекстних дій.                                        ║
 * ║ ЗАЛЕЖНОСТІ: Model, shared table, CellEditor inline, Button, Icon.                                  ║
 * ║ ПУБЛІЧНИЙ API: createTableGenerator().                                                             ║
 * ║ ПРИНЦИП: Немає feature CSS, власного Shell або дубльованих UI-компонентів.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTableModel } from './model.js';
import { createInlineCellInput } from '../../ui/cell-editor/cell-editor.js';
import { createIcon } from '../../ui/icon/icon.js';

export function createTableGenerator() {
  const model = createTableModel();
  const controller = new AbortController();
  const element = document.createElement('div');
  element.className = 'pg-table-surface';
  const table = document.createElement('table');
  table.className = 'pg-table';
  const caption = document.createElement('caption');
  caption.className = 'pg-table__caption';
  caption.textContent = 'Склад товару';
  const columns = document.createElement('colgroup');
  const nameColumn = document.createElement('col');
  nameColumn.style.width = '66.6667%';
  columns.append(nameColumn, document.createElement('col'));
  const body = document.createElement('tbody');
  table.append(caption, columns, body);
  element.append(table);

  function appendEntry(entry) {
    const row = body.insertRow();
    row.dataset.pgEntryId = entry.id;
    row.dataset.pgEntryKind = entry.kind;
    const name = row.insertCell();
    const amount = row.insertCell();
    if (entry.kind === 'header') {
      name.dataset.pgPrimary = 'true';
      amount.dataset.pgPrimary = 'true';
    }
    const nameInput = createInlineCellInput({
      label: 'Назва', value: entry.name, placeholder: 'Введіть значення',
      onInput: value => model.updateEntry(entry.id, { name: value }), signal: controller.signal,
    });
    const amountInput = createInlineCellInput({
      label: 'Кількість', value: entry.value, placeholder: 'Введіть кількість',
      onInput: value => model.updateEntry(entry.id, { value }), signal: controller.signal,
    });
    name.append(nameInput);
    amount.append(amountInput);
    return nameInput;
  }
  for (const entry of model.getSnapshot().entries) appendEntry(entry);

  const controls = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pg-button pg-button--list-item';
  add.append(createIcon('plus'), document.createTextNode('Новий рядок'));
  add.addEventListener('click', () => {
    const input = appendEntry(model.addEntry());
    input.focus();
  }, { signal: controller.signal });
  controls.append(add);
  return Object.freeze({
    element,
    getSnapshot: model.getSnapshot,
    getAsideContext: () => ({
      title: 'Таблиці',
      controls,
      links: [
        { label: 'План генератора таблиць', icon: 'file-text', url: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/research/table-generator-migration.md' },
      ],
    }),
    destroy() { controller.abort(); element.remove(); controls.remove(); },
  });
}
