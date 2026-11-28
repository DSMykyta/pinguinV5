/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR ASIDE                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Контекстні дії таблиць у наявному Shell.                                              ║
 * ║ ЗАЛЕЖНОСТІ: Спільна кнопка, іконки; callbacks від композиції.                                      ║
 * ║ ПУБЛІЧНИЙ API: createTableAside({onAddRow}).                                                       ║
 * ║ ПРИНЦИП: Неготові дії disabled; жодного нового aside/FAB.                                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../../ui/icon/icon.js';

export function createTableAside({ onAddRow }) {
  const controls = document.createElement('div');
  controls.className = 'pg-table-generator__aside';
  const controller = new AbortController();

  function action(label, icon, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pg-button pg-button--list-item';
    if (icon) button.append(createIcon(icon));
    const text = document.createElement('span');
    text.textContent = label;
    button.append(text);
    button.disabled = typeof onClick !== 'function';
    if (onClick) button.addEventListener('click', onClick, { signal: controller.signal });
    return button;
  }
  function group(label, children) {
    const details = document.createElement('details');
    details.open = true;
    const summary = document.createElement('summary');
    summary.textContent = label;
    const body = document.createElement('div');
    body.className = 'pg-table-generator__aside-group';
    body.append(...children);
    details.append(summary, body);
    return details;
  }
  const results = document.createElement('div');
  results.className = 'pg-table-generator__aside-group';
  results.append(action('Склад', 'code'), action('1 порція', 'file-text'));
  controls.append(
    results,
    group('Рядки', [
      action('Новий рядок', 'plus', onAddRow),
      action('Розділювач', null),
      action('Інгредієнти', null),
    ]),
    group('Заповнення', [
      action('Попередження', 'triangle-alert'),
      action('Різний склад', null),
      action('Харчова цінність', null),
      action('Вітаміни', null),
      action('Амінокислоти', null),
    ]),
  );
  return Object.freeze({
    element: controls,
    destroy() { controller.abort(); controls.remove(); },
  });
}
