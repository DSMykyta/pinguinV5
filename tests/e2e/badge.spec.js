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

test('split badge reuses text badges with independent tones and joined geometry', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const split = page.locator('.pg-tools-badge-demo .pg-badge__split');
  await expect(split).toHaveCount(3);
  const first = split.first();
  const parts = first.locator(':scope > .pg-badge--text');
  await expect(parts).toHaveText(['ID', '20954']);
  await expect(parts.first()).toHaveAttribute('data-pg-tone', 'neutral');
  await expect(parts.last()).toHaveAttribute('data-pg-tone', 'secondary');
  await expect(first).toHaveCSS('column-gap', '2px');
  await expect(parts.first()).toHaveCSS('border-start-end-radius', '4px');
  await expect(parts.last()).toHaveCSS('border-start-start-radius', '4px');
  await expect(parts.first()).toHaveCSS('border-start-start-radius', '9999px');
  await expect(parts.last()).toHaveCSS('border-start-end-radius', '9999px');
  expect((await parts.first().boundingBox()).height).toBe((await parts.last().boundingBox()).height);
  await expect(first.locator('button, [tabindex]')).toHaveCount(0);
  const dynamic = await page.evaluate(async () => {
    const { createSplitBadge } = await import('/src/ui/badge/badge.js');
    const b = createSplitBadge({start:{value:'ID'},end:{value:12}});
    b.setValue({start:'SKU',end:0});
    try { b.setValue({start:'Змінено',end:''}); } catch {}
    return { values:b.getValue(), text:b.element.textContent };
  });
  expect(dynamic.values).toEqual({start:'SKU',end:'0'});
  expect(dynamic.text).toBe('SKU0');
});

test('badge summary uses the global first-value and +N contract', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const summary = page.locator('[data-pg-demo="badge-summary"]');
  const badges = summary.locator('.pg-badge');
  await expect(badges).toHaveText(['Вологоутримувач', '+3']);
  for (const badge of await badges.all()) {
    await expect(badge).toHaveAttribute('data-pg-tone', 'secondary');
    await expect(badge).toHaveAttribute('data-pg-appearance', 'soft');
  }
  await badges.last().hover();
  await expect(page.locator('#pg-global-tooltip')).toHaveText('Вологоутримувач\nСтабілізатор\nЕмульгатор\nЗагусник');
});
