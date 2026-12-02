/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM DIAGNOSTICS                                         ║
 * ╠═══════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Підсвітка тверджень і переходи до їхніх збігів у редакторі.     ║
 * ║ ЗАЛЕЖНОСТІ: DOM Range, CSS Custom Highlight API, Badge, Button.            ║
 * ║ ПУБЛІЧНИЙ API: mountClaimDiagnostics({ editor, results, scan }).           ║
 * ║ ПРИНЦИП: Діагностика не змінює вміст, історію чи експорт редактора.          ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

import { createBadge } from '../badge/badge.js';
import './claim-diagnostics.css';

const BLOCKS = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'CAPTION', 'DD', 'DIV', 'DL',
  'DT', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER',
  'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);
const levels = Object.freeze({
  prohibited: { label: 'Заборонене твердження', tone: 'danger' },
  review: { label: 'Потребує перевірки', tone: 'warning' },
  internal: { label: 'Редакційне правило', tone: 'info' },
});
const registries = new WeakMap();

function visibleBlocks(root) {
  const blocks = [];
  let text = '', parts = [];
  function flush() {
    if (text.trim()) blocks.push({ text, parts });
    text = '';
    parts = [];
  }
  function visit(parent) {
    for (const node of parent.childNodes) {
      if (node.nodeType === 3) {
        const value = node.data;
        if (value) parts.push({ node, start: text.length, end: text.length + value.length });
        text += value;
      } else if (node.nodeType === 1 && !node.hidden && !SKIP.has(node.tagName)) {
        if (node.tagName === 'BR') {
          flush();
          continue;
        }
        const block = BLOCKS.has(node.tagName);
        if (block) flush();
        visit(node);
        if (block) flush();
      }
    }
  }
  visit(root);
  flush();
  return blocks;
}

function toRange(doc, parts, start, end) {
  const a = parts.find(part => start >= part.start && start < part.end);
  const b = parts.find(part => end > part.start && end <= part.end);
  if (!a || !b) return null;
  const range = doc.createRange();
  range.setStart(a.node, start - a.start);
  range.setEnd(b.node, end - b.start);
  return range;
}

function paint(doc, key, findings) {
  const view = doc.defaultView;
  if (!view?.CSS?.highlights || typeof view.Highlight !== 'function') return;
  let editors = registries.get(doc);
  if (!editors) registries.set(doc, editors = new Map());
  if (findings.length) editors.set(key, findings);
  else editors.delete(key);
  for (const level of Object.keys(levels)) {
    const ranges = [];
    for (const hits of editors.values()) {
      for (const hit of hits) if (hit.level === level && hit.range) ranges.push(hit.range);
    }
    const name = 'pg-claims-' + level;
    if (ranges.length) {
      const highlight = new view.Highlight();
      for (const range of ranges) highlight.add(range);
      view.CSS.highlights.set(name, highlight);
    } else view.CSS.highlights.delete(name);
  }
}

function sourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch { return ''; }
}

