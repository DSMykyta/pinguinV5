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
const root=page=>page.locator('#pg-instruments-panel-e-additives .pg-collection-view');
const mode=async(page,label)=>{
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="'+label+'"]').click();
  await expect(page.getByRole('radio',{name:label,exact:true})).toBeChecked();
};

test('365 records share tiles/table, six columns, language search, details and remembered mode',async({page})=>{
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>route.fulfill({json:{rows}}));
  await page.goto('/instruments');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(25);
  await expect(page.getByRole('radio',{name:'Плитки',exact:true})).toBeChecked();
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveText('Барвник');
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveAttribute('data-pg-tone','secondary');
  await expect(root(page).locator('.pg-e-additives__types .pg-badge').first()).toHaveAttribute('data-pg-appearance','soft');
  await expect(root(page).locator('.pg-e-additives__photo')).toHaveCount(25);
  await expect(root(page).locator('.pg-e-additives__photo img')).toHaveCount(0);
  await expect(root(page).locator('.pg-e-additives__photo').first()).toBeEmpty();
  await expect(root(page).getByRole('listitem').first().locator('h3')).toHaveText('Добавка 0');
  await expect(root(page).getByRole('listitem').first().locator('[lang="ru"], [lang="en"]')).toHaveCount(0);
  await mode(page,'Таблиця');
  await expect(root(page).getByRole('columnheader')).toHaveCount(6);
  await expect(root(page).locator('thead .pg-collection-view__column-name')).toHaveText(['E-код','Тип','Фото','Назва','название','name']);
  await expect(root(page).locator('tbody tr')).toHaveCount(25);
  await expect(root(page).locator('tbody td[data-pg-column="photoUrl"]').first()).toHaveText('');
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
  await expect(dialog.getByText('Розлоге пояснення: Повне пояснення 364',{exact:true})).toBeVisible();
  await dialog.getByRole('button',{name:'Закрити',exact:true}).click();
  await page.getByRole('searchbox',{name:'Шукати E-добавки'}).fill('');
  await page.locator('[data-pg-action="page-fab-toggle"]').click();
  await page.getByRole('button',{name:'Усі добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(365);
  await mode(page,'Таблиця');
  await expect(root(page).locator('tbody tr')).toHaveCount(365);
  await page.reload();
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(page.getByRole('radio',{name:'Таблиця',exact:true})).toBeChecked();
});

test('failed refresh retains every loaded record',async({page})=>{
  let failed=false;
  await page.route('**/api/sheets-read?source=translationEAdditives',route=>failed?route.fulfill({status:503,json:{error:'offline'}}):route.fulfill({json:{rows}}));
  await page.goto('/instruments');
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
  await page.goto('/instruments');
  await page.getByRole('tab',{name:'E-добавки',exact:true}).click();
  await expect(root(page).getByRole('listitem')).toHaveCount(3);
  const first=root(page).getByRole('listitem').first();
  const badges=first.locator('.pg-collection-view__tile-controls .pg-badge');
  await expect(badges).toHaveText(['Антизлежувач','+2']);
  await expect(root(page).getByRole('listitem').nth(1).locator('.pg-badge')).toHaveText(['Емульгатор']);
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
