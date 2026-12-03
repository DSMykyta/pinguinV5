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

test('catalog review shows exact verified links and moves checked group between tabs', async ({ page }) => {
  await page.goto('/catalog-review');
  const row = page.locator('[data-catalog-group="188"]');
  await expect(row).toBeVisible();
  await expect(row.getByRole('link', { name: /^ID \(/ })).toHaveAttribute('href', /%5BID%5D=IN%7C147/);
  await expect(row.getByRole('link', { name: /^extID \(/ })).toHaveAttribute('href', /%5BextID%5D=IN%7C188/);
  await expect(row.getByLabel('UA · Опис HTML')).not.toHaveValue('');
  await row.getByRole('checkbox').check();
  await expect(row).toHaveCount(0);
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row.getByRole('checkbox')).toBeChecked();
  await row.getByRole('checkbox').uncheck();
  await expect(row).toHaveCount(0);
});
