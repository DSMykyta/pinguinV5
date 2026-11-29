/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR TEMPLATES                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тримовні шаблони складу.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: getTemplateEntries(), translateTemplateName(), resolveTemplateLabel().                                                                 ║
 * ║ ПРИНЦИП: Шаблони UA/RU/EN, без DOM або стану.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getGlossary, findTerm, termName, translateGlossaryDetailed, isIngredientTitle, localizedTermLabel } from '../../core/glossary.js';

// Stable internal indices for UA/RU aliases; presentation order is set in getTemplateEntries.
const LISTS = {
  en: {
    "nutrition": [
      "Calories",
      "Fat",
      "- saturated fat",
      "- trans fat",
      "Cholesterol",
      "Carbohydrates",
      "Dietary fiber",
      "- sugar",
      "Protein",
      "Salt"
    ],
    "vitamins": [
      "Vitamin A",
      "Vitamin C",
      "Vitamin D",
      "Vitamin E",
      "Vitamin K",
      "Vitamin B1",
      "Vitamin B2",
      "Vitamin B3",
      "Vitamin B5",
      "Vitamin B6",
      "Vitamin B7",
      "Vitamin B9",
      "Vitamin B12"
    ],
    "aminos": [
      "Alanine",
      "Arginine",
      "Asparagine",
      "Aspartic acid",
      "Cysteine",
      "Glutamine",
      "Glutamic acid",
      "Glycine",
      "Histidine",
      "Isoleucine",
      "Leucine",
      "Lysine",
      "Methionine",
      "Phenylalanine",
      "Proline",
      "Serine",
      "Threonine",
      "Tryptophan",
      "Tyrosine",
      "Valine"
    ]
  },
  "ru": {
    "nutrition": [
      "Калории",
      "Жиры",
      "- насыщенные",
      "- транс-жиры",
      "Холестерин",
      "Углеводы",
      "Пищевые волокна",
      "- сахар",
      "Белок",
      "Соль"
    ],
    "vitamins": [
      "Витамин A",
      "Витамин C",
      "Витамин D",
      "Витамин E",
      "Витамин K",
      "Витамин B1",
      "Витамин B2",
      "Витамин B3",
      "Витамин B5",
      "Витамин B6",
      "Витамин B7",
      "Витамин B9",
      "Витамин B12"
    ],
    "aminos": [
      "Аланин",
      "Аргинин",
      "Аспарагин",
      "Аспарагиновая кислота",
      "Цистеин",
      "Глутамин",
      "Глутаминовая кислота",
      "Глицин",
      "Гистидин",
      "Изолейцин",
      "Лейцин",
      "Лизин",
      "Метионин",
      "Фенилаланин",
      "Пролин",
      "Серин",
      "Треонин",
      "Триптофан",
      "Тирозин",
      "Валин"
    ]
  },
  "ua": {
    "nutrition": [
      "Калорії",
      "Жири",
      "- насичені",
      "- трансжири",
      "Холестерин",
      "Вуглеводи",
      "Харчові волокна",
      "- цукор",
      "Білок",
      "Сіль"
    ],
    "vitamins": [
      "Вітамін A",
      "Вітамін C",
      "Вітамін D",
      "Вітамін E",
      "Вітамін K",
      "Вітамін B1",
      "Вітамін B2",
      "Вітамін B3",
      "Вітамін B5",
      "Вітамін B6",
      "Вітамін B7",
      "Вітамін B9",
      "Вітамін B12"
    ],
    "aminos": [
      "Аланін",
      "Аргінін",
      "Аспарагін",
      "Аспарагінова кислота",
      "Цистеїн",
      "Глутамін",
      "Глутамінова кислота",
      "Гліцин",
      "Гістидин",
      "Ізолейцин",
      "Лейцин",
      "Лізин",
      "Метіонін",
      "Фенілаланін",
      "Пролін",
      "Серин",
      "Треонін",
      "Триптофан",
      "Тирозин",
      "Валін"
    ]
  }
};
// Optional recognized nutrition labels are not prefilled in every table.
const OPTIONAL_NUTRITION = [
  { ua: '- поліоли', ru: '- полиолы', en: '- polyols', aliases: ['polyols', 'sugar alcohols', 'поліоли', 'полиолы'] },
];
const INGREDIENTS = { ru: 'Ингредиенты', ua: 'Інгредієнти', en: 'Ingredients' };
const COMPOSITION = {
  ru: 'Состав может незначительно отличаться в зависимости от вкуса',
  ua: 'Склад може незначно відрізнятися залежно від смаку',
  en: 'Composition may vary slightly depending on the flavour',
};

