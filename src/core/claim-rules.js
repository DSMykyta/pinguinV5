/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM RULES                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Зіставляє правила вичитки з видимим текстом опису.                                      ║
 * ║ ЗАЛЕЖНОСТІ: Без DOM, мережі та зовнішніх залежностей.                                               ║
 * ║ ПУБЛІЧНИЙ API: parseClaimRules(), scanClaimText().                                                  ║
 * ║ ПРИНЦИП: Скінченні шаблони з таблиці, точні діапазони в початковому тексті.                          ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const HEADERS = ['rule_id', 'level', 'kind', 'language', 'pattern', 'exclude',
  'reason', 'source_url', 'source_ref', 'enabled'];
const SEVERITY = new Map([['prohibited', 3], ['review', 2], ['internal', 1]]);
const WORD = /\p{N}+(?:[.,]\p{N}+)?(?![\p{L}\p{M}\p{N}])|[\p{L}\p{M}\p{N}]+(?:['’ʼ‘][\p{L}\p{M}\p{N}]+)*|%/gu;
const SENTENCE_END = /[.!?;…\r\n\u2028\u2029]/u;
const MAX_GAP = 4;
const MAX_PATTERNS = 10000;
const MAX_TOKENS = 30000;
const MAX_INPUT = 200000;
const MAX_MATCHES = 8000;
const MAX_CHECKS = 2500000;
const cache = new WeakMap();

const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[’ʼ‘]/gu, "'");
function tokenize(text) {
  const tokens = [];
  let sentence = 0, previousEnd = 0;
  for (const item of text.matchAll(WORD)) {
    const separator = text.slice(previousEnd, item.index);
    if (SENTENCE_END.test(separator)) sentence++;
    const end = item.index + item[0].length;
    tokens.push({ word: normalize(item[0]), start: item.index, end, sentence });
    previousEnd = end;
    if (tokens.length > MAX_TOKENS) throw new RangeError('Забагато слів для перевірки за один раз');
  }
  return tokens;
}

function alternatives(cell) {
  return [...new Set(cell.split('|').map(part => part.trim()).filter(Boolean))];
}

function compile(text, kind, label) {
  const source = text.replace(/…/gu, '...');
  const terms = [];
  const marker = kind === 'template' ? /\.\.\.|#|\p{N}+(?:[.,]\p{N}+)?(?![\p{L}\p{M}\p{N}])|[\p{L}\p{M}\p{N}]+(?:['’ʼ‘][\p{L}\p{M}\p{N}]+)*\*?|%/gu : WORD;
  let previousEnd = 0;
  for (const item of source.matchAll(marker)) {
    const value = item[0];
    const separation = source.slice(previousEnd, item.index);
    if (kind === 'template' && /[^\s\p{Pd},:]/u.test(separation)) {
      throw new TypeError('Некоректний шаблон правила ' + label);
    }
    previousEnd = item.index + value.length;
    if (value === '...') terms.push({ type: 'gap' });
    else if (value === '#') terms.push({ type: 'number' });
    else if (kind === 'template' && value.endsWith('*')) {
      const word = normalize(value.slice(0, -1));
      if (Array.from(word).length < 3) throw new TypeError('Короткий префікс у правилі ' + label);
      terms.push({ type: 'prefix', word });
    } else terms.push({ type: 'word', word: normalize(value) });
  }

  const gaps = terms.filter(term => term.type === 'gap').length;
  if (!terms.length || terms.length > 30 || gaps > 2 ||
      ['gap', 'number'].includes(terms[0].type) || terms.at(-1).type === 'gap' ||
      terms.some((term, i) => term.type === 'gap' && terms[i - 1]?.type === 'gap') ||
      (kind === 'template' && /[^\s\p{Pd},:]/u.test(source.slice(previousEnd)))) {
    throw new TypeError('Некоректний шаблон правила ' + label);
  }
  return terms;
}

function checkedUrl(url, id) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error();
    return parsed.href;
  } catch {
    throw new TypeError('Некоректне HTTPS-джерело у правилі ' + id);
  }
}

function buildIndex(rules) {
  const exact = new Map(), prefix = new Map();
  let total = 0;
  for (const rule of rules) {
    for (const terms of rule.patterns) {
      if (++total > MAX_PATTERNS) throw new RangeError('Забагато шаблонів правил');
      const first = terms[0], index = first.type === 'prefix' ? prefix : exact;
      const key = first.type === 'prefix' ? first.word.slice(0, 3) : first.word;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push({ rule, terms });
    }
  }
  cache.set(rules, { exact, prefix });
  return cache.get(rules);
}

