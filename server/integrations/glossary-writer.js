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

import { createGlossary, TERM_COLUMNS, INVARIANT_COLUMNS } from '../../src/core/glossary.js';
import { publicSheetBooks } from '../../src/core/sheet-access.js';

const registries = Object.freeze({Terms:'terms',Units:'units',Invariants:'invariants',ServingForms:'servingForms',Corrections:'corrections'});
const types = new Set(['section','nutrient','vitamin','amino_acid','phrase','ingredient','unit']);
const kinds = new Set(['brand','botanical','microorganism','formula','strain','identifier']);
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
    const locations=['Terms','Units','Invariants'].flatMap(name=>
      (snapshot[registries[name]]??[]).flatMap((r,i)=>i>0&&norm(r[0])===id?[{name,index:i}]:[]));
    if(locations.length!==1)throw fail('Перехідна копія запису. Спочатку узгодьте реєстри.',409);
    registry=locations[0].name;index=locations[0].index;
    previousLocation={registry,index};
    if(action==='delete'&&(entry.systemKey||entry.group))throw fail('Системний або шаблонний запис не можна видаляти.',409);
  }else{
    if(maxId>=Number.MAX_SAFE_INTEGER)throw fail('Вичерпано ID.',409);
    id=String(maxId+1);
    const category=request.draft?.category;
    registry=kinds.has(category)?'Invariants':category==='unit'?'Units':'Terms';
    index=snapshot[registries[registry]]?.length;
  }
  if(action!=='delete'){
    const category=request.draft?.category;
    if(!types.has(category)&&!kinds.has(category))throw fail('Оберіть категорію.');
    if(entry&&category!==(entry.invariantKind||entry.type)){
      if(entry.systemKey||entry.group)throw fail('Категорія системного або шаблонного запису захищена.',409);
      if(!entry.invariantKind&&kinds.has(category)&&request.draft.confirmInvariant!==true)throw fail('Потрібне підтвердження перетворення на незмінне позначення.',409);
      const destination=kinds.has(category)?'Invariants':category==='unit'?'Units':'Terms';
      if(registry==='Invariants'&&destination!=='Invariants'&&entry.sourceUrl)throw fail('Спочатку очистіть джерело інваріанта: новий реєстр не має такого поля.',409);
      // Corrections reference the Terms registry explicitly. Do not orphan them.
      if(destination!=='Terms'&&(snapshot.corrections??[]).slice(1).some(r=>norm(r[3])==='Terms'&&norm(r[4])===id))
        throw fail('Запис має залежні виправлення в Corrections.',409);
      if(destination!==registry){registry=destination;index=snapshot[registries[registry]]?.length;}
    }
  }
  const moved=Boolean(previousLocation&&previousLocation.registry!==registry);
  const key=registries[registry],original=snapshot[key];
  if(!Array.isArray(original)||!Number.isInteger(index))throw fail('Реєстр недоступний.',409);
  const columns=registry==='Invariants'?INVARIANT_COLUMNS:TERM_COLUMNS;
  if(action==='delete')row=Array(columns.length).fill('');
  else{
    const d=request.draft;
    if(!d || (!types.has(d.category)&&!kinds.has(d.category)))throw fail('Оберіть категорію.');
    if(registry==='Invariants'){
      if(!kinds.has(d.category))throw fail('Некоректний тип позначення.');
      const name=clean(d.names?.ua),aliases=clean(d.aliases?.ua);
      if(!name)throw fail('Вкажіть позначення.');
      const url=clean(d.sourceUrl??'');
      if(url&&!/^https?:\/\/\S+$/i.test(url))throw fail('Некоректне посилання на джерело.');
      row=[id,d.category,name,aliases,url];
    }else{
      if(!types.has(d.category))throw fail('Некоректна категорія.');
      const names=['ua','ru','en'].map(lang=>clean(d.names?.[lang]));
      const aliases=['ua','ru','en'].map(lang=>clean(d.aliases?.[lang]));
      if(names.some(name=>!name))throw fail('Заповніть усі три назви.');
      const old=entry&&!moved?original[index]:[];
      row=[id,d.category,...names,...aliases,norm(old[8]),norm(old[9]),norm(old[10])];
    }
  }
  const rows=original.map(r=>[...r]);
  rows[index]=row;
  const next={...snapshot,[key]:rows};
  if(moved){
    const oldKey=registries[previousLocation.registry];
    next[oldKey]=snapshot[oldKey].map((r,i)=>i===previousLocation.index?Array(previousLocation.registry==='Invariants'?INVARIANT_COLUMNS.length:TERM_COLUMNS.length).fill(''):[...r]);
  }
  let validated;
  try{validated=createGlossary(next);}catch{throw fail('Зміна порушує схему або залежності глосарію.',409);}
  const saved=validated.entries.find(t=>t.id===id)??null;
  if(saved&&validated.entries.some(t=>t.id!==id&&t.type===saved.type&&t.invariantKind===saved.invariantKind&&
    ['ua','ru','en'].every(lang=>t.names[lang].toLocaleLowerCase()===saved.names[lang].toLocaleLowerCase())))
    throw fail('Такий запис уже існує.',409);
  return {snapshot:next,entry:saved,id,registry,index,row,movedFrom:moved?previousLocation:null,highWater:action==='add'?maxId+1:maxId};
}

export function createGlossaryWriter({environment=process.env,authorize,getAccessToken,fetcher=globalThis.fetch}={}){
  let queue=Promise.resolve();
  const book=publicSheetBooks.translations;
  async function execute(principal,request){
    if(environment.GLOSSARY_WRITE_ENABLED!=='1'||await authorize?.(principal,'glossaryWrite')!==true)throw fail('Запис не налаштовано або заборонено.',403);
    const id=environment.SPREADSHEET_ID_TRANSLATIONS;
    if(!id||id!==book.id)throw fail('Не налаштована чинна книга глосарію.',503);
    const token=await getAccessToken();
    const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id);
    async function google(url,body){
      const response=await fetcher(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
        ...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw fail('Google Sheets відхилив операцію ('+response.status+').',503);
      return response.json();
    }
    const valuesUrl=new URL(base+'/values:batchGet');
    for(const name of Object.keys(registries))valuesUrl.searchParams.append('ranges',"'"+name+"'");
    valuesUrl.searchParams.set('valueRenderOption','UNFORMATTED_VALUE');
    const [values,meta]=await Promise.all([google(valuesUrl),google(base+'?fields=developerMetadata')]);
    if(values.valueRanges?.length!==Object.keys(registries).length)throw fail('Неповний snapshot.',503);
    const snapshot=Object.fromEntries(Object.entries(registries).map(([name,key],i)=>[key,values.valueRanges[i].values]));
    if(Object.values(snapshot).some(rows=>!Array.isArray(rows)||rows.length>=10000))throw fail('Некоректний розмір реєстру.',409);
    const matches=(meta.developerMetadata??[]).filter(m=>m.metadataKey===metaKey&&m.location?.spreadsheet);
    if(matches.length>1)throw fail('Неоднозначний лічильник ID.',409);
    const previous=matches[0],highWater=previous?Number(previous.metadataValue):0;
    const plan=planGlossaryMutation(snapshot,request,highWater);
    const sheetId=book.sheets[plan.registry];
    const data={values:plan.row.map((value,column)=>{
      if(!value)return {};
      const numeric=(column===0||plan.registry!=='Invariants'&&column===9)&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value));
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
        rows:[{values:Array.from({length:from.registry==='Invariants'?INVARIANT_COLUMNS.length:TERM_COLUMNS.length},()=>({}))}],fields:'userEnteredValue'}});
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
