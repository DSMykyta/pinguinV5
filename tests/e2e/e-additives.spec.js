/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E-ADDITIVES E2E
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка режимів, мов, усіх записів та відновлення.
 * ║ ЗАЛЕЖНОСТІ: Playwright і контрольована відповідь Sheets.
 * ║ ПУБЛІЧНИЙ API: npm run test:e2e.
 * ║ ПРИНЦИП: Реальний інтерфейс; жодного запису в живу книгу.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import {test,expect} from '@playwright/test';
import {E_ADDITIVE_COLUMNS} from '../../src/core/e-additives.js';
const rows=[E_ADDITIVE_COLUMNS,...Array.from({length:365},(_,i)=>[
  'E'+(1000+i),'Добавка '+i,'Добавка RU '+i,'Additive '+i,'','','','https://example.org',
  i%2?'Стабілізатор':'Барвник','Коротке пояснення '+i,'Повне пояснення '+i,''
])];
const root=page=>page.locator('#pg-glossary-panel-e-additives .pg-collection-view');
const mode=async(page,label)=>{
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="'+label+'"]').click();
  await expect(page.getByRole('radio',{name:label,exact:true})).toBeChecked();
};

test('365 records share tiles/table, six columns, language search, details and remembered mode',async({page})=>{
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(25);
  await expect(page.getByRole('radio',{name:'Плитки',exact:true})).toBeChecked();
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveText('Барвник');
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveAttribute('data-pg-tone','neutral');
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveAttribute('data-pg-appearance','soft');
  await expect(root(page).locator('.pg-e-additives__photo')).toHaveCount(25);
  await expect(root(page).locator('.pg-e-additives__photo img[data-pg-image-fallback="true"]')).toHaveCount(25);
  const firstTile=root(page).getByRole('listitem').first();
  const photo=firstTile.locator('.pg-e-additives__photo');
  const id=photo.locator('.pg-e-additives__head .pg-badge');
  await expect(id).toHaveText('E1000');
  await expect(id).toHaveAttribute('data-pg-tone','neutral');
  await expect(firstTile.locator('.pg-e-additives__content')).not.toContainText('E1000');
  await expect(firstTile.locator('.pg-e-additives__content p')).toHaveText('Коротке пояснення 0');
  await expect(firstTile.locator('h3')).toHaveCSS('text-overflow','ellipsis');
  await expect(firstTile.locator('.pg-e-additives__content p')).toHaveCSS('-webkit-line-clamp','3');
  const rowTypography=await firstTile.locator('.pg-e-additives__content p').evaluate(node=>{const s=getComputedStyle(node);return {size:s.fontSize,line:s.lineHeight};});
  const geometry=await photo.evaluate(node=>{
    const p=node.getBoundingClientRect();
    const id=node.querySelector('.pg-e-additives__head .pg-badge').getBoundingClientRect();
    const type=node.querySelector('.pg-e-additives__types .pg-badge').getBoundingClientRect();
    return {idLeft:id.left-p.left,idBottom:p.bottom-id.bottom,typeTop:type.top-p.top,typeRight:p.right-type.right};
  });
  expect(geometry.idLeft).toBeGreaterThanOrEqual(0);
  expect(geometry.idLeft).toBeLessThan(16);
  expect(geometry.idBottom).toBeGreaterThanOrEqual(0);
  expect(geometry.idBottom).toBeLessThan(16);
  expect(geometry.typeTop).toBeGreaterThanOrEqual(0);
  expect(geometry.typeTop).toBeLessThan(16);
  expect(geometry.typeRight).toBeGreaterThanOrEqual(0);
  expect(geometry.typeRight).toBeLessThan(16);
  await expect(root(page).getByRole('listitem').first().locator('h3')).toHaveText('Добавка 0');
  await expect(root(page).getByRole('listitem').first().locator('[lang="ru"], [lang="en"]')).toHaveCount(0);
  await mode(page,'Таблиця');
  await expect(root(page).getByRole('columnheader')).toHaveCount(6);
  await expect(root(page).locator('thead .pg-collection-view__column-name')).toHaveText(['E-код','Тип','Фото','Назва','название','name']);
  await expect(root(page).locator('tbody tr')).toHaveCount(25);
  await expect(root(page).locator('tbody td[data-pg-column="type"] .pg-badge').first()).toHaveAttribute('data-pg-tone','secondary');
  await expect(root(page).locator('tbody td[data-pg-column="photoUrl"] img')).toHaveCount(0);
  const tableTypography=await root(page).locator('tbody td[data-pg-column="ua"]').first().evaluate(node=>{const s=getComputedStyle(node);return {size:s.fontSize,line:s.lineHeight};});
  expect(rowTypography).toEqual(tableTypography);
  const widths=await root(page).getByRole('columnheader').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
  expect(widths[0]).toBeLessThanOrEqual(105);
  expect(widths[1]).toBeLessThanOrEqual(185);
  expect(widths[2]).toBeLessThanOrEqual(89);
  expect(widths[3]).toBeGreaterThan(widths[1]);
  await page.getByRole('searchbox',{name:'Шукати E-добавки'}).fill('Additive 364');
  await expect(root(page).locator('tbody tr')).toHaveCount(1);
  await expect(root(page).getByRole('cell',{name:'E1364',exact:true})).toBeVisible();
  await mode(page,'Плитки');
  await expect(root(page).getByRole('listitem')).toHaveCount(1);
  await root(page).getByRole('button',{name:'Редагувати: Добавка 364',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'E1364 — Добавка 364',exact:true});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Опис',exact:true}).click();
  await expect(dialog.getByLabel('Розлоге пояснення',{exact:true})).toHaveValue('Повне пояснення 364');
  await dialog.locator('[data-pg-action="dialog-cancel"]').click();
  await page.getByRole('searchbox',{name:'Шукати E-добавки'}).fill('');
  await page.locator('[data-pg-action="page-fab-toggle"]').click();
  await page.getByRole('button',{name:'Усі добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(365);
  await mode(page,'Таблиця');
  await expect(root(page).locator('tbody tr')).toHaveCount(365);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('pg:v1:e-additives:view')))).toBe('table');
  await page.goto('/catalog-review');
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(page.getByRole('radio',{name:'Таблиця',exact:true})).toBeChecked();
  await page.reload();
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(page.getByRole('radio',{name:'Таблиця',exact:true})).toBeChecked();
});