export function parseClaimRules(rows) {
  if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw new TypeError('Немає заголовків правил');
  const names = rows[0].map(cell => String(cell ?? '').trim().toLowerCase());
  const columns = HEADERS.map(name => {
    if (names.indexOf(name) < 0 || names.indexOf(name) !== names.lastIndexOf(name)) {
      throw new TypeError('Перевірте стовпець «' + name + '» у реєстрі правил');
    }
    return names.indexOf(name);
  });
  const rules = [], ids = new Set();
  for (const row of rows.slice(1)) {
    if (!Array.isArray(row)) throw new TypeError('Некоректний рядок правил');
    const values = columns.map(index => String(row[index] ?? '').trim());
    if (!values.some(Boolean)) continue;
    const [ruleId, level, kind, language, pattern, exclude, reason, url, sourceRef, enabled] = values;
    const mode = enabled.toLowerCase();
    if (['false', '0', 'no', 'ні', 'off'].includes(mode)) continue;
    if (!['', 'true', '1', 'yes', 'так', 'on'].includes(mode) || !ruleId || ids.has(ruleId) ||
        !SEVERITY.has(level) || !['phrase', 'template'].includes(kind) || !pattern || !reason) {
      throw new TypeError('Некоректне або повторене правило ' + (ruleId || 'без ID'));
    }
    if (pattern.length > 4000 || exclude.length > 4000 || rules.length >= MAX_PATTERNS) {
      throw new RangeError('Завеликі дані правила ' + ruleId);
    }
    const patterns = alternatives(pattern).map(part => compile(part, kind, ruleId));
    const exclusions = alternatives(exclude).map(part => compile(part, 'phrase', ruleId).map(term => term.word));
    if (!patterns.length) throw new TypeError('Немає шаблонів у правилі ' + ruleId);
    if (exclusions.length > 40) throw new RangeError('Забагато винятків у правилі ' + ruleId);
    rules.push({ ruleId, level, kind, language, patterns, exclusions, reason,
      sourceUrl: checkedUrl(url, ruleId), sourceRef });
    ids.add(ruleId);
  }
  buildIndex(rules);
  return rules;
}

function matchTerms(tokens, terms, start) {
  const boundary = tokens[start].sentence;
  const inScope = index => tokens[index]?.sentence === boundary;
  function match(position, termIndex) {
    while (termIndex < terms.length) {
      const term = terms[termIndex];
      if (term.type === 'gap') {
        for (let skip = 0; skip <= MAX_GAP && inScope(position + skip); skip++) {
          const end = match(position + skip, termIndex + 1);
          if (end !== -1) return end;
        }
        return -1;
      }
      if (!inScope(position)) return -1;
      const value = tokens[position].word;
      if (term.type === 'number' ? !/^\p{N}+(?:[.,]\p{N}+)?$/u.test(value) :
          term.type === 'prefix' ? !value.startsWith(term.word) : value !== term.word) return -1;
      position++;
      termIndex++;
    }
    return position;
  }
  return match(start, 0);
}

function excluded(tokens, start, end, exceptions) {
  for (const words of exceptions) {
    const first = Math.max(0, start - words.length + 1);
    for (let i = first; i < end && i + words.length <= tokens.length; i++) {
      if (tokens[i].sentence !== tokens[start].sentence || tokens[i].word !== words[0]) continue;
      if (words.every((word, j) => tokens[i + j].word === word &&
          tokens[i + j].sentence === tokens[start].sentence)) return true;
    }
  }
  return false;
}

function lowerBound(matches, offset) {
  let low = 0, high = matches.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (matches[mid].start < offset) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function scanClaimText(text, rules) {
  if (typeof text !== 'string' || !Array.isArray(rules)) throw new TypeError('Перевірці потрібні текст і правила');
  if (text.length > MAX_INPUT) throw new RangeError('Текст завеликий для перевірки за один раз');
  const tokens = tokenize(text), matches = [], seen = new Set();
  const { exact, prefix } = cache.get(rules) ?? buildIndex(rules);
  let checks = 0;
  for (let i = 0; i < tokens.length; i++) {
    const candidates = [exact.get(tokens[i].word) ?? [], prefix.get(tokens[i].word.slice(0, 3)) ?? []];
    for (const entries of candidates) for (const { rule, terms } of entries) {
      if (++checks > MAX_CHECKS) throw new RangeError('Забагато збігів для перевірки за один раз');
      const end = matchTerms(tokens, terms, i);
      if (end === -1 || excluded(tokens, i, end, rule.exclusions)) continue;
      const startOffset = tokens[i].start, endOffset = tokens[end - 1].end;
      const key = rule.ruleId + ':' + startOffset + ':' + endOffset;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({ start: startOffset, end: endOffset, ruleId: rule.ruleId, level: rule.level,
        reason: rule.reason, sourceUrl: rule.sourceUrl, sourceRef: rule.sourceRef,
        matchedText: text.slice(startOffset, endOffset) });
      if (matches.length > MAX_MATCHES) throw new RangeError('Забагато збігів; перевірте коротший текст');
    }
  }

  matches.sort((a, b) => SEVERITY.get(b.level) - SEVERITY.get(a.level) ||
    (b.end - b.start) - (a.end - a.start) || a.start - b.start ||
    a.ruleId.localeCompare(b.ruleId));
  const visible = [];
  for (const match of matches) {
    const index = lowerBound(visible, match.start);
    if ((index > 0 && visible[index - 1].end > match.start) ||
        (index < visible.length && visible[index].start < match.end)) continue;
    visible.splice(index, 0, match);
  }
  return visible;
}
