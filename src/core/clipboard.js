/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLIPBOARD
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Спільний запис тексту без зайвого копіювання.
 * ║ ЗАЛЕЖНОСТІ: Browser Clipboard API.
 * ║ ПУБЛІЧНИЙ API: copyText().
 * ║ ПРИНЦИП: Не зберігає буфер, не керує Toast, не вгадує зовнішні зміни.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

const active = new WeakMap();

// Read only on explicit copy; never poll, store, or log clipboard contents.
// If the browser denies reading, a real write is safer than a false no-op.
export async function copyText(value, { clipboard = globalThis.navigator?.clipboard } = {}) {
  if (typeof value !== 'string') throw new TypeError('Clipboard text is required');
  if (!clipboard || typeof clipboard.writeText !== 'function') throw new Error('Clipboard unavailable');
  const previous = active.get(clipboard);
  if (previous?.value === value) {
    await previous.operation;
    return 'unchanged';
  }
  const operation = (async () => {
    if (typeof clipboard.readText === 'function') {
      try {
        if (await clipboard.readText() === value) return 'unchanged';
      } catch { /* Reading is optional; writing remains a real user action. */ }
    }
    await clipboard.writeText(value);
    return 'written';
  })();
  const request = { value, operation };
  active.set(clipboard, request);
  try { return await operation; }
  finally { if (active.get(clipboard) === request) active.delete(clipboard); }
}
