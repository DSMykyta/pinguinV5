/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION QUALITY                                                                             ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Зведення інформаційних та QA Badge.                                                             ║
 * ║ ЗАЛЕЖНОСТІ: Serving Language, Sugar Claims, Nutrition Checks/Claims/References.                              ║
 * ║ ПУБЛІЧНИЙ API: getNutritionQualityHints().                                                                   ║
 * ║ ПРИНЦИП: Спільні похідні QA-результати для Badge та перевірки готовності.                                                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { isServingHeader, isAminoProfileBasis } from './serving-language.js';
import { getServingIssue } from './serving-validation.js';
import { getIngredientSections, hasIngredientText, ingredientHeading } from './sugar-claims.js';
import { getNutrientReferenceHints } from './nutrition-references.js';
import { getNutritionSections, addNutritionCheckHints } from './nutrition-checks.js';
import { addNutritionClaimHints } from './nutrition-claims.js';

export function getNutritionQualityHints(entries, capabilities = {}, language) {
  const rows = entries.map(entry => ({
    left: entry.name,
    right: getServingIssue(entry, language ?? (entry.name === 'Харчова цінність' ? 'ua' : entry.name === 'Nutrition facts' ? 'en' : 'ru'), capabilities) ? '' : entry.value,
    serving: isServingHeader(entry),
    header: ['header','subheader','heading'].includes(entry.kind) || isAminoProfileBasis(entry),
    separator: entry.kind === 'separator', single: entry.layout !== 'two' || entry.kind === 'heading',
    omitted: entry.kind === 'data' && entry.isTemplate && !entry.value.trim(),
  }));
  const hints = new Map();
  const put = (i,label,detail='',color='main') => {
    if (i === undefined || !entries[i]) return;
    const list = hints.get(entries[i].id) ?? [];
    if (list.some(h => h.label === label)) return;
    list.push({ label, detail, tone: color === 'red' ? 'danger' : color === 'yellow' ? 'warning' : 'secondary' });
    hints.set(entries[i].id,list);
  };
  const blocks = getIngredientSections(rows);
  for (const b of blocks) if (!hasIngredientText(b.text)) put(b.i,'Missing Ingredients','Заповніть перелік інгредієнтів.','red');
  rows.forEach((row,i) => {
    if (row.header || row.separator || row.single || ingredientHeading(row.left)) return;
    for (const hint of getNutrientReferenceHints(row.left,row.right)) put(i,hint.label,hint.detail);
  });
  for (const section of getNutritionSections(rows,put)) {
    const ingredientBlocks = blocks.filter(b => b.i > section.start && b.i < section.end);
    const context = {...section,put,ingredientBlocks};
    addNutritionClaimHints(context);
    addNutritionCheckHints(context);
  }
  return hints;
}
