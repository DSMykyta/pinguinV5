/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E-ADDITIVES VIEW
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд харчових добавок окремою вкладкою.
 * ║ ЗАЛЕЖНОСТІ: CollectionView, CollectionPageControls, Dialog, Sheet Access.
 * ║ ПУБЛІЧНИЙ API: createEAdditivesView().
 * ║ ПРИНЦИП: Незалежний реєстр; без дублювання UI і даних.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { loadEAdditives } from '../../core/e-additives.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showDialog } from '../../ui/dialog/dialog.js';
import { showToast } from '../../ui/toast/toast.js';

export function createEAdditivesView({onAvailabilityChange}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[
    {key:'code',label:'E-код',primary:true},{key:'ua',label:'Українська'},{key:'ru',label:'Російська'},
    {key:'en',label:'Англійська'},{key:'type',label:'Тип',filterable:true},
    {key:'shortDescription',label:'Коротке пояснення',sortable:false},
    {key:'longDescription',label:'Розлоге пояснення',sortable:false},
    {key:'aliases',label:'Синоніми',sortable:false}
  ];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:e-additives:view',defaultMode:'table',modes:['table'],columns,details:status,
    initialSort:{key:'code',direction:'asc'},searchPlaceholder:'Пошук E-добавок',
    searchLabel:'Шукати E-добавки',allPageLabel:'Усі добавки',pageUnit:'добавок'
  });
  const recovery=document.createElement('div');
  configureToolbar(recovery,{variant:'plain',density:'compact'});
  const retry=document.createElement('button');retry.type='button';retry.className='pg-button pg-button--secondary pg-button--compact';retry.textContent='Повторити підключення';
  recovery.append(retry);
  const collection=createCollectionView({label:'E-добавки',columns,pageSize:25,
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery},
    onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onEditRow:row=>void openDetails(row),
    onPresentationChange:(_next,_previous,changed)=>{if(changed)onAvailabilityChange?.();}
  });
  pageControls.bind(collection);
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-e-additives',variant:'mini',tooltip:true,onClick:()=>void load(true)});
  headerActions.append(refresh);
  retry.addEventListener('click',()=>void load(true),{signal});
  let snapshot=null,pending=null,detailsOpen=false;
  async function openDetails(row){
    if(detailsOpen||signal.aborted)return;
    detailsOpen=true;
    const content=document.createElement('div');
    for(const [label,value] of [['Українська',row.ua],['Російська',row.ru],['Англійська',row.en],['Тип',row.type],['Коротке пояснення',row.shortDescription],['Розлоге пояснення',row.longDescription],['Синоніми',row.aliases],['Джерело',row.sourceUrl]]){
      const p=document.createElement('p'),strong=document.createElement('strong');
      strong.textContent=label+': ';p.append(strong,document.createTextNode(value||'—'));content.append(p);
    }
    try{await showDialog({title:row.code+' — '+row.ua,content,size:'wide',confirmText:'Закрити'});}
    finally{detailsOpen=false;}
  }
  function load(force=false){
    if(signal.aborted)return Promise.resolve();
    if(pending)return pending;
    if(snapshot&&!force)return Promise.resolve();
    setButtonLoading(refresh,true);retry.disabled=true;
    if(!snapshot)collection.setDataState('loading');
    pending=(async()=>{
      try{
        const next=await loadEAdditives();
        if(signal.aborted)return;
        snapshot=next;collection.setRows(next);
        status.textContent=next.length+' добавок · Google Sheets';
      }catch{
        if(signal.aborted)return;
        if(snapshot)showToast('Google Sheets недоступний. Наявні дані збережено.',{type:'warning'});
        else collection.setDataState('error','Довідник E-добавок не підключено');
      }finally{pending=null;setButtonLoading(refresh,false);retry.disabled=false;}
    })();
    return pending;
  }
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'E-добавки',controls:pageControls.asideControls}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,
    load,destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}
  });
}