test('failed refresh retains every loaded record',async({page})=>{
  let failed=false;
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>failed?route.fulfill({status:503,json:{error:'offline'}}):route.fulfill({json:{rows}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(25);
  failed=true;
  await page.getByRole('button',{name:'Оновити з Google Sheets',exact:true}).click();
  await expect(page.getByText('Google Sheets недоступний. Наявні дані збережено.',{exact:true})).toBeVisible();
  await expect(root(page).getByRole('listitem')).toHaveCount(25);
});

test('shared type filter lists functions separately and matches a member of a multi-value row',async({page})=>{
  const data=[E_ADDITIVE_COLUMNS,
    ['E100','Один','Один','One','','','','https://example.org','Антизлежувач; Емульгатор; Стабілізатор','Коротко','Розлого'],
    ['E101','Два','Два','Two','','','','https://example.org','Емульгатор','Коротко','Розлого'],
    ['E102','Три','Три','Three','','','','https://example.org','Барвник','Коротко','Розлого']];
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows:data}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(3);
  const first=root(page).getByRole('listitem').first();
  const badges=first.locator('.pg-e-additives__types .pg-badge');
  await expect(badges).toHaveText(['Антизлежувач','+2']);
  await expect(root(page).getByRole('listitem').nth(1).locator('.pg-e-additives__types .pg-badge')).toHaveText(['Емульгатор']);
  for(const badge of await badges.all())await expect(badge).toHaveAttribute('data-pg-tone','neutral');
  await badges.last().hover();
  await expect(page.getByRole('tooltip')).toHaveText('Антизлежувач Емульгатор Стабілізатор');
  await expect(page.getByRole('tooltip')).toHaveCSS('white-space','pre-line');
  const bounds=await first.evaluate(node=>{
    const photo=node.querySelector('.pg-e-additives__photo').getBoundingClientRect();
    const badge=node.querySelector('.pg-badge').getBoundingClientRect();
    return {photoTop:photo.top,photoBottom:photo.bottom,badgeTop:badge.top,badgeBottom:badge.bottom};
  });
  expect(bounds.badgeTop).toBeGreaterThanOrEqual(bounds.photoTop);
  expect(bounds.badgeBottom).toBeLessThan(bounds.photoBottom);
  await mode(page,'Таблиця');
  const tableBadges=root(page).locator('tbody tr').first().locator('.pg-badge');
  await expect(tableBadges).toHaveText(['Антизлежувач','+2']);
  await tableBadges.last().hover();
  await expect(page.getByRole('tooltip')).toHaveText('Антизлежувач Емульгатор Стабілізатор');
  await expect(root(page).locator('tbody tr').nth(1).locator('.pg-badge')).toHaveText(['Емульгатор']);
  await root(page).getByRole('button',{name:'Фільтр: Тип',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Фільтр: Тип',exact:true});
  await expect(panel.locator('.pg-collection-view__filter-option')).toHaveCount(4);
  expect((await panel.locator('.pg-collection-view__filter-option').allTextContents()).some(value=>value.includes(';'))).toBe(false);
  const all=panel.getByRole('checkbox',{name:'Всі',exact:true});
  await all.uncheck();
  await panel.getByRole('checkbox',{name:'Емульгатор',exact:true}).check();
  await expect(root(page).locator('tbody tr')).toHaveCount(2);
  await expect(root(page).locator('tbody tr')).toContainText(['E100','E101']);
});


test('long Ukrainian title and short description are visually clamped without truncating source text',async({page})=>{
  const name='Дуже довга українська назва технологічної харчової добавки з багатьма уточненнями';
  const description='Коротке пояснення харчової добавки та її технологічного призначення. '.repeat(8).trim();
  const data=[E_ADDITIVE_COLUMNS,['E341(ii)',name,'Название','Name','','','','https://example.org','Розпушувач; Стабілізатор',description,'Повне пояснення','']];
  await page.route('**/api/glossary',route=>{
    if(route.request().method()!=='POST')return route.fulfill({json:{available:false}});
    const {action,expected,data:updated}=route.request().postDataJSON();
    expect(action).toBe('editEAdditive');expect(expected).toEqual(data[1]);
    data[1]=updated;
    return route.fulfill({json:{saved:true}});
  });
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows:data}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  const tile=root(page).getByRole('listitem').first();
  await expect(tile.locator('h3')).toHaveText(name);
  await expect(tile.locator('.pg-e-additives__content p')).toHaveText(description);
  expect(await tile.locator('h3').evaluate(node=>node.scrollWidth>node.clientWidth)).toBe(true);
  expect(await tile.locator('.pg-e-additives__content p').evaluate(node=>{
    const line=parseFloat(getComputedStyle(node).lineHeight);
    return node.scrollHeight>node.clientHeight&&Math.abs(node.clientHeight-line*3)<2;
  })).toBe(true);
  await tile.locator('h3').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await tile.locator('.pg-e-additives__content p').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const open=tile.getByRole('button',{name:'Редагувати: '+name,exact:true});
  await expect(tile.locator('.pg-e-additives__photo > .pg-collection-view__tile-open')).toHaveCount(1);
  await open.click({position:{x:40,y:40}});
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByLabel('Коротке пояснення',{exact:true})).toHaveValue(description);
  await dialog.getByRole('group',{name:'Назви',exact:true}).getByRole('textbox',{name:'Українська',exact:true}).fill('Відредагована добавка');
  await dialog.getByRole('button',{name:'Синоніми',exact:true}).click();
  await dialog.getByRole('group',{name:'Синоніми',exact:true}).getByRole('textbox',{name:'Українська',exact:true}).fill('альфа, бета | гамма');
  await dialog.locator('[data-pg-action="dialog-confirm"]').click();
  await expect(dialog).toHaveCount(0);
  await expect(tile.locator('h3')).toHaveText('Відредагована добавка');
  await page.reload();
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(tile.locator('h3')).toHaveText('Відредагована добавка');
  await tile.getByRole('button',{name:'Редагувати: Відредагована добавка',exact:true}).click({position:{x:40,y:40}});
  await dialog.getByRole('button',{name:'Синоніми',exact:true}).click();
  await expect(dialog.getByRole('group',{name:'Синоніми',exact:true}).getByRole('textbox',{name:'Українська',exact:true})).toHaveValue('альфа; бета; гамма');
});


test('E-additives keep five tile columns and hide density settings at every viewport',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('pg:v1:e-additives:view:density',JSON.stringify('comfortable')));
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows}}));
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  const collection=root(page),tiles=collection.getByRole('list',{name:'Плитки: E-добавки'});
  await expect(collection.getByRole('listitem')).toHaveCount(25);
  await expect(collection).toHaveAttribute('data-pg-density','compact');
  const tracks=()=>tiles.evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(/\\s+/).length);
  expect(await tracks()).toBe(5);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await expect(page.locator('#pg-aside-panel').getByRole('radiogroup',{name:'Щільність відображення'})).toHaveCount(0);
  await mode(page,'Таблиця');
  await expect(collection).toHaveAttribute('data-pg-density','compact');
  await mode(page,'Плитки');
  expect(await tracks()).toBe(5);
  await page.setViewportSize({width:600,height:900});
  expect(await tracks()).toBe(5);
  expect(await tiles.evaluate(node=>node.scrollWidth>node.clientWidth)).toBe(true);
});


