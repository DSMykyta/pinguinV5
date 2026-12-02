/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY DEMO
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Два незалежні екземпляри галереї та глобальне preview.
 * ║ ЗАЛЕЖНОСТІ: PhotoGallery, модель галереї, наявний Input, локальне фото.
 * ║ ПУБЛІЧНИЙ API: createPhotoGalleryDemo().
 * ║ ПРИНЦИП: Не звертається до Drive і не знає про товарні API.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createPhotoGallery } from '../../ui/photo-gallery/photo-gallery.js';
import { resolveVariantPhotos } from '../../ui/photo-gallery/photo-gallery-model.js';
import { createInput } from '../../ui/input/input.js';
const sample = new URL('./photo-charm-fallback.svg',import.meta.url).href;
export function createPhotoGalleryDemo() {
  const element=document.createElement('section');
  element.className='pg-tools-photo-gallery-demo';
  const title=document.createElement('h3');
  title.textContent='Галерея фото — createPhotoGallery() · initImageShow()';
  const hint=document.createElement('p');
  hint.textContent='Додайте файли, URL або вставте фото. Перше фото — головне; перетягніть ручку або натисніть ↑/↓ на ній. Наведення на фото на одну секунду відкриває preview. Збереження на Drive у демо не виконується.';
  const name=createInput({label:'Базова назва фото — photoFilename()',value:'Pinguin-demo',onInput:value=>gallery.setBaseName(value)});
  const gallery=createPhotoGallery({label:'Галерея A — createPhotoGallery()',value:[sample],baseName:name.getValue(),onChange:sync});
  const variant=createPhotoGallery({label:'Галерея B — createPhotoGallery()',baseName:'Pinguin-variant',onChange:sync});
  const effective=document.createElement('p');
  effective.setAttribute('role','status');
  function sync(){
    effective.textContent='Успадкування фото — resolveVariantPhotos(): '+resolveVariantPhotos(variant.getValue().map(e=>e.url),gallery.getValue().map(e=>e.url)).length+' ефективних фото (0 власних — усі A; 1 — заміна головного; 2+ — лише B).';
  }
  sync();
  element.append(title,hint,name.element,gallery.element,variant.element,effective);
  return {element,destroy(){name.destroy();gallery.destroy();variant.destroy();element.remove();}};
}
