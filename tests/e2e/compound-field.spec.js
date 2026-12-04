/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOUND FIELD E2E                                                                      ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє три композиції у вкладці.                                                       ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test, Tools.                                                                   ║
 * ║ ПУБЛІЧНИЙ API: playwright test tests/e2e/compound-field.spec.js.                                       ║
 * ║ ПРИНЦИП: Перевірка реальних доступних контролів.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Складні структури' }).click();
});

test('bilingual fields translate in either direction and preserve manual values', async ({ page }) => {
  const uk = page.getByRole('textbox', { name: 'Текст перед назвою (укр)' });
  const ru = page.getByRole('textbox', { name: 'Текст перед назвою (рус)' });
  const group = page.getByRole('group', { name: 'Текст перед назвою' });
  await expect(group.locator('.pg-badge--text')).toHaveText(['UA', 'RU']);
  await expect(group.locator('.pg-mini-button')).toHaveCount(2);
  await expect(group.locator('.pg-mini-button > .pg-icon')).toHaveCount(2);
  await expect(group.locator('.pg-mini-button').last()).toHaveCSS('border-radius', '9999px');
  await expect(ru).toHaveValue('');
  await group.getByRole('button', { name: 'Перекласти укр → рус' }).click();
  await expect(ru).toHaveValue('Текст перед названием');
  await ru.fill('Размер порции');
  await group.getByRole('button', { name: 'Перекласти рус → укр' }).click();
  await expect(uk).toHaveValue('Розмір порції');
});

test('label plus opens shared dialog and adds a real option', async ({ page }) => {
  await page.getByRole('button', { name: 'Додати варіант вмісту порції' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Новий варіант' }).fill('3 шт');
  await dialog.getByRole('button', { name: 'Додати', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Вміст порції 3 шт/ })).toBeVisible();
});

test('split input has one outline with an embedded button and a readable popup', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Пошук по артикулу' });
  const trigger = group.getByRole('button', { name: /Режим пошуку/ });
  const input = group.getByRole('textbox', { name: 'Артикул' });
  const surface = group.locator('.pg-field__surface');
  await expect(surface).toHaveCount(1);
  await expect(surface.locator('.pg-field__leading .pg-listbox__trigger')).toBeVisible();
  await expect(surface.locator('input.pg-input__control')).toBeVisible();
  await expect(surface).toHaveCSS('border-radius', '10px');
  await expect(trigger).toHaveClass(/pg-mini-button/);
  await expect(trigger.locator('.pg-field__caret')).toHaveCount(0);
  await expect(trigger.locator('.pg-icon')).toHaveCount(1);
  await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('button', { name: /Вміст порції/ }).locator('..').locator('..').locator('.pg-field__caret')).toBeVisible();
  await expect(trigger).toHaveAccessibleName('Режим пошуку: *–*');
  await input.fill('AB-123');
  await trigger.click();
  const list = group.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(trigger.locator('.pg-icon')).toHaveCount(1);
  const popup = group.locator('.pg-listbox__panel');
  const popupWidth = (await popup.boundingBox()).width;
  expect(popupWidth).toBeGreaterThanOrEqual(169);
  expect(popupWidth).toBeGreaterThan((await trigger.boundingBox()).width);
  await list.getByRole('option', { name: '=', exact: true }).click();
  await expect(trigger).toHaveAccessibleName('Режим пошуку: =');
  await expect(input).toHaveValue('AB-123');
  await expect(surface).toHaveCount(1);
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('pagination ellipsis opens a shared numeric field and jumps directly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pagination = page.getByRole('navigation', { name: 'Демо пагінації' });
  const dots = pagination.getByRole('button', { name: 'Перейти до сторінки', exact: true });
  await dots.click();
  const dialog = pagination.getByRole('dialog', { name: 'Перейти до сторінки' });
  const input = dialog.getByRole('spinbutton', { name: 'Номер сторінки' });
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('3');
  const box = await dialog.boundingBox();
  const anchor = await dots.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(anchor.y + 1);
  await input.fill('1250');
  await input.press('Enter');
  await expect(input).toHaveAttribute('aria-invalid','true');
  await input.fill('750');
  await input.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(pagination.getByRole('button', { name: 'Сторінка 750', exact:true })).toHaveAttribute('aria-current','page');
  await expect(dots).toHaveCount(2);
  await dots.first().click();
  await input.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(dots.first()).toBeFocused();
  await dots.last().click();
  await input.fill('1249');
  await dialog.getByRole('button', {name:'Перейти',exact:true}).click();
  await expect(pagination.getByRole('button', {name:'Сторінка 1249',exact:true})).toHaveAttribute('aria-current','page');
});

