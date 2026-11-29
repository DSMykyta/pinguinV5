/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE MAGIC DIALOG                                    ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Вставка джерела, перегляд і підтвердження імпорту.       ║
 * ║ ЗАЛЕЖНОСТІ: Dialog, Textarea, Badge, Table і парсер генератора.             ║
 * ║ ПУБЛІЧНИЙ API: showMagicDialog().                                    ║
 * ║ ПРИНЦИП: Запис у документ виконує переданий callback.                ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

import { showDialog } from '../../ui/dialog/dialog.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createBadge } from '../../ui/badge/badge.js';
import { syncTableGroupEdges } from '../../ui/collection-view/table-group-layout.js';
import './magic-dialog.css';
import { readMagicClipboard } from './magic-clipboard.js';
import { parseMagicSource } from './magic-parser.js';

const MAX_SOURCE = 100_000;
const MAX_ROWS = 500;
const ROW_PLURAL = new Intl.PluralRules('uk');
const ROW_LABELS = { one: 'рядок', few: 'рядки', many: 'рядків', other: 'рядків' };

function renderRows(body, rows) {
  const fragment = document.createDocumentFragment();
  for (const { fields, review, hints } of rows) {
    const row = document.createElement('tr');
    row.dataset.pgEntryKind = fields.kind ?? 'data';
    row.toggleAttribute('data-pg-table-separator', fields.kind === 'separator');
    const name = document.createElement(fields.kind === 'header' || fields.kind === 'subheader' ? 'th' : 'td');
    name.textContent = fields.name ?? '';
    if (name.tagName === 'TH') name.scope = 'row';
    if (hints.length || review) {
      const badges = document.createElement('div');
      badges.className = 'pg-table-magic__row-hints';
      for (const hint of hints) {
        badges.append(createBadge({ variant: 'text', value: hint, tone: 'info' }).element);
      }
      if (review) badges.append(createBadge({ variant: 'text', value: 'Перевірити', tone: 'warning' }).element);
      name.append(badges);
    }
    row.append(name);
    if (fields.layout === 'single' || fields.layout === 'merged' || fields.kind === 'separator') {
      name.colSpan = 2;
    } else {
      const value = row.insertCell();
      value.textContent = fields.value ?? '';
      value.dataset.pgAlign = 'end';
    }
    fragment.append(row);
  }
  syncTableGroupEdges(fragment.children);
  body.replaceChildren(fragment);
}

export async function showMagicDialog({ language, capabilities, onImport }) {
  const controller = new AbortController();
  const content = document.createElement('div');
  content.className = 'pg-table-magic';

  const preview = document.createElement('section');
  preview.className = 'pg-table-magic__preview pg-table-surface';
  const bar = document.createElement('header');
  bar.className = 'pg-table-magic__preview-bar';
  const title = document.createElement('h3');
  title.className = 'pg-table-magic__preview-title';
  title.textContent = 'Попередній перегляд';
  const summary = document.createElement('p');
  summary.className = 'pg-table-magic__status';
  summary.setAttribute('role', 'status');
  const countLabel = document.createElement('span');
  const servingBadge = createBadge({ variant: 'text' });
  const reviewBadge = createBadge({ variant: 'text', tone: 'warning' });
  summary.append(servingBadge.element, reviewBadge.element, countLabel);
  bar.append(title, summary);

  const table = document.createElement('table');
  table.className = 'pg-table';
  table.dataset.pgTableWrap = '';
  table.setAttribute('aria-label', 'Попередній перегляд імпорту');
  const colgroup = document.createElement('colgroup');
  const amount = document.createElement('col');
  amount.className = 'pg-table-magic__amount';
  colgroup.append(document.createElement('col'), amount);
  table.append(colgroup);
  const labels = table.createTHead();
  labels.className = 'pg-table__column-labels--sr-only';
  const columns = labels.insertRow();
  for (const label of ['Назва', 'Кількість']) {
    const cell = document.createElement('th');
    cell.textContent = label;
    cell.scope = 'col';
    columns.append(cell);
  }
  const body = table.createTBody();
  body.dataset.pgGrouped = '';
  preview.append(bar, table);
  let state;
  let timer;

  function update() {
    const source = field.getValue();
    state = source.length > MAX_SOURCE ? null : parseMagicSource(source, language, capabilities);
    const tooLarge = !state || state.rows.length > MAX_ROWS;
    field.setError(tooLarge ? 'Вставте етикетку частинами. Один імпорт підтримує до 100 000 символів і 500 рядків.' : '');
    if (tooLarge) state = null;
    const rows = state?.rows ?? [];
    const count = rows.filter(({ fields }) => fields.kind !== 'separator').length;
    const reviewCount = rows.filter(row => row.review).length;
    countLabel.textContent = count + ' ' + ROW_LABELS[ROW_PLURAL.select(count)];
    servingBadge.setValue(state?.choseServing ? 'На порцію' : '');
    reviewBadge.setValue(reviewCount ? 'Перевірити ' + reviewCount : '');
    preview.hidden = !count;
    renderRows(body, rows);
  }

  const field = createTextarea({
    label: 'Текст етикетки', rows: 3, maxRows: 6,
    placeholder: 'Вставте склад із сайту або таблиці',
    onInput() {
      clearTimeout(timer);
      timer = setTimeout(update, 125);
    },
  });
  field.textarea.setAttribute('autofocus', '');
  field.textarea.addEventListener('paste', event => {
    const data = event.clipboardData;
    if (!data) return;
    const text = data.getData('text/plain');
    const clipboard = readMagicClipboard({ text, html: data.getData('text/html'), document });
    if (clipboard === text) return;
    event.preventDefault();
    field.textarea.setRangeText(clipboard, field.textarea.selectionStart, field.textarea.selectionEnd, 'end');
    field.textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }, { signal: controller.signal });
  content.append(field.element, preview);
  update();

  try {
    return await showDialog({
      title: 'Магія', size: 'wide', content, confirmText: 'Додати до таблиці', cancelText: 'Скасувати',
      validate() {
        clearTimeout(timer);
        update();
        if (!state) return false;
        if (state.rows.length) return true;
        field.setError('Вставте рядки складу для імпорту.');
        return false;
      },
      onConfirm() {
        return onImport(state.rows.map(row => row.fields));
      },
    });
  } finally {
    clearTimeout(timer);
    controller.abort();
    field.destroy();
  }
}
