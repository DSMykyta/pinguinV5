/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS E2E
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє сторінку, пошук і порожній реєстр.
 * ║ ЗАЛЕЖНОСТІ: Playwright, Brands.
 * ║ ПУБЛІЧНИЙ API: npm run test:e2e.
 * ║ ПРИНЦИП: Контрольовані відповіді, без запису в Sheets.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { test,expect } from '@playwright/test';
import { BRAND_COLUMNS } from '../../src/core/brands.js';
test('brands and lines use separate tabs, one source and the existing collection layouts',async({page})=>{
  let rows=[BRAND_COLUMNS,['1','','Example','EX Nutrition','https://example.org','США','Короткий опис','Краткое описание'],['2','1','Other','','']];
  rows=rows.map(row=>BRAND_COLUMNS.map((_,i)=>row[BRAND_COLUMNS.length-1-i]??''));
  let reads=0;
  await page.route('**/api/sheets-read?source=translationBrands',route=>{reads++;return route.fulfill({json:{rows,potentiallyTruncated:false}});});
  await page.goto('/brands');
  await expect(page.getByRole('heading',{name:'Бренди',level:1})).toBeVisible();
  const brands=page.locator('#pg-brands-panel-brands .pg-collection-view');
  const lines=page.locator('#pg-brands-panel-lines .pg-collection-view');
  await expect(brands.locator('.pg-collection-view__card h3')).toHaveText('Example');
  await page.getByRole('radio',{name:'Таблиця',exact:true}).click();
  await expect(brands.locator('tbody tr')).toHaveCount(1);
  await expect(brands.locator('thead th[data-pg-column]')).toHaveCount(5);
  expect(await brands.locator('thead th[data-pg-column]').evaluateAll(nodes=>nodes.map(node=>node.dataset.pgColumn))).toEqual(['id','photoUrl','name','countryUk','sourceUrl']);
  await expect(brands.getByRole('cell',{name:'США',exact:true})).toBeVisible();
  await expect(brands.locator('td[data-pg-column="id"] .pg-badge')).toHaveText('1');
  await expect(brands.getByRole('button',{name:'Офіційний сайт: 1',exact:true})).toBeVisible();
  await page.getByRole('searchbox',{name:'Шукати бренди'}).fill('EX Nutrition');
  await expect(brands.locator('tbody tr')).toHaveCount(1);
  await brands.getByText('Example',{exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Example',exact:true});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('textbox',{name:'Країна виробника',exact:true})).toHaveValue('США');
  await expect(dialog.getByRole('textbox',{name:'Короткий опис UA',exact:true})).toHaveValue('Короткий опис');
  await expect(dialog.locator('.pg-photo-gallery')).toHaveCount(1);
  await expect(dialog.locator('.pg-photo-gallery__dropzone')).toBeHidden();
  await expect(dialog.getByRole('textbox',{name:'Фото (URL)',exact:true})).toHaveCount(0);
  await dialog.getByRole('button',{name:'Закрити',exact:true}).last().click();
  await page.getByRole('tab',{name:'Лінійки',exact:true}).click();
  await expect(lines.locator('.pg-collection-view__card h3')).toHaveText('Other');
  await page.getByRole('radio',{name:'Таблиця',exact:true}).click();
  await expect(lines.locator('tbody tr')).toHaveCount(1);
  expect(await lines.locator('thead th[data-pg-column]').evaluateAll(nodes=>nodes.map(node=>node.dataset.pgColumn))).toEqual(['id','parentName','photoUrl','name','countryUk','sourceUrl']);
  await expect(lines.locator('td[data-pg-column="parentName"]')).toHaveText('Example');
  await expect(lines.locator('td[data-pg-column="parentId"]')).toHaveCount(0);
  expect(reads).toBe(1);
  rows=[BRAND_COLUMNS];
  await page.getByRole('button',{name:'Оновити з Google Sheets',exact:true}).click();
  await expect(lines.locator('tbody tr')).toHaveCount(0);
});
