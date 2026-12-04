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
import { createCheckbox } from '../../ui/checkbox/checkbox.js';
import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { createIconButton, withButtonLoading } from '../../ui/button/button.js';
import { fetchImageFile } from '../../core/image-files.js';
import { showToast } from '../../ui/toast/toast.js';
import { decodeImage, drawComparison, encodeImage, MAX_FILE_BYTES } from './image-rendering.js';
import { downloadImage } from './image-export.js';
import { normalizeEditableFileBaseName } from './image-filenames.js';

const DEFAULT_LABELS=['Старий дизайн','Новий дизайн','Новий дизайн 2'];
const TYPES=['image/png','image/jpeg','image/webp','image/avif','image/gif','image/bmp','image/tiff','image/svg+xml'];
export function createImageComparison() {
  const page=createPageView({title:'Порівняння дизайну',showTitle:false});
  const layout=document.createElement('div');layout.className='pg-images__comparison';
  const canvas=document.createElement('canvas');canvas.className='pg-images__canvas';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Попередній перегляд порівняння дизайну');
  const gallery=document.createElement('div');gallery.className='pg-images__controls';
  const controls=document.createElement('div');controls.className='pg-images__controls';
  layout.append(canvas,gallery);page.body.append(layout);
  let disposed=false,busy=false,count=2;
  const slots=[];
  const notify=(text,type='info')=>{if(!disposed)showToast(text,{type});};
  const title=createInput({label:'Заголовок',value:'НОВИЙ ДИЗАЙН ТОВАРУ',onInput:render});
  const footer=createTextarea({label:'Текст знизу',value:'Бренд в процесі зміни етикетки продукту. Упаковка може відрізнятися',onInput:render});
  const arrows=createCheckbox({label:'Показувати стрілки',checked:true,onChange:render});
  const slotCount=createSegmentSwitch({label:'Кількість зображень',options:[{value:'2',label:'2 фото'},{value:'3',label:'3 фото'}],onChange(value){
    count=Number(value);if(count===2)slots[2].clear();slots[2].element.hidden=count===2;render();
  }});
  controls.append(slotCount.element,title.element,footer.element,arrows.element);
  function model(){return{title:title.getValue(),footer:footer.getValue(),showArrow:arrows.getState().checked,
    slots:slots.slice(0,count).map(slot=>({image:slot.image,label:slot.label.getValue(),scale:slot.scale.getValue()}))};}
  function render(){if(!disposed&&slots.length===3)drawComparison(canvas,model());}
  function makeSlot(i){
    const element=document.createElement('section');element.className='pg-images__controls';
    const slot={element,image:null,revision:0,pending:false,request:null};
    const label=createInput({label:'Підпис '+(i+1),value:DEFAULT_LABELS[i],onInput:render});
    const scale=createSlider({label:'Масштаб фото '+(i+1),min:50,max:200,value:100,formatValue:value=>value+'%',disabled:true,onInput:render});
    const field=createImageField({label:'Фото '+(i+1),maxBytes:MAX_FILE_BYTES,acceptedTypes:TYPES,
      description:'Файл зображення або URL · до 32 МБ',onChange:value=>void accept(value)});
    const urlButton=createIconButton({label:'Завантажити з URL '+(i+1),icon:'download',variant:'mini',tooltip:true,onClick:()=>void loadUrl()});
    const url=createInput({label:'URL фото '+(i+1),type:'url',placeholder:'URL зображення',trailing:urlButton});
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
    element.append(url.element,field.element,scale.element,label.element);
    Object.assign(slot,{label,scale,clear(){slot.request?.abort();slot.request=null;slot.revision++;slot.pending=false;slot.image=null;field.setValue(null);url.setValue('');url.setError('');scale.setValue(100);scale.setDisabled(true);},
      destroy(){slot.request?.abort();slot.revision++;events.abort();[field,url,label,scale].forEach(item=>item.destroy());element.remove();}});
    return slot;
  }
  for(let i=0;i<3;i++){const slot=makeSlot(i);slots.push(slot);gallery.append(slot.element);}
  slots[2].element.hidden=true;render();
  document.fonts?.ready.then(render);
  async function save(){
    if(disposed||busy)return;
    if(slots.slice(0,count).some(slot=>slot.pending))return notify('Зачекайте завершення завантаження фото','warning');
    busy=true;
    try{
      if(document.fonts)await document.fonts.ready;
      if(disposed)return;
      render();
      const blob=await encodeImage(canvas,'image/jpeg',.95);
      if(disposed)return;
      const name=normalizeEditableFileBaseName(title.getValue(),'compare').replace(/\s+/g,'-').toLowerCase();
      downloadImage(blob,name+'.jpg');notify('Порівняння підготовлено до завантаження','success');
    }catch(error){notify(error.message,'error');}finally{busy=false;}
  }
  return {element:page.element,refresh:render,
    getAsideContext:()=>({title:'Порівняння',controls,links:[],fabAction:{icon:'download',label:'Згенерувати та завантажити',onActivate:()=>void save()}}),
    destroy(){disposed=true;slots.forEach(slot=>slot.destroy());[title,footer,arrows,slotCount].forEach(item=>item.destroy());controls.remove();page.element.remove();}};
}
