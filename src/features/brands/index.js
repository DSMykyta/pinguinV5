/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS VIEW
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд реєстру торгових марок.
 * ║ ЗАЛЕЖНОСТІ: Brands, CollectionView, CollectionPageControls, Button, Toolbar, Toast.
 * ║ ПУБЛІЧНИЙ API: mount(host, context), createBrandsView().
 * ║ ПРИНЦИП: Спільні UI та транспорт, без нового skin.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { loadBrands } from '../../core/brands.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createDisplayImage,createDisplayPhoto } from '../../ui/image-fallback/image-fallback.js';
import { showToast } from '../../ui/toast/toast.js';

function renderLogo(row){
  if(!row.photoUrl)return '';
  const image=createDisplayImage({src:row.photoUrl,alt:row.name,key:'brands:'+row.id,allowFallback:false,size:'thumbnail'});
  image.width=56;image.height=42;
  return image;
}
function renderTile(row,{fallbackSrc}={}){
  const card=document.createElement('article');card.className='pg-collection-view__card';
  const photo=createDisplayPhoto({src:row.photoUrl,alt:row.name,key:'brands:'+row.id,fallbackSrc,fit:'contain'}).element;
  const content=document.createElement('div');content.className='pg-collection-view__card-content';
  const name=document.createElement('h3');name.textContent=row.name;
  const description=document.createElement('p');description.lang='uk';description.textContent=[row.countryUk,row.descriptionShortUk].filter(Boolean).join(' · ');
  content.append(name,description);
  card.append(photo,content);return card;
}

export function createBrandsView({onAvailabilityChange}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[
    {key:'photoUrl',label:'Фото',width:88,sortable:false,filterable:false,render:renderLogo},
    {key:'id',label:'ID',width:96},
    {key:'parentId',label:'ID батька',width:112},
    {key:'name',label:'Бренд',primary:true},
    {key:'aliases',label:'Альтернативні написання',mobileSummary:true},
    {key:'countryUk',label:'Країна виробника',filterable:true,mobileSummary:true},
    {key:'descriptionShortUk',label:'Короткий опис UA',wrap:true},
    {key:'descriptionShortRu',label:'Короткий опис RU',wrap:true},
    {key:'sourceUrl',label:'Джерело'}
  ];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:brands:view',defaultMode:'table',modes:['table','tiles'],columns,details:status,
    initialSort:{key:'name',direction:'asc'},searchPlaceholder:'Пошук брендів',
    searchLabel:'Шукати бренди',allPageLabel:'Усі бренди',pageUnit:'брендів'
  });
  const retry=document.createElement('button');retry.type='button';retry.className='pg-button pg-button--secondary pg-button--compact';retry.textContent='Повторити підключення';
  const collection=createCollectionView({label:'Бренди',columns,pageSize:25,
    getRowId:row=>row.id,renderTile,modes:['table','tiles'],initialMode:pageControls.initialMode,
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery:retry},
    onModeChange:pageControls.onModeChange,onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onPresentationChange:(_next,_previous,changed)=>{if(changed)onAvailabilityChange?.();}
  });
  pageControls.bind(collection);
  const headerActions=document.createElement('div');configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-brands',variant:'mini',tooltip:true,onClick:()=>void load(true)});
  headerActions.append(pageControls.headerActions,refresh);
  retry.addEventListener('click',()=>void load(true),{signal});
  let snapshot=null,pending=null;
  function load(force=false){
    if(signal.aborted)return Promise.resolve();
    if(pending)return pending;
    if(snapshot!==null&&!force)return Promise.resolve();
    setButtonLoading(refresh,true);retry.disabled=true;
    if(snapshot===null)collection.setDataState('loading');
    pending=(async()=>{
      try{
        const next=await loadBrands();
        if(signal.aborted)return;
        snapshot=next;status.textContent=next.length+' брендів · Google Sheets';collection.setRows(next);
      }catch(error){
        if(signal.aborted)return;
        const reason=String(error?.message??'Помилка читання Google Sheets');
        if(snapshot!==null)showToast(reason+' Наявні дані збережено.',{type:'warning'});
        else collection.setDataState('error','Реєстр брендів недоступний: '+reason);
      }finally{
        pending=null;
        if(!signal.aborted){setButtonLoading(refresh,false);retry.disabled=false;}
      }
    })();
    return pending;
  }
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'Бренди',controls:pageControls.asideControls}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,load,
    destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}
  });
}

export function mount(host,{setAsideContext,setSearchEntries,setSearchContext,setHeaderActions,setFooterContent,setPageFabContext}){
  const view=createBrandsView({onAvailabilityChange:syncContext});
  function syncContext(){
    const available=view.isAvailable();
    setAsideContext(available?view.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?view.headerActions:null,'after-search');
    setSearchContext(available?view.getSearchContext():false);
    setFooterContent(available?view.footerContent:null);
    setPageFabContext(available?view.getPageFabContext():null);
  }
  setSearchEntries([]);
  host.replaceChildren(view.element);
  syncContext();
  void view.load();
  return ()=>{view.destroy();host.replaceChildren();};
}
