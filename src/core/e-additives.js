/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E-ADDITIVES REGISTRY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідація і читання окремого довідника.
 * ║ ЗАЛЕЖНОСТІ: Sheet Access.
 * ║ ПУБЛІЧНИЙ API: parseEAdditives(), loadEAdditives().
 * ║ ПРИНЦИП: Незалежний реєстр; без дублювання UI і даних.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { projectSheetRows } from './sheet-columns.js';
import { readLocalSheet } from './sheet-access.js';

export const E_ADDITIVE_COLUMNS = Object.freeze(['e_code','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','source_url','type','description_short_uk','description_long_uk','photo_url']);

export function parseEAdditives(rows){
  if(!Array.isArray(rows)||rows.length>10000)throw new Error('Некоректна структура EAdditives');
  try{rows=projectSheetRows(rows,E_ADDITIVE_COLUMNS,{widths:[8,11,12]});}catch(error){throw new Error('Некоректна структура EAdditives: '+error.message);}
  const width=rows[0].length;
  const codes=new Set(), result=[];
  for(const row of rows.slice(1)){
    if(!Array.isArray(row)||row.slice(width).some(value=>String(value??'').trim()))throw new Error('Некоректний рядок EAdditives');
    const values=E_ADDITIVE_COLUMNS.map((_,index)=>String(row[index]??'').trim());
    if(!values.some(Boolean))continue;
    const [code,ua,ru,en,aliasesUa,aliasesRu,aliasesEn,sourceUrl,type,shortDescription,longDescription,photoUrl]=values;
    if(photoUrl){
      let url;try{url=new URL(photoUrl);}catch{throw new Error('Некоректне фото EAdditives');}
      if(url.protocol!=='https:'||url.username||url.password)throw new Error('Некоректне фото EAdditives');
    }
    if(!/^E\d{3,4}(?:[a-z])?(?:\([a-z0-9]+\))?$/i.test(code)||codes.has(code.toLowerCase())||!ua||!ru||!en)
      throw new Error('Некоректний або повторний E-код: '+code);
    codes.add(code.toLowerCase());
    const types=Object.freeze([...new Set(type.split(';').map(value=>value.trim()).filter(Boolean))]);
    result.push(Object.freeze({id:code,code,name:ua,ua,ru,en,aliases:[aliasesUa,aliasesRu,aliasesEn].filter(Boolean).join('; '),aliasesUa,aliasesRu,aliasesEn,sourceUrl,type,types,shortDescription,longDescription,photoUrl}));
  }
  return Object.freeze(result);
}

export async function loadEAdditives({fetcher=globalThis.fetch}={}){
  const data=await readLocalSheet('translationEAdditives',{fetcher,label:'EAdditives'});
  return parseEAdditives(data?.rows);
}


export const E_ADDITIVE_GUIDE_COLUMNS=Object.freeze(['id','title_uk','description_uk','examples_uk','source_url']);
export function parseEAdditiveGuide(rows){
  if(!Array.isArray(rows)||rows.length>100)throw new Error('Некоректна структура довідки E-добавок');
  const projected=projectSheetRows(rows,E_ADDITIVE_GUIDE_COLUMNS);
  const seen=new Set(),result=[];
  for(const row of projected.slice(1)){
    const [id,title,description,examples,sourceUrl]=E_ADDITIVE_GUIDE_COLUMNS.map((_,i)=>String(row[i]??'').trim());
    if(![id,title,description,examples,sourceUrl].some(Boolean))continue;
    if(!id||seen.has(id)||!title||!description)throw new Error('Некоректний запис довідки E-добавок');
    const url=new URL(sourceUrl);
    if(url.protocol!=='https:'||url.username||url.password)throw new Error('Некоректне джерело довідки');
    seen.add(id);
    result.push(Object.freeze({id,title,description,examples,sourceUrl:url.href}));
  }
  if(!result.length)throw new Error('Довідка E-добавок порожня');
  return Object.freeze(result);
}
export async function loadEAdditiveGuide({fetcher=globalThis.fetch}={}){
  const data=await readLocalSheet('translationEAdditiveGuide',{fetcher,label:'EAdditiveGuide'});
  return parseEAdditiveGuide(data?.rows);
}
