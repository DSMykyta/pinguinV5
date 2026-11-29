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
  function render(container, hints = {}) {
    const values = [
      ['mass-share', hints.massShare, 'neutral', 'Масова частка від порції'],
      ['essential', hints.essential ? 'EAA' : '', 'warning', 'Незамінна амінокислота'],
    ];
    for (const [key, value, tone, label] of values) {
      let record = badges.get(key);
      if (!value) {
        record?.space.remove();
        record?.badge.element.remove();
        badges.delete(key);
        continue;
      }
      if (!record) {
        const badge = createBadge({ variant: 'text', tone, value });
        badge.element.dataset.pgHint = key;
        badge.element.dataset.pgTooltip = label;
        record = { badge, space: document.createTextNode(' ') };
        badges.set(key, record);
      }
      record.badge.setValue(value);
      record.badge.element.setAttribute('aria-label', label + ': ' + value);
      if (record.badge.element.parentNode !== container) container.append(record.space, record.badge.element);
    }
  }
  return Object.freeze({ render });
}
