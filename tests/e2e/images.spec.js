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
  await expect(comparison.getByRole('textbox')).toHaveCount(0);
  await expect(comparison.locator('input[type=file]')).toHaveCount(0);
  await expect(canvas).toHaveAttribute('width','1000');
  await expect(canvas).toHaveAttribute('height','1000');
  const menu=page.getByRole('button',{name:'Редагувати зображення'});
  await menu.press('Enter');
  await page.getByRole('menuitem',{name:'Додати третє фото'}).click();
  await menu.press('Enter');
  await expect(page.getByRole('menuitem',{name:'Прибрати третє фото'})).toBeEnabled();
  await page.getByRole('menuitem',{name:'Прибрати третє фото'}).click();
  const box=await canvas.boundingBox();
  await canvas.click({position:{x:box.width*.25,y:box.height*.5}});
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles(image);
  await expect(dialog.locator('.pg-photo-gallery__dimensions')).toHaveText('120×60');
  await expect(dialog.getByRole('slider',{name:'Масштаб'})).toBeEnabled();
  await dialog.getByRole('button',{name:'Зберегти',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(()=>canvas.evaluate(el=>Array.from(el.getContext('2d').getImageData(250,500,1,1).data))).toEqual([255,0,0,255]);
  await expect(comparison.getByRole('textbox')).toHaveCount(0);
  const exported=page.waitForEvent('download');
  await page.getByRole('button',{name:'Згенерувати та завантажити',exact:true}).click();
  expect((await exported).suggestedFilename()).toBe('novyy-dyzayn-tovaru.jpg');
  await page.getByRole('tab',{name:'Обробка'}).click();
  await expect(processing.locator('.pg-photo-gallery__dimensions')).toHaveText('120×120');
});
