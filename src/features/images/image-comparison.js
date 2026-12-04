/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE COMPARISON
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Генерує порівняння дизайну з підписами, як у legacy.
 * ║ ЗАЛЕЖНОСТІ: PhotoGallery, Input, Slider, FormDialog, Menu, Canvas, Shell FAB.
 * ║ ПУБЛІЧНИЙ API: createImageComparison().
 * ║ ПРИНЦИП: Власний стан, один Canvas для preview та JPEG.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPageView } from '../../ui/page/page.js';
import { createPhotoGallery } from '../../ui/photo-gallery/photo-gallery.js';
import { validatePhotoFile } from '../../ui/photo-gallery/photo-gallery-model.js';
import { createInput } from '../../ui/input/input.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createSlider } from '../../ui/slider/slider.js';
import { createMenu } from '../../ui/menu/menu.js';
import { showFormDialog } from '../../ui/form-dialog/form-dialog.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showToast } from '../../ui/toast/toast.js';
import { decodeImage, drawComparison, encodeImage, comparisonHit, COMPARISON_SIZE, MAX_FILE_BYTES } from './image-rendering.js';
import { downloadImage } from './image-export.js';
import { getComparisonFilename } from './image-filenames.js';

const DEFAULT_LABELS=['Старий дизайн','Новий дизайн','Новий дизайн 2'];

