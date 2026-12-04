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

test.describe.configure({ mode: 'serial' });

test('catalog review persists and clears checked group across independent browser contexts', async ({ page, browser }) => {
  await page.goto('/catalog-review');
  const row = page.locator('[data-catalog-group="188"]');
  await expect(row).toBeVisible();
  await expect(row.getByRole('heading', { level: 3 })).toHaveText(/BioTech Ginkgo Biloba/);
  await expect(page.getByRole('heading', { name: 'До виконання', exact: true })).toHaveCount(0);
  await expect(page.getByText(/^Груп: .*Перевірено:/)).toHaveCount(0);
  await expect(row.getByRole('link', { name: /^ID / })).toHaveAttribute('href', /%5BID%5D=IN%7C147/);
  await expect(row.getByRole('link', { name: /^extID / })).toHaveAttribute('href', /%5BextID%5D=IN%7C188/);
  await expect(row.getByRole('textbox', { name: 'UA · Опис HTML', exact: true })).not.toHaveValue('');
  const copy = row.getByRole('button', { name: 'Копіювати UA · Опис HTML', exact: true });
  await expect(copy).toBeVisible();
  await expect(copy).toBeEnabled();
  await expect(copy.locator('svg.pg-icon path')).toHaveCount(1);
  await row.getByRole('checkbox').press('Space');
  await expect(row).toHaveCount(0);
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row).toBeVisible();
  const second = await browser.newContext();
  try {
    const other = await second.newPage();
    await other.goto(page.url());
    await other.getByRole('tab', { name: 'Виконані' }).click();
    const otherRow = other.locator('[data-catalog-group="188"]');
    await expect(otherRow.getByRole('checkbox')).toBeChecked();
    await otherRow.getByRole('checkbox').press('Space');
    await expect(otherRow).toHaveCount(0);
  } finally { await second.close(); }
  await page.reload();
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Виконані', exact: true })).toHaveCount(0);
  await expect(page.locator('.pg-empty-state')).toBeVisible();
  await expect(page.locator('.pg-empty-state__cloud')).toBeVisible();
});

test('catalog review reuses bilingual input, side-by-side textareas and footer pagination', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    let clipboard = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      readText: async () => clipboard, writeText: async value => { clipboard = value; },
    } });
  });
  await page.goto('/catalog-review');
  const row = page.locator('[data-catalog-group="188"]');
  const prefix = row.getByRole('group', { name: 'Текст перед назвою' });
  await expect(prefix.locator('.pg-badge--text')).toHaveText(['UA', 'RU']);
  await expect(prefix.locator('input[readonly]')).toHaveCount(2);
  await expect(prefix.getByRole('button', { name: /Перекласти/ })).toHaveCount(0);
  const uaPrefix = prefix.getByRole('textbox', { name: 'UA · Текст перед назвою' });
  await prefix.getByRole('button', { name: 'Копіювати UA · Текст перед назвою' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await uaPrefix.inputValue());
  const ua = row.getByRole('textbox', { name: 'UA · Опис HTML' });
  const ru = row.getByRole('textbox', { name: 'RU · Опис HTML' });
  const copy = row.getByRole('button', { name: 'Копіювати UA · Опис HTML' });
  await expect(ua).toBeVisible();
  await expect(ru).toBeVisible();
  const a = await ua.boundingBox(), b = await ru.boundingBox(), c = await copy.boundingBox();
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(b.x).toBeGreaterThan(a.x + a.width);
  expect(c.y - a.y).toBeLessThan(20);
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await ua.inputValue());
  const pagination = page.getByRole('navigation', { name: 'Пагінація' });
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('1');
  await expect(page.locator('[data-catalog-group]')).toHaveCount(10);
  await pagination.getByRole('button', { name: 'Сторінка 2', exact: true }).click();
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('2');
  await expect(row).toHaveCount(0);
  const pageSize = pagination.getByRole('button', { name: 'Відкрити вибір кількості рядків' });
  await expect(pageSize).toBeVisible();
  await pageSize.click();
  await pagination.getByRole('button', { name: '25 груп', exact: true }).click();
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('1');
  await expect(page.locator('[data-catalog-group]')).toHaveCount(25);
  await page.getByRole('tab', { name: 'Виконані' }).click();
  await expect(pagination.locator('[aria-current="page"]')).toHaveText('1');
  await expect(page.locator('.pg-empty-state')).toBeVisible();
});
