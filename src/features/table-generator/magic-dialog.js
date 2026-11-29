/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE MAGIC DIALOG                                    ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Вставка джерела, перегляд і підтвердження імпорту.       ║
 * ║ ЗАЛЕЖНОСТІ: Dialog, Textarea, Badge і парсер генератора.             ║
 * ║ ПУБЛІЧНИЙ API: showMagicDialog().                                    ║
 * ║ ПРИНЦИП: Запис у документ виконує переданий callback.                ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

import { showDialog } from '../../ui/dialog/dialog.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createBadge } from '../../ui/badge/badge.js';
import { readMagicClipboard } from './magic-clipboard.js';
import { parseMagicSource } from './magic-parser.js';

const MAX_SOURCE = 100_000;
const MAX_ROWS = 500;

function renderRows(body, rows) {
  const fragment = document.createDocumentFragment();
  for (const { fields, review, hints } of rows) {
    const row = document.createElement('tr');
    row.dataset.pgEntryKind = fields.kind ?? 'data';
    row.toggleAttribute('data-pg-table-separator', fields.kind === 'separator');
    const name = document.createElement(fields.kind === 'header' || fields.kind === 'subheader' ? 'th' : 'td');
    name.textContent = fields.name ?? '';
    name.style.overflowWrap = 'anywhere';
    if (name.tagName === 'TH') name.scope = 'row';
    const notes = [...hints, ...(review ? ['Перевірити'] : [])];
    for (const hint of notes) {
      name.append(' ', createBadge({ variant: 'text', value: hint,
        tone: hint === 'Перевірити' ? 'warning' : 'info' }).element);
    }
    row.append(name);
    if (fields.layout === 'single' || fields.layout === 'merged' || fields.kind === 'separator') {
      name.colSpan = 2;
    } else {
      const value = row.insertCell();
      value.textContent = fields.value ?? '';
      value.style.overflowWrap = 'anywhere';
    }
    fragment.append(row);
  }
  body.replaceChildren(fragment);
}

export async function showMagicDialog({ language, onImport }) {
  const controller = new AbortController();
  const content = document.createElement('div');
  const summary = document.createElement('p');
  summary.setAttribute('role', 'status');
  const table = document.createElement('table');
  table.className = 'pg-table';
  table.setAttribute('aria-label', 'Попередній перегляд імпорту');
  const columns = table.createTHead().insertRow();
  for (const label of ['Назва', 'Кількість']) {
    const cell = document.createElement('th');
    cell.textContent = label;
    cell.scope = 'col';
    columns.append(cell);
  }
  const body = table.createTBody();
  let state;
  let timer;

  function update() {
    const source = field.getValue();
    state = source.length > MAX_SOURCE ? null : parseMagicSource(source, language);
    const tooLarge = !state || state.rows.length > MAX_ROWS;
    field.setError(tooLarge ? 'Вставте етикетку частинами. Один імпорт підтримує до 100 000 символів і 500 рядків.' : '');
    if (tooLarge) state = null;
    const rows = state?.rows ?? [];
    const count = rows.filter(({ fields }) => fields.kind !== 'separator').length;
    const reviewCount = rows.filter(row => row.review).length;
    const notes = [
      count ? 'Рядків до імпорту: ' + count + '.' : '',
      reviewCount ? 'Потребують перевірки: ' + reviewCount + '.' : '',
      state?.choseServing ? 'Для таблиці з кількома базами взято колонку на порцію.' : '',
      state?.notices ? 'Службові дані етикетки залишилися в полі вставки.' : '',
    ];
    summary.textContent = notes.filter(Boolean).join(' ');
    table.hidden = !count;
    renderRows(body, rows);
  }

  const field = createTextarea({
    label: 'Текст етикетки', rows: 4, maxRows: 8,
    description: 'Вставте склад із сайту або таблиці. Виправте сумнівні рядки перед імпортом.',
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
  content.append(field.element, summary, table);
  update();

  try {
    return await showDialog({
      title: 'Магія', size: 'editor', content, confirmText: 'Додати до таблиці', cancelText: 'Скасувати',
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
