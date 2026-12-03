/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY RECORD DIALOG
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Додавання і керування записом через спільну форму.
 * ║ ЗАЛЕЖНОСТІ: Input, Select, FormDialog, Glossary, Toast.
 * ║ ПУБЛІЧНИЙ API: openGlossaryRecordDialog().
 * ║ ПРИНЦИП: Тільки композиція чинних UI; без власного CSS.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { createBilingualField, createFieldStack, mountListSeparators, normalizeListSeparators } from '../../ui/compound-field/compound-field.js';
import { createInput } from '../../ui/input/input.js';
import { createBadge } from '../../ui/badge/badge.js';
import { createSelect } from '../../ui/select/select.js';
import { showFormDialog } from '../../ui/form-dialog/form-dialog.js';
import { showToast } from '../../ui/toast/toast.js';
import { getGlossary,getGlossarySource,getGlossaryStatus,loadGlossary,setGlossary,NOTATION_CATEGORIES } from '../../core/glossary.js';

const categories=[['ingredient','Інгредієнт'],['nutrient','Нутрієнт'],['vitamin','Вітамін'],['amino_acid','Амінокислота'],
  ['section','Розділ'],['phrase','Фраза'],['unit','Одиниця'],['brand','Торгова назва'],['botanical','Ботанічна назва'],
  ['microorganism','Мікроорганізм'],['taxon','Наукова назва тварини або іншого таксона'],['formula','Формула'],['strain','Штам'],['identifier','Ідентифікатор']];
const notation=value=>NOTATION_CATEGORIES.includes(value);
const languages=[['ua','Українська'],['ru','Російська'],['en','Англійська']];

export async function openGlossaryRecordDialog({entry=null,onChange,signal}={}){
  if(getGlossarySource()!=='sheets'){
    showToast('Редагування потребує підключеної книги Google Sheets.',{type:'warning'});return;
  }
  const fields=[],content=document.createElement('div'),general=document.createElement('section'),aliasesSection=document.createElement('section');
  const input=options=>{const field=createInput(options);fields.push(field);return field;};
  let current=entry;
  const article=createBadge({variant:'text',value:entry?'Артикул: '+entry.id:'Артикул: після збереження'});
  const labels={uk:'Українська',ru:'Російська',en:'Англійська'};
  const namesBlock=createBilingualField({label:'Назви',english:true,labels:{...labels,uk:'Українська / позначення'},required:true,
    value:{...entry?.names,uk:entry?.names.ua}});
  const aliasesBlock=createBilingualField({label:'Синоніми',english:true,labels,sectionHeading:true,
    value:Object.fromEntries(languages.map(([key])=>[key==='ua'?'uk':key,entry?.aliases[key].join('; ')??'']))});
  fields.push(namesBlock,aliasesBlock);
  const names={...namesBlock.fields,ua:namesBlock.fields.uk};
  const aliases=Object.fromEntries(languages.map(([key])=>[key,aliasesBlock.fields[key==='ua'?'uk':key]]));
  const source=input({label:'Джерело (URL)',value:entry?.sourceUrl??''});
  const categoryProtected=Boolean(entry?.systemKey||entry?.group);
  const category=createSelect({label:'Категорія',options:categories.map(([value,label])=>({value,label})),placeholder:null,
    value:entry?(entry.invariantKind||entry.localizedKind||entry.type):'ingredient',disabled:categoryProtected,
    info:categoryProtected?'Категорія системного або шаблонного запису захищена.':'',onChange:sync});
  fields.push(category);

  function sync(){
    source.setError('');
  }
  general.append(createFieldStack(category.element,source.element,namesBlock.element));
  aliasesSection.append(createFieldStack(aliasesBlock.element));
  for(const field of Object.values(aliases)){
    mountListSeparators(field);
  }
  content.append(general,aliasesSection);sync();
  names.ua.input.setAttribute('autofocus','');
  const draft=()=>({category:category.getValue(),names:Object.fromEntries(languages.map(([lang])=>[lang,names[lang].getValue().trim()])),
    aliases:Object.fromEntries(languages.map(([lang])=>[lang,normalizeListSeparators(aliases[lang].getValue())])),sourceUrl:source.getValue().trim()});
  let baseline=JSON.stringify(draft());
  const isDirty=()=>JSON.stringify(draft())!==baseline;
  function validate(){
    let valid=true;
    for(const [lang] of languages){
      const missing=!names[lang].getValue().trim();
      const nameError=missing?'Вкажіть назву':names[lang].languageError();
      const aliasError=aliases[lang].languageError();
      names[lang].setError(nameError);aliases[lang].setError(aliasError);
      if(nameError||aliasError)valid=false;
    }
    const value=draft();
    const identical=notation(value.category)&&languages.every(([lang])=>value.names[lang]===value.names.ua&&value.aliases[lang]===value.aliases.ua);
    const sourceError=value.sourceUrl&&!identical?'URL підтримується лише для однакового написання та синонімів у всіх мовах.':'';
    source.setError(sourceError);if(sourceError)valid=false;
    return valid;
  }
  async function persist(action){
    if(signal?.aborted)return false;
    try{
      const res=await fetch('/api/glossary',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify({action,id:current?.id,expected:current,draft:draft()}),signal:AbortSignal.timeout(60000)});
      const result=await res.json();
      if(!res.ok)throw new Error(result.error||'Запис недоступний');
      setGlossary(result.snapshot,'sheets');
      current=result.entry;
      if(current){
        article.setValue('Артикул: '+current.id);
        for(const [lang] of languages){names[lang].setValue(current.names[lang]);aliases[lang].setValue(current.aliases[lang].join('; '));}
        source.setValue(current.sourceUrl??'');sync();
      }
      baseline=JSON.stringify(draft());
      if(!signal?.aborted)onChange?.();
      showToast(action==='delete'?'Запис видалено.':'Запис збережено.',{type:'success'});
      return true;
    }catch(error){
      showToast('Не вдалося зберегти зміни: '+error.message,{type:'error'});return false;
    }
  }
  async function refresh(){
    const before=getGlossary();
    const next=await loadGlossary({force:true});
    const latest=next?.entries.find(item=>item.id===current?.id);
    if(!latest||next===before||getGlossaryStatus()!=='ready'){
      showToast('Не вдалося оновити цей запис. Відкрийте його повторно.',{type:'warning'});return false;
    }
    for(const [lang] of languages){
      names[lang].setValue(latest.names[lang]);names[lang].setError('');
      aliases[lang].setValue(latest.aliases[lang].join('; '));
    }
    current=latest;
    category.setValue(latest.invariantKind||latest.localizedKind||latest.type);
    source.setValue(latest.sourceUrl??'');sync();
    baseline=JSON.stringify(draft());
    if(!signal?.aborted)onChange?.();
    return true;
  }
  try{
    await showFormDialog({title:entry?'Редагувати':'Додати запис',...(entry?{entityName:entry.names.ua}:{}),
      content,layout:'workspace',headerEnd:article.element,sections:[
        {id:'general',label:'Основне',icon:'pencil',element:general},
        {id:'aliases',label:'Синоніми',icon:'layers',element:aliasesSection}],
      isDirty,validate,save:()=>persist(current?'edit':'add'),onRefresh:refresh,canRefresh:()=>Boolean(current),
      onDelete:()=>persist('delete'),canDelete:()=>Boolean(current&&!current.systemKey&&!current.group)});
  }finally{for(const field of fields)field.destroy();}
}