export function getTemplateEntries(type, language) {
  if (!Object.hasOwn(LISTS, language)) throw new TypeError('Invalid template language');
  if (Object.hasOwn(LISTS[language], type)) {
    const registered = getGlossary()?.template(type);
    if (registered?.length) return registered.map(term => ({ name: term.names[language], isTemplate: true }));
    const names = [...LISTS[language][type]];
    if (type === 'nutrition') [names[6], names[7]] = [names[7], names[6]];
    return names.map(name => ({ name, isTemplate: true }));
  }
  if (!['ingredients', 'warning', 'composition'].includes(type)) throw new RangeError('Unknown table template');
  const rows = [{ kind: 'separator' }];
  if (type === 'ingredients') rows.push({ kind: 'header', name: termName('section.ingredients', language, INGREDIENTS[language]), layout: 'single' });
  rows.push({
    kind: 'data', layout: 'single', inputMode: 'field',
    bold: type !== 'ingredients', name: type === 'composition' ? termName('text.flavour_variation', language, COMPOSITION[language]) : '',
  });
  return rows;
}

// Migrate exact old stock labels; preserve IDs, amounts and row order.
const HYPHEN_NAMES = new Set(Object.values(LISTS).flatMap(lists =>
  lists.nutrition.filter(name => name.startsWith('- '))));
export function normalizeTemplateName(entry) {
  if (entry.kind === 'data' && entry.layout === 'two' && /^\s*[-–—]\s*(?:харчові волокна|пищевые волокна)$/iu.test(entry.name)) {
    return /харчові/iu.test(entry.name) ? 'Харчові волокна' : 'Пищевые волокна';
  }
  return entry.isTemplate && entry.name.startsWith(' - ') && HYPHEN_NAMES.has(entry.name.slice(1))
    ? entry.name.slice(1) : entry.name;
}

// Translate recognized quantitative nutrition labels in either source language.
// Template origin is not a language signal; custom text is preserved.
export function translateTemplateName(entry, from, to) {
  const detail=translateGlossaryDetailed(entry.name,to);
  if(detail.segments.some(p=>p.status==='correction'))return entry.kind==='data'&&entry.layout==='two'?detail.text:entry.name;
  if (entry.kind === 'data' && entry.layout === 'two') {
    const registered = findTerm(entry.name,['nutrient','vitamin','amino_acid']) ?? findTerm(entry.name,['ingredient']);
    if (registered) return localizedTermLabel(registered,entry.name,to);
    const reference = labelLookup.get(labelKey(entry.name));
    if (reference?.optional || reference?.type === 'nutrition') {
      return resolveTemplateLabel(entry.name, to);
    }
    if (reference && ['vitamins','aminos'].includes(reference.type)) return resolveTemplateLabel(entry.name, to);
    // A numeric row can name a blend with several ingredients, not just an
    // exact template term. Use the same longest-phrase matcher as Ingredients.
    if(detail.text!==entry.name)return detail.text;
  }
  if (entry.isTemplate) {
    for (const type of Object.keys(LISTS[from])) {
      const index = LISTS[from][type].indexOf(normalizeTemplateName(entry));
      if (index !== -1) return LISTS[to][type][index];
    }
  }
  if (entry.kind === 'header' && entry.layout === 'single') {
    const registered = findTerm(entry.name, ['section']);
    if (registered) return registered.names[to];
    if (entry.name === INGREDIENTS[from]) return INGREDIENTS[to];
  }
  if (entry.kind === 'data' && entry.layout === 'single' && entry.inputMode === 'field' &&
      (entry.name === COMPOSITION[from] || findTerm(entry.name,['phrase'])?.systemKey === 'text.flavour_variation')) return termName('text.flavour_variation',to,COMPOSITION[to]);
  return entry.name;
}


