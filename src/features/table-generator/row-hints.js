/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINTS                                                                               ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція незалежних розрахунків.                                                              ║
 * ║ ЗАЛЕЖНОСТІ: Nutrient Mass Share, Essential Amino Acids.                                                      ║
 * ║ ПУБЛІЧНИЙ API: getTableRowHints().                                                                           ║
 * ║ ПРИНЦИП: Похідні дані snapshot, без DOM, сховища чи експорту.                                                ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getNutrientMassShares } from './nutrient-mass-share.js';
import { isEssentialAminoAcid } from './essential-amino-acids.js';

export function getTableRowHints(entries, capabilities) {
  const shares = capabilities.nutrientMassShare ? getNutrientMassShares(entries) : new Map();
  const hints = new Map();
  for (const entry of entries) {
    if (entry.kind !== 'data' || entry.layout !== 'two') continue;
    const massShare = shares.get(entry.id) ?? '';
    const essential = capabilities.essentialAminoAcidHints && isEssentialAminoAcid(entry.name);
    if (massShare || essential) hints.set(entry.id, { massShare, essential });
  }
  return hints;
}
