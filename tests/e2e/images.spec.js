/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGES E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє маршрути, завантаження, квадрат, збереження та незалежність.
 * ║ ЗАЛЕЖНОСТІ: Playwright.
 * ║ ПУБЛІЧНИЙ API: Browser tests.
 * ║ ПРИНЦИП: Тільки локальні файли, без зовнішніх API.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';
const image={name:'product.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60"><rect width="120" height="60" fill="red"/></svg>')};
test('image processing and comparison use one Shell and independent tabs',async({page})=>{
  await page.goto('/images');
  await expect(page.getByRole('heading',{level:1,name:'Зображення'})).toBeVisible();
  const processing=page.locator('#pg-images-panel-processing');
  await processing.locator('input[type=file]').setInputFiles(image);
  await expect(processing.locator('.pg-photo-gallery__dimensions')).toHaveText('120×60');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.getByRole('button',{name:'Квадратизувати'}).click();
  await expect(processing.locator('.pg-photo-gallery__dimensions')).toHaveText('120×120');
  const result=page.waitForEvent('download');
  await page.getByRole('button',{name:'Зберегти результат',exact:true}).click();
  expect((await result).suggestedFilename()).toBe('product_120x120.jpg');
  await page.getByRole('tab',{name:'Порівняння'}).click();
  const comparison=page.locator('#pg-images-panel-comparison');
  const canvas=comparison.locator('canvas');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('width','1000');
  await expect(canvas).toHaveAttribute('height','1000');
  const title=comparison.getByRole('textbox',{name:'Заголовок'});
  await page.evaluate(()=>document.fonts.ready);
  const original=await canvas.evaluate(el=>el.toDataURL());
  await title.fill('ЗМІНЕНИЙ ЗАГОЛОВОК');
  await title.press('Enter');
  expect(await canvas.evaluate(el=>el.toDataURL())).not.toBe(original);
  await title.fill('НОВИЙ ДИЗАЙН ТОВАРУ');
  await title.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(comparison.getByRole('textbox',{name:'Текст знизу'})).toBeVisible();
  const count=page.getByRole('radiogroup',{name:'Кількість фото'});
  await expect(count).toBeVisible();
  await count.locator('label').filter({hasText:/^3$/}).click();
  await expect(count.getByRole('radio',{name:'3',exact:true})).toBeChecked();
  await expect(comparison.locator('.pg-images__slot:visible')).toHaveCount(3);
  await count.locator('label').filter({hasText:/^2$/}).click();
  await expect(count.getByRole('radio',{name:'2',exact:true})).toBeChecked();
  await expect(comparison.locator('.pg-images__slot:visible')).toHaveCount(2);
  await comparison.locator('.pg-images__slot').first().locator('input[type=file]').setInputFiles(image);
  await expect.poll(()=>canvas.evaluate(el=>Array.from(el.getContext('2d').getImageData(250,500,1,1).data))).toEqual([255,0,0,255]);
  await expect(comparison.getByRole('slider',{name:'Масштаб фото 1'})).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const exported=page.waitForEvent('download');
  await page.getByRole('button',{name:'Згенерувати та завантажити',exact:true}).click();
  expect((await exported).suggestedFilename()).toBe('novyy-dyzayn-tovaru.jpg');
  await page.getByRole('tab',{name:'Обробка'}).click();
  await expect(processing.locator('.pg-photo-gallery__dimensions')).toHaveText('120×120');
});


