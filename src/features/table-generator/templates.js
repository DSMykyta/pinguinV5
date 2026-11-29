/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR TEMPLATES                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Двомовні шаблони складу.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                 ║
 * ║ ПУБЛІЧНИЙ API: getTemplateEntries(), translateTemplateName().                                                                 ║
 * ║ ПРИНЦИП: Точний порядок legacy, без DOM або стану.                                                ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

// RU lists extracted verbatim from legacy gt-data-provider.js.
const LISTS = {
  "ru": {
    "nutrition": [
      "Калории",
      "Жиры",
      " - насыщенные",
      " - транс-жиры",
      "Холестерин",
      "Углеводы",
      " - пищевые волокна",
      " - сахар",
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
      " - насичені",
      " - трансжири",
      "Холестерин",
      "Вуглеводи",
      " - харчові волокна",
      " - цукор",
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
const INGREDIENTS = { ru: 'Ингредиенты', ua: 'Інгредієнти' };
const COMPOSITION = {
  ru: 'Состав может незначительно отличаться в зависимости от вкуса',
  ua: 'Склад може незначно відрізнятися залежно від смаку',
};

export function getTemplateEntries(type, language) {
  if (!Object.hasOwn(LISTS, language)) throw new TypeError('Invalid template language');
  if (Object.hasOwn(LISTS[language], type)) {
    return LISTS[language][type].map(name => ({ name, isTemplate: true }));
  }
  if (!['ingredients', 'warning', 'composition'].includes(type)) throw new RangeError('Unknown table template');
  const rows = [{ kind: 'separator' }];
  if (type === 'ingredients') rows.push({ kind: 'header', name: INGREDIENTS[language], layout: 'single' });
  rows.push({
    kind: 'data', layout: 'single', inputMode: 'field',
    bold: type !== 'ingredients', name: type === 'composition' ? COMPOSITION[language] : '',
  });
  return rows;
}

// Recognize exact stock labels only. Edited names and amounts are preserved.
export function translateTemplateName(entry, from, to) {
  if (entry.isTemplate) {
    for (const type of Object.keys(LISTS[from])) {
      const index = LISTS[from][type].indexOf(entry.name);
      if (index !== -1) return LISTS[to][type][index];
    }
  }
  if (entry.kind === 'header' && entry.layout === 'single' && entry.name === INGREDIENTS[from]) return INGREDIENTS[to];
  if (entry.kind === 'data' && entry.layout === 'single' && entry.inputMode === 'field' &&
      entry.name === COMPOSITION[from]) return COMPOSITION[to];
  return entry.name;
}
