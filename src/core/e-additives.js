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

import { readLocalSheet } from './sheet-access.js';

export const E_ADDITIVE_COLUMNS = Object.freeze(['e_code','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','source_url','type','description_short_uk','description_long_uk','photo_url']);

export function parseEAdditives(rows){
  const header=Array.isArray(rows?.[0])?[...rows[0]]:null;
  while(header?.length&&!header.at(-1))header.pop();
  const width=header?.length;
  if(!Array.isArray(rows)||rows.length>10000||!Array.isArray(header)||
    ![8,11,12].includes(width)||!header.every((value,index)=>value===E_ADDITIVE_COLUMNS[index]))
    throw new Error('Некоректна структура EAdditives');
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
