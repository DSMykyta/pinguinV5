/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION QUANTITY                                                                            ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Граматика кількості, мовні одиниці та числовий розбір для QA.                                                         ║
 * ║ ЗАЛЕЖНОСТІ: Mass, Nutrition Labels.                                                                                            ║
 * ║ ПУБЛІЧНИЙ API: NUMBER, MEASURE, FOLIC_ACID, parseNutritionQuantity(), getQuantityIssue(), translateQuantity().                                                                     ║
 * ║ ПРИНЦИП: Повторно використовує розбір маси; не прирівнює мл до г.                                            ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { parseMassGrams, parseServingMassGrams } from './mass.js';
import { getNutrientKey } from './nutrition-labels.js';
import { termName } from '../../core/glossary.js';

export const NUMBER = String.raw`(?:\d+(?:(?:[., '\u00a0\u202f’]\d{3}){0,8}[.,]\d+|(?:[., '\u00a0\u202f’]\d{3}){0,8}|/\d+)|[.,]\d+|[¼½¾⅓⅔])`;
const MULTIPLIER = String.raw`(?:\s+(?:thousand|million|billion|trillion|тис\.?|тыс\.?|мільйон(?:ів|и)?|миллион(?:ов|а)?|мільярд(?:ів|и)?|миллиард(?:ов|а)?|млн\.?|млрд\.?|трлн\.?)|\s*[×x]\s*10(?:\^?[+-]?\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+))?`;
const UNIT = String.raw`(?:fl\.?\s*oz|kg|mg|mcg|[µμu]g|g|[μµu]l|ml|cl|dl|l|oz|lb|кг|мкг|мг|г|мл|л|kcal|kj|cal|ккал|кдж|iu|ui|м[ео]|cfus?|куо|кое|spores?|спор(?:а|и|ы)?|jut|hut|gdu|bgu|dppu|dpp|sapu|fu|tu|fip|lacu|galu|alu|skb|du|lu|hcu|pu|fcc\s*(?:pu|lu|du|hut|alu|cu|fip|gdu)|fcc|sau|agu|cu|su|xu|ajdu|dp°?|usp|pc|endo-pgu|mu|invu|ags|spu|ед\.?|од\.?|u|%|capsules?|tablets?|softgels?|scoops?)`;
const QUANTITY = String.raw`[<>≤≥~≈]?\s*`;
const RANGE = '(?:\\s*[-–−]\\s*' + NUMBER + ')?';
const BASE = QUANTITY + NUMBER + RANGE + MULTIPLIER + '\\s*' + UNIT;
export const FOLIC_ACID = '(?:folic acid|фолієв(?:а кислота|ої кислоти)|фолиев(?:ая кислота|ой кислоты))';
export const MEASURE = BASE + '(?:\\s+(?:RAE|DFE|NE|RE|[αa]-?TE|ATE|АТЕ|TE))?(?:\\s*/\\s*' + BASE + '|\\s*\\(\\s*' + BASE +
  '(?:\\s+' + FOLIC_ACID + ')?\\s*\\))?';

const AMOUNT = new RegExp('^' + MEASURE + '(?:\\s*[*†‡]+)?$', 'iu');
const BARE = /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/u;

// International tokens are valid in either mode; explicit Cyrillic
// variants follow the selected language. Never convert IU to mass.
const localized = [
  [/(?<![\p{L}])(?:IU|UI|МО|МЕ)(?![\p{L}])/giu, 'МО', 'МЕ', 'IU'],
  [/(?<![\p{L}])(?:CFUs?|КУО|КОЕ)(?![\p{L}])/giu, 'КУО', 'КОЕ', 'CFU'],
  [/(?<![\p{L}])(?:тис\.?|тыс\.?)(?![\p{L}])/giu, 'тис.', 'тыс.', 'thousand'],
  [/(?<![\p{L}])(?:од\.?|ед\.?)(?![\p{L}])/giu, 'од.', 'ед.', 'U'],
];
const wrongLanguage = {
  en: /\p{Script=Cyrillic}/u,
  ua: /(?<![\p{L}])(?:МЕ|КОЕ|тыс\.?|ед\.?|споры)(?![\p{L}])/iu,
  ru: /(?<![\p{L}])(?:МО|КУО|тис\.?|од\.?|спори)(?![\p{L}])/iu,
};

export function isQuantityCell(entry) {
  return entry.layout === 'two' && ['data','subheader','header'].includes(entry.kind);
}

