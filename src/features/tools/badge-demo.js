/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BADGE DEMO                                                                              ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Демонструє Dot, Numeric, Text, Split та зміну кількості.                                         ║
 * ║ ЗАЛЕЖНОСТІ: Shared Badge, Button, Icon.                                                                ║
 * ║ ПУБЛІЧНИЙ API: createBadgeDemo().                                                                      ║
 * ║ ПРИНЦИП: Тестові дії лише у робочій області.                                                           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createBadge, createSplitBadge, createBadgeSummary } from '../../ui/badge/badge.js';
import { createIcon } from '../../ui/icon/icon.js';
import { createIconButton } from '../../ui/button/button.js';

export function createBadgeDemo() {
  const element = document.createElement('section');
  element.className = 'pg-tools-badge-demo';
  const title = document.createElement('h3');
  title.textContent = 'Badge — createBadge()';
  const hint = document.createElement('p');
  hint.textContent = 'Натисніть на плюс, мінус або 100, щоб змінити лічильник.';
  const row = document.createElement('div');
  row.className = 'pg-tools-badge-demo__row';
  const dot = createBadge({ variant: 'dot', anchor: createIcon('file-text'), label: 'Новий документ' });
  const counter = createBadge({ value: 3, tone: 'secondary', anchor: createIcon('layers'), label: 'Вибрані записи' });
  const status = createBadge({ variant: 'text', value: 'Активний', tone: 'success' });
  const neutral = createBadge({ variant: 'text', value: 'Чернетка' });
  const add = createIconButton({ label: 'Додати один', icon: 'plus', onClick: () => counter.setValue(counter.getValue() + 1) });
  const subtract = createIconButton({ label: 'Відняти один', icon: 'minus', onClick: () => counter.setValue(Math.max(0, counter.getValue() - 1)) });
  const overflow = document.createElement('button');
  overflow.type = 'button';
  overflow.className = 'pg-button pg-button--secondary';
  overflow.textContent = '100';
  overflow.addEventListener('click', () => counter.setValue(100));
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'pg-button pg-button--secondary';
  reset.textContent = 'Скинути';
  reset.addEventListener('click', () => counter.setValue(0));
  row.append(dot.element, counter.element, status.element, neutral.element, add, subtract, overflow, reset);
  const splitTitle = document.createElement('p');
  splitTitle.textContent = 'Split Badge — createSplitBadge()';
  const splitRow = document.createElement('div');
  splitRow.className = 'pg-tools-badge-demo__row';
  const id = createSplitBadge({ start: { value: 'ID' }, end: { value: 20954 } });
  const language = createSplitBadge({
    start: { value: 'UA', tone: 'main' },
    end: { value: 'RU', tone: 'main', appearance: 'soft' },
  });
  const stock = createSplitBadge({
    start: { value: 'Залишок' },
    end: { value: 24, tone: 'success' },
  });
  splitRow.append(id.element, language.element, stock.element);
  const summaryTitle = document.createElement('p');
  summaryTitle.textContent = 'Badge Summary — createBadgeSummary()';
  const summaryRow = document.createElement('div');
  summaryRow.className = 'pg-tools-badge-demo__row';
  summaryRow.dataset.pgDemo = 'badge-summary';
  summaryRow.append(...createBadgeSummary({ values: ['Вологоутримувач', 'Стабілізатор', 'Емульгатор', 'Загусник'], label: 'Типи' }));
  element.append(title, hint, row, splitTitle, splitRow, summaryTitle, summaryRow);
  return element;
}
