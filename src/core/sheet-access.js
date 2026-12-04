/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET ACCESS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдиний режим читання відкритих книг і підготовка приватного транспорту.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: SHEETS_ACCESS_MODE, publicSheetBooks, readPublicSheet(), readLocalSheet(), parseSheetCsv().
 * ║ ПРИНЦИП: Єдина конфігурація, без секретів у клієнті.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


// All application builds use the authenticated API. Unbundled Node utilities
// and the isolated UI fixture server retain the explicit public test transport.
export const SHEETS_ACCESS_MODE = typeof __PG_UI_TEST__ === 'undefined' || __PG_UI_TEST__ ? 'public' : 'authenticated';
const book=(id,sheets)=>Object.freeze({id,sheets:Object.freeze(sheets)});
// Only link-readable books; no Users, Roles, Tasks or private Price data.
// IDs and GIDs checked against actual Google Sheets metadata, 2026-11-29.
// Translations is intended to become link-readable during local development;
// Google still controls its actual permission, not this catalog.
export const publicSheetBooks=Object.freeze({
  main:book('1iFOCQUbisLprSfIkfCar3Oc5f8JW12kA0dpHzjEXSsk',{
    Banned:1742878044,Brands:653695455,BrandLines:1150452478,Glossary:90240383,
    Mapper_Marketplaces:1967713026,Mapper_Categories:373282626,Mapper_Characteristics:1574142272,
    Mapper_Options:1060760105,Mapper_MP_Categories:1018694135,Mapper_MP_Characteristics:461227658,
    Mapper_MP_Options:1890025776,Mapper_Map_Categories:413806813,Mapper_Map_Characteristics:733797569,
    Mapper_Map_Options:1405967910,'Характеристики':2053440151,'Аркуш26':151810138,'АЛО КАТЕГОРІЇ!':422022966}),
  texts:book('1qQ2ob8zsgSfE1G64SorpdbW0xYLOdPfw_cbAH23xUhM',{
    mogutaBADTexts:0,mogutaexts:957466918,property:1040426431,blog_export:306865339,
    'text-SM':327986443,'text-FS':559228099,'etalon-nameFormed':916076151,Glossary:2139266613}),
  products:book('1m4OfDUhdbqFKSVJJeWVYjGGTdCycshQeGRiYEulx8bE',{
    Products:0,ProductVariants:649136452,ProductGroups:1873654597,RedirectTarget:1641646787,Banners:1208466784,Blog:908847151}),
  translations:book('1WDVxIN6WYeZjYlcJNWQFeMh92NxymvqOVOKB5kuBtbQ',{Terms:965192279,ServingForms:1001,Corrections:1006,Units:1004,ScientificNames:1010,BrandedIngredients:1011,Morphology:1012,Connectors:1013,Normalization:1014,EAdditives:1007,EAdditiveGuide:1016,BannedClaims:208671340,Brands:1015}),
});
const operation=(book,sheet,columns='A:Z')=>Object.freeze({book,sheet,columns,maxRows:sheet==='Morphology'?20000:10000});
const translationColumns=sheet=>sheet==='Brands'?'A:I':['ScientificNames','BrandedIngredients','EAdditiveGuide'].includes(sheet)?'A:E':sheet==='ServingForms'?'A:O':['EAdditives','Morphology','Connectors'].includes(sheet)?'A:L':sheet==='Normalization'?'A:F':sheet==='BannedClaims'?'A:J':'A:K';
export const sheetReadOperations=Object.freeze({
  ...Object.fromEntries(Object.entries(publicSheetBooks).flatMap(([name,entry])=>
    Object.keys(entry.sheets).map(sheet=>[name+'.'+sheet,operation(name,sheet,
      name==='translations'?translationColumns(sheet):'A:Z')]))),
  banned:operation('main','Banned'),
  glossary:operation('main','Glossary'),
  translationTerms:operation('translations','Terms','A:K'),
  translationForms:operation('translations','ServingForms','A:O'),
  translationCorrections:operation('translations','Corrections','A:K'),
  translationUnits:operation('translations','Units','A:K'),
  translationScientificNames:operation('translations','ScientificNames','A:E'),
  translationBrandedIngredients:operation('translations','BrandedIngredients','A:E'),
  translationMorphology:operation('translations','Morphology','A:L'),
  translationConnectors:operation('translations','Connectors','A:L'),
  translationNormalization:operation('translations','Normalization','A:F'),
  translationEAdditives:operation('translations','EAdditives','A:L'),
  translationEAdditiveGuide:operation('translations','EAdditiveGuide','A:E'),
  translationBannedClaims:operation('translations','BannedClaims','A:J'),
  translationBrands:operation('translations','Brands','A:I'),
});
export const glossaryReadOperations=Object.freeze({terms:'translationTerms',servingForms:'translationForms',corrections:'translationCorrections',units:'translationUnits',scientificNames:'translationScientificNames',brandedIngredients:'translationBrandedIngredients',morphologySheet:'translationMorphology',connectors:'translationConnectors',normalization:'translationNormalization'});
export function assembleGlossarySnapshot(parts){
  const keys=Object.keys(glossaryReadOperations);
  if(parts.length!==keys.length||parts.some(s=>!Array.isArray(s?.rows)||s.potentiallyTruncated))
    throw new Error('Incomplete glossary or range limit reached');
  return Object.fromEntries(keys.map((k,i)=>[k,parts[i].rows]));
}
export function resolveSheetOperation(key){
  if(typeof key!=='string'||!Object.hasOwn(sheetReadOperations,key))throw new Error('Unsupported sheet read operation');
  return sheetReadOperations[key];
}
export async function readPublicSheet(key,{fetcher=globalThis.fetch,environment={}}={}){
  const source=resolveSheetOperation(key), entry=publicSheetBooks[source.book];
  const envKey=source.book==='main'?'SPREADSHEET_ID':'SPREADSHEET_ID_'+source.book.toUpperCase();
  // Public translations use their registered book, not a stale local writer ID.
  const id=source.book==='translations'?entry.id:environment[envKey]??entry.id;
  if(typeof id!=='string'||!/^[A-Za-z0-9_-]+$/.test(id))throw new Error('Sheet source is not configured');
  const [first,last]=source.columns.split(':');
  const url=new URL('https://docs.google.com/spreadsheets/d/'+id+'/export');
  url.searchParams.set('format','csv');
  url.searchParams.set('gid',String(entry.sheets[source.sheet]));
  // Google CSV export already returns the used area of this exact tab.
  // Do not request rows beyond its physical grid (Terms/ServingForms: 1000).
  if(source.book!=='translations')url.searchParams.set('range',first+'1:'+last+source.maxRows);
  let csv;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetcher(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!response.ok)throw Object.assign(new Error('Public Google Sheets read failed: '+response.status),{retryable:[408,429,500,502,503,504].includes(response.status)});
      const type=response.headers.get('content-type')??'';
      if(!/^(text\/csv|application\/csv|application\/octet-stream)(?:;|$)/i.test(type))throw Object.assign(new Error('Expected public CSV, not login or HTML'),{retryable:false});
      csv=await response.text();break;
    }catch(error){
      if(error.retryable===false)throw error;
      if(attempt===1){
        const code=String(error.cause?.code??error.code??error.name??'');
        const diagnostic=/^(?:E[A-Z0-9_]+|UND_ERR_[A-Z_]+|TimeoutError|AbortError|TypeError)$/.test(code)?' ('+code+')':'';
        throw Object.assign(new Error('Google Sheets public transport unavailable'+diagnostic),{retryable:true});
      }
      await new Promise(resolve=>setTimeout(resolve,300));
    }
  }
  const rows=parseSheetCsv(csv);
  // Whole-tab exports may include trailing empty columns; schema checks below
  // validate translation headers in consumers; never truncate moved keys.
  const width=[...last].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
  if(!rows.length||!rows[0].some(Boolean)||source.book!=='translations'&&rows.some(row=>row.slice(width).some(v=>v.trim())))
    throw new Error('Invalid public sheet range');
  return {rows:source.book==='translations'?rows:rows.map(row=>row.slice(0,width)),potentiallyTruncated:rows.length>=source.maxRows};
}
// Direct browser reader; authenticated transport never falls back to public CSV.
export async function readSheet(key,{fetcher=globalThis.fetch,mode=SHEETS_ACCESS_MODE,token=null}={}){
  resolveSheetOperation(key);
  if(mode==='public')return readPublicSheet(key,{fetcher});
  if(mode!=='authenticated')throw new Error('Invalid Sheets access mode');
  if(!token)throw new Error('Authenticated session required');
  const response=await fetcher('/api/sheets-read?source='+encodeURIComponent(key),{
    headers:{Accept:'application/json',Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(35000)});
  if(!response.ok)throw new Error('Authenticated sheet read failed: '+response.status);
  const data=await response.json();
  if(!Array.isArray(data?.rows)||!data.rows.every(row=>Array.isArray(row)&&row.every(v=>['string','number','boolean'].includes(typeof v)))||typeof data.potentiallyTruncated!=='boolean')
    throw new Error('Invalid sheet response');
  return data;
}
// Local same-origin reader shared by independent registries; public fallback only in public mode.
export async function readLocalSheet(key,{fetcher=globalThis.fetch,label=key}={}){
  resolveSheetOperation(key);
  const response=await fetcher('/api/sheets-read?source='+encodeURIComponent(key),{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(35000)});
  let data;
  if(response.ok&&response.headers.get('content-type')?.includes('application/json'))data=await response.json();
  else if(SHEETS_ACCESS_MODE==='public'&&(response.status===404||response.ok)){
    const failure=response.headers.get('content-type')?.includes('application/json')?await response.json().catch(()=>null):null;
    try{data=await readPublicSheet(key,{fetcher});}
    catch(error){throw new Error(failure?.reason??error.message);}
  }
  else{
    const failure=response.headers.get('content-type')?.includes('application/json')?await response.json().catch(()=>null):null;
    const legacyUnavailable=failure?.error==='unavailable'&&failure?.reason==='Google Sheets network or configuration error';
    if(SHEETS_ACCESS_MODE==='public'&&response.status===503&&(failure?.retryable===true||legacyUnavailable)){
      try{data=await readPublicSheet(key,{fetcher});}
      catch(error){throw new Error('Google Sheets: '+String(error?.message??failure?.reason??'Недоступно'));}
    }else throw new Error(failure?.reason??('Джерело '+label+' недоступне (HTTP '+response.status+')'));
  }
  if(data?.potentiallyTruncated)throw new Error('Перевищено ліміт '+label);
  return data;
}
// RFC 4180 literal CSV; no formulas, HTML or network access.
export function parseSheetCsv(input){
  if(typeof input!=='string'||input.length>8_000_000)throw new Error('Invalid CSV size');
  const s=input.replace(/^\uFEFF/u,''),rows=[];let row=[],field='',quoted=false,closed=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(quoted){
      if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}
      else field+=c;
    }else if(c===','||c==='\n'||c==='\r'){
      row.push(field);field='';closed=false;
      if(c!==','){rows.push(row);row=[];if(c==='\r'&&s[i+1]==='\n')i++;}
    }else if(c==='"'&&!field&&!closed)quoted=true;
    else if(closed||c==='"')throw new Error('Malformed CSV');
    else field+=c;
  }
  if(quoted)throw new Error('Unclosed CSV field');
  if(row.length||field||closed){row.push(field);rows.push(row);}
  return rows;
}
