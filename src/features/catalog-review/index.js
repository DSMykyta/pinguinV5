/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тимчасова двомовна черга аудиту каталогу.
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, CollectionView, Checkbox, Badge, Link, Pagination, Clipboard.
 * ║ ПУБЛІЧНИЙ API: mount(host, context).
 * ║ ПРИНЦИП: Відмітка виконання належить лише цій черзі; тексти є окремими редакторськими пакетами.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import catalog from './catalog.json';
import reviews from './reviews.json';
import { TABS } from './manifest.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCheckbox } from '../../ui/checkbox/checkbox.js';
import { createBadge } from '../../ui/badge/badge.js';
import { createLink } from '../../ui/link/link.js';
import { createPaginationFabContext } from '../../ui/pagination/pagination.js';
import { createIconButton } from '../../ui/button/button.js';
import { copyText } from '../../core/clipboard.js';
import { showToast } from '../../ui/toast/toast.js';

import './catalog-review.css';

const COMPLETION_URL = '/api/catalog-review-completion';
const CONFIRMED = Object.freeze({
  '188': { ID: '147', extID: '188' },
  '17335': { ID: '19795', extID: '17335' },
  '17336': { ID: '19794', extID: '17336' },
  '14375': { ID: '19902', extID: null },
});
function etalonUrl(kind, ids) {
  return 'https://etalon.sport-atlet.ua/p/run/h=table&a%5Bname%5D=article&a%5Bfilter%5D%5B' +
    kind + '%5D=' + encodeURIComponent('IN|' + ids.join(',')) +
    '&a%5Bfilter%5D%5Bcategory%5D=78&a%5Baction%5D=view&a%5Bconfig%5D=article-item';
}
function getLink(row, kind) {
  const ids = row.ids.map(id => CONFIRMED[id] ? CONFIRMED[id][kind] : id).filter(Boolean);
  return ids.length ? { href: etalonUrl(kind, ids), confirmed: row.ids.every(id => Object.hasOwn(CONFIRMED, id)) } : null;
}

