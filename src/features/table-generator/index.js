/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція редактора складу і контекстних дій.                                        ║
 * ║ ЗАЛЕЖНОСТІ: Model, shared table, CellEditor, Menu, Button, Icon.                                  ║
 * ║ ПУБЛІЧНИЙ API: createTableGenerator().                                                             ║
 * ║ ПРИНЦИП: Немає feature CSS, власного Shell або дубльованих UI-компонентів.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTableModel } from './model.js';
import { createCellEditor } from '../../ui/cell-editor/cell-editor.js';
import { createIconButton } from '../../ui/button/button.js';
import { createIcon } from '../../ui/icon/icon.js';
import { createMenu } from '../../ui/menu/menu.js';

export function createTableGenerator() {
  const model = createTableModel();
  const controller = new AbortController();
  const { signal } = controller;
  const element = document.createElement('div');
  element.className = 'pg-table-surface';
  const table = document.createElement('table');
  table.className = 'pg-table';
  table.setAttribute('aria-label', 'Таблиці');
  const columns = document.createElement('colgroup');
  const leading = document.createElement('col');
  const nameColumn = document.createElement('col');
  const amountColumn = document.createElement('col');
  const trailing = document.createElement('col');
  leading.className = trailing.className = 'pg-table__control-column';
  columns.append(leading, nameColumn, amountColumn, trailing);
  const body = document.createElement('tbody');
  table.append(columns, body);
  element.append(table);
  const editor = createCellEditor({ host: element });
  const rows = new Map();
  const resize = new ResizeObserver(() => {
    const available = Math.max(0, element.clientWidth - 88);
    nameColumn.style.width = available * .7 + 'px';
    amountColumn.style.width = available * .3 + 'px';
  });
  resize.observe(element);
  let dragged = null;

  function move(id, index) {
    const entries = model.getSnapshot().entries;
    if (index < 0 || index >= entries.length) return;
    model.moveEntry(id, index);
    for (const item of model.getSnapshot().entries) body.append(rows.get(item.id).row);
  }

  function appendEntry(entry) {
    const row = body.insertRow();
    row.dataset.pgEntryId = entry.id;
    row.dataset.pgEntryKind = entry.kind;
    const rail = row.insertCell();
    rail.className = 'pg-collection-view__selection-cell';
    const handle = createIconButton({
      label: 'Перемістити рядок', icon: 'swap-vert', variant: 'mini',
      action: 'move-row', tooltip: true, onClick: () => menu.open(),
    });
    handle.draggable = true;
    handle.addEventListener('dragstart', event => {
      dragged = entry.id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', entry.id);
    }, { signal });
    handle.addEventListener('dragend', () => { dragged = null; }, { signal });
    row.addEventListener('dragover', event => {
      if (dragged && dragged !== entry.id) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }
    }, { signal });
    row.addEventListener('drop', event => {
      if (!dragged || dragged === entry.id) return;
      event.preventDefault();
      move(dragged, model.getSnapshot().entries.findIndex(item => item.id === entry.id));
      dragged = null;
    }, { signal });
    rail.append(handle);

    function cell(key, label) {
      const td = row.insertCell();
      if (entry.kind === 'header') td.dataset.pgPrimary = 'true';
      td.dataset.pgAction = 'cell-edit';
      td.tabIndex = 0;
      const content = document.createElement('span');
      content.className = 'pg-collection-view__cell-content';
      function render(value) {
        content.textContent = value;
        td.setAttribute('aria-label', label + ': ' + value + '. Подвійний клік або F2 для редагування');
      }
      render(entry[key]);
      td.append(content);
      function open() {
        const latest = model.getSnapshot().entries.find(item => item.id === entry.id);
        if (!latest) return;
        editor.open({
          anchor: td, label, value: latest[key], allowEmpty: true,
          onSave(value) {
            model.updateEntry(entry.id, { [key]: value });
            render(value);
          },
        });
      }
      td.addEventListener('dblclick', open, { signal });
      td.addEventListener('keydown', event => {
        if (event.key === 'F2' || event.key === 'Enter') {
          event.preventDefault();
          open();
        }
      }, { signal });
      return td;
    }
    const name = cell('name', 'Назва');
    cell('value', 'Кількість');
    const actions = row.insertCell();
    actions.className = 'pg-collection-view__actions-cell';
    const menu = createMenu({
      label: 'Дії рядка', align: 'end',
      items: [
        { label: 'Перемістити вище', value: 'up', icon: 'arrow-up' },
        { label: 'Перемістити нижче', value: 'down', icon: 'arrow-down' },
      ],
      onSelect(action) {
        const index = model.getSnapshot().entries.findIndex(item => item.id === entry.id);
        move(entry.id, index + (action === 'up' ? -1 : 1));
      },
    });
    menu.trigger.replaceChildren(createIcon('ellipsis'));
    menu.trigger.classList.add('pg-mini-button');
    menu.trigger.setAttribute('aria-label', 'Дії рядка');
    menu.element.classList.add('pg-collection-view__row-menu');
    actions.append(menu.element);
    rows.set(entry.id, { row, menu });
    return name;
  }
  for (const entry of model.getSnapshot().entries) appendEntry(entry);

  const controls = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pg-button pg-button--list-item';
  add.dataset.pgAlign = 'start';
  add.append(createIcon('plus'), document.createTextNode('Новий рядок'));
  add.addEventListener('click', () => appendEntry(model.addEntry()).focus(), { signal });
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
    destroy() {
      resize.disconnect();
      controller.abort();
      editor.destroy();
      for (const { menu } of rows.values()) menu.destroy();
      rows.clear();
      element.remove();
      controls.remove();
    },
  });
}
