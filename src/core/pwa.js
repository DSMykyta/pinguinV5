/**
 * ╔════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PWA INSTALLATION
 * ╠════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Встановлення та зовнішня навігація PWA.
 * ║ ЗАЛЕЖНОСТІ: Стандартні браузерні або Node API.
 * ║ ПУБЛІЧНИЙ API: initPwa(), bindInstallButton().
 * ║ ПРИНЦИП: Без кешування приватних даних та примусових переходів.
 * ╚════════════════════════════════════════════════════════════════════╝
 */

let pendingPrompt = null;
const listeners = new Set();
const notify = () => { for (const listener of listeners) listener(); };
const isStandalone = win => win.matchMedia('(display-mode: standalone)').matches ||
  win.matchMedia('(display-mode: window-controls-overlay)').matches || win.navigator.standalone === true;

export function isExternalWebUrl(href, origin) {
  try {
    const url = new URL(href, origin);
    return ['http:', 'https:'].includes(url.protocol) && url.origin !== new URL(origin).origin;
  } catch { return false; }
}

export function initPwa(win = window, doc = document) {
  const onPrompt = event => {
    event.preventDefault();
    pendingPrompt = event;
    notify();
  };
  const onInstalled = () => { pendingPrompt = null; notify(); };
  const onLink = event => {
    if (!isStandalone(win) || event.defaultPrevented) return;
    const link = event.target?.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || !isExternalWebUrl(link.href, win.location.origin)) return;
    const target = link.getAttribute('target');
    if (target && !['_self', '_blank'].includes(target.toLowerCase())) return;
    link.target = '_blank';
    link.relList.add('noopener', 'noreferrer');
  };
  const display = win.matchMedia('(display-mode: standalone)');
  win.addEventListener('beforeinstallprompt', onPrompt);
  win.addEventListener('appinstalled', onInstalled);
  display.addEventListener('change', notify);
  doc.addEventListener('click', onLink, true);
  doc.addEventListener('auxclick', onLink, true);
  return () => {
    win.removeEventListener('beforeinstallprompt', onPrompt);
    win.removeEventListener('appinstalled', onInstalled);
    display.removeEventListener('change', notify);
    doc.removeEventListener('click', onLink, true);
    doc.removeEventListener('auxclick', onLink, true);
    pendingPrompt = null;
    notify();
  };
}

export function bindInstallButton(button, win = window) {
  const update = () => { button.hidden = !pendingPrompt || isStandalone(win); };
  const install = async () => {
    if (!pendingPrompt || isStandalone(win)) return;
    const prompt = pendingPrompt;
    pendingPrompt = null;
    notify();
    try { await prompt.prompt(); } catch { /* Native browser menu remains available. */ }
  };
  listeners.add(update);
  button.addEventListener('click', install);
  update();
  return () => { listeners.delete(update); button.removeEventListener('click', install); };
}
