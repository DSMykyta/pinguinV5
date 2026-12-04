/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — INPUT BROWSER TESTS                                                 ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Floating states, label semantics, search clear, error, themes.        ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, shared Input, tools input demo.                            ║
 * ║ ПУБЛІЧНИЙ API: Browser E2E.                                                        ║
 * ║ ПРИНЦИП: Тести не змінюють Shell і не використовують mock inputs.                   ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
});

test('labels remain above fields through hover, focus, filling and blur', async ({ page }) => {
  const field = page.locator('.pg-input').filter({ has: page.locator('[name="demo-product-name"]') });
  const label = field.locator('.pg-input__label');
  const control = field.locator('input');
  const surface = field.locator('.pg-field__surface');
  await expect(control).toHaveAccessibleName('Назва товару');
  await expect(label).toBeVisible();
  await expect(field.locator('fieldset, legend')).toHaveCount(0);
  const initial = await label.boundingBox();
  const border = await surface.boundingBox();
  const initialOffset = initial.y - border.y;
  expect(initial.y + initial.height).toBeLessThan(border.y);
  await surface.hover();
  await control.focus();
  await control.fill('Протеїн');
  await control.blur();
  await expect(field).toHaveAttribute('data-pg-filled', 'true');
  await expect(label).toHaveCSS('position', 'static');
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const after = await label.boundingBox();
  const afterBorder = await surface.boundingBox();
  expect(Math.abs(initialOffset - (after.y - afterBorder.y))).toBeLessThan(1);
  await control.fill('');
  await expect(field).toHaveAttribute('data-pg-filled', 'false');
});

test('search has an icon, accessible label, optional visible hint, and working clear', async ({ page }) => {
  const search = page.locator('input[name="demo-search"]');
  const parent = page.locator('.pg-input--search').filter({ has: search });
  const clear = parent.getByRole('button', { name: 'Очистити поле Пошук товарів' });
  await expect(search).toHaveAccessibleName('Пошук товарів');
  await expect(parent.locator('.pg-input__leading-icon .pg-icon')).toHaveCount(1);
  await expect(clear).toBeHidden();

  await search.fill('Pinguin');
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
  await expect(clear).toBeHidden();

  const withoutHint = page.locator('input[name="demo-search-empty"]');
  await expect(withoutHint).toHaveAccessibleName('Пошук без підказки');
  await expect(withoutHint).toHaveAttribute('placeholder', ' ');
  await expect(withoutHint).toBeVisible();
});

test('error and description are associated; standard and disabled states remain semantic', async ({ page }) => {
  const bad = page.locator('input[name="demo-article"]');
  await expect(bad).toHaveAttribute('aria-invalid', 'true');
  const errorId = await bad.getAttribute('aria-describedby');
  await expect(page.locator('#' + errorId)).toHaveText('Цей артикул уже використовується.');

  const standard = page.locator('input[name="demo-standard"]');
  await expect(standard).toHaveAccessibleName('Опис поля');
  const supportId = await standard.getAttribute('aria-describedby');
  await expect(page.locator('#' + supportId)).toHaveText('Постійний підпис для складних форм.');
  await expect(page.locator('.pg-input--standard').getByText('Опис поля')).toBeVisible();
  await expect(page.locator('input[name="demo-disabled"]')).toBeDisabled();
});

test('mobile, dark theme, reduced motion and keyboard navigation are preserved', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const theme = page.locator('[data-pg-action="theme-cycle"]');
  await theme.click();
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const name = page.locator('input[name="demo-product-name"]');
  await name.focus();
  await expect(name).toBeFocused();
  await expect(page.locator('.pg-input .pg-field__surface').first()).toHaveCSS('transition-duration', '0s');
  const field = name.locator('..');
  const rect = await field.boundingBox();
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(390);

  await name.press('Tab');
  await expect(page.locator('input[name="demo-email"]')).toBeFocused();
});


test('InlineInput preserves ordinary text typography and geometry through editing', async ({page}) => {
  const field = page.getByRole('textbox', {name:'Редагований текст',exact:true});
  await expect(field).toBeVisible();
  const metrics = () => field.evaluate(el => {
    const css = getComputedStyle(el), rect = el.getBoundingClientRect();
    return {width:rect.width,height:rect.height,x:rect.x,y:rect.y,
      font:css.fontFamily,size:css.fontSize,weight:css.fontWeight,line:css.lineHeight,
      color:css.color,background:css.backgroundColor,border:css.borderWidth,
      padding:css.padding,outline:css.outlineStyle,shadow:css.boxShadow};
  });
  const initial = await metrics();
  const reference = await field.evaluate(el => {
    const css = getComputedStyle(el.previousElementSibling);
    return {font:css.fontFamily,size:css.fontSize,weight:css.fontWeight,line:css.lineHeight,color:css.color};
  });
  expect(initial).toMatchObject({...reference,border:'0px',padding:'0px',outline:'none',shadow:'none'});
  await field.hover();
  expect(await metrics()).toEqual(initial);
  await field.click();
  expect(await metrics()).toEqual(initial);
  await field.fill('Нова назва без рамки');
  expect(await metrics()).toEqual(initial);
  await field.press('Enter');
  await expect(field).not.toBeFocused();
  await expect(field).toHaveValue('Нова назва без рамки');
  expect(await metrics()).toEqual(initial);
});
