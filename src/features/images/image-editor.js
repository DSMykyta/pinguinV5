/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE EDITOR
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Пакетна обробка зображень за сценарієм legacy.
 * ║ ЗАЛЕЖНОСТІ: PhotoGallery, NumberField, Input, Select, SegmentSwitch, Shell FAB, Canvas.
 * ║ ПУБЛІЧНИЙ API: createImageEditor().
 * ║ ПРИНЦИП: Окремий екземпляр та lifecycle, спільний UI.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPageView } from '../../ui/page/page.js';
import { createPhotoGallery } from '../../ui/photo-gallery/photo-gallery.js';
import { createNumberField } from '../../ui/number-field/number-field.js';
import { createSelect } from '../../ui/select/select.js';
import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { createIconButton, withButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showToast } from '../../ui/toast/toast.js';
import { MAX_SIDE, MAX_FILE_BYTES, IMAGE_FORMATS, decodeImage, transformImage, exportCanvas, encodeImage } from './image-rendering.js';
import { buildDownloadFileName, createDownloadNameRegistry, getOutputExtension } from './image-filenames.js';
import { downloadImage, writeImage, pickImageDirectory } from './image-export.js';

export function createImageEditor() {
  const page=createPageView({title:'Обробка зображень',showTitle:false,contained:true});
  const controls=document.createElement('div');controls.className='pg-images__controls';
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  let disposed=false,busy=false,revision=0,currentSize=null,currentUrl=null;
  const notify=(message,type='info')=>{if(!disposed)showToast(message,{type});};
  const mode=createSegmentSwitch({label:'Режим обробки',options:[
    {value:'resize',label:'Зображення'},{value:'canvas',label:'Полотно'}],variant:'outline',onChange:syncMode});
  const format=createSelect({label:'Вихідний формат',options:IMAGE_FORMATS,value:'image/jpeg',placeholder:null,compact:true});
  function linkDimensions(value,axis){
    if(mode.getValue()!=='resize'||!currentSize||!value||!Number.isInteger(value)||value<1)return;
    const ratio=currentSize.width/currentSize.height;
    (axis==='width'?height:width).setValue(Math.max(1,Math.round(axis==='width'?value/ratio:value*ratio)));
  }
  const width=createNumberField({label:'Ширина',min:1,max:MAX_SIDE,unit:'px',showSteppers:false,compact:true,onInput:value=>linkDimensions(value,'width')});
  const height=createNumberField({label:'Висота',min:1,max:MAX_SIDE,unit:'px',showSteppers:false,compact:true,onInput:value=>linkDimensions(value,'height')});
  const row=document.createElement('div');row.className='pg-images__dimensions';row.append(width.element,height.element);
  const apply=document.createElement('button');apply.type='button';apply.className='pg-button pg-button--outline';
  const square=document.createElement('button');square.type='button';square.className='pg-button pg-button--outline';square.textContent='Квадратизувати';
  const folder=createIconButton({label:'Зберегти в обрану папку',icon:'folder-open',variant:'corner',tooltip:true,onClick:()=>void save(true)});
  const reset=createIconButton({label:'Оновити — очистити все',icon:'refresh',variant:'mini',tooltip:true,onClick:resetEditor});
  headerActions.append(reset);
  const gallery=createPhotoGallery({
    label:'Галерея',sectionHeading:true,selectable:true,maxPhotos:50,maxBytes:MAX_FILE_BYTES,
    onChange:()=>void syncActive(),onActiveChange:()=>void syncActive(),
  });
  page.body.append(gallery.element);
  controls.append(format.element,square,mode.element,row,apply);
  function resetEditor(){
    if(busy||disposed)return;
    if(!gallery.reset())return notify('Галерея зайнята','warning');
    revision++;currentUrl=null;currentSize=null;
    format.setValue('image/jpeg');mode.setDisabled(false);mode.setValue('resize');syncMode();syncButtons();
  }
  function syncMode(){
    apply.textContent=mode.getValue()==='resize'?'Застосувати розмір':'Застосувати полотно';
    width.setValue(currentSize?.width??null);height.setValue(currentSize?.height??null);
  }
  function syncButtons(){
    const empty=!gallery.getValue().length;
    for(const button of [apply,square,folder])button.disabled=busy||empty;
    mode.setDisabled(busy||empty);width.input.disabled=height.input.disabled=busy||empty;
    gallery.element.inert=busy;reset.disabled=busy;
  }
  async function syncActive(){
    if(disposed)return;
    syncButtons();
    const entry=gallery.getActive();
    if((entry?.url??null)===currentUrl)return;
    currentUrl=entry?.url??null;
    const own=++revision;currentSize=null;syncMode();
    if(!entry)return;
    try{
      const image=await decodeImage(entry.url);
      if(disposed||own!==revision)return;
      currentSize={width:image.naturalWidth,height:image.naturalHeight};syncMode();
    }catch(error){if(own===revision)notify(error.message,'error');}
  }
  function targetItems(){
    const selection=new Set(gallery.getSelectedIds());
    return selection.size?gallery.getValue().filter(entry=>selection.has(entry.id)):[gallery.getActive()].filter(Boolean);
  }
  async function transform(kind,button){
    if(busy||disposed)return;
    const items=targetItems();if(!items.length)return notify('Спочатку виберіть зображення','warning');
    const w=width.getValue(),h=height.getValue();
    if(kind!=='square'&&(!width.input.validity.valid||!height.input.validity.valid))return notify('Перевірте розміри зображення','warning');
    busy=true;syncButtons();let count=0;
    try{
      await withButtonLoading(button,async()=>{
        for(const entry of items){
          if(disposed)break;
          const image=await decodeImage(entry.url);
          const canvas=transformImage(image,kind,w,h);
          const blob=await encodeImage(canvas,'image/png');
          const file=new File([blob],entry.file?.name||'image.png',{type:blob.type});
          if(disposed)break;
          if(!gallery.replaceFile(entry.id,file,entry.url))throw Error('Список фото змінився.');
          count++;
        }
      });
      notify('Оброблено зображень: '+count,'success');
    }catch(error){notify('Оброблено: '+count+'. '+error.message,'error');}
    finally{busy=false;if(!disposed){syncButtons();void syncActive();}}
  }
  async function save(toFolder=false){
    if(busy||disposed)return;
    const items=targetItems();if(!items.length)return notify('Немає зображень для збереження','warning');
    const mime=format.getValue(),names=createDownloadNameRegistry();let count=0;
    busy=true;syncButtons();
    try{
      const directory=toFolder?await pickImageDirectory():null;
      if(disposed)return;
      for(const entry of items){
        if(disposed)break;
        const image=await decodeImage(entry.url);
        const canvas=exportCanvas(image,mime);
        const blob=await encodeImage(canvas,mime);
        const name=buildDownloadFileName({baseName:entry.name,file:entry.file},getOutputExtension(mime),names,canvas.width,canvas.height);
        if(disposed)break;
        if(directory)await writeImage(directory,blob,name);else downloadImage(blob,name);
        count++;
      }
      if(!disposed){gallery.clearSelection();notify((directory?'Збережено: ':'Підготовлено до завантаження: ')+count,'success');}
    }catch(error){if(error?.name!=='AbortError')notify('Експортовано: '+count+'. '+error.message,'error');}
    finally{busy=false;if(!disposed)syncButtons();}
  }
  apply.addEventListener('click',()=>void transform(mode.getValue(),apply));
  square.addEventListener('click',()=>void transform('square',square));
  syncMode();syncButtons();
  return {
    element:page.element,headerActions,
    getAsideContext:()=>({title:'Обробка',controls,links:[],fabAccessory:folder,fabAction:{icon:'save',label:'Зберегти результат',onActivate:()=>void save()}}),
    refresh:()=>void syncActive(),
    destroy(){disposed=true;revision++;gallery.destroy();[mode,format,width,height].forEach(item=>item.destroy());controls.remove();folder.remove();headerActions.remove();page.element.remove();},
  };
}
