/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Переходи між чергами та копійовані тексти.
 * ║ ЗАЛЕЖНОСТІ: Playwright, існуючі Tabs/Checkbox/Preferences.
 * ║ ПУБЛІЧНИЙ API: Браузерний тест.
 * ║ ПРИНЦИП: Без звернення до Etalon або Google.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const review = JSON.parse(readFileSync(new URL('../../src/features/catalog-review/reviews.json', import.meta.url), 'utf8'))['188'];
const rowFor = page => page.getByRole('tabpanel').locator('[data-pg-row-id="188"]');
test.describe.configure({ mode: 'serial' });

test('catalog review persists and clears checked group across independent browser contexts', async ({ page, browser }) => {
  await page.goto('/catalog-review');
  const row = rowFor(page);
  await expect(row).toBeVisible();
  await expect(row.locator('[data-pg-column="name"]')).toHaveText(/BioTech Ginkgo Biloba/);
  await expect(row.getByRole('link', { name: /^ID / })).toHaveAttribute('href', /%5BID%5D=IN%7C147/);
  await expect(row.getByRole('link', { name: /^extID / })).toHaveAttribute('href', /%5BextID%5D=IN%7C188/);
  await row.getByRole('checkbox').press('Space');
  await expect(row).toHaveCount(0);
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row).toBeVisible();
  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    await other.goto(page.url());
    await other.getByRole('tab', { name: 'Виконані' }).click();
    const otherRow = rowFor(other);
    await expect(otherRow.getByRole('checkbox')).toBeChecked();
    await otherRow.getByRole('checkbox').press('Space');
    await expect(otherRow).toHaveCount(0);
  } finally { await second.close(); }
  await page.reload();
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('tabpanel').locator('.pg-empty-state')).toBeVisible();
});

test('catalog review uses the shared table, badges, four copy actions and footer pagination', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    let clipboard = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      readText: async () => clipboard, writeText: async value => { clipboard = value; },
    } });
  });
  await page.goto('/catalog-review');
  const panel = page.getByRole('tabpanel');
  const row = rowFor(page);
  await expect(row).toBeVisible();
  await expect(panel.locator('thead th')).toHaveCount(10);
  await expect(panel.locator('thead th .pg-collection-view__column-name')).toHaveText([
    'Виконано','XML','Назва','ID','extID','Назва UA','Назва RU','Опис UA','Опис RU','Джерела',
  ]);
  await expect(row.locator('[data-pg-column="ids"] .pg-badge')).toHaveText('188');
  await expect(row.locator('[data-pg-column="ids"] .pg-badge')).toHaveAttribute('data-pg-tone', 'secondary');
  for (const [label, key] of [
    ['Копіювати назву UA','beforeUa'], ['Копіювати назву RU','beforeRu'],
    ['Копіювати опис UA','ua'], ['Копіювати опис RU','ru'],
  ]) {
    const button = row.getByRole('button', { name: label, exact: true });
    await expect(button).toBeEnabled();
    await button.click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(review[key]);
  }
  await expect(row.locator('[data-pg-column="sources"] a')).toHaveCount(review.sources.length);
  for (const key of ['completed','beforeUa','beforeRu','ua','ru','sources']) {
    const cell = row.locator('[data-pg-column="'+key+'"]');
    await expect(cell).toHaveCSS('text-align', 'center');
    const bounds = await cell.boundingBox();
    const content = await cell.locator('.pg-collection-view__cell-content').boundingBox();
    expect(Math.abs((bounds.x + bounds.width / 2) - (content.x + content.width / 2))).toBeLessThan(2);
  }
  await expect(row.locator('[data-pg-column="ids"]')).toHaveCSS('text-align', 'start');
  const name = row.locator('[data-pg-column="name"] .pg-collection-view__cell-content');
  await expect(name).toHaveCSS('max-inline-size', '100%');
  await expect(name).toHaveCSS('white-space', 'normal');
  expect(await name.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  const multi = panel.locator('[data-pg-column="sources"] button.pg-icon-button').first();
  await expect(multi).toBeVisible();
  const sourceCell = multi.locator('..');
  const sourceRow = multi.locator('xpath=ancestor::tr');
  const id = await sourceRow.getAttribute('data-pg-row-id');
  const sources = JSON.parse(readFileSync(new URL('../../src/features/catalog-review/reviews.json', import.meta.url), 'utf8'))[id].sources;
  await expect(multi).toHaveAttribute('aria-label', 'Джерела: ' + sources.length);
  await expect(multi).toHaveText('');
  await expect(multi.locator('svg.pg-icon path')).toHaveCount(1);
  await multi.hover();
  const linksPanel = sourceCell.getByRole('dialog', { name: 'Джерела' });
  await expect(linksPanel).toBeVisible();
  const hiddenLink = linksPanel.getByRole('link').first();
  await expect(linksPanel.getByRole('link')).toHaveCount(sources.length);
  await expect(hiddenLink).toHaveAttribute('href', sources[0]);
  await hiddenLink.hover();
  await expect(linksPanel).toBeVisible();
  await expect(hiddenLink).toHaveAttribute('target', '_blank');
  await page.keyboard.press('Escape');
  await expect(linksPanel).toBeHidden();
  const pagination = page.getByRole('navigation', { name: 'Сторінки: До виконання' });
  await expect(panel.locator('tbody [data-pg-row-id]')).toHaveCount(10);
  await pagination.getByRole('button', { name: 'Сторінка 2', exact: true }).click();
  await expect(row).toHaveCount(0);
  await pagination.getByRole('button', { name: 'Відкрити вибір кількості рядків' }).click();
  await pagination.getByRole('button', { name: '25 груп', exact: true }).click();
  await expect(panel.locator('tbody [data-pg-row-id]')).toHaveCount(25);
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(panel.locator('.pg-empty-state')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Сторінки: Виконані' })).toBeVisible();
});

