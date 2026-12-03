/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тимчасова двомовна черга аудиту каталогу.
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, Page, Checkbox, Textarea, Link, Pagination, Clipboard, Preferences.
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
import { createLink } from '../../ui/link/link.js';
import { createPagination } from '../../ui/pagination/pagination.js';
import { createIconButton } from '../../ui/button/button.js';
import { copyText } from '../../core/clipboard.js';
import { showToast } from '../../ui/toast/toast.js';
import { loadStoredValue, saveStoredValue } from '../../core/preferences.js';

const KEY = 'pg:v1:catalog-review:completed';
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

export function mount(host, { localNavigation, registerLocalTabs, setSearchContext, setFooterContent }) {
  let storage;
  try { storage = host.ownerDocument.defaultView.localStorage; } catch { storage = null; }
  const stored = loadStoredValue(storage, KEY, []);
  const complete = new Set(Array.isArray(stored) ? stored.filter(id => typeof id === 'string' && reviews[id]) : []);
  const ordered = [...catalog].sort((a,b) => Number(Boolean(reviews[b.ids[0]])) - Number(Boolean(reviews[a.ids[0]])));
  const pages = Object.fromEntries(TABS.map(tab => [tab.id, createPageView({ title: tab.label })]));
  let active = 'pending', query = '', controls = [];
  function matching() {
    const needle = query.trim().toLocaleLowerCase('uk');
    return ordered.filter(row => complete.has(row.ids[0]) === (active === 'done') &&
      (!needle || (row.name + ' ' + row.ids.join(' ')).toLocaleLowerCase('uk').includes(needle)));
  }
  const pagination = createPagination({ total: matching().length, pageSize: 5, sizes: [5], onChange: paint });
  const p = text => { const el = document.createElement('p'); el.textContent = text; return el; };
  function field(label, value) {
    let input;
    const copy = createIconButton({
      label: 'Копіювати ' + label, icon: 'copy', variant: 'mini', tooltip: true,
      onClick: async () => {
        try { await copyText(input.getValue()); showToast('Скопійовано.', { type: 'success' }); }
        catch { showToast('Не вдалося скопіювати.', { type: 'error' }); }
      },
    });
    copy.disabled = !value;
    input = createTextarea({ label, value: value || '', readOnly: true, rows: 2, maxRows: 10, trailing: copy });
    controls.push(input);
    return input.element;
  }
  function renderRecord(row) {
    const id = row.ids[0], review = reviews[id];
    const section = document.createElement('section');
    section.className = 'pg-page__body';
    section.dataset.catalogGroup = id;
    const checkbox = createCheckbox({
      label: row.name, checked: complete.has(id), disabled: !review?.ua || !review?.ru,
      onChange(checked) {
        if (checked) complete.add(id); else complete.delete(id);
        if (!saveStoredValue(storage, KEY, [...complete])) showToast('Поточний статус не збережено у браузері.', { type: 'warning' });
        paint();
      },
    });
    controls.push(checkbox);
    section.append(checkbox.element, p('Картки: ' + row.ids.length + ' · XML: ' + row.ids.join(', ')));
    for (const kind of ['ID', 'extID']) {
      const link = getLink(row, kind);
      if (link) section.append(createLink({ label: kind + (link.confirmed ? '' : ' (звірити назву перед зміною)'), href: link.href, newTab: true }), document.createTextNode(' '));
    }
    if (!review) {
      section.append(p('Ще не перевірено. Опис не створено.'));
      return section;
    }
    section.append(p(review.blocked ? (review.ua ? 'Підготовлено чернетку; потрібна додаткова звірка.' : 'Заблоковано: новий опис до перевірки не публікувати.') : 'Опис підготовлено.'), p(review.reason));
    if (review.beforeUa || review.beforeRu) {
      section.append(field('UA · Текст перед назвою', review.beforeUa), field('RU · Текст перед назвою', review.beforeRu));
    }
    if (review.ua && review.ru) section.append(field('UA · Опис HTML', review.ua), field('RU · Опис HTML', review.ru));
    for (const url of review.sources || []) section.append(createLink({ label: 'Джерело складу та інструкції', href: url, newTab: true }), document.createTextNode(' '));
    return section;
  }
  function paint() {
    for (const control of controls) control.destroy();
    controls = [];
    const rows = matching();
    pagination.setTotal(rows.length);
    const state = pagination.getState();
    const body = pages[active].body;
    body.replaceChildren(p('Груп: ' + catalog.length + ' · Перевірено: ' + Object.keys(reviews).length + ' · Написано пар описів: ' + Object.values(reviews).filter(item => item.ua && item.ru).length + ' · Виконано вручну: ' + complete.size));
    if (!rows.length) body.append(p('Немає записів.'));
    for (const row of rows.slice(state.start, state.end)) body.append(renderRecord(row));
  }
  const tabs = createTabs({
    idPrefix: 'pg-catalog-review', label: 'Перевірка описів', navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: pages[tab.id].element })),
    onChange(id) {
      active = id;
      pagination.setPage(1);
      paint();
    },
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  setFooterContent(pagination.element);
  setSearchContext(false);
  return () => {
    controls.forEach(control => control.destroy());
    pagination.destroy();
    tabs.destroy();
  };
}
