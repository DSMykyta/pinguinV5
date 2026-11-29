/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY PAGE
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд словника і локальний імпорт CSV для тестування.
 * ║ ЗАЛЕЖНОСТІ: Спільні UI механізми і Glossary.
 * ║ ПУБЛІЧНИЙ API: createGlossaryView().
 * ║ ПРИНЦИП: Без дублювання стилів, даних та фабрик.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { getGlossary,getGlossarySource,setGlossary,loadGlossary,parseGlossaryCsv,TERM_COLUMNS,FORM_COLUMNS,matchesGlossaryHeader } from '../../core/glossary.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showToast } from '../../ui/toast/toast.js';

export function createGlossaryView({onAvailabilityChange}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[{key:'ua',label:'Українська',primary:true},{key:'ru',label:'Російська'},{key:'en',label:'Англійська'},
    {key:'category',label:'Категорія',filterable:true},{key:'aliases',label:'Синоніми',sortable:false}];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:glossary:view',defaultMode:'table',modes:['table'],columns,details:status,
    initialSort:{key:'ua',direction:'asc'},searchPlaceholder:'Пошук у Глосарії',
    searchLabel:'Шукати у Глосарії',allPageLabel:'Усі записи',pageUnit:'записів',
  });
  const recovery=document.createElement('div');
  configureToolbar(recovery,{variant:'plain',density:'compact'});
  const importButton=document.createElement('button');importButton.type='button';importButton.className='pg-button pg-button--secondary pg-button--compact';importButton.textContent='Імпортувати CSV';
  const retryButton=document.createElement('button');retryButton.type='button';retryButton.className='pg-button pg-button--secondary pg-button--compact';retryButton.textContent='Повторити підключення';
  recovery.append(importButton,retryButton);
  const collection=createCollectionView({label:'Терміни',columns,pageSize:25,
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery},
    onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onPresentationChange:(_next,_previous,controlsChanged)=>{if(controlsChanged)onAvailabilityChange?.();}});
  pageControls.bind(collection);
  const file=document.createElement('input');file.type='file';file.accept='.csv,text/csv';file.multiple=true;file.hidden=true;
  let rendered,refreshing=false;
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refreshButton=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-glossary',variant:'mini',tooltip:true,onClick:refresh});
  headerActions.append(refreshButton);
  importButton.addEventListener('click',()=>file.click(),{signal});
  retryButton.addEventListener('click',refresh,{signal});
  async function refresh(){
    if(refreshing)return;
    refreshing=true;
    refreshButton.disabled=true;retryButton.disabled=true;
    if(!getGlossary()?.entries.length)collection.setDataState('loading');
    const before=getGlossary();
    try{
      const result=await loadGlossary({force:true});
      if(signal.aborted)return;
      render(true);
      if(!result||result===before)showToast('Google Sheets недоступний. Наявні дані збережено.',{type:'warning'});
    }finally{refreshing=false;refreshButton.disabled=false;retryButton.disabled=false;}
  }
  function render(force=false){
    const data=getGlossary(),origin=getGlossarySource();
    if(force||data!==rendered){
      rendered=data;
      collection.setRows(data?.entries.map(t=>({id:t.id,ua:t.names.ua,ru:t.names.ru,en:t.names.en,category:t.type,aliases:Object.values(t.aliases).flat().join('; ')}))??[]);
      if(!data)collection.setDataState('error','Словник не підключено');

    }
    status.textContent=data?data.entries.length+' термінів · '+(origin==='sheets'?'Google Sheets':'Локальний CSV (до перезавантаження)'):
      'Джерело не підключено.';
  }
  const fabActions={items:[
    {value:'import',label:'Імпорт Terms.csv та ServingForms.csv',icon:'arrow-up'},
  ],onSelect(value){if(value==='import')file.click();}};
  file.addEventListener('change',async()=>{
    try{
      let terms=null,servingForms=null;
      for(const item of file.files){
        if(item.size>8_000_000)throw new Error('Завеликий CSV');
        const rows=parseGlossaryCsv(await item.text());
        if(matchesGlossaryHeader(rows[0],TERM_COLUMNS)){if(terms)throw new Error('Два Terms');terms=rows;}
        else if(matchesGlossaryHeader(rows[0],FORM_COLUMNS)){if(servingForms)throw new Error('Два ServingForms');servingForms=rows;}
        else throw new Error('Невідомий формат CSV');
      }
      if(!terms)throw new Error('Потрібен Terms.csv');
      if(signal.aborted)return;
      setGlossary({terms,servingForms});render();showToast('Глосарій завантажено.',{type:'success'});
    }catch(error){if(!signal.aborted)showToast('Не вдалося імпортувати Глосарій: '+error.message,{type:'error'});}
    finally{file.value='';}
  },{signal});
  collection.element.append(file);render();
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'Глосарій',controls:pageControls.asideControls,fabActions}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,
    render,destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}});
}
