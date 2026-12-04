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
test('brands uses the existing collection and search',async({page})=>{
  let rows=[BRAND_COLUMNS,['1','','Example','EX Nutrition','https://example.org','США','Короткий опис','Краткое описание'],['2','1','Other','','']];
  rows=rows.map(row=>BRAND_COLUMNS.map((_,i)=>row[BRAND_COLUMNS.length-1-i]??''));
  await page.route('**/api/sheets-read?source=translationBrands',route=>route.fulfill({json:{rows,potentiallyTruncated:false}}));
  await page.goto('/brands');
  await expect(page.getByRole('heading',{name:'Бренди',level:1})).toBeVisible();
  await expect(page.getByRole('link',{name:'Бренди',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByRole('tab',{name:'Бренди',exact:true})).toHaveCount(0);
  const root=page.locator('.pg-shell__content > .pg-collection-view');
  await expect(root.locator('tbody tr')).toHaveCount(2);
  await expect(root.locator('tbody tr').filter({hasText:'Other'}).locator('td[data-pg-column="parentId"]')).toHaveText('1');
  await expect(root.getByRole('cell',{name:'США',exact:true})).toBeVisible();
  await expect(root.getByRole('cell',{name:'Короткий опис',exact:true})).toBeVisible();
  await expect(root.getByRole('cell',{name:'Краткое описание',exact:true})).toBeVisible();
  await page.getByRole('searchbox',{name:'Шукати бренди'}).fill('EX Nutrition');
  await expect(root.locator('tbody tr')).toHaveCount(1);
  await expect(root.locator('tbody tr')).toContainText('Example');
  await page.getByRole('radio',{name:'Плитки',exact:true}).click();
  await expect(root.locator('.pg-collection-view__card')).toHaveCount(1);
  await expect(root.locator('.pg-collection-view__card h3')).toHaveText('Example');
  await page.getByRole('radio',{name:'Таблиця',exact:true}).click();
  await expect(root.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox',{name:'Шукати бренди'}).fill('');
  rows=[BRAND_COLUMNS];
  await page.getByRole('button',{name:'Оновити з Google Sheets',exact:true}).click();
  await expect(root.locator('tbody tr')).toHaveCount(0);
});