test('image batch selection is a compact checkbox inside the upload Input',async({page})=>{
  await page.goto('/images');
  const panel=page.locator('#pg-images-panel-processing');
  const field=panel.locator('.pg-photo-gallery__dropzone .pg-field__surface');
  const leading=field.locator('.pg-field__leading');
  const selectAll=leading.getByRole('checkbox',{name:'Вибрати всі фото',exact:true});
  await expect(leading).toBeHidden();
  await expect(panel.locator('.pg-photo-gallery__heading .pg-checkbox')).toHaveCount(0);
  const file=panel.locator('input[type=file]');
  await file.setInputFiles([image,{...image,name:'second.svg'}]);
  await expect(leading).toBeVisible();
  await expect(selectAll).toHaveCount(1);
  await expect(leading.locator('.pg-checkbox__copy')).toHaveClass(/pg-checkbox__copy--sr-only/);
  const bounds=await field.boundingBox(), checkbox=await leading.locator('.pg-checkbox__box').boundingBox();
  expect(checkbox.x).toBeGreaterThan(bounds.x);
  expect(checkbox.x+checkbox.width).toBeLessThan(bounds.x+bounds.width);
  expect(checkbox.y).toBeGreaterThan(bounds.y);
  expect(checkbox.y+checkbox.height).toBeLessThan(bounds.y+bounds.height);
  await leading.locator('.pg-checkbox__row').click();
  await expect(selectAll).toBeChecked();
  const rows=panel.locator('.pg-photo-gallery__row');
  await expect(rows.nth(0).getByRole('checkbox')).toBeChecked();
  await expect(rows.nth(1).getByRole('checkbox')).toBeChecked();
  await rows.nth(0).locator('.pg-checkbox__row').click();
  await expect(selectAll).toHaveJSProperty('indeterminate',true);
  await leading.locator('.pg-checkbox__row').click();
  await expect(selectAll).toBeChecked();
  await leading.locator('.pg-checkbox__row').click();
  await expect(selectAll).not.toBeChecked();
  await expect(rows.nth(1).getByRole('checkbox')).not.toBeChecked();
  await file.setInputFiles(Array.from({length:48},(_,i)=>({...image,name:'extra-'+i+'.svg'})));
  await expect(panel.locator('.pg-photo-gallery__count')).toHaveText('50 / 50');
  await expect(panel.getByRole('textbox',{name:'URL зображення'})).toBeDisabled();
  await expect(selectAll).toBeEnabled();
  await leading.locator('.pg-checkbox__row').click();
  await expect(selectAll).toBeChecked();
});


test('file name uses InlineInput and the edited text is exported',async({page})=>{
  await page.goto('/images');
  const panel=page.locator('#pg-images-panel-processing');
  await panel.locator('input[type=file]').setInputFiles(image);
  const row=panel.locator('.pg-photo-gallery__row').first();
  const name=row.getByRole('textbox',{name:/Назва файла/});
  await expect(name).toHaveClass(/pg-input--inline/);
  await expect(name).toHaveClass(/pg-data-row__title/);
  await expect(name).toHaveValue('product');
  const before=await row.boundingBox();
  await name.fill('renamed');
  await name.press('Enter');
  const after=await row.boundingBox();
  expect(after.height).toBeCloseTo(before.height,0);
  expect(after.width).toBeCloseTo(before.width,0);
  const result=page.waitForEvent('download');
  await page.getByRole('button',{name:'Зберегти результат',exact:true}).click();
  expect((await result).suggestedFilename()).toBe('renamed_120x60.jpg');
});


test('batch checkbox has equal edge insets and upload controls stay at the top on drag',async({page})=>{
  await page.goto('/images');
  const panel=page.locator('#pg-images-panel-processing');
  await panel.locator('input[type=file]').setInputFiles(image);
  const zone=panel.locator('.pg-photo-gallery__dropzone');
  const field=zone.locator('.pg-field__surface');
  const geometry=()=>field.evaluate(el=>{
    const frame=el.getBoundingClientRect();
    const rect=selector=>el.querySelector(selector).getBoundingClientRect();
    const box=rect('.pg-checkbox__box'), input=el.querySelector('.pg-field__control');
    return {height:frame.height,left:box.left-frame.left,top:box.top-frame.top,
      bottom:frame.bottom-box.bottom,
      textGap:input.getBoundingClientRect().left+parseFloat(getComputedStyle(input).paddingInlineStart)-box.right,
      inputTop:input.getBoundingClientRect().top-frame.top,
      actionTop:rect('.pg-field__trailing button').top-frame.top};
  });
  const normal=await geometry();
  expect(normal.left).toBeCloseTo(normal.top,0);
  expect(normal.bottom).toBeCloseTo(normal.top,0);
  expect(normal.textGap).toBeCloseTo(normal.left,0);
  const dataTransfer=await page.evaluateHandle(()=>{
    const data=new DataTransfer();
    data.items.add(new File(['x'],'a.png',{type:'image/png'}));return data;
  });
  await zone.dispatchEvent('dragenter',{dataTransfer});
  await expect.poll(async()=>Math.abs((await geometry()).height-normal.height*3)).toBeLessThan(1);
  const expanded=await geometry();
  for(const key of ['left','top','textGap','inputTop','actionTop'])expect(expanded[key]).toBeCloseTo(normal[key],0);
  await zone.dispatchEvent('dragleave',{dataTransfer,clientX:-10,clientY:-10});
  await expect.poll(async()=>Math.abs((await geometry()).height-normal.height)).toBeLessThan(1);
});


