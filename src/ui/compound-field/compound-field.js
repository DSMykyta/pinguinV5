/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOUND FIELD                                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиції двомовного поля й split-введення.                                              ║
 * ║ ЗАЛЕЖНОСТІ: Input, Select, Field, Button, Badge.                                                     ║
 * ║ ПУБЛІЧНИЙ API: createBilingualField(), createSplitInput().                                             ║
 * ║ ПРИНЦИП: Без власних popup, field skin або сервісу перекладу.                                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput } from '../input/input.js';
import { createSelect } from '../select/select.js';
import { createIconButton } from '../button/button.js';
import { createBadge } from '../badge/badge.js';

let sequence = 0;
function group(label, variant) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Compound field needs a label');
  const element = document.createElement('div');
  element.className = 'pg-compound-field pg-compound-field--' + variant;
  element.setAttribute('role', 'group');
  const heading = document.createElement('span');
  heading.className = 'pg-field__label';
  heading.id = 'pg-compound-field-' + (++sequence) + '-label';
  heading.textContent = label;
  element.setAttribute('aria-labelledby', heading.id);
  const controls = document.createElement('div');
  controls.className = 'pg-compound-field__controls';
  element.append(heading, controls);
  return { element, controls };
}

export function createBilingualField({
  label, value = {}, name, translate, onChange, disabled = false,
} = {}) {
  if (translate != null && typeof translate !== 'function') throw new TypeError('Invalid translate callback');
  const { element, controls } = group(label, 'bilingual');
  const fields = {};
  const buttons = {};
  const controller = new AbortController();
  const status = document.createElement('p');
  status.className = 'pg-field-support pg-compound-field__status';
  status.setAttribute('role', 'status');
  let busy = false;
  const getValue = () => ({ uk: fields.uk.getValue(), ru: fields.ru.getValue() });
  const emit = () => onChange?.(getValue());
  const names = { uk: 'укр', ru: 'рус' };

  function sync() {
    for (const to of ['uk', 'ru']) {
      const from = to === 'uk' ? 'ru' : 'uk';
      buttons[to].disabled = disabled || busy || !translate || !fields[from].getValue().trim();
    }
  }
  async function run(to) {
    const from = to === 'uk' ? 'ru' : 'uk';
    if (buttons[to].disabled) return;
    const source = fields[from].getValue();
    const previous = fields[to].getValue();
    busy = true;
    sync();
    status.textContent = '';
    fields[to].setStatus('Переклад…');
    try {
      const result = await translate({ from, to, text: source, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (typeof result !== 'string' || !result.trim()) throw new Error('Порожній переклад');
      if (source !== fields[from].getValue() || previous !== fields[to].getValue()) {
        status.textContent = 'Текст змінився. Повторіть переклад.';
        return;
      }
      fields[to].setValue(result);
      emit();
      status.textContent = '';
    } catch (error) {
      if (!controller.signal.aborted) status.textContent = error instanceof Error ? error.message : 'Переклад недоступний.';
    } finally {
      busy = false;
      if (!controller.signal.aborted) {
        fields[to].setStatus('');
        sync();
      }
    }
  }
  for (const to of ['uk', 'ru']) {
    const from = to === 'uk' ? 'ru' : 'uk';
    const button = createIconButton({
      label: 'Перекласти ' + names[from] + ' → ' + names[to],
      icon: 'translate', variant: 'mini', tooltip: true,
      onClick: () => void run(to),
    });
    buttons[to] = button;
    const { element: language } = createBadge({
      variant: 'text', value: to === 'uk' ? 'UA' : 'RU', decorative: true,
    });
    const input = createInput({
      label: label + ' (' + names[to] + ')', labelPresentation: 'sr-only',
      name: name ? name + '-' + to : undefined, value: value[to] ?? '', disabled,
      leading: button, trailing: language, errorPresentation: 'sr-only', inlineStatus: true,
      onInput() { sync(); emit(); },
    });
    input.input.lang = to;
    fields[to] = input;
    controls.append(input.element);
  }
  element.append(status);
  sync();
  return Object.freeze({
    element, getValue,
    setValue(next) { fields.uk.setValue(next?.uk ?? ''); fields.ru.setValue(next?.ru ?? ''); sync(); },
    destroy() { controller.abort(); Object.values(fields).forEach(field => field.destroy()); element.remove(); },
  });
}

export function createSplitInput({
  label, inputLabel = label, selectLabel, options, selection, value = '', placeholder = '',
  name, selectName, disabled = false, onChange,
} = {}) {
  const { element, controls } = group(label, 'split');
  const notify = () => onChange?.(getValue());
  const select = createSelect({
    label: selectLabel, labelPresentation: 'sr-only', name: selectName,
    options, value: selection, placeholder: null, disabled, embedded: true, onChange: notify,
  });
  const input = createInput({
    label: inputLabel, labelPresentation: 'sr-only', name, value, placeholder, disabled,
    leading: select.element, errorPresentation: 'sr-only', onInput: notify,
  });
  const getValue = () => ({ selection: select.getValue(), value: input.getValue() });
  controls.append(input.element);
  return Object.freeze({
    element, getValue,
    setValue(next) { select.setValue(next.selection); input.setValue(next.value); },
    destroy() { select.destroy(); input.destroy(); element.remove(); },
  });
}

// Compose existing Inputs so callers retain validation, focus and lifecycle.
export function createLanguageField(label, fields, { sectionHeading = false } = {}) {
  const { element, controls } = group(label, 'languages');
  if (sectionHeading) {
    element.firstElementChild.remove();
    element.removeAttribute('aria-labelledby');
    element.setAttribute('aria-label', label);
  }
  fields.forEach((field, index) => {
    const code = ['UA', 'RU', 'EN'][index];
    field.input.lang = ['uk','ru','en'][index];
    field.element.querySelector('label')?.classList.add('pg-field__label--sr-only');
    field.trailingSlot.append(createBadge({variant:'text', value:code, decorative:true}).element);
    field.trailingSlot.hidden=false;
    controls.append(field.element);
  });
  return element;
}

export function normalizeListSeparators(value) {
  return value.split(/\s*(?:[;；,，|｜•●·،]|\r?\n|\t)\s*/u)
    .map(item => item.trim()).filter(Boolean).join('; ');
}

export function mountListSeparators(field) {
  field.input.addEventListener('blur', () => field.setValue(normalizeListSeparators(field.getValue())));
  field.input.addEventListener('paste', event => {
    const text = event.clipboardData?.getData('text/plain');
    if (!text || !/[\r\n\t]/.test(text)) return;
    event.preventDefault();
    field.input.setRangeText(normalizeListSeparators(text), field.input.selectionStart, field.input.selectionEnd, 'end');
    field.input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