test('translation progress stays inside the target input without moving either field', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Текст перед назвою' });
  const uk = group.getByRole('textbox', { name: 'Текст перед назвою (укр)' });
  const ru = group.getByRole('textbox', { name: 'Текст перед назвою (рус)' });
  await ru.fill('Размер порции');
  const before = await group.locator('.pg-field__surface').evaluateAll(nodes => nodes.map(node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  }));
  await page.clock.install();
  await group.getByRole('button', { name: 'Перекласти рус → укр' }).click();
  const target = group.locator('.pg-input').first();
  const source = group.locator('.pg-input').last();
  const status = target.locator('.pg-field__edit > .pg-input__inline-status');
  await expect(status).toHaveText('Переклад…');
  await expect(source.locator('.pg-input__inline-status')).toBeEmpty();
  await expect(group.locator('.pg-compound-field__status')).toBeEmpty();
  await expect(uk).toHaveValue('Текст перед назвою');
  await expect(uk).toHaveCSS('padding-top', '12px');
  const after = await group.locator('.pg-field__surface').evaluateAll(nodes => nodes.map(node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  }));
  expect(after).toEqual(before);
  await page.clock.runFor(700);
  await expect(uk).toHaveValue('Розмір порції');
  await expect(status).toBeEmpty();
  await expect(uk).toHaveCSS('padding-top', '0px');
});


test('language charm rejects foreign Cyrillic and preserves Latin and neutral symbols', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Тримовне поле' });
  const uk = group.getByRole('textbox', { name: 'Тримовне поле (укр)' });
  const ru = group.getByRole('textbox', { name: 'Тримовне поле (рус)' });
  const en = group.getByRole('textbox', { name: 'Тримовне поле (англ)' });
  const badges = group.locator('.pg-badge--text');
  await ru.fill('Protein');
  await expect(ru).toHaveValue('Protein');
  await ru.fill('Протеїн');
  await expect(ru).toHaveValue('Protein');
  await expect(badges.nth(1)).toHaveAttribute('data-pg-tone', 'danger');
  await ru.fill('Протеин 100%');
  await expect(ru).toHaveValue('Протеин 100%');
  await expect(badges.nth(1)).toHaveAttribute('data-pg-tone', 'neutral');
  await uk.fill('Протеїн');
  await uk.fill('Протеин');
  await uk.press('End');
  await page.keyboard.insertText('ы');
  await expect(uk).toHaveValue('Протеин');
  await expect(badges.nth(0)).toHaveAttribute('data-pg-tone', 'danger');
  await en.fill('Protein β 100%');
  await en.fill('Протеин');
  await expect(en).toHaveValue('Protein β 100%');
  await expect(badges.nth(2)).toHaveAttribute('data-pg-tone', 'danger');
  await ru.evaluate(input => {
    const data = new DataTransfer();
    data.setData('text/plain', 'Protein; протеїн');
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true, bubbles: true }));
  });
  await expect(ru).toHaveValue('Протеин 100%');
  await expect(badges.nth(1)).toHaveAttribute('data-pg-tone', 'danger');
});

test('dictionary mismatch marks RU invalid while preserving editing and Latin', async ({ page }) => {
  const group = page.getByRole('group', { name: 'Тримовне поле' });
  const ru = group.getByRole('textbox', { name: 'Тримовне поле (рус)' });
  const badge = group.locator('.pg-badge--text').nth(1);
  await page.evaluate(async () => {
    const { setGlossary, TERM_COLUMNS } = await import('/src/core/glossary.js');
    setGlossary({ terms: [TERM_COLUMNS, [1, 'phrase', 'смак', 'вкус', 'flavour']] });
  });
  await ru.fill('Смак');
  await expect(badge).toHaveAttribute('data-pg-tone', 'danger');
  expect(await ru.evaluate(input => input.checkValidity())).toBe(false);
  await ru.press('End');
  await ru.pressSequentially('ота');
  await expect(ru).toHaveValue('Смакота');
  await expect(badge).toHaveAttribute('data-pg-tone', 'neutral');
  await ru.fill('Protein, вкус');
  await expect(ru).toHaveValue('Protein, вкус');
  expect(await ru.evaluate(input => input.checkValidity())).toBe(true);
});
