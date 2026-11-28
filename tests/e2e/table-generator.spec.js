/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR BROWSER TESTS                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Початкова робоча вкладка і контекст.                                                  ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Tools, Table Generator.                                                    ║
 * ║ ПУБЛІЧНИЙ API: Browser E2E.                                                                        ║
 * ║ ПРИНЦИП: Перевірка інтеграції, не лише fixture.                                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('table editor owns its initial row and keeps edits across tabs', async ({ page }) => {
  await page.goto('/tools');
  const panel = page.locator('#pg-tools-panel-tables');
  const rows = panel.locator('.pg-table-generator__row');
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveValue('Пищевая ценность');
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await expect(panel.locator('.pg-tools-toast-demo,.pg-tools-wave-demo,.pg-tools-thinking-progress-demo')).toHaveCount(0);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await expect(aside.getByRole('button', { name: 'Склад', exact: true })).toBeDisabled();
  await expect(aside.getByRole('button', { name: '1 порція', exact: true })).toBeDisabled();
  await aside.getByRole('button', { name: 'Новий рядок', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('#pg-tools-panel-elements .pg-tools-toast-demo')).toBeVisible();
  await page.getByRole('tab', { name: 'Таблиці', exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveValue('25 г');
  await expect(page.locator('#pg-aside-panel .pg-aside__heading')).toHaveText('Таблиці');
});

test('table row stays inside the workspace at narrow width and pinned aside', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-aside-mode', 'docked');
  const row = page.locator('#pg-tools-panel-tables .pg-table-generator__row');
  const canvas = page.locator('.pg-shell__content');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(row).toBeVisible();
    await expect.poll(async () => {
      const [a, b] = await Promise.all([row.boundingBox(), canvas.boundingBox()]);
      return a.x >= b.x - 1 && a.x + a.width <= b.x + b.width + 1;
    }).toBe(true);
  }
});
