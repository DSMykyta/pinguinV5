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
  const group = page.getByRole('group', { name: 'Текст перед назвою' });
  await expect(group.locator('.pg-badge--text')).toHaveText(['UA', 'RU']);
  await expect(group.locator('.pg-mini-button')).toHaveCount(2);
  await expect(group.locator('.pg-mini-button > .pg-icon')).toHaveCount(2);
  await expect(group.locator('.pg-mini-button').last()).toHaveCSS('border-radius', '9999px');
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

test('split input has one outline with an embedded button and a readable popup', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Пошук по артикулу' });
  const trigger = group.getByRole('button', { name: /Режим пошуку/ });
  const input = group.getByRole('textbox', { name: 'Артикул' });
  const surface = group.locator('.pg-field__surface');
  await expect(surface).toHaveCount(1);
  await expect(surface.locator('.pg-field__leading .pg-listbox__trigger')).toBeVisible();
  await expect(surface.locator('input.pg-input__control')).toBeVisible();
  await expect(surface).toHaveCSS('border-radius', '10px');
  await expect(trigger).toHaveClass(/pg-button--quiet/);
  await expect(trigger.locator('.pg-field__caret, .pg-icon')).toHaveCount(0);
  await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: /Вміст порції/ }).locator('..').locator('..').locator('.pg-field__caret')).toBeVisible();
  await expect(trigger).toContainText('*–*');
  expect(await trigger.locator('.pg-listbox__value').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await input.fill('AB-123');
  await trigger.click();
  const list = group.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(trigger.locator('.pg-icon')).toHaveCount(0);
  const popup = group.locator('.pg-listbox__panel');
  const popupWidth = (await popup.boundingBox()).width;
  expect(popupWidth).toBeGreaterThanOrEqual(169);
  expect(popupWidth).toBeGreaterThan((await trigger.boundingBox()).width);
  await list.getByRole('option', { name: '=', exact: true }).click();
  await expect(trigger).toContainText('=');
  await expect(input).toHaveValue('AB-123');
  await expect(surface).toHaveCount(1);
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(trigger).toBeFocused();
});
