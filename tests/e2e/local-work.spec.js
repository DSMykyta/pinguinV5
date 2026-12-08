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


test('live catalog opens single product URL directly, uses status badges and filters',async({page,context})=>{
  test.skip(process.env.PG_TEST_LOCAL_WORK!=='1','Requires regular local development server');
  await page.setViewportSize({width:1440,height:900});
  const href='https://etalon.sport-atlet.ua/p/run/h=table&a%5Bfilter%5D%5BID%5D=IN%7C147';
  const rows=[
    ['188',true,'critical'],['189',false,'critical'],['190',true,'high'],['191',true,'conditional'],['192',false,'no_signals']
  ].map(([id,available,level])=>({ids:[id],name:'Product '+id,etalonId:'147',productUrl:href,available,level,ready:id==='188',hasUa:id==='188',hasRu:id==='188'}));
  await page.route('**/api/catalog-review-completion',route=>route.fulfill({json:{writable:false,completed:[],rows}}));
  await page.goto('/catalog-review');
  const panel=page.getByRole('tabpanel');
  const trigger=panel.locator('[data-pg-row-id="188"] [data-pg-column="ID"]').getByRole('button',{name:'Відкрити товар в Еталоні (нова вкладка)'});
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('data-pg-tone','secondary');
  await expect(trigger).toHaveAttribute('data-pg-appearance','soft');
  await expect(trigger).toHaveText('');
  await trigger.hover();
  await expect(page.locator('#pg-global-tooltip')).toHaveText(href);
  await context.route('https://etalon.sport-atlet.ua/**',route=>route.fulfill({body:'test destination'}));
  const popupPromise=context.waitForEvent('page');
  await trigger.click();
  const popup=await popupPromise;
  await popup.waitForURL(href);
  await popup.close();
  await expect(panel.locator('[data-pg-row-id="188"] [data-pg-column="level"] .pg-badge')).toHaveAttribute('data-pg-tone','danger');
  const present=panel.locator('[data-pg-row-id="188"] [data-pg-column="available"] .pg-badge');
  const absent=panel.locator('[data-pg-row-id="189"] [data-pg-column="available"] .pg-badge');
  await expect(present).toHaveAttribute('data-pg-tone','success');
  await expect(absent).toHaveAttribute('data-pg-tone','neutral');
  await expect(present).toHaveAttribute('aria-label','Є');
  await expect(absent).toHaveAttribute('aria-label','Немає');
  await expect(present).toHaveText('');
  await expect(absent).toHaveText('');
  const symbols=await page.evaluate(async()=>{const {createIcon}=await import('/src/ui/icon/icon.js');return ['check','x'].map(name=>createIcon(name).innerHTML);});
  expect(await present.locator('svg').innerHTML()).toBe(symbols[0]);
  expect(await absent.locator('svg').innerHTML()).toBe(symbols[1]);
  await expect(panel.locator('[data-pg-row-id="189"] [data-pg-column="ua"]')).toHaveText('—');
  await expect(panel.locator('[data-pg-row-id="189"] [data-pg-column="ru"] button')).toHaveCount(0);
  await expect(panel.locator('[data-pg-row-id="188"] [data-pg-column="ua"] button')).toBeEnabled();
  const available=panel.getByRole('button',{name:'Фільтр: Наявність',exact:true});
  await available.click();
  const availability=page.getByRole('dialog',{name:'Фільтр: Наявність',exact:true});
  await availability.getByRole('checkbox',{name:'Немає',exact:true}).press('Space');
  await expect(panel.locator('tbody [data-pg-row-id]')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await panel.getByRole('button',{name:'Фільтр: Порушення',exact:true}).click();
  const violations=page.getByRole('dialog',{name:'Фільтр: Порушення',exact:true});
  await expect(violations.getByRole('checkbox',{name:'Без ознак',exact:true})).toBeVisible();
  await violations.getByRole('checkbox',{name:'Високе',exact:true}).press('Space');
  await violations.getByRole('checkbox',{name:'Умовне',exact:true}).press('Space');
  await expect(panel.locator('tbody [data-pg-row-id]')).toHaveCount(1);
  await expect(panel.locator('tbody [data-pg-row-id="188"]')).toBeVisible();
});

test('local work permits optional admin login but denies guest Users route',async({page})=>{
  test.skip(process.env.PG_TEST_LOCAL_WORK!=='1','Requires regular local development server');
  let signedIn=false;
  const user={id:'1',username:'test-admin',role:'admin',display_name:'Admin'};
  await page.route('**/api/auth',async route=>{
    const {action}=route.request().postDataJSON();
    if(action==='login')signedIn=true;
    if(action==='listUsers')return route.fulfill(signedIn?{json:{users:[{...user,status:'active'}]}}:{status:401,json:{}});
    return route.fulfill(signedIn?{json:{user}}:{status:401,json:{}});
  });
  await page.route('**/api/glossary',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.goto('/users');
  await expect(page.getByRole('heading',{name:'Сторінку не знайдено'})).toBeVisible();
  await page.getByRole('button',{name:'Увійти',exact:true}).click();
  await expect(page.getByRole('form',{name:'Вхід'})).toBeVisible();
  await page.getByLabel('Логін').fill('test-admin');
  await page.getByLabel('Пароль',{exact:true}).fill('valid-password');
  await page.getByRole('button',{name:'Увійти',exact:true}).click();
  await page.getByRole('button',{name:'Кабінет',exact:true}).click();
  await page.getByRole('menuitem',{name:'Користувачі'}).click();
  await expect(page.getByRole('table',{name:'Користувачі'})).toBeVisible();
});
