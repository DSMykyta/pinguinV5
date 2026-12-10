/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — UNIVERSAL PAGINATION                                                                 ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Compact page navigation; page-size choice uses an adjacent instance of the shared FAB. ║
 * ║ ЗАЛЕЖНОСТІ: Button, NumberField, shared PopupSurface, positionPopup.                                     ║
 * ║ ПУБЛІЧНИЙ API: DEFAULT_PAGE_SIZES(), getPageNumbers(), createPagination()                           ║
 * ║ ПРИНЦИП: Native buttons and version-independent page math, without a second launcher. The caller    ║
 * ║ decides where the element is mounted (e.g. the Shell footer slot).                                  ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIconButton } from '../button/button.js';
import { createNumberField } from '../number-field/number-field.js';
import { positionPopup } from '../position/position-popup.js';
import { dismissOnOutsideScroll } from '../position/dismiss-on-scroll.js';

let jumpSequence=0;
export const DEFAULT_PAGE_SIZES=Object.freeze([10,25,50,100,0]);

export function createPaginationFabContext({getState,setPageSize,unit='записів',allLabel='Усі',sizes=DEFAULT_PAGE_SIZES}) {
  return {
    items:sizes.map(value=>({
      value:String(value),symbol:value===0?'∞':String(value),
      label:value===0?allLabel:value+' '+unit,
      selected:()=>getState().pageSize===value,
    })),
    onSelect:value=>setPageSize(Number(value)),
  };
}

export function getPageNumbers(total,page,maxVisible=7) {
  if(!Number.isInteger(total)||total<1||!Number.isInteger(page)||
     page<1||page>total)return [];
  if(total<=maxVisible)return Array.from({length:total},(_,i)=>i+1);
  if(page<=4)return [1,2,3,4,5,'…',total];
  if(page>=total-3)return [1,'…',...Array.from({length:5},(_,i)=>total-4+i)];
  return [1,'…',page-1,page,page+1,'…',total];
}

export function formatPaginationStatus({start,end,total},additionalTotal=null){
  return 'Показано '+(end-start)+' з '+total+(additionalTotal===null?'':' ('+additionalTotal+')');
}
const validAdditionalTotal=value=>value===null||(Number.isSafeInteger(value)&&value>=0);

