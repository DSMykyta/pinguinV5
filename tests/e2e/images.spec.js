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