test('XML uses the E-additives first-value and overflow badge contract', async ({ page }) => {
  await page.route('**/api/catalog-review-completion', route => route.fulfill({ json: { completed: [] } }));
  await page.goto('/catalog-review');
  const panel = page.getByRole('tabpanel');
  const more = panel.locator('[data-pg-column="ids"] [data-pg-tooltip-always]').first();
  await expect(more).toBeVisible();
  const row = more.locator('xpath=ancestor::tr');
  const id = await row.getAttribute('data-pg-row-id');
  const catalog = JSON.parse(readFileSync(new URL('../../src/features/catalog-review/catalog.json', import.meta.url), 'utf8'));
  const ids = catalog.find(item => String(item.ids[0]) === id).ids.map(String);
  const badges = row.locator('[data-pg-column="ids"] .pg-badge');
  await expect(badges).toHaveText([ids[0], '+' + (ids.length - 1)]);
  for (const badge of await badges.all()) {
    await expect(badge).toHaveAttribute('data-pg-tone', 'secondary');
    await expect(badge).toHaveAttribute('data-pg-appearance', 'soft');
  }
  await expect(more).toHaveAttribute('data-pg-tooltip', ids.join('\n'));
  await more.hover();
  await expect(page.locator('#pg-global-tooltip')).toBeVisible();
  await expect(page.locator('#pg-global-tooltip')).toHaveText(ids.join('\n'));
});


