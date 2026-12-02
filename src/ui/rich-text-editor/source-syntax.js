/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SOURCE SYNTAX                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Paint HTML and Markdown source while textarea owns the draft.           ║
 * ║ ЗАЛЕЖНОСТІ: DOM text nodes, ResizeObserver and editor source styles.                 ║
 * ║ ПУБЛІЧНИЙ API: mountSourceSyntax({ main, source }), sourceTokens().                   ║
 * ║ ПРИНЦИП: No markup injection, change to input value, or second editable field.         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

const HTML = /<!--[\s\S]*?(?:-->|$)|<\/?[a-z][-\w:]*(?:[^>"'<]|"[^"]*"|'[^']*')*>|<!doctype\s+[^>]*>|&(?:#x[\da-f]+|#\d+|[a-z]\w*);/gi;
const TAG = /^(<\/?[\w:!-]+)|("[^"]*"|'[^']*')|([^\s=/>]+)(?=\s*=)|([/=<>])/g;
const MARKDOWN = /^(?: {0,3})(?:#{1,6}(?=\s)|(?:[-+*]|\d+[.)])(?=\s)|>+|(?:[-=]{3,}|\x60{3,}|~{3,})[^\n]*)|(\x60+)[^\n]*?\1|!?\[[^\]\n]*\]\([^\n)]*\)|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\s][^*\n]*\*|_[^_\s][^_\n]*_/gm;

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
    appendMatches(parts, value, HTML, (output, [token]) => {
      if (token.startsWith('<!--')) output.push(['comment', token]);
      else if (token.startsWith('&')) output.push(['value', token]);
      else appendMatches(output, token, TAG, (pieces, [part, name, string, attribute]) => {
        pieces.push([name ? 'tag' : string ? 'value' : attribute ? 'attribute' : 'marker', part]);
      });
    });
  } else {
    appendMatches(parts, value, MARKDOWN, (output, [token]) => output.push(['marker', token]));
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
