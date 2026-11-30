/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY EDITOR E2E
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка CRUD через спільний інтерфейс.
 * ║ ЗАЛЕЖНОСТІ: Playwright, glossary writer fixture.
 * ║ ПУБЛІЧНИЙ API: npm run test:e2e.
 * ║ ПРИНЦИП: Жодного запису в живу книгу.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import {test,expect} from '@playwright/test';
import {TERM_COLUMNS,INVARIANT_COLUMNS} from '../../src/core/glossary.js';
import {planGlossaryMutation} from '../../server/integrations/glossary-writer.js';

test('glossary FAB adds, name opens editor, save and confirmed delete update the collection',async({page})=>{
  let snapshot={terms:[TERM_COLUMNS,['1','ingredient','кава','кофе','coffee']],units:[TERM_COLUMNS],invariants:[INVARIANT_COLUMNS]};
  let highWater=1,mutations=0;
  await page.route('**/api/glossary',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:snapshot});
    try{
      const plan=planGlossaryMutation(snapshot,route.request().postDataJSON(),highWater);
      snapshot=plan.snapshot;highWater=plan.highWater;mutations++;
      return route.fulfill({json:{snapshot,entry:plan.entry}});
    }catch(error){return route.fulfill({status:409,json:{error:error.message}});}
  });
  await page.goto('/instruments');
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  await expect(page.getByRole('button',{name:'Редагувати: кава',exact:true})).toBeVisible();
  const fab=page.locator('[data-pg-action="aside-fab-toggle"]');
  await expect(fab).toHaveAccessibleName('Додати запис');
  await expect(fab).not.toHaveAttribute('aria-expanded','false');
  await fab.click();
  const add=page.getByRole('dialog',{name:'Додати запис',exact:true});
  await expect(add).toBeVisible();
  await expect(add).toHaveClass(/pg-dialog--workspace/);
  await expect(add.getByText('Артикул: після збереження')).toBeVisible();
  await add.locator('[data-pg-action="dialog-confirm"]').click();
  await expect(add).toBeVisible();expect(mutations).toBe(0);
  await add.getByRole('textbox',{name:'Українська / позначення',exact:true}).fill('какао');
  await add.getByRole('textbox',{name:'Російська',exact:true}).fill('какао');
  await add.getByRole('textbox',{name:'Англійська',exact:true}).fill('cocoa');
  await add.locator('[data-pg-action="dialog-confirm"]').click();
  await expect(add).toBeHidden();
  await page.getByRole('button',{name:'Редагувати: какао',exact:true}).click();
  const edit=page.getByRole('dialog',{name:'Редагувати «какао»',exact:true});
  await expect(edit).toBeVisible();
  await expect(edit).toHaveClass(/pg-dialog--workspace/);
  await expect(edit.getByText('Артикул: 2',{exact:true})).toBeVisible();
  const category=edit.locator('.pg-select .pg-listbox__trigger');
  await expect(category).toBeEnabled();
  await category.click();
  await edit.getByRole('option',{name:'Нутрієнт',exact:true}).click();
  await edit.getByRole('textbox',{name:'Англійська',exact:true}).fill('cocoa powder');
  await edit.locator('[data-pg-action="dialog-confirm"]').click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('cell',{name:'cocoa powder',exact:true})).toBeVisible();
  expect(snapshot.terms.find(r=>r[0]==='2')[1]).toBe('nutrient');
  await page.getByRole('button',{name:'Редагувати: какао',exact:true}).click();
  await edit.locator('[data-pg-action="dialog-delete"]').click();
  const decision=page.getByRole('alertdialog',{name:'Видалити',exact:true});
  await decision.getByRole('button',{name:'Скасувати',exact:true}).click();
  expect(mutations).toBe(2);
  await edit.locator('[data-pg-action="dialog-delete"]').click();
  await decision.getByRole('button',{name:'Видалити',exact:true}).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('button',{name:'Редагувати: какао',exact:true})).toHaveCount(0);
  expect(mutations).toBe(3);
  await page.reload();
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  await expect(page.getByRole('button',{name:'Редагувати: кава',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Редагувати: какао',exact:true})).toHaveCount(0);
});

test('trade names expose all three language fields and retain the shared dirty guard',async({page})=>{
  const snapshot={terms:[TERM_COLUMNS,['1','ingredient','кава','кофе','coffee']],units:[TERM_COLUMNS],invariants:[INVARIANT_COLUMNS]};
  await page.route('**/api/glossary',route=>route.fulfill({json:snapshot}));
  await page.goto('/instruments');
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  const fab=page.locator('[data-pg-action="aside-fab-toggle"]');
  await expect(fab).toHaveAccessibleName('Додати запис');
  await fab.click();
  const add=page.getByRole('dialog',{name:'Додати запис',exact:true});
  await add.locator('.pg-select .pg-listbox__trigger').click();
  await add.getByRole('option',{name:'Торгова назва',exact:true}).click();
  for(const name of ['Українська / позначення','Російська','Англійська'])
    await expect(add.getByRole('textbox',{name,exact:true})).toBeEditable();
  await add.locator('[data-pg-action="dialog-dismiss"]').click();
  const decision=page.getByRole('alertdialog',{name:'Відкинути зміни'});
  await expect(decision).toBeVisible();
  await expect(add).toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
  await decision.getByRole('button',{name:'Скасувати'}).click();
  await expect(decision).toHaveCount(0);
  await expect(add).not.toHaveCSS('border-top-color','rgba(0, 0, 0, 0)');
});

 test('mobile glossary retains columns, search and details with existing controls',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/glossary',route=>route.fulfill({json:{terms:[TERM_COLUMNS,['1','ingredient','кава','кофе','coffee','кава зернова']],units:[TERM_COLUMNS],invariants:[INVARIANT_COLUMNS]}}));
  await page.goto('/instruments');
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  const panel=page.locator('#pg-instruments-panel-glossary');
  const row=panel.locator('tbody tr').first();
  await expect(row.locator('[data-pg-column="en"]')).toBeVisible();
  const category=row.locator('[data-pg-column="category"]');
  await expect(category).toBeHidden();
  await row.locator('[data-pg-action="mobile-record-details"]').click();
  await expect(category).toBeVisible();
  const columns=page.locator('.pg-shell__footer').getByRole('button',{name:'Стовпці: сортування та фільтри'});
  await expect(columns).toBeVisible();
  await columns.click();
  await expect(panel.locator('thead')).toBeVisible();
  await columns.click();
  await expect(panel.locator('thead')).toBeHidden();
  await page.locator('.pg-shell__footer [data-pg-action="site-search-open"]').click();
  await page.locator('.pg-shell__footer').getByRole('searchbox').fill('coffee');
  await expect(row.locator('[data-pg-column="en"]')).toBeVisible();
  expect(await panel.locator('.pg-collection-view__table-scroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
});
