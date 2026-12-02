/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E2E FIELD                                                                            ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: E2E: перевіряє field у браузері через Playwright.                                      ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test                                                                        ║
 * ║ ПУБЛІЧНИЙ API: npx playwright test tests/e2e/field.spec.js.                                         ║
 * ║ ПРИНЦИП: Перевіряє спостережувану поведінку; production-компоненти не змінюються.                   ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.evaluate(async () => {
    const [
      { createInput }, { createSelect }, { createCombobox }, { createTagField },
    ] = await Promise.all([
      import('/src/ui/input/input.js'),
      import('/src/ui/select/select.js'),
      import('/src/ui/combobox/combobox.js'),
      import('/src/ui/tag-field/tag-field.js'),
    ]);
    const area = document.createElement('section');
    area.id = 'pg-field-test-area';
    area.style.cssText = 'width:min(480px,calc(100vw - 24px));padding:12px;margin:24px auto;display:grid;gap:24px';
    const leading = document.createElement('span');
    leading.textContent = 'UA';
    leading.id = 'pg-field-prefix';
    const trailing = document.createElement('button');
    trailing.type = 'button';
    trailing.textContent = '?';
    trailing.setAttribute('aria-label', 'Допомога');
    window.pgFieldTest = {
      text: createInput({ label: 'Назва', leading, trailing }),
      select: createSelect({
        label: 'Країна', name: 'country',
        options: [{ value: 'ua', label: 'Україна' }, { value: 'pl', label: 'Польща' }],
      }),
      combo: createCombobox({
        label: 'Вибір товару', name: 'product',
        options: [{ value: 'one', label: 'Протеїн' }, { value: 'two', label: 'Креатин' }],
      }),
      tags: createTagField({ label: 'Альтернативні назви', name: 'aliases' }),
    };
    for (const field of Object.values(window.pgFieldTest)) area.append(field.element);
    document.body.append(area);
  });
});

test('shared Field renders SVG caret without throwing or replacing its icon classes', async ({ page }) => {
  const select = page.locator('#pg-field-test-area .pg-select');
  const caret = select.locator('.pg-field__trailing--decorative svg.pg-icon.pg-field__caret');
  await expect(caret).toHaveCount(1);
  await expect(caret).toHaveAttribute('aria-hidden', 'true');
  const trigger = select.locator('.pg-listbox__trigger');
  await expect(trigger).toBeVisible();
  await trigger.click();
  await select.getByRole('option', { name: 'Польща' }).click();
  await expect(trigger).toContainText('Польща');

  // The same public slot API must also accept subsequent caret updates.
  await page.evaluate(async () => {
    const [{ createFieldFrame }, { createIcon }] = await Promise.all([
      import('/src/ui/field/field.js'),
      import('/src/ui/icon/icon.js'),
    ]);
    const control = document.createElement('input');
    const field = createFieldFrame({
      label: 'Перевірка іконки', control, controlId: 'pg-field-caret-regression',
      trailing: 'caret',
    });
    document.querySelector('#pg-field-test-area').append(field.field);
    field.setLeading(createIcon('search'));
    field.setTrailing(createIcon('expand-more'));
    field.setTrailing('caret');
  });
  const repeatedField = page.locator('#pg-field-test-area .pg-field')
    .filter({ has: page.locator('#pg-field-caret-regression') });
  await expect(repeatedField.locator('.pg-field__leading svg.pg-icon')).toHaveCount(1);
  await expect(repeatedField.locator('.pg-field__trailing svg.pg-icon.pg-field__caret')).toHaveCount(1);
});