test('portrait, landscape and missing photos share stable tile geometry and fixed table thumbnails',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const data=[E_ADDITIVE_COLUMNS,...[['E100','https://example.org/portrait.svg'],['E101','https://example.org/landscape.svg'],['E102',''],['E103','https://example.org/broken.svg']].map(([code,url])=>[code,'Назва '+code,'Название '+code,'Name '+code,'','','','https://example.org','Барвник','Коротке пояснення','Повне пояснення',url])];
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows:data}}));
  await page.route('https://example.org/*.svg',route=>{
    if(route.request().url().includes('broken'))return route.fulfill({status:404,body:''});
    const portrait=route.request().url().includes('portrait');
    return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="'+(portrait?100:1200)+'" height="'+(portrait?1200:100)+'"><rect width="100%" height="100%" fill="gray"/></svg>'});
  });
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  const collection=root(page),photos=collection.locator('.pg-e-additives__photo');
  await expect(photos).toHaveCount(4);
  const fallback=photos.locator('img[data-pg-image-fallback="true"]');
  await expect(fallback).toHaveCount(2);
  await expect.poll(()=>photos.locator('img.pg-photo-charm__image').evaluateAll(nodes=>nodes.filter(img=>img.complete&&img.naturalWidth>0).length)).toBe(4);
  await expect(photos.nth(2).locator('img.pg-photo-charm__image')).toHaveAttribute('alt','');
  await expect(photos.first().locator('img.pg-photo-charm__image')).toHaveAttribute('src','https://example.org/portrait.svg');
  await expect(photos.locator('.pg-photo-charm__aura')).toHaveCount(4);
  for(const photo of await photos.all()){
    const source=await photo.locator('.pg-photo-charm__image').getAttribute('src');
    await expect(photo.locator('.pg-photo-charm__aura')).toHaveAttribute('src',source);
    await expect(photo.locator('.pg-photo-charm__image')).toHaveCSS('object-fit','cover');
    await expect(photo.locator('.pg-photo-charm__fill')).toHaveCount(0);
  }
  const dimensions=await photos.evaluateAll(nodes=>nodes.map(n=>({width:n.clientWidth,height:n.clientHeight,card:n.closest('article').getBoundingClientRect().height})));
  for(const d of dimensions){expect(Math.abs(d.width/d.height-1.5)).toBeLessThan(.03);expect(Math.abs(d.card-dimensions[0].card)).toBeLessThan(2);}
  await mode(page,'Таблиця');
  await expect(photos).toHaveCount(2);
  await expect(photos.locator('.pg-photo-charm__aura')).toHaveCount(0);
  await expect(photos.locator('img[data-pg-image-fallback="true"]')).toHaveCount(0);
  await expect(root(page).locator('tbody td[data-pg-column="photoUrl"]').nth(2)).toBeEmpty();
  await expect(root(page).locator('tbody td[data-pg-column="photoUrl"]').nth(3)).toBeEmpty();
  for(const d of await photos.evaluateAll(nodes=>nodes.map(n=>({width:n.clientWidth,height:n.clientHeight}))))expect(d).toEqual({width:56,height:42});
});


