/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION QUANTITY                                                                            ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Однозначні маса, об'єм, енергія для QA.                                                         ║
 * ║ ЗАЛЕЖНОСТІ: Mass.                                                                                            ║
 * ║ ПУБЛІЧНИЙ API: parseNutritionQuantity().                                                                     ║
 * ║ ПРИНЦИП: Повторно використовує розбір маси; не прирівнює мл до г.                                            ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { parseMassGrams, parseServingMassGrams } from './mass.js';

function numberWithUnit(value, units) {
  const match = value.trim().match(new RegExp('^(\\d+(?:[ \\u00a0\\u202f]\\d{3})*(?:[.,]\\d+)?|[.,]\\d+)\\s*(' + units + ')$', 'iu'));
  if (!match || /^[1-9]\d{0,2}[.,]\d{3}$/.test(match[1])) return null;
  const n = Number(match[1].replace(/\s/gu, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? { n, unit: match[2].toLowerCase() } : null;
}

export function parseNutritionQuantity(value, basis = false) {
  const input = value.trim();
  const mass = basis ? parseServingMassGrams(input) : parseMassGrams(input);
  if (mass !== null) return { type: 'mass', n: mass };
  if (basis) {
    const counted = input.match(/^(?:\d+\s+)?(?:порція|порция|порцію|порцию|serving|ампула|ampoule|пляшка|bottle)\s*\(([^()]+)\)$/iu);
    const volume = numberWithUnit(counted?.[1] ?? input, 'ml|мл|мілілітр(?:ів|и)?|миллилитр(?:ов|а)?|l|л|літр(?:ів|и)?|литр(?:ов|а)?');
    if (!volume || !volume.n) return null;
    return { type: 'volume', n: /^(?:l|л|літр.*|литр.*)$/iu.test(volume.unit) ? volume.n * 1000 : volume.n };
  }
  const energy = numberWithUnit(input, 'ккал|kcal|кдж|kj');
  return energy ? { type: 'energy', n: /^(?:кдж|kj)$/iu.test(energy.unit) ? energy.n / 4.184 : energy.n } : null;
}
