/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TEXT EDITOR WORKSPACE E2E                                                            ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє маршрут, правила й локальну чернетку робочого редактора.                    ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, реєстр маршрутів; Sheets transport замокано.                                ║
 * ║ ПУБЛІЧНИЙ API: Регресійний браузерний тест.                                                         ║
 * ║ ПРИНЦИП: Перевірка не потребує Google-акаунта або зовнішнього доступу.                              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

const isRulesRequest = url => url.pathname === '/api/sheets-read'
  && url.searchParams.get('source') === 'translationBannedClaims';

const response = {
  rows: [
    ['rule_id', 'level', 'kind', 'language', 'pattern', 'exclude', 'reason', 'source_url', 'source_ref', 'enabled'],
    ['test-claim', 'prohibited', 'phrase', 'ua', 'лікує артрит', '', 'Обіцянка лікування', '', '', 'true'],
  ],
  potentiallyTruncated: false,
};

test('text editor marks a phrase across formatting and restores the plain draft on reload', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  await expect(page.getByRole('tab', { name: 'Тексти', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-pg-rule-state="ready"]')).toBeVisible();
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await editor.evaluate(element => {
    element.innerHTML = '<p>Ця добавка <strong>лікує</strong> артрит.</p>';
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  });
  const finding = page.getByRole('button', { name: /Заборонене твердження: лікує артрит/ });
  await expect(finding).toBeVisible();
  await expect.poll(() => page.evaluate(() => CSS.highlights.get('pg-claims-prohibited')?.size ?? 0))
    .toBeGreaterThan(0);
  await expect(editor.locator('strong')).toHaveText('лікує');
  await expect(editor.locator('mark')).toHaveCount(0);

  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pg:v1:text-editor:draft')))
    .toContain('лікує');
  await page.reload();
  await expect(editor).toContainText('лікує артрит.');
  await expect(finding).toBeVisible();
});

test('text editor stays usable with an unavailable rule sheet and retries the check', async ({ page }) => {
  let fail = true;
  await page.route(isRulesRequest, route => fail
    ? route.fulfill({ status: 403, json: { error: 'unavailable' } })
    : route.fulfill({ json: response }));
  await page.goto('/text-editor');
  await expect(page.locator('[data-pg-rule-state="unavailable"]')).toBeVisible();
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await editor.fill('Лікує артрит.');
  await expect(page.getByRole('button', { name: /Заборонене твердження:/ })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Оновити правила' }).click();
  await expect(page.locator('[data-pg-rule-state="ready"]')).toBeVisible();
  await expect(page.getByRole('button', { name: /Заборонене твердження:/ })).toBeVisible();
});

test('mobile navigation opens the text editor through its shared group', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/login-demo');
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  const sidebar = page.locator('.pg-sidebar');
  const group = sidebar.getByRole('button', { name: 'Текстовий редактор', exact: true });
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await group.click();
  await sidebar.getByRole('button', { name: 'Тексти', exact: true }).click();
  await expect(page).toHaveURL(/\/text-editor$/);
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-mobile-nav', 'closed');
  await expect(page.getByRole('textbox', { name: 'Опис товару' })).toBeVisible();
});