test('full photo, no duplicate fallback in five columns, no rotation and external hover glow',async({page})=>{
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  const tiles=root(page).getByRole('listitem');
  await expect(tiles).toHaveCount(25);
  const sources=await root(page).locator('.pg-photo-charm__image').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')));
  expect(new Set(sources).size).toBe(25);
  const tile=tiles.first(),photo=tile.locator('.pg-e-additives__photo');
  const image=photo.locator('.pg-photo-charm__image'),aura=photo.locator('.pg-photo-charm__aura');
  await expect.poll(()=>image.evaluate(n=>n.complete&&n.naturalWidth>0)).toBe(true);
  await expect(image).toHaveCSS('object-fit','cover');
  await expect(photo.locator('.pg-photo-charm__fill')).toHaveCount(0);
  const geometry=await photo.evaluate(n=>{const p=n.getBoundingClientRect(),i=n.querySelector('.pg-photo-charm__image').getBoundingClientRect();return [Math.abs(p.width-i.width),Math.abs(p.height-i.height),Math.abs(p.top-i.top),Math.abs(p.left-i.left)];});
  geometry.forEach(n=>expect(n).toBeLessThan(1));
  await expect(aura).toHaveCSS('display','none');
  await tile.hover();
  const glow=page.locator('.pg-photo-charm__glow:popover-open');
  await expect(glow).toHaveCount(1);
  await expect(glow.locator('img')).toHaveCSS('opacity','0.55');
  await expect(glow).toHaveCSS('pointer-events','none');
  await expect(glow).toHaveCSS('clip-path',/^path\(evenodd,.* a ?[1-9]/i);
  expect(await glow.evaluate(node=>node.parentElement===document.body)).toBe(true);
  const bounds=await glow.evaluate(node=>{const g=node.getBoundingClientRect(),s=document.querySelector('#pg-glossary-panel-e-additives .pg-collection-view__tiles').getBoundingClientRect();return {left:g.left<s.left,top:g.top<s.top};});
  expect(bounds).toEqual({left:true,top:true});
  await expect(aura).toHaveCSS('display','none');
  const card=tile.locator('.pg-collection-view__card');
  await expect(card).toHaveCSS('overflow','hidden');
  await expect(card).toHaveCSS('border-top-left-radius',/^[1-9]/);
  const matrix=await tile.locator('.pg-collection-view__tile-surface').evaluate(n=>{const m=new DOMMatrix(getComputedStyle(n).transform);return [m.b,m.c];});
  expect(matrix).toEqual([0,0]);
  await page.mouse.move(1,1);
  await expect(glow).toHaveCount(0);
  await tile.hover();
  await expect(glow).toHaveCount(1);
  const scrollport=root(page).locator('.pg-collection-view__tiles');
  const scrollTo=top=>scrollport.evaluate(async(node,offset)=>{
    const ended=new Promise(resolve=>node.addEventListener('scrollend',resolve,{once:true}));
    node.scrollTop=offset;
    await ended;
    // The hover debounce also covers wheel/momentum events between frames.
    await new Promise(resolve=>setTimeout(resolve,110));
  },top);
  await scrollTo(100);
  await expect(glow).toHaveCount(0);
  // A scroll under a stationary mouse cannot reactivate the glow.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(glow).toHaveCount(0);
  // Hover the remaining visible portion of a photo clipped behind the header.
  const box=await scrollport.boundingBox();
  const photoBox=await photo.boundingBox();
  const x=photoBox.x+photoBox.width/2,y=box.y+5;
  await page.mouse.move(x,y);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(glow).toHaveCount(0);
  // Restore the scrollport, then deliberately move into a fully visible card.
  await scrollTo(0);
  await page.mouse.move(1,1);
  await tile.hover();
  await expect(glow).toHaveCount(1);
  await page.mouse.wheel(0,140);
  await expect(glow).toHaveCount(0);
  await expect.poll(()=>scrollport.evaluate(node=>node.scrollTop)).toBeGreaterThan(0);
  await expect(glow).toHaveCount(0);
});


test('E editor uses the global empty photo state, never decorative tiles, and saves one real URL',async({page})=>{
  const data=[E_ADDITIVE_COLUMNS,['E100','Назва','Название','Name','','','','https://example.org','Барвник','Коротке','Повне','']];
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows:data}}));
  await page.route('https://example.org/photo.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="gray"/></svg>'}));
  let written;
  await page.route('**/api/glossary',route=>{if(route.request().method()==='POST'){written=route.request().postDataJSON();return route.fulfill({json:{saved:true}});}return route.continue();});
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).locator('img[data-pg-image-fallback="true"]')).toHaveCount(1);
  await root(page).getByRole('button',{name:'Редагувати: Назва',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'E100 — Назва',exact:true});
  const types=dialog.locator('.pg-listbox__trigger');
  await expect(types).toBeVisible();
  await types.click();
  await expect(page.getByRole('listbox',{name:'Типи'})).toHaveAttribute('aria-multiselectable','true');
  await page.keyboard.press('Escape');
  await dialog.getByRole('button',{name:'Фото',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'Опис',exact:true})).toHaveCount(1);
  const gallery=dialog.locator('.pg-photo-gallery');
  await expect(gallery).toBeVisible();
  await expect(gallery.locator('.pg-empty-state .pg-cloud-gradient')).toHaveCount(1);
  await expect(gallery.locator('img')).toHaveCount(0);
  await expect(dialog.locator('img[data-pg-image-fallback="true"]')).toHaveCount(0);
  await gallery.getByRole('textbox',{name:'URL зображення'}).fill('https://example.org/photo.svg');
  await gallery.getByRole('button',{name:'Додати URL фото'}).click();
  await expect(gallery.locator('.pg-photo-charm__image')).toHaveAttribute('src','https://example.org/photo.svg');
  await expect(gallery.locator('.pg-empty-state')).toHaveCount(0);
  const viewport=dialog.locator('.pg-section-navigator__viewport');
  await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(2);
  await dialog.getByRole('button',{name:'Зберегти',exact:true}).click();
  await expect.poll(()=>written?.data?.at(-1)).toBe('https://example.org/photo.svg');
});