test('pending single card reuses controls and advances only after confirmed audit; done remains table',async({page})=>{
  let completed=[],reject=true;
  await page.route('**/api/catalog-review-completion*',async route=>{
    const request=route.request();
    if(request.method()==='PUT'){
      const {id,completed:checked}=request.postDataJSON();
      if(reject)return route.fulfill({status:409,json:{error:'Не підтверджено'}});
      completed=checked?[id]:[];
      return route.fulfill({json:{id,completed:checked}});
    }
    return route.fulfill({json:{completed}});
  });
  await page.goto('/catalog-review');
  const panel=page.getByRole('tabpanel');
  await expect(rowFor(page)).toBeVisible();
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="Картка"]').click();
  const stage=panel.getByRole('region',{name:'Картка: До виконання'});
  await expect(stage).toBeVisible();
  const cloud=panel.locator('.pg-collection-view__card-cloud');
  await expect(cloud).toBeVisible();
  await expect(cloud).toHaveAttribute('aria-hidden','true');
  await cloud.evaluate(el=>el.dataset.testBackdrop='persistent');
  const pageSizeFab=page.getByRole('button',{name:'Відкрити вибір кількості рядків'});
  await expect(pageSizeFab).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Сторінки: До виконання'})).toBeVisible();
  await expect(stage.locator('[data-pg-row-id]')).toHaveCount(1);
  await expect(stage.locator('[data-pg-row-id]').getByRole('link',{name:/BioTech Ginkgo Biloba/})).toHaveAttribute('target','_blank');
  await expect(stage.getByRole('button',{name:/Відкрити .*картку товару/})).toHaveCount(0);
  await expect(stage.getByRole('button',{name:'Скопіювати UA'})).toBeEnabled();
  await expect(stage.getByRole('button',{name:'Скопіювати RU'})).toBeEnabled();
  const current=stage.locator('[data-pg-row-id]');
  const count=current.locator('.pg-badge[aria-label="Кількість карток товарів: 1"]');
  await expect(count).toHaveText('1');
  await expect(count).toHaveAttribute('data-pg-tone','secondary');
  await expect(count).toHaveAttribute('data-pg-appearance','soft');
  await expect(count).toHaveAttribute('data-pg-tooltip','Кількість карток товарів: 1');
  const neighbor=stage.locator('[data-pg-card-offset="1"]');
  await expect(neighbor).toHaveAttribute('inert','');
  await expect(neighbor).toHaveAttribute('aria-hidden','true');
  await expect(current.getByRole('heading',{level:2})).toBeVisible();
  await expect(current.getByRole('heading',{level:2}).getByRole('link')).toHaveAttribute('href',/%5BID%5D=IN%7C147/);
  await expect(panel.getByRole('button',{name:'Ще не все'})).toBeDisabled();
  for(const label of ['Скопіювати UA','Скопіювати RU']){
    const copy=current.getByRole('button',{name:label});
    await expect(copy).toHaveAttribute('data-pg-tone','tertiary');
    await expect(copy).toHaveAttribute('data-pg-appearance','solid');
    await expect(copy).toHaveAttribute('data-pg-foreground','white');
    await expect(copy).toHaveCSS('color','rgb(255, 255, 255)');
    const idle=await copy.evaluate(el=>getComputedStyle(el).backgroundColor);
    expect(idle).toBe('rgb(255, 77, 0)');
    await copy.hover();
    await expect(copy).toHaveCSS('color','rgb(255, 255, 255)');
    await expect.poll(()=>copy.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(idle);
  }
  await page.mouse.move(0,0);
  const bounds=await current.boundingBox();
  expect(Math.abs(bounds.width-bounds.height)).toBeLessThan(3);
  const nextPage=page.getByRole('button',{name:'Наступна сторінка'});
  const prevPage=page.getByRole('button',{name:'Попередня сторінка'});
  const nextId=await neighbor.getAttribute('data-pg-card-preview-id');
  await nextPage.click();
  await expect(current).toHaveAttribute('data-pg-row-id',nextId);
  const previous=stage.locator('[data-pg-card-offset="-1"]');
  await expect(previous).toHaveAttribute('data-pg-card-preview-id','188');
  await expect(previous).toBeVisible();
  await expect(previous).toHaveAttribute('inert','');
  await expect(panel.locator('.pg-body-transition__exit')).toHaveCount(0);
  await prevPage.click();
  await expect(current).toHaveAttribute('data-pg-row-id','188');
  await expect(previous).toHaveCount(0);
  await stage.getByRole('checkbox').check();
  await expect(stage.locator('[data-pg-row-id="188"]')).toBeVisible();
  await expect(stage.getByRole('checkbox')).not.toBeChecked();
  reject=false;
  await stage.getByRole('checkbox').check();
  await expect(stage.locator('[data-pg-row-id="188"]')).toHaveCount(0);
  await expect(stage.locator('[data-pg-card-preview-id="188"]')).toHaveCount(0);
  await expect(stage.locator('[data-pg-row-id]')).toHaveCount(1);
  await expect(cloud).toHaveAttribute('data-test-backdrop','persistent');
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="Таблиця"]').click();
  await expect(cloud).toHaveCount(0);
  await expect(pageSizeFab).toBeVisible();
  await page.getByRole('tab',{name:'Виконані'}).click();
  await expect(rowFor(page)).toBeVisible();
  await expect(page.getByRole('radio',{name:'Картка',exact:true})).toHaveCount(0);
});


test('pending remembers card layout on route return and reload; done stays table',async({page})=>{
  await page.route('**/api/catalog-review-completion*',route=>route.fulfill({json:{completed:[]}}));
  await page.goto('/catalog-review');
  const switchMode=label=>page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="'+label+'"]').click();
  await switchMode('Картка');
  await expect(page.getByRole('region',{name:'Картка: До виконання'})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('pg:v1:catalog-review:pending:view')))).toBe('card');
  await page.getByRole('tab',{name:'Виконані'}).click();
  await expect(page.getByRole('tabpanel').locator('.pg-collection-view')).toHaveAttribute('data-pg-view','table');
  await page.getByRole('tab',{name:'До виконання'}).click();
  await expect(page.getByRole('radio',{name:'Картка',exact:true})).toBeChecked();
  await page.goto('/glossary');
  await page.goto('/catalog-review');
  await expect(page.getByRole('radio',{name:'Картка',exact:true})).toBeChecked();
  await page.reload();
  await expect(page.getByRole('radio',{name:'Картка',exact:true})).toBeChecked();
  await expect(page.getByRole('region',{name:'Картка: До виконання'}).locator('[data-pg-row-id]')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'Відкрити вибір кількості рядків'})).toHaveCount(0);
  await switchMode('Таблиця');
  await page.reload();
  await expect(page.getByRole('radio',{name:'Таблиця',exact:true})).toBeChecked();
});


