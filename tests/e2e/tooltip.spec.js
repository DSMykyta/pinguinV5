/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHARED TOOLTIP E2E                                                                ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє глобальну підказку, її геометрію та динамічні підписи.                     ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, src/ui/tooltip та Shell.                                                    ║
 * ║ ПУБЛІЧНИЙ API: Браузерні тести.                                                                    ║
 * ║ ПРИНЦИП: Немає нативного title, tooltip не виходить за viewport і не ламає взаємодію.              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('theme uses shared legacy tooltip instead of native browser title', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  const theme = page.locator('[data-pg-action="theme-cycle"]');
  const tooltip = page.getByRole('tooltip');
  await expect(theme).not.toHaveAttribute('title');
  await expect(theme).toHaveAttribute('data-pg-tooltip', 'Тема: Системна');

  await theme.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText('Тема: Системна');
  await expect(tooltip).toHaveCSS('border-radius', '8px');
  await expect(tooltip).toHaveCSS('background-color', 'rgb(36, 36, 40)');

  const position = await tooltip.boundingBox();
  expect(position.x).toBeGreaterThanOrEqual(8);
  expect(position.y).toBeGreaterThanOrEqual(8);
  expect(position.x + position.width).toBeLessThanOrEqual(1432);
  expect(position.y + position.height).toBeLessThanOrEqual(892);

  await theme.click();
  await expect(theme).toHaveAttribute('data-pg-tooltip', 'Тема: Світла');
  await expect(tooltip).toHaveText('Тема: Світла');

  await page.mouse.move(400, 400);
  await expect(tooltip).toHaveCount(0);
});

test('hover stays anchored, works on dynamic panels, and changes with the dark theme', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const navToggle = page.locator('[data-pg-action="sidebar-toggle"]');
  const tooltip = page.getByRole('tooltip');

  await navToggle.hover();
  await expect(tooltip).toHaveText('Згорнути навігацію');
  const start = await tooltip.boundingBox();
  const target = await navToggle.boundingBox();
  // Move a few pixels inside the same button; entering/leaving nested SVGs
  // should never be mistaken for leaving the tooltip target.
  await page.mouse.move(target.x + target.width / 2 + 2, target.y + target.height / 2 + 2);
  await expect(tooltip).toBeVisible();
  const moved = await tooltip.boundingBox();
  expect(Math.abs(moved.x - start.x)).toBeLessThan(2);
  expect(Math.abs(moved.y - start.y)).toBeLessThan(2);

  await page.mouse.move(600, 600);
  await expect(tooltip).toHaveCount(0);

  await page.locator('[data-pg-action="theme-cycle"]').click();
  await page.locator('[data-pg-action="theme-cycle"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const asideToggle = page.locator('[data-pg-action="aside-toggle"]');
  await asideToggle.hover();
  await expect(tooltip).toHaveText('Відкрити контекстне меню');
  await expect(tooltip).toHaveCSS('background-color', 'rgb(241, 241, 241)');

  await asideToggle.click();
  const pin = page.locator('[data-pg-action="aside-pin"]');
  await pin.hover();
  await expect(tooltip).toHaveText('Закріпити панель');
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await expect(tooltip).toHaveText('Відкріпити панель');
});

test('keyboard focus supports the same tooltip without a native title', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.keyboard.press('Tab');

  const focused = page.locator(':focus');
  await expect(focused).toHaveAttribute('data-pg-tooltip');
  const description = await focused.getAttribute('data-pg-tooltip');
  await expect(page.getByRole('tooltip')).toHaveText(description);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('legacy data-tooltip for truncated content is supported without duplicating normal text', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const element = document.createElement('div');
    element.id = 'test-tooltip-overflow';
    element.dataset.tooltip = 'Це повний довгий текст для обрізаного рядка';
    element.textContent = 'Це повний довгий текст для обрізаного рядка';
    element.style.cssText = 'position:fixed;top:90px;left:350px;width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    document.body.append(element);
  });

  await page.locator('#test-tooltip-overflow').hover();
  await expect(page.getByRole('tooltip')).toHaveText('Це повний довгий текст для обрізаного рядка');

  await page.mouse.move(750, 700);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.evaluate(() => {
    const node = document.getElementById('test-tooltip-overflow');
    node.style.width = '600px';
  });
  await page.locator('#test-tooltip-overflow').hover();
  await expect(page.getByRole('tooltip')).toHaveCount(0, { timeout: 800 });
});