test('Input, Select, Combobox and Tag Field show a permanent label above the border', async ({ page }) => {
  for (const type of ['input', 'select', 'combobox', 'tag-field']) {
    const component = page.locator('#pg-field-test-area .pg-' + type);
    const label = component.locator('.pg-field__label');
    const surface = component.locator('.pg-field__surface');
    const control = type === 'select' ? component.locator('.pg-listbox__trigger')
      : type === 'combobox' ? component.locator('input[role=combobox]')
      : component.locator('input:not([type=hidden])');
    const before = await label.boundingBox();
    const border = await surface.boundingBox();
    const originalOffset = before.y - border.y;
    expect(before.y + before.height).toBeLessThan(border.y);
    await control.focus();
    await expect(label).toHaveCSS('position', 'static');
    const after = await label.boundingBox();
    const afterBorder = await surface.boundingBox();
    expect(Math.abs(originalOffset - (after.y - afterBorder.y))).toBeLessThan(1);
    await expect(component.locator('fieldset.pg-field__outline, legend.pg-field__notch')).toHaveCount(0);
    await control.blur();
  }
});

test('input adornments are independent of text width and focus remains native', async ({ page }) => {
  const field = page.locator('#pg-field-test-area .pg-input').first();
  const prefix = field.locator('#pg-field-prefix');
  const label = field.locator('.pg-field__label');
  const rect = await prefix.boundingBox();
  const labelRect = await label.boundingBox();
  // The permanent label is ABOVE the whole field, not offset by its prefix.
  expect(labelRect.y + labelRect.height).toBeLessThan(rect.y);
  expect(rect.x).toBeGreaterThanOrEqual(labelRect.x);
  await field.getByRole('textbox', { name: 'Назва' }).fill('Pinguin');
  await expect(field.locator('.pg-field')).toHaveAttribute('data-pg-filled', 'true');
  await field.getByRole('button', { name: 'Допомога' }).click();
  await expect(field.getByRole('textbox', { name: 'Назва' })).toHaveValue('Pinguin');
});

test('single Select uses Listbox, retains form values and permanent label', async ({ page }) => {
  const owner = page.locator('#pg-field-test-area .pg-select');
  await expect(owner.locator('select')).toHaveCount(0);
  const select = owner.locator('.pg-listbox__trigger');
  await select.click();
  await owner.getByRole('option', { name: 'Польща' }).click();
  await expect(select).toContainText('Польща');
  const shell = page.locator('#pg-field-test-area .pg-select .pg-field');
  await expect(shell).toHaveAttribute('data-pg-filled', 'true');
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.append(window.pgFieldTest.select.element);
    document.body.append(form);
    window.pgFieldFormValue = new FormData(form).get('country');
  });
  expect(await page.evaluate(() => window.pgFieldFormValue)).toBe('pl');
});

test('combobox chooses by ArrowDown and Enter and stores stable value', async ({ page }) => {
  const combo = page.getByRole('combobox', { name: 'Вибір товару' });
  await combo.fill('Кре');
  await expect(page.getByRole('option', { name: 'Креатин' })).toBeVisible();
  await combo.press('ArrowDown');
  await combo.press('Enter');
  await expect(combo).toHaveValue('Креатин');
  await expect.poll(() => page.evaluate(() => window.pgFieldTest.combo.getValue())).toBe('two');
  await expect(page.locator('#pg-field-test-area .pg-combobox .pg-field')).toHaveAttribute('data-pg-filled', 'true');
  await combo.focus();
  await combo.press('Escape');
  await expect(combo).toHaveValue('Креатин');
});

test('tag field adds/removes values and retains a permanent label', async ({ page }) => {
  const field = page.locator('#pg-field-test-area .pg-tag-field');
  const input = field.locator('input[type=text]');
  await input.fill('Перший');
  await input.press('Enter');
  await expect(field.getByRole('button', { name: 'Видалити Перший' })).toBeVisible();
  await expect(field.locator('.pg-field')).toHaveAttribute('data-pg-filled', 'true');
  await input.fill('Другий');
  await input.press('Enter');
  await expect(field.getByRole('button', { name: 'Видалити Другий' })).toBeVisible();
  await input.press('Backspace');
  await expect(field.locator('.pg-tag-field__tag[data-pg-armed=true]')).toHaveCount(1);
  await input.press('Backspace');
  await expect(field.getByRole('button', { name: 'Видалити Другий' })).toHaveCount(0);
  await input.press('ControlOrMeta+z');
  await expect(field.getByRole('button', { name: 'Видалити Другий' })).toBeVisible();
});

