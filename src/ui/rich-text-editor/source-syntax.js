/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SOURCE SYNTAX                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Paint HTML and Markdown source while textarea owns the draft.           ║
 * ║ ЗАЛЕЖНОСТІ: DOM text nodes, ResizeObserver and editor source styles.                 ║
 * ║ ПУБЛІЧНИЙ API: mountSourceSyntax(), sourceTokens(), repairHtmlClosingTypos().                   ║
 * ║ ПРИНЦИП: No markup injection, change to input value, or second editable field.         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

const HTML = /<!--[\s\S]*?(?:-->|$)|<\/?[a-z][-\w:]*(?:[^>"'<]|"[^"]*"|'[^']*')*>|<!doctype\s+[^>]*>|<\/?[a-z][-\w:]*[^<>\r\n]*|&(?:#x[\da-f]+|#\d+|[a-z]\w*);/gi;
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const OPTIONAL_BEFORE = {
  head: new Set(['body']),
  li: new Set(['li']),
  dt: new Set(['dt', 'dd']), dd: new Set(['dt', 'dd']),
  rt: new Set(['rt', 'rp']), rp: new Set(['rt', 'rp']),
  option: new Set(['option', 'optgroup', 'hr']), optgroup: new Set(['optgroup', 'hr']),
  p: new Set(['address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption',
    'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main',
    'menu', 'nav', 'ol', 'p', 'pre', 'search', 'section', 'table', 'ul']),
  colgroup: new Set(['colgroup', 'thead', 'tbody', 'tfoot', 'tr']),
  thead: new Set(['tbody', 'tfoot']), tbody: new Set(['tbody', 'tfoot']),
  tr: new Set(['tr', 'tbody', 'tfoot', 'thead']),
  td: new Set(['td', 'th', 'tr', 'tbody', 'tfoot', 'thead']),
  th: new Set(['td', 'th', 'tr', 'tbody', 'tfoot', 'thead']),
};
const OPTIONAL_AT_END = new Set(['html', 'head', 'body', 'li', 'dd', 'rt', 'rp', 'optgroup', 'option', 'colgroup',
  'tbody', 'tfoot', 'tr', 'td', 'th']);
const EXPLICIT_P_END_PARENTS = new Set(['a', 'audio', 'del', 'ins', 'map', 'noscript', 'video']);

function canOmitEnd({ name, foreign }, parent) {
  if (foreign) return false;
  if (name === 'p') return !EXPLICIT_P_END_PARENTS.has(parent) && !parent?.includes('-');
  return OPTIONAL_AT_END.has(name);
}

const TAG_START = /^<(\/?)([a-z][-\w:]*)(?=[\s/>]|$)/i;
const PHRASING_OR_HEADING = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'del', 'strike', 'code',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function isClosingTypo(source, match, next, stack, name) {
  const open = stack.at(-1);
  if (!open || open.foreign || open.name !== name || !/^<[a-z][-\w:]*\s*>$/i.test(match[0])) return false;
  const lineStart = source.lastIndexOf('\n', match.index - 1) + 1;
  if (!source.slice(Math.max(open.end, lineStart), match.index).trim()) return false;
  if (source.slice(match.index + match[0].length, next?.index ?? source.length).trim()) return false;
  if (!next) return true;
  const following = TAG_START.exec(next[0]);
  if (!following || !next[0].endsWith('>')) return false;
  const nextName = following[2].toLowerCase();
  if (following[1]) {
    // A same-name explicit ending may intentionally close a nested element.
    return nextName !== name && stack.some(entry => entry.name === nextName);
  }
  return Object.hasOwn(OPTIONAL_BEFORE, name) && OPTIONAL_BEFORE[name].has(nextName) ||
    PHRASING_OR_HEADING.has(name) && OPTIONAL_BEFORE.p.has(nextName);
}

function htmlDiagnostics(matches, source) {
  const invalid = new Set(), raw = new Set(), stack = [], repairs = [];
  function markUnclosed(entry, end, impliedByNextTag = false) {
    // A same-line opener at the end of text often means the slash was missed.
    // Only flag it when it would create an empty implicit sibling.
    if (!impliedByNextTag && !canOmitEnd(entry, stack.at(-1)?.name) ||
        entry.possibleClosingTypo && !source.slice(entry.end, end).trim()) invalid.add(entry.index);
  }
  for (const [index, match] of matches.entries()) {
    const [text] = match;
    const tag = TAG_START.exec(text);
    const current = stack.at(-1);
    const name = tag?.[2].toLowerCase();
    if (current && !current.foreign && RAW.has(current.name) && !(tag?.[1] && name === current.name)) {
      raw.add(match.index);
      continue;
    }
    if (text.startsWith('<!--')) {
      if (!text.endsWith('-->')) invalid.add(match.index);
      continue;
    }
    if (!tag) continue;
    if (!text.endsWith('>')) { invalid.add(match.index); continue; }
    if (tag[1]) {
      const opener = stack.findLastIndex(entry => entry.name === name);
      if (opener === -1) {
        invalid.add(match.index);
        continue;
      }
      while (stack.length - 1 > opener) {
        const unclosed = stack.pop();
        markUnclosed(unclosed, match.index);
      }
      stack.pop();
      continue;
    }
    if (isClosingTypo(source, match, matches[index + 1], stack, name)) {
      invalid.add(match.index);
      repairs.push({ start: match.index, end: match.index + text.length, name });
      stack.pop();
      continue;
    }
    let possibleClosingTypo = false;
    while (stack.length && !stack.at(-1).foreign &&
        Object.hasOwn(OPTIONAL_BEFORE, stack.at(-1).name) && OPTIONAL_BEFORE[stack.at(-1).name].has(name)) {
      const previous = stack.pop();
      markUnclosed(previous, match.index, true);
      if ((name === 'p' || name === 'li') && previous.name === name) {
        const lineStart = source.lastIndexOf('\n', match.index - 1) + 1;
        possibleClosingTypo = Boolean(source.slice(Math.max(previous.end, lineStart), match.index).trim());
      }
    }
    const foreign = name === 'svg' || name === 'math' || Boolean(stack.at(-1)?.foreign);
    if (foreign && /\/\s*>$/.test(text) || !foreign && VOID.has(name)) continue;
    if (!foreign && /\/\s*>$/.test(text)) invalid.add(match.index);
    stack.push({ name, foreign, index: match.index, end: match.index + text.length, possibleClosingTypo });
  }
  while (stack.length) {
    const unclosed = stack.pop();
    markUnclosed(unclosed, source.length);
  }
  return { invalid, raw, repairs };
}
const TAG = /^(<\/?[\w:!-]+)|("[^"]*"|'[^']*')|([^\s=/>]+)(?=\s*=)|([/=<>])/g;
const MARKDOWN = /^(?: {0,3})(?:#{1,6}(?=\s)|(?:[-+*]|\d+[.)])(?=\s)|>+|(?:[-=]{3,}|\x60{3,}|~{3,})[^\n]*)|(\x60+)[^\n]*?\1|!?\[[^\]\n]*\]\([^\n)]*\)|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\s][^*\n]*\*|_[^_\s][^_\n]*_/gm;

// Used only when applying or exporting raw HTML, never to rewrite the draft.
export function repairHtmlClosingTypos(value) {
  if (!/\S[ \t]*<[a-z][-\w:]*\s*>(?:\s*<|\s*$)/i.test(value)) return value;
  const { repairs } = htmlDiagnostics([...value.matchAll(HTML)], value);
  if (!repairs.length) return value;
  let normalized = '', offset = 0;
  for (const { start, end, name } of repairs) {
    normalized += value.slice(offset, start) + '</' + name + '>';
    offset = end;
  }
  return normalized + value.slice(offset);
}

function appendMatches(parts, value, expression, render) {
  let index = 0;
  for (const match of value.matchAll(expression)) {
    if (match.index > index) parts.push([null, value.slice(index, match.index)]);
    render(parts, match);
    index = match.index + match[0].length;
  }
  if (index < value.length) parts.push([null, value.slice(index)]);
}

export function sourceTokens(value, format) {
  const parts = [];
  if (format === 'html') {
    const { invalid, raw } = htmlDiagnostics([...value.matchAll(HTML)], value);
    appendMatches(parts, value, HTML, (output, match) => {
      const [token] = match;
      if (raw.has(match.index)) output.push([null, token]);
      else if (invalid.has(match.index)) output.push(['error', token]);
      else if (token.startsWith('<!--')) output.push(['comment', token]);
      else if (token.startsWith('&')) output.push(['value', token]);
      else appendMatches(output, token, TAG, (pieces, [part, name, string, attribute]) => {
        pieces.push([name || part === '>' || part === '/' ? 'tag' : string ? 'value' : attribute ? 'attribute' : 'marker', part]);
      });
    });
  } else {
    appendMatches(parts, value, MARKDOWN, (output, [token, backticks]) => {
      const emphasis = /^(\*\*|__|~~|\*|_)(.+)\1$/.exec(token);
      const link = /^(!?\[)([^\]\n]*)(\]\()([^\n)]*)(\))$/.exec(token);
      const fence = /^(\s*(?:\x60{3,}|~{3,}))([^\n]*)$/.exec(token);
      if (backticks) {
        output.push(['marker', backticks], [null, token.slice(backticks.length, -backticks.length)], ['marker', backticks]);
      } else if (emphasis) {
        output.push(['marker', emphasis[1]], [null, emphasis[2]], ['marker', emphasis[1]]);
      } else if (link) {
        output.push(['marker', link[1]], [null, link[2]], ['marker', link[3]], [null, link[4]], ['marker', link[5]]);
      } else if (fence) {
        output.push(['marker', fence[1]], [null, fence[2]]);
      } else output.push(['marker', token]);
    });
  }
  return parts;
}

export function mountSourceSyntax({ main, source }) {
  const doc = source.ownerDocument;
  const view = doc.defaultView;
  const mirror = doc.createElement('div');
  mirror.className = 'pg-rich-text-editor__syntax';
  mirror.setAttribute('aria-hidden', 'true');
  mirror.hidden = true;
  main.insertBefore(mirror, source);
  const controller = new AbortController();
  const contrast = view.matchMedia('(forced-colors: active)');
  let latestFormat = 'editor';
  let paintedValue = null, paintedFormat = null;
  let frame = 0;

  function syncScroll() {
    mirror.scrollTop = source.scrollTop;
    mirror.scrollLeft = source.scrollLeft;
  }

  function syncLayout() {
    if (mirror.hidden) return;
    const style = view.getComputedStyle(source);
    for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'padding', 'tabSize', 'whiteSpace',
      'overflowWrap', 'wordBreak', 'direction', 'textAlign', 'textIndent']) mirror.style[key] = style[key];
    Object.assign(mirror.style, { top: source.offsetTop + 'px', left: source.offsetLeft + 'px',
      width: source.clientWidth + 'px', height: source.clientHeight + 'px' });
    syncScroll();
  }

  function paint() {
    frame = 0;
    const value = source.value;
    const enabled = !contrast.matches && ['html', 'markdown'].includes(latestFormat) && value.length <= 65_536;
    if (!enabled) {
      mirror.hidden = true;
      delete main.dataset.pgSyntaxPaint;
      return;
    }
    mirror.hidden = false;
    main.dataset.pgSyntaxPaint = 'true';
    if (value !== paintedValue || latestFormat !== paintedFormat) {
      const fragment = doc.createDocumentFragment();
      for (const [kind, text] of sourceTokens(value, latestFormat)) {
        if (!kind) { fragment.append(doc.createTextNode(text)); continue; }
        const span = doc.createElement('span');
        span.dataset.pgSyntaxToken = kind;
        span.textContent = text;
        fragment.append(span);
      }
      // The native textarea reserves the final empty line after a line break.
      if (value.endsWith('\n')) fragment.append(doc.createTextNode('\n'));
      mirror.replaceChildren(fragment);
      paintedValue = value;
      paintedFormat = latestFormat;
    }
    syncLayout();
  }

  function refresh(format = latestFormat) {
    latestFormat = format;
    if (format === 'editor') {
      if (frame) view.cancelAnimationFrame(frame);
      paint();
    } else if (!frame) frame = view.requestAnimationFrame(paint);
  }

  const { signal } = controller;
  source.addEventListener('scroll', syncScroll, { signal });
  contrast.addEventListener('change', () => refresh(), { signal });
  const observer = new view.ResizeObserver(syncLayout);
  observer.observe(source);
  return { refresh, dispose() {
    controller.abort();
    observer.disconnect();
    if (frame) view.cancelAnimationFrame(frame);
    mirror.remove();
    delete main.dataset.pgSyntaxPaint;
  } };
}
