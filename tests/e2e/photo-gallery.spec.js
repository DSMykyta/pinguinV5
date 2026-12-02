/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка файлів, незалежності, порядку, undo та hover.
 * ║ ЗАЛЕЖНОСТІ: Playwright, /tools.
 * ║ ПУБЛІЧНИЙ API: npm run test:e2e.
 * ║ ПРИНЦИП: Локальні дані, без мережі.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import {test,expect} from '@playwright/test';
test('photo upload uses one animated circular action and expands only on drag',async({page})=>{
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Фото',exact:true}).click();
  const zone=page.locator('#pg-tools-panel-photos .pg-photo-gallery__dropzone').first();
  const field=zone.locator('.pg-field__surface');
  const address=zone.getByRole('textbox',{name:'URL зображення'});
  const action=zone.locator('button.pg-mini-button');
  const pick=zone.getByRole('button',{name:'Вибрати файли'});
  const download=zone.getByRole('button',{name:'Завантажити з URL'});
  await expect(action).toHaveCount(1);
  await expect(address).toHaveAttribute('placeholder','URL зображення');
  await expect(zone.locator('.pg-field__label')).toHaveClass(/pg-field__label--sr-only/);
  await expect(pick).toBeVisible();
  await expect(download).toBeHidden();
  expect(await zone.evaluate(el=>Math.abs(el.getBoundingClientRect().height-el.querySelector('.pg-field__surface').getBoundingClientRect().height))).toBeLessThan(2);
  await address.fill('https://example.com/photo.png');
  await expect(download).toBeVisible();
  await expect(pick).toHaveCount(0);
  await expect(action).toHaveCount(1);
  await expect(action).toHaveAttribute('data-pg-icon-motion','');
  await address.fill('');
  await expect(download).toHaveCount(0);
  await expect(pick).toBeVisible();
  const normal=(await field.boundingBox()).height;
  const dataTransfer=await page.evaluateHandle(()=>{const data=new DataTransfer();data.items.add(new File(['x'],'a.png',{type:'image/png'}));return data;});
  await zone.dispatchEvent('dragenter',{dataTransfer});
  await expect.poll(async()=>Math.round((await field.boundingBox()).height/normal)).toBe(3);
  await zone.dispatchEvent('dragleave',{dataTransfer,clientX:-10,clientY:-10});
  await expect.poll(async()=>Math.round((await field.boundingBox()).height/normal)).toBe(1);
});
test('photo galleries have independent state, keyboard reorder and undo',async({page})=>{
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Фото',exact:true}).click();
  const galleries=page.locator('#pg-tools-panel-photos .pg-photo-gallery');
  const a=galleries.nth(0),b=galleries.nth(1);
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('1 / 10');
  await expect(b.locator('.pg-photo-gallery__count')).toHaveText('0 / 10');
  await expect(b.locator('.pg-empty-state .pg-cloud-gradient')).toHaveCount(1);
  await expect(b.locator('.pg-photo-gallery__stage img')).toHaveCount(0);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
  await a.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('2 / 10');
  const rows=a.locator('.pg-photo-gallery__row');
  await expect(rows.nth(1)).toHaveCSS('border-top-width','0px');
  expect(await rows.evaluateAll(nodes=>new Set(nodes.map(n=>getComputedStyle(n).borderRadius)).size)).toBe(1);
  await a.getByRole('button',{name:'Змінити порядок фото 2'}).press('ArrowUp');
  await expect(a.locator('.pg-photo-gallery__row').first().locator('.pg-data-row__title')).toHaveText('Pinguin-demo_1.png');
  await a.getByRole('button',{name:'Видалити фото 1'}).click();
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('1 / 10');
  await page.getByRole('button',{name:'Відмінити',exact:true}).click();
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('2 / 10');
  await expect(b.locator('.pg-photo-gallery__count')).toHaveText('0 / 10');
});
test('image show is an opt-in global hover preview',async({page})=>{
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Фото',exact:true}).click();
  const image=page.locator('#pg-tools-panel-photos .pg-photo-gallery__thumb').first();
  await expect(image).toBeVisible();
  const main = page.locator('#pg-tools-panel-photos .pg-photo-gallery__stage img').first();
  await expect(main).toBeVisible();
  expect(await main.getAttribute('data-pg-image-show')).toBeNull();
  await expect(image).toHaveAttribute('data-pg-image-show','');
  await image.hover();
  await expect(page.locator('.pg-image-show')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pg-image-show')).toHaveCount(0);
});