// Exact aliases, indexed by the existing nutrition template. The canonical
// spelling and UA/RU mapping always come from LISTS, not from import code.
const NUTRITION_ALIASES = [
  ['calories', 'calorie', 'калорій', 'калорий'],
  ['total fat', 'fat', 'fats', 'усього жирів', 'всього жирів', 'загальні жири', 'жир', 'жирів', 'всего жиров', 'общий жир', 'жиров'],
  ['saturated fat', 'saturated fats', 'saturates', 'насичені', 'насичені жири', 'насичені жирні кислоти', 'насичених жирів', 'насыщенные', 'насыщенные жиры', 'насыщенные жирные кислоты', 'насыщенных жиров'],
  ['trans fat', 'trans fats', 'трансжири', 'транс-жири', 'транс-жиры', 'транс жиры', 'транс жири'],
  ['cholesterol'],
  ['total carbohydrate', 'total carbohydrates', 'carbohydrate', 'carbohydrates', 'усього вуглеводів', 'всього вуглеводів', 'загальна кількість вуглеводів', 'вуглеводів', 'всего углеводов', 'общее количество углеводов', 'углеводов'],
  ['dietary fiber', 'dietary fibre', 'fiber', 'fibre', 'харчові волокна', 'клітковина', 'пищевые волокна', 'клетчатка'],
  ['total sugars', 'total sugar', 'sugars', 'sugar', 'цукор', 'цукри', 'усього цукру', 'всього цукру', 'усього цукрів', 'всього цукрів', 'загальна кількість цукру', 'сахар', 'сахара', 'всего сахара', 'всего сахаров', 'общее количество сахаров'],
  ['protein', 'proteins', 'білки', 'білка', 'білків', 'белки', 'белка', 'белков'],
  ['salt', 'Cіль'], // exact legacy spelling in old drafts
];
function labelKey(name) {
  return name.trim().replace(/^[-–—•]\s*/, '').replace(/\s+/gu, ' ').toLocaleLowerCase();
}
const labelLookup = new Map();
for (const [type, names] of Object.entries(LISTS.ua)) {
  names.forEach((name, index) => {
    const reference = { type, index };
    for (const spelling of [name, LISTS.ru[type][index], LISTS.en[type][index], ...(type === 'nutrition' ? NUTRITION_ALIASES[index] : [])]) {
      labelLookup.set(labelKey(spelling), reference);
    }
  });
}
for (const { ua, ru, en, aliases } of OPTIONAL_NUTRITION) {
  const reference = { ua, ru, en, optional: true };
  for (const spelling of [ua, ru, en, ...aliases]) labelLookup.set(labelKey(spelling), reference);
}
export function resolveTemplateLabel(name, language) {
  const registered = findTerm(name,['nutrient','vitamin','amino_acid']) ?? findTerm(name,['ingredient']);
  if (registered) return localizedTermLabel(registered,name,language);
  const reference = labelLookup.get(labelKey(name));
  if (!reference) return null;
  return reference.optional ? reference[language] : LISTS[language][reference.type][reference.index];
}

/** Audit the visible label, not a newly proposed replacement. Exact template
 * names remain valid offline; unresolved or foreign ranges retain diagnostics. */
export function getLabelTranslationSegments(name,language){
  const detail=translateGlossaryDetailed(name,language);
  if(detail.segments.some(p=>p.status==='correction'))return detail.segments;
  const canonical=resolveTemplateLabel(name,language);
  if(canonical!==null&&labelKey(canonical)===labelKey(name))return [];
  return detail.segments;
}

/** Shared scope for translation, diagnostics and export validation. */
export function getIngredientRowIds(entries){
  const ids=new Set();let ingredientBlock=false;
  for(const entry of entries){
    if(entry.kind==='separator'||['header','heading','subheader'].includes(entry.kind))
      ingredientBlock=entry.kind==='header'&&entry.layout==='single'&&isIngredientTitle(entry.name);
    else if(entry.layout!=='single')ingredientBlock=false;
    else if(ingredientBlock&&entry.kind==='data')ids.add(entry.id);
  }
  return ids;
}
export function getRowTranslationSegments(entry,language,isIngredient){
  if(entry.kind!=='data')return [];
  if(isIngredient)return translateGlossaryDetailed(entry.name,language).segments;
  return entry.layout==='two'?getLabelTranslationSegments(entry.name,language):[];
}