test('active and checked photos share persistent DataRow highlight without redundant badge',async({page})=>{
  await page.goto('/images');
  await page.emulateMedia({reducedMotion:'reduce'});
  const panel=page.locator('#pg-images-panel-processing');
  await panel.locator('input[type=file]').setInputFiles([image,{...image,name:'second.svg'},{...image,name:'third.svg'}]);
  const rows=panel.locator('.pg-photo-gallery__row');
  const selectAll=panel.locator('.pg-photo-gallery__dropzone .pg-checkbox__row');
  const active=rows.nth(0);
  const other=rows.nth(1);
  const background=row=>row.evaluate(el=>getComputedStyle(el).backgroundColor);
  await expect(rows.locator('text=Активне')).toHaveCount(0);
  await expect(active).toHaveAttribute('aria-current','true');
  await expect(other).toHaveAttribute('aria-current','false');
  const selectedColor=await background(active);
  const normalColor=await background(other);
  expect(selectedColor).not.toBe(normalColor);
  await other.locator('.pg-checkbox__row').click();
  await page.mouse.move(1,1);
  await expect(other).toHaveAttribute('data-pg-selected','true');
  await expect.poll(()=>background(other)).toBe(selectedColor);
  await selectAll.click();
  await page.mouse.move(1,1);
  await expect(panel.locator('.pg-photo-gallery__row[data-pg-selected="true"]')).toHaveCount(3);
  await expect.poll(()=>rows.evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor))).toEqual(Array(3).fill(selectedColor));
  await selectAll.click();
  await page.mouse.move(1,1);
  await expect(panel.locator('.pg-photo-gallery__row[data-pg-selected="true"]')).toHaveCount(0);
  await expect.poll(()=>background(other)).toBe(normalColor);
  await expect.poll(()=>background(active)).toBe(selectedColor);
});


test('large photos and long thumbnail lists stay within the processing workspace',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/images');
  const panel=page.locator('#pg-images-panel-processing');
  const gallery=panel.locator('.pg-photo-gallery');
  const stage=gallery.locator('.pg-photo-gallery__stage');
  const list=gallery.locator('.pg-photo-gallery__list');
  const upload=gallery.locator('.pg-photo-gallery__dropzone');
  const footer=page.locator('.pg-shell__footer');
  const geometry=()=>panel.evaluate(el=>{
    const rect=selector=>{const r=el.querySelector(selector).getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,width:r.width,left:r.left,right:r.right};};
    return {page:rect('.pg-page'),body:rect('.pg-page__body'),gallery:rect('.pg-photo-gallery'),stage:rect('.pg-photo-gallery__stage'),scroll:el.scrollHeight-el.clientHeight};
  });
  const before=await geometry();
  const tall={name:'portrait.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="5000"><rect width="1500" height="5000" fill="red"/></svg>')};
  await gallery.locator('input[type=file]').setInputFiles([tall,...Array.from({length:24},(_,i)=>({...image,name:'thumb-'+i+'.svg'}))]);
  await expect(gallery.locator('.pg-photo-gallery__count')).toHaveText('25 / 50');
  const photo=stage.locator('.pg-photo-charm__image');
  await expect.poll(()=>photo.evaluate(el=>el.naturalHeight)).toBe(5000);
  for(const size of [{width:1440,height:900},{width:1200,height:650},{width:390,height:844}]){
    await page.setViewportSize(size);
    const after=await geometry();
    expect(after.scroll).toBeLessThanOrEqual(1);
    expect(after.gallery.bottom).toBeLessThanOrEqual(after.body.bottom+1);
    expect(after.gallery.height).toBeLessThanOrEqual(after.body.height+1);
    expect(after.stage.height).toBeGreaterThan(0);
    if(size.width===1440)expect(after.gallery.height).toBeCloseTo(before.gallery.height,0);
    const bounds=await stage.boundingBox(), img=await photo.boundingBox();
    expect(img.height).toBeLessThanOrEqual(bounds.height+1);
    expect(img.width).toBeLessThanOrEqual(bounds.width+1);
    expect(img.height/img.width).toBeCloseTo(5000/1500,1);
    expect(img.y+img.height).toBeLessThanOrEqual(bounds.y+bounds.height+1);
    expect(after.gallery.bottom).toBeLessThanOrEqual((await footer.boundingBox()).y+1);
    const inputBefore=await upload.boundingBox();
    expect(await list.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true);
    await list.evaluate(el=>{el.scrollTop=el.scrollHeight;});
    expect(await list.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
    expect((await upload.boundingBox()).y).toBeCloseTo(inputBefore.y,0);
    expect(await panel.evaluate(el=>el.scrollTop)).toBe(0);
    await list.evaluate(el=>{el.scrollTop=0;});
  }
});


