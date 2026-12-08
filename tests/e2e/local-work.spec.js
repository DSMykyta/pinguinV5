/**
 * ╔ PINGUIN NEXT — LOCAL WORK WITHOUT LOGIN
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє справжній npm run dev без обов'язкової сесії.
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite development.
 * ║ ПУБЛІЧНИЙ API: PG_TEST_LOCAL_WORK=1 npx playwright test tests/e2e/local-work.spec.js.
 * ║ ПРИНЦИП: Немає підставної особи, приватні дані не відкриваються.
 * ╚
 */
import {test,expect} from '@playwright/test';

test('local work opens without auth and excludes private Users from local reader',async({page,request})=>{
  test.skip(process.env.PG_TEST_LOCAL_WORK!=='1','Requires regular local development server');
  let authRequests=0;
  await page.route('**/api/auth',route=>{authRequests++;return route.abort();});
  await page.route('**/api/glossary',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.route('**/api/sheets-read?*',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.goto('/instruments');
  await expect(page.getByRole('heading',{name:'Таблиці',exact:true}).first()).toBeVisible();
  await expect(page.locator('.pg-shell')).toBeVisible();
  await expect(page.getByRole('form',{name:'Вхід'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Кабінет',exact:true})).toHaveCount(0);
  await page.goto('/brands');
  await expect(page).toHaveURL(/\/brands$/);
  await expect(page.getByRole('heading',{name:'Бренди',exact:true}).first()).toBeVisible();
  expect(authRequests).toBe(0);
  const privateRead=await request.get('/api/sheets-read?source=users.Users');
  expect(privateRead.status()).toBe(404);
});

test('local catalog renders only live columns and never requires account login',async({page})=>{
  test.skip(process.env.PG_TEST_LOCAL_WORK!=='1','Requires regular local development server');
  let authRequests=0;
  await page.route('**/api/auth',route=>{authRequests++;return route.abort();});
  await page.route('**/api/catalog-review-completion',route=>route.fulfill({json:{writable:false,completed:[],rows:[{
    ids:['188'],name:'Live product',etalonId:'147',productUrl:'https://etalon.sport-atlet.ua/p/run/h=table',
    available:true,level:'critical',ready:true,hasUa:true,hasRu:true
  }]}}));
  await page.goto('/catalog-review');
  const panel=page.getByRole('tabpanel');
  await expect(panel.locator('[data-pg-row-id="188"]')).toBeVisible();
  await expect(panel.locator('thead th .pg-collection-view__column-name')).toHaveText(['Виконано','Local ID','Назва','ID Еталону','Наявність','Порушення','Опис UA','Опис RU']);
  expect(authRequests).toBe(0);
});
