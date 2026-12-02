/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TEXT EDITOR                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Текстовий редактор і перевірка описів дієтичних добавок.                                ║
 * ║ ЗАЛЕЖНОСТІ: Rich Text Editor, Tabs, Claim Rules і спільне джерело Google Sheets.                    ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                                 ║
 * ║ ПРИНЦИП: Один документ і редактор, підказки не змінюють вміст або HTML.                             ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { scanClaimText } from '../../core/claim-rules.js';
import { loadClaimRules } from '../../core/claim-rules-source.js';
import { createRichTextEditor } from '../../ui/rich-text-editor/rich-text-editor.js';
import { mountClaimDiagnostics } from '../../ui/rich-text-editor/claim-diagnostics.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { showToast } from '../../ui/toast/toast.js';
import { TABS } from './manifest.js';
import './text-editor.css';

const DRAFT_KEY = 'pg:v1:text-editor:draft';

function readDraft(storage) {
  try {
    const value = JSON.parse(storage().getItem(DRAFT_KEY) || 'null');
    return typeof value?.content === 'string' && ['html', 'markdown'].includes(value.format)
      ? value : { content: '', format: 'html' };
  } catch {
    return { content: '', format: 'html' };
  }
}

function ensureStatus(message, state) {
  message.dataset.pgRuleState = state;
  message.textContent = {
    loading: 'Завантажую правила для описів дієтичних добавок…',
    ready: '',
    unavailable: 'Правила Google Sheets недоступні. Текст можна редагувати, але його не перевірено.',
  }[state];
  message.hidden = state === 'ready';
}

export function mount(host, { localNavigation, registerLocalTabs, setSearchContext, setHeaderActions, setAsideContext, signal }) {
  const page = document.createElement('section');
  page.className = 'pg-text-editor';
  const asideControls = document.createElement('div');
  asideControls.className = 'pg-text-editor__aside';
  const status = document.createElement('p');
  status.className = 'pg-text-editor__status';
  status.setAttribute('role', 'status');
  const headerActions = document.createElement('div');
  configureToolbar(headerActions, { variant: 'plain', density: 'compact' });
  const refresh = createIconButton({
    label: 'Оновити правила', icon: 'refresh', action: 'refresh-claim-rules',
    variant: 'mini', tooltip: true,
    onClick: () => void refreshRules(true),
  });
  headerActions.append(refresh);
  const results = document.createElement('div');
  results.hidden = true;
  asideControls.append(status, results);

  let diagnostics = null;
  let disposed = false;
  let revision = 0;
  let dirty = false;
  let saveTimer;
  let scanTimer;
  const view = host.ownerDocument.defaultView;
  const storage = () => view.sessionStorage;
  const editor = createRichTextEditor({
    ...readDraft(storage),
    label: 'Опис товару',
    layout: 'contained',
    onNotify: (message, type) => showToast(message, { type }),
    onChange() {
      dirty = true;
      view.clearTimeout(saveTimer);
      saveTimer = view.setTimeout(saveDraft, 350);
      scheduleScan();
    },
    onModeChange: scheduleScan,
  });

  function scheduleScan() {
    view.clearTimeout(scanTimer);
    if (diagnostics) scanTimer = view.setTimeout(() => diagnostics?.refresh(), 125);
  }

  function saveDraft() {
    if (!dirty) return;
    dirty = false;
    try {
      if (!editor.getText().trim()) {
        storage().removeItem(DRAFT_KEY);
      } else {
        const format = editor.getFormat();
        const content = format === 'markdown' ? editor.getSource() : editor.getHTML();
        storage().setItem(DRAFT_KEY, JSON.stringify({ format, content }));
      }
    } catch { /* Editing stays available when session storage is blocked or full. */ }
  }

  async function refreshRules(force = false) {
    const current = ++revision;
    view.clearTimeout(scanTimer);
    diagnostics?.destroy();
    diagnostics = null;
    results.hidden = true;
    setButtonLoading(refresh, true);
    ensureStatus(status, 'loading');
    try {
      const rules = await loadClaimRules({ force });
      if (disposed || signal?.aborted || current !== revision) return;
      diagnostics = mountClaimDiagnostics({ editor, results, scan: value => scanClaimText(value, rules) });
      results.hidden = false;
      ensureStatus(status, 'ready');
      diagnostics.refresh();
    } catch {
      if (disposed || signal?.aborted || current !== revision) return;
      diagnostics?.destroy();
      diagnostics = null;
      results.hidden = true;
      ensureStatus(status, 'unavailable');
      showToast('Правила недоступні. Текст не перевірено.', { type: 'warning' });
    } finally {
      if (!disposed && !signal?.aborted && current === revision) setButtonLoading(refresh, false);
    }
  }

  const events = new AbortController();
  // Keep the copy in this browser tab, including ordinary reloads.
  view.addEventListener('pagehide', saveDraft, { signal: events.signal });
  page.append(editor.element);
  const tabs = createTabs({
    idPrefix: 'pg-text-editor',
    label: 'Текстовий редактор',
    navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: page })),
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  setSearchContext(false);
  setHeaderActions(headerActions);
  setAsideContext({ title: 'Перевірка тексту', controls: asideControls, links: [] });
  void refreshRules();

  return () => {
    disposed = true;
    revision++;
    events.abort();
    view.clearTimeout(saveTimer);
    view.clearTimeout(scanTimer);
    saveDraft();
    diagnostics?.destroy();
    editor.destroy();
  };
}
