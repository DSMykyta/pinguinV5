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
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveValue('Пищевая ценность');
  await expect(panel.locator('.pg-field, .pg-input, .pg-collection-view, .pg-tools-toast-demo')).toHaveCount(0);
  const input = rows.first().getByRole('textbox', { name: 'Кількість' });
  await expect(input).toHaveCSS('border-top-width', '0px');
  await input.fill('25 г');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await aside.getByRole('button', { name: 'Новий рядок' }).click();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByRole('textbox', { name: 'Назва' }).fill('Білки');
  await expect(input).toHaveValue('25 г');
  await expect(rows.nth(1).getByRole('textbox', { name: 'Назва' })).toHaveValue('Білки');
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
  }
});
