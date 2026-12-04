/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE COMPARISON
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Генерує порівняння дизайну з підписами, як у legacy.
 * ║ ЗАЛЕЖНОСТІ: PhotoUpload, Slider, SegmentSwitch, IconButton, Canvas, Shell FAB.
 * ║ ПУБЛІЧНИЙ API: createImageComparison().
 * ║ ПРИНЦИП: Власний стан, один Canvas для preview та JPEG.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPageView } from '../../ui/page/page.js';
import { createPhotoUpload } from '../../ui/photo-gallery/photo-gallery.js';
import { validatePhotoFile } from '../../ui/photo-gallery/photo-gallery-model.js';
import { createSlider } from '../../ui/slider/slider.js';
import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { createRevealPanel } from '../../ui/reveal-panel/reveal-panel.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createIconButton, withButtonLoading } from '../../ui/button/button.js';
import { fetchImageFile } from '../../core/image-files.js';
import { showToast } from '../../ui/toast/toast.js';
import { decodeImage, drawComparison, encodeImage, COMPARISON_SIZE, MAX_FILE_BYTES } from './image-rendering.js';
import { downloadImage } from './image-export.js';
import { getComparisonFilename } from './image-filenames.js';

const DEFAULT_LABELS=['Старий дизайн','Новий дизайн','Новий дизайн 2'];

