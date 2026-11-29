/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SUGAR CLAIMS                                                                                  ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Скринінг доданого цукру та інгредієнтів.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Nutrition Labels.                                                                                ║
 * ║ ПУБЛІЧНИЙ API: getSugarClaim(), assessSugarIngredients(), getIngredientSections().                            ║
 * ║ ПРИНЦИП: Лексична підказка не підтверджує рецептуру; не експортується.                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { normalizeNutritionText } from './nutrition-labels.js';
import { isIngredientTitle } from '../../core/glossary.js';

export const ADDED_SUGAR_PATTERN = /(?<![\p{L}\p{N}])(?:цукор|цукр(?:у|ом|и|ів|ами|ова|овий|ове|ові)|сахар(?:а|у|ом|ы|ов|ами|ный|ная|ное|ные)?|sugars?|декстроз\p{L}*|dextrose|глюкоз\p{L}*|glucose|фруктоз\p{L}*|fructose|сахароз\p{L}*|сукроз\p{L}*|sucrose|мальтоз\p{L}*|maltose|лактоз\p{L}*|lactose|галактоз\p{L}*|galactose|трегалоз\p{L}*|trehalose|рибоз\p{L}*|ribose|сироп\p{L}*|syrups?|паток\p{L}*|molasses|мелас\p{L}*|мед|мёд|меда|меду|honey|нектар\p{L}*|nectar|джем\p{L}*|jam|повидл\p{L}*|фініков\p{L}*|фиников\p{L}*|date paste|концентрат\p{L}*\s+(?:\p{L}+\s+){0,2}(?:соку|сока|соків|соков)|(?:fruit|juice|apple|grape)\s+(?:juice\s+)?concentrate)(?![\p{L}\p{N}])/u;

// Potentially sweetening foods or carbohydrate preparations. Their actual
// composition/technological purpose needs confirmation; these are NOT proof
// of added sugars. Polyol additives and steviol glycosides remain eligible.
const UNCERTAIN_SUGAR_PATTERN = /(?<![\p{L}\p{N}])(?:пюре|pur[ée]e?s?|fruit\s+(?:paste|powder|juice|pulp)|(?:фруктов|плодов|ягідн|ягодн|яблучн|яблочн|бананов|грушев|виноградн)\p{L}*\s+(?:паст|порош|сік|сок|м'якот|м’якот|мякот)\p{L}*|(?:паст|порош|сік|сок|м'якот|м’якот|мякот)\p{L}*\s+(?:фрукт|плод|ягід|ягод|яблу|яблок|банан|груш|виноград)\p{L}*|сухофрукт\p{L}*|родзинк\p{L}*|изюм\p{L}*|raisins?|dried\s+fruit|(?:солодов|солод)\p{L}*\s+(?:екстракт|экстракт)\p{L}*|(?:екстракт|экстракт)\p{L}*\s+солод\p{L}*|malt\s+extract|(?:[іи]зомальто|фрукто|галакто)[ -]?ол[іи]госахарид\p{L}*|(?:isomalto|fructo|galacto)[ -]?oligosaccharides?|IMO|FOS|GOS|(?:гідроліз|гидролиз)\p{L}*\s+(?:крохмал|крахмал)\p{L}*|starch\s+hydrolysate)(?![\p{L}\p{N}])/iu;

export function ingredientHeading(value) {
    const normalized=normalizeNutritionText(value);
    const [heading,...rest]=normalized.split(':');
    if(isIngredientTitle(heading))return [normalized,rest.join(':').trim()];
    return normalized.match(/^(?:інгредієнти|ингредиенты|ingredients|склад|состав|інші інгредієнти|другие ингредиенты|other ingredients)\s*(?::\s*(.*))?$/u);
}

// Presence and claim eligibility are separate: a blocking ingredient is
// still a populated ingredient field.
export function hasIngredientText(value) {
  const input = normalizeNutritionText(value);
  return /\p{L}{2}/u.test(input) &&
    !/^(?:не вказано|не указано|не зазначено|відсутні дані|нет данных|немає даних|n\/a|unknown|введіть значення|введите значение|інгредієнти|ингредиенты|ingredients|склад|состав|інші інгредієнти|other ingredients|неизвестно|невідомо|not available|not specified|none|відсутні|отсутствуют)[.!]?$/u.test(input);
}

export function assessSugarIngredients(value) {
  const input = normalizeNutritionText(value);
  if (!hasIngredientText(input)) return { state: 'missing', reason: '' };
  const explicit = input.match(ADDED_SUGAR_PATTERN);
  if (explicit) return { state: 'blocked', reason: explicit[0] };
  const uncertain = input.match(UNCERTAIN_SUGAR_PATTERN);
  if (uncertain) return { state: 'review', reason: uncertain[0] };
  return { state: 'eligible', reason: '' };
}

export function ingredientListEligible(value) {
  return assessSugarIngredients(value).state === 'eligible';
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
  if (!Number.isFinite(grams) || grams < 0 || (basis?.type === 'mass' && grams > basis.n) ||
      (addedSugarDeclared && Number.isFinite(addedSugar) && addedSugar > grams + .1)) return null;
  if (basis && grams * 100 / basis.n <= .5 + 1e-10) return 'Sugar Free';
  if (ingredientBlocks.length && ingredientBlocks.every(block => ingredientListEligible(block.text)) &&
      (!addedSugarDeclared || addedSugar === 0)) return 'No Added Sugar';
  if (basis && grams * 100 / basis.n <= (basis.type === 'volume' ? 2.5 : 5) + 1e-10) return 'Low Sugar';
  return null;
}