export function mountClaimDiagnostics({ editor, results, scan } = {}) {
  if (!editor?.input || !results || typeof scan !== 'function') throw new TypeError('Invalid claim diagnostics host');
  const doc = results.ownerDocument;
  const key = {};
  const controller = new AbortController();
  const status = doc.createElement('p');
  status.className = 'pg-claim-diagnostics__status';
  status.setAttribute('role', 'status');
  const list = doc.createElement('div');
  list.className = 'pg-claim-diagnostics__actions';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', 'Знайдені твердження');
  list.hidden = true;
  const detail = doc.createElement('div');
  detail.className = 'pg-claim-diagnostics__detail';
  detail.hidden = true;
  results.classList.add('pg-claim-diagnostics');
  results.replaceChildren(status, list, detail);
  let findings = [], groups = new Map(), revision = '', selected = null;

  function updateDetail(hit) {
    const title = doc.createElement('strong');
    title.textContent = levels[hit.level].label + ': «' + hit.matchedText + '»';
    const explanation = doc.createElement('p');
    explanation.textContent = hit.reason || 'Звірте формулювання з відповідним правилом.';
    detail.replaceChildren(title, explanation);
    const href = sourceUrl(hit.sourceUrl);
    if (href) {
      const link = doc.createElement('a');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = hit.sourceRef || 'Джерело правила';
      detail.append(link);
    }
    detail.hidden = false;
  }

  function refresh() {
    if (controller.signal.aborted) return;
    const visual = editor.getMode() === 'editor';
    let content = editor.input;
    if (!visual) {
      const template = doc.createElement('template');
      template.innerHTML = editor.getHTML(); // Editor API returns sanitized markup.
      content = template.content;
    }
    const blocks = visibleBlocks(content);
    findings = [];
    let scanError = false;
    for (const block of blocks) {
      let hits;
      try {
        hits = scan(block.text);
      } catch {
        scanError = true;
        findings = [];
        break;
      }
      for (const hit of hits) {
        if (!Object.hasOwn(levels, hit.level) || !Number.isInteger(hit.start) ||
            !Number.isInteger(hit.end) || hit.start < 0 || hit.end <= hit.start || hit.end > block.text.length) continue;
        findings.push({
          ...hit,
          matchedText: block.text.slice(hit.start, hit.end),
          range: visual ? toRange(doc, block.parts, hit.start, hit.end) : null,
        });
      }
    }
    paint(doc, key, findings);
    groups = new Map();
    for (const hit of findings) {
      const id = String(hit.ruleId);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(hit);
    }
    const message = scanError ? 'Не вдалося перевірити весь текст. Перевірте коротші фрагменти окремо.'
      : findings.length ? 'Потенційні збіги: ' + findings.length
      : blocks.length ? 'Збігів з активними правилами не знайдено.' : 'Вставте або введіть опис для перевірки.';
    if (status.textContent !== message) status.textContent = message;
    const signature = JSON.stringify([...groups].map(([id, hits]) => [
      id, hits[0].level, hits.length, hits[0].matchedText, hits[0].reason, hits[0].sourceUrl, hits[0].sourceRef,
    ]));
    if (signature === revision) return;
    revision = signature;
    selected = null;
    detail.hidden = true;
    let index = 0;
    const buttons = [...groups.values()].map(hits => {
      const hit = hits[0];
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'pg-button pg-button--compact';
      button.dataset.pgClaimGroup = String(index++);
      button.setAttribute('aria-label', levels[hit.level].label + ': ' + hit.matchedText + ' · ' + hits.length);
      button.append(createBadge({
        variant: 'text', tone: levels[hit.level].tone, wrap: true, decorative: true,
        value: hit.matchedText + ' · ' + hits.length,
      }).element);
      return button;
    });
    list.replaceChildren(...buttons);
    list.hidden = buttons.length === 0;
  }

  list.addEventListener('click', event => {
    const button = event.target.closest?.('[data-pg-claim-group]');
    if (!button || !list.contains(button)) return;
    const id = [...groups.keys()][Number(button.dataset.pgClaimGroup)];
    if (id === undefined) return;
    const step = selected?.id === id ? selected.step + 1 : 0;
    if (editor.getMode() !== 'editor' && !editor.setMode('editor')) return;
    refresh();
    const current = groups.get(id);
    const hit = current?.[step % current.length];
    if (!hit?.range) return;
    selected = { id, step };
    updateDetail(hit);
    // Selection changes only on an explicit request to jump to a finding.
    editor.input.focus({ preventScroll: true });
    const selection = doc.defaultView?.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(hit.range);
    const rect = hit.range.getBoundingClientRect();
    const hostRect = editor.input.getBoundingClientRect();
    if (rect.top < hostRect.top || rect.bottom > hostRect.bottom) {
      editor.input.scrollTop += rect.top - hostRect.top - (hostRect.height - rect.height) / 2;
    }
    if (rect.top < 0 || rect.bottom > (doc.defaultView?.innerHeight ?? Infinity)) {
      hit.range.startContainer.parentElement?.scrollIntoView({ block: 'nearest' });
    }
  }, { signal: controller.signal });

  return Object.freeze({
    refresh,
    getMatches: () => findings.map(({ range, ...hit }) => hit),
    destroy() {
      controller.abort();
      paint(doc, key, []);
      results.replaceChildren();
      results.classList.remove('pg-claim-diagnostics');
      findings = [];
      groups.clear();
    },
  });
}
