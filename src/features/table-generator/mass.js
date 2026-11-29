/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — MASS                                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Розбір однозначних значень маси.                                                                ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                           ║
 * ║ ПУБЛІЧНИЙ API: parseMassGrams(), parseServingMassGrams().                                                    ║
 * ║ ПРИНЦИП: Не вгадує локаль, масу чи одиницю.                                                                  ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const MASS_UNITS = new Map([
  ['kg', 1000], ['кг', 1000], ['g', 1], ['г', 1],
  ['mg', .001], ['мг', .001], ['mcg', .000001], ['µg', .000001], ['μg', .000001],
  ['ug', .000001], ['мкг', .000001],
]);
for (const [pattern, factor] of [
  [/^(?:грам(?:а|и|ів|м(?:а|ы|ов)?)?|grams?)$/iu, 1],
  [/^(?:міліграм(?:а|и|ів)?|миллиграмм(?:а|ы|ов)?|milligrams?)$/iu, .001],
  [/^(?:мікрограм(?:а|и|ів)?|микрограмм(?:а|ы|ов)?|micrograms?)$/iu, .000001],
  [/^(?:кілограм(?:а|и|ів)?|килограмм(?:а|ы|ов)?|kilograms?)$/iu, 1000],
]) {
  // Word forms share the same factor as their SI abbreviations.
  MASS_UNITS.set(pattern, factor);
}

// Shared numeric parsing for nutrient mass and serving quantities.
export function parseQuantityNumber(raw) {
  if (!/^(?:\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?|[.,]\d+)$/u.test(raw) ||
      /^[1-9]\d{0,2}[.,]\d{3}$/u.test(raw)) return null;
  const number = Number(raw.replace(/\s/gu, '').replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function parseMassGrams(value) {
  const match = value.trim().match(/^(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?|[.,]\d+)\s*([\p{L}µμ]+)\s*[*†‡]*$/u);
  if (!match) return null;
  const [, raw, unit] = match;
  // A lone comma/dot with three following digits can denote a thousands
  // separator. Refuse the ambiguous nonzero case, never silently scale it.
  const number = parseQuantityNumber(raw);
  if (number === null) return null;
  const key = unit.toLowerCase();
  let factor = MASS_UNITS.get(key);
  if (factor === undefined) {
    for (const [pattern, candidate] of MASS_UNITS) {
      if (pattern instanceof RegExp && pattern.test(key)) { factor = candidate; break; }
    }
  }
  const grams = number * factor;
  return Number.isFinite(grams) && grams >= 0 ? grams : null;
}

export function parseServingMassGrams(value) {
  const direct = parseMassGrams(value);
  if (direct !== null) return direct > 0 ? direct : null;
  // Only a single explicit total in parentheses, attached to a counted
  // serving. No multiplication, combined masses or volume conversion.
  const counted = value.trim().match(/^(\d+(?:[.,]\d+)?\s*[\p{L}]+(?:[ -][\p{L}]+)*)\s*\(([^()]+)\)$/u);
  if (!counted || parseMassGrams(counted[1]) !== null ||
      !/(?:капсул|таблет|лож|порці|порци|мармелад|желей|пастил|батончик|пакет|саше|softgel|capsule|tablet|scoop|serving|gumm)/iu.test(counted[1])) return null;
  const total = parseMassGrams(counted[2]);
  return total !== null && total > 0 ? total : null;
}
