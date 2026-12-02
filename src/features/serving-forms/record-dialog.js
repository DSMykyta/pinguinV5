/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING FORM RECORD DIALOG
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Редагування назви, числових форм і синонімів.
 * ║ ЗАЛЕЖНОСТІ: Glossary, CompoundField, Input, FormDialog, Toast.
 * ║ ПУБЛІЧНИЙ API: openServingFormDialog().
 * ║ ПРИНЦИП: Спільні UI і чинний snapshot; без власного skin.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getGlossarySource, setGlossary, FORM_COLUMNS } from '../../core/glossary.js';
import { createBilingualField, mountListSeparators, normalizeListSeparators } from '../../ui/compound-field/compound-field.js';
import { createInput } from '../../ui/input/input.js';
import { createBadge } from '../../ui/badge/badge.js';
import { showFormDialog } from '../../ui/form-dialog/form-dialog.js';
import { showToast } from '../../ui/toast/toast.js';

export async function openServingFormDialog({row,signal,onChange}){
  if(getGlossarySource()!=='sheets'){showToast('Редагування потребує підключеної книги Google Sheets.',{type:'warning'});return;}
  const content=document.createElement('div'),general=document.createElement('section'),inflections=document.createElement('section'),synonyms=document.createElement('section');
  const controls=[],fields=new Map();
  const labels={uk:'Українська',ru:'Російська',en:'Англійська'};
  function languages(label,indices,required=false){
    const keys=['uk','ru','en'];
    const block=createBilingualField({label,english:true,labels,required,sectionHeading:label==='Синоніми',
      value:Object.fromEntries(keys.map((k,i)=>[k,row[indices[i]]??'']))});
    controls.push(block);keys.forEach((k,i)=>fields.set(indices[i],block.fields[k]));
    return block.element;
  }
  general.append(languages('Назви',[1,2,3],true));
  for(const [i,label] of [[4,'Українська — 2–4'],[5,'Українська — 5 і більше'],[6,'Українська — дробові'],[7,'Російська — 2–4'],[8,'Російська — 5 і більше'],[9,'Російська — дробові'],[10,'Англійська — множина']]){
    const input=createInput({label,value:row[i],required:true});controls.push(input);fields.set(i,input);inflections.append(input.element);
  }
  synonyms.append(languages('Синоніми',[12,13,14]));
  for(const i of [12,13,14])mountListSeparators(fields.get(i));
  content.append(general,inflections,synonyms);
  const badge=createBadge({variant:'text',value:'Артикул: '+row[0]});
  const values=()=>FORM_COLUMNS.map((_,i)=>fields.has(i)?(i>=12?normalizeListSeparators(fields.get(i).getValue()):fields.get(i).getValue().trim()):row[i]??'');
  const baseline=JSON.stringify(values());
  try{
    await showFormDialog({title:'Редагувати',entityName:row[1],headerEnd:badge.element,content,layout:'workspace',
      sections:[{id:'general',label:'Основне',icon:'pencil',element:general},{id:'inflections',label:'Відмінювання',icon:'translate',element:inflections},{id:'aliases',label:'Синоніми',icon:'layers',element:synonyms}],
      isDirty:()=>JSON.stringify(values())!==baseline,
      validate(){let valid=true;for(let i=1;i<=10;i++){const field=fields.get(i),missing=!field.getValue().trim();field.setError(missing?'Заповніть форму.':'');if(missing)valid=false;}return valid;},
      async save(){
        if(signal.aborted)return false;
        try{
          const response=await fetch('/api/glossary',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
            body:JSON.stringify({action:'editServingForm',expected:row,data:values()}),signal});
          const result=await response.json();if(!response.ok||!result.snapshot)throw Error(result.error||'Запис недоступний.');
          setGlossary(result.snapshot,'sheets');if(!signal.aborted)onChange?.();
          showToast('Форму випуску збережено.',{type:'success'});return true;
        }catch(error){if(!signal.aborted)showToast(error.message,{type:'error'});return false;}
      }});
  }finally{for(const control of controls)control.destroy();}
}
