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
  await expect(native).toHaveCSS('text-decoration-style', 'dotted');
  await expect(external).toHaveCSS('text-decoration-style', 'dotted');
  await expect(external).toHaveAttribute('target', '_blank');
  await expect(external).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(external.locator('.pg-link__indicator')).toHaveCount(1);
  const indicator = external.locator('.pg-link__indicator');
  expect(await indicator.evaluate(el => parseFloat(getComputedStyle(el).width))).toBeCloseTo(await external.evaluate(el => parseFloat(getComputedStyle(el).fontSize)), 1);
  await expect(indicator).toHaveCSS('vertical-align', 'middle');
  const colors = [];
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
    await page.mouse.move(0, 0);
    const initial = await native.evaluate(el => ({
      color: getComputedStyle(el).color,
      thickness: getComputedStyle(el).textDecorationThickness,
      secondary: getComputedStyle(el).getPropertyValue('--pg-tone-secondary-solid').trim(),
      width: el.getBoundingClientRect().width,
    }));
    colors.push(initial.color);
    await native.hover();
    await expect.poll(() => native.evaluate(el => {
      const sample = document.createElement('span');
      sample.style.color = 'var(--pg-tone-secondary-solid)';
      el.parentElement.append(sample);
      const equal = getComputedStyle(el).color === getComputedStyle(sample).color;
      sample.remove();
      return equal;
    })).toBe(true);
    await expect(native).toHaveCSS('text-decoration-style', 'dotted');
    expect((await native.boundingBox()).width).toBeCloseTo(initial.width, 1);
  }
  expect(colors[0]).not.toBe(colors[1]);
  await native.focus();
  await page.keyboard.press('Tab');
  await expect(external).toBeFocused();
  await expect(external).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('#pg-global-tooltip')).toHaveText(await external.getAttribute('href'));
  await page.keyboard.press('Escape');
  await expect(page.locator('#pg-global-tooltip')).toHaveCount(0);
  await external.hover();
  await expect(page.locator('#pg-global-tooltip')).toHaveText(await external.getAttribute('href'));
  await native.hover();
  await expect(page.locator('#pg-global-tooltip')).toHaveCount(0);
});

test('aside uses shared link rows; sidebar remains navigation', async ({ page }) => {
  await page.goto('/tools');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const row = page.locator('#pg-aside-panel .pg-link--row').first();
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute('target', '_blank');
  await expect(row.locator('.pg-link__label')).toHaveCSS('text-decoration-style', 'dotted');
  await row.hover();
  await expect(row.locator('.pg-link__label')).toHaveCSS('text-decoration-line', 'underline');
  await expect(page.locator('#pg-global-tooltip')).toHaveText(await row.getAttribute('href'));
  await expect(page.locator('.pg-sidebar__link').first()).not.toHaveClass(/(?:^|\s)pg-link(?:\s|$)/);
});

test('global link group exposes all grouped native links on a shared interactive tooltip', async ({ page, context }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const trigger = page.getByRole('button', { name: 'Демо мультипосилань: 3', exact: true });
  await expect(trigger).toHaveText('');
  await expect(trigger).toHaveClass(/pg-mini-button/);
  await expect(trigger.locator('svg.pg-icon path')).toHaveCount(1);
  const panel = page.getByRole('dialog', { name: 'Демо мультипосилань' });
  await expect(panel).toHaveCount(0);
  await trigger.hover();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveClass(/pg-tooltip/);
  await expect(panel.getByRole('link')).toHaveCount(3);
  await expect(panel.locator('.pg-link__group-heading')).toHaveText(['укр', 'рос']);
  const link = panel.getByRole('link').last();
  await link.hover();
  await expect(panel).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  const href = await link.getAttribute('href');
  await context.route('https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/**', route => route.fulfill({ status: 200, body: 'link target' }));
  const popupPromise = page.waitForEvent('popup');
  await link.click();
  const popup = await popupPromise;
  await popup.waitForURL(href);
  await popup.close();
  await expect(panel).toHaveCount(0);
  await trigger.focus();
  await trigger.press('Enter');
  await expect(panel.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(trigger).toBeFocused();
});


test('LinkGroup arrow follows the URL text rather than the far edge of the tooltip', async ({page})=>{
  await page.goto('/tools');
  await page.evaluate(async()=>{
    const {createLinkGroup}=await import('/src/ui/link/link.js');
    const group=createLinkGroup({label:'Перевірка стрілки',links:[{href:'https://www.activlab.pl/'},{href:'https://example.com/a-very-long-address-that-wraps-inside-the-shared-tooltip-without-overflow'}]});
    document.body.append(group);
  });
  await page.getByRole('button',{name:'Перевірка стрілки: 2',exact:true}).focus();
  await page.keyboard.press('Enter');
  const panel=page.getByRole('dialog',{name:'Перевірка стрілки'});
  await expect(panel).toBeVisible();
  const short=panel.getByRole('link').first();
  const geometry=await short.evaluate(el=>{
    const label=el.querySelector('.pg-link__label'),icon=el.querySelector('.pg-link__indicator');
    const range=document.createRange();range.selectNodeContents(label);
    const last=Array.from(range.getClientRects()).at(-1),arrow=icon.getBoundingClientRect();
    return {gap:arrow.left-last.right,remaining:el.getBoundingClientRect().right-arrow.right,font:parseFloat(getComputedStyle(el).fontSize)};
  });
  expect(Math.abs(geometry.gap)).toBeLessThan(geometry.font);
  expect(geometry.remaining).toBeGreaterThan(geometry.font);
  await expect(short.locator('.pg-link__indicator')).toHaveCSS('margin-inline-start','2.4px');
  await page.keyboard.press('Escape');
});
