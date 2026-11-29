/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION CLAIMS                                                                              ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Порогові інформаційні Badge з main.                                                             ║
 * ║ ЗАЛЕЖНОСТІ: Sugar Claims.                                                                                    ║
 * ║ ПУБЛІЧНИЙ API: addNutritionClaimHints().                                                                     ║
 * ║ ПРИНЦИП: Пороги МОЗ №1145 — внутрішній скринінг, не сертифікація.                                            ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getSugarClaim } from './sugar-claims.js';

export function addNutritionClaimHints({ basis, get, idx, put, ingredientBlocks, addedSugarDeclared = false }) {
  const valid = key => get(key) !== null;
  const mass = basis?.type === 'mass', liquid = basis?.type === 'volume';
  const per = key => basis && valid(key) ? get(key) * 100 / basis.n : null;
  const le = (a,b) => a !== null && a <= b + 1e-9;
  const ge = (a,b) => a !== null && a + 1e-9 >= b;
  const fmt = v => Number(v.toFixed(4)).toLocaleString('uk-UA');
  const basisLabel = liquid ? '100 мл' : '100 г';
  const threshold = (key,limit,unit='г') => 'Фактично: '+fmt(per(key))+' '+unit+'/'+basisLabel+'. Допустимо: ≤ '+fmt(limit)+' '+unit+'/'+basisLabel+'.';
  const claim = (key,label,detail='') => put(idx(key),label,detail);
  const e = get('energy');
  const sugar = getSugarClaim({ basis, grams: get('sugar'), ingredientBlocks, addedSugar: get('addedSugar'), addedSugarDeclared });
  if (sugar) claim('sugar', sugar, sugar === 'No Added Sugar'
    ? 'Попередній лексичний скринінг; підтвердьте рецептуру, технологічну мету і маркування у виробника.'
    : threshold('sugar', sugar === 'Sugar Free' ? .5 : liquid ? 2.5 : 5));
  if(basis){
   if(le(per('fat'),.5))claim('fat','Fat Free',threshold('fat',.5));
   else if(le(per('fat'),liquid?1.5:3))claim('fat','Low Fat',threshold('fat',liquid?1.5:3)+' Для молока діють окремі правила.');
   const saltKey=valid('salt')?'salt':'sodium',s=per(saltKey),salt=s===null?null:s*(saltKey==='sodium'?2.5:1);
   const saltDetail=limit=>'Еквівалент солі: '+fmt(salt)+' г/'+basisLabel+'. Допустимо: ≤ '+fmt(limit)+' г/'+basisLabel+'. Для води діють окремі правила.';
   if(le(salt,.0125))claim(saltKey,'Salt Free',saltDetail(.0125));
   else if(le(salt,.1))claim(saltKey,'Very Low Salt',saltDetail(.1));
   else if(le(salt,.3))claim(saltKey,'Low Salt',saltDetail(.3));
   if(liquid&&le(per('energy'),4))claim('energy','Calorie Free',threshold('energy',4,'ккал'));
   else if(le(per('energy'),liquid?20:40))claim('energy','Low Calorie',threshold('energy',liquid?20:40,'ккал'));
   
  }
  const fiberEnergy=e>0&&valid('fiber')?get('fiber')*100/e:null;
  const fiberDetail=(g,kcal)=>[mass&&valid('fiber')?'Фактично: '+fmt(per('fiber'))+' г/100 г.':'',fiberEnergy!==null?'Фактично: '+fmt(fiberEnergy)+' г/100 ккал.':'','Поріг: ≥ '+fmt(g)+' г/100 г або ≥ '+fmt(kcal)+' г/100 ккал.'].filter(Boolean).join(' ');
  if((mass&&ge(per('fiber'),6))||ge(fiberEnergy,3))claim('fiber','High Fiber',fiberDetail(6,3));
  else if((mass&&ge(per('fiber'),3))||ge(fiberEnergy,1.5))claim('fiber','Source of Fiber',fiberDetail(3,1.5));
  if(e>0&&valid('protein')){const share=get('protein')*400/e;if(ge(share,20))claim('protein','High Protein','Фактично: '+fmt(share)+'% енергії з білка. Поріг: ≥ 20%.');else if(ge(share,12))claim('protein','Source of Protein','Фактично: '+fmt(share)+'% енергії з білка. Поріг: ≥ 12%.');}

}