export function isAmountSyntax(value, name = '') {
  const input = value.trim();
  if (BARE.test(input)) return Number(input.replace(',', '.')) === 0 || getNutrientKey(name) === 'energy';
  // Import grammar accepts source-locale grouping; do not reinterpret it.
  // Reject zero denominators and descending plain numeric ranges.
  if (!AMOUNT.test(input) || /\d+\/0+(?!\d)/u.test(input)) return false;
  const range = input.match(/^[<>≤≥~≈]?\s*(\d+(?:[.,]\d+)?)\s*[-–−]\s*(\d+(?:[.,]\d+)?)/u);
  if (range && Number(range[1].replace(',', '.')) > Number(range[2].replace(',', '.'))) return false;
  return true;
}

export function translateQuantity(value, language, name = '') {
  if (!['ua','ru','en'].includes(language)) throw new TypeError('Invalid quantity language');
  if (!isAmountSyntax(value, name)) return value;
  const translated = localized.reduce((text, [pattern, ua, ru, en], i) => text.replace(pattern, termName(['unit.iu','unit.cfu','unit.thousand','unit.unit'][i],language,({ua,ru,en})[language])), value);
  if (language === 'en') {
    const english = { 'г':'g', 'мг':'mg', 'мкг':'mcg', 'кг':'kg', 'мл':'ml', 'л':'l', 'ккал':'kcal', 'кдж':'kJ', 'спор':'spores', 'спора':'spore', 'спори':'spores', 'споры':'spores', 'млн':'million', 'млн.':'million', 'млрд':'billion', 'млрд.':'billion', 'трлн.':'trillion' };
    return translated.replace(/(?<![\p{L}])(?:г|мг|мкг|кг|мл|л|ккал|кдж|спор(?:а|и|ы)?|млн\.?|млрд\.?|трлн\.?)(?![\p{L}])/giu, token => english[token.toLowerCase()] ?? token)
      .replace(/фолієв(?:а кислота|ої кислоти)|фолиев(?:ая кислота|ой кислоты)/giu, 'folic acid')
      .replace(/мільйон(?:ів|и)?|миллион(?:ов|а)?/giu, 'million')
      .replace(/мільярд(?:ів|и)?|миллиард(?:ов|а)?/giu, 'billion');
  }
  // Spore count is not interchangeable with CFU; shared genitive plural 'спор' stays unchanged.
  return translated.replace(/(?<![\p{L}])(?:спори|споры)(?![\p{L}])/giu, language === 'ua' ? 'спори' : 'споры');
}

export function getQuantityIssue(entry, language, capabilities) {
  if (!capabilities.nutrientQuantityGuard || !isQuantityCell(entry) || !entry.value.trim()) return null;
  if (!isAmountSyntax(entry.value, entry.name)) {
    return { code:'quantity-format', message:'Укажіть числове значення з відомою одиницею. Текст перенесіть у назву або одноколонковий рядок.' };
  }
  if (capabilities.nutrientQuantityLanguage && wrongLanguage[language]?.test(entry.value)) {
    return { code:'quantity-language', message:'Перевірте мову одиниць кількості (МО/МЕ, КУО/КОЕ, тис./тыс., од./ед.).' };
  }
  return null;
}


function numberWithUnit(value, units) {
  const match = value.trim().match(new RegExp('^(\\d+(?:[ \\u00a0\\u202f]\\d{3})*(?:[.,]\\d+)?|[.,]\\d+)\\s*(' + units + ')$', 'iu'));
  if (!match || /^[1-9]\d{0,2}[.,]\d{3}$/.test(match[1])) return null;
  const n = Number(match[1].replace(/\s/gu, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? { n, unit: match[2].toLowerCase() } : null;
}

export function parseNutritionQuantity(value, basis = false) {
  const input = value.trim();
  const mass = basis ? parseServingMassGrams(input) : parseMassGrams(input);
  if (mass !== null) return { type: 'mass', n: mass };
  if (basis) {
    const counted = input.match(/^(?:\d+\s+)?(?:порція|порция|порцію|порцию|serving|ампула|ampoule|пляшка|bottle)\s*\(([^()]+)\)$/iu);
    const volume = numberWithUnit(counted?.[1] ?? input, 'ml|мл|мілілітр(?:ів|и)?|миллилитр(?:ов|а)?|millilit(?:re|er)s?|l|л|літр(?:ів|и)?|литр(?:ов|а)?|lit(?:re|er)s?');
    if (!volume || !volume.n) return null;
    return { type: 'volume', n: /^(?:l|л|літр.*|литр.*|lit(?:re|er)s?)$/iu.test(volume.unit) ? volume.n * 1000 : volume.n };
  }
  const energy = numberWithUnit(input, 'ккал|kcal|кдж|kj');
  return energy ? { type: 'energy', n: /^(?:кдж|kj)$/iu.test(energy.unit) ? energy.n / 4.184 : energy.n } : null;
}
