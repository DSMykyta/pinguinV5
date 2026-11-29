/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION LABELS                                                                              ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Семантичні ключі нутрієнтів для перевірок.                                                      ║
 * ║ ЗАЛЕЖНОСТІ: Templates.                                                                                       ║
 * ║ ПУБЛІЧНИЙ API: normalizeNutritionText(), normalizeNutritionLabel(), getNutrientKey().                        ║
 * ║ ПРИНЦИП: Канонічні назви шаблонів не дублюються; додаткові ключі з main.                                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { resolveTemplateLabel } from './templates.js';
import { findTerm } from '../../core/glossary.js';
export const normalizeNutritionText=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
export const normalizeNutritionLabel=v=>normalizeNutritionText(v).replace(/^(?:[-–—]\s*|(?:з них|из них|of which):?\s*)+/u,'').replace(/[,;:]\s*(?:г|g|мг|mg|мкг|mcg|ккал|kcal)$/u,'').replace(/:$/,'').trim();

const keys={
 energy:/^(?:калорії|калории|енергетична цінність|энергетическая ценность|energy|calories|калорійність|калорийность)$/,
 fat:/^(?:жири|жиры|жир|fat|total fat)$/,
 sat:/^(?:насичені(?: жири| жирні кислоти)?|насыщенные(?: жиры| жирные кислоты)?|saturated(?: fat)?)$/,
 trans:/^(?:транс[- ]?жири|транс[- ]?жиры|трансжирні кислоти|trans fat)$/,
 mono:/^(?:мононенасичені(?: жири| жирні кислоти)?|мононенасыщенные(?: жиры| жирные кислоты)?|monounsaturated(?: fat)?)$/,
 poly:/^(?:поліненасичені(?: жири| жирні кислоти)?|полиненасыщенные(?: жиры| жирные кислоты)?|polyunsaturated(?: fat)?)$/,
 carbs:/^(?:вуглеводи|углеводы|carbohydrates|carbs|total carbohydrate)$/,
 sugar:/^(?:цукор|цукри|цукрів|сахар|сахара|сахаров|sugar|sugars)$/,
 polyols:/^(?:поліоли|полиолы|polyols|sugar alcohols)$/,
 erythritol:/^(?:еритритол|еритрит|эритритол|эритрит|erythritol)$/,
 starch:/^(?:крохмаль|крахмал|starch)$/,
 fiber:/^(?:харчові волокна|пищевые волокна|клітковина|клетчатка|fiber|fibre|dietary fiber|dietary fibre)$/,
 protein:/^(?:білок|білки|белок|белки|protein|proteins)$/,
 salt:/^(?:сіль|соль|salt)$/,
 sodium:/^(?:натрій|натрий|sodium)$/,
 cholesterol:/^(?:холестерин|cholesterol)$/,
 alcohol:/^(?:алкоголь|спирт|alcohol)$/,
 acids:/^(?:органічні кислоти|органические кислоты|organic acids)$/
};
const canonicalKeys = new Map([['Калорії','energy'],['Жири','fat'],['- насичені','sat'],['- трансжири','trans'],['Холестерин','cholesterol'],['Вуглеводи','carbs'],['Харчові волокна','fiber'],['- цукор','sugar'],['Білок','protein'],['Сіль','salt']]);
export function getNutrientKey(value) {
  const label = normalizeNutritionLabel(value);
  const term = findTerm(label,['nutrient']);
  if (term?.systemKey.startsWith('nutrient.')) {
    const id=term.systemKey.slice(9);
    if(id==='added_sugar')return 'addedSugar';
    if(Object.hasOwn(keys,id))return id;
  }
  return canonicalKeys.get(resolveTemplateLabel(label, 'ua')) ??
    (/^(?:added sugars?|доданий цукор|додані цукри|доданого цукру|доданих цукрів|добавленный сахар|добавленные сахара|добавленного сахара)$/iu.test(label) ? 'addedSugar' :
      Object.keys(keys).find(key => keys[key].test(label)));
}