test('E-number information dialog reads ordinary text paragraphs from Google Docs',async({page})=>{
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows:[['e_code','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','source_url'],['E100','Куркумін','Куркумин','Curcumin','','','','https://example.org']],potentiallyTruncated:false}}));
  await page.route('**/api/sheets-read?source=eAdditiveGuide',route=>route.fulfill({json:{paragraphs:[{text:'Тестова група',heading:true},{text:'Опис із Google Docs',heading:false}]}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await page.getByRole('button',{name:'Довідка про E-номери',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Харчові добавки: E-номери'});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading',{name:'Тестова група'})).toBeVisible();
  await expect(dialog.getByText('Опис із Google Docs')).toBeVisible();
  await expect(dialog.locator('table')).toHaveCount(0);
  await expect(dialog.getByRole('link',{name:/Відкрити текст довідки/})).toBeVisible();
  await dialog.getByRole('button',{name:'Зрозуміло'}).click();
  await expect(dialog).toHaveCount(0);
});


test('guide still shows text with the older production backend',async({page})=>{
  await page.route('**/api/sheets-read?source=eAdditiveGuide',route=>route.fulfill({status:404,json:{error:'Unsupported sheet source'}}));
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await page.getByRole('button',{name:'Довідка про E-номери',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Харчові добавки: E-номери'});
  await expect(dialog.getByRole('heading',{name:'E100–E199 · Барвники',exact:true})).toBeVisible();
  await expect(dialog.locator('table')).toHaveCount(0);
  await expect(dialog.getByText('Показано збережену копію довідки.',{exact:false})).toBeVisible();
});