export function createImageComparison() {
  const page=createPageView({title:'Порівняння дизайну',showTitle:false});
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=COMPARISON_SIZE;
  canvas.className='pg-images__canvas';
  canvas.setAttribute('role','img');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Готове зображення 1000 × 1000. Натисніть на текст або фото для редагування. Усі команди доступні також у меню Редагувати зображення.');
  const layout=document.createElement('div');layout.className='pg-images__comparison';
  layout.append(canvas);page.body.append(layout);
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const events=new AbortController(),{signal}=events;
  let disposed=false,busy=false,editing=false,count=2,showArrow=true,activeSlot=0;
  let title='НОВИЙ ДИЗАЙН ТОВАРУ';
  let footer='Бренд в процесі зміни етикетки продукту. Упаковка може відрізнятися';
  const slots=DEFAULT_LABELS.map(label=>({label,image:null,url:null,file:null,scale:100,revision:0,pending:false}));
  const notify=(message,type='info')=>{if(!disposed)showToast(message,{type});};
  const model=()=>({title,footer,showArrow,slots:slots.slice(0,count)});
  function render(){if(!disposed)drawComparison(canvas,model());}
  function clearSlot(i){
    const slot=slots[i];slot.revision++;slot.pending=false;
    if(slot.url)URL.revokeObjectURL(slot.url);
    Object.assign(slot,{image:null,url:null,file:null,scale:100});
    render();
  }
  async function replacePhoto(i,file){
    const issue=validatePhotoFile(file,MAX_FILE_BYTES);
    if(issue){notify(issue,'error');return false;}
    const slot=slots[i],revision=++slot.revision,url=URL.createObjectURL(file);
    slot.pending=true;
    try{
      const image=await decodeImage(url);
      if(disposed||revision!==slot.revision){URL.revokeObjectURL(url);return false;}
      if(slot.url)URL.revokeObjectURL(slot.url);
      Object.assign(slot,{image,url,file});render();return true;
    }catch(error){URL.revokeObjectURL(url);if(revision===slot.revision)notify(error.message,'error');return false;}
    finally{if(revision===slot.revision)slot.pending=false;}
  }
  async function editText(kind,i=0){
    if(disposed||editing||busy)return;
    editing=true;
    const label=kind==='title'?'Заголовок':kind==='footer'?'Текст знизу':'Підпис '+(i+1);
    const value=kind==='title'?title:kind==='footer'?footer:slots[i].label;
    const field=kind==='footer'?createTextarea({label,value}):createInput({label,value});
    try{
      await showFormDialog({title:'Редагувати',entityName:label,content:field.element,
        validate:()=>true,save:()=>{
          if(disposed)return false;
          const next=field.getValue();
          if(kind==='title')title=next;else if(kind==='footer')footer=next;else slots[i].label=next;
          render();return true;
        }});
    }finally{field.destroy();editing=false;}
  }
  async function editPhoto(i){
    if(disposed||editing||busy||i>=count)return;
    editing=true;activeSlot=i;
    const slot=slots[i];
    const gallery=createPhotoGallery({label:'Фото '+(i+1),sectionHeading:true,maxPhotos:1,maxBytes:MAX_FILE_BYTES,value:slot.url?[slot.url]:[]});
    const scale=createSlider({label:'Масштаб',min:50,max:200,value:slot.scale,formatValue:n=>n+'%'});
    const content=document.createElement('div');
    content.className='pg-images__controls';content.append(gallery.element,scale.element);
    try{
      await showFormDialog({title:'Редагувати',entityName:'Фото '+(i+1),content,
        validate:()=>true,save:async()=>{
          if(disposed)return false;
          const entry=gallery.getValue()[0];
          if(!entry){
            if(gallery.getDraftUrl()) {notify('Спочатку додайте фото з URL.','warning');return false;}
            clearSlot(i);return true;
          }
          if(entry.file&&!await replacePhoto(i,entry.file))return false;
          if(disposed)return false;
          slot.scale=scale.getValue();render();return true;
        }});
    }finally{gallery.destroy();scale.destroy();content.remove();editing=false;}
  }
  function setCount(next){
    if(next===count)return;
    count=next;
    if(count===2){clearSlot(2);activeSlot=Math.min(activeSlot,1);}
    menu.setItemDisabled('add',count===3);menu.setItemDisabled('remove',count===2);
    menu.setItemDisabled('photo-2',count===2);menu.setItemDisabled('label-2',count===2);
    render();
  }
  function toggleArrow(){showArrow=!showArrow;render();}
  const menu=createMenu({label:'Редагувати зображення',items:[
    {value:'title',label:'Заголовок'},{value:'footer',label:'Текст знизу'},
    ...slots.flatMap((slot,i)=>[{value:'photo-'+i,label:'Фото '+(i+1),disabled:i===2},{value:'label-'+i,label:'Підпис '+(i+1),disabled:i===2}]),
    {value:'arrow',label:'Показати / приховати стрілки'},
    {value:'add',label:'Додати третє фото'},{value:'remove',label:'Прибрати третє фото',disabled:true}
  ],onSelect(value){
    if(disposed||editing||busy)return;
    if(value==='title'||value==='footer')void editText(value);
    else if(value==='arrow')toggleArrow();
    else if(value==='add')setCount(3);else if(value==='remove')setCount(2);
    else {const [kind,index]=value.split('-');if(kind==='photo')void editPhoto(Number(index));else void editText('label',Number(index));}
  }});
  headerActions.append(menu.element);
  function hit(event){const rect=canvas.getBoundingClientRect();return comparisonHit((event.clientX-rect.left)*COMPARISON_SIZE/rect.width,(event.clientY-rect.top)*COMPARISON_SIZE/rect.height,count);}
  canvas.addEventListener('click',event=>{
    if(disposed||editing||busy)return;
    const target=hit(event);
    if(target.kind==='arrow')toggleArrow();
    else if(target.kind==='photo')void editPhoto(target.index);
    else void editText(target.kind,target.index);
  },{signal});
  canvas.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' '){event.preventDefault();menu.open({keyboard:true});}
  },{signal});
  canvas.addEventListener('dragover',event=>{
    if(!busy&&!editing&&hit(event).kind==='photo'&&Array.from(event.dataTransfer?.types||[]).includes('Files')){
      event.preventDefault();event.dataTransfer.dropEffect='copy';
    }
  },{signal});
  canvas.addEventListener('drop',event=>{
    event.preventDefault();
    if(busy||editing)return;
    const target=hit(event),file=event.dataTransfer?.files?.[0];
    if(target.kind==='photo'&&file){activeSlot=target.index;void replacePhoto(target.index,file);}
  },{signal});
  canvas.addEventListener('paste',event=>{
    const file=event.clipboardData?.files?.[0];if(file&&!busy&&!editing){event.preventDefault();void replacePhoto(activeSlot,file);}
  },{signal});
  async function save(){
    if(disposed||busy||editing)return;
    if(slots.slice(0,count).some(slot=>slot.pending))return notify('Зачекайте завершення завантаження фото','warning');
    busy=true;
    try{
      if(document.fonts)await document.fonts.ready;
      if(disposed)return;
      render();
      const blob=await encodeImage(canvas,'image/jpeg',.95);
      if(!disposed){downloadImage(blob,getComparisonFilename(title));notify('Порівняння підготовлено до завантаження','success');}
    }catch(error){notify(error.message,'error');}finally{busy=false;}
  }
  render();
  document.fonts?.ready.then(render);
  return {element:page.element,headerActions,refresh:render,
    getAsideContext:()=>({title:'Порівняння',controls:null,links:[],fabAction:{icon:'download',label:'Згенерувати та завантажити',onActivate:()=>void save()}}),
    destroy(){disposed=true;events.abort();slots.forEach((slot,i)=>clearSlot(i));menu.destroy();headerActions.remove();page.element.remove();}};
}
