/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION CHECKS                                                                              ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірки узгодженості нутрієнтів і порцій.                                                     ║
 * ║ ЗАЛЕЖНОСТІ: Nutrition Quantity, Nutrition Labels, Sugar Claims.                                              ║
 * ║ ПУБЛІЧНИЙ API: getNutritionSections(), addNutritionCheckHints().                                             ║
 * ║ ПРИНЦИП: Не виправляє дані; пороги та допуски з main.                                                        ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { parseNutritionQuantity } from './nutrition-quantity.js';
import { getNutrientKey, normalizeNutritionText } from './nutrition-labels.js';
import { stopsNutritionSection } from './sugar-claims.js';

export function getNutritionSections(rows, put) {
  const sections = [];
  const starts = rows.map((row,i) => row.serving ? i : -1).filter(i => i >= 0);
  for (let k = 0; k < starts.length; k++) {
    const start = starts[k], end = starts[k+1] ?? rows.length;
    const basis = rows[start].single ? null : parseNutritionQuantity(rows[start].right, true);
    const data = new Map(), seen = new Map();
    for (let i = start+1; i < end; i++) {
      const row = rows[i];
      if (stopsNutritionSection(row)) break;
      if (row.single || row.omitted) continue;
      const key = getNutrientKey(row.left);
      if (!key) continue;
      if (seen.has(key)) {
        put(seen.get(key), 'Duplicate', 'Повторний показник.', 'red');
        put(i, 'Duplicate', 'Повторний показник.', 'red');
        if (data.has(key)) data.get(key).duplicate = true;
        continue;
      }
      seen.set(key, i);
      if (!normalizeNutritionText(row.right)) {
        if (['energy','fat','sat','carbs','sugar','protein','salt'].includes(key)) put(i, 'Missing Value', 'Заповніть значення.', 'red');
        continue;
      }
      const q = parseNutritionQuantity(row.right);
      if (!q || q.type !== (key === 'energy' ? 'energy' : 'mass')) {
        put(i, 'Unit Check', 'Перевірте число та одиницю.', 'yellow');
        continue;
      }
      data.set(key,{i,v:q.n});
    }
    const get = key => { const x=data.get(key); return x && !x.duplicate ? x.v : null; };
    sections.push({start,end,basis,get,idx:key=>data.get(key)?.i,addedSugarDeclared:seen.has('addedSugar')});
  }
  return sections;
}

export function addNutritionCheckHints({ start, end, basis, get, idx, put, ingredientBlocks: blocks }) {
  const valid = key => get(key) !== null;
  const mass = basis?.type === 'mass';
  const per = key => basis && valid(key) ? get(key) * 100 / basis.n : null;
  const e = get('energy');
  if (mass && per('polyols') !== null && per('polyols') > 10)
    put(idx('polyols'),'Polyol Warning','Перевірте частку саме доданих поліолів і наявність попередження.','yellow');
  if (valid('salt') && valid('sodium') && Math.abs(get('salt') - get('sodium') * 2.5) > .1)
    put(idx('salt'),'Unit Check','Сіль та натрій не узгоджуються: сіль = натрій × 2,5.','yellow');
  if (e !== null && valid('protein') && get('protein') * 4 > e + Math.max(1, e * .02))
    put(idx('energy'),'Calorie Check','Енергія лише з білка перевищує зазначену калорійність.','yellow');
  if (valid('addedSugar') && valid('sugar') && get('addedSugar') > get('sugar') + .1)
    put(idx('addedSugar'),'Sugar Error','Доданий цукор перевищує загальний.','red');
  const excess=(parent,children,label)=>{if(valid(parent)){const sum=children.reduce((s,k)=>s+(get(k)??0),0);if(sum>get(parent)+.1)put(idx(parent),label,'Сума підвидів '+Number(sum.toFixed(4))+' г > '+get(parent)+' г.','red');}};
  if(valid('sugar')&&valid('carbs')&&get('sugar')>get('carbs')+.1)put(idx('sugar'),'Sugar Error','Цукри перевищують вуглеводи.','red');
  excess('carbs',['sugar','polyols','starch'],'Carb Error');excess('fat',['sat','trans','mono','poly'],'Fat Error');
  if(mass){const sum=['fat','carbs','protein','fiber','salt','alcohol','acids'].reduce((s,k)=>s+(get(k)??0),0);if(sum>basis.n+Math.max(.2,basis.n*.01))put(start,'Mass Error','Сума '+Number(sum.toFixed(3))+' г > маса порції '+basis.n+' г.','red');}
  if(e!==null&&['fat','carbs','protein'].every(valid)){
   const p=get('polyols')??0,er=get('erythritol')??0,c=get('carbs');
   const text=blocks.filter(b=>b.i>start&&b.i<end).map(b=>b.text).join(' ');
   const uncertain=/(?:мальтит|maltitol|сорбіт|сорбит|sorbitol|ксиліт|ксилит|xylitol|еритрит|эритрит|erythritol|ізомальт(?!о)|изомальт(?!о)|поліол|полиол|polyols)/iu.test(text)&&!valid('polyols');
   if(p<=c+.1&&er<=p+.1&&!uncertain){
    const high=get('fat')*9+(c-p)*4+(p-er)*2.4+get('protein')*4+(get('fiber')??0)*2+(get('alcohol')??0)*7+(get('acids')??0)*3;
    const low=valid('erythritol')?high:high-p*2.4;
    if(Math.max(0,low-e,e-high)>Math.max(10,e*.1))put(idx('energy'),'Calorie Check','Орієнтовно '+Math.round(low)+(high-low>.1?'–'+Math.round(high):'')+' ккал; перевірте округлення та інші джерела енергії.','yellow');
   }
  }
}
