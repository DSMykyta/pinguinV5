/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY WRITER
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідовані зміни одного запису реєстру.
 * ║ ЗАЛЕЖНОСТІ: Спільне ядро та каталог Sheets, серверний OAuth.
 * ║ ПУБЛІЧНИЙ API: planGlossaryMutation(), createGlossaryWriter().
 * ║ ПРИНЦИП: Тільки явні операції, без клієнтських секретів.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { E_ADDITIVE_COLUMNS, parseEAdditives } from '../../src/core/e-additives.js';
import { createGlossary, TERM_COLUMNS, FORM_COLUMNS, INVARIANT_COLUMNS, NOTATION_CATEGORIES } from '../../src/core/glossary.js';
import { publicSheetBooks } from '../../src/core/sheet-access.js';

const registries = Object.freeze({Terms:'terms',Units:'units',ServingForms:'servingForms',Corrections:'corrections',ScientificNames:'scientificNames',BrandedIngredients:'brandedIngredients',Morphology:'morphologySheet',Connectors:'connectors',Normalization:'normalization'});
const registryKey=name=>name==='Invariants'?'invariants':registries[name];
const notationRegistry=name=>['Invariants','ScientificNames','BrandedIngredients'].includes(name);
const termRegistries=['Terms','Units','Invariants','ScientificNames','BrandedIngredients'];
const types = new Set(['section','nutrient','vitamin','amino_acid','phrase','ingredient','unit']);
const kinds = new Set(NOTATION_CATEGORIES);
const langs=['ua','ru','en'];
function destinationFor(d,snapshot){
  if(d?.category==='unit')return 'Units';
  if(kinds.has(d?.category)&&langs.every(lang=>norm(d.names?.[lang])===norm(d.names?.ua)&&norm(d.aliases?.[lang])===norm(d.aliases?.ua))){
    if(d.category==='brand'&&Array.isArray(snapshot.brandedIngredients))return 'BrandedIngredients';
    if(['botanical','microorganism','strain','taxon'].includes(d.category)&&Array.isArray(snapshot.scientificNames))return 'ScientificNames';
    if(Array.isArray(snapshot.invariants))return 'Invariants';
    return 'Terms';
  }
  return 'Terms';
}
const metaKey = 'pinguin_glossary_high_water_id';
const norm = value => String(value ?? '').trim();
const fingerprint = entry => JSON.stringify(entry);
const fail = (message, status=400) => Object.assign(new Error(message), {status});
const clean = value => {
  if(typeof value !== 'string' || value.length > 2000 || /[\u0000-\u001f\u007f]/u.test(value)) throw fail('Некоректне значення поля.');
  return value.trim();
};

