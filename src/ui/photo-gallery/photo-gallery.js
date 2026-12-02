/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Додавання, порядок, головне фото, відміна видалення і відкладене збереження.
 * ║ ЗАЛЕЖНОСТІ: Input, IconButton, Icon, Badge, DataRow, PhotoCharm, DragReorder, Toast, модель галереї.
 * ║ ПУБЛІЧНИЙ API: createPhotoGallery().
 * ║ ПРИНЦИП: Кожен екземпляр володіє своїми файлами; upload — через адаптер викликача.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput } from '../input/input.js';
import { createIconButton, withButtonLoading } from '../button/button.js';
import { createBadge } from '../badge/badge.js';
import { createIcon } from '../icon/icon.js';
import { createDataRow } from '../data-row/data-row.js';
import { createPhotoCharm } from '../photo-charm/photo-charm.js';
import { createEmptyState } from '../empty-state/empty-state.js';
import { mountDragReorder } from '../drag-reorder/drag-reorder.js';
import { showToast } from '../toast/toast.js';
import { MAX_PHOTOS, MAX_PHOTO_BYTES, parsePhotoUrls, photoFilename, validatePhotoFile, movePhoto } from './photo-gallery-model.js';

export function createPhotoGallery({ label = 'Фото', value = [], baseName = 'photo',
  maxPhotos = MAX_PHOTOS, maxBytes = MAX_PHOTO_BYTES, onChange, uploadFile, fetchFile,
  notify = showToast, urlMode = 'file', emptyBackground = 'page', sectionHeading = false } = {}) {
  if(!['file','reference'].includes(urlMode))throw new TypeError('Invalid gallery URL mode');
  const referenceOnly=urlMode==='reference';
  if (!Number.isSafeInteger(maxPhotos) || maxPhotos < 1 || !Number.isFinite(maxBytes) || maxBytes <= 0) throw new RangeError('Invalid gallery limits');
  const controller = new AbortController(), { signal } = controller;
  let disposed = false, busy = false, sequence = 0, preview = null, previewUrl = null, empty = null;
  let entries = [], name = baseName;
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
  const mainLabel = node('p','label','Головне фото'), stage = node('div','stage');
  if(!sectionHeading)main.append(mainLabel);
  main.append(stage);
  const zone = node('div','dropzone');
  zone.setAttribute('role','group'); zone.setAttribute('aria-label','Додати фото');
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.multiple = maxPhotos>1; fileInput.hidden = true;
  const hint = referenceOnly?'Додайте HTTPS URL справжнього фото':'Перетягніть або вставте фото · до '+maxPhotos+' · до '+Math.round(maxBytes/1024/1024*10)/10+' МБ кожне';
  const action = createIconButton({label:referenceOnly?'Додати URL фото':'Вибрати файли',icon:referenceOnly?'download':'folder-open',variant:'mini',tooltip:true,
    onClick:()=>{if (busy || disposed) return; if (url.getValue().trim()) void addUrl(); else if(!referenceOnly)fileInput.click();}});
  action.dataset.pgUploadMode = referenceOnly?'url':'file';
  action.dataset.pgTooltip = referenceOnly?hint:'Вибрати файли · '+hint;
  const url = createInput({label:'URL зображення',type:'url',labelPresentation:'sr-only',
    placeholder:'URL зображення',description:hint,errorPresentation:'sr-only',
    trailing:action,onInput:()=>{url.setError('');syncAction();}});
  const urlField = url.element.querySelector('.pg-field');
  if(!referenceOnly)urlField.dataset.pgDropzone = '';
  function syncAction() {
    if(referenceOnly){action.disabled=busy||!url.getValue().trim();return;}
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
  function urlError(text) { url.setError(text); message(text,'error'); }
  zone.append(url.element);
  if(!referenceOnly)zone.append(fileInput);
  const list = node('div','list'); list.setAttribute('role','list'); list.setAttribute('aria-label','Порядок фото');
  side.append(zone,list); layout.append(main,side); element.append(heading,layout);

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
  function updatePreview() {
    const first = entries[0];
    if(!first){preview?.destroy();preview=null;previewUrl=null;showEmpty('Немає фото');return;}
    if (first.url === previewUrl) return;
    preview?.destroy(); preview = null; previewUrl = first.url;clearEmpty();
    const next=createPhotoCharm({src:first.url,alt:'Головне фото',fit:'contain'});
    preview=next;
    next.image.addEventListener('error',()=>{
      if(preview!==next||disposed)return;
      next.destroy();preview=null;showEmpty('Фото недоступне');
    },{once:true,signal});
    stage.append(next.element);
  }
  function updateLabels() {
    count.textContent = entries.length+' / '+maxPhotos;
    zone.hidden = entries.length >= maxPhotos;
    action.disabled = busy; url.input.disabled = busy; fileInput.disabled = busy;
    if (busy || zone.hidden) setDragging(false);
    syncAction();
    entries.forEach((entry,index)=>{
      const r = rows.get(entry.id); if (!r) return;
      const filename = photoFilename(name,index,entry);
      r.title.textContent = filename; r.title.title = filename;
      r.ext.setValue(filename.split('.').pop().toUpperCase());
      r.main.setValue(index===0?'Головне':'');
      r.row.dataset.pgMain = String(index===0);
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
    const main = createBadge({variant:'text',value:'',tone:'main'});
    detail.append(dimensions,main.element);
    image.addEventListener('load',()=>{dimensions.textContent=image.naturalWidth+'×'+image.naturalHeight;},{signal});
    image.addEventListener('error',()=>{dimensions.textContent='Фото недоступне';},{signal});
    image.src = entry.url;
    row.querySelector('.pg-data-row__symbol').replaceWith(image);
    row.querySelector('.pg-data-row__trailing').remove();
    const handle = createIconButton({label:'Змінити порядок фото',icon:'swap-vert',variant:'mini'});
    handle.dataset.pgDragHandle = '';
    const ext = createBadge({variant:'text',value:'',tone:'tertiary'});
    const remove = createIconButton({label:'Видалити фото',icon:'x',variant:'mini',onClick:()=>removePhoto(entry.id)});
    row.prepend(handle); row.append(ext.element,remove);
    return {row,title,image,handle,remove,main,ext};
  }
  function render() {
    for (const [id,r] of rows) if (!entries.some(e=>e.id===id)) {r.row.remove(); rows.delete(id);}
    for (const entry of entries) {
      if (!rows.has(entry.id)) rows.set(entry.id,makeRow(entry));
      list.append(rows.get(entry.id).row);
    }
    updateLabels();
  }
  const reorder = mountDragReorder({container:list,itemSelector:'.pg-photo-gallery__row',
    onMove({from,to}) {
      if (busy || disposed) return false;
      entries = movePhoto(entries,from,to); updateLabels(); publish();
      return true; // DragReorder alone moves the existing DOM node.
    }
  });
  function addFiles(files) {
    if (disposed || busy || referenceOnly) return 0;
    let added = 0;
    for (const file of files) {
      if (entries.length >= maxPhotos) {message('Максимум '+maxPhotos+' фото','warning'); break;}
      const issue = validatePhotoFile(file,maxBytes);
      if (issue) {message(issue,'error'); continue;}
      entries.push({id:++sequence,url:URL.createObjectURL(file),file,owned:true}); added++;
    }
    if (added) {render();publish();message('Фото додано: '+added,'success');}
    return added;
  }
  async function addUrl() {
    if (busy || disposed || entries.length >= maxPhotos) return false;
    let address;
    try { address = new URL(url.getValue().trim()); if (!(referenceOnly?address.protocol==='https:'&&!address.username&&!address.password:['http:','https:'].includes(address.protocol))) throw Error(); }
    catch {urlError(referenceOnly?'Введіть дійсний HTTPS URL.':'Введіть дійсний HTTP(S) URL.');return false;}
    if(referenceOnly){
      entries.push({id:++sequence,url:address.href,file:null,owned:false});
      url.setValue('');url.setError('');render();publish();return true;
    }
    busy = true; reorder.cancel(); updateLabels(); url.setError('');
    try {
      const file = await withButtonLoading(action, async()=>{
        if (fetchFile) return fetchFile(address.href,{signal,maxBytes});
        const response = await fetch(address.href,{signal,credentials:'omit'});
        if (!response.ok) throw Error('HTTP '+response.status);
        if (Number(response.headers.get('content-length')) > maxBytes) throw Error('File too large');
        const blob = await response.blob();
        return new File([blob],address.pathname.split('/').pop()||'photo',{type:blob.type});
      });
      if (disposed) return;
      busy = false;
      if (addFiles([file])) url.setValue('');
    } catch {if (!disposed) urlError('Не вдалося завантажити фото з URL.');}
    finally {busy=false;if (!disposed) updateLabels();}
  }
  function removePhoto(id) {
    if (disposed || busy) return false;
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
  async function commitPending() {
    if (disposed || busy) throw Error('Gallery unavailable');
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
          rows.get(entry.id)?.row.remove();rows.delete(entry.id);render();publish();
        } catch(error) {if(!disposed)failed.push({id:entry.id,error});}
      }
      return {urls:saved(),failed};
    } finally {busy=false;if(!disposed)updateLabels();}
  }
  fileInput.addEventListener('change',()=>{addFiles(Array.from(fileInput.files||[]));fileInput.value='';},{signal});
  for(const type of ['dragenter','dragover'])zone.addEventListener(type,event=>{
    if(referenceOnly||!Array.from(event.dataTransfer?.types||[]).includes('Files'))return;
    event.preventDefault();setDragging(!busy);
    event.dataTransfer.dropEffect=busy?'none':'copy';
  },{signal});
  zone.addEventListener('dragleave',event=>{
    if (zone.contains(event.relatedTarget)) return;
    const rect = zone.getBoundingClientRect();
    if (!event.relatedTarget && event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom) return;
    setDragging(false);
  },{signal});
  document.addEventListener('dragend',()=>setDragging(false),{signal});
  document.addEventListener('drop',()=>setDragging(false),{signal});
  window.addEventListener('blur',()=>setDragging(false),{signal});
  zone.addEventListener('drop',event=>{event.preventDefault();setDragging(false);if(referenceOnly)message('Для цього запису потрібен HTTPS URL фото.','warning');else addFiles(Array.from(event.dataTransfer?.files||[]));},{signal});
  zone.addEventListener('paste',event=>{const files=Array.from(event.clipboardData?.files||[]);if(files.length){event.preventDefault();if(referenceOnly)message('Для цього запису потрібен HTTPS URL фото.','warning');else addFiles(files);}},{signal});
  url.input.addEventListener('keydown',event=>{if(event.key==='Enter'&&url.getValue().trim()){event.preventDefault();void addUrl();}},{signal});
  entries=initial(value);render();
  return Object.freeze({element,fileInput,getValue:snapshot,getSavedUrls:saved,
    addFiles,removePhoto,commitPending,getDraftUrl:()=>url.getValue().trim(),commitUrl:addUrl,
    setBaseName(next){name=next;updateLabels();},
    setValue(next){if(disposed||busy)return false;reorder.cancel();clearRemoved();entries.forEach(release);entries=initial(next);render();return true;},
    move(from,to){const entry=entries[from];return entry?reorder.move(rows.get(entry.id).row,to):false;},
    destroy(){if(disposed)return;disposed=true;controller.abort();reorder.destroy();clearRemoved();preview?.destroy();clearEmpty();entries.forEach(release);entries=[];rows.clear();url.destroy();element.remove();}
  });
}
