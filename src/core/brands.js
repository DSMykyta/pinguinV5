/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS REGISTRY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідує та читає окремий реєстр брендів.
 * ║ ЗАЛЕЖНОСТІ: Sheet Access.
 * ║ ПУБЛІЧНИЙ API: BRAND_COLUMNS, parseBrands(), loadBrands().
 * ║ ПРИНЦИП: Окремий реєстр, один транспорт.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { readLocalSheet } from './sheet-access.js';

export const BRAND_COLUMNS=Object.freeze(['local_id','notation','aliases','source_url','country_uk','description_short_uk','description_short_ru']);
export function parseBrands(rows){
  if(!Array.isArray(rows)||rows.length>10000||!Array.isArray(rows[0])||
    rows[0].slice(0,BRAND_COLUMNS.length).join('|')!==BRAND_COLUMNS.join('|')||
    rows[0].slice(BRAND_COLUMNS.length).some(value=>String(value??'').trim()))
    throw new Error('Некоректна структура Brands');
  const ids=new Set(),result=[];
  for(const row of rows.slice(1)){
    if(!Array.isArray(row)||row.slice(BRAND_COLUMNS.length).some(value=>String(value??'').trim()))throw new Error('Некоректний рядок Brands');
    const [id,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu]=BRAND_COLUMNS.map((_,i)=>String(row[i]??'').trim());
    if(![id,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu].some(Boolean))continue;
    if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))||ids.has(id)||!name)
      throw new Error('Некоректний або повторний ID Brands: '+id);
    if(sourceUrl){
      let url;try{url=new URL(sourceUrl);}catch{throw new Error('Некоректне джерело Brands');}
      if(url.protocol!=='https:'||url.username||url.password)throw new Error('Некоректне джерело Brands');
    }
    ids.add(id);
    result.push(Object.freeze({id,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu}));
  }
  return Object.freeze(result);
}
export async function loadBrands({fetcher=globalThis.fetch}={}){
  const data=await readLocalSheet('translationBrands',{fetcher,label:'Brands'});
  return parseBrands(data?.rows);
}
