/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINTS                                                                               ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція незалежних розрахунків.                                                              ║
 * ║ ЗАЛЕЖНОСТІ: Nutrient Mass Share, Essential Amino Acids, Nutrition Quality.                                                      ║
 * ║ ПУБЛІЧНИЙ API: getTableRowHints().                                                                           ║
 * ║ ПРИНЦИП: Похідні дані snapshot, без DOM, сховища чи експорту.                                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getNutrientMassShares } from './nutrient-mass-share.js';
import { getAminoAcidHint } from './essential-amino-acids.js';
import { getNutritionQualityHints } from './nutrition-quality.js';

export function getTableRowHints(entries, capabilities, language) {
  const shares = capabilities.nutrientMassShare ? getNutrientMassShares(entries, capabilities, language) : new Map();
  const quality = capabilities.nutritionQualityHints ? getNutritionQualityHints(entries, capabilities, language) : new Map();
  const hints = new Map();
  for (const entry of entries) {
    const data = entry.kind === 'data' && entry.layout === 'two';
    const massShare = data ? shares.get(entry.id) ?? '' : '';
    const amino = data && capabilities.essentialAminoAcidHints ? getAminoAcidHint(entry.name) : '';
    const checks = quality.get(entry.id) ?? [];
    if (massShare || amino || checks.length) hints.set(entry.id, { massShare, essential: Boolean(amino), amino, checks });
  }
  return hints;
}
