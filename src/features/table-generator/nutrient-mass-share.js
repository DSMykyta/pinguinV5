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
import { getTemplateEntries, resolveTemplateLabel } from './templates.js';
import { isServingHeader } from './serving-language.js';

// Canonical names and synonyms stay in the existing template owner.
const MASS_LABELS = new Set(getTemplateEntries('nutrition', 'ua').slice(1).map(entry => entry.name));
const ADDED_SUGARS = /^(?:added sugars?|доданий цукор|додані цукри|добавленный сахар)$/iu;

function isMassNutrient(name) {
  return MASS_LABELS.has(resolveTemplateLabel(name, 'ua')) || ADDED_SUGARS.test(name.trim());
}

export function getNutrientMassShares(entries) {
  const shares = new Map();
  let serving = null;
  for (const entry of entries) {
    if (entry.kind === 'separator' || entry.kind === 'heading' ||
        (entry.kind === 'header' && !isServingHeader(entry))) {
      serving = null;
      continue;
    }
    if (isServingHeader(entry)) {
      serving = entry.layout === 'two' ? parseServingMassGrams(entry.value) : null;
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
    if (grams === null || grams > serving) continue;
    const percent = grams / serving * 100;
    const rounded = Number(percent.toFixed(2));
    shares.set(entry.id, percent > 0 && rounded === 0 ? '<0,01%' : String(rounded).replace('.', ',') + '%');
  }
  return shares;
}
