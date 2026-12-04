/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS REGISTRY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідує та читає окремий реєстр брендів.
 * ║ ЗАЛЕЖНОСТІ: Sheet Access.
 * ║ ПУБЛІЧНИЙ API: BRAND_COLUMNS, parseBrands(), splitBrands(), loadBrands().
 * ║ ПРИНЦИП: Окремий реєстр, один транспорт.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { projectSheetRows } from './sheet-columns.js';
import { readLocalSheet } from './sheet-access.js';

export const BRAND_COLUMNS=Object.freeze(['local_id','parent_id','notation','aliases','source_url','country_uk','description_short_uk','description_short_ru','photo_url']);
export function parseBrands(rows){
  if(!Array.isArray(rows)||rows.length>10000)throw new Error('Некоректна структура Brands');
  try{rows=projectSheetRows(rows,BRAND_COLUMNS,{widths:[8,9]});}catch(error){throw new Error('Некоректна структура Brands: '+error.message);}
  const ids=new Set(),result=[];
  for(const row of rows.slice(1)){
    if(!Array.isArray(row)||row.slice(BRAND_COLUMNS.length).some(value=>String(value??'').trim()))throw new Error('Некоректний рядок Brands');
    const [id,parentId,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu,photoUrl]=BRAND_COLUMNS.map((_,i)=>String(row[i]??'').trim());
    if(![id,parentId,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu,photoUrl].some(Boolean))continue;
    if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(Number(id))||ids.has(id)||!name)
      throw new Error('Некоректний або повторний ID Brands: '+id);
    if(sourceUrl){
      let url;try{url=new URL(sourceUrl);}catch{throw new Error('Некоректне джерело Brands');}
      if(url.protocol!=='https:'||url.username||url.password)throw new Error('Некоректне джерело Brands');
    }
    if(photoUrl){
      let url;try{url=new URL(photoUrl);}catch{throw new Error('Некоректне фото Brands');}
      if(url.protocol!=='https:'||url.username||url.password)throw new Error('Некоректне фото Brands');
    }
    ids.add(id);
    result.push(Object.freeze({id,parentId,name,aliases,sourceUrl,countryUk,descriptionShortUk,descriptionShortRu,photoUrl}));
  }
  // Resolve only after reading every record, so row order is immaterial.
  const byId=new Map(result.map(record=>[record.id,record]));
  const checked=new Set();
  for(const record of result){
    const path=new Set();
    let current=record;
    while(current&&!checked.has(current.id)){
      if(path.has(current.id))throw new Error('Циклічний parent_id Brands: '+current.id);
      path.add(current.id);
      if(!current.parentId)break;
      if(!byId.has(current.parentId))throw new Error('Невідомий parent_id Brands: '+current.parentId);
      current=byId.get(current.parentId);
    }
    for(const id of path)checked.add(id);
  }
  return Object.freeze(result);
}
export function splitBrands(records){
  const byId=new Map(records.map(row=>[row.id,row]));
  return Object.freeze({
    brands:Object.freeze(records.filter(row=>!row.parentId)),
    lines:Object.freeze(records.filter(row=>row.parentId).map(row=>Object.freeze({...row,parentName:byId.get(row.parentId).name}))),
  });
}
export async function loadBrands({fetcher=globalThis.fetch}={}){
  const data=await readLocalSheet('translationBrands',{fetcher,label:'Brands'});
  return parseBrands(data?.rows);
}