export function planGlossaryMutation(snapshot, request, highWater=0) {
  const glossary=createGlossary(snapshot);
  if(!request || !['add','edit','delete'].includes(request.action)) throw fail('Невідома операція.');
  if(!Number.isSafeInteger(highWater)||highWater<0)throw fail('Некоректний лічильник ID.',409);
  const maxId=Math.max(highWater,glossary.nextId()-1);
  const action=request.action;
  let entry=null, registry, index, id, row, previousLocation=null;
  if(action!=='add'){
    if(typeof request.id!=='string')throw fail('Потрібен ID.');
    entry=glossary.entries.find(item=>item.id===request.id);
    if(!entry||fingerprint(entry)!==fingerprint(request.expected))throw fail('Запис змінився. Оновіть глосарій і відкрийте його знову.',409);
    id=entry.id;
    const locations=termRegistries.flatMap(name=>
      (snapshot[registryKey(name)]??[]).flatMap((r,i)=>i>0&&norm(r[0])===id?[{name,index:i}]:[]));
    if(locations.length!==1)throw fail('Перехідна копія запису. Спочатку узгодьте реєстри.',409);
    registry=locations[0].name;index=locations[0].index;
    previousLocation={registry,index};
    if(action==='delete'&&(entry.systemKey||entry.group))throw fail('Системний або шаблонний запис не можна видаляти.',409);
  }else{
    if(maxId>=Number.MAX_SAFE_INTEGER)throw fail('Вичерпано ID.',409);
    id=String(maxId+1);
    registry=destinationFor(request.draft,snapshot);
    index=snapshot[registryKey(registry)]?.length;
  }
  if(action!=='delete'){
    const category=request.draft?.category;
    if(!types.has(category)&&!kinds.has(category))throw fail('Оберіть категорію.');
    if(entry){
      const oldCategory=entry.invariantKind||entry.localizedKind||entry.type;
      const destination=destinationFor(request.draft,snapshot);
      if(category!==oldCategory&&(entry.systemKey||entry.group))throw fail('Категорія системного або шаблонного запису захищена.',409);
      if(notationRegistry(registry)&&!notationRegistry(destination)&&entry.sourceUrl&&norm(request.draft.sourceUrl))throw fail('Очистіть джерело: локалізований реєстр не має поля URL.',409);
      if(destination!=='Terms'&&(snapshot.corrections??[]).slice(1).some(r=>norm(r[3])==='Terms'&&norm(r[4])===id)&&destination!==registry)
        throw fail('Запис має залежні виправлення в Corrections.',409);
      if(destination!==registry&&(category!==oldCategory||kinds.has(category))){
        registry=destination;index=snapshot[registryKey(registry)]?.length;
      }
    }
  }
  const moved=Boolean(previousLocation&&previousLocation.registry!==registry);
  const key=registryKey(registry),original=snapshot[key];
  if(!Array.isArray(original)||!Number.isInteger(index))throw fail('Реєстр недоступний.',409);
  const columns=notationRegistry(registry)?INVARIANT_COLUMNS:TERM_COLUMNS;
  if(action==='delete')row=Array(columns.length).fill('');
  else{
    const d=request.draft;
    if(!d || (!types.has(d.category)&&!kinds.has(d.category)))throw fail('Оберіть категорію.');
    const names=langs.map(lang=>clean(d.names?.[lang]));
    const aliases=langs.map(lang=>clean(d.aliases?.[lang]));
    if(names.some(name=>!name))throw fail('Заповніть усі три назви.');
    if(notationRegistry(registry)){
      if(!kinds.has(d.category))throw fail('Некоректний тип позначення.');
      if(!names.every(name=>name===names[0])||!aliases.every(alias=>alias===aliases[0]))throw fail('Незмінне позначення потребує однакових назв і синонімів.');
      const url=clean(d.sourceUrl??'');
      if(url&&!/^https?:\/\/\S+$/i.test(url))throw fail('Некоректне посилання на джерело.');
      row=[id,d.category,names[0],aliases[0],url];
    }else{
      if(!types.has(d.category)&&!kinds.has(d.category))throw fail('Некоректна категорія.');
      if(norm(d.sourceUrl))throw fail('Очистіть джерело: локалізований реєстр не має поля URL.');
      const old=entry&&!moved?original[index]:[];
      row=[id,d.category,...names,...aliases,norm(old[8]),norm(old[9]),norm(old[10])];
    }
  }
  const rows=original.map(r=>[...r]);
  rows[index]=row;
  const next={...snapshot,[key]:rows};
  if(moved){
    const oldKey=registryKey(previousLocation.registry);
    next[oldKey]=snapshot[oldKey].map((r,i)=>i===previousLocation.index?Array(notationRegistry(previousLocation.registry)?INVARIANT_COLUMNS.length:TERM_COLUMNS.length).fill(''):[...r]);
  }
  let validated;
  try{validated=createGlossary(next);}catch{throw fail('Зміна порушує схему або залежності глосарію.',409);}
  const saved=validated.entries.find(t=>t.id===id)??null;
  if(saved&&validated.entries.some(t=>t.id!==id&&(t.invariantKind||t.localizedKind||t.type)===(saved.invariantKind||saved.localizedKind||saved.type)&&
    ['ua','ru','en'].every(lang=>t.names[lang].toLocaleLowerCase()===saved.names[lang].toLocaleLowerCase())))
    throw fail('Такий запис уже існує.',409);
  return {snapshot:next,entry:saved,id,registry,index,row,movedFrom:moved?previousLocation:null,highWater:action==='add'?maxId+1:maxId};
}

export function planServingFormEdit(snapshot,{expected,data}){
  const valid=row=>Array.isArray(row)&&row.length===FORM_COLUMNS.length&&row.every(value=>typeof value==='string');
  if(!valid(expected)||!valid(data)||expected[0]!==data[0]||expected[11]!==data[11])throw fail('ID та системний ключ форми захищені.');
  const rows=snapshot.servingForms;
  if(!FORM_COLUMNS.every((column,i)=>rows?.[0]?.[i]===column))throw fail('Перевірте структуру ServingForms.',409);
  const matches=rows.map((row,i)=>i>0&&norm(row[0])===expected[0]?i:-1).filter(i=>i>0);
  if(matches.length!==1||expected.some((value,i)=>norm(rows[matches[0]][i])!==value))throw fail('Запис змінився. Оновіть форми випуску.',409);
  const index=matches[0],row=data.map(clean);
  const next={...snapshot,servingForms:rows.map((value,i)=>i===index?row:value)};
  try{createGlossary(next);}catch(error){throw fail(error.message,400);}
  return {snapshot:next,index,row};
}

