/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CELL EDITOR E2E                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє floating edit і нерухому таблицю.                                               ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Tools.                                                                         ║
 * ║ ПУБЛІЧНИЙ API: playwright test tests/e2e/cell-editor.spec.js                                           ║
 * ║ ПРИНЦИП: Реальний shared CollectionView.                                                               ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('cell editing opens above the table without moving rows and saves from the right', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Макети даних'}).click();
  const table=page.locator('#pg-tools-panel-data-views table');
  await expect(table).toBeVisible();
  const row=table.locator('tbody tr').first();
  const cell=row.locator('td[data-pg-column="products"]');
  const next=row.locator('td[data-pg-column="skus"]');
  const below=table.locator('tbody tr').nth(1);
  const before=await Promise.all([cell.boundingBox(),next.boundingBox(),below.boundingBox()]);
  const original=(await cell.innerText()).trim();
  await cell.dblclick();
  const editor=page.getByRole('dialog',{name:'Редагувати: Товари'});
  const input=editor.getByRole('spinbutton',{name:'Товари'});
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(original);
  await expect(editor.locator('.pg-cell-editor__actions > button')).toHaveCount(2);
  const save=editor.getByRole('button',{name:'Зберегти'});
  const cancel=editor.getByRole('button',{name:'Скасувати'});
  expect((await save.boundingBox()).x).toBeGreaterThan((await input.boundingBox()).x+(await input.boundingBox()).width-1);
  expect((await cancel.boundingBox()).x).toBeGreaterThan((await save.boundingBox()).x);
  expect(await Promise.all([cell.boundingBox(),next.boundingBox(),below.boundingBox()])).toEqual(before);
  await input.fill('-1');
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-invalid','true');
  await input.fill('777');
  await save.click();
  await expect(editor).toBeHidden();
  await expect(cell).toHaveText('777');
  await cell.press('F2');
  await input.fill('888');
  await input.press('Escape');
  await expect(editor).toBeHidden();
  await expect(cell).toHaveText('777');
  expect(await Promise.all([cell.boundingBox(),next.boundingBox(),below.boundingBox()])).toEqual(before);
  await cell.dblclick();
  await table.locator('..').evaluate(el=>el.scrollTop+=100);
  await expect(editor).toBeHidden();
});
