/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINT BADGES                                                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Підключення пасивних індикаторів до комірки.                                                    ║
 * ║ ЗАЛЕЖНОСТІ: Shared Badge, Reveal Panel.                                                                                    ║
 * ║ ПУБЛІЧНИЙ API: createRowHintBadges().                                                                        ║
 * ║ ПРИНЦИП: Не змінює editable-вузол, не створює стилі.                                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createBadge } from '../../ui/badge/badge.js';
import { createRevealPanel } from '../../ui/reveal-panel/reveal-panel.js';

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
    if (values.length) element.hidden = false;
    function remove(key, record) {
      record.reveal.destroy();
      record.reveal.mountElement.remove();
      badges.delete(key);
      element.hidden = badges.size === 0;
    }
    for (const [key, record] of badges) {
      if (active.has(key)) continue;
      if (!element.isConnected) remove(key, record);
      else record.reveal.setVisible(false, { onHidden: () => remove(key, record) });
    }
    for (const [key,value,label,tone] of values) {
      let record = badges.get(key);
      if (!record) {
        const badge = createBadge({ variant: 'text', tone, appearance: 'soft', value });
        badge.element.dataset.pgHint = key.startsWith('quality:') ? 'nutrition-quality' : key;
        const reveal = createRevealPanel({ element: badge.element, direction: 'right', flow: true,
          initialVisible: !element.isConnected });
        record = { badge, reveal };
        badges.set(key, record);
      }
      record.badge.setValue(value);
      record.badge.element.dataset.pgTooltip = label;
      record.badge.element.setAttribute('aria-label', value + ': ' + label);
      element.hidden = false;
      if (record.reveal.mountElement.parentNode !== element) element.append(record.reveal.mountElement);
      record.reveal.setVisible(true);
    }
    element.hidden = badges.size === 0;
  }
  function destroy() {
    for (const record of badges.values()) record.reveal.destroy();
    badges.clear();
    element.replaceChildren();
    element.hidden = true;
  }
  return Object.freeze({ element, render, destroy });
}
