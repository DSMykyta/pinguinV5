/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BADGE                                                                                   ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Створює пасивні індикатори та оновлює значення.                                           ║
 * ║ ЗАЛЕЖНОСТІ: DOM, WAAPI, спільні motion і semantic tokens.                                              ║
 * ║ ПУБЛІЧНИЙ API: createBadge(), formatBadgeCount().                                                      ║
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
  anchor = null, label = '', decorative = false,
} = {}) {
  if (!['dot', 'numeric', 'text'].includes(variant)) throw new TypeError('Unknown badge variant');
  if (!TONES.has(tone)) throw new TypeError('Unknown badge tone');
  if (!['soft', 'solid'].includes(appearance)) throw new TypeError('Unknown badge appearance');
  if (variant === 'dot' && !decorative && !label.trim()) throw new TypeError('Dot needs a label');
  if (anchor !== null && !(anchor instanceof Element)) throw new TypeError('Invalid badge anchor');
  const badge = document.createElement('span');
  badge.className = 'pg-badge pg-badge--' + variant;
  badge.dataset.pgTone = tone;
  badge.dataset.pgAppearance = appearance;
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
