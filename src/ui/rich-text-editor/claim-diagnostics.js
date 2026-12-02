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

import { createDisclosure } from '../disclosure/disclosure.js';
import { createBadge } from '../badge/badge.js';
import { positionPopup } from '../position/position-popup.js';
import { createTooltipSurface } from '../tooltip/tooltip.js';
import './claim-diagnostics.css';

const BLOCKS = new Set(['ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'CAPTION', 'DD', 'DIV', 'DL',
  'DT', 'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER',
  'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);
const levels = Object.freeze({
  prohibited: { heading: 'Заборонено', label: 'Заборонене твердження', tone: 'danger' },
  review: { heading: 'Потребує перевірки', label: 'Потребує перевірки', tone: 'warning' },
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

export function mountClaimDiagnostics({ editor, results, scan } = {}) {
  if (!editor?.input || !results || typeof scan !== 'function') throw new TypeError('Invalid claim diagnostics host');
  const doc = results.ownerDocument;
  const view = doc.defaultView;
  const key = {};
  const controller = new AbortController();
  const status = doc.createElement('p');
  status.className = 'pg-claim-diagnostics__status';
  status.setAttribute('role', 'status');
  const sections = Object.entries(levels).map(([level, { heading }]) => {
    const list = doc.createElement('div');
    list.className = 'pg-aside__list pg-claim-diagnostics__actions';
    const disclosure = createDisclosure({ label: heading, content: list });
    disclosure.element.hidden = true;
    return { level, list, disclosure };
  });
  results.classList.add('pg-claim-diagnostics');
  results.replaceChildren(status, ...sections.map(section => section.disclosure.element));
  let findings = [], groups = new Map(), revision = '', selected = null;
  let tooltip = null, activeRect = null, hitRects = null, hoverFrame = 0;

  function hideTooltip() {
    if (hoverFrame) view.cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    if (tooltip?.matches(':popover-open')) tooltip.hidePopover();
    tooltip?.remove();
    tooltip = null;
    activeRect = null;
  }

  function resetTooltip() {
    hitRects = null;
    hideTooltip();
  }

  function showTooltip(entry) {
    if (entry === activeRect) return;
    hideTooltip();
    activeRect = entry;
    const { hit, rect } = entry;
    tooltip = createTooltipSurface({ doc, text: '' });
    tooltip.dataset.pgClaimTooltip = '';
    const heading = doc.createElement('strong');
    heading.textContent = levels[hit.level].label;
    const explanation = doc.createElement('div');
    explanation.textContent = hit.reason || 'Звірте формулювання з відповідним правилом.';
    tooltip.append(heading, explanation);
    (editor.input.closest('dialog:modal') ?? doc.body).append(tooltip);
    if (typeof tooltip.showPopover === 'function') {
      tooltip.setAttribute('popover', 'manual');
      tooltip.showPopover();
    }
    tooltip.style.width = 'max-content';
    positionPopup({ anchorRect: rect, popup: tooltip, matchWidth: false,
      minWidth: 0, maxWidth: 500, preferredWidth: tooltip.offsetWidth, gap: 6 });
    tooltip.classList.add('pg-tooltip--visible');
  }

  function trackHighlight({ clientX: x, clientY: y, pointerType }) {
    if (pointerType === 'touch' || !findings.length || editor.getMode() !== 'editor') return;
    if (hoverFrame) view.cancelAnimationFrame(hoverFrame);
    hoverFrame = view.requestAnimationFrame(() => {
      hoverFrame = 0;
      if (!editor.input.isConnected || editor.input.closest('[hidden],[inert]')) return resetTooltip();
      hitRects ??= findings.flatMap(hit => [...(hit.range?.getClientRects() ?? [])]
        .filter(rect => rect.width && rect.height).map(rect => ({ hit, rect })));
      const entry = hitRects.find(({ rect }) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
      if (entry) showTooltip(entry);
      else hideTooltip();
    });
  }

  const { signal } = controller;
  const layout = new view.ResizeObserver(resetTooltip);
  layout.observe(editor.input);
  editor.input.addEventListener('pointermove', trackHighlight, { signal });
  editor.input.addEventListener('pointerleave', hideTooltip, { signal });
  editor.input.addEventListener('input', resetTooltip, { signal });
  view.addEventListener('scroll', resetTooltip, { capture: true, signal });
  view.addEventListener('resize', resetTooltip, { signal });
  doc.addEventListener('pg:modal-change', resetTooltip, { signal });
  doc.addEventListener('keydown', event => { if (event.key === 'Escape') hideTooltip(); }, { signal });

  function refresh() {
    if (controller.signal.aborted) return;
    resetTooltip();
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
      : findings.length ? ''
      : blocks.length ? 'Збігів із правилами не знайдено. Склад і етикетку ця перевірка не оцінює.' : 'Вставте або введіть опис для перевірки.';
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
    const signature = JSON.stringify([...groups].map(([id, hits]) => [
      id, hits[0].level, hits.length, hits[0].matchedText, hits[0].reason, hits[0].sourceUrl, hits[0].sourceRef,
    ]));
    if (signature === revision) return;
    revision = signature;
    selected = null;
    for (const { level, list, disclosure } of sections) {
      const buttons = [];
      for (const [id, hits] of groups) {
        const hit = hits[0];
        if (hit.level !== level) continue;
        const button = doc.createElement('button');
        button.type = 'button';
        button.className = 'pg-button pg-button--list-item';
        button.dataset.pgAlign = 'start';
        button.dataset.pgHover = 'none';
        button.dataset.pgClaimGroup = id;
        button.setAttribute('aria-label', levels[level].label + ': ' + hit.matchedText + ' · ' + hits.length);
        button.append(createBadge({
          variant: 'text', tone: levels[level].tone, wrap: true, decorative: true,
          value: hit.matchedText + ' · ' + hits.length,
        }).element);
        buttons.push(button);
      }
      list.replaceChildren(...buttons);
      disclosure.setCount(buttons.length);
      disclosure.element.hidden = buttons.length === 0;
    }
  }

  results.addEventListener('click', event => {
    const button = event.target.closest?.('[data-pg-claim-group]');
    if (!button || !results.contains(button)) return;
    const id = button.dataset.pgClaimGroup;
    if (!groups.has(id)) return;
    const step = selected?.id === id ? selected.step + 1 : 0;
    if (editor.getMode() !== 'editor' && !editor.setMode('editor')) return;
    refresh();
    const current = groups.get(id);
    const hit = current?.[step % current.length];
    if (!hit?.range) return;
    selected = { id, step };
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
      layout.disconnect();
      resetTooltip();
      sections.forEach(({ disclosure }) => disclosure.destroy());
      paint(doc, key, []);
      results.replaceChildren();
      results.classList.remove('pg-claim-diagnostics');
      findings = [];
      groups.clear();
    },
  });
}
