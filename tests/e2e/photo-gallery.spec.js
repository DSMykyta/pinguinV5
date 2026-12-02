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
test('photo galleries have independent state, keyboard reorder and undo',async({page})=>{
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Фото',exact:true}).click();
  const galleries=page.locator('#pg-tools-panel-photos .pg-photo-gallery');
  const a=galleries.nth(0),b=galleries.nth(1);
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('1 / 10');
  await expect(b.locator('.pg-photo-gallery__count')).toHaveText('0 / 10');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
  await a.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});
  await expect(a.locator('.pg-photo-gallery__count')).toHaveText('2 / 10');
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
  await image.hover();
  await expect(page.locator('.pg-image-show')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.pg-image-show')).toHaveCount(0);
});
