/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BADGE E2E                                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє стани, геометрію, доступність і теми Badge.                                     ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test, Tools.                                                                   ║
 * ║ ПУБЛІЧНИЙ API: playwright test tests/e2e/badge.spec.js.                                                ║
 * ║ ПРИНЦИП: Тест реального UI, без заміни спільного компонента.                                           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('badge changes count without moving the icon; zero hides and overflow is capped', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const demo = page.locator('.pg-tools-badge-demo');
  const dot = demo.locator('.pg-badge--dot');
  const count = demo.locator('.pg-badge--numeric');
  const anchor = count.locator('..');
  await expect(dot).toHaveCSS('width', '6px');
  await expect(dot).toHaveAttribute('aria-label', 'Новий документ');
  await expect(count).toHaveText('3');
  await expect(count).toHaveCSS('height', '16px');
  await expect(count).toHaveCSS('width', '16px');
  await expect(count).toHaveCSS('pointer-events', 'none');
  const size = await anchor.boundingBox();
  await demo.getByRole('button', { name: 'Додати один' }).click();
  await expect(count).toHaveText('4');
  await demo.getByRole('button', { name: '100', exact: true }).click();
  await expect(count).toHaveText('99+');
  await expect(count).toHaveAttribute('aria-label', 'Вибрані записи: 100');
  expect((await count.boundingBox()).width).toBeGreaterThan(16);
  expect((await anchor.boundingBox()).width).toBe(size.width);
  expect((await anchor.boundingBox()).height).toBe(size.height);
  await demo.getByRole('button', { name: 'Скинути' }).click();
  await expect(count).toBeHidden();
  await demo.getByRole('button', { name: 'Додати один' }).click();
  await expect(count).toHaveText('1');
  expect(await count.evaluate(el => el.getAnimations().length)).toBe(0);
});

test('badge uses the existing secondary tone in light and dark', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const count = page.locator('.pg-tools-badge-demo .pg-badge--numeric');
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
    expect(await count.evaluate(el => {
      const sample = document.createElement('span');
      sample.style.background = 'var(--pg-tone-secondary-solid)';
      sample.style.color = 'var(--pg-tone-secondary-on-solid)';
      el.parentElement.append(sample);
      const style = getComputedStyle(el);
      const expected = getComputedStyle(sample);
      const match = style.backgroundColor === expected.backgroundColor && style.color === expected.color;
      sample.remove();
      return match;
    })).toBe(true);
  }
});
