/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE MAGIC PARSER                                    ║
 * ╠══════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Розпізнає рядки та колонки скопійованих етикеток.         ║
 * ║ ЗАЛЕЖНОСТІ: Serving Language, Templates, Capabilities.                                       ║
 * ║ ПУБЛІЧНИЙ API: parseMagicSource().                                   ║
 * ║ ПРИНЦИП: Невизначені значення залишаються видимими у перегляді.       ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

import { translateServing, normalizeServingSpacing, isAminoProfileTitle, translateAminoProfileTitle } from './serving-language.js';
import { parseServing } from './serving-validation.js';
import { resolveTableCapabilities } from './capabilities.js';
import { resolveTemplateLabel, getTemplateEntries } from './templates.js';
import { termName, translateGlossaryText } from '../../core/glossary.js';
import { isEssentialAminoAcid } from './essential-amino-acids.js';

import { NUMBER, MEASURE, FOLIC_ACID } from './nutrition-quantity.js';

const DAILY_VALUE = /^(?:[<>≤≥]?\s*\d+(?:[.,]\d+)?\s*%\s*[*†‡]*|[*†‡—–-]+)$/u;
const AMOUNT = new RegExp('^' + MEASURE + '(?:\\s*[*†‡]+)?$', 'iu');
const AMOUNT_SERIES = new RegExp('^(.+?)(?:\\s*[:：]\\s*|\\s+)(' + MEASURE +
  '(?:\\s+(?:' + MEASURE + '|[*†‡—–-]+))*(?:\\s*[*†‡]+)?)$', 'iu');
const SEPARATE_AMOUNTS = new RegExp('^(' + MEASURE + '(?:\\s*[*†‡]+)?|[*†‡—–-]+)(?:\\s+(.+))?$', 'iu');
const ADDED_SUGAR = new RegExp('^(?:includes?|містить|содержит)\\s+(' + NUMBER +
  '\\s*(?:mg|мг|g|г))\\s+(added sugars?|доданого цукру|доданих цукрів|добавленного сахара)$', 'iu');
