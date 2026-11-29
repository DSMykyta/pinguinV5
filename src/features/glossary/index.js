/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY PAGE
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд словника і локальний імпорт CSV для тестування.
 * ║ ЗАЛЕЖНОСТІ: Спільні UI механізми і Glossary.
 * ║ ПУБЛІЧНИЙ API: mount().
 * ║ ПРИНЦИП: Без дублювання стилів, даних та фабрик.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { getGlossary,getGlossarySource,setGlossary,loadGlossary,parseGlossaryCsv,TERM_COLUMNS,FORM_COLUMNS } from '../../core/glossary.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createPageView } from '../../ui/page/page.js';
import { createInput } from '../../ui/input/input.js';
import { createIconButton } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showToast } from '../../ui/toast/toast.js';

export function mount(host,{setHeaderActions,setSearchEntries,setSearchContext}){
  const controller=new AbortController(),{signal}=controller;
  const page=createPageView({title:'Глосарій'});
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[{key:'ua',label:'Українська',primary:true},{key:'ru',label:'Російська'},{key:'en',label:'Англійська'},
    {key:'category',label:'Категорія',filterable:true},{key:'aliases',label:'Синоніми',sortable:false}];
  const collection=createCollectionView({label:'Терміни',columns,pageSize:25,initialSort:{key:'ua',direction:'asc'}});
  const search=createInput({label:'Пошук терміна',variant:'search',onInput:value=>collection.setQuery(value)});
  const controls=document.createElement('div');configureToolbar(controls,{variant:'plain',density:'compact'});
  const file=document.createElement('input');file.type='file';file.accept='.csv,text/csv';file.multiple=true;file.hidden=true;
  const importer=createIconButton({label:'Імпорт Terms.csv та ServingForms.csv',icon:'upload',action:'import-glossary',tooltip:true,onClick:()=>file.click()});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-glossary',tooltip:true,onClick:async()=>{
    refresh.disabled=true;try{await loadGlossary({force:true});if(!signal.aborted)render();}finally{if(!signal.aborted)refresh.disabled=false;}
  }});
  function render(){
    const data=getGlossary(),origin=getGlossarySource();
    collection.setRows(data?.entries.map(t=>({id:t.id,ua:t.names.ua,ru:t.names.ru,en:t.names.en,category:t.type,aliases:Object.values(t.aliases).flat().join('; ')}))??[]);
    status.textContent=data?data.entries.length+' термінів · '+(origin==='sheets'?'Google Sheets':'Локальний CSV (до перезавантаження)'):
      'Словник не підключено. Імпортуйте Terms.csv та ServingForms.csv або налаштуйте серверне читання.';
  }
  file.addEventListener('change',async()=>{
    try{
      let terms=null,servingForms=null;
      for(const item of file.files){
        if(item.size>8_000_000)throw new Error('Завеликий CSV');
        const rows=parseGlossaryCsv(await item.text());
        if(rows[0].slice(0,TERM_COLUMNS.length).join(',')===TERM_COLUMNS.join(',')){if(terms)throw new Error('Два Terms');terms=rows;}
        else if(rows[0].slice(0,FORM_COLUMNS.length).join(',')===FORM_COLUMNS.join(',')){if(servingForms)throw new Error('Два ServingForms');servingForms=rows;}
        else throw new Error('Невідомий формат CSV');
      }
      if(!terms)throw new Error('Потрібен Terms.csv');
      if(signal.aborted)return;
      setGlossary({terms,servingForms});render();showToast('Глосарій завантажено.',{type:'success'});
    }catch(error){if(!signal.aborted)showToast('Не вдалося імпортувати Глосарій: '+error.message,{type:'error'});}
    finally{file.value='';}
  },{signal});
  controls.append(importer,refresh,file);
  setHeaderActions(controls);setSearchEntries([]);setSearchContext(false);
  page.body.append(status,search.element,collection.element);host.replaceChildren(page.element);render();
  return ()=>{controller.abort();setHeaderActions(null);collection.destroy();search.destroy();host.replaceChildren();};
}
