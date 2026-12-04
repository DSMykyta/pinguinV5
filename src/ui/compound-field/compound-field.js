/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOUND FIELD                                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиції двомовного поля й split-введення.                                              ║
 * ║ ЗАЛЕЖНОСТІ: Input, Select, Field, Button, LanguageCharm.                                                     ║
 * ║ ПУБЛІЧНИЙ API: createBilingualField(), createSplitInput().                                             ║
 * ║ ПРИНЦИП: Без власних popup, field skin або сервісу перекладу.                                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput } from '../input/input.js';
import { createSelect } from '../select/select.js';
import { createIconButton } from '../button/button.js';
import { createLanguageCharm } from './language-charm.js';

/** Keep a Workspace form section readable without narrowing its dialog. */
export function createFieldStack(...fields) {
  const element = document.createElement('div');
  element.className = 'pg-compound-field-stack';
  element.append(...fields);
  return element;
}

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
  label, value = {}, name, translate, onChange, disabled = false, english = false, labels = {}, required = false, sectionHeading = false, markers = {}, translationControls = true, fieldLanguage, readOnly = false, leadingAction,
} = {}) {
  if (translate != null && typeof translate !== 'function') throw new TypeError('Invalid translate callback');
  if (leadingAction != null && (typeof leadingAction.icon !== 'string' || typeof leadingAction.label !== 'function' || typeof leadingAction.onClick !== 'function')) {
    throw new TypeError('Invalid bilingual leading action');
  }
  const { element, controls } = group(label, 'bilingual');
  if (sectionHeading) {
    element.firstElementChild.remove();
    element.removeAttribute('aria-labelledby');
    element.setAttribute('aria-label',label);
  }
  const languages = english ? ['uk','ru','en'] : ['uk','ru'];
  const fields = {};
  const buttons = {};
  const controller = new AbortController();
  const status = document.createElement('p');
  status.className = 'pg-field-support pg-compound-field__status';
  status.setAttribute('role', 'status');
  let busy = false;
  const getValue = () => Object.fromEntries(languages.map(lang=>[lang,fields[lang].getValue()]));
  const emit = () => onChange?.(getValue());
  const names = { uk: 'укр', ru: 'рус', en: 'англ' };

  function sync() {
    for (const to of languages) {
      const from = to === 'uk' ? 'ru' : 'uk';
      if (buttons[to]) buttons[to].disabled = leadingAction
        ? disabled || !fields[to].getValue()
        : disabled || readOnly || busy || !translate || !fields[from].getValue().trim();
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
  for (const to of languages) {
    const from = to === 'uk' ? 'ru' : 'uk';
    const button = leadingAction ? createIconButton({
      label: leadingAction.label(to),
      icon: leadingAction.icon, variant: 'mini', tooltip: true,
      onClick: () => leadingAction.onClick({ language: to, value: fields[to].getValue() }),
    }) : translationControls ? createIconButton({
      label: 'Перекласти ' + names[from] + ' → ' + names[to],
      icon: 'translate', variant: 'mini', tooltip: true,
      onClick: () => void run(to),
    }) : null;
    buttons[to] = button;
    const charm = createLanguageCharm({ language: fieldLanguage ?? to, marker: markers[to] });
    const input = createInput({
      label: labels[to] ?? label + ' (' + names[to] + ')', required, labelPresentation: 'sr-only',
      name: name ? name + '-' + to : undefined, value: value[to] ?? '', disabled, readOnly,
      leading: button, trailing: charm.element, errorPresentation: 'sr-only', inlineStatus: true,
      onInput() { sync(); emit(); },
    });
    fields[to] = charm.mount(input);
    controls.append(input.element);
  }
  element.append(status);
  sync();
  return Object.freeze({
    element, fields, getValue,
    setValue(next) { for(const lang of languages)fields[lang].setValue(next?.[lang] ?? ''); sync(); },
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
