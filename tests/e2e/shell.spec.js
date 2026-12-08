/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHELL CORNERS & PANELS                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Теми, бокові панелі, заголовок та мобільний Shell.                              ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite і спільні UI-компоненти.                                            ║
 * ║ ПУБЛІЧНИЙ API: Браузерні тести.                                                                    ║
 * ║ ПРИНЦИП: Перевіряємо глобальну схему без винятків для сторінок.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('layout uses restrained shared header controls, floating aside and empty footer rail', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  const aside = page.locator('#pg-aside-panel');
  const sidebar = page.locator('.pg-sidebar');
  const nav = page.locator('[data-pg-action="sidebar-toggle"]');
  const context = page.locator('[data-pg-action="aside-toggle"]');
  const theme = page.locator('[data-pg-action="theme-cycle"]');
  await expect(sidebar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(aside).toBeHidden();
  await expect(page.locator('.pg-shell__footer')).toBeVisible();
  await expect(page.locator('.pg-shell__footer')).toHaveCSS('height', '56px');
  for (const button of [nav, context, theme])
    await expect(button).toHaveCSS('border-radius', '9999px');
  const positions = await Promise.all([nav, context, theme].map(x => x.boundingBox()));
  expect(positions[0].x).toBeLessThan(48);
  expect(positions[0].y).toBeLessThan(48);
  expect(positions[1].x).toBeGreaterThan(1100);
  expect(positions[2].y).toBeGreaterThan(800);

  await context.click();
  await expect(aside).toBeVisible();
  await expect(aside.locator('.pg-aside__heading')).toHaveText('Таблиці');
  await page.keyboard.press('Escape');
  await expect(aside).toBeHidden();
});

test('theme cycle keeps legacy behavior', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/tools');
  const theme = page.locator('[data-pg-action="theme-cycle"]');
  await expect(theme).toHaveAttribute('data-pg-theme', 'system');
  await theme.click();
  await expect(theme).toHaveAttribute('data-pg-theme', 'light');
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theme.click();
  await expect(theme).toHaveAttribute('data-pg-theme', 'system');
});

test('sidebar icons keep aligned through collapsed state', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  const toggle = page.locator('[data-pg-action="sidebar-toggle"]');
  const icon = page.getByRole('navigation', { name: 'Інструменти' })
    .getByRole('link', { name: 'Таблиці' }).locator('.pg-icon');
  const theme = page.locator('[data-pg-action="theme-cycle"]');

  async function centers() {
    const boxes = await Promise.all([toggle, icon, theme].map(el => el.boundingBox()));
    return boxes.map(box => box.x + box.width / 2);
  }

  const before = await centers();
  expect(Math.max(...before) - Math.min(...before)).toBeLessThan(1);
  await toggle.click();
  const after = await centers();
  expect(Math.max(...after) - Math.min(...after)).toBeLessThan(1);
  for (const x of after) expect(Math.abs(x - before[0])).toBeLessThan(1);
});

test('mobile navigation and context panel stay separate', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tools');
  const shell = page.locator('.pg-shell');
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'open');
  await page.keyboard.press('Escape');
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'closed');

  const button = page.locator('[data-pg-action="aside-toggle"]');
  await button.click();
  await expect(page.locator('#pg-aside-panel')).toBeVisible();
  await expect(page.locator('[data-pg-action="aside-pin"]')).toBeHidden();
  await button.click();
  await expect(page.locator('#pg-aside-panel')).toBeHidden();
});

test('reduced motion disables shell transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tools');
  await expect(page.locator('.pg-shell')).toHaveCSS('transition-duration', '0s');
});

test('corner FAB only appears for actual page actions, never documentation links', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/tools');
  const fab=page.locator('[data-pg-action="aside-fab-toggle"]');
  await expect(fab).toBeHidden();
  await page.getByRole('tab',{name:'Елементи'}).click();
  await expect(fab).toBeHidden();
  await expect(page.locator('#pg-fab-actions .pg-fab__item')).toHaveCount(0);
  await page.goto('/instruments');
  await expect(fab).toBeVisible();
  await expect(fab).toHaveAccessibleName('Магія');
  await expect(fab).toHaveCSS('border-radius','9999px');
  await expect(page.locator('#pg-fab-actions .pg-fab__item')).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await expect(fab).toBeVisible();
  await expect(fab).toHaveAccessibleName('Магія');
  await page.goto('/text-editor');
  await expect(fab).toBeHidden();
});


test('empty aside is unmounted and does not reserve pinned space; real content restores the preference',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/tools');
  const shell=page.locator('.pg-shell');
  const toggle=page.locator('[data-pg-action="aside-toggle"]');
  const aside=page.locator('#pg-aside-panel');
  await toggle.click();
  await expect(aside).toBeVisible();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(shell).toHaveAttribute('data-pg-aside-mode','docked');
  await page.locator('a[href="/catalog-review"]').click();
  await expect(page.getByRole('heading',{name:'Перевірка описів',exact:true}).first()).toBeVisible();
  await expect(aside).toHaveCount(0);
  await expect(toggle).toBeHidden();
  await expect(shell).toHaveAttribute('data-pg-aside-mode','floating');
  await expect(shell).toHaveAttribute('data-pg-aside-state','closed');
  await expect(page.locator('.pg-shell__content')).toBeVisible();
  await page.locator('a[href="/tools"]').click();
  await expect(aside).toBeVisible();
  await expect(toggle).toBeVisible();
  await expect(shell).toHaveAttribute('data-pg-aside-mode','docked');
  await page.setViewportSize({width:390,height:844});
  await page.goto('/catalog-review');
  await expect(aside).toHaveCount(0);
  await expect(toggle).toBeHidden();
});
