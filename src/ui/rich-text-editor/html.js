/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — RICH TEXT HTML BOUNDARY                                                              ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Native DOM allowlist; no npm dependencies or executable user HTML.                     ║
 * ║ ЗАЛЕЖНОСТІ: DOM і локальна перевірка закривальних HTML-тегів.                                     ║
 * ║ ПУБЛІЧНИЙ API: parseSafeHtml(), serializeSafeHtml()                                                 ║
 * ║ ПРИНЦИП: Public API: parseSafeHtml(), serializeSafeHtml().                                          ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { repairHtmlClosingTypos } from './source-syntax.js';

const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h1', 'h2', 'h3',
  'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'hr', 'h4', 'h5', 'h6', 'del', 'strike',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
]);
const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'hr', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption']);
const INLINE_FORMAT_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'del', 'strike']);
const DISCARD_TAGS = new Set([
  'script', 'style', 'iframe', 'frame', 'object', 'embed', 'svg', 'math',
  'template', 'noscript', 'form', 'input', 'button', 'textarea', 'select',
  'video', 'audio', 'source', 'link', 'meta', 'base', 'img',
]);

function safeHref(href) {
  if (!href) return null;
  try {
    const value = new URL(href, document.baseURI);
    return ['https:', 'http:', 'mailto:'].includes(value.protocol) ? href : null;
  } catch {
    return null;
  }
}

function copyDiv(node, into, doc) {
  const children = doc.createDocumentFragment();
  for (const child of node.childNodes) copySafeNode(child, children, doc);
  let paragraph = doc.createElement('p');
  function flush() {
    if (paragraph.children.length || paragraph.textContent.trim()) into.append(paragraph);
    paragraph = doc.createElement('p');
  }
  for (const child of [...children.childNodes]) {
    if (child.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has(child.localName)) {
      flush();
      into.append(child);
    } else {
      paragraph.append(child);
    }
  }
  flush();
}

function copySafeNode(node, into, doc) {
  if (node.nodeType === Node.TEXT_NODE) {
    into.append(doc.createTextNode(node.nodeValue));
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const tag = node.localName?.toLowerCase();
  if (DISCARD_TAGS.has(tag)) return;
  if (tag === 'div') return copyDiv(node, into, doc);
  const target = ALLOWED_TAGS.has(tag) ? doc.createElement(tag) : into;
  if (tag === 'a' && target !== into) {
    const href = safeHref(node.getAttribute('href'));
    if (href) {
      target.setAttribute('href', href);
      target.setAttribute('rel', 'noopener noreferrer');
    }
  }
  if (target !== into && ['ol', 'td', 'th'].includes(tag)) {
    for (const name of tag === 'ol' ? ['start'] : ['colspan', 'rowspan']) {
      const value = node.getAttribute(name);
      if (value && /^\d{1,4}$/.test(value) && Number(value) > 0) target.setAttribute(name, value);
    }
  }
  // Keep task-list meaning without importing executable or interactive inputs.
  if (tag === 'li' && node.firstElementChild?.matches('input[type=checkbox]')) {
    target.append(doc.createTextNode(node.firstElementChild.hasAttribute('checked') ? '[x] ' : '[ ] '));
  }
  for (const child of node.childNodes) copySafeNode(child, target, doc);
  if (target === into) return;
  if (tag === 'li') {
    // The parser may turn a mistyped closing <li> into a new, empty item.
    if (!target.textContent.trim() && !target.querySelector('hr, table, pre')) return;
    // CommonMark loose lists wrap every item in a paragraph. Keep multiple
    // blocks intact, but serialize one paragraph like an ordinary list item.
    const content = [...target.childNodes].filter(child =>
      child.nodeType !== Node.TEXT_NODE || child.textContent.trim());
    if (content.length === 1 && content[0].nodeType === Node.ELEMENT_NODE && content[0].localName === 'p') {
      target.replaceChildren(...content[0].childNodes);
    }
  }
  if (INLINE_FORMAT_TAGS.has(tag) && !target.children.length && !target.textContent.trim()) {
    // Keep whitespace between words while dropping its empty formatting shell.
    into.append(...target.childNodes);
    return;
  }
  into.append(target);
}

function copySafeChildren(source, doc = document) {
  const fragment = doc.createDocumentFragment();
  for (const node of source.childNodes) copySafeNode(node, fragment, doc);
  // Trim only empty paragraphs at the document edges. Keep explicit <br>,
  // internal blank rows, and whitespace belonging to a plain-text selection.
  for (const [edge, step] of [['firstChild', 'nextSibling'], ['lastChild', 'previousSibling']]) {
    let node = fragment[edge];
    while (node) {
      const next = node[step];
      if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
        node = next;
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || node.localName !== 'p' ||
          node.children.length || node.textContent.trim()) break;
      node.remove();
      node = next;
    }
  }
  return fragment;
}

export function parseSafeHtml(html, doc = document) {
  const parsed = new DOMParser().parseFromString(repairHtmlClosingTypos(String(html ?? '')), 'text/html');
  return copySafeChildren(parsed.body, doc);
}

export function serializeSafeHtml(root) {
  const holder = root.ownerDocument.createElement('div');
  holder.append(copySafeChildren(root, root.ownerDocument));
  return holder.innerHTML;
}
