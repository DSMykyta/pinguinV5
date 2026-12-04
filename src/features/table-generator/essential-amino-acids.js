/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — ESSENTIAL AMINO ACIDS                                                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Спільне розпізнавання дев'яти EAA.                                                              ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                           ║
 * ║ ПУБЛІЧНИЙ API: isEssentialAminoAcid(), getAminoAcidHint().                                                                       ║
 * ║ ПРИНЦИП: Точна назва, без пошуку підрядків і залежності від порції.                                          ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const AMINO = /^(?:[ld][-‑– ]\s*)?(?:histidine|гістидин|гистидин|isoleucine|ізолейцин|изолейцин|leucine|лейцин|lysine|лізин|лизин|methionine|метіонін|метионин|phenylalanine|фенілаланін|фенилаланин|threonine|треонін|треонин|tryptophan|триптофан|valine|валін|валин)(?:\s*\([^()]+\))?$/iu;

export function isEssentialAminoAcid(name) {
  return AMINO.test(name.trim());
}

// Main uses the narrower BCAA label for these three EAA in the table.
const BCAA = /^(?:[lл][-‑– ]?\s*)?(?:isoleucine|ізолейцин|изолейцин|leucine|лейцин|valine|валін|валин)(?:\s*\([^()]+\))?$/iu;
export function getAminoAcidHint(name) {
  return BCAA.test(name.trim()) ? 'BCAA' : isEssentialAminoAcid(name) ? 'EAA' : '';
}
