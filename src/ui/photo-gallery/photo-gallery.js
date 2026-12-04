/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Додавання, порядок, головне фото, відміна видалення і відкладене збереження.
 * ║ ЗАЛЕЖНОСТІ: Input, IconButton, Icon, Badge, DataRow, PhotoCharm, DragReorder, Toast, модель галереї.
 * ║ ПУБЛІЧНИЙ API: createPhotoGallery(), createPhotoUpload().
 * ║ ПРИНЦИП: Кожен екземпляр володіє своїми файлами; upload — через адаптер викликача.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput, createInlineInput } from '../input/input.js';
import { createCheckbox } from '../checkbox/checkbox.js';
import { fetchImageFile } from '../../core/image-files.js';
import { createIconButton, withButtonLoading } from '../button/button.js';
import { createBadge } from '../badge/badge.js';
import { createIcon } from '../icon/icon.js';
import { createDataRow } from '../data-row/data-row.js';
import { createPhotoCharm } from '../photo-charm/photo-charm.js';
import { createEmptyState } from '../empty-state/empty-state.js';
import { createBodyTransition } from '../size-transition/body-transition.js';
import { mountDragReorder } from '../drag-reorder/drag-reorder.js';
import { showToast } from '../toast/toast.js';
import { MAX_PHOTOS, MAX_PHOTO_BYTES, parsePhotoUrls, photoFilename, validatePhotoFile, movePhoto } from './photo-gallery-model.js';

