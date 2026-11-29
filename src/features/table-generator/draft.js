/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE DRAFT                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Локальна чернетка документа з відновленням.                                           ║
 * ║ ЗАЛЕЖНОСТІ: Table model, Storage, timers.                                                          ║
 * ║ ПУБЛІЧНИЙ API: createTableDraft({model, getStorage, onError}).                                     ║
 * ║ ПРИНЦИП: Версійний snapshot; незалежний від DOM та legacy.                                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

export const TABLE_DRAFT_KEY = 'pinguin.v6.table-generator.draft.v1';

export function createTableDraft({ model, getStorage, key = TABLE_DRAFT_KEY, onError = () => {}, delay = 300 }) {
  let timer = null;
  let dirty = false;
  let disposed = false;
  let reported = false;
  function report(error) {
    if (!reported) {
      reported = true;
      onError(error);
    }
  }
  try {
    const raw = getStorage().getItem(key);
    if (raw !== null) model.restore(JSON.parse(raw));
  } catch (error) {
    // Invalid or inaccessible drafts must not prevent opening the tool.
    // Leave the stored value untouched until a real edit.
    report(error);
  }

  function flush() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (!dirty) return true;
    try {
      getStorage().setItem(key, JSON.stringify(model.getSnapshot()));
      dirty = false;
      reported = false;
      return true;
    } catch (error) {
      report(error);
      return false;
    }
  }
  const unsubscribe = model.subscribe(() => {
    if (disposed) return;
    dirty = true;
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(flush, delay);
  });
  return Object.freeze({
    flush,
    destroy() {
      if (disposed) return;
      unsubscribe();
      flush();
      disposed = true;
    },
  });
}
