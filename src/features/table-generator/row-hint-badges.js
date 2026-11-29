/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINT BADGES                                                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Підключення пасивних індикаторів до комірки.                                                    ║
 * ║ ЗАЛЕЖНОСТІ: Shared Badge.                                                                                    ║
 * ║ ПУБЛІЧНИЙ API: createRowHintBadges().                                                                        ║
 * ║ ПРИНЦИП: Не змінює editable-вузол, не створює стилі.                                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createBadge } from '../../ui/badge/badge.js';

export function createRowHintBadges() {
  const badges = new Map();
  const element = document.createElement('span');
  element.className = 'pg-table__cell-trailing';
  element.hidden = true;
  function render(hints = {}) {
    const values = [
      ['mass-share', hints.massShare, 'Масова частка від порції', 'secondary'],
      ['essential', hints.amino, hints.amino === 'BCAA' ? 'Незамінна амінокислота з розгалуженим ланцюгом' : 'Незамінна амінокислота', 'secondary'],
      ...(hints.checks ?? []).map(h => ['quality:' + h.label, h.label, h.detail || h.label, h.tone]),
    ].filter(([,value]) => value);
    const active = new Set(values.map(([key]) => key));
    for (const [key,record] of badges) {
      if (!active.has(key)) { record.badge.element.remove(); badges.delete(key); }
    }
    for (const [key,value,label,tone] of values) {
      let record = badges.get(key);
      if (!record) {
        const badge = createBadge({ variant: 'text', tone, appearance: 'soft', value });
        badge.element.dataset.pgHint = key.startsWith('quality:') ? 'nutrition-quality' : key;
        record = { badge };
        badges.set(key, record);
      }
      record.badge.setValue(value);
      record.badge.element.dataset.pgTooltip = label;
      record.badge.element.setAttribute('aria-label', value + ': ' + label);
      if (record.badge.element.parentNode !== element) element.append(record.badge.element);
    }
    element.hidden = badges.size === 0;
  }
  return Object.freeze({ element, render });
}