export function createImageComparison() {
  const page=createPageView({title:'Порівняння дизайну',showTitle:false});
  const node=(tag,part)=>{const el=document.createElement(tag);el.className='pg-images__'+part;return el;};
  const canvas=node('canvas','canvas');canvas.width=canvas.height=COMPARISON_SIZE;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Порівняльне зображення 1000 × 1000');
  const layout=node('div','comparison'),overlay=node('div','artwork-controls');
  const titleArea=node('div','title-area'),photos=node('div','photos'),labels=node('div','labels'),footerArea=node('div','footer-area');
  overlay.append(titleArea,photos,labels,footerArea);layout.append(canvas,overlay);page.body.append(layout);
  const controls=node('div','controls');
  const events=new AbortController(),{signal}=events;
  let disposed=false,busy=false,count=2,showArrow=true,activeText=null;
  const defaultTitle='НОВИЙ ДИЗАЙН ТОВАРУ',defaultFooter='Бренд в процесі зміни етикетки продукту. Упаковка може відрізнятися';
  let title=defaultTitle,footer=defaultFooter;
  const headerActions=node('div','header-actions');configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const reset=createIconButton({label:'Оновити — очистити все',icon:'refresh',variant:'mini',tooltip:true,onClick:resetEditor});headerActions.append(reset);
  const hover=window.matchMedia('(hover:hover) and (pointer:fine)');
  const slots=[];
  const notify=(message,type='info')=>{if(!disposed)showToast(message,{type});};
  const model=()=>({title,footer,showArrow,slots:slots.slice(0,count)});
  function render(){if(!disposed)drawComparison(canvas,model(),{omitText:activeText});}
  // Native editing of the artwork itself (not a restyled shared Field).
  // Canvas remains the authoritative rendering when the text is not focused.
  function makeText(kind,area,value,label,index){
    const field=node(kind==='footer'?'textarea':'input','artwork-text');
    field.dataset.pgTextKind=kind;
    field.setAttribute('aria-label',label);
    if(kind==='footer'){field.rows=1;}else field.type='text';
    field.value=value;
    field.addEventListener('focus',()=>{activeText={kind,index};render();},{signal});
    field.addEventListener('blur',()=>{activeText=null;render();},{signal});
    field.addEventListener('input',()=>{
      if(kind==='title')title=field.value;
      else if(kind==='footer')footer=field.value;
      else slots[index].label=field.value;
      render();
    },{signal});
    field.addEventListener('keydown',event=>{
      if(!event.isComposing&&(event.key==='Escape'||(event.key==='Enter'&&kind!=='footer'))){
        event.preventDefault();field.blur();
      }
    },{signal});
    area.append(field);return field;
  }
  const titleField=makeText('title',titleArea,title,'Заголовок');
  const footerField=makeText('footer',footerArea,footer,'Текст знизу');
  function clearSlot(i){
    const slot=slots[i];slot.revision++;slot.pending=false;slot.request?.abort();slot.request=null;
    if(slot.url)URL.revokeObjectURL(slot.url);
    Object.assign(slot,{image:null,url:null,file:null,scale:100});
    slot.upload.url.setValue('');slot.upload.url.setError('');slot.upload.syncAction();
    slot.scaleControl.setValue(100);syncSlot(slot);render();
  }
  function syncSlot(slot){
    const filled=Boolean(slot.image);
    slot.uploadHost.hidden=filled;
    syncTools(slot);
    slot.upload.url.input.disabled=busy||slot.pending;
    slot.upload.fileInput.disabled=busy||slot.pending;
    slot.upload.action.disabled=busy||slot.pending;
    slot.scaleControl.setDisabled(busy||slot.pending);
    slot.remove.disabled=busy;
    slot.element.setAttribute('aria-busy',String(slot.pending));
  }
  function syncTools(slot){
    const visible=Boolean(slot.image)&&(!hover.matches||slot.element.matches(':hover, :focus-within'));
    slot.removeReveal.setVisible(visible);slot.scaleReveal.setVisible(visible);
  }
  async function replacePhoto(i,file){
    const issue=validatePhotoFile(file,MAX_FILE_BYTES);
    if(issue){notify(issue,'error');return false;}
    const slot=slots[i],revision=++slot.revision,url=URL.createObjectURL(file);
    slot.pending=true;syncSlot(slot);
    try{
      const image=await decodeImage(url);
      if(disposed||revision!==slot.revision){URL.revokeObjectURL(url);return false;}
      if(slot.url)URL.revokeObjectURL(slot.url);
      Object.assign(slot,{image,url,file});render();return true;
    }catch(error){URL.revokeObjectURL(url);if(revision===slot.revision)notify(error.message,'error');return false;}
    finally{if(revision===slot.revision){slot.pending=false;syncSlot(slot);}}
  }
  async function loadUrl(i){
    const slot=slots[i],address=slot.upload.url.getValue().trim();
    if(disposed||busy||slot.pending||!address)return;
    const request=new AbortController();slot.request=request;
    slot.pending=true;syncSlot(slot);
    try{
      const file=await withButtonLoading(slot.upload.action,()=>fetchImageFile(address,{signal:request.signal,maxBytes:MAX_FILE_BYTES}));
      if(disposed||request.signal.aborted||slot.request!==request)return;
      if(await replacePhoto(i,file)){slot.upload.url.setValue('');slot.upload.syncAction();}
    }catch(error){if(!disposed&&!request.signal.aborted)slot.upload.urlError('Не вдалося завантажити фото з URL.');}
    finally{if(slot.request===request){slot.request=null;slot.pending=false;syncSlot(slot);}}
  }
  function makeSlot(i){
    const element=node('section','slot'),uploadHost=node('div','slot-upload');
    element.setAttribute('aria-label','Фото '+(i+1));
    const tools=node('div','slot-tools'),scaleHost=node('div','slot-scale'),removeHost=node('div','slot-remove');
    const labelArea=node('div','label-area');
    const slot={element,uploadHost,tools,labelArea,label:DEFAULT_LABELS[i],image:null,url:null,file:null,scale:100,revision:0,pending:false,request:null};
    slots.push(slot);
    slot.upload=createPhotoUpload({zone:uploadHost,dropTarget:element,maxPhotos:1,maxBytes:MAX_FILE_BYTES,
      isBusy:()=>disposed||busy||slot.pending||i>=count,onFiles:files=>{
        if(!disposed&&!busy&&!slot.pending&&i<count&&files[0])void replacePhoto(i,files[0]);
      },onUrl:()=>void loadUrl(i),onError:text=>notify(text,'error')});
    slot.scaleControl=createSlider({label:'Масштаб фото '+(i+1),min:50,max:200,value:100,formatValue:n=>n+'%',
      onInput:n=>{slot.scale=n;render();}});
    slot.remove=createIconButton({label:'Видалити фото '+(i+1),icon:'x',variant:'mini',tooltip:true,onClick:()=>clearSlot(i)});
    removeHost.append(slot.remove);scaleHost.append(slot.scaleControl.element);tools.append(removeHost,scaleHost);
    element.append(uploadHost,tools);photos.append(element);labels.append(labelArea);
    slot.labelField=makeText('label',labelArea,slot.label,'Підпис '+(i+1),i);
    slot.removeReveal=createRevealPanel({element:removeHost,direction:'top'});
    slot.scaleReveal=createRevealPanel({element:scaleHost,direction:'bottom'});
    for(const event of ['pointerenter','pointerleave','focusin','focusout'])element.addEventListener(event,()=>queueMicrotask(()=>{if(!disposed)syncTools(slot);}),{signal});
    syncSlot(slot);
  }
  for(let i=0;i<3;i++)makeSlot(i);
  const arrows=[0,1].map(i=>{
    const host=node('div','arrow');host.dataset.pgBoundary=String(i+1);
    const button=createIconButton({label:'Показати / приховати стрілки',icon:'chevron-right',variant:'mini',tooltip:true,onClick:()=>{
      showArrow=!showArrow;syncArrows();render();
    }});
    host.append(button);photos.append(host);return {host,button};
  });
  function syncArrows(){
    arrows.forEach(({host,button},i)=>{
      host.hidden=i>=count-1;
      host.dataset.pgEnabled=String(showArrow);
      button.setAttribute('aria-pressed',String(showArrow));
    });
  }
  const countControl=createSegmentSwitch({label:'Кількість фото',variant:'outline',options:[
    {value:'2',label:'2'},{value:'3',label:'3'}
  ],value:'2',onChange:value=>setCount(Number(value))});
  controls.append(countControl.element);
  function setCount(next){
    if(next!==count){count=next;if(count===2)clearSlot(2);}
    photos.dataset.pgSlots=labels.dataset.pgSlots=String(count);
    slots.forEach((slot,i)=>{slot.element.hidden=slot.labelArea.hidden=i>=count;});
    syncArrows();render();
  }
  hover.addEventListener('change',()=>slots.forEach(syncTools),{signal});
  setCount(2);
  function resetEditor(){
    if(disposed||busy)return;
    activeText=null;title=defaultTitle;footer=defaultFooter;showArrow=true;
    titleField.value=title;footerField.value=footer;
    slots.forEach((slot,i)=>{clearSlot(i);slot.label=DEFAULT_LABELS[i];slot.labelField.value=slot.label;});
    countControl.setValue('2');setCount(2);render();
  }
  async function save(){
    if(disposed||busy)return;
    if(slots.slice(0,count).some(slot=>slot.pending))return notify('Зачекайте завершення завантаження фото','warning');
    busy=true;reset.disabled=true;overlay.inert=true;countControl.setDisabled(true);slots.forEach(syncSlot);
    try{
      if(document.fonts)await document.fonts.ready;
      if(disposed)return;
      drawComparison(canvas,model());
      const blob=await encodeImage(canvas,'image/jpeg',.95);
      if(!disposed){downloadImage(blob,getComparisonFilename(title));notify('Порівняння підготовлено до завантаження','success');}
    }catch(error){notify(error.message,'error');}
    finally{busy=false;if(!disposed){reset.disabled=false;overlay.inert=false;countControl.setDisabled(false);slots.forEach(syncSlot);render();}}
  }
  document.fonts?.ready.then(render);
  return {element:page.element,headerActions,refresh:render,
    getAsideContext:()=>({title:'Порівняння',controls,links:[],fabAction:{icon:'download',label:'Згенерувати та завантажити',onActivate:()=>void save()}}),
    destroy(){disposed=true;events.abort();slots.forEach((slot,i)=>{
      slot.request?.abort();clearSlot(i);slot.removeReveal.destroy();slot.scaleReveal.destroy();slot.upload.destroy();slot.scaleControl.destroy();
    });countControl.destroy();controls.remove();headerActions.remove();page.element.remove();}};
}
