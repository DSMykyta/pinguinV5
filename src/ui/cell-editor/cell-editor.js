/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CELL EDITOR                                                                             ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Редагування значення поверх нерухомої клітинки.                                           ║
 * ║ ЗАЛЕЖНОСТІ: Input, NumberField, IconButton, RevealPanel, positionPopup.                                ║
 * ║ ПУБЛІЧНИЙ API: createCellEditor(), createInlineCellInput().                                    ║
 * ║ ПРИНЦИП: Дані належать викликачу, жодних змін геометрії таблиці.                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput } from '../input/input.js';
import { createNumberField } from '../number-field/number-field.js';
import { createIconButton } from '../button/button.js';
import { createRevealPanel } from '../reveal-panel/reveal-panel.js';
import { positionPopup } from '../position/position-popup.js';
import { dismissOnOutsideScroll } from '../position/dismiss-on-scroll.js';

export function createCellEditor({ host } = {}) {
  if (!(host instanceof HTMLElement)) throw new TypeError('Cell editor requires a host');
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const panel = doc.createElement('div');
  panel.className = 'pg-cell-editor';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  const popover = typeof panel.showPopover === 'function';
  if (popover) panel.setAttribute('popover', 'manual');
  host.append(panel);
  const controller = new AbortController();
  let session = null;
  const scroll = dismissOnOutsideScroll({
    popup: panel, isOpen: () => Boolean(session && !session.closing),
    dismiss: () => close({ immediate: true, restore: false }),
    signal: controller.signal,
  });

  function finish(active, { restore = true, notify = true } = {}) {
    if (session !== active) return;
    session = null;
    scroll.disarm();
    active.reveal.destroy();
    if (popover && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true;
    panel.inert = false;
    active.field.destroy();
    panel.replaceChildren();
    active.anchor.removeAttribute('data-pg-editing');
    if (restore && active.focusTarget.isConnected) active.focusTarget.focus({ preventScroll: true });
    if (notify && active.saved) active.onClosed?.();
  }
  function close({ immediate = false, restore = true, notify = true } = {}) {
    const active = session;
    if (!active) return;
    if (immediate) { finish(active, { restore, notify }); return; }
    if (active.closing) return;
    active.closing = true;
    scroll.disarm();
    panel.inert = true;
    if (restore && active.focusTarget.isConnected) active.focusTarget.focus({ preventScroll: true });
    active.reveal.setVisible(false, { onHidden: () => finish(active, { restore, notify }) });
  }
  function position() {
    if (!session || session.closing) return;
    const { anchor, rail, field } = session;
    if (!anchor.isConnected || !anchor.getClientRects().length) {
      close({ immediate: true, restore: false }); return;
    }
    const width = Math.max(96, anchor.getBoundingClientRect().width + 12) + rail.getBoundingClientRect().width;
    positionPopup({ anchor, popup: panel, placement: 'overlap', matchWidth: false,
      preferredWidth: width, minWidth: 0, maxWidth: view.innerWidth, maxHeight: 240 });
  }
  function save() {
    const active = session;
    if (!active || active.closing) return;
    const { field, onSave } = active;
    const value = field.getValue();
    if (!field.input.validity.valid || value === null || (typeof value === 'string' && !value.trim())) {
      field.setError('Введіть допустиме значення.');
      field.input.focus({ preventScroll: true });
      return;
    }
    try {
      const result = onSave(value);
      if (result === false || typeof result === 'string') {
        field.setError(typeof result === 'string' && result ? result : 'Не вдалося зберегти.');
        return;
      }
      if (result?.then) throw new TypeError('Cell editor requires a synchronous save callback');
      active.saved = true;
      close();
    } catch (error) {
      field.setError(error instanceof Error ? error.message : 'Не вдалося зберегти.');
    }
  }
  function open({ anchor, focusTarget = anchor, label, value, type = 'text', min, max,
    step = 1, onSave, onClosed } = {}) {
    if (!(anchor instanceof HTMLElement) || typeof label !== 'string' ||
        typeof onSave !== 'function' || !['text', 'number'].includes(type)) throw new TypeError('Invalid cell editor configuration');
    close({ immediate: true, restore: false });
    if (!anchor.isConnected) return;
    const config = { label, value, labelPresentation: 'sr-only', required: true,
      onInput: () => field.setError('') };
    const field = type === 'number'
      ? createNumberField({ ...config, min, max, step, compact: true, showSteppers: false })
      : createInput({ ...config, clearable: false });
    const fieldHost = doc.createElement('div');
    fieldHost.className = 'pg-cell-editor__field';
    fieldHost.append(field.element);
    const rail = doc.createElement('div');
    rail.className = 'pg-cell-editor__rail';
    const actions = doc.createElement('div');
    actions.className = 'pg-cell-editor__actions pg-popup-surface';
    actions.append(
      createIconButton({ label: 'Зберегти', icon: 'save', variant: 'mini', tooltip: true, onClick: save }),
      createIconButton({ label: 'Скасувати', icon: 'x', variant: 'mini', tooltip: true, onClick: () => close() }),
    );
    rail.append(actions);
    const reveal = createRevealPanel({ element: actions, direction: 'left', focusTarget });
    session = { anchor, focusTarget, field, rail, reveal, onSave, onClosed, closing: false, saved: false };
    panel.setAttribute('aria-label', 'Редагувати: ' + label);
    anchor.dataset.pgEditing = 'true';
    panel.replaceChildren(fieldHost, rail);
    panel.hidden = false;
    if (popover) panel.showPopover();
    position();
    field.input.focus({ preventScroll: true });
    field.input.select();
    reveal.setVisible(true);
    scroll.arm();
  }
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === 'Enter' && event.target === session?.field.input && !event.isComposing) {
      event.preventDefault(); save();
    }
  }, { signal: controller.signal });
  doc.addEventListener('pointerdown', event => {
    if (session && !panel.contains(event.target) && !session.anchor.contains(event.target))
      close({ immediate: true, restore: false });
  }, { signal: controller.signal });
  doc.addEventListener('focusin', event => {
    if (session && !session.closing && !panel.contains(event.target) && !session.anchor.contains(event.target))
      close({ immediate: true, restore: false });
  }, { signal: controller.signal });
  view.addEventListener('resize', () => close({ immediate: true, restore: false }), { signal: controller.signal });
  // A tab hidden without unmounting its collection must not leave a top-layer editor.
  const visibility = new IntersectionObserver(entries => {
    if (entries.some(entry => !entry.isIntersecting)) close({ immediate: true, restore: false });
  });
  visibility.observe(host);
  return Object.freeze({ open, close, destroy() {
    close({ immediate: true, restore: false, notify: false });
    visibility.disconnect(); controller.abort(); panel.remove();
  } });
}

/** Direct editing for document tables: no popup, submit requirement or Field frame. */
export function createInlineCellInput({ label, value = '', placeholder = '', onInput, signal } = {}) {
  if (typeof label !== 'string' || !label.trim() || typeof onInput !== 'function') {
    throw new TypeError('Inline cell input requires label and callback');
  }
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'pg-cell-editor__inline';
  input.setAttribute('aria-label', label);
  input.autocomplete = 'off';
  input.value = String(value);
  input.placeholder = placeholder;
  input.addEventListener('input', () => onInput(input.value), { signal });
  return input;
}
