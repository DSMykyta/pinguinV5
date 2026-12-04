/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE COMPARISON
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Генерує порівняння дизайну з підписами, як у legacy.
 * ║ ЗАЛЕЖНОСТІ: ImageField, Input, Slider, Checkbox, Canvas, Shell FAB.
 * ║ ПУБЛІЧНИЙ API: createImageComparison().
 * ║ ПРИНЦИП: Власний стан, один Canvas для preview та JPEG.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPageView } from '../../ui/page/page.js';
import { createImageField } from '../../ui/image-field/image-field.js';
import { createInput } from '../../ui/input/input.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createSlider } from '../../ui/slider/slider.js';
import { createIcon } from '../../ui/icon/icon.js';
import { createIconButton, withButtonLoading } from '../../ui/button/button.js';
import { fetchImageFile } from '../../core/image-files.js';
import { showToast } from '../../ui/toast/toast.js';
import { decodeImage, drawComparison, encodeImage, fittedRect, MAX_FILE_BYTES } from './image-rendering.js';
import { downloadImage } from './image-export.js';
import { getComparisonFilename } from './image-filenames.js';

const DEFAULT_LABELS=['Старий дизайн','Новий дизайн','Новий дизайн 2'];
const TYPES=['image/png','image/jpeg','image/webp','image/avif','image/gif','image/bmp','image/tiff','image/svg+xml'];
export function createImageComparison() {
  const page=createPageView({title:'Порівняння дизайну',showTitle:false});
  const layout=document.createElement('div');layout.className='pg-images__comparison';
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1000;
  const photos=document.createElement('div');photos.className='pg-images__photos';
  const labels=document.createElement('div');labels.className='pg-images__labels';
  const actions=document.createElement('div');actions.className='pg-images__comparison-actions';
  const controls=document.createElement('div');controls.className='pg-images__controls';
  page.body.append(layout);
  let disposed=false,busy=false,count=2,showArrow=true;
  const slots=[];
  const notify=(text,type='info')=>{if(!disposed)showToast(text,{type});};
  const title=createInput({label:'Заголовок',value:'НОВИЙ ДИЗАЙН ТОВАРУ',onInput:render});
  const footer=createTextarea({label:'Текст знизу',value:'Бренд в процесі зміни етикетки продукту. Упаковка може відрізнятися',onInput:render});
  const toggleSlot=createIconButton({label:'Додати третє фото',icon:'plus',variant:'mini',tooltip:true,onClick(){
    count=count===2?3:2;if(count===2)slots[2].clear();
    syncSlots();render();
  }});
  const arrows=[0,1].map(i=>{
    const button=createIconButton({label:'Показувати стрілки',icon:'chevron-right',variant:'mini',tooltip:true,onClick(){
      showArrow=!showArrow;syncSlots();render();
    }});
    button.classList.add('pg-images__arrow');
    button.dataset.pgBoundary=String(i+1);
    return button;
  });
  actions.append(toggleSlot);
  layout.append(title.element,photos,labels,footer.element,actions);
  function syncSlots(){
    photos.dataset.pgSlots=labels.dataset.pgSlots=String(count);
    slots.forEach((slot,i)=>{slot.element.hidden=i>=count;slot.label.element.hidden=i>=count;});
    arrows.forEach((button,i)=>{
      button.hidden=i>=count-1;button.setAttribute('aria-pressed',String(showArrow));
      button.setAttribute('aria-label',showArrow?'Приховати стрілки':'Показати стрілки');
      button.dataset.pgTooltip=button.getAttribute('aria-label');
    });
    const label=count===2?'Додати третє фото':'Прибрати третє фото';
    toggleSlot.setAttribute('aria-label',label);toggleSlot.dataset.pgTooltip=label;
    toggleSlot.replaceChildren(createIcon(count===2?'plus':'minus'));
  }
  function model(){return{title:title.getValue(),footer:footer.getValue(),showArrow,
    slots:slots.slice(0,count).map(slot=>({image:slot.image,label:slot.label.getValue(),scale:slot.scale.getValue()}))};}
  function render(){
    if(disposed)return;
    for(const slot of slots)slot.renderPhoto();
  }
  function makeSlot(i){
    const element=document.createElement('section');element.className='pg-images__slot';
    const stage=document.createElement('canvas');stage.className='pg-images__slot-image';stage.width=600;stage.height=600;
    stage.setAttribute('aria-label','Зображення '+(i+1));stage.setAttribute('role','img');stage.hidden=true;
    const slot={element,image:null,revision:0,pending:false,request:null};
    const label=createInput({label:'Підпис '+(i+1),value:DEFAULT_LABELS[i],onInput:render});
    const scale=createSlider({label:'Масштаб фото '+(i+1),min:50,max:200,value:100,formatValue:value=>value+'%',disabled:true,onInput:render});
    const field=createImageField({label:'Фото '+(i+1),maxBytes:MAX_FILE_BYTES,acceptedTypes:TYPES,
      description:'Файл зображення або URL · до 32 МБ',showPreview:false,onChange:value=>void accept(value)});
    const urlButton=createIconButton({label:'Завантажити з URL '+(i+1),icon:'download',variant:'mini',tooltip:true,onClick:()=>void loadUrl()});
    const url=createInput({label:'URL фото '+(i+1),type:'url',labelPresentation:'sr-only',errorPresentation:'sr-only',placeholder:'URL зображення',trailing:urlButton});
    const events=new AbortController();
    url.input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void loadUrl();}},{signal:events.signal});
    async function accept(value){
      slot.request?.abort();slot.request=null;
      const own=++slot.revision;slot.image=null;slot.pending=Boolean(value);
      scale.setDisabled(true);field.setError('');render();
      if(!value){scale.setValue(100);return;}
      try{
        const image=await decodeImage(value.url);
        if(disposed||own!==slot.revision)return;
        slot.image=image;scale.setDisabled(false);render();
      }catch(error){if(!disposed&&own===slot.revision){field.setError(error.message);notify(error.message,'error');}}
      finally{if(own===slot.revision)slot.pending=false;}
    }
    async function loadUrl(){
      if(disposed||slot.request||!url.getValue().trim())return;
      const request=new AbortController();slot.request=request;const own=++slot.revision;
      slot.pending=true;url.setError('');
      try{
        const file=await withButtonLoading(urlButton,()=>fetchImageFile(url.getValue().trim(),{signal:request.signal,maxBytes:MAX_FILE_BYTES}));
        if(disposed||own!==slot.revision)return;
        field.setValue(file);url.setValue('');await accept(field.getValue());
      }catch(error){if(!disposed&&own===slot.revision&&error.name!=='AbortError')url.setError('Не вдалося завантажити фото. Перевірте URL і CORS.');}
      finally{if(own===slot.revision){slot.request=null;slot.pending=false;}}
    }
    function renderPhoto(){
      stage.hidden=!slot.image;
      scale.element.hidden=!slot.image;
      if(!slot.image)return;
      const ctx=stage.getContext('2d');
      // Same aspect ratio, clipping and scaling as the exported photo area.
      stage.width=Math.round(1000/count);stage.height=450;
      const rect=fittedRect(slot.image.naturalWidth,slot.image.naturalHeight,0,0,stage.width,stage.height,scale.getValue()/100);
      ctx.fillStyle='white';ctx.fillRect(0,0,stage.width,stage.height);
      ctx.drawImage(slot.image,rect.x,rect.y,rect.width,rect.height);
    }
    element.append(stage,url.element,field.element,scale.element);
    Object.assign(slot,{label,scale,renderPhoto,clear(){slot.request?.abort();slot.request=null;slot.revision++;slot.pending=false;slot.image=null;field.setValue(null);url.setValue('');url.setError('');scale.setValue(100);scale.setDisabled(true);},
      destroy(){slot.request?.abort();slot.revision++;events.abort();[field,url,label,scale].forEach(item=>item.destroy());element.remove();}});
    return slot;
  }
  for(let i=0;i<3;i++){const slot=makeSlot(i);slots.push(slot);photos.append(slot.element);labels.append(slot.label.element);}
  photos.append(...arrows);syncSlots();render();
  async function save(){
    if(disposed||busy)return;
    if(slots.slice(0,count).some(slot=>slot.pending))return notify('Зачекайте завершення завантаження фото','warning');
    busy=true;
    try{
      if(document.fonts)await document.fonts.ready;
      if(disposed)return;
      drawComparison(canvas,model());
      const blob=await encodeImage(canvas,'image/jpeg',.95);
      if(disposed)return;
      downloadImage(blob,getComparisonFilename(title.getValue()));notify('Порівняння підготовлено до завантаження','success');
    }catch(error){notify(error.message,'error');}finally{busy=false;}
  }
  return {element:page.element,refresh:render,
    getAsideContext:()=>({title:'Порівняння',controls,links:[],fabAction:{icon:'download',label:'Згенерувати та завантажити',onActivate:()=>void save()}}),
    destroy(){disposed=true;slots.forEach(slot=>slot.destroy());[title,footer].forEach(item=>item.destroy());controls.remove();page.element.remove();}};
}
