/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NAVIGATION & SEARCH                                                                  ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Маршрути й реальний пошук у правій частині шапки.                               ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite і спільні UI-компоненти.                                            ║
 * ║ ПУБЛІЧНИЙ API: Браузерні тести.                                                                    ║
 * ║ ПРИНЦИП: Перевіряємо глобальну схему без винятків для сторінок.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('root redirects to Tables, glossary is last, without an Overview page', async ({ page }) => {
  await page.route('**/api/glossary', route => route.fulfill({ json: { available: false } }));
  await page.goto('/');
  await expect(page).toHaveURL(/\/instruments$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Таблиці' })).toBeVisible();
  await expect(page.locator('#pg-instruments-panel-tables .pg-table')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables')).toHaveCount(0);
  const links = page.getByRole('navigation', { name: 'Інструменти' }).getByRole('link');
  await expect(links).toHaveCount(8);
  await expect(links.first()).toHaveAccessibleName('Таблиці');
  await expect(links.nth(1)).toHaveAccessibleName('Текстовий редактор');
  await expect(links.nth(2)).toHaveAccessibleName('Бренди');
  await expect(links.nth(3)).toHaveAccessibleName('Зображення');
  await expect(links.nth(4)).toHaveAccessibleName('Перевірка описів');
  await expect(links.nth(5)).toHaveAccessibleName('Демонстрації');
  await expect(links.nth(6)).toHaveAccessibleName('Демо входу');
  await expect(links.last()).toHaveAccessibleName('Глосарій');
  await expect(page.locator('.pg-shell__local-nav [role=tablist]')).toHaveCount(0);
  await expect(page.locator('#pg-glossary-panel-glossary')).toHaveCount(0);
  await expect(links.first()).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Огляд' })).toHaveCount(0);
});

test('unknown route offers a working return to Tables', async ({ page }) => {
  await page.goto('/unknown-page');
  await expect(page.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeVisible();
  await page.getByRole('link', { name: 'До таблиць' }).click();
  await expect(page).toHaveURL(/\/instruments$/);
});

test('search appears only for records that can be searched', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  const search = page.locator('.pg-search');
  await expect(search).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page.locator('.pg-search__input')).not.toBeFocused();
  await page.getByRole('tab', {name:'Макети даних'}).click();
  const input=page.getByRole('searchbox',{name:'Шукати у таблиці брендів'});
  await expect(input).toBeVisible();
  const aside=page.locator('[data-pg-action="aside-toggle"]');
  const a=await input.boundingBox();
  const b=await aside.boundingBox();
  expect(a.x+a.width).toBeLessThan(b.x);
  await page.keyboard.press('Control+k');
  await expect(input).toBeFocused();
  await input.fill('Pinguin');
  await expect(page.locator('#pg-tools-panel-data-views .pg-collection-view__table tbody tr')).toHaveCount(1);
  await input.press('Escape');
  await expect(input).toHaveValue('');
  await expect(page.locator('#pg-tools-panel-data-views .pg-collection-view__table tbody tr')).toHaveCount(25);
  await page.getByRole('tab',{name:'Елементи'}).click();
  await expect(search).toBeHidden();
});

test('mobile drawer owns the same local tabs and blocks the workspace', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/glossary', route => route.fulfill({ json: { available: false } }));
  await page.goto('/glossary');
  const shell = page.locator('.pg-shell');
  const opener = page.locator('[data-pg-action="mobile-menu-toggle"]');
  const sidebar = page.locator('.pg-sidebar');
  const local = sidebar.locator('.pg-sidebar__local-nav');
  const tablist = local.getByRole('tablist');
  await expect(local.locator('[role="tab"]')).toHaveCount(3);
  await expect(page.locator('.pg-shell__local-nav [role="tablist"]')).toHaveCount(0);
  await expect(local).toBeHidden();
  await opener.click();
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'open');
  await expect(tablist).toHaveAttribute('aria-orientation', 'vertical');
  await expect(local).toBeVisible();
  const group = sidebar.locator('.pg-disclosure__trigger').filter({hasText:'Глосарій'});
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar.getByRole('link', { name: 'Глосарій', exact: true })).toHaveCount(0);
  await expect(sidebar.locator('[data-pg-action="sidebar-toggle"]')).toBeFocused();
  await expect(page.locator('.pg-shell__workspace')).toHaveAttribute('inert', '');
  await expect(page.locator('#pg-aside-panel')).not.toBeVisible();
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await expect(tablist).toHaveCount(0);
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'open');
  await group.click();
  await expect(local).toBeVisible();
  // Hit-test the real right header area: backdrop, never the switch or controls.
  expect(await page.locator('.pg-shell__header-actions').evaluate(node => {
    const box = node.getBoundingClientRect();
    return document.elementFromPoint(box.right - 10, box.top + box.height / 2)?.classList.contains('pg-shell__backdrop');
  })).toBe(true);
  const glossary = tablist.getByRole('tab', { name: 'Глосарій', exact: true });
  await glossary.focus();
  await glossary.press('ArrowDown');
  await expect(tablist.getByRole('tab', { name: 'Форми випуску', exact: true })).toBeFocused();
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'open');
  await tablist.getByRole('tab', { name: 'Форми випуску', exact: true }).press('Enter');
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'closed');
  await expect(page.locator('#pg-glossary-panel-serving-forms')).toBeVisible();
  await expect(page.locator('.pg-shell__workspace')).not.toHaveAttribute('inert', '');
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(tablist.getByRole('tab', { name: 'Форми випуску', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await opener.click();
  await page.locator('.pg-shell__backdrop').click({ position: { x: 380, y: 100 } });
  await expect(shell).toHaveAttribute('data-pg-mobile-nav', 'closed');
  await expect(opener).toBeFocused();
});

test('mobile sidebar keeps both groups available when changing routes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/glossary', route => route.fulfill({json:{available:false}}));
  await page.goto('/glossary');
  const sidebar = page.locator('.pg-sidebar');
  const opener = page.locator('[data-pg-action="mobile-menu-toggle"]');
  await opener.click();
  const instruments = sidebar.locator('.pg-disclosure__trigger').filter({hasText:'Глосарій'});
  const demos = sidebar.getByRole('button', { name: 'Демонстрації', exact: true });
  await expect(instruments).toHaveAttribute('aria-expanded', 'true');
  await expect(demos).toHaveAttribute('aria-expanded', 'false');
  const count = demos.locator('.pg-disclosure__count');
  await expect(count).toHaveText('· 9');
  await expect(count).toBeVisible();
  await expect(demos.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '1');
  await demos.click();
  await page.mouse.move(330, 50);
  await expect(count).toBeHidden();
  await expect(demos.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '0');
  await expect(page).toHaveURL(/\/glossary$/);
  await sidebar.getByRole('button', { name: 'Елементи', exact: true }).click();
  await expect(page).toHaveURL(/\/tools$/);
  await expect(page.locator('#pg-tools-panel-elements')).toBeVisible();
  await opener.click();
  await expect(instruments).toBeVisible();
  await expect(demos).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Глосарій', exact: true })).toHaveCount(0);
  await expect(sidebar.getByRole('link', { name: 'Демо входу', exact: true })).toBeVisible();
});
