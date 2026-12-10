/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPLEX STRUCTURES DEMO                                                                 ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Три робочі композиції полів з референсів.                                                 ║
 * ║ ЗАЛЕЖНОСТІ: CompoundField, Input, Select, Button, Dialog, Glossary.                                    ║
 * ║ ПУБЛІЧНИЙ API: createComplexStructuresDemo().                                                          ║
 * ║ ПРИНЦИП: Демо перекладу автономне. Перевірка термінів використовує спільний глосарій.                  ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createBilingualField, createSplitInput } from '../../ui/compound-field/compound-field.js';
import { createInput } from '../../ui/input/input.js';
import { createSelect } from '../../ui/select/select.js';
import { createIconButton } from '../../ui/button/button.js';
import { showDialog } from '../../ui/dialog/dialog.js';
import { loadGlossary } from '../../core/glossary.js';
import { createPagination } from '../../ui/pagination/pagination.js';

const phrases = [
  { uk: 'Текст перед назвою', ru: 'Текст перед названием' },
  { uk: 'Вміст порції', ru: 'Содержание порции' },
  { uk: 'Розмір порції', ru: 'Размер порции' },
];

export function createComplexStructuresDemo() {
  const element = document.createElement('section');
  element.className = 'pg-tools-complex-structures-demo';
  const bilingual = createBilingualField({
    label: 'Текст перед назвою', name: 'demo-prefix',
    value: { uk: phrases[0].uk, ru: '' },
    async translate({ from, to, text }) {
      // Simulate network latency only in the demo so the inline state is observable.
      await new Promise(resolve => setTimeout(resolve, 650));
      const match = phrases.find(item => item[from].toLocaleLowerCase() === text.trim().toLocaleLowerCase());
      if (!match) throw new Error('Демо: доступні три фрази — Текст перед назвою, Вміст порції, Розмір порції.');
      return match[to];
    },
  });
  let disposed = false;
  let adding = false;
  let options = [{ label: '1 шт', value: '1 шт' }, { label: '2 шт', value: '2 шт' }];
  const add = createIconButton({
    label: 'Додати варіант вмісту порції', icon: 'plus', variant: 'micro', tooltip: true,
    onClick: () => void addOption(),
  });
  const portion = createSelect({
    label: 'Вміст порції', labelAction: add, options, value: '2 шт', description: 'Содержание порции',
  });
  async function addOption() {
    if (adding || disposed) return;
    adding = true;
    const field = createInput({ label: 'Новий варіант', required: true, placeholder: 'Наприклад, 3 шт' });
    try {
      await showDialog({
        title: 'Додати варіант', content: field.element, confirmText: 'Додати', cancelText: 'Скасувати',
        validate() {
          const next = field.getValue().trim();
          const error = !next ? 'Введіть значення.' : options.some(item => item.value === next) ? 'Такий варіант уже є.' : '';
          field.setError(error);
          return !error;
        },
        onConfirm() {
          if (disposed) return true;
          const next = field.getValue().trim();
          options = [...options, { label: next, value: next }];
          portion.setOptions(options, next);
          return true;
        },
      });
    } finally { field.destroy(); adding = false; }
  }
  const split = createSplitInput({
    label: 'Пошук по артикулу', selectLabel: 'Режим пошуку',
    inputLabel: 'Артикул', placeholder: 'Пошук по артикулу',
    options: [{ label: '*–*', value: 'contains' }, { label: '=', value: 'exact' }, { label: '≠', value: 'not-equal' }],
    selection: 'contains',
  });
  const hint = document.createElement('p');
  hint.textContent = 'Демо перекладу: три фіксовані фрази, з імітацією затримки запиту, без зовнішнього сервісу.';
  const paginationTitle = document.createElement('p');
  paginationTitle.textContent = 'Демо пагінації: 1249 сторінок — createPagination()';
  const pagination = createPagination({ total: 31225, additionalTotal: 46500, page: 3, pageSize: 25, label: 'Демо пагінації' });
  void loadGlossary();
  const triple=createBilingualField({label:'Тримовне поле',english:true});
  // Keep the original accessible field names; annotate only the demo headings.
  for (const [control, name] of [[bilingual, 'createBilingualField()'], [triple, 'createBilingualField({ english: true })'], [portion, 'createSelect() + showDialog()'], [split, 'createSplitInput()']]) {
    const heading = control.element.querySelector('.pg-field__label');
    if (heading) {
      const code = document.createElement('span');
      code.setAttribute('aria-hidden', 'true');
      code.textContent = ' — ' + name;
      heading.append(code);
    }
  }
  element.append(bilingual.element, triple.element, hint, portion.element, split.element, paginationTitle, pagination.element);
  return Object.freeze({
    element,
    destroy() { disposed = true; bilingual.destroy();
      triple.destroy(); portion.destroy(); split.destroy(); pagination.destroy(); element.remove(); },
  });
}
