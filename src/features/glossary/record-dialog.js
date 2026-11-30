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

import { createInput } from '../../ui/input/input.js';
import { createSelect } from '../../ui/select/select.js';
import { showFormDialog } from '../../ui/form-dialog/form-dialog.js';
import { showToast } from '../../ui/toast/toast.js';
import { getGlossary,getGlossarySource,getGlossaryStatus,loadGlossary,setGlossary } from '../../core/glossary.js';

const categories=[['ingredient','Інгредієнт'],['nutrient','Нутрієнт'],['vitamin','Вітамін'],['amino_acid','Амінокислота'],
  ['section','Розділ'],['phrase','Фраза'],['unit','Одиниця'],['brand','Торгова назва'],['botanical','Ботанічна назва'],
  ['microorganism','Мікроорганізм'],['formula','Формула'],['strain','Штам'],['identifier','Ідентифікатор']];
const invariant=value=>categories.slice(7).some(([id])=>id===value);
const languages=[['ua','Українська'],['ru','Російська'],['en','Англійська']];

export async function openGlossaryRecordDialog({entry=null,onChange,signal}={}){
  if(getGlossarySource()!=='sheets'){
    showToast('Редагування потребує підключеної книги Google Sheets.',{type:'warning'});return;
  }
  const fields=[],content=document.createElement('div'),general=document.createElement('section'),aliasesSection=document.createElement('section');
  const input=options=>{const field=createInput(options);fields.push(field);return field;};
  let current=entry;
  const names=Object.fromEntries(languages.map(([lang,label])=>[lang,input({label:lang==='ua'?'Українська / позначення':label,value:entry?.names[lang]??'',required:true})]));
  const aliases=Object.fromEntries(languages.map(([lang,label])=>[lang,input({label:'Синоніми — '+label,value:entry?.aliases[lang].join('; ')??'',description:'Через крапку з комою'})]));
  const source=input({label:'Джерело (URL)',value:''});
  const category=createSelect({label:'Категорія',options:categories.map(([value,label])=>({value,label})),placeholder:null,
    value:entry?(entry.invariantKind||entry.type):'ingredient',disabled:Boolean(entry),onChange:sync});
  fields.push(category);
  const translatedNames=document.createElement('div'),translatedAliases=document.createElement('div'),sourceWrapper=document.createElement('div');
  translatedNames.append(names.ru.element,names.en.element);
  translatedAliases.append(aliases.ru.element,aliases.en.element);
  sourceWrapper.append(source.element);
  function sync(){
    const fixed=invariant(category.getValue());
    translatedNames.hidden=fixed;
    translatedAliases.hidden=fixed;
    sourceWrapper.hidden=!fixed||Boolean(entry);
  }
  general.append(category.element,names.ua.element,translatedNames,sourceWrapper);
  aliasesSection.append(aliases.ua.element,translatedAliases);
  content.append(general,aliasesSection);sync();
  names.ua.input.setAttribute('autofocus','');
  const draft=()=>({category:category.getValue(),names:Object.fromEntries(languages.map(([lang])=>[lang,names[lang].getValue().trim()])),
    aliases:Object.fromEntries(languages.map(([lang])=>[lang,aliases[lang].getValue().trim()])),sourceUrl:source.getValue().trim()});
  let baseline=JSON.stringify(draft());
  const isDirty=()=>JSON.stringify(draft())!==baseline;
  function validate(){
    let valid=true;
    for(const [lang] of languages){
      const required=lang==='ua'||!invariant(category.getValue());
      const missing=required&&!names[lang].getValue().trim();
      names[lang].setError(missing?'Вкажіть назву':'');if(missing)valid=false;
    }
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
      current=result.entry;baseline=JSON.stringify(draft());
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
    if(!latest||next===before||getGlossaryStatus()!=='ready'||(latest.invariantKind||latest.type)!==category.getValue()){
      showToast('Не вдалося оновити цей запис. Відкрийте його повторно.',{type:'warning'});return false;
    }
    for(const [lang] of languages){
      names[lang].setValue(latest.names[lang]);names[lang].setError('');
      aliases[lang].setValue(latest.aliases[lang].join('; '));
    }
    current=latest;baseline=JSON.stringify(draft());
    if(!signal?.aborted)onChange?.();
    return true;
  }
  try{
    await showFormDialog({title:entry?'Редагувати':'Додати запис',...(entry?{entityName:entry.names.ua}:{}),
      content,layout:entry?'workspace':'editor',sections:[
        {id:'general',label:'Основне',icon:'pencil',element:general},
        {id:'aliases',label:'Синоніми',icon:'layers',element:aliasesSection}],
      isDirty,validate,save:()=>persist(current?'edit':'add'),...(entry?{onRefresh:refresh}:{}),
      ...(entry&&!entry.systemKey&&!entry.group?{onDelete:()=>persist('delete')}:{})});
  }finally{for(const field of fields)field.destroy();}
}