const ENERGY = /^(?:calories?|калорії|калорий|калории)\s*:?\s+(\d+(?:[.,]\d+)?)$/iu;
const SERVING = /^(?:serving size|size of serving|розмір порції|об['’]єм порції|обсяг порції|размер порции|объ[её]м порции|величина порции|wielkość porcji|tamaño de la porción|taille de la portion|portionsgröße|porcja|порція|порция)\s*(?:[:：]\s*|\s+|$)(.+)?$/iu;
const FACTS = /^(?:supplement facts|nutrition(?:al)? (?:facts|information|declaration|value)|харчова цінність|поживна цінність|питательная ценность|пищевая ценность|wartość odżywcza)\s*:?\s*$/iu;
const INGREDIENTS = /^(інші інгредієнти|інші компоненти|другие ингредиенты|остальные ингредиенты|other ingredients|ingredients|інгредієнти|ингредиенты|склад|состав|składniki|skład)\s*(?:[:：]\s*(.*)|$)$/iu;
const NOTES = /^(?:warnings?|caution|important information|allergen(?:s| information)?|may contain|попередження|застереження|може містити|предупреждение|может содержать|ostrzeżenie)(?:\s*[:：]|\s|$)/iu;
const META = /^(?:servings per (?:container|package)|number of servings|кількість порцій|порцій [ву] упаковці|количество порций|порций в упаковке|liczba porcji|net weight|вага нетто|маса нетто|вес нетто|masa netto|suggested use|directions for use|рекомендації щодо застосування|спосіб застосування|способ применения)(?=\s|[:：]|$)/iu;
const SERVING_COLUMN = /^(?:(?:amount|quantity)?\s*per (?:1\s+)?serving|(?:кількість\s+)?на (?:1\s+|одну\s+)?порцію|(?:количество\s+)?на (?:1\s+|одну\s+)?порцию|w (?:1\s+)?porcji|na (?:1\s+)?porcję|per portion|pro portion|je portion|par portion|por porción)(?=\s|[:：(]|$)/iu;
// A counted unit explicitly labels an amount column, independent of any DV columns.
const COUNT_BASIS = /^(?:(?:amount|quantity)\s+(?:in|per|for)|(?:кількість|количество)\s+(?:в|у|на))\s+(?:\d+|one|two|одн(?:ій|у|ой|ом|а)|двох|двух)\s+(?:[\p{L}-]+\s+){0,2}(?:gumm(?:y|ies)|tablets?|capsules?|softgels?|scoops?|мармелад\p{L}*|желей\p{L}*|таблет\p{L}*|капсул\p{L}*|лож\p{L}*)(?![\p{L}\p{N}])/iu;
const DAILY_COLUMN = /(?:daily value|daily intake|\b%?\s*(?:dv|ri|nrv|rzws|rws)\b|добов[аоїу]|денн[аоїу]\s+норм|суточн[а-яё]*\s+(?:норм|потреб)|referencyjn[ea]\s+wartoś|valeur quotidienne|valor diario|referenzmenge)/iu;
const BASIS = /(?:^|[\s(])(\d+(?:[.,]\d+)?)\s*(g|г|ml|мл)(?=$|[\s)*†‡])/iu;
const LABEL = /^(?:active ingredients?|dietary ingredients?|ingredients?|nutrients?|description|components?|amount|активн[іые]\s+[іи]нгреди[еє]нти|активн[іые] (?:компоненти|компоненты)|назва|название|składniki aktywne)$/iu;
const VITAMIN_FORMS = [
  [/(?:retinyl palmitate|ретин[іи]л[а-яіїє]*[\s-]*пальм[іи]тат)/iu, 'A · ретиніл пальмітат'],
  [/(?:beta[- ]carotene|бета[- ]каротин)/iu, 'A · бета-каротин'],
  [/(?:thiamin(?:e)?|тіамін|тиамин)/iu, 'B1 · тіамін'],
  [/(?:riboflavin|рибофлав[іи]н)/iu, 'B2 · рибофлавін'],
  [/(?:niacinamide|nicotinamide|ніацинамід|ниацинамид|н[іи]котинам[іи]д)/iu, 'B3 · ніацинамід'],
  [/(?:pantothenic acid|пантотенов[а-яіїє]+ кислот)/iu, 'B5 · пантотенова кислота'],
  [/(?:calcium pantothenate|пантотенат кальц[іюия]+)/iu, 'B5 · пантотенат кальцію'],
  [/(?:pyridoxine|п[іи]ридоксин)/iu, 'B6 · піридоксин'],
  [/(?:biotin|біотин|биотин)/iu, 'B7 · біотин'],
  [new RegExp(FOLIC_ACID, 'iu'), 'B9 · фолієва кислота'],
  [/(?:methylcobalamin|метилкобалам[іи]н)/iu, 'B12 · метилкобаламін'],
  [/(?:cyanocobalamin|ц[іи]анокобалам[іи]н)/iu, 'B12 · ціанокобаламін'],
  [/(?:ascorbic acid|аскорб[іи]нов[а-яіїє]+ кислот)/iu, 'C · аскорбінова кислота'],
  [/(?:ergocalciferol|ергокальциферол)/iu, 'D2 · ергокальциферол'],
  [/(?:cholecalciferol|холекальциферол)/iu, 'D3 · холекальциферол'],
  [/(?:tocopheryl acetate|токофер[іи]л[\s-]*ацетат)/iu, 'E · ацетат токоферилу'],
  [/(?:tocopheryl succinate|токоферил[а-яіїє]* сукцинат)/iu, 'E · сукцинат токоферилу'],
  [/(?:phytonadione|phylloquinone|філохінон|филлохинон)/iu, 'K1 · філохінон'],
  [/(?:menaquinone|менах[іи]нон)/iu, 'K2 · менахінон'],
];

function hintsFor(name, value, capabilities) {
  const forms = VITAMIN_FORMS.filter(([pattern]) => pattern.test(name + ' ' + value)).map(([, label]) => label);
  return capabilities.essentialAminoAcidHints && isEssentialAminoAcid(name) ? ['EAA', ...forms] : forms;
}

function isColumnLabel(label) {
  return SERVING_COLUMN.test(label) || COUNT_BASIS.test(label) || DAILY_COLUMN.test(label);
}

function splitCells(line) {
  if (line.includes('\t')) return line.split('\t').map(cell => cell.trim());
  if (/^ *\|.*\| *$|[^\\]\s+\|\s+/.test(line)) {
    return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'));
  }
  const aligned = line.trim().split(/ {2,}/).map(cell => cell.trim());
  if (aligned.length > 1 && aligned.slice(1).some(cell =>
    AMOUNT.test(cell) || isColumnLabel(cell) || BASIS.test(cell))) return aligned;
  // Some browsers flatten the header of a copied table to single spaces.
  const flattened = line.trim().split(/\s+(?=(?:(?:(?:amount|quantity)\s+)?per|на|na|w)\s|%\s*(?:daily|dv|від|от))/iu);
  if (flattened.length > 1 && (LABEL.test(flattened[0]) || FACTS.test(flattened[0])) &&
      flattened.slice(1).every(cell => isColumnLabel(cell) || BASIS.test(cell))) {
    return flattened;
  }
  return [line.trim()];
}

function basisLabel(text) {
  const match = text.match(BASIS);
  if (!match) return '';
  return match[1].replace(',', '.') + ' ' + (/^[mм]/i.test(match[2]) ? 'ml' : 'g');
}

function getColumns(cells, serving) {
  if (cells.length < 2) return null;
  const first = cells[0];
  const labels = cells.slice(1);
  if (first && !LABEL.test(first) && !FACTS.test(first) &&
    !labels.every(label => !label || isColumnLabel(label) || (BASIS.test(label) && !AMOUNT.test(label)))) return null;
  if (!LABEL.test(first) && !labels.some(label => isColumnLabel(label) || BASIS.test(label))) return null;
  const daily = labels.map(label => DAILY_COLUMN.test(label));
  const eligible = labels.map((label, index) => ({ label, index })).filter(({ index }) => !daily[index]);
  const explicit = eligible.filter(({ label }) => SERVING_COLUMN.test(label));
  const basis = basisLabel(serving);
  const matching = basis ? eligible.filter(({ label }) => basisLabel(label) === basis) : [];
  const preferred = explicit.length ? explicit : matching;
  const selected = preferred.length === 1 ? preferred[0].index
    : eligible.length === 1 && (!basisLabel(eligible[0].label) || COUNT_BASIS.test(eligible[0].label))
      ? eligible[0].index : -1;
  const amountBasis = selected >= 0 && COUNT_BASIS.test(labels[selected]) ? labels[selected] : '';
  return { labels, daily, selected, amountBasis };
}

function recognizedQuantity(value) {
  return value.length <= 500 && (AMOUNT.test(value) || /^\d+(?:[.,]\d+)?$/.test(value));
}

function abbreviatedDailyLabels(cells) {
  const start = cells.findIndex(Boolean);
  if (start < 0 || start > 1) return null;
  const labels = cells.slice(start);
  return labels.length > 1 && labels.every(label => DAILY_COLUMN.test(label)) ? labels : null;
}

function hasAmountAndDailyValues(lines, headerIndex, dailyCount) {
  // Require a row in this section with one amount and matching trailing DV cells.
  for (let index = headerIndex + 1; index < lines.length; index++) {
    const [name, amount, ...daily] = splitCells(lines[index]);
    if (SERVING.test(name) || FACTS.test(name) || INGREDIENTS.test(name) || NOTES.test(name) ||
        isColumnLabel(amount ?? '') || daily.some(isColumnLabel)) return false;
    if (amount && /\p{L}/u.test(name) && daily.length === dailyCount && recognizedQuantity(amount) &&
        !DAILY_VALUE.test(amount) && daily.some(value => DAILY_VALUE.test(value)) &&
        daily.every(value => !value || DAILY_VALUE.test(value))) return true;
  }
  return false;
}

function structuredValue(values, columns) {
  if (columns?.inferred && values.length !== columns.labels.length) columns = null;
  const quantities = values.map((value, index) => ({ value, index })).filter(({ value, index }) =>
    value && !(columns?.daily[index] && DAILY_VALUE.test(value)));
  const preferred = quantities.find(({ index }) => columns?.selected === index);
  const fullShape = columns && (values.length === columns.labels.length ||
    (columns.daily.slice(values.length).every(Boolean) && !DAILY_VALUE.test(preferred?.value ?? '')));
  if (preferred && fullShape && quantities.every(({ index }) => index === columns.selected ||
    (columns.labels[index] && !columns.daily[index]))) {
    return { value: preferred.value, review: !recognizedQuantity(preferred.value) };
  }
  if (quantities.length === 1 && !columns) {
    const [{ value }] = quantities;
    return { value, review: !recognizedQuantity(value) };
  }
  return {
    value: quantities.map(({ value, index }) => {
      const label = columns?.labels[index];
      return label ? label + ': ' + value : value;
    }).join(' · '),
    review: true,
  };
}

function splitQuantities(value) {
  const quantities = [];
  let remaining = value;
  while (remaining) {
    const match = remaining.match(SEPARATE_AMOUNTS);
    if (!match) return [];
    quantities.push(match[1]);
    remaining = match[2] ?? '';
  }
  return quantities;
}

function readEmbeddedAddedSugar(line) {
  const match = line.match(ADDED_SUGAR);
  if (!match) return null;
  const [, value, label] = match;
  const name = /^додан/iu.test(label) ? 'Доданий цукор'
    : /^добавлен/iu.test(label) ? 'Добавленный сахар' : 'Added Sugars';
  return { name, value };
}

function getUnstructuredRow(line) {
  if (line.length > 1_000) return { name: line, value: '', review: true };
  const embedded = readEmbeddedAddedSugar(line);
  if (embedded) return embedded;
  const energy = line.match(ENERGY);
  if (energy) return { name: energy[0].slice(0, -energy[1].length).trim().replace(/:$/, ''), value: energy[1] };
  const match = line.match(AMOUNT_SERIES);
  if (!match || AMOUNT.test(line) || !/\p{L}/u.test(match[1])) return { name: line, value: '', review: true };
  const [, name, value] = match;
  return { name, value, review: !AMOUNT.test(value) };
}

export function parseMagicSource(source, language = 'ru', overrides) {
  const capabilities = resolveTableCapabilities(overrides);
  const result = [];
  let columns = null;
  let serving = '';
  let mode = 'rows';
  let notices = 0;
  let choseServing = false;
  let sawColumnData = false;

  function add(fields, review = false, hints = []) {
    // Normalize only recognized quantitative rows. Unknown names, chemical
    // forms, qualifiers, ambiguous amounts and free text stay as copied.
    const canonical = capabilities.magicTemplateNormalization && !review &&
      (fields.kind ?? 'data') === 'data' && (fields.layout ?? 'two') === 'two' &&
      fields.value && fields.name ? resolveTemplateLabel(fields.name, language) : null;
    result.push({ fields: { ...fields, ...(canonical ? { name: canonical, isTemplate: true } : {}), preserveSource: true }, review, hints });
  }
  function boundary() {
    if (result.length && result.at(-1).fields.kind !== 'separator') add({ kind: 'separator' });
  }

  function writeServing(size) {
    const fields = {
      kind: 'header', name: termName('section.nutrition', language, ({ ua: 'Харчова цінність', ru: 'Пищевая ценность', en: 'Nutrition facts' })[language]),
      value: capabilities.magicServingTranslation
        ? translateServing(size, language, { normalizeSpacing: capabilities.servingSpacing })
        : capabilities.servingSpacing ? normalizeServingSpacing(size) : size,
    };
    const previous = result.at(-1);
    if (previous?.fields.kind === 'header' && !previous.fields.value &&
        FACTS.test(previous.fields.name)) result.pop();
    boundary();
    add(fields);
    serving = size;
    columns = null;
    mode = 'rows';
  }

  const lines = source.split(/\r\n|[\n\r\u2028\u2029]/);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line.trim()) {
      if (sawColumnData) columns = null;
      continue;
    }
    const cells = splitCells(line);
    const [name, ...values] = cells;
    if (cells.length > 1 && cells.every(cell => /^:?-{2,}:?$/.test(cell))) continue;
    const ordinary = cells.filter(Boolean).join(' ');
    // An exported Pinguin table already has its facts title and serving
    // in the same row. Recognize it before generic amount/column parsing.
    const localFacts = /^(?:харчова цінність|поживна цінність|пищевая ценность|питательная ценность)\s*:?$/iu;
    const cleanTitle = name.replace(/^\*\*(.*?)\*\*$/u, '$1').trim();
    const nonempty = values.filter(Boolean);
    // Exact profile headings with their own mass basis, before ordinary quantities.
    const inlineProfile = cells.length === 1 ? ordinary.match(/^(.+?)\s+(\d.*)$/u) : null;
    const profileName = isAminoProfileTitle(cleanTitle) ? cleanTitle
      : inlineProfile && isAminoProfileTitle(inlineProfile[1]) ? inlineProfile[1] : '';
    const profileValue = cells.length > 1 && nonempty.length === 1 ? nonempty[0] : inlineProfile?.[2];
    if (profileName && profileValue) {
      boundary();
      add({ kind: 'subheader', name: capabilities.magicTemplateNormalization
        ? translateAminoProfileTitle(profileName, language) : profileName,
        value: capabilities.magicServingTranslation ? translateServing(profileValue, language, { normalizeSpacing: capabilities.servingSpacing }) : profileValue });
      columns = null;
      serving = '';
      sawColumnData = false;
      mode = 'rows';
      continue;
    }
    const pairedFacts = localFacts.test(cleanTitle) && nonempty.length === 1 &&
      !isColumnLabel(nonempty[0]);
    const inlineFacts = cells.length === 1
      ? ordinary.match(/^(?:\*\*)?(?:харчова цінність|поживна цінність|пищевая ценность|питательная ценность)(?:\*\*)?\s*[:：]?\s+(\d.*)$/iu)?.[1] : '';
    if (pairedFacts || inlineFacts) {
      writeServing(pairedFacts ? nonempty[0] : inlineFacts);
      continue;
    }
    const servingMatch = ordinary.match(SERVING);
    if (servingMatch) {
      const nextLine = lines[index + 1]?.trim();
      const continuedSize = !servingMatch[1] && nextLine?.length <= 500 &&
        /^\d+(?:[.,]\d+)?\s+[\p{L}]/u.test(nextLine) ? nextLine : '';
      const size = servingMatch[1] || continuedSize;
      if (size && /^\s*(?:\d|[.,]\d|[¼½¾⅓⅔])/.test(size)) {
        if (continuedSize) index++;
        writeServing(size);
        continue;
      }
    }
    if (localFacts.test(cleanTitle) && !nonempty.length) {
      const previous = result.at(-1);
      if (previous?.fields.kind === 'header' && FACTS.test(previous.fields.name)) continue;
      const nextLine = lines[index + 1]?.trim();
      if (nextLine && parseServing(nextLine)) {
        writeServing(nextLine);
        index++;
      } else {
        writeServing('');
      }
      continue;
    }
    if (META.test(ordinary)) {
      notices++;
      continue;
    }
    const dailyLabels = abbreviatedDailyLabels(cells);
    const inferred = Boolean(dailyLabels && hasAmountAndDailyValues(lines, index, dailyLabels.length));
    const nextColumns = dailyLabels
      ? (inferred ? getColumns(['', '', ...dailyLabels], serving) : null)
      : getColumns(cells, serving);
    if (nextColumns) {
      columns = { ...nextColumns, inferred };
      sawColumnData = false;
      choseServing ||= columns.selected >= 0 && columns.labels.filter((_, index) => !columns.daily[index]).length > 1;
      notices += columns.daily.filter(Boolean).length;
      if (columns.amountBasis) {
        add({ name: columns.amountBasis, kind: 'subheader', layout: 'merged', inputMode: 'field' });
      }
      mode = 'rows';
      continue;
    }
    if (dailyLabels || (/^[*†‡%]/.test(ordinary) && DAILY_COLUMN.test(ordinary))) {
      if (dailyLabels) columns = null;
      notices++;
      continue;
    }
    if (FACTS.test(ordinary)) {
      const justReadServing = serving && result.at(-1)?.fields.kind === 'header' && result.at(-1).fields.value;
      if (!justReadServing) {
        boundary();
        serving = '';
      }
      columns = null;
      mode = 'rows';
      continue;
    }
    const ingredients = ordinary.match(INGREDIENTS);
    if (ingredients) {
      boundary();
      if (capabilities.magicIngredientBlock) {
        const [, heading, field] = getTemplateEntries('ingredients', language);
        add({ ...heading, name: capabilities.magicTemplateNormalization ? heading.name : ingredients[1] });
        const paragraphs = ingredients[2] ? [ingredients[2]] : [];
        // A prose block ends at an explicit next section or a new amount
        // table. Blank lines are content, not row boundaries.
        while (index + 1 < lines.length) {
          const next = lines[index + 1].trim();
          const nextCells = splitCells(lines[index + 1]);
          const nextText = nextCells.filter(Boolean).join(' ');
          if (SERVING.test(nextText) || FACTS.test(nextText) ||
              INGREDIENTS.test(nextText) || NOTES.test(nextText) ||
              META.test(nextText) || getColumns(nextCells, '') ||
              (nextCells.length > 1 && nextCells.slice(1).some(value => AMOUNT.test(value)))) break;
          index++;
          if (/^https?:\/\/\S+$/iu.test(next)) { notices++; continue; }
          paragraphs.push(next);
        }
        const content = paragraphs.join('\n').trim();
        if (content) add({ ...field, name: capabilities.magicTemplateNormalization ? translateGlossaryText(content,language) : content });
        columns = null;
        mode = 'rows';
        continue;
      }
      add({ kind: 'header', name: ingredients[1], layout: 'single' });
      if (ingredients[2]) add({ name: ingredients[2], layout: 'single', inputMode: 'field' });
      mode = 'ingredients';
      continue;
    }
    if (NOTES.test(ordinary)) {
      if (mode !== 'notes') boundary();
      add({ name: ordinary, layout: 'single', inputMode: 'field' });
      mode = 'notes';
      continue;
    }
    if (mode !== 'rows' && (cells.length === 1 || !values.some(cell => AMOUNT.test(cell)))) {
      add({ name: ordinary, layout: 'single', inputMode: 'field' });
      continue;
    }
    mode = 'rows';

    if (cells.length > 1 && name && (columns || values.some(Boolean))) {
      const { value, review } = structuredValue(values, columns);
      const embedded = !value && readEmbeddedAddedSugar(name);
      if (embedded || values.some(Boolean)) {
        const row = embedded || { name, value };
        add({ ...row, inputMode: 'field' }, !embedded && review, hintsFor(row.name, row.value, capabilities));
        sawColumnData = Boolean(columns);
      } else {
        add({ name, kind: 'subheader', layout: 'merged' });
      }
      continue;
    }
    if (cells.length > 1 && !name) {
      add({ name: ordinary, layout: 'single', inputMode: 'field' }, true);
      continue;
    }
    const row = getUnstructuredRow(ordinary);
    if (row.review && !row.value && row.name.length <= 500 && /\p{L}/u.test(row.name) && !AMOUNT.test(row.name)) {
      const following = [];
      for (let offset = index + 1; offset < lines.length; offset++) {
        const candidate = lines[offset].trim();
        if (!candidate || candidate.length > 500 ||
          !(AMOUNT.test(candidate) || (columns && DAILY_VALUE.test(candidate)))) break;
        following.push(candidate);
      }
      if (following.length) {
        const matchColumns = columns && following.length === columns.labels.length;
        Object.assign(row, structuredValue(following, matchColumns ? columns : null));
        index += following.length;
      }
    }
    if (columns && row.review && row.value) {
      const quantities = splitQuantities(row.value);
      if (quantities.length === columns.labels.length) Object.assign(row, structuredValue(quantities, columns));
    }
    add({ name: row.name, value: row.value, inputMode: 'field', layout: row.value ? 'two' : 'single' },
      Boolean(row.review), hintsFor(row.name, row.value, capabilities));
    if (row.value) sawColumnData = Boolean(columns);
  }
  if (result.at(-1)?.fields.kind === 'separator') result.pop();
  return { rows: result, notices, choseServing };
}
