/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LANGUAGE CHARM                                                                      ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка алфавіту і термінів для мовного поля.                                       ║
 * ║ ЗАЛЕЖНОСТІ: Badge, native Input, Glossary.                                                         ║
 * ║ ПУБЛІЧНИЙ API: createLanguageCharm(), countForeignLetters().                                       ║
 * ║ ПРИНЦИП: Один Badge; латиниця та нейтральні символи дозволені.                                     ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createBadge } from '../badge/badge.js';
import { getGlossary, subscribeGlossaryStatus } from '../../core/glossary.js';

const alphabets = {
  uk: 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя',
  ru: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
  en: '',
};
const names = { uk: 'UA', ru: 'RU', en: 'EN' };

function normalizeLanguage(language) {
  const key = language === 'ua' ? 'uk' : language;
  if (!Object.hasOwn(alphabets, key)) throw new TypeError('Unknown field language');
  return key;
}

export function countForeignLetters(value, language) {
  const alphabet = alphabets[normalizeLanguage(language)];
  return [...String(value ?? '').normalize('NFC').toLowerCase()].filter(
    char => /\p{Script=Cyrillic}/u.test(char) && !alphabet.includes(char),
  ).length;
}

export function createLanguageCharm({ language, marker } = {}) {
  const lang = normalizeLanguage(language);
  const { element } = createBadge({ variant: 'text', value: marker ?? names[lang], decorative: true });
  const message = 'Недопустимі кириличні літери для поля ' + names[lang] + '.';
  const termMessage = 'Глосарій відносить цей термін до іншої мови, ніж ' + names[lang] + '.';
  function mount(field) {
    const input = field.input;
    const controller = new AbortController();
    const capture = { capture: true, signal: controller.signal };
    const live = document.createElement('span');
    live.className = 'pg-input__support--sr-only';
    live.setAttribute('role', 'status');
    field.element.append(live);
    input.lang = lang;
    let previous = input.value;
    let selection = [input.selectionStart, input.selectionEnd];
    let composing = false;
    const count = value => countForeignLetters(value, lang);
    const languageError = () => count(input.value) ? message :
      getGlossary()?.hasForeignTerm(input.value, lang === 'uk' ? 'ua' : lang) ? termMessage : '';
    function remember() {
      previous = input.value;
      selection = [input.selectionStart, input.selectionEnd];
    }
    function sync(rejected = false) {
      const error = languageError();
      input.setCustomValidity(error);
      const warning = rejected ? message : error;
      element.dataset.pgTone = warning ? 'danger' : 'neutral';
      element.title = warning;
      live.textContent = warning;
    }
    function reject(event) {
      event.preventDefault();
      sync(true);
    }
    function reconcile() {
      if (count(input.value) > count(previous)) {
        field.setValue(previous);
        if (selection[0] !== null && selection[1] !== null) {
          input.setSelectionRange(selection[0], selection[1]);
        }
        sync(true);
        return false;
      }
      remember();
      sync();
      return true;
    }
    input.addEventListener('focus', remember, capture);
    input.addEventListener('beforeinput', event => {
      if (composing || event.isComposing) return;
      remember();
      if (event.cancelable && event.inputType?.startsWith('insert') && count(event.data ?? '')) {
        reject(event);
      }
    }, capture);
    input.addEventListener('paste', event => {
      if (composing) return;
      remember();
      const text = event.clipboardData?.getData('text/plain');
      if (text && count(text)) {
        reject(event);
        event.stopImmediatePropagation();
      }
    }, capture);
    input.addEventListener('compositionstart', () => { remember(); composing = true; }, capture);
    input.addEventListener('compositionend', () => {
      composing = false;
      if (reconcile()) input.dispatchEvent(new Event('input', { bubbles: true }));
    }, capture);
    input.addEventListener('input', event => {
      if (composing || event.isComposing || !reconcile()) event.stopImmediatePropagation();
    }, capture);
    input.addEventListener('blur', () => { if (!composing) sync(); }, capture);
    const unsubscribe = subscribeGlossaryStatus(() => { if (!composing) sync(); });
    sync();
    return Object.freeze({
      ...field,
      languageError,
      setValue(value) { field.setValue(value); remember(); sync(); },
      destroy() { controller.abort(); unsubscribe(); field.destroy(); },
    });
  }
  return Object.freeze({ element, mount });
}