export function createPagination({
  total=0,page=1,pageSize=25,sizes=DEFAULT_PAGE_SIZES,additionalTotal=null,
  label='Пагінація',onChange,
}={}) {
  if(!Number.isInteger(total)||total<0||!Number.isInteger(page)||page<1||
    !Array.isArray(sizes)||!sizes.length||
    sizes.some(n=>!Number.isInteger(n)||n<0)||new Set(sizes).size!==sizes.length||
    !sizes.includes(pageSize)||!validAdditionalTotal(additionalTotal))throw new TypeError('Invalid pagination configuration');

  const element=document.createElement('nav');
  element.className='pg-pagination';
  element.setAttribute('aria-label',label);
  const status=document.createElement('span');
  status.className='pg-pagination__status';
  status.setAttribute('role','status');
  const nav=document.createElement('div');
  nav.className='pg-pagination__pages';
  nav.setAttribute('aria-label','Сторінки');
  element.append(status,nav);

  const controller=new AbortController();
  const compact=window.matchMedia('(max-width: 640px)');
  let count=total,current=page,limit=pageSize,extra=additionalTotal;
  const pages=()=>limit===0?1:Math.max(1,Math.ceil(count/limit));

  // One reusable non-modal popup per Pagination, shared by both ellipses.
  const jumpPanel=document.createElement('div');
  jumpPanel.className='pg-pagination__jump pg-popup-surface';
  jumpPanel.id='pg-pagination-jump-'+(++jumpSequence);
  jumpPanel.hidden=true;
  jumpPanel.setAttribute('role','dialog');
  jumpPanel.setAttribute('aria-label','Перейти до сторінки');
  const supportsPopover=typeof jumpPanel.showPopover==='function';
  if(supportsPopover) {
    jumpPanel.setAttribute('popover','manual');
    jumpPanel.dataset.pgPopupMotion='';
  }
  let jumpOwner=null;
  const submit=createIconButton({
    label:'Перейти', icon:'check', variant:'mini',
    onClick:submitJump,
  });
  const jumpField=createNumberField({
    label:'Номер сторінки', min:1, step:1, required:true,
    showSteppers:false, trailing:submit,
    onInput(){jumpField.setError('');},
  });
  jumpField.input.inputMode='numeric';
  jumpPanel.append(jumpField.element);
  element.append(jumpPanel);

  const scrollDismiss=dismissOnOutsideScroll({
    popup:jumpPanel,isOpen:()=>Boolean(jumpOwner),dismiss:()=>closeJump(),
    signal:controller.signal,
  });
  function positionJump(){
    if(!jumpOwner)return;
    const result=positionPopup({
      anchor:jumpOwner,popup:jumpPanel,matchWidth:false,
      preferredWidth:220,align:'center',preferAbove:true,maxHeight:200,
    });
    jumpPanel.dataset.pgPopupDirection=result.direction;
  }
  function closeJump(restore=false){
    if(!jumpOwner)return;
    const owner=jumpOwner;
    jumpOwner=null;
    scrollDismiss.disarm();
    owner.setAttribute('aria-expanded','false');
    if(supportsPopover&&jumpPanel.matches(':popover-open'))jumpPanel.hidePopover();
    jumpPanel.hidden=true;
    if(restore&&owner.isConnected)owner.focus({preventScroll:true});
  }
  function openJump(owner){
    if(jumpOwner===owner){closeJump(true);return;}
    closeJump();
    jumpOwner=owner;
    owner.setAttribute('aria-expanded','true');
    jumpField.input.max=String(pages());
    jumpField.setValue(current);
    jumpField.setError('');
    jumpPanel.hidden=false;
    if(supportsPopover)jumpPanel.showPopover();
    positionJump();
    jumpField.input.focus({preventScroll:true});
    jumpField.input.select();
    scrollDismiss.arm();
  }
  function submitJump(){
    if(!jumpOwner)return;
    const next=jumpField.getValue();
    if(!Number.isSafeInteger(next)||next<1||next>pages()){
      jumpField.setError('Введіть число від 1 до '+pages()+'.');
      jumpField.focus();
      return;
    }
    closeJump();
    if(next!==current)setPage(next);
    nav.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
  }
  jumpPanel.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeJump(true);}
    else if(event.key==='Enter'&&event.target===jumpField.input&&!event.isComposing){
      event.preventDefault();submitJump();
    }
  },{signal:controller.signal});
  document.addEventListener('pointerdown',event=>{
    if(jumpOwner&&!jumpPanel.contains(event.target)&&!nav.contains(event.target))closeJump();
  },{signal:controller.signal});
  document.addEventListener('focusin',event=>{
    if(jumpOwner&&!jumpPanel.contains(event.target)&&!nav.contains(event.target))closeJump();
  },{signal:controller.signal});
  window.addEventListener('resize',positionJump,{signal:controller.signal});

  function getState(){
    current=Math.max(1,Math.min(pages(),current));
    const start=count?(limit?(current-1)*limit:0):0;
    const end=count?(limit?Math.min(current*limit,count):count):0;
    return Object.freeze({
      page:current,pageSize:limit,total:count,totalPages:pages(),start,end,
    });
  }

  function addButton(text,accessibleName,to,disabled=false){
    const button=document.createElement('button');
    button.type='button';
    button.className='pg-pagination__button pg-button pg-button--page';
    button.textContent=text;
    button.setAttribute('aria-label',accessibleName);
    button.dataset.pgPageTarget=String(to);
    button.disabled=disabled;
    if(to===current)button.setAttribute('aria-current','page');
    nav.append(button);
  }

  function render(){
    closeJump();
    const state=getState();
    const focusOwner=nav.contains(document.activeElement)?document.activeElement:null;
    const focusName=focusOwner?.getAttribute('aria-label')??null;
    status.textContent=formatPaginationStatus(state,extra);
    nav.replaceChildren();
    addButton('‹','Попередня сторінка',current-1,current===1);
    if(compact.matches) {
      const jump=document.createElement('button');
      jump.type='button';jump.className='pg-pagination__button pg-button pg-button--page pg-pagination__dots';
      jump.textContent=current+' / '+state.totalPages;
      jump.setAttribute('aria-label','Сторінка '+current+' з '+state.totalPages+'. Перейти до сторінки');
      jump.setAttribute('aria-current','page');
      jump.setAttribute('aria-haspopup','dialog');
      jump.setAttribute('aria-expanded','false');
      jump.setAttribute('aria-controls',jumpPanel.id);
      nav.append(jump);
    } else for(const n of getPageNumbers(state.totalPages,current)){
      if(n==='…') {
        const dots=createIconButton({
          label:'Перейти до сторінки',icon:'ellipsis',variant:'mini',
        });
        dots.classList.add('pg-pagination__dots');
        dots.setAttribute('aria-haspopup','dialog');
        dots.setAttribute('aria-expanded','false');
        dots.setAttribute('aria-controls',jumpPanel.id);
        nav.append(dots);
      } else addButton(String(n),'Сторінка '+n,n);
    }
    addButton('›','Наступна сторінка',current+1,current===state.totalPages);
    if(focusName) {
      const candidates=[...nav.children].filter(item=>item.tagName==='BUTTON'&&!item.disabled);
      const target=candidates.find(item=>item.getAttribute('aria-label')===focusName)
        ??candidates.find(item=>item.getAttribute('aria-current')==='page');
      target?.focus({preventScroll:true});
    }
  }

  function setPage(next){
    if(!Number.isInteger(next))throw new TypeError('Page must be integer');
    const clamped=Math.max(1,Math.min(pages(),next));
    if(current===clamped)return;
    current=clamped;
    render();onChange?.(getState());
  }
  function setPageSize(next){
    if(!sizes.includes(next))throw new RangeError('Unsupported page size');
    if(limit===next)return;
    limit=next;current=1;
    render();onChange?.(getState());
  }
  function setTotal(next,nextAdditionalTotal=null){
    if(!Number.isInteger(next)||next<0||!validAdditionalTotal(nextAdditionalTotal))throw new TypeError('Totals must be non-negative integers');
    if(count===next){
      if(extra!==nextAdditionalTotal){extra=nextAdditionalTotal;status.textContent=formatPaginationStatus(getState(),extra);}
      return;
    }
    extra=nextAdditionalTotal;count=next;current=Math.max(1,Math.min(pages(),current));render();
  }

  nav.addEventListener('click',event=>{
    const dots=event.target.closest('.pg-pagination__dots');
    if(dots&&nav.contains(dots)){openJump(dots);return;}
    closeJump();
    const button=event.target.closest('[data-pg-page-target]');
    if(!button||button.disabled||!nav.contains(button))return;
    setPage(Number(button.dataset.pgPageTarget));
  },{signal:controller.signal});
  compact.addEventListener('change',render,{signal:controller.signal});
  render();
  return Object.freeze({
    element,getState,setPage,setPageSize,setTotal,
    destroy(){closeJump();controller.abort();jumpField.destroy();element.remove();},
  });
}
