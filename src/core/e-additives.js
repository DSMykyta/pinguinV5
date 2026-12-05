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

// The guide is an ordinary Google Doc, independent of the additive registry.
export const E_ADDITIVE_GUIDE_ID='1BD4709CLFkX-tX3bznmzdd3te8Bp_KBOWGNFpL9hEfA';
export const E_ADDITIVE_GUIDE_URL='https://docs.google.com/document/d/'+E_ADDITIVE_GUIDE_ID+'/edit';
export async function loadEAdditiveGuide({fetcher=globalThis.fetch,signal}={}){
  const response=await fetcher('/api/sheets-read?source=eAdditiveGuide',{
    headers:{Accept:'application/json'},cache:'no-store',
    signal:signal?AbortSignal.any([signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(35000),
  });
  // Only an unavailable document operation may use the non-sensitive,
  // versioned text export. Authorization failures are never bypassed.
  if([404,501,502,503,504].includes(response.status)){
    const backup=await fetcher('/help/e-additives.md',{signal,cache:'no-store'});
    if(!backup.ok)throw new Error('Довідка недоступна');
    const markdown=await backup.text();
    if(!markdown.trim()||markdown.length>50000||!/^## /m.test(markdown))
      throw new Error('Некоректна резервна довідка');
    const paragraphs=markdown.trim().split(/\r?\n\s*\r?\n/).map(block=>{
      const heading=/^##\s+/.test(block);
      return {text:heading?block.replace(/^##\s+/,''):block,heading};
    });
    return Object.assign(paragraphs,{cached:true});
  }
  if(!response.ok)throw new Error('Довідка недоступна');
  const data=await response.json();
  if(!Array.isArray(data?.paragraphs)||!data.paragraphs.length||data.paragraphs.length>500||
    data.paragraphs.some(p=>!p||typeof p.text!=='string'||typeof p.heading!=='boolean')||
    data.paragraphs.reduce((n,p)=>n+p.text.length,0)>50000)
    throw new Error('Некоректна довідка');
  return data.paragraphs;
}
