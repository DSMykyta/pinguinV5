/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRIENT MASS SHARE                                                                           ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Масова частка нутрієнтів у порції.                                                              ║
 * ║ ЗАЛЕЖНОСТІ: Mass, Templates, Serving Language.                                                               ║
 * ║ ПУБЛІЧНИЙ API: getNutrientMassShares().                                                                      ║
 * ║ ПРИНЦИП: Не розраховує добову норму; не додає і не змінює дані.                                              ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { parseMassGrams, parseServingMassGrams } from './mass.js';
import { resolveTemplateLabel } from './templates.js';
import { isServingHeader, isAminoProfileBasis } from './serving-language.js';
import { getServingIssue, parseServing } from './serving-validation.js';

// Canonical names and synonyms stay in the existing template owner.
const MASS_LABELS = new Set(['Жири', 'Вуглеводи', 'Білок']);

function isMassNutrient(name) {
  return MASS_LABELS.has(resolveTemplateLabel(name, 'ua'));
}

export function getNutrientMassShares(entries, capabilities = {}, language) {
  const shares = new Map();
  let serving = null;
  for (const entry of entries) {
    if (entry.kind === 'separator' || entry.kind === 'heading' || isAminoProfileBasis(entry) ||
        (entry.kind === 'header' && !isServingHeader(entry))) {
      serving = null;
      continue;
    }
    if (isServingHeader(entry)) {
      const locale = language ?? (entry.name === 'Харчова цінність' ? 'ua' : entry.name === 'Nutrition facts' ? 'en' : 'ru');
      serving = entry.layout === 'two' && !getServingIssue(entry, locale, capabilities)
        ? (capabilities.servingStructureGuard ? parseServing(entry.value)?.massGrams ?? null : parseServingMassGrams(entry.value))
        : null;
      continue;
    }
    // A merged subheading may denote a different copied amount column.
    // Do not reuse the preceding serving across an unknown amount basis.
    if (entry.kind === 'subheader' && entry.layout !== 'two') {
      serving = null;
      continue;
    }
    if (serving === null || entry.kind !== 'data' || entry.layout !== 'two' || !isMassNutrient(entry.name)) continue;
    const grams = parseMassGrams(entry.value);
    if (grams === null || grams <= 0 || grams > serving) continue;
    shares.set(entry.id, Math.round(grams / serving * 100) + '%');
  }
  return shares;
}