test('local tooltip lifecycle cancels pending work, remounts and disposes independently', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const { initTooltips } = await import('/src/ui/tooltip/tooltip.js');
    const frames = [];
    for (const label of ['Перший', 'Другий']) {
      const frame = document.createElement('iframe');
      frame.title = label;
      const loaded = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
      frame.srcdoc = '<!doctype html><html><head><title>Tooltip lifecycle</title></head><body></body></html>';
      document.body.append(frame);
      await loaded;
      const doc = frame.contentDocument;
      const view = frame.contentWindow;
      const button = doc.createElement('button');
      button.textContent = '•';
      button.setAttribute('aria-label', label);
      button.dataset.pgTooltip = label;
      button.setAttribute('data-pg-tooltip-always', '');
      doc.body.append(button);
      const start = () => button.dispatchEvent(new view.MouseEvent('mouseover', { bubbles: true, clientX: 20, clientY: 20 }));
      frames.push({ frame, doc, view, start, mount: () => initTooltips({ doc, view }) });
    }
    // Initial iframe layout can dispatch resize, which correctly hides a tooltip.
    // Start the interaction after native loading and layout have settled.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    for (const fixture of frames) fixture.dispose = fixture.mount();
    frames[0].start();
    frames[0].dispose();
    frames[0].start(); // No old listener should be able to schedule a tooltip.
    frames[1].start();
    window.pgTooltipLifecycle = frames;
  });
  const first = page.frameLocator('iframe[title="Перший"]');
  const second = page.frameLocator('iframe[title="Другий"]');
  await expect(second.getByRole('tooltip')).toHaveText('Другий');
  await expect(first.getByRole('tooltip')).toHaveCount(0);
  await page.evaluate(() => {
    const fixture = window.pgTooltipLifecycle[0];
    fixture.dispose = fixture.mount();
    fixture.start();
  });
  await expect(first.getByRole('tooltip')).toHaveText('Перший');
  await page.evaluate(() => {
    const fixture = window.pgTooltipLifecycle[0];
    fixture.dispose();
    fixture.dispose();
  });
  await expect(first.getByRole('tooltip')).toHaveCount(0);
  await expect(second.getByRole('tooltip')).toHaveText('Другий');
  await page.evaluate(() => window.pgTooltipLifecycle[1].dispose());
  await expect(second.getByRole('tooltip')).toHaveCount(0);
});

test('native title is not a forced tooltip: visible text stays quiet, truncated text gets hint', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Макети даних' }).click();
  const brand = page.locator('#pg-tools-panel-data-views .pg-collection-view__table')
    .locator('tbody tr [data-pg-column="name"] .pg-collection-view__cell-content').first();
  const measurements = await brand.evaluate(node => ({
    visible: node.clientWidth,
    text: node.scrollWidth,
  }));
  expect(measurements.text).toBeLessThanOrEqual(measurements.visible + 1);
  await brand.hover();
  await page.waitForTimeout(650);
  await expect(page.getByRole('tooltip')).toHaveCount(0);

  await page.evaluate(() => {
    const el = document.createElement('div');
    el.id = 'long-title-case';
    el.title = 'Довга назва документа для перевірки підказок';
    el.textContent = el.title;
    el.style.cssText = 'position:fixed;z-index:200;left:200px;top:140px;width:85px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    document.body.append(el);
  });
  const cropped = page.locator('#long-title-case');
  await cropped.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Довга назва документа для перевірки підказок');
  await expect(cropped).not.toHaveAttribute('title');

  await page.mouse.move(5, 5);
  await cropped.evaluate(node => node.style.width = '600px');
  await cropped.hover();
  await page.waitForTimeout(650);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('select-all tooltip paints above the open listbox, not under its top-layer popup', async ({ page }) => {
  await page.setViewportSize({ width: 1148, height: 760 });
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();

  const listbox = page.locator('.pg-tools-listbox-demo .pg-listbox').nth(1);
  await listbox.locator('.pg-listbox__trigger').click();
  const panel = listbox.locator('.pg-listbox__panel');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveJSProperty('popover', 'manual');
  await expect(panel).toHaveCSS('position', 'fixed');
  const selectAll = panel.getByRole('button', { name: 'Вибрати всі' });
  await selectAll.hover();

  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText('Вибрати всі');
  const topLayer = await panel.evaluate(popup => {
    const hint = document.querySelector('#pg-global-tooltip');
    return {
      panelOpen: popup.matches(':popover-open'),
      tooltipOpen: hint?.matches(':popover-open'),
      tooltipInBody: hint?.parentElement === document.body,
      pointerEvents: hint ? getComputedStyle(hint).pointerEvents : null,
    };
  });
  expect(topLayer).toEqual({
    panelOpen: true, tooltipOpen: true, tooltipInBody: true, pointerEvents: 'auto',
  });

  // The anchored hint remains separate from its trigger and does not block its click.
  await selectAll.click();
  await expect(panel).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(tooltip).toHaveCount(0);
});

test('redundant text and an already expanded popup do not produce tooltips', async ({ page }) => {
  await page.goto('/tools');
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;top:80px;left:350px;z-index:9999;background:white';
    const text = document.createElement('button');
    text.id = 'pg-test-visible-label';
    text.textContent = 'Зрозуміло';
    text.dataset.pgTooltip = text.textContent;
    text.setAttribute('data-pg-tooltip-always', '');
    const icon = document.createElement('button');
    icon.id = 'pg-test-popup-trigger';
    icon.textContent = '•';
    icon.dataset.pgTooltip = 'Відкрити меню';
    icon.setAttribute('data-pg-tooltip-always', '');
    icon.setAttribute('aria-haspopup', 'menu');
    icon.setAttribute('aria-expanded', 'false');
    host.append(text, icon);
    document.body.append(host);
  });
  await page.locator('#pg-test-visible-label').hover();
  await page.waitForTimeout(250);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  const trigger = page.locator('#pg-test-popup-trigger');
  await trigger.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Відкрити меню');
  await trigger.evaluate(node => node.setAttribute('aria-expanded', 'true'));
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('column filter already explains itself by opening its panel on hover', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Макети даних' }).click();
  const trigger = page.getByRole('button', { name: 'Фільтр: Країна', exact: true });
  await trigger.hover();
  await expect(page.getByRole('dialog', { name: 'Фільтр: Країна', exact: true })).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(trigger).toHaveAttribute('aria-label', 'Фільтр: Країна');
});


