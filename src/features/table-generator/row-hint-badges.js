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
      ['mass-share', hints.massShare, 'Масова частка від порції'],
      ['essential', hints.essential ? 'EAA' : '', 'Незамінна амінокислота'],
    ];
    for (const [key, value, label] of values) {
      let record = badges.get(key);
      if (!value) {
        record?.badge.element.remove();
        badges.delete(key);
        continue;
      }
      if (!record) {
        const badge = createBadge({ variant: 'text', tone: 'secondary', appearance: 'soft', value });
        badge.element.dataset.pgHint = key;
        badge.element.dataset.pgTooltip = label;
        record = { badge };
        badges.set(key, record);
      }
      record.badge.setValue(value);
      record.badge.element.setAttribute('aria-label', label + ': ' + value);
      if (record.badge.element.parentNode !== element) element.append(record.badge.element);
    }
    element.hidden = badges.size === 0;
  }
  return Object.freeze({ element, render });
}