test('image corner folder action and reset use shared controls',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/images');
  const panel=page.locator('#pg-images-panel-processing');
  const folder=page.getByRole('button',{name:'Зберегти в обрану папку'});
  const save=page.getByRole('button',{name:'Зберегти результат',exact:true});
  const reset=page.getByRole('button',{name:'Оновити — очистити все'});
  await expect(folder).toBeDisabled();
  const a=await folder.boundingBox(),b=await save.boundingBox();
  expect(a.x).toBeCloseTo(b.x,0);expect(a.y+a.height).toBeLessThan(b.y);
  await panel.locator('input[type=file]').setInputFiles(image);
  await expect(folder).toBeEnabled();
  await panel.getByRole('textbox',{name:'URL зображення'}).fill('https://example.com/photo.png');
  await reset.click();
  await expect(panel.locator('.pg-photo-gallery__count')).toHaveText('0 / 50');
  await expect(panel.getByRole('textbox',{name:'URL зображення'})).toHaveValue('');
  await expect(folder).toBeDisabled();
  await page.getByRole('tab',{name:'Порівняння'}).click();
  const comparison=page.locator('#pg-images-panel-comparison');
  await comparison.getByRole('textbox',{name:'Заголовок'}).fill('Змінений заголовок');
  const slot=comparison.locator('.pg-images__slot').first();
  await slot.locator('input[type=file]').setInputFiles(image);
  await slot.hover();
  await expect(slot.locator('.pg-images__slot-scale')).toHaveAttribute('data-pg-state','visible');
  await expect(slot.locator('.pg-images__slot-remove')).toHaveAttribute('data-pg-state','visible');
  await page.mouse.move(1,1);
  await expect(slot.locator('.pg-images__slot-scale')).toBeHidden();
  await reset.click();
  await expect(comparison.getByRole('textbox',{name:'Заголовок'})).toHaveValue('НОВИЙ ДИЗАЙН ТОВАРУ');
  await expect(slot.locator('.pg-images__slot-upload')).toBeVisible();
  await expect(folder).toHaveCount(0);
});


test('standard Field geometry gives equal visible gaps in image processing controls',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/images');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const controls=page.locator('#pg-aside-panel .pg-images__controls');
  await expect(controls).toBeVisible();
  const gaps=await controls.evaluate(el=>{
    const [format,square,mode,dimensions,apply]=el.children;
    const rect=n=>n.getBoundingClientRect();
    return [
      rect(square).top-rect(format.querySelector('.pg-field__surface')).bottom,
      rect(mode).top-rect(square).bottom,
      rect(apply).top-Math.max(...Array.from(dimensions.querySelectorAll('.pg-field__surface'),n=>rect(n).bottom)),
    ];
  });
  expect(gaps[0]).toBeCloseTo(gaps[1],0);
  expect(gaps[2]).toBeCloseTo(gaps[1],0);
});


test('gallery uses the same interruptible body crossfade as tables',async({page})=>{
  await page.goto('/images');
  const result=await page.evaluate(async()=>{
    const {createPhotoGallery}=await import('/src/ui/photo-gallery/photo-gallery.js');
    const gallery=createPhotoGallery({selectable:true});
    const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;width:800px;height:500px;container-type:size;';host.append(gallery.element);document.body.append(host);
    const file=new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'],'a.svg',{type:'image/svg+xml'});
    const root=gallery.element,stage=root.querySelector('.pg-photo-gallery__stage');
    const initial=stage.getBoundingClientRect().height;
    gallery.addFiles([file]);
    const first=Array.from(root.querySelectorAll('.pg-body-transition__exit'),el=>({inert:el.inert,animated:el.getAnimations().length>0}));
    gallery.reset();
    const count=gallery.getValue().length;
    const unchanged=Math.abs(stage.getBoundingClientRect().height-initial)<1;
    await Promise.allSettled(root.getAnimations({subtree:true}).filter(a=>a.effect?.target?.closest('.pg-body-transition__exit')||a.effect?.target?.parentElement===stage).map(a=>a.finished));
    const remaining=root.querySelectorAll('.pg-body-transition__exit').length;
    gallery.destroy();host.remove();return {first,count,unchanged,remaining};
  });
  expect(result.first.length).toBeGreaterThan(0);
  expect(result.first.every(x=>x.inert&&x.animated)).toBe(true);
  expect(result.count).toBe(0);expect(result.unchanged).toBe(true);expect(result.remaining).toBe(0);
});
