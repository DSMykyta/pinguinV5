/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LINK E2E                                                                                ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє спільний візуал та нативний контракт anchor.                                    ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test, Tools, Aside.                                                            ║
 * ║ ПУБЛІЧНИЙ API: playwright test tests/e2e/link.spec.js.                                                 ║
 * ║ ПРИНЦИП: Не підміняє браузерну навігацію штучними діями.                                               ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('inline links have visible affordance, theme colors and stable hover geometry', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const demo = page.locator('#pg-tools-link-demo');
  const native = demo.getByRole('link', { name: 'звичайне посилання' });
  const external = demo.getByRole('link', { name: /зовнішнім посиланням/ });
  await expect(native).toHaveCSS('text-decoration-line', 'underline');
  await expect(external).toHaveCSS('text-decoration-line', 'underline');
  await expect(external).toHaveAttribute('target', '_blank');
  await expect(external).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(external.locator('.pg-link__indicator')).toHaveCount(1);
  const colors = [];
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
    await page.mouse.move(0, 0);
    const initial = await native.evaluate(el => ({
      color: getComputedStyle(el).color,
      thickness: getComputedStyle(el).textDecorationThickness,
      width: el.getBoundingClientRect().width,
    }));
    colors.push(initial.color);
    await native.hover();
    await expect.poll(() => native.evaluate(el => getComputedStyle(el).textDecorationThickness)).not.toBe(initial.thickness);
    expect((await native.boundingBox()).width).toBeCloseTo(initial.width, 1);
  }
  expect(colors[0]).not.toBe(colors[1]);
  await native.focus();
  await page.keyboard.press('Tab');
  await expect(external).toBeFocused();
  await expect(external).toHaveCSS('outline-style', 'solid');
});

test('aside uses shared link rows; sidebar remains navigation', async ({ page }) => {
  await page.goto('/tools');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const row = page.locator('#pg-aside-panel .pg-link--row').first();
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute('target', '_blank');
  await expect(row).toHaveCSS('text-decoration-line', 'none');
  await row.hover();
  await expect(row).toHaveCSS('text-decoration-line', 'underline');
  await expect(page.locator('.pg-sidebar__link').first()).not.toHaveClass(/(?:^|\s)pg-link(?:\s|$)/);
});