test('card action requires title activation and successful copies of both languages for the active record',async({page,context})=>{
  let completed=[],reject=true;
  await page.addInitScript(()=>{
    let fail=true;
    window.allowReviewCopy=()=>{fail=false;};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      readText:async()=>'',writeText:async()=>{if(fail)throw Error('Clipboard blocked');}
    }});
  });
  await context.route('https://etalon.sport-atlet.ua/**',route=>route.fulfill({body:'Etalon fixture'}));
  await page.route('**/api/catalog-review-completion*',async route=>{
    if(route.request().method()==='PUT'){
      const {id,completed:checked}=route.request().postDataJSON();
      if(reject)return route.fulfill({status:409,json:{error:'Не підтверджено'}});
      completed=checked?[id]:[];
      return route.fulfill({json:{id,completed:checked}});
    }
    return route.fulfill({json:{completed}});
  });
  await page.goto('/catalog-review');
  await expect(rowFor(page)).toBeVisible();
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="Картка"]').click();
  const panel=page.getByRole('tabpanel'),card=panel.locator('[data-pg-row-id="188"]');
  const waiting=panel.getByRole('button',{name:'Ще не все'}),ready=panel.getByRole('button',{name:'Готово'});
  await expect(waiting).toBeDisabled();
  await expect(panel.getByRole('group',{name:'Завершення картки'})).toHaveAttribute('data-pg-size','xs');
  const popupPromise=page.waitForEvent('popup');
  await card.getByRole('heading').getByRole('link').click();
  const popup=await popupPromise;await popup.close();
  await card.getByRole('button',{name:'Скопіювати UA'}).click();
  await expect(waiting).toBeDisabled();
  await page.evaluate(()=>window.allowReviewCopy());
  await card.getByRole('button',{name:'Скопіювати RU'}).click();
  await expect(waiting).toBeDisabled();
  await card.getByRole('button',{name:'Скопіювати UA'}).click();
  await expect(ready).toBeEnabled();
  await expect(ready).toHaveAttribute('data-pg-tone','success');
  await expect(ready).toHaveAttribute('data-pg-appearance','soft');
  await expect(ready).toHaveCSS('font-size','24px');
  expect((await ready.boundingBox()).height).toBeGreaterThanOrEqual(96);
  await expect(panel.getByRole('group',{name:'Завершення картки'})).toHaveAttribute('data-pg-size','l');
  await ready.click();
  await expect(card).toBeVisible();
  await expect(ready).toBeEnabled();
  reject=false;
  await ready.click();
  await expect(card).toHaveCount(0);
  await expect(waiting).toBeDisabled();
});


test('copy uses the shared morphing button loading independently until clipboard settles',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{
    window.reviewClipboardWrites=0;
    window.reviewClipboardFinish=null;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      readText:async()=>'',
      writeText:()=>new Promise((resolve,reject)=>{
        window.reviewClipboardWrites++;
        window.reviewClipboardFinish=ok=>{if(ok)resolve();else reject(Error('Clipboard blocked'));};
      })
    }});
  });
  await page.route('**/api/catalog-review-completion*',route=>route.fulfill({json:{completed:[]}}));
  await page.goto('/catalog-review');
  await expect(rowFor(page)).toBeVisible();
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="Картка"]').click();
  const card=page.getByRole('tabpanel').locator('[data-pg-row-id="188"]');
  const ua=card.getByRole('button',{name:'Скопіювати UA'});
  const ru=card.getByRole('button',{name:'Скопіювати RU'});
  for(const [button,other,ok] of [[ua,ru,true],[ru,ua,false]]){
    const before=await button.boundingBox();
    await button.click();
    await expect(button).toHaveAttribute('data-pg-loading','true');
    await expect(button).toHaveAttribute('aria-busy','true');
    await expect(other).not.toHaveAttribute('data-pg-loading','true');
    const shape=await button.evaluate(el=>getComputedStyle(el,'::after').animationName);
    expect(shape).toContain('pg-button-loading-morph');
    const during=await button.boundingBox();
    expect(during.width).toBeCloseTo(before.width,1);
    expect(during.height).toBeCloseTo(before.height,1);
    const writes=await page.evaluate(()=>window.reviewClipboardWrites);
    await button.evaluate(el=>el.click());
    expect(await page.evaluate(()=>window.reviewClipboardWrites)).toBe(writes);
    await expect.poll(()=>page.evaluate(()=>typeof window.reviewClipboardFinish)).toBe('function');
    await page.evaluate(ok=>{window.reviewClipboardFinish(ok);window.reviewClipboardFinish=null;},ok);
    await expect(button).not.toHaveAttribute('data-pg-loading','true');
    await expect(button).not.toHaveAttribute('aria-busy','true');
    await expect(button).toBeEnabled();
  }
  await expect(page.getByRole('button',{name:'Ще не все'})).toBeDisabled();
});
