/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SUGAR CLAIMS                                                                                  ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Скринінг доданого цукру та інгредієнтів.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Nutrition Labels.                                                                                ║
 * ║ ПУБЛІЧНИЙ API: getSugarClaim(), getIngredientSections(), stopsNutritionSection().                            ║
 * ║ ПРИНЦИП: Лексична підказка не підтверджує рецептуру; не експортується.                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { normalizeNutritionText } from './nutrition-labels.js';

export const ADDED_SUGAR_PATTERN = /(?<![\p{L}\p{N}])(?:цукор|цукр(?:у|ом|и|ів|ами|ова|овий|ове|ові)|сахар(?:а|у|ом|ы|ов|ами|ный|ная|ное|ные)?|sugars?|декстроз\p{L}*|dextrose|глюкоз\p{L}*|glucose|фруктоз\p{L}*|fructose|сахароз\p{L}*|сукроз\p{L}*|sucrose|мальтоз\p{L}*|maltose|лактоз\p{L}*|lactose|галактоз\p{L}*|galactose|трегалоз\p{L}*|trehalose|рибоз\p{L}*|ribose|сироп\p{L}*|syrups?|паток\p{L}*|molasses|мелас\p{L}*|мед|мёд|меда|меду|honey|нектар\p{L}*|nectar|джем\p{L}*|jam|повидл\p{L}*|фініков\p{L}*|фиников\p{L}*|date paste|концентрат\p{L}*\s+(?:\p{L}+\s+){0,2}(?:соку|сока|соків|соков)|(?:fruit|juice|apple|grape)\s+(?:juice\s+)?concentrate)(?![\p{L}\p{N}])/u;

export function ingredientHeading(value) {
    return normalizeNutritionText(value).match(/^(?:інгредієнти|ингредиенты|ingredients)\s*(?::\s*(.*))?$/u);
}

export function ingredientListEligible(value) {
    const input=normalizeNutritionText(value);
    if(!/\p{L}{2}/u.test(input)||/^(?:[-–—\s.]*|(?:не вказано|не указано|не зазначено|відсутні дані|нет данных|немає даних|n\/a|unknown|введіть значення|введите значение|інгредієнти|ингредиенты|ingredients)[.!]?)$/u.test(input)) return false;
    // Conservative lexical screen: added mono/disaccharides and common sweetening foods.
    // Polyols and permitted sweetener additives (e.g. maltitol, sucralose) are not sugars.
    const blocked=ADDED_SUGAR_PATTERN;
    return !blocked.test(input);
}

export const stopsNutritionSection=r=>r.separator||r.header||ingredientHeading(r.left)||/^(?:застереження|попередження|предупреждение|рекомендац|умови зберігання|условия хранения|warning|storage|алергени|аллергены|склад може|состав может)/u.test(normalizeNutritionText(r.left));
export function getIngredientSections(rows){
 const out=[];
 for(let i=0;i<rows.length;i++){
  const h=ingredientHeading(rows[i].left);if(!h)continue;
  const fields=[];
  if(h[1])fields.push({i,side:'left',text:rows[i].left});
  if(!rows[i].single&&normalizeNutritionText(rows[i].right))fields.push({i,side:'right',text:rows[i].right});
  for(let j=i+1;j<rows.length;j++){const r=rows[j];if(stopsNutritionSection(r)||r.serving)break;if(!normalizeNutritionText(r.left)&&!normalizeNutritionText(r.right))continue;if(!r.single)break;if(normalizeNutritionText(r.left))fields.push({i:j,side:'left',text:r.left});}
  out.push({i,fields,text:fields.map(f=>f.i===i&&f.side==='left'?String(f.text).split(':').slice(1).join(':'):f.text).join(' ')});
 }
 return out;
}

export function getSugarClaim({ basis, grams, ingredientBlocks, addedSugar, addedSugarDeclared = false }) {
  if (grams === null || grams === undefined) return null;
  if (basis && grams * 100 / basis.n <= .5 + 1e-10) return 'Sugar Free';
  if (ingredientBlocks.length && ingredientBlocks.every(block => ingredientListEligible(block.text)) &&
      (!addedSugarDeclared || addedSugar === 0)) return 'No Added Sugar';
  if (basis && grams * 100 / basis.n <= (basis.type === 'volume' ? 2.5 : 5) + 1e-10) return 'Low Sugar';
  return null;
}

export function hasIngredientText(value) {
  return /\p{L}{2}/u.test(normalizeNutritionText(value)) &&
    (ingredientListEligible(value) || ADDED_SUGAR_PATTERN.test(normalizeNutritionText(value)));
}