export function mount(host, { localNavigation, registerLocalTabs, setSearchContext, setFooterContent, setPageFabContext, setHeaderActions }) {
  const events = new AbortController();
  const view = host.ownerDocument.defaultView;
  let complete = new Set(Object.keys(reviews).filter(id => reviews[id].completed === true));
  let loading = true, saving = false, refreshing = false, revision = 0;
  async function requestCompletion(body) {
    const request = body ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const response = await fetch(COMPLETION_URL, { ...request, cache: 'no-store', signal: events.signal });
    if (!response.ok) throw new Error('Completion unavailable');
    return response.json();
  }
  async function refreshCompletion() {
    if (saving || refreshing) return;
    refreshing = true;
    const started = revision;
    try {
      const data = await requestCompletion();
      if (!Array.isArray(data.completed) || !data.completed.every(id => typeof id === 'string')) throw new Error('Invalid completion snapshot');
      if (started !== revision || events.signal.aborted) return;
      const latest = new Set(data.completed);
      const changed = latest.size !== complete.size || [...latest].some(id => !complete.has(id));
      complete = latest;
      if (changed && !loading) paint();
    } catch { /* Preserve the last known state; an unconfirmed write never moves a card. */ }
    finally {
      refreshing = false;
      if (loading && !events.signal.aborted) { loading = false; paint(); }
    }
  }
  async function saveCompletion(id, completed) {
    if (saving) return;
    saving = true;
    revision++;
    const disabled = host.querySelectorAll('input[type="checkbox"]:not(:disabled)');
    for (const input of disabled) input.disabled = true;
    try {
      const data = await requestCompletion({ id, completed });
      if (data.id !== id || data.completed !== completed) throw new Error('Unconfirmed completion');
      if (completed) complete.add(id); else complete.delete(id);
    } catch {
      if (!events.signal.aborted) showToast('Не вдалося зберегти спільну галочку. Спробуй ще раз.', { type: 'warning' });
    } finally {
      saving = false;
      if (!events.signal.aborted) paint();
    }
  }
  const ordered = [...catalog].sort((a,b) => Number(Boolean(reviews[b.ids[0]])) - Number(Boolean(reviews[a.ids[0]])));
  let active = 'pending';
  let pageSize = 10;
  const reviewOf = row => reviews[row.ids[0]];
  function matching() {
    return ordered.filter(row => complete.has(row.ids[0]) === (active === 'done'));
  }
  async function copyValue(value) {
    try { await copyText(value); showToast('Скопійовано.', { type: 'success' }); }
    catch { showToast('Не вдалося скопіювати.', { type: 'error' }); }
  }
  function completionCell(row) {
    const id = row.ids[0], review = reviewOf(row);
    return createCheckbox({
      label: row.name, showLabel: false, checked: complete.has(id),
      disabled: loading || saving || !review?.ua || !review?.ru,
      onChange(checked) { void saveCompletion(id, checked); },
    }).element;
  }
  function badge(value) {
    return createBadge({ variant: 'text', value: String(value), wrap: true }).element;
  }
  function xmlCell(row) {
    const group = document.createElement('span');
    group.className = 'pg-catalog-review__links';
    group.append(...row.ids.map(badge));
    return group;
  }
  function nameCell(row) {
    const name = document.createElement('span');
    name.textContent = row.name;
    const review = reviewOf(row);
    const status = !review ? 'Ще не перевірено. Опис не створено.' :
      review.blocked ? 'Потрібна додаткова звірка.' : 'Опис підготовлено.';
    name.title = [row.name, status, review?.reason].filter(Boolean).join('\n');
    return name;
  }
  function linkCell(row, kind) {
    const link = getLink(row, kind);
    if (!link) return '—';
    const element = createLink({ label: kind + (link.confirmed ? '' : ' ?'), href: link.href, newTab: true });
    if (!link.confirmed) {
      element.setAttribute('aria-label', kind + ' (звірити назву перед зміною; відкриється у новій вкладці)');
      element.title = 'Звірити назву перед зміною';
    }
    return element;
  }
  function copyColumn(key, label, actionLabel) {
    return {
      key, label, width: 92, sortable: false, filterable: false,
      render(row) {
        const value = reviewOf(row)?.[key];
        const button = createIconButton({
          label: actionLabel, icon: 'copy', variant: 'mini', tooltip: true,
          onClick: () => void copyValue(value),
        });
        button.disabled = typeof value !== 'string' || !value.trim();
        return button;
      },
    };
  }
  function sourceCell(row) {
    const urls = reviewOf(row)?.sources ?? [];
    if (!urls.length) return '—';
    const group = document.createElement('span');
    group.className = 'pg-catalog-review__links';
    urls.forEach((href, index) => {
      const link = createLink({ label: String(index + 1), href, newTab: true });
      link.setAttribute('aria-label', 'Джерело ' + (index + 1) + ' (відкриється у новій вкладці)');
      group.append(link);
    });
    return group;
  }
  const columns = [
    { key: 'completed', label: 'Виконано', width: 84, sortable: false, filterable: false, mobileSummary: true, render: completionCell },
    { key: 'cards', label: 'Картки', width: 72, sortValue: row => row.ids.length, filterValue: row => row.ids.length, render: row => badge(row.ids.length) },
    { key: 'ids', label: 'XML', width: 132, sortable: false, filterValue: row => row.ids, render: xmlCell },
    { key: 'name', label: 'Назва', primary: true, render: nameCell },
    { key: 'ID', label: 'ID', width: 65, sortable: false, filterable: false, render: row => linkCell(row, 'ID') },
    { key: 'extID', label: 'extID', width: 72, sortable: false, filterable: false, render: row => linkCell(row, 'extID') },
    copyColumn('beforeUa', 'Назва UA', 'Копіювати назву UA'),
    copyColumn('beforeRu', 'Назва RU', 'Копіювати назву RU'),
    copyColumn('ua', 'Опис UA', 'Копіювати опис UA'),
    copyColumn('ru', 'Опис RU', 'Копіювати опис RU'),
    { key: 'sources', label: 'Джерела', width: 110, sortable: false, filterable: false, render: sourceCell },
  ];
  const collections = Object.fromEntries(TABS.map(tab => [tab.id, createCollectionView({
    label: tab.label, columns, getRowId: row => row.ids[0],
    rows: null, pageSize, modes: ['table'],
  })]));
  function paint() {
    if (!loading) collections[active].setRows(matching());
  }
  function syncContext() {
    const collection = collections[active];
    setHeaderActions?.(collection.headerActions);
    setFooterContent(collection.footerContent);
    setPageFabContext?.(createPaginationFabContext({
      getState: collection.getPagination, setPageSize: value => {
        pageSize = value;
        collection.setPageSize(value);
      },
      unit: 'груп', allLabel: 'Усі групи',
    }));
  }
  const tabs = createTabs({
    idPrefix: 'pg-catalog-review', label: 'Перевірка описів', navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: collections[tab.id].element, scroll: 'contained' })),
    onChange(id) {
      active = id;
      const collection = collections[id];
      collection.setPageSize(pageSize);
      collection.setPage(1);
      paint();
      syncContext();
    },
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  setSearchContext(false);
  view?.addEventListener('focus', () => void refreshCompletion(), { signal: events.signal });
  void refreshCompletion();
  return () => {
    events.abort();
    Object.values(collections).forEach(collection => collection.destroy());
    tabs.destroy();
  };
}