// One compact upload control; the owner supplies data storage and URL transport.
export function createPhotoUpload({zone,dropTarget=zone,maxPhotos=1,maxBytes=MAX_PHOTO_BYTES,
  referenceOnly=false,leading,isBusy=()=>false,onFiles,onUrl,onError,onReferenceFile=()=>{}}) {
  const controller=new AbortController(),{signal}=controller;
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.multiple = maxPhotos>1; fileInput.hidden = true;
  const hint = referenceOnly?'Додайте HTTPS URL справжнього фото':'Перетягніть або вставте фото · до '+maxPhotos+' · до '+Math.round(maxBytes/1024/1024*10)/10+' МБ кожне';
  const action = createIconButton({label:referenceOnly?'Додати URL фото':'Вибрати файли',icon:referenceOnly?'download':'folder-open',variant:'mini',tooltip:true,
    onClick:()=>{if (isBusy()) return; if (url.getValue().trim()) void onUrl(); else if(!referenceOnly)fileInput.click();}});
  action.dataset.pgUploadMode = referenceOnly?'url':'file';
  action.dataset.pgTooltip = referenceOnly?hint:'Вибрати файли · '+hint;
  const url = createInput({label:'URL зображення',type:'url',labelPresentation:'sr-only',
    placeholder:'URL зображення',description:hint,errorPresentation:'sr-only',
    leading,trailing:action,onInput:()=>{url.setError('');syncAction();}});
  const urlField = url.element.querySelector('.pg-field');
  if(!referenceOnly)urlField.dataset.pgDropzone = '';
  function syncAction() {
    if(referenceOnly){action.disabled=isBusy()||!url.getValue().trim();return;}
    const mode = url.getValue().trim() ? 'url' : 'file';
    if (action.dataset.pgUploadMode === mode) return;
    action.dataset.pgUploadMode = mode;
    const label = mode === 'url' ? 'Завантажити з URL' : 'Вибрати файли';
    action.setAttribute('aria-label',label);
    action.dataset.pgTooltip = mode === 'url' ? label : label+' · '+hint;
    action.dataset.pgIconMotion = '';
    action.replaceChildren(createIcon(mode === 'url' ? 'download' : 'folder-open'));
  }
  function setDragging(active) {
    zone.dataset.pgDragging = String(active);
    urlField.dataset.pgActive = String(active);
  }
  function urlError(text) { url.setError(text); onError(text); }
  zone.append(url.element);
  if(!referenceOnly)zone.append(fileInput);
  fileInput.addEventListener('change',()=>{onFiles(Array.from(fileInput.files||[]));fileInput.value='';},{signal});
  for(const type of ['dragenter','dragover'])dropTarget.addEventListener(type,event=>{
    if(referenceOnly||!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;
    event.preventDefault();setDragging(!isBusy());
    event.dataTransfer.dropEffect=isBusy()?'none':'copy';
  },{signal});
  dropTarget.addEventListener('dragleave',event=>{
    if (dropTarget.contains(event.relatedTarget)) return;
    const rect = dropTarget.getBoundingClientRect();
    if (!event.relatedTarget && event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom) return;
    setDragging(false);
  },{signal});
  document.addEventListener('dragend',()=>setDragging(false),{signal});
  document.addEventListener('drop',()=>setDragging(false),{signal});
  window.addEventListener('blur',()=>setDragging(false),{signal});
  dropTarget.addEventListener('drop',event=>{event.preventDefault();setDragging(false);if(referenceOnly)onReferenceFile();else onFiles(Array.from(event.dataTransfer?.files||[]));},{signal});
  dropTarget.addEventListener('paste',event=>{const files=Array.from(event.clipboardData?.files||[]);if(files.length){event.preventDefault();if(referenceOnly)onReferenceFile();else onFiles(files);}},{signal});
  url.input.addEventListener('keydown',event=>{if(event.key==='Enter'&&url.getValue().trim()){event.preventDefault();void onUrl();}},{signal});
  return Object.freeze({fileInput,url,action,syncAction,setDragging,urlError,
    destroy(){controller.abort();url.destroy();fileInput.remove();}});
}

export function createPhotoGallery({ label = 'Фото', value = [], baseName = 'photo',
  maxPhotos = MAX_PHOTOS, maxBytes = MAX_PHOTO_BYTES, onChange, uploadFile, fetchFile,
  notify = showToast, urlMode = 'file', emptyBackground = 'page', sectionHeading = false,
  selectable = false, onActiveChange, readOnly = false } = {}) {
  if(!['file','reference'].includes(urlMode))throw new TypeError('Invalid gallery URL mode');
  const referenceOnly=urlMode==='reference';
  if (!Number.isSafeInteger(maxPhotos) || maxPhotos < 1 || !Number.isFinite(maxBytes) || maxBytes <= 0) throw new RangeError('Invalid gallery limits');
  const controller = new AbortController(), { signal } = controller;
  let disposed = false, busy = false, sequence = 0, preview = null, previewUrl = null, empty = null, urlRequest = null;
  let entries = [], name = baseName, activeId = null;
  const selected = new Set();
  const activeEntry = () => entries.find(entry=>entry.id===activeId) ?? null;
  const selectAll = selectable ? createCheckbox({label:'Вибрати всі фото',showLabel:false,onChange:checked=>{
    selected.clear();if(checked)entries.forEach(entry=>selected.add(entry.id));updateLabels();
  }}) : null;
  if(selectAll){
    selectAll.element.dataset.pgTooltip='Вибрати всі фото';
    selectAll.element.setAttribute('data-pg-tooltip-always','');
  }
  const removed = new Map(), rows = new Map();
  const node = (tag, part, text) => {
    const el = document.createElement(tag);
    el.className = 'pg-photo-gallery' + (part ? '__' + part : '');
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const element = node('section', '');
  if(sectionHeading)element.dataset.pgSectionHeading='';
  const heading = node('div','heading');
  const title = node('h3','title',label), count = node('span','count');
  count.setAttribute('aria-live','polite');
  if(!sectionHeading)heading.append(title);
  heading.append(count);
  const layout = node('div','layout'), main = node('div','main'), side = node('div','side');
  const mainLabel = node('p','label',selectable?'Зображення':'Головне фото'), stage = node('div','stage');
  if(!sectionHeading)main.append(mainLabel);
  main.append(stage);
  const zone = node('div','dropzone');
  zone.setAttribute('role','group'); zone.setAttribute('aria-label','Додати фото');
  const upload=createPhotoUpload({zone,maxPhotos,maxBytes,referenceOnly,leading:selectAll?.element,
    isBusy:()=>busy||disposed||readOnly||entries.length>=maxPhotos,
    onFiles:addFiles,onUrl:addUrl,onError:text=>message(text,'error'),
    onReferenceFile:()=>message('Для цього запису потрібен HTTPS URL фото.','warning')});
  const {fileInput,url,action,syncAction,setDragging,urlError}=upload;
  const list = node('div','list'); list.classList.add('pg-scrollbar'); list.setAttribute('role','list'); list.setAttribute('aria-label','Порядок фото');
  side.append(zone,list); layout.append(main,side); element.append(heading,layout);
  const previewMotion=createBodyTransition({element});
  const listMotion=createBodyTransition({element});

  const saved = () => entries.filter(e => !e.file).map(e => e.url);
  const snapshot = () => entries.map(e => ({...e}));
  const publish = () => onChange?.(snapshot());
  const message = (text,type='info',options={}) => notify?.(text,{type,...options});
  const initial = raw => parsePhotoUrls(raw).filter(src => {
    try { const parsed=new URL(src,document.baseURI);return referenceOnly?parsed.protocol==='https:'&&!parsed.username&&!parsed.password:['http:','https:','blob:'].includes(parsed.protocol); } catch { return false; }
  }).slice(0,maxPhotos).map(url=>({id:++sequence,url,file:null,owned:false}));
  function release(entry) { if (entry.owned) URL.revokeObjectURL(entry.url); }
  function clearRemoved() {
    for (const record of removed.values()) { clearTimeout(record.timer); record.toast?.dismiss(); release(record.entry); }
    removed.clear();
  }
  function showEmpty(message){
    if(!empty){empty=createEmptyState({message,background:emptyBackground});stage.append(empty.element);empty.mount();}
    else empty.setContent({message});
  }
  function clearEmpty(){empty?.destroy();empty=null;}
  function changePreview(makeNext){
    const outgoing=preview??empty;
    let exit=null;
    if(outgoing&&previewMotion.canAnimate()){
      // Move the actual cloud/photo, not a clone of its WebGL canvas.
      const wrapper=document.createElement('div');
      const bounds=stage.getBoundingClientRect();
      Object.assign(wrapper.style,{display:'grid',placeItems:'center',gridTemplateRows:'minmax(0,1fr)',width:bounds.width+'px',height:bounds.height+'px'});
      exit=previewMotion.capture(outgoing.element,{content:wrapper,viewport:stage,cleanup:()=>outgoing.destroy()});
      if(exit)wrapper.append(outgoing.element);
    }
    previewMotion.cancel();
    if(outgoing&&!exit)outgoing.destroy();
    preview=null;empty=null;
    makeNext();
    previewMotion.play(exit,(preview??empty)?.element);
  }
  function updatePreview() {
    const first=selectable?activeEntry():entries[0];
    if(!first){
      if(previewUrl===null&&empty){showEmpty('Немає фото');return;}
      previewUrl=null;changePreview(()=>showEmpty('Немає фото'));return;
    }
    if(first.url===previewUrl)return;
    previewUrl=first.url;
    changePreview(()=>{
      const next=createPhotoCharm({src:first.url,alt:selectable?'Активне фото':'Головне фото',fit:'contain'});
      preview=next;stage.append(next.element);
      next.image.addEventListener('error',()=>{
        if(preview!==next||disposed)return;
        changePreview(()=>showEmpty('Фото недоступне'));
      },{once:true,signal});
    });
  }
  function setActive(id){
    if(!selectable||!entries.some(entry=>entry.id===id)||id===activeId)return;
    activeId=id;updateLabels();onActiveChange?.({...activeEntry()});
  }
  function clearSelection(){selected.clear();updateLabels();}
  function updateLabels() {
    if(selectable){
      if(!activeEntry())activeId=entries[0]?.id??null;
      for(const id of selected)if(!entries.some(entry=>entry.id===id))selected.delete(id);
      url.leadingSlot.hidden=!entries.length;
      selectAll.setDisabled(busy||!entries.length);
      selectAll.setChecked(entries.length>0&&selected.size===entries.length);
      selectAll.setIndeterminate(selected.size>0&&selected.size<entries.length);
    }
    count.textContent = entries.length+' / '+maxPhotos;
    const uploadUnavailable = busy || readOnly || entries.length >= maxPhotos;
    // At capacity the shared field must remain available for batch selection.
    zone.hidden = (readOnly || entries.length >= maxPhotos) && !(selectable && entries.length);
    action.disabled = uploadUnavailable; url.input.disabled = uploadUnavailable; fileInput.disabled = uploadUnavailable;
    if (uploadUnavailable || zone.hidden) setDragging(false);
    syncAction();
    entries.forEach((entry,index)=>{
      const r = rows.get(entry.id); if (!r) return;
      const filename = selectable ? (entry.sourceName || entry.file?.name || 'image') : photoFilename(name,index,entry);
      if(!selectable){r.title.textContent = filename; r.title.title = filename;}
      r.ext.setValue(filename.includes('.')?filename.split('.').pop().toUpperCase():'');
      const isActive=selectable?entry.id===activeId:index===0;
      r.main?.setValue(isActive?'Головне':'');
      r.row.dataset.pgMain = String(isActive);
      r.row.setAttribute('aria-current',String(isActive));
      if(r.checkbox){
        const checked=selected.has(entry.id);
        r.row.dataset.pgSelected=String(checked);
        r.checkbox.setChecked(checked);r.checkbox.setDisabled(busy);r.row.tabIndex=busy?-1:0;r.nameField.input.disabled=busy;
      }
      r.row.setAttribute('aria-label','Фото '+(index+1));
      r.handle.setAttribute('aria-label','Змінити порядок фото '+(index+1));
      r.handle.disabled = busy || entries.length < 2;
      r.remove.disabled = busy;
      r.remove.setAttribute('aria-label','Видалити фото '+(index+1));
      r.image.alt = 'Фото '+(index+1);
    });
    updatePreview();
  }
  function makeRow(entry) {
    const row = createDataRow({icon:'file-text',title:'',description:'',trailing:'',separator:false});
    row.classList.add('pg-photo-gallery__row'); row.setAttribute('role','listitem');
    const image = node('img','thumb'); image.decoding = 'async'; image.dataset.pgImageShow = '';
    const title = row.querySelector('.pg-data-row__title');
    const detail = row.querySelector('.pg-data-row__description');
    const dimensions = node('span','dimensions','…');
    const main = selectable ? null : createBadge({variant:'text',value:'',tone:'main'});
    detail.append(dimensions);
    if(main)detail.append(main.element);
    image.addEventListener('load',()=>{dimensions.textContent=image.naturalWidth+'×'+image.naturalHeight;},{signal});
    image.addEventListener('error',()=>{dimensions.textContent='Фото недоступне';},{signal});
    image.src = entry.url;
    row.querySelector('.pg-data-row__symbol').replaceWith(image);
    row.querySelector('.pg-data-row__trailing').remove();
    const handle = createIconButton({label:'Змінити порядок фото',icon:'swap-vert',variant:'mini'});
    handle.dataset.pgDragHandle = '';
    const ext = createBadge({variant:'text',value:'',tone:'tertiary'});
    const remove = createIconButton({label:'Видалити фото',icon:'x',variant:'mini',onClick:()=>removePhoto(entry.id)});
    let checkbox=null,nameField=null;
    if(selectable){
      checkbox=createCheckbox({label:'Вибрати фото '+entry.id,showLabel:false,onChange:checked=>{
        if(checked)selected.add(entry.id);else selected.delete(entry.id);updateLabels();
      }});
      if(entry.name===undefined)entry.name=(entry.file?.name||'image').replace(/\.[^.]+$/,'');
      nameField=createInlineInput({label:'Назва файла '+entry.id,value:entry.name,readOnly,onInput:value=>{entry.name=value;}});
      nameField.element.classList.add(...title.classList);
      title.replaceWith(nameField.element);
      row.prepend(checkbox.element);
      row.addEventListener('click',event=>{if(!event.target.closest('button,input,label,textarea,a'))setActive(entry.id);},{signal});
      row.addEventListener('keydown',event=>{if(event.target===row&&['Enter',' '].includes(event.key)){event.preventDefault();setActive(entry.id);}},{signal});
    }else if(!readOnly)row.prepend(handle);
    row.append(ext.element);
    if(!readOnly)row.append(remove);
    return {row,title,image,handle,remove,main,ext,checkbox,nameField};
  }
  function disposeRow(r){r.checkbox?.destroy();r.nameField?.destroy();r.row.remove();}
  function render() {
    const changed=rows.size!==entries.length||entries.some(entry=>!rows.has(entry.id));
    let exit=null;
    if(changed&&rows.size&&listMotion.canAnimate()){
      const copy=list.cloneNode(true);
      copy.classList.remove('pg-photo-gallery__list','pg-scrollbar');copy.removeAttribute('role');copy.removeAttribute('aria-label');
      Object.assign(copy.style,{display:'grid',gap:getComputedStyle(list).gap,alignContent:'start',width:list.clientWidth+'px',transform:'translateY('+(-list.scrollTop)+'px)'});
      copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
      copy.querySelectorAll('.pg-photo-gallery__row').forEach(node=>node.classList.remove('pg-photo-gallery__row'));
      copy.querySelectorAll('[data-pg-image-show]').forEach(node=>node.removeAttribute('data-pg-image-show'));
      exit=listMotion.capture(list,{content:copy});
    }
    if(changed)listMotion.cancel();
    for (const [id,r] of rows) if (!entries.some(e=>e.id===id)) {disposeRow(r); rows.delete(id);}
    for (const entry of entries) {
      if (!rows.has(entry.id)) rows.set(entry.id,makeRow(entry));
      list.append(rows.get(entry.id).row);
    }
    updateLabels();
    if(exit)listMotion.play(exit,entries.length?list:null);
    else if(changed&&entries.length)listMotion.appear(list);
  }
  const reorder = mountDragReorder({container:list,itemSelector:'.pg-photo-gallery__row',
    onMove({from,to}) {
      if (readOnly || busy || disposed) return false;
      entries = movePhoto(entries,from,to); updateLabels(); publish();
      return true; // DragReorder alone moves the existing DOM node.
    }
  });
  function addFiles(files) {
    if (readOnly || disposed || busy || referenceOnly) return 0;
    let added = 0;
    for (const file of files) {
      if (entries.length >= maxPhotos) {message('Максимум '+maxPhotos+' фото','warning'); break;}
      const issue = validatePhotoFile(file,maxBytes);
      if (issue) {message(issue,'error'); continue;}
      entries.push({id:++sequence,url:URL.createObjectURL(file),file,owned:true, ...(selectable?{sourceName:file.name}:{})}); added++;
    }
    if (added) {render();publish();message('Фото додано: '+added,'success');}
    return added;
  }
  async function addUrl() {
    if (readOnly || busy || disposed || entries.length >= maxPhotos) return false;
    let address;
    try { address = new URL(url.getValue().trim()); if (!(referenceOnly?address.protocol==='https:'&&!address.username&&!address.password:['http:','https:'].includes(address.protocol))) throw Error(); }
    catch {urlError(referenceOnly?'Введіть дійсний HTTPS URL.':'Введіть дійсний HTTP(S) URL.');return false;}
    if(referenceOnly){
      entries.push({id:++sequence,url:address.href,file:null,owned:false});
      url.setValue('');url.setError('');render();publish();return true;
    }
    const request=new AbortController();urlRequest=request;
    busy = true; reorder.cancel(); updateLabels(); url.setError('');
    try {
      const file = await withButtonLoading(action, async()=>{
        if (fetchFile) return fetchFile(address.href,{signal:request.signal,maxBytes});
        return fetchImageFile(address.href,{signal:request.signal,maxBytes});
      });
      if (disposed||request.signal.aborted) return;
      busy = false;
      if (addFiles([file])) url.setValue('');
    } catch {if (!disposed&&!request.signal.aborted) urlError('Не вдалося завантажити фото з URL.');}
    finally {urlRequest=null;busy=false;if (!disposed) updateLabels();}
  }
  function removePhoto(id) {
    if (readOnly || disposed || busy) return false;
    const index=entries.findIndex(e=>e.id===id); if(index<0)return false;
    reorder.cancel();
    const entry=entries[index], before=entries[index-1]?.id, after=entries[index+1]?.id;
    entries.splice(index,1); render(); publish();
    const record={entry,timer:null,toast:null};
    removed.set(id,record);
    function expire(){if(removed.delete(id)){release(entry);record.toast?.dismiss();}}
    record.timer=setTimeout(expire,5000);
    record.toast=message('Фото видалено','info',{duration:5000,action:{label:'Відмінити',onClick:()=>{
      if (disposed || !removed.has(id)) return;
      if (busy || entries.length >= maxPhotos) {message('Неможливо відновити фото: галерея зайнята або заповнена.','warning');return false;}
      clearTimeout(record.timer);removed.delete(id);
      let at=entries.findIndex(e=>e.id===after);
      if(at<0){const previous=entries.findIndex(e=>e.id===before);at=previous>=0?previous+1:Math.min(index,entries.length);}
      entries.splice(at,0,entry);render();publish();
    }}});
    return true;
  }
  function replaceFile(id,file,expectedUrl){
    if(readOnly||!selectable||disposed||busy||!file?.size||!file.type.startsWith('image/'))return false;
    const index=entries.findIndex(entry=>entry.id===id && (expectedUrl===undefined||entry.url===expectedUrl));
    if(index<0)return false;
    const previous=entries[index];
    entries[index]={...previous,file,url:URL.createObjectURL(file),owned:true};
    const oldRow=rows.get(id);if(oldRow)disposeRow(oldRow);rows.delete(id);
    render();release(previous);publish();
    return true;
  }
  async function commitPending() {
    if (readOnly || disposed || busy) throw Error('Gallery unavailable');
    if (typeof uploadFile !== 'function') throw Error('Gallery upload adapter is not configured');
    busy=true;reorder.cancel();updateLabels();
    const failed=[];
    try {
      for (let index=0; index<entries.length;index++) {
        const entry=entries[index];if(!entry.file)continue;
        try {
          const result=await uploadFile(entry.file,{index:index+1,name:photoFilename(name,index,entry),signal});
          if(disposed)break;
          const src=typeof result==='string'?result:result?.thumbnailUrl;
          if (!src || !['http:','https:'].includes(new URL(src,document.baseURI).protocol)) throw Error('Invalid stored URL');
          release(entry); entries[index]={...entry,url:src,file:null,owned:false};
          const oldRow=rows.get(entry.id);if(oldRow)disposeRow(oldRow);rows.delete(entry.id);render();publish();
        } catch(error) {if(!disposed)failed.push({id:entry.id,error});}
      }
      return {urls:saved(),failed};
    } finally {busy=false;if(!disposed)updateLabels();}
  }
  entries=initial(value);render();
  return Object.freeze({element,fileInput,getValue:snapshot,getSavedUrls:saved,
    addFiles,removePhoto,commitPending,replaceFile,
    getActive:()=>{const entry=selectable?activeEntry():entries[0];return entry?{...entry}:null;},
    getSelectedIds:()=>[...selected],clearSelection,getDraftUrl:()=>url.getValue().trim(),commitUrl:addUrl,
    reset(){if(disposed||readOnly||(busy&&!urlRequest))return false;urlRequest?.abort();reorder.cancel();clearRemoved();entries.forEach(release);entries=[];selected.clear();activeId=null;url.setValue('');url.setError('');fileInput.value='';setDragging(false);render();publish();return true;},
    setBaseName(next){name=next;updateLabels();},
    setValue(next){if(disposed||busy)return false;reorder.cancel();clearRemoved();entries.forEach(release);selected.clear();activeId=null;entries=initial(next);render();return true;},
    move(from,to){if(readOnly)return false;const entry=entries[from];return entry?reorder.move(rows.get(entry.id).row,to):false;},
    destroy(){if(disposed)return;disposed=true;urlRequest?.abort();controller.abort();reorder.destroy();previewMotion.destroy();listMotion.destroy();clearRemoved();preview?.destroy();clearEmpty();entries.forEach(release);entries=[];rows.forEach(disposeRow);rows.clear();selected.clear();selectAll?.destroy();upload.destroy();element.remove();}
  });
}
