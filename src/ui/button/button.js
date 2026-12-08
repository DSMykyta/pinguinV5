/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BUTTON COMPONENT                                                                      ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдиний IconButton і стан Loading для існуючих кнопок.                                   ║
 * ║ ЗАЛЕЖНОСТІ: src/ui/icon/icon.js; aria-label і data-pg-tooltip.                                       ║
 * ║ ПУБЛІЧНИЙ API: createIconButton(), setButtonColor(), setButtonLoading(), withButtonLoading().        ║
 * ║ ПРИНЦИП: Не створює нових button skin; Loading не змінює фокус, розміри чи кутову анімацію.          ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';

/*
 * Loading is a transient state of the existing Button / IconButton.
 * Keep the native element focusable (aria-disabled, not disabled) while
 * preventing repeat clicks in capture phase, including keyboard activation.
 */
const loadingState = new WeakMap();
function preventBusyClick(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function setButtonLoading(button, loading) {
  if (!(button instanceof HTMLButtonElement) ||
      !button.matches('.pg-button, .pg-icon-button')) {
    throw new TypeError('Loading requires an existing Pinguin button');
  }

  if (loading) {
    if (loadingState.has(button)) return button;
    // Snapshot the normal foreground before hiding the label for the centered
    // morphing shape. The computed color already respects tone, hover and theme.
    const ink = button.ownerDocument.defaultView.getComputedStyle(button).color;
    const inlineInk = button.style.getPropertyValue('--pg-button-loading-ink');
    const inlineInkPriority = button.style.getPropertyPriority('--pg-button-loading-ink');
    const accessibleLabel = button.getAttribute('aria-label');
    const fallbackName = button.textContent?.trim();
    loadingState.set(button, {
      busy: button.getAttribute('aria-busy'),
      disabled: button.getAttribute('aria-disabled'),
      label: accessibleLabel,
      inlineInk,
      inlineInkPriority,
    });
    if (!accessibleLabel && fallbackName) button.setAttribute('aria-label', fallbackName);
    button.style.setProperty('--pg-button-loading-ink', ink);
    button.dataset.pgLoading = 'true';
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    button.addEventListener('click', preventBusyClick, true);
    return button;
  }

  const previous = loadingState.get(button);
  if (!previous) return button;
  button.removeEventListener('click', preventBusyClick, true);
  delete button.dataset.pgLoading;
  if (previous.busy == null) button.removeAttribute('aria-busy');
  else button.setAttribute('aria-busy', previous.busy);
  if (previous.disabled == null) button.removeAttribute('aria-disabled');
  else button.setAttribute('aria-disabled', previous.disabled);
  if (previous.label == null) button.removeAttribute('aria-label');
  else button.setAttribute('aria-label', previous.label);
  if (previous.inlineInk) {
    button.style.setProperty('--pg-button-loading-ink', previous.inlineInk, previous.inlineInkPriority);
  } else {
    button.style.removeProperty('--pg-button-loading-ink');
  }
  loadingState.delete(button);
  return button;
}

/** Mark a pending action busy and always restore its original state. */
export async function withButtonLoading(button, task) {
  if (typeof task !== 'function') throw new TypeError('Loading task must be a function');
  if (loadingState.has(button)) throw new Error('Button already loading');
  setButtonLoading(button, true);
  try {
    return await task();
  } finally {
    setButtonLoading(button, false);
  }
}

const TONES = new Set(['main', 'secondary', 'tertiary', 'danger', 'warning', 'success', 'info']);
const APPEARANCES = new Set(['soft', 'solid', 'outline', 'ghost']);

/**
 * Color-only decorator for existing buttons. Does not change geometry,
 * listeners or component ownership. Omitting tone clears a previous override.
 */
export function setButtonColor(button, { tone, appearance, foreground } = {}) {
  if (!button?.dataset) throw new TypeError('A button element is required');
  if (foreground != null && (foreground !== 'white' || tone == null || appearance !== 'solid')) {
    throw new TypeError('White foreground requires a solid semantic button');
  }
  if (tone == null) {
    if (appearance != null) throw new TypeError('Button appearance requires tone');
    delete button.dataset.pgTone;
    delete button.dataset.pgAppearance;
    delete button.dataset.pgForeground;
    return button;
  }
  if (!TONES.has(tone)) throw new TypeError('Unknown button tone');
  if (appearance != null && !APPEARANCES.has(appearance)) {
    throw new TypeError('Unknown button appearance');
  }
  button.dataset.pgTone = tone;
  button.dataset.pgAppearance = appearance ?? 'soft';
  if (foreground === 'white') button.dataset.pgForeground = foreground;
  else delete button.dataset.pgForeground;
  return button;
}

/**
 * Creates a reusable accessible icon button.
 * The callback is attached once and belongs to the component's owner.
 * Visual hints are opt-in; accessible names are always retained.
 */
export function createIconButton({ label, icon, action, onClick, variant = 'default', tone, appearance, tooltip = false } = {}) {
  if (!['default', 'mini', 'corner', 'micro'].includes(variant)) throw new TypeError('Unknown IconButton variant');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pg-icon-button';
  if (variant === 'mini') button.classList.add('pg-mini-button');
  if (variant === 'corner') button.classList.add('pg-icon-button--corner');
  if (variant === 'micro') button.classList.add('pg-icon-button--micro');
  button.setAttribute('aria-label', label);
  if (tooltip) {
    button.dataset.pgTooltip = label;
    button.setAttribute('data-pg-tooltip-always', '');
  }
  if (action) button.dataset.pgAction = action;
  if (tone != null || appearance != null) {
    setButtonColor(button, { tone, appearance: appearance ?? 'ghost' });
  }
  button.append(createIcon(icon));
  if (typeof onClick === 'function') button.addEventListener('click', onClick);
  return button;
}

/** Shared text-and-direction button. The caller remains the owner of sorting. */
export function createSortButton({ label, onSort, align = 'start' } = {}) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Sort button needs a label');
  if (!['start', 'end'].includes(align)) throw new TypeError('Invalid sort button alignment');
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'pg-button pg-button--sort';
  element.dataset.pgAlign = align;
  const text = document.createElement('span');
  text.className = 'pg-button__sort-label';
  text.textContent = label;
  const marker = document.createElement('span');
  marker.className = 'pg-button__sort-mark';
  marker.setAttribute('aria-hidden', 'true');
  element.append(text, marker);
  let direction;
  function setDirection(next = null) {
    if (![null, 'asc', 'desc'].includes(next)) throw new TypeError('Invalid sort direction');
    if (direction === next) return;
    direction = next;
    element.dataset.pgSortDirection = next ?? 'none';
    element.setAttribute('aria-label', 'Сортувати ' + label + ' ' +
      (next === 'asc' ? 'за спаданням' : 'за зростанням'));
    marker.replaceChildren(createIcon(next === 'asc' ? 'arrow-up' : next === 'desc' ? 'arrow-down' : 'swap-vert'));
  }
  element.addEventListener('click', () => onSort?.(direction === 'asc' ? 'desc' : 'asc'));
  setDirection(null);
  return Object.freeze({ element, labelElement: text, marker, setDirection });
}
