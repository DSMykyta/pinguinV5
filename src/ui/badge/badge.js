/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BADGE                                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Створює пасивні індикатори та оновлює значення.                                           ║
 * ║ ЗАЛЕЖНОСТІ: DOM, WAAPI, спільні motion і semantic tokens.                                              ║
 * ║ ПУБЛІЧНИЙ API: createBadge(), createBadgeSummary(), createSplitBadge(), formatBadgeCount().                                                      ║
 * ║ ПРИНЦИП: Дані та доступне ім'я інтерактивного власника визначає викликач.                              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const TONES = new Set(['neutral', 'main', 'secondary', 'tertiary', 'danger', 'warning', 'success', 'info']);

export function formatBadgeCount(value, max = 99) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Invalid badge count');
  if (!Number.isSafeInteger(max) || max < 1) throw new RangeError('Invalid badge max');
  return value > max ? String(max) + '+' : String(value);
}

export function createBadge({
  variant = 'numeric', value, max = 99, showZero = false,
  tone = variant === 'text' ? 'neutral' : 'danger',
  appearance = variant === 'text' ? 'soft' : 'solid',
  anchor = null, label = '', decorative = false, wrap = false, action = false,
} = {}) {
  if (!['dot', 'numeric', 'text'].includes(variant)) throw new TypeError('Unknown badge variant');
  if (!TONES.has(tone)) throw new TypeError('Unknown badge tone');
  if (!['soft', 'solid'].includes(appearance)) throw new TypeError('Unknown badge appearance');
  if (variant === 'dot' && !decorative && !label.trim()) throw new TypeError('Dot needs a label');
  if (anchor !== null && !(anchor instanceof Element)) throw new TypeError('Invalid badge anchor');
  if (action && (variant !== 'text' || anchor || decorative)) {
    throw new TypeError('Only a standalone Text badge can be an action');
  }
  const badge = document.createElement(action ? 'button' : 'span');
  if (action) badge.type = 'button';
  badge.className = 'pg-badge pg-badge--' + variant;
  badge.dataset.pgTone = tone;
  badge.dataset.pgAppearance = appearance;
  if(wrap&&variant==='text')badge.dataset.pgWrap='true';
  if (decorative) badge.setAttribute('aria-hidden', 'true');
  if (!decorative && variant === 'dot') badge.setAttribute('role', 'img');
  if (!decorative && variant === 'numeric') badge.setAttribute('role', 'status');
  const element = anchor ? document.createElement('span') : badge;
  if (anchor) {
    element.className = 'pg-badge__anchor';
    element.append(anchor, badge);
  }

  let current;
  let animation = null;
  let initialized = false;
  function setValue(next) {
    let text = '';
    let hidden;
    if (variant === 'numeric') {
      text = formatBadgeCount(next, max);
      hidden = next === 0 && !showZero;
    } else if (variant === 'dot') {
      if (typeof next !== 'boolean') throw new TypeError('Dot value must be boolean');
      hidden = !next;
    } else {
      if (typeof next !== 'string') throw new TypeError('Text badge needs a string');
      text = next.trim();
      hidden = !text;
    }
    if (initialized && current === next) return;
    const changed = initialized;
    initialized = true;
    current = next;
    animation?.cancel();
    animation = null;
    badge.textContent = text;
    badge.hidden = hidden;
    if (!decorative) {
      if (variant === 'numeric') badge.setAttribute('aria-label', label ? label + ': ' + next : String(next));
      else if (label) badge.setAttribute('aria-label', label);
    }
    const view = badge.ownerDocument.defaultView;
    if (changed && !hidden && badge.isConnected && variant !== 'text' &&
        !view?.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof badge.animate === 'function') {
      const style = view.getComputedStyle(badge);
      const duration = parseFloat(style.getPropertyValue('--pg-motion-spatial-fast-duration')) || 150;
      const easing = style.getPropertyValue('--pg-motion-spatial-fast-ease').trim() || 'ease-out';
      animation = badge.animate([{ transform: 'scale(.72)', opacity: .55 },
        { transform: 'scale(1)', opacity: 1 }], { duration, easing });
    }
  }
  setValue(value ?? (variant === 'numeric' ? 0 : variant === 'dot' ? true : ''));
  return Object.freeze({ element, badge, setValue, getValue: () => current });
}

/** Existing E-additives first-value + overflow badges; caller owns layout. */
export function createBadgeSummary({ values, label, tone = 'secondary', appearance = 'soft' } = {}) {
  if (!Array.isArray(values) || !values.length) return [];
  const text = values.map(String);
  const badge = value => createBadge({ variant: 'text', tone, appearance, wrap: true, value }).element;
  const result = [badge(text[0])];
  if (text.length > 1) {
    const more = badge('+' + (text.length - 1));
    more.tabIndex = 0;
    more.setAttribute('aria-label', label + ': ' + text.join(', '));
    more.dataset.pgTooltip = text.join('\n');
    more.dataset.pgTooltipAlways = '';
    result.push(more);
  }
  return result;
}

/** Two existing Text badges with split geometry; neither segment is a button. */
export function createSplitBadge({ start, end, label = '', decorative = false } = {}) {
  function text(value) {
    if (typeof value === 'number' && Number.isFinite(value)) value = String(value);
    if (typeof value !== 'string' || !value.trim()) {
      throw new TypeError('Split Badge requires two non-empty values');
    }
    return value.trim();
  }
  if (!start || !end) throw new TypeError('Split Badge requires start and end');
  const first = createBadge({
    variant: 'text', value: text(start.value), tone: start.tone ?? 'neutral',
    appearance: start.appearance ?? 'soft', decorative,
  });
  const second = createBadge({
    variant: 'text', value: text(end.value), tone: end.tone ?? 'secondary',
    appearance: end.appearance ?? 'solid', decorative,
  });
  const element = document.createElement('span');
  element.className = 'pg-badge__split';
  if (decorative) element.setAttribute('aria-hidden', 'true');
  else if (label) {
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', label);
  }
  element.append(first.element, second.element);
  return Object.freeze({
    element,
    getValue: () => ({ start: first.getValue(), end: second.getValue() }),
    setValue(next) {
      const left = text(next?.start);
      const right = text(next?.end);
      first.setValue(left);
      second.setValue(right);
    },
  });
}
