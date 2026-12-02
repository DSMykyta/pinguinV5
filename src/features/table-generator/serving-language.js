/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING LANGUAGE                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тримовні одиниці порції та форми випуску.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: isServingHeader(), translateServing(), normalizeServingSpacing(), isServingLanguageInvalid().                                                                 ║
 * ║ ПРИНЦИП: Точні числові форми, без машинного перекладу.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getGlossary, findTerm, termName, servingFormKey } from '../../core/glossary.js';
import { translateQuantityUnit } from './nutrition-quantity.js';

// Catalogue vocabulary: Sport Atlet natural supplements form filter and
// product serving labels. Grams use the owner's editorial convention.
const FORMS = [
  [['грам','грам','грам'], ['грамм','грамм','грамм'], ['грама','грами','грамів','грамма','граммы','граммов'], ["gram","grams"]],
  [['міліграм','міліграми','міліграмів'], ['миллиграмм','миллиграмма','миллиграммов'], ["milligram","milligrams"]],
  [['мілілітр','мілілітри','мілілітрів'], ['миллилитр','миллилитра','миллилитров'], ["millilitre","millilitres"]],
  [['мікрограм','мікрограми','мікрограмів'], ['микрограмм','микрограмма','микрограммов'], ["microgram","micrograms"]],
  [['кілограм','кілограми','кілограмів'], ['килограмм','килограмма','килограммов'], ["kilogram","kilograms"]],
  [['літр','літри','літрів'], ['литр','литра','литров'], ["litre","litres"]],
  [['капсула','капсули','капсул'], ['капсула','капсулы','капсул'], ["capsule","capsules"]],
  [['вегакапсула','вегакапсули','вегакапсул'], ['вегакапсула','вегакапсулы','вегакапсул'], ["vegetarian capsule","vegetarian capsules"]],
  [['таблетка','таблетки','таблеток'], ['таблетка','таблетки','таблеток'], ["tablet","tablets"]],
  [['жувальна таблетка','жувальні таблетки','жувальних таблеток'], ['жевательная таблетка','жевательные таблетки','жевательных таблеток'], ["chewable tablet","chewable tablets"]],
  [['шипуча таблетка','шипучі таблетки','шипучих таблеток'], ['шипучая таблетка','шипучие таблетки','шипучих таблеток'], ["effervescent tablet","effervescent tablets"]],
  [['каплета','каплети','каплет'], ['каплета','каплеты','каплет'], ["caplet","caplets"]],
  [['крапля','краплі','крапель'], ['капля','капли','капель'], ["drop","drops"]],
  [['пакетик','пакетики','пакетиків'], ['пакетик','пакетика','пакетиков'], ["packet","packets"]],
  [['пастилка','пастилки','пастилок'], ['пастилка','пастилки','пастилок'], ["lozenge","lozenges"]],
  [['желейка','желейки','желейок'], ['желейка','желейки','желеек'], ["jelly","jellies"]],
  [['жувальна мармеладка','жувальні мармеладки','жувальних мармеладок'], ['жевательная мармеладка','жевательные мармеладки','жевательных мармеладок'], ["chewable gummy","chewable gummies"]],
  [['мармеладка','мармеладки','мармеладок'], ['мармеладка','мармеладки','мармеладок'], ["gummy","gummies"]],
  [['цукерка','цукерки','цукерок'], ['конфета','конфеты','конфет'], ["candy","candies"]],
  [['ампула','ампули','ампул'], ['ампула','ампулы','ампул'], ["ampoule","ampoules"]],
  [['порція','порції','порцій'], ['порция','порции','порций'], ["serving","servings"]],
  [['мірна ложка','мірні ложки','мірних ложок'], ['мерная ложка','мерные ложки','мерных ложек'], ["scoop","scoops"]],
  [['чайна ложка','чайні ложки','чайних ложок'], ['чайная ложка','чайные ложки','чайных ложек'], ["teaspoon","teaspoons"]],
  [['столова ложка','столові ложки','столових ложок'], ['столовая ложка','столовые ложки','столовых ложек'], ["tablespoon","tablespoons"]],
  [['батончик','батончики','батончиків'], ['батончик','батончика','батончиков'], ["bar","bars"]],
  [['саше','саше','саше'], ['саше','саше','саше'], ["sachet","sachets"]],
  [['натискання','натискання','натискань'], ['нажатие','нажатия','нажатий'], ["press","presses"]],
  [['софтгел','софтгелі','софтгелів'], ['софтгель','софтгеля','софтгелей'], ["softgel","softgels"]],
];
// Fractional quantities use genitive singular; grams retain the editorial convention.
const fractions = new Map([
  ['грам', ['грам', 'грамм']],
  ['міліграм', ['міліграма', 'миллиграмма']],
  ['мілілітр', ['мілілітра', 'миллилитра']],
  ['мікрограм', ['мікрограма', 'микрограмма']],
  ['кілограм', ['кілограма', 'килограмма']],
  ['літр', ['літра', 'литра']],
  ['капсула', ['капсули', 'капсулы']],
  ['вегакапсула', ['вегакапсули', 'вегакапсулы']],
  ['таблетка', ['таблетки', 'таблетки']],
  ['жувальна таблетка', ['жувальної таблетки', 'жевательной таблетки']],
  ['шипуча таблетка', ['шипучої таблетки', 'шипучей таблетки']],
  ['каплета', ['каплети', 'каплеты']],
  ['крапля', ['краплі', 'капли']],
  ['пакетик', ['пакетика', 'пакетика']],
  ['пастилка', ['пастилки', 'пастилки']],
  ['желейка', ['желейки', 'желейки']],
  ['жувальна мармеладка', ['жувальної мармеладки', 'жевательной мармеладки']],
  ['мармеладка', ['мармеладки', 'мармеладки']],
  ['цукерка', ['цукерки', 'конфеты']],
  ['ампула', ['ампули', 'ампулы']],
  ['порція', ['порції', 'порции']],
  ['мірна ложка', ['мірної ложки', 'мерной ложки']],
  ['чайна ложка', ['чайної ложки', 'чайной ложки']],
  ['столова ложка', ['столової ложки', 'столовой ложки']],
  ['батончик', ['батончика', 'батончика']],
  ['саше', ['саше', 'саше']],
  ['натискання', ['натискання', 'нажатия']],
  ['софтгел', ['софтгелу', 'софтгеля']],
]);
const lookup = new Map();
for (const record of FORMS) {
  const [ua, ru] = record;
  const [singular, plural] = record.at(-1);
  const en = [singular, plural, plural];
  const aliases = record.length === 4 ? record[2] : [];
  const fractional = [...fractions.get(ua[0]), plural];
  for (const word of [...ua, ...ru, ...en, ...aliases, ...fractional]) lookup.set(servingFormKey(word), { ua, ru, en, fractional });
}
// A separate profile basis is not a nutrition serving. Preserve the
// distinction for BR export, duplicate checks and nutrition claims.
const PROFILE_TITLES = [
  { key: 'section.average_amino_profile', ua: 'Середній амінокислотний профіль', ru: 'Средний аминокислотный профиль', en: 'Average amino acid profile' },
  { key: 'section.amino_profile', ua: 'Амінокислотний профіль', ru: 'Аминокислотный профиль', en: 'Amino acid profile' },
];
function profileTitle(name) {
  const text = String(name ?? '').trim().replace(/[:：]$/u, '').trim().toLocaleLowerCase();
  const registered = findTerm(name, ['section']);
  return PROFILE_TITLES.find(t => t.key === registered?.systemKey ||
    [t.ua, t.ru, t.en].some(label => label.toLocaleLowerCase() === text));
}
export function isAminoProfileTitle(name) { return Boolean(profileTitle(name)); }
export function translateAminoProfileTitle(name, language) {
  const title = profileTitle(name);
  return title ? termName(title.key, language, title[language]) : name;
}
export function isAminoProfileBasis(entry) {
  return (entry.layout ?? 'two') === 'two' && ['data','header','subheader'].includes(entry.kind ?? 'data') &&
    isAminoProfileTitle(entry.name);
}
export function isBasisHeader(entry) { return isServingHeader(entry) || isAminoProfileBasis(entry); }