export function createGlossaryWriter({environment=process.env,authorize,getAccessToken,fetcher=globalThis.fetch}={}){
  let queue=Promise.resolve();
  const book=publicSheetBooks.translations;
  async function execute(principal,request){
    if(environment.GLOSSARY_WRITE_ENABLED!=='1'||await authorize?.(principal,'glossaryWrite')!==true)throw fail('Запис не налаштовано або заборонено.',403);
    const id=environment.SPREADSHEET_ID_TRANSLATIONS;
    if(!id||id!==book.id)throw fail('Не налаштована чинна книга глосарію.',503);
    let token;
    try{token=await getAccessToken();}catch{throw fail('Не вдалося авторизувати Service Account. Перевірте локальний JSON ключ або облікові дані Google.',503);}
    const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id);
    async function google(url,body){
      const response=await fetcher(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
        ...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
      if(response.status===403)throw fail('Google Sheets заборонив операцію. Перевірте роль Редактор для Service Account, Google Sheets API та захист діапазону.',403);
      if(response.status===401)throw fail('Google Sheets не прийняв авторизацію Service Account.',503);
      if(!response.ok)throw fail('Google Sheets відхилив операцію ('+response.status+').',503);
      return response.json();
    }
    if(request.action==='editEAdditive'){
      const {expected,data}=request;
      if(![expected,data].every(row=>Array.isArray(row)&&row.length===12&&row.every(value=>typeof value==='string'))||expected[0]!==data[0])throw fail('Некоректний запис.',400);
      parseEAdditives([E_ADDITIVE_COLUMNS,data]);
      const {values=[]}=await google(base+'/values/EAdditives!A:L');
      if(!E_ADDITIVE_COLUMNS.every((column,i)=>values[0]?.[i]===column))throw fail('Перевірте структуру EAdditives.',409);
      const matches=values.map((row,index)=>row[0]===expected[0]?index:-1).filter(i=>i>0);
      if(matches.length!==1||expected.some((v,i)=>String(values[matches[0]][i]??'').trim()!==v))throw fail('Запис змінився. Оновіть довідник.',409);
      await google(base+':batchUpdate',{requests:[{updateCells:{start:{sheetId:book.sheets.EAdditives,rowIndex:matches[0],columnIndex:0},
        rows:[{values:data.map(value=>({userEnteredValue:{stringValue:value}}))}],fields:'userEnteredValue'}}]});
      return {saved:true};
    }
    const valuesUrl=new URL(base+'/values:batchGet');
    for(const name of Object.keys(registries))valuesUrl.searchParams.append('ranges',"'"+name+"'");
    valuesUrl.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');
    const [values,meta]=await Promise.all([google(valuesUrl),google(base+'?fields=developerMetadata')]);
    if(values.valueRanges?.length!==Object.keys(registries).length)throw fail('Неповний snapshot.',503);
    const snapshot=Object.fromEntries(Object.entries(registries).map(([name,key],i)=>[key,values.valueRanges[i].values]));
    if(Object.entries(snapshot).some(([key,rows])=>!Array.isArray(rows)||rows.length>=(key==='morphologySheet'?20000:10000)))throw fail('Некоректний розмір реєстру.',409);
    if(request.action==='editServingForm'){
      const plan=planServingFormEdit(snapshot,request);
      await google(base+':batchUpdate',{requests:[{updateCells:{start:{sheetId:book.sheets.ServingForms,rowIndex:plan.index,columnIndex:1},
        rows:[{values:plan.row.slice(1).map((value,i)=>i===10?{userEnteredValue:{stringValue:plan.row[11]}}:value?{userEnteredValue:{stringValue:value}}:{})}],fields:'userEnteredValue'}}]});
      return {snapshot:plan.snapshot};
    }
    const matches=(meta.developerMetadata??[]).filter(m=>m.metadataKey===metaKey&&m.location?.spreadsheet);
    if(matches.length>1)throw fail('Неоднозначний лічильник ID.',409);
    const previous=matches[0],highWater=previous?Number(previous.metadataValue):0;
    const plan=planGlossaryMutation(snapshot,request,highWater);
    const sheetId=book.sheets[plan.registry];
    const data={values:plan.row.map((value,column)=>{
      if(!value)return {};
      const numeric=(column===0||!notationRegistry(plan.registry)&&column===9)&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value));
      return {userEnteredValue:numeric?{numberValue:Number(value)}:{stringValue:value}};
    })};
    const mutation=request.action==='add'||plan.movedFrom?{appendCells:{sheetId,rows:[data],fields:'userEnteredValue'}}:
      {updateCells:{start:{sheetId,rowIndex:plan.index,columnIndex:0},rows:[data],fields:'userEnteredValue'}};
    const metadata=previous?{updateDeveloperMetadata:{dataFilters:[{developerMetadataLookup:{metadataId:previous.metadataId}}],
      developerMetadata:{metadataValue:String(plan.highWater)},fields:'metadataValue'}}:
      {createDeveloperMetadata:{developerMetadata:{metadataKey:metaKey,metadataValue:String(plan.highWater),location:{spreadsheet:true},visibility:'DOCUMENT'}}};
    const requests=[mutation];
    if(plan.movedFrom){
      const from=plan.movedFrom;
      requests.push({updateCells:{start:{sheetId:book.sheets[from.registry],rowIndex:from.index,columnIndex:0},
        rows:[{values:Array.from({length:notationRegistry(from.registry)?INVARIANT_COLUMNS.length:TERM_COLUMNS.length},()=>({}))}],fields:'userEnteredValue'}});
    }
    await google(base+':batchUpdate',{requests:[...requests,metadata]});
    return {snapshot:plan.snapshot,entry:plan.entry};
  }
  return (principal,request)=>{
    const task=queue.then(()=>execute(principal,request));
    queue=task.catch(()=>{});
    return task;
  };
}
