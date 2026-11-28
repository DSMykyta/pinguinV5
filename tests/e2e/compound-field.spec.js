/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOUND FIELD E2E                                                                      ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє три композиції у вкладці.                                                       ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test, Tools.                                                                   ║
 * ║ ПУБЛІЧНИЙ API: playwright test tests/e2e/compound-field.spec.js.                                       ║
 * ║ ПРИНЦИП: Перевірка реальних доступних контролів.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Складні структури' }).click();
});

test('bilingual fields translate in either direction and preserve manual values', async ({ page }) => {
  const uk = page.getByRole('textbox', { name: 'Текст перед назвою (укр)' });
  const ru = page.getByRole('textbox', { name: 'Текст перед назвою (рус)' });
  await expect(ru).toHaveValue('');
  await page.getByRole('button', { name: 'Перекласти укр → рус' }).click();
  await expect(ru).toHaveValue('Текст перед названием');
  await ru.fill('Размер порции');
  await page.getByRole('button', { name: 'Перекласти рус → укр' }).click();
  await expect(uk).toHaveValue('Розмір порції');
});

test('label plus opens shared dialog and adds a real option', async ({ page }) => {
  await page.getByRole('button', { name: 'Додати варіант вмісту порції' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Новий варіант' }).fill('3 шт');
  await dialog.getByRole('button', { name: 'Додати', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Вміст порції 3 шт/ })).toBeVisible();
});

test('split input uses independent Select and Input with joined corners', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Пошук по артикулу' });
  const trigger = group.getByRole('button', { name: /Режим пошуку/ });
  const input = group.getByRole('textbox', { name: 'Артикул' });
  await input.fill('AB-123');
  await trigger.click();
  await page.getByRole('option', { name: '=', exact: true }).click();
  await expect(trigger).toContainText('=');
  await expect(input).toHaveValue('AB-123');
  const surfaces = group.locator('.pg-field__surface');
  await expect(surfaces.nth(0)).toHaveCSS('border-start-end-radius', '4px');
  await expect(surfaces.nth(1)).toHaveCSS('border-start-start-radius', '4px');
});