export function isServingHeader(entry) {
  return entry.kind === 'header' && (['Харчова цінність', 'Пищевая ценность', 'Nutrition facts'].includes(entry.name) || findTerm(entry.name,['section'])?.systemKey === 'section.nutrition');
}
function category(number, language) {
  const n = Number(number.replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return 2;
  if (language === 'en') return n === 1 ? 0 : 2;
  // Fractional counts are genitive singular in both languages. Ukrainian
  // forms below include nominative plural in slot 1; handle fractions separately.
  if (!Number.isInteger(n)) return -1;
  const last = n % 10, tens = n % 100;
  if (tens >= 11 && tens <= 14) return 2;
  return last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2;
}
// Recognize known unit abbreviations without translating their spelling.
const abbreviations = new Set(['г', 'мг', 'мкг', 'кг', 'мл', 'л', 'g', 'mg', 'mcg', 'µg', 'μg', 'ug', 'kg', 'ml', 'l']);
export function matchServingPart(part) {
  return part.match(/^(\s*)(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?)([ \t\u00a0\u202f]*)([\p{L}]+(?:['’ʼ‘＇][\p{L}]+)*(?:(?:[ \t\u00a0\u202f]+|[ \t\u00a0\u202f]*[-‐‑‒–—−][ \t\u00a0\u202f]*)[\p{L}]+(?:['’ʼ‘＇][\p{L}]+)*)*)(\s*)$/u);
}
export function knownUnit(word) {
  const key = servingFormKey(word);
  return Boolean(getGlossary()?.form(key)) || lookup.has(key) || abbreviations.has(key);
}
// Age annotations are not quantities and never supply the serving mass.
// Keep their grammar explicit; comma separators only follow a closed group.
const servingDelimiters = /([+()]|(?<=\)),[ \t]*)/u;
export function matchServingAge(value) {
  const match = value.trim().match(/^(?:(від|до|от|с|from|up to)\s+)?(\d{1,3})(?:\s*([–—-])\s*(\d{1,3}))?\s+(роки|рік|року|років|года|год|лет|years?)$/iu);
  if (!match) return null;
  const [, prefix = '', first, dash, second, unit] = match;
  if ((prefix && second !== undefined) || (second !== undefined && Number(second) < Number(first))) return null;
  return { prefix, first, dash, second, unit };
}
function translateServingAge(value, language) {
  const age = matchServingAge(value);
  if (!age) return null;
  const { prefix, first, second, unit } = age;
  const n = Number(second ?? first), index = category(String(n), language);
  const genitive = prefix && ['від','от','с','до','from','up to'].includes(prefix.toLowerCase());
  const word = language === 'en' ? (index === 0 ? 'year' : 'years') : language === 'ua' ? (genitive ? (index === 0 ? 'року' : 'років') : ['рік','роки','років'][index])
    : (genitive ? (index === 0 ? 'года' : 'лет') : ['год','года','лет'][index]);
  const until = ['до','up to'].includes(prefix.toLowerCase());
  const translatedPrefix = language === 'en' ? (until ? 'up to' : 'from') : until ? 'до' : language === 'ua' ? 'від' : 'от';
  let result = value.replace(new RegExp(unit + '(?=\\s*$)', 'iu'), word);
  if (prefix) result = result.replace(new RegExp('^(\\s*)' + prefix, 'iu'), '$1' + translatedPrefix);
  return result;
}
export function normalizeServingSpacing(value) {
  return value.split(servingDelimiters).map(part => {
    const match = matchServingPart(part);
    if (!match) return part;
    const [, start, number, space, word, end] = match;
    return !space && knownUnit(word) ? start + number + ' ' + word + end : part;
  }).join('');
}
// Only complete known forms are translated. Unknown expressions remain intact.
function replacePart(part, language) {
  const age = translateServingAge(part, language);
  if (age !== null) return age;
  const match = matchServingPart(part);
  if (!match) return part;
  const [, start, number, space, word, end] = match;
  const form = getGlossary()?.form(word) ?? lookup.get(servingFormKey(word));
  if (!form) {
    return abbreviations.has(word.toLowerCase()) ? start + number + space + translateQuantityUnit(word,language) + end : part;
  }
  const index = category(number, language);
  let translated = index === -1 ? form.fractional[['ua','ru','en'].indexOf(language)] : form[language][index];
  if (word === word.toUpperCase()) translated = translated.toUpperCase();
  else if (word[0] === word[0].toUpperCase()) translated = translated[0].toUpperCase() + translated.slice(1);
  return start + number + space + translated + end;
}
export function translateServing(value, language, { normalizeSpacing = true } = {}) {
  if (!['ua','ru','en'].includes(language)) throw new TypeError('Invalid serving language');
  // Support simple combined servings and optional parenthesized quantities,
  // retaining delimiters; unknown parts are not translated or marked errors.
  return (normalizeSpacing ? normalizeServingSpacing(value) : value).split(servingDelimiters).map(part => replacePart(part, language)).join('');
}
export function isServingLanguageInvalid(value, language) {
  return translateServing(value, language) !== value;
}

// Shared policy for both input feedback and export readiness.
export function isServingValueInvalid(value, language, { servingSpacing, servingLanguageGuard }) {
  return (servingSpacing && normalizeServingSpacing(value) !== value) ||
    (servingLanguageGuard && translateServing(value, language, { normalizeSpacing: false }) !== value);
}