test('dark theme, reduced motion and mobile widths retain the plain border', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
  for (const type of ['input', 'select', 'combobox', 'tag-field']) {
    const shell = page.locator('#pg-field-test-area .pg-' + type + ' .pg-field').first();
    const rect = await shell.boundingBox();
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(390);
    await expect(shell.locator('.pg-field__surface')).toHaveCSS('transition-duration', '0s');
  }
});


test('required custom Select supports form validation, reset, disabled options and scalar changes', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createSelect } = await import('/src/ui/select/select.js');
    const form = document.createElement('form');
    let changes = [];
    const field = createSelect({ label: 'Обов’язковий вибір', name: 'choice', required: true,
      options: [{label:'Перша',value:'one'}, {label:'Недоступна',value:'bad',disabled:true}],
      onChange: value => changes.push(value) });
    form.append(field.element);
    document.body.append(form);
    window.pgRequiredSelect = { field, form, changes };
    return { valid: form.checkValidity(), native: form.querySelectorAll('select').length };
  });
  expect(result).toEqual({ valid:false, native:0 });
  const root = page.locator('.pg-select').filter({hasText:'Обов’язковий вибір'});
  await root.locator('.pg-listbox__trigger').click();
  await expect(root.getByRole('option',{name:'Недоступна'})).toHaveAttribute('aria-disabled','true');
  await root.getByRole('option',{name:'Перша'}).click();
  expect(await page.evaluate(() => {
    const {field,form,changes}=window.pgRequiredSelect;
    return [field.getValue(),new FormData(form).get('choice'),form.checkValidity(),changes];
  })).toEqual(['one','one',true,['one']]);
  await page.evaluate(() => window.pgRequiredSelect.form.reset());
  await expect(root.locator('.pg-listbox__trigger')).toContainText('Оберіть значення');
});

test('protected Select uses the shared label info without a visible support row', async ({ page }) => {
  const message = 'Категорія системного або шаблонного запису захищена.';
  await page.evaluate(async info => {
    const { createSelect } = await import('/src/ui/select/select.js');
    const select = createSelect({
      id: 'pg-protected-select-test', label: 'Категорія', disabled: true, info,
      options: [{ value: 'nutrient', label: 'Нутрієнт' }], value: 'nutrient',
    });
    document.querySelector('#pg-field-test-area').append(select.element);
  }, message);
  const trigger = page.locator('#pg-protected-select-test');
  const owner = page.locator('.pg-select').filter({ has: trigger });
  const info = owner.locator('.pg-field__label-row .pg-field__info');
  await expect(trigger).toBeDisabled();
  await expect(trigger).toHaveAccessibleDescription(message);
  await expect(info).toHaveAttribute('data-pg-tooltip', message);
  await expect(owner.locator('.pg-listbox__support')).toBeHidden();
  await info.focus();
  await expect(info).toBeFocused();
});

test('searchable Listbox opens without an active option and activates on keyboard navigation', async ({ page }) => {
  await page.evaluate(async () => {
    const { createListbox } = await import('/src/ui/listbox/listbox.js');
    const field = createListbox({ id: 'pg-neutral-listbox', label: 'Типи', searchable: true, multiple: true,
      options: [{ value: 'a', label: 'Антизлежувач' }, { value: 'b', label: 'Барвник' }], value: ['b'] });
    document.querySelector('#pg-field-test-area').append(field.element);
  });
  const trigger = page.locator('#pg-neutral-listbox');
  const list = page.locator('#pg-neutral-listbox-options');
  const search = page.locator('#pg-neutral-listbox-search');
  await trigger.click();
  await expect(search).toBeFocused();
  expect(await search.getAttribute('aria-activedescendant')).toBeNull();
  await expect(list.locator('.pg-field__option--active')).toHaveCount(0);
  await expect(list.getByRole('option', { name: 'Барвник' })).toHaveAttribute('aria-selected', 'true');
  await search.press('ArrowDown');
  await expect(search).toHaveAttribute('aria-activedescendant', 'pg-neutral-listbox-option-0');
  await search.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.press('ArrowDown');
  await expect(search).toHaveAttribute('aria-activedescendant', 'pg-neutral-listbox-option-0');
});
