/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR BROWSER TESTS                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка окремої сторінки та спільної табличної основи.                              ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Instruments, Tools demos.                                                  ║
 * ║ ПУБЛІЧНИЙ API: Browser E2E.                                                                        ║
 * ║ ПРИНЦИП: Демонстрації не замінено, стан ізольований.                                               ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('real instruments page has a native table without framed fields or demo content', async ({ page }) => {
  await page.goto('/instruments');
  const panel = page.locator('#pg-instruments-panel-tables');
  const rows = panel.locator('table.pg-table tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator('td').nth(1)).toHaveText('Пищевая ценность');
  await expect(panel.locator('caption, input, textarea, .pg-field, .pg-input, .pg-collection-view, .pg-tools-toast-demo')).toHaveCount(0);
  await expect(rows.first().locator('td')).toHaveCount(4);
  await rows.first().hover();
  await expect(rows.first().getByRole('button', { name: 'Перемістити рядок' })).toBeVisible();
  await expect(rows.first().getByRole('button', { name: 'Дії рядка' })).toBeVisible();
  const amount = rows.first().locator('td').nth(2);
  await amount.dblclick();
  const edit = page.getByRole('dialog', { name: 'Редагувати: Кількість' });
  await edit.getByRole('textbox').fill('25 г');
  await edit.getByRole('button', { name: 'Зберегти' }).click();
  await expect(edit).toBeHidden();
  await expect(amount).toHaveText('25 г');
  await expect(panel.locator('input, textarea')).toHaveCount(0);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await expect(add).toHaveCSS('justify-content', 'flex-start');
  await add.click();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).locator('td').nth(1).dblclick();
  const nameEdit = page.getByRole('dialog', { name: 'Редагувати: Назва' });
  await nameEdit.getByRole('textbox').fill('Білки');
  await nameEdit.getByRole('button', { name: 'Зберегти' }).click();
  await expect(nameEdit).toBeHidden();
  await expect(rows.nth(1).locator('td').nth(1)).toHaveText('Білки');
  await expect(amount).toHaveText('25 г');
  await rows.nth(1).hover();
  await rows.nth(1).getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitem', { name: 'Перемістити вище' }).click();
  await expect(rows.first().locator('td').nth(1)).toHaveText('Білки');
  await page.goto('/tools');
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-toast-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-wave-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-thinking-progress-demo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Вітання Pinguin V6' })).toBeVisible();
  await expect(page.locator('#pg-instruments-panel-tables')).toHaveCount(0);
});

test('table geometry stays in workspace in pinned and narrow modes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const table = page.locator('#pg-instruments-panel-tables .pg-table');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-aside-mode', 'docked');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => {
      const [a, b] = await Promise.all([table.boundingBox(), page.locator('.pg-shell__content').boundingBox()]);
      return a.x >= b.x - 1 && a.x + a.width <= b.x + b.width + 1;
    }).toBe(true);
    await expect.poll(async () => table.locator('tbody tr').first().locator('td').evaluateAll(cells => {
      const a = cells[1].getBoundingClientRect().width;
      const b = cells[2].getBoundingClientRect().width;
      return Math.round(100 * a / (a + b));
    })).toBe(70);
  }
});
