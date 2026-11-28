/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція редактора складу і контекстних дій.                                        ║
 * ║ ЗАЛЕЖНОСТІ: Model, shared table, Drag Reorder, editable text, Menu, Button, Icon.                                  ║
 * ║ ПУБЛІЧНИЙ API: createTableGenerator().                                                             ║
 * ║ ПРИНЦИП: Немає feature CSS, власного Shell або дубльованих UI-компонентів.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTableModel } from './model.js';
import { createIconButton } from '../../ui/button/button.js';
import { createIcon } from '../../ui/icon/icon.js';
import { createMenu } from '../../ui/menu/menu.js';
import { mountDragReorder } from '../../ui/drag-reorder/drag-reorder.js';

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
  trailing.dataset.pgActionsCount = '2';
  columns.append(leading, nameColumn, amountColumn, trailing);
  const body = document.createElement('tbody');
  table.append(columns, body);
  element.append(table);
  const rows = new Map();
  const resize = new ResizeObserver(() => {
    const available = Math.max(0, element.clientWidth - leading.getBoundingClientRect().width - trailing.getBoundingClientRect().width);
    nameColumn.style.width = available * .7 + 'px';
    amountColumn.style.width = available * .3 + 'px';
  });
  resize.observe(element);
  const reorder = mountDragReorder({
    container: body, itemSelector: 'tr',
    onMove: ({ item, to }) => {
      if (!model.moveEntry(item.dataset.pgEntryId, to)) return false;
      updateAvailability();
      return true;
    },
  });

  function updateAvailability() {
    separator.disabled = !model.canAdd('separator');
    for (const [id, { remove, menu }] of rows) {
      remove.disabled = !model.canRemove(id);
      menu.setItemDisabled('separator', !model.canSetKind(id, 'separator'));
    }
  }

  function removeRow(id) {
    const record = rows.get(id);
    if (!record || rows.size === 1) return;
    reorder.cancel();
    const next = record.row.nextElementSibling ?? record.row.previousElementSibling;
    if (!model.removeEntry(id)) return;
    record.menu.destroy();
    record.controller.abort();
    record.row.remove();
    rows.delete(id);
    updateAvailability();
    next?.querySelector('[contenteditable]:not([hidden]), [data-pg-drag-handle]')?.focus({ preventScroll: true });
  }

  function appendEntry(entry) {
    reorder.cancel();
    const rowController = new AbortController();
    const signal = rowController.signal;
    const row = body.insertRow();
    row.dataset.pgEntryId = entry.id;
    row.dataset.pgEntryKind = entry.kind;
    row.toggleAttribute('data-pg-table-separator', entry.kind === 'separator');
    const rail = row.insertCell();
    rail.className = 'pg-collection-view__selection-cell';
    const handle = createIconButton({
      label: 'Перемістити рядок', icon: 'swap-vert', variant: 'mini',
      action: 'move-row', tooltip: true, onClick: () => menu.open(),
    });
    handle.dataset.pgDragHandle = '';
    handle.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    const leadingControls = document.createElement('div');
    leadingControls.className = 'pg-collection-view__row-controls';
    leadingControls.append(handle);
    rail.append(leadingControls);

    function cell(key, label) {
      let td = row.insertCell();
      const content = document.createElement('span');
      content.className = 'pg-collection-view__cell-content';
      content.contentEditable = 'plaintext-only';
      content.setAttribute('role', 'textbox');
      content.setAttribute('aria-label', label);
      content.setAttribute('aria-multiline', 'false');
      content.textContent = entry[key];

      // Ordinary document cells remain editable at all times. Native input,
      // selection and IME events never rerender the row during normal typing.
      content.addEventListener('beforeinput', event => {
        if (['insertParagraph', 'insertLineBreak'].includes(event.inputType)) event.preventDefault();
      }, { signal });
      content.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing) event.preventDefault();
      }, { signal });
      content.addEventListener('input', () => {
        const value = content.innerText.replace(/[\r\n]+/g, ' ');
        // Normalize a multiline paste without accepting markup into the model.
        if (content.textContent !== value || content.childElementCount) {
          content.textContent = value;
          const selection = content.ownerDocument.getSelection();
          if (selection && content.contains(selection.anchorNode)) selection.collapse(content, content.childNodes.length);
        }
        model.updateEntry(entry.id, { [key]: value });
      }, { signal });

      function setKind(kind) {
        const empty = kind === 'separator';
        const tag = kind === 'data' || empty ? 'td' : 'th';
        if (td.localName !== tag) {
          const next = document.createElement(tag);
          td.replaceWith(next);
          td = next;
        }
        content.hidden = empty;
        if (empty) delete td.dataset.pgAction;
        else td.dataset.pgAction = 'cell-edit-inline';
        if (kind === 'header') {
          const strong = document.createElement('strong');
          strong.append(content);
          td.replaceChildren(strong);
        } else {
          td.replaceChildren(content);
        }
      }
      setKind(entry.kind);
      return { content, setKind };
    }
    const name = cell('name', 'Назва');
    const amount = cell('value', 'Кількість');
    function setKind(kind) {
      if (!model.updateEntry(entry.id, { kind })) return;
      row.dataset.pgEntryKind = kind;
      row.toggleAttribute('data-pg-table-separator', kind === 'separator');
      name.setKind(kind);
      amount.setKind(kind);
      updateAvailability();
    }
    const actions = row.insertCell();
    actions.className = 'pg-collection-view__actions-cell';
    actions.dataset.pgActionsCount = '2';
    const menu = createMenu({
      label: 'Дії рядка', align: 'end',
      items: [
        { label: 'Заголовок', value: 'header', type: 'radio', checked: entry.kind === 'header' },
        { label: 'Підзаголовок', value: 'subheader', type: 'radio', checked: entry.kind === 'subheader' },
        { label: 'Звичайний', value: 'data', type: 'radio', checked: entry.kind === 'data' },
        { label: 'Порожній', value: 'separator', type: 'radio', checked: entry.kind === 'separator' },
      ],
      onSelect: setKind,
    });
    menu.trigger.replaceChildren(createIcon('ellipsis'));
    menu.trigger.classList.add('pg-mini-button');
    menu.trigger.setAttribute('aria-label', 'Дії рядка');
    menu.element.classList.add('pg-collection-view__row-menu');
    const remove = createIconButton({
      label: 'Видалити рядок', icon: 'x', variant: 'mini', tone: 'danger', appearance: 'ghost',
      action: 'delete-row', tooltip: true, onClick: () => removeRow(entry.id),
    });
    remove.dataset.pgToneIdle = 'neutral';
    const rowControls = document.createElement('div');
    rowControls.className = 'pg-collection-view__row-controls';
    rowControls.append(menu.element, remove);
    actions.append(rowControls);
    rows.set(entry.id, { row, menu, remove, controller: rowController });
    updateAvailability();
    return entry.kind === 'separator' ? handle : name.content;
  }
  const controls = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pg-button pg-button--list-item';
  add.dataset.pgAlign = 'start';
  add.append(createIcon('plus'), document.createTextNode('Новий рядок'));
  add.addEventListener('click', () => appendEntry(model.addEntry()).focus(), { signal });
  const separator = document.createElement('button');
  separator.type = 'button';
  separator.className = 'pg-button pg-button--list-item';
  separator.dataset.pgAlign = 'start';
  separator.append(createIcon('minus'), document.createTextNode('Розділювач'));
  separator.addEventListener('click', () => {
    const entry = model.addEntry({ kind: 'separator' });
    if (entry) appendEntry(entry).focus();
  }, { signal });
  controls.append(add, separator);
  for (const entry of model.getSnapshot().entries) appendEntry(entry);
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
      reorder.destroy();
      resize.disconnect();
      controller.abort();
      for (const { menu, controller: rowController } of rows.values()) {
        rowController.abort();
        menu.destroy();
      }
      rows.clear();
      element.remove();
      controls.remove();
    },
  });
}
