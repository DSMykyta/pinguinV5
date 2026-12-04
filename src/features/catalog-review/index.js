/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тимчасова двомовна черга аудиту каталогу.
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, Page, Checkbox, BilingualField, Textarea, EmptyState, Pagination, Clipboard.
 * ║ ПУБЛІЧНИЙ API: mount(host, context).
 * ║ ПРИНЦИП: Відмітка виконання належить лише цій черзі; тексти є окремими редакторськими пакетами.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import catalog from './catalog.json';
import reviews from './reviews.json';
import { TABS } from './manifest.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { createPageView } from '../../ui/page/page.js';
import { createCheckbox } from '../../ui/checkbox/checkbox.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createBilingualField } from '../../ui/compound-field/compound-field.js';
import { createEmptyState } from '../../ui/empty-state/empty-state.js';
import { createLink } from '../../ui/link/link.js';
import { createPagination, createPaginationFabContext } from '../../ui/pagination/pagination.js';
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

export function mount(host, { localNavigation, registerLocalTabs, setSearchContext, setFooterContent, setPageFabContext }) {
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
  const pages = Object.fromEntries(TABS.map(tab => {
    const page = createPageView({ title: tab.label, showTitle: false });
    page.element.classList.add('pg-catalog-review__page');
    page.body.classList.add('pg-catalog-review__body');
    return [tab.id, page];
  }));
  let active = 'pending', query = '', controls = [];
  function matching() {
    const needle = query.trim().toLocaleLowerCase('uk');
    return ordered.filter(row => complete.has(row.ids[0]) === (active === 'done') &&
      (!needle || (row.name + ' ' + row.ids.join(' ')).toLocaleLowerCase('uk').includes(needle)));
  }
  const pagination = createPagination({
    total: matching().length, pageSize: 10,
    onChange() {
      paint();
      pages[active].element.parentElement?.scrollTo({ top: 0 });
    },
  });
  const p = text => { const el = document.createElement('p'); el.textContent = text; return el; };
  async function copyValue(value) {
    try { await copyText(value); showToast('Скопійовано.', { type: 'success' }); }
    catch { showToast('Не вдалося скопіювати.', { type: 'error' }); }
  }
  function field(label, value) {
    let input;
    const copy = createIconButton({
      label: 'Копіювати ' + label, icon: 'copy', variant: 'mini', tooltip: true,
      onClick: () => void copyValue(input.getValue()),
    });
    copy.disabled = !value;
    input = createTextarea({ label, value: value || '', readOnly: true, rows: 10, maxRows: 10, trailing: copy, trailingAlign: 'start' });
    controls.push(input);
    return input.element;
  }
  function renderRecord(row) {
    const id = row.ids[0], review = reviews[id];
    const section = document.createElement('section');
    section.className = 'pg-catalog-review__record';
    section.dataset.catalogGroup = id;
    const checkbox = createCheckbox({
      label: row.name, showLabel: false, checked: complete.has(id), disabled: loading || saving || !review?.ua || !review?.ru,
      onChange(checked) { void saveCompletion(id, checked); },
    });
    controls.push(checkbox);
    const header = document.createElement('div');
    header.className = 'pg-catalog-review__header';
    const title = document.createElement('h3');
    title.className = 'pg-page__title';
    const titleLabel = document.createElement('label');
    titleLabel.htmlFor = checkbox.input.id;
    titleLabel.textContent = row.name;
    title.append(titleLabel);
    header.append(checkbox.element, title);
    section.append(header, p('Картки: ' + row.ids.length + ' · XML: ' + row.ids.join(', ')));
    const links = document.createElement('div');
    links.className = 'pg-catalog-review__links';
    for (const kind of ['ID', 'extID']) {
      const link = getLink(row, kind);
      if (link) links.append(createLink({ label: kind + (link.confirmed ? '' : ' (звірити назву перед зміною)'), href: link.href, newTab: true }));
    }
    if (links.childElementCount) section.append(links);
    if (!review) {
      section.append(p('Ще не перевірено. Опис не створено.'));
      return section;
    }
    section.append(p(review.blocked ? (review.ua ? 'Підготовлено чернетку; потрібна додаткова звірка.' : 'Заблоковано: новий опис до перевірки не публікувати.') : 'Опис підготовлено.'), p(review.reason));
    if (review.beforeUa || review.beforeRu) {
      const prefix = createBilingualField({
        label: 'Текст перед назвою',
        labels: { uk: 'UA · Текст перед назвою', ru: 'RU · Текст перед назвою' },
        value: { uk: review.beforeUa ?? '', ru: review.beforeRu ?? '' },
        readOnly: true, translationControls: false,
        leadingAction: {
          icon: 'copy',
          label: language => 'Копіювати ' + (language === 'uk' ? 'UA' : 'RU') + ' · Текст перед назвою',
          onClick: ({ value }) => void copyValue(value),
        },
      });
      controls.push(prefix);
      section.append(prefix.element);
    }
    if (review.ua && review.ru) {
      const descriptions = document.createElement('div');
      descriptions.className = 'pg-catalog-review__descriptions';
      descriptions.append(field('UA · Опис HTML', review.ua), field('RU · Опис HTML', review.ru));
      section.append(descriptions);
    }
    const sources = document.createElement('div');
    sources.className = 'pg-catalog-review__links';
    for (const url of review.sources || []) sources.append(createLink({ label: 'Джерело складу та інструкції', href: url, newTab: true }));
    if (sources.childElementCount) section.append(sources);
    return section;
  }
  function paint() {
    for (const control of controls) control.destroy();
    controls = [];
    const rows = matching();
    pagination.setTotal(rows.length);
    const state = pagination.getState();
    for (const page of Object.values(pages)) page.body.replaceChildren();
    const body = pages[active].body;
    if (!rows.length) {
      const empty = createEmptyState({ message: 'Немає записів' });
      empty.element.classList.add('pg-catalog-review__empty');
      body.append(empty.element);
      controls.push(empty);
      empty.mount();
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const row of rows.slice(state.start, state.end)) fragment.append(renderRecord(row));
    body.append(fragment);
  }
  const tabs = createTabs({
    idPrefix: 'pg-catalog-review', label: 'Перевірка описів', navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: pages[tab.id].element })),
    onChange(id) {
      active = id;
      const firstPage = pagination.getState().page === 1;
      pagination.setPage(1);
      if (firstPage) paint();
      pages[active].element.parentElement?.scrollTo({ top: 0 });
    },
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  setFooterContent(pagination.element);
  setPageFabContext?.(createPaginationFabContext({
    getState: pagination.getState, setPageSize: pagination.setPageSize,
    unit: 'груп', allLabel: 'Усі групи',
  }));
  setSearchContext(false);
  view?.addEventListener('focus', () => void refreshCompletion(), { signal: events.signal });
  void refreshCompletion();
  return () => {
    events.abort();
    controls.forEach(control => control.destroy());
    pagination.destroy();
    tabs.destroy();
  };
}