test('ordinary close and clear controls stay quiet while intentional hints remain available', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  await page.locator('[data-pg-action="dialog-demo-info"]').click();
  const dialog = page.getByRole('dialog', { name: 'Інформація' });
  const close = dialog.locator('[data-pg-action="dialog-dismiss"]');
  await expect(close).toHaveAttribute('aria-label', 'Закрити діалог');
  await expect(close).not.toHaveAttribute('data-pg-tooltip');
  await close.hover();
  await page.waitForTimeout(220);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await close.click();
  await expect(dialog).toHaveCount(0);
  const clear = page.locator('.pg-tools-field-demo input[name="demo-field-code"]').locator('..').locator('..').locator('[data-pg-action="input-clear"]');
  await expect(clear).toBeVisible();
  await expect(clear).not.toHaveAttribute('data-pg-tooltip');
  await clear.hover();
  await page.waitForTimeout(220);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.evaluate(async () => {
    const { createIconButton } = await import('/src/ui/button/button.js');
    const button = createIconButton({ label: 'Дія без підказки', icon: 'x' });
    button.id = 'pg-tooltip-opt-out-test';
    document.body.append(button);
  });
  const button = page.locator('#pg-tooltip-opt-out-test');
  await expect(button).toHaveAttribute('aria-label', 'Дія без підказки');
  await expect(button).not.toHaveAttribute('data-pg-tooltip');
});

test('global text tooltip stays open while entering, selecting and copying its text', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const more = page.locator('[data-pg-demo="badge-summary"] .pg-badge').last();
  await more.hover();
  const hint = page.locator('#pg-global-tooltip');
  await expect(hint).toBeVisible();
  await hint.hover();
  await expect(hint).toBeVisible();
  await expect(hint).toHaveCSS('user-select', 'text');
  await hint.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  expect(await page.evaluate(() => document.getSelection().toString())).toContain('Вологоутримувач');
  await page.mouse.move(5, 5);
  await expect(hint).toHaveCount(0, {timeout: 700});
  await more.hover();
  await expect(hint).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
});

test('hover hint dismisses after leaving both surfaces without a click or Escape', async ({page})=>{
  await page.goto('/tools');
  await page.getByRole('tab',{name:'Елементи'}).click();
  const more=page.locator('[data-pg-demo="badge-summary"] .pg-badge').last();
  const hint=page.locator('#pg-global-tooltip');
  await more.hover();
  await expect(hint).toBeVisible();
  await hint.hover();
  await expect(hint).toBeVisible();
  await page.mouse.move(5,5);
  await expect(hint).toHaveCount(0,{timeout:700});
  await more.hover();
  await expect(hint).toBeVisible();
  await page.evaluate(()=>document.documentElement.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'})));
  await expect(hint).toHaveCount(0);
});
