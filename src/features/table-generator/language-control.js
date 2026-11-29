/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE LANGUAGE CONTROL                                                             ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Опційний перемикач мови та оновлення рядків.                                         ║
 * ║ ЗАЛЕЖНОСТІ: SegmentSwitch, yieldToPaint, callbacks власника.                                      ║
 * ║ ПУБЛІЧНИЙ API: createLanguageControl().                                                           ║
 * ║ ПРИНЦИП: Не знає про розмітку таблиці, експорт чи інші features.                                  ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { yieldToPaint } from '../../core/yield-to-paint.js';

export function createLanguageControl({ model, signal, lockNodes, beforeChange, syncRow, onError }) {
  let busy = false;
  const widget = createSegmentSwitch({
    label: 'Мова складу', compact: true, fit: true, value: model.getLanguage(),
    options: [{ label: 'UA', value: 'ua' }, { label: 'RU', value: 'ru' }, { label: 'EN', value: 'en' }],
    async onChange(value) {
      if (busy || signal.aborted) return;
      busy = true;
      widget.setDisabled(true);
      const locked = lockNodes.map(node => [node, node.inert]);
      for (const [node] of locked) node.inert = true;
      try {
        const allowed=await beforeChange();
        if (signal.aborted) return;
        if(allowed===false){widget.setValue(model.getLanguage());return;}
        const changed = model.setLanguage(value);
        const entries = model.getSnapshot().entries;
        const animate = changed.length <= 24;
        let started = performance.now();
        for (let i = 0; i < entries.length; i++) {
          if (signal.aborted) return;
          syncRow(entries[i], animate);
          if (i + 1 < entries.length && performance.now() - started >= 8) {
            await yieldToPaint(window, signal);
            started = performance.now();
          }
        }
      } catch (error) {
        if (!signal.aborted) {
          widget.setDisabled(false);
          widget.setValue(model.getLanguage());
          for (const entry of model.getSnapshot().entries) syncRow(entry, false);
          onError(error);
        }
      } finally {
        for (const [node, wasInert] of locked) node.inert = wasInert;
        if (!signal.aborted) widget.setDisabled(false);
        busy = false;
      }
    },
  });
  return Object.freeze({ element: widget.element, isBusy: () => busy, destroy: widget.destroy });
}
