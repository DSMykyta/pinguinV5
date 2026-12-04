/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE MAGIC CLIPBOARD                                 ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Витягає текст і межі колонок із буфера браузера.         ║
 * ║ ЗАЛЕЖНОСТІ: Нативні DOM та ClipboardEvent.                           ║
 * ║ ПУБЛІЧНИЙ API: readMagicClipboard().                                 ║
 * ║ ПРИНЦИП: Вузли джерела залишаються в інертному шаблоні.               ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

const IGNORE = 'script, style, template, noscript, iframe, object, embed, svg, [hidden], [aria-hidden="true"]';
const BLOCK = 'address, article, aside, blockquote, caption, dd, div, dl, dt, footer, h1, h2, h3, h4, h5, h6, header, li, main, p, pre, section, ul, ol';
const ROW = '[role="row"]';
const ROLE_CELL = '[role="cell"], [role="gridcell"], [role="rowheader"], [role="columnheader"]';
const MAX_HTML = 1_000_000;
const MAX_SPAN = 64;

function ignored(element) {
  return element.matches(IGNORE) || element.style?.display === 'none' || element.style?.visibility === 'hidden';
}

function visibleText(parent, { cells = false } = {}) {
  const parts = [];
  function visit(node) {
    if (node.nodeType === 3) {
      parts.push(cells ? node.data.replace(/[\t\r\n]+/g, ' ') : node.data);
      return;
    }
    if (node.nodeType !== 1 || ignored(node)) return;
    if (node.matches('br')) {
      parts.push(cells ? ' ' : '\n');
      return;
    }
    if (!cells && node.matches('table')) {
      parts.push('\n', node.caption && !ignored(node.caption) ? visibleText(node.caption, { cells: true }) + '\n' : '',
        tableText([...node.rows]), '\n\n');
      return;
    }
    if (!cells && node.matches(ROW)) {
      const row = [...node.querySelectorAll(ROLE_CELL)].filter(cell => cell.closest(ROW) === node);
      if (row.length) {
        parts.push('\n', rowCells(row).join('\t'), '\n');
        return;
      }
    }
    const block = node.matches(BLOCK);
    if (block) parts.push(cells ? ' ' : '\n');
    for (const child of node.childNodes) visit(child);
    if (block) parts.push(cells ? ' ' : '\n');
  }
  for (const child of parent.childNodes) visit(child);
  return parts.join('');
}

function rowCells(cells) {
  return cells.filter(cell => !ignored(cell)).map(cell => visibleText(cell, { cells: true }).trim());
}

function tableText(rows) {
  const occupied = [];
  let rowGroup;
  const text = [];
  for (const row of rows) {
    if (ignored(row) || ignored(row.parentElement)) continue;
    if (rowGroup !== row.parentElement) {
      rowGroup = row.parentElement;
      occupied.length = 0;
    }
    const columns = [];
    let column = 0;
    const skipSpans = () => {
      while (occupied[column]?.remaining) {
        const slot = occupied[column];
        columns[column] = column === 0 ? slot.label : '';
        slot.remaining--;
        column++;
      }
    };

    for (const cell of row.cells) {
      if (ignored(cell)) continue;
      skipSpans();
      const value = visibleText(cell, { cells: true }).trim();
      const width = Math.min(cell.colSpan, MAX_SPAN);
      const height = Math.min(cell.rowSpan || rows.length, rows.length);
      for (let offset = 0; offset < width; offset++) {
        const label = offset === 0 ? value : '';
        columns[column] = label;
        occupied[column] = { remaining: height - 1, label };
        column++;
      }
    }
    skipSpans();
    if (columns.some(Boolean)) text.push(columns.join('\t'));
  }
  return text.join('\n');
}

export function readMagicClipboard({ text = '', html = '', document }) {
  const looksLikeMarkup = /^\s*(?:<!doctype html\b|<(?:html|table|div|section|article|p|ol|ul|pre)(?:\s|>))/i.test(text) &&
    /<\/(?:html|table|div|section|article|p|ol|ul|pre)>\s*$/i.test(text);
  const source = looksLikeMarkup ? text : html;
  if (!source || source.length > MAX_HTML) return text;
  const template = document.createElement('template');
  template.innerHTML = source;
  const fragment = template.content;
  if (!looksLikeMarkup && text.trim() && !fragment.querySelector('table, ' + ROW)) return text;
  const extracted = visibleText(fragment).split(/\r\n?|\n/)
    .map(line => !line.trim() ? '' : line.includes('\t') ? line : line.trim())
    .join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
  return extracted || text;
}
