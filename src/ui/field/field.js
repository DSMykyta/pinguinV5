/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHARED FIELD FRAME                                                                   ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Permanent label above a plain border; independent leading/trailing slots.              ║
 * ║ ЗАЛЕЖНОСТІ: ../icon/icon.js і стандартні DOM API.                                     ║
 * ║ ПУБЛІЧНИЙ API: createFieldFrame()                                                                   ║
 * ║ ПРИНЦИП: No notch, floating animation, background masking, or DOM observers.                        ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';

function slotNodes(value) {
  if (value == null) return [];
  const items = Array.isArray(value) ? value : [value];
  // Shared Google Material Symbols are SVGElements, not HTMLElements.
  if (items.some(item => !(item instanceof HTMLElement || item instanceof SVGElement))) {
    throw new TypeError('Field slots accept HTML or SVG elements only');
  }
  return items;
}

export function createFieldFrame({ label, control, controlId, leading, trailing, info, labelAction, embedded = false, labelPresentation = 'visible' } = {}) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Field label is required');
  if (!(control instanceof HTMLElement)) throw new TypeError('Field control must be an HTMLElement');
  if (typeof controlId !== 'string' || !controlId.trim()) throw new TypeError('Field controlId is required');
  if (!['visible', 'sr-only'].includes(labelPresentation)) throw new TypeError('Invalid label presentation');

  if (labelAction != null && !(labelAction instanceof HTMLButtonElement)) throw new TypeError('Field label action requires a button');
  if (labelAction && info) throw new TypeError('Field label action replaces info');
  if (labelAction && labelPresentation !== 'visible') throw new TypeError('Field label action needs a visible label');
  if (embedded && (labelPresentation !== 'sr-only' || info || labelAction || leading || trailing !== 'caret' || !(control instanceof HTMLButtonElement))) {
    throw new TypeError('Embedded field requires a compact button with a hidden label and caret');
  }

  const field = document.createElement('div');
  field.className = 'pg-field';
  field.dataset.pgFilled = 'false';

  const caption = document.createElement('label');
  caption.className = 'pg-field__label';
  if (labelPresentation === 'sr-only') caption.classList.add('pg-field__label--sr-only');
  caption.htmlFor = controlId;
  caption.textContent = label;

  // The optional information glyph belongs to the label row, never the input.
  const infoText = String(info ?? '').trim();
  let labelRow = caption;
  let infoDescriptionId;
  let infoDescription;
  if (infoText && labelPresentation === 'visible') {
    labelRow = document.createElement('div');
    labelRow.className = 'pg-field__label-row';
    const glyph = document.createElement('span');
    glyph.className = 'pg-field__info';
    glyph.tabIndex = 0;
    glyph.setAttribute('role', 'img');
    glyph.setAttribute('aria-label', infoText);
    glyph.dataset.pgTooltip = infoText;
    glyph.setAttribute('data-pg-tooltip-always', '');
    glyph.append(createIcon('info'));
    labelRow.append(caption, glyph);
  }
  if (labelAction) {
    labelRow = document.createElement('div');
    labelRow.className = 'pg-field__label-row';
    labelRow.append(caption, labelAction);
  }
  if (infoText) {
    infoDescriptionId = controlId + '-info';
    infoDescription = document.createElement('span');
    infoDescription.id = infoDescriptionId;
    infoDescription.hidden = true;
    infoDescription.textContent = infoText;
    const ids = [control.getAttribute('aria-describedby'), infoDescriptionId].filter(Boolean);
    control.setAttribute('aria-describedby', ids.join(' '));
  }

  const surface = document.createElement('div');
  surface.className = embedded ? 'pg-field__accessory' : 'pg-field__surface';
  const edit = document.createElement('div');
  edit.className = 'pg-field__edit';
  control.id = controlId;
  if (!embedded) control.classList.add('pg-field__control');
  edit.append(control);
  const lead = document.createElement('div');
  lead.className = 'pg-field__leading';
  const trail = document.createElement('div');
  trail.className = 'pg-field__trailing';

  let embeddedCaret;
  function setSlot(slot, value) {
    // The literal 'caret' is a shared decorative dropdown accessory.
    // Unlike an interactive trailing button it must never capture clicks.
    const decorative = slot === trail && value === 'caret';
    const contents = decorative ? [createIcon('expand-more')] : slotNodes(value);
    if (decorative) {
      contents[0].classList.add('pg-field__caret');
      contents[0].setAttribute('aria-hidden', 'true');
    }
    if (embedded && slot === trail) {
      embeddedCaret?.remove();
      embeddedCaret = decorative ? contents[0] : null;
      if (embeddedCaret) control.append(embeddedCaret);
      slot.hidden = true;
      return;
    }
    slot.classList.toggle('pg-field__trailing--decorative', decorative);
    slot.replaceChildren(...contents);
    slot.hidden = slot.childElementCount === 0;
  }
  setSlot(lead, leading);
  setSlot(trail, trailing);
  if (embedded) surface.append(control);
  else surface.append(lead, edit, trail);
  field.append(labelRow, surface);
  if (infoDescription) field.append(infoDescription);

  return Object.freeze({
    field, surface, edit, label: caption, infoDescriptionId, leadingSlot: lead, trailingSlot: trail,
    setLeading(value) { setSlot(lead, value); },
    setTrailing(value) { setSlot(trail, value); },
    setFilled(value) { field.dataset.pgFilled = String(Boolean(value)); },
    setActive(value) { field.dataset.pgActive = String(Boolean(value)); },
    setDisabled(value) {
      field.dataset.pgDisabled = String(Boolean(value));
      if (labelAction) labelAction.disabled = Boolean(value);
    },
    setReadOnly(value) { field.dataset.pgReadonly = String(Boolean(value)); },
    setError(value) { field.dataset.pgState = value ? 'error' : 'ready'; },
    destroy() {},
  });
}
