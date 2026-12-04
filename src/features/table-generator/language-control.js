/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE LANGUAGE CONTROL                                                             ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Опційний перемикач мови та оновлення рядків.                                         ║
 * ║ ЗАЛЕЖНОСТІ: SegmentSwitch, BusyOverlay, callbacks власника.                                      ║
 * ║ ПУБЛІЧНИЙ API: createLanguageControl().                                                           ║
 * ║ ПРИНЦИП: Не знає про розмітку таблиці, експорт чи інші features.                                  ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { runWithBusyOverlay } from '../../ui/busy-overlay/busy-overlay.js';

export function createLanguageControl({ model, signal, lockNodes, beforeChange, syncRow, onError }) {
  let busy = false;
  const widget = createSegmentSwitch({
    label: 'Мова складу', compact: true, fit: true, value: model.getLanguage(),
    options: [{ label: 'UA', value: 'ua' }, { label: 'RU', value: 'ru' }, { label: 'EN', value: 'en' }],
    async onChange(value) {
      if (busy || signal.aborted) return;
      busy = true;
      const region = lockNodes[0];
      const oldBusy = region?.getAttribute('aria-busy');
      region?.setAttribute('aria-busy','true');
      try {
        await runWithBusyOverlay(async ({yieldToPaint: paint}) => {
          const locked = lockNodes.map(node => [node, node.inert]);
          widget.setDisabled(true);
          for (const [node] of locked) node.inert = true;
          try {
            const allowed = await beforeChange();
            if (signal.aborted || allowed === false) return;
            const changed = model.setLanguage(value);
            const entries = model.getSnapshot().entries;
            const animate = changed.length <= 24;
            let started = performance.now();
            for (let i = 0; i < entries.length; i++) {
              if (signal.aborted) return;
              syncRow(entries[i], animate);
              if (i + 1 < entries.length && performance.now() - started >= 8) {
                await paint();
                started = performance.now();
              }
            }
          } finally {
            for (const [node, wasInert] of locked) node.inert = wasInert;
            if (!signal.aborted) {
              widget.setDisabled(false);
              widget.setValue(model.getLanguage());
            }
          }
        }, {label:'Переклад складу',signal,delay:0,variant:'thinking'});
      } catch (error) {
        if (!signal.aborted) {
          widget.setDisabled(false);
          widget.setValue(model.getLanguage());
          for (const entry of model.getSnapshot().entries) syncRow(entry, false);
          onError(error);
        }
      } finally {
        if (oldBusy == null) region?.removeAttribute('aria-busy');
        else region?.setAttribute('aria-busy',oldBusy);
        busy = false;
      }
    },
  });
  return Object.freeze({ element: widget.element, isBusy: () => busy, destroy: widget.destroy });
}
