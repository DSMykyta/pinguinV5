/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING VALIDATION
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Структура та готовність розміру порції.
 * ║ ЗАЛЕЖНОСТІ: Serving Language, Mass.
 * ║ ПУБЛІЧНИЙ API: parseServing(), getServingIssue().
 * ║ ПРИНЦИП: Одна перевірка для поля, експорту та похідних підказок.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { isBasisHeader, isAminoProfileBasis, translateAminoProfileTitle, isServingValueInvalid, knownUnit, matchServingPart, matchServingAge } from './serving-language.js';
import { parseMassGrams, parseQuantityNumber } from './mass.js';
import { termName } from '../../core/glossary.js';

function parsePart(text) {
  const match = matchServingPart(text);
  if (!match) return null;
  const [, , raw, , unit] = match;
  const number = parseQuantityNumber(raw);
  if (number === null || number <= 0 || !knownUnit(unit)) return null;
  return { number, unit, grams: parseMassGrams(raw + ' ' + unit) };
}

// Complete quantities; parentheses contain a single explicit equivalent.
// Never infer mass from count, volume or a sum of mixed quantities.
export function parseServing(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const alternatives = value.split(/(?<=\)),\s*/u);
  const parts = [];
  for (const alternative of alternatives) {
    for (const term of alternative.split('+')) {
      const match = term.trim().match(/^([^()]+?)(?:\s*\(([^()]+)\))?$/u);
      if (!match) return null;
      const main = parsePart(match[1]);
      const age = match[2] === undefined ? null : matchServingAge(match[2]);
      const equivalent = match[2] === undefined || age ? null : parsePart(match[2]);
      if (!main || (match[2] !== undefined && !equivalent && !age)) return null;
      if (alternatives.length > 1 && !age) return null;
      if (main.grams !== null && equivalent?.grams != null && Math.abs(main.grams-equivalent.grams)>Math.max(main.grams,equivalent.grams)*1e-9) return null;
      parts.push({ main, equivalent, age });
    }
  }
  const first = parts[0];
  return { parts, massGrams: parts.length === 1 && !first.age ? (first.main.grams ?? first.equivalent?.grams ?? null) : null };
}

export function getServingIssue(entry, language, capabilities) {
  if (!isBasisHeader(entry)) return null;
  const profile = isAminoProfileBasis(entry);
  const hasServing = entry.layout === 'two' && Boolean(entry.value.trim());
  if (!hasServing && capabilities.requiredServingGuard) {
    return { code: 'missing-serving', message: profile ? 'Заповніть базу амінокислотного профілю.' : 'Заповніть розмір порції у заголовку харчової цінності.' };
  }
  if ((hasServing && isServingValueInvalid(entry.value, language, capabilities)) ||
      (capabilities.servingLanguageGuard && entry.name !== (profile ? translateAminoProfileTitle(entry.name, language) : termName('section.nutrition',language,({ ua: 'Харчова цінність', ru: 'Пищевая ценность', en: 'Nutrition facts' })[language])))) {
    return { code: 'serving-language', message: 'Перевірте мову, відмінювання та пробіли розміру порції.' };
  }
  if (hasServing && capabilities.servingStructureGuard && (profile ? !(parseMassGrams(entry.value) > 0) : !parseServing(entry.value))) {
    return { code: 'serving-structure', message: profile ? 'Укажіть додатну масу, на яку наведено амінокислотний профіль.' : 'Укажіть додатне число та відому одиницю розміру порції.' };
  }
  return null;
}
