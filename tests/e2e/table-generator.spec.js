/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR BROWSER TESTS                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка окремої сторінки та спільної табличної основи.                              ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Instruments, Tools demos.                                                  ║
 * ║ ПУБЛІЧНИЙ API: Browser E2E.                                                                        ║
 * ║ ПРИНЦИП: Демонстрації не замінено, стан ізольований.                                               ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('real instruments page has a native table without framed fields or demo content', async ({ page }) => {
  await page.goto('/instruments');
  const panel = page.locator('#pg-instruments-panel-tables');
  const rows = panel.locator('table.pg-table tbody tr');
  await expect(rows).toHaveCount(1);
  const first = rows.first();
  const name = first.getByRole('textbox', { name: 'Назва' });
  const amount = first.getByRole('textbox', { name: 'Кількість' });
  await expect(name).toHaveText('Пищевая ценность');
  await expect(first.locator('th > strong')).toHaveCount(2);
  await expect(panel.locator('caption, input:not([type=radio]), textarea, .pg-field, .pg-input, .pg-collection-view, .pg-tools-toast-demo')).toHaveCount(0);
  await expect(first.locator(':scope > :is(td, th)')).toHaveCount(4);
  await first.hover();
  await expect(first.getByRole('button', { name: 'Перемістити рядок' })).toBeVisible();
  await expect(first.getByRole('button', { name: 'Дії рядка' })).toBeVisible();
  await amount.fill('25 г');
  await expect(amount).toHaveText('25 г');
  await expect(panel.locator('.pg-cell-editor, input:not([type=radio]), textarea')).toHaveCount(0);
  await first.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitemradio', { name: 'Підзаголовок', exact: true }).click();
  await expect(first.locator('th')).toHaveCount(2);
  await expect(first.locator('th > strong')).toHaveCount(0);
  await expect(amount).toHaveText('25 г');
  await page.getByRole('menuitemradio', { name: 'Звичайний', exact: true }).click();
  await expect(first.locator('th')).toHaveCount(0);
  await expect(first.locator('td')).toHaveCount(4);
  await expect(name).toHaveText('Пищевая ценность');
  await page.getByRole('menuitemradio', { name: 'Заголовок', exact: true }).click();
  await expect(first.locator('th > strong')).toHaveCount(2);
  await expect(amount).toHaveText('25 г');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await expect(add).toHaveCSS('justify-content', 'flex-start');
  await add.click();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByRole('textbox', { name: 'Назва' }).fill('Білки');
  await expect(rows.nth(1).getByRole('textbox', { name: 'Назва' })).toHaveText('Білки');
  await expect(amount).toHaveText('25 г');
  const handle = rows.nth(1).getByRole('button', { name: 'Перемістити рядок' });
  await handle.focus();
  await handle.press('ArrowUp');
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Білки');
  await page.goto('/tools');
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-toast-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-wave-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-thinking-progress-demo')).toBeVisible();
  await expect(page.getByRole('button', { name: /Вітання Pinguin V6/ })).toHaveCount(0);
  await expect(page.locator('#pg-instruments-panel-tables')).toHaveCount(0);
});

test('table geometry stays in workspace in pinned and narrow modes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const table = page.locator('#pg-instruments-panel-tables .pg-table');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-aside-mode', 'docked');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(async () => {
      const [a, b] = await Promise.all([table.boundingBox(), page.locator('.pg-shell__content').boundingBox()]);
      return a.x >= b.x - 1 && a.x + a.width <= b.x + b.width + 1;
    }).toBe(true);
    await expect.poll(async () => table.locator('tbody tr').first().locator(':scope > :is(td, th)').evaluateAll(cells => {
      const a = cells[1].getBoundingClientRect().width;
      const b = cells[2].getBoundingClientRect().width;
      return Math.round(100 * a / (a + b));
    })).toBe(70);
  }
});


test('document surface excludes control rails and corners follow the first and last data rows', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const inspect = row => row.evaluate(el => [...el.cells].map(cell => {
    const s = getComputedStyle(cell);
    return { tone: s.backgroundColor, tl: s.borderTopLeftRadius, tr: s.borderTopRightRadius,
      bl: s.borderBottomLeftRadius, br: s.borderBottomRightRadius, line: s.backgroundImage,
      size: s.backgroundSize, position: s.backgroundPosition, border: s.borderBottomWidth, borderColor: s.borderBottomColor };
  }));
  await expect(rows).toHaveCount(1);
  await page.mouse.move(10, 10);
  let cells = await inspect(rows.first());
  expect(cells[1].tone).toBe(cells[2].tone);
  for (const rail of [cells[0], cells[3]]) {
    expect(rail.tone).toBe('rgba(0, 0, 0, 0)');
    expect(rail.borderColor).toBe('rgba(0, 0, 0, 0)');
    expect([rail.tl, rail.tr, rail.bl, rail.br]).toEqual(['0px','0px','0px','0px']);
  }
  expect(cells[1].tl).toBe('16px');
  expect(cells[2].tr).toBe('16px');
  expect(cells[1].bl).toBe('16px');
  expect(cells[2].br).toBe('16px');
  expect(cells.every(c => c.line === 'none')).toBe(true);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await add.click();
  await add.click();
  await page.mouse.move(10, 10);
  await expect(rows).toHaveCount(3);
  cells = await inspect(rows.first());
  expect(cells[1].tone).toBe(cells[2].tone);
  for (const rail of [cells[0], cells[3]]) {
    expect(rail.tone).toBe('rgba(0, 0, 0, 0)');
    expect(rail.borderColor).toBe('rgba(0, 0, 0, 0)');
    expect([rail.tl, rail.tr, rail.bl, rail.br]).toEqual(['0px','0px','0px','0px']);
  }
  expect(cells[1].tl).toBe('16px');
  expect(cells[2].tr).toBe('16px');
  expect(cells[1].bl).toBe('0px');
  expect(cells[2].br).toBe('0px');
  expect(cells.slice(1, 3).every(c => c.line === 'none' && c.border === '1px' && c.borderColor !== 'rgba(0, 0, 0, 0)')).toBe(true);
  const middle = await inspect(rows.nth(1));
  expect(middle.every(c => [c.tl,c.tr,c.bl,c.br].every(radius => radius === '0px'))).toBe(true);
  const last = await inspect(rows.last());
  expect(last[1].tl).toBe('0px');
  expect(last[2].tr).toBe('0px');
  expect(last[1].bl).toBe('16px');
  expect(last[2].br).toBe('16px');
  expect(last.every(c => c.line === 'none' && c.border === '1px')).toBe(true);
});


test('only adjacent editable data cells have short vertical dividers', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(1);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' }).click();
  await expect(rows).toHaveCount(2);
  const inspect = row => row.evaluate(el => [...el.cells].map(cell => {
    const s = getComputedStyle(cell, '::before');
    return { content: s.content, width: s.width, top: s.top, bottom: s.bottom, pointer: s.pointerEvents };
  }));
  for (const row of [rows.first(), rows.last()]) {
    const cells = await inspect(row);
    expect(cells[2]).toMatchObject({ content: '""', width: '1px', top: '12px', bottom: '12px', pointer: 'none' });
    expect([cells[0], cells[1], cells[3]].every(c => c.content === 'none')).toBe(true);
  }
  await rows.first().hover();
  await rows.first().getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitemradio', { name: 'Підзаголовок', exact: true }).click();
  expect((await inspect(rows.first()))[2].width).toBe('1px');
});


test('pointer drag moves the actual opaque row and shifts its neighbors before drop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await add.click();
  await add.click();
  await expect(rows).toHaveCount(3);
  await rows.nth(1).getByRole('textbox', { name: 'Назва' }).fill('Білки');
  await rows.nth(1).getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await rows.nth(2).getByRole('textbox', { name: 'Назва' }).fill('Жири');
  const id = await rows.nth(1).getAttribute('data-pg-entry-id');
  const moving = page.locator('[data-pg-entry-id="' + id + '"]');
  const neighbor = rows.nth(2);
  await moving.hover();
  const handle = moving.getByRole('button', { name: 'Перемістити рядок' });
  const [h, start, target] = await Promise.all([handle.boundingBox(), moving.boundingBox(), neighbor.boundingBox()]);
  const x = h.x + h.width / 2;
  const y = h.y + h.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + target.y - start.y + 5, { steps: 8 });
  await expect(moving).toHaveAttribute('data-pg-drag-item', 'active');
  await expect(moving).toHaveCSS('opacity', '1');
  await expect(rows).toHaveCount(3);
  await expect(moving.getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await expect.poll(async () => (await moving.boundingBox()).y - start.y).toBeGreaterThan(35);
  await expect.poll(async () => (await neighbor.boundingBox()).y - target.y).toBeLessThan(-35);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.mouse.up();
  await expect(rows.last()).toHaveAttribute('data-pg-entry-id', id);
  await expect(moving).not.toHaveAttribute('data-pg-drag-item');
  await expect(rows.last().getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await expect(page.getByRole('menu')).toHaveCount(0);

  // Escape restores the original position without committing another move.
  await moving.hover();
  const h2 = await handle.boundingBox();
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2);
  await page.mouse.down();
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2 - 70, { steps: 6 });
  await expect(moving).toHaveAttribute('data-pg-drag-item', 'active');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(rows.last()).toHaveAttribute('data-pg-entry-id', id);
  await expect(moving).not.toHaveAttribute('data-pg-drag-item');
});


test('open row menu retains the shared row hover and has only row type commands', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' }).click();
  const row = rows.last();
  const name = row.getByRole('textbox', { name: 'Назва' });
  await name.fill('Білки');
  await name.evaluate(el => el.blur());
  await page.mouse.move(5, 5);
  const color = () => row.locator(':scope > td').evaluateAll(cells => cells.map(cell => getComputedStyle(cell).backgroundColor));
  const idle = await color();
  await row.hover();
  const hover = await color();
  expect(hover).not.toEqual(idle);
  await row.getByRole('button', { name: 'Дії рядка' }).click();
  const menu = page.getByRole('menu', { name: 'Дії рядка' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitemradio')).toHaveCount(4);
  await expect(menu.getByRole('menuitemradio', { name: /Перемістити/ })).toHaveCount(0);
  await menu.getByRole('menuitemradio', { name: 'Звичайний', exact: true }).hover();
  await expect(menu).toBeVisible();
  await expect.poll(color).toEqual(hover);
  await expect(row.locator('.pg-collection-view__selection-cell > .pg-collection-view__row-controls')).toHaveCSS('opacity', '1');
  await page.mouse.move(5, 5);
  await expect(menu).toBeHidden();
  await expect.poll(color).toEqual(idle);
});


test('row hover blends with each semantic base in light and dark themes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await add.click();
  await add.click();
  await expect(rows).toHaveCount(3);
  await rows.nth(1).hover();
  await rows.nth(1).getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitemradio', { name: 'Підзаголовок', exact: true }).click();
  await expect(rows.nth(1)).toHaveAttribute('data-pg-entry-kind', 'subheader');
  await page.mouse.move(5, 5);
  await expect(page.getByRole('menu', { name: 'Дії рядка' })).toBeHidden();
  const colors = row => row.evaluate(el => [...el.cells].slice(1, -1).map(cell => getComputedStyle(cell).backgroundColor));
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
    await page.mouse.move(5, 5);
    await page.evaluate(() => document.activeElement?.blur());
    const idle = [], hovered = [];
    for (let i = 0; i < 3; i++) {
      const row = rows.nth(i);
      await page.mouse.move(5, 5);
      const base = await colors(row);
      expect(new Set(base).size).toBe(1);
      idle.push(base[0]);
      await row.hover();
      const state = await colors(row);
      expect(new Set(state).size).toBe(1);
      expect(state[0]).not.toBe(base[0]);
      hovered.push(state[0]);
      // Resolve the exact blend in the current theme without depending on
      // the browser's serialization of rgb() versus color(srgb ...).
      const expected = await row.evaluate(el => {
        const probe = document.createElement('span');
        probe.style.backgroundColor = 'color-mix(in srgb, var(--pg-table-row-background, var(--pg-color-page)), var(--pg-color-text-primary) 3%)';
        el.cells[0].append(probe);
        const value = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return value;
      });
      expect(state[0]).toBe(expected);
    }
    expect(new Set(idle).size).toBe(3);
    expect(new Set(hovered).size).toBe(3);
  }
});


test('separator splits rounded groups and remains movable and reversible', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  const add = aside.getByRole('button', { name: 'Новий рядок' });
  const gap = aside.getByRole('button', { name: 'Розділювач', exact: true });
  await add.click();
  await gap.click();
  await add.click();
  await expect(rows).toHaveCount(4);
  const corners = row => row.evaluate(el => {
    const data = [...el.cells].slice(1, -1).filter(cell => !cell.hasAttribute('data-pg-cell-collapsed'));
    const first = getComputedStyle(data[0]), last = getComputedStyle(data.at(-1));
    return [first.borderTopLeftRadius, last.borderTopRightRadius, first.borderBottomLeftRadius, last.borderBottomRightRadius, first.borderBottomWidth];
  });
  const top = ['16px','16px','0px','0px','1px'];
  const bottom = ['0px','0px','16px','16px','1px'];
  const single = ['16px','16px','16px','16px','1px'];
  const empty = ['0px','0px','0px','0px','1px'];
  expect(await corners(rows.nth(0))).toEqual(top);
  expect(await corners(rows.nth(1))).toEqual(bottom);
  expect(await corners(rows.nth(2))).toEqual(empty);
  await expect(rows.nth(2).locator('td').nth(1)).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
  expect(await corners(rows.nth(3))).toEqual(single);
  await expect(rows.nth(2).getByRole('textbox')).toHaveCount(0);
  const id = await rows.nth(2).getAttribute('data-pg-entry-id');
  const separator = page.locator('[data-pg-entry-id="' + id + '"]');
  const handle = separator.getByRole('button', { name: 'Перемістити рядок' });
  await handle.focus();
  await handle.press('ArrowUp');
  await expect(rows.nth(1)).toHaveAttribute('data-pg-table-separator', '');
  expect(await corners(rows.nth(0))).toEqual(single);
  expect(await corners(rows.nth(2))).toEqual(top);
  expect(await corners(rows.nth(3))).toEqual(bottom);
  await separator.hover();
  await separator.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitemradio', { name: 'Звичайний', exact: true }).click();
  await expect(separator.getByRole('textbox')).toHaveCount(2);
  await separator.getByRole('textbox', { name: 'Назва' }).fill('Збережений текст');
  await separator.hover();
  await separator.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitemradio', { name: 'Порожній', exact: true }).click();
  await expect(separator.getByRole('textbox')).toHaveCount(0);
  await page.getByRole('menuitemradio', { name: 'Звичайний', exact: true }).click();
  await expect(separator.getByRole('textbox', { name: 'Назва' })).toHaveText('Збережений текст');
  expect(await corners(rows.nth(0))).toEqual(top);
  expect(await corners(rows.nth(1))).toEqual(['0px','0px','0px','0px','1px']);
  await gap.click();
  await expect(rows).toHaveCount(5);
  await expect(gap).toBeDisabled();
  expect(await corners(rows.nth(3))).toEqual(bottom);
  expect(await corners(rows.nth(4))).toEqual(empty);
  await expect(rows.nth(4).locator('td').nth(1)).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
});


test('two row actions share fixed space and deletion restores rounded groups', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole('button', { name: 'Видалити рядок' })).toBeDisabled();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await aside.getByRole('button', { name: 'Розділювач', exact: true }).click();
  await aside.getByRole('button', { name: 'Новий рядок' }).click();
  await expect(rows).toHaveCount(3);
  const gap = rows.nth(1);
  await gap.hover();
  const menu = gap.getByRole('button', { name: 'Дії рядка' });
  const remove = gap.getByRole('button', { name: 'Видалити рядок' });
  await expect(remove).toBeEnabled();
  const [a, b] = await Promise.all([menu.boundingBox(), remove.boundingBox()]);
  expect(Math.abs(a.y - b.y)).toBeLessThan(2);
  expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1);
  await remove.click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first().locator(':scope > :is(td,th)').nth(1)).toHaveCSS('border-bottom-left-radius', '0px');
  await rows.last().hover();
  await rows.last().getByRole('button', { name: 'Видалити рядок' }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole('button', { name: 'Видалити рядок' })).toBeDisabled();
  await expect(rows.first().locator(':scope > :is(td,th)').nth(1)).toHaveCSS('border-bottom-left-radius', '16px');
  await expect(rows.first().locator(':scope > :is(td,th)').nth(2)).toHaveCSS('border-bottom-width', '1px');
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Пищевая ценность');
});


test('row controls fade together and delete changes to danger on interaction', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' }).click();
  const row = rows.last();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(5, 5);
  const leading = row.locator('.pg-collection-view__selection-cell > .pg-collection-view__row-controls');
  const trailing = row.locator('.pg-collection-view__actions-cell > .pg-collection-view__row-controls');
  const remove = row.getByRole('button', { name: 'Видалити рядок' });
  for (const controls of [leading, trailing]) {
    await expect(controls).toHaveCSS('opacity', '0');
    await expect(controls).toHaveCSS('transition-property', 'opacity');
    await expect(controls).toHaveCSS('transition-duration', '0.15s');
  }
  const width = (await row.boundingBox()).width;
  await row.hover();
  for (const controls of [leading, trailing]) await expect(controls).toHaveCSS('opacity', '1');
  const idle = await remove.evaluate(el => getComputedStyle(el).color);
  await expect(remove).toHaveAttribute('data-pg-tone', 'danger');
  await remove.hover();
  const expected = await remove.evaluate(el => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--pg-tone-danger-on-soft)';
    el.append(probe);
    const result = getComputedStyle(probe).color;
    probe.remove();
    return result;
  });
  await expect(remove).toHaveCSS('color', expected);
  expect(expected).not.toBe(idle);
  await page.mouse.move(5, 5);
  for (const controls of [leading, trailing]) await expect(controls).toHaveCSS('opacity', '0');
  expect((await row.boundingBox()).width).toBe(width);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const controls of [leading, trailing]) await expect(controls).toHaveCSS('transition-duration', '0s');
});


test('row type menu shows exactly one persistent checkmark independently for each row', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const first = rows.first();
  const open = async row => {
    await row.hover();
    await row.getByRole('button', { name: 'Дії рядка' }).click();
    return page.getByRole('menu', { name: 'Дії рядка' });
  };
  const selected = async (menu, label) => {
    await expect(menu.locator('[role="menuitemradio"][aria-checked="true"]')).toHaveCount(1);
    await expect(menu.getByRole('menuitemradio', { name: label, exact: true })).toHaveAttribute('aria-checked', 'true');
  };
  let menu = await open(first);
  await selected(menu, 'Заголовок');
  await menu.getByRole('menuitemradio', { name: 'Звичайний', exact: true }).hover();
  await selected(menu, 'Заголовок');
  await menu.getByRole('menuitemradio', { name: 'Підзаголовок', exact: true }).click();
  await expect(first).toHaveAttribute('data-pg-entry-kind', 'subheader');
  await selected(menu, 'Підзаголовок');
  await menu.getByRole('menuitemradio', { name: 'Підзаголовок', exact: true }).click();
  await selected(menu, 'Підзаголовок');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  menu = await open(first);
  await selected(menu, 'Підзаголовок');
  await page.keyboard.press('Escape');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' }).click();
  menu = await open(rows.last());
  await selected(menu, 'Звичайний');
  await page.keyboard.press('Escape');
  menu = await open(first);
  await selected(menu, 'Підзаголовок');
});


test('row actions fade after pointer selection without losing keyboard focus access', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const row = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const trigger = row.getByRole('button', { name: 'Дії рядка' });
  const controls = row.locator('.pg-collection-view__actions-cell > .pg-collection-view__row-controls');
  const menu = page.getByRole('menu', { name: 'Дії рядка' });
  await row.hover();
  await trigger.click();
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitemradio', { name: 'Порожній', exact: true }).hover();
  await expect(controls).toHaveCSS('opacity', '1');
  await menu.getByRole('menuitemradio', { name: 'Порожній', exact: true }).click();
  await expect(row).toHaveAttribute('data-pg-entry-kind', 'separator');
  await expect(menu).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(menu).toBeHidden();
  await expect(controls).toHaveCSS('opacity', '0');
  await expect(controls).toHaveCSS('pointer-events', 'none');

  // A real keyboard interaction still reveals the focused trigger.
  await row.getByRole('button', { name: 'Перемістити рядок' }).focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  await expect(controls).toHaveCSS('opacity', '1');
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(controls).toHaveCSS('opacity', '1');
  await page.mouse.click(5, 5);
  await expect(controls).toHaveCSS('opacity', '0');
});


test('separator adjacency is blocked by aside, type menu, delete and reorder', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  const gap = aside.getByRole('button', { name: 'Розділювач', exact: true });
  const add = aside.getByRole('button', { name: 'Новий рядок' });
  await gap.click();
  await expect(gap).toBeDisabled();
  await add.click();
  await expect(gap).toBeEnabled();
  await gap.click();
  await add.click();
  await expect(rows).toHaveCount(5);
  const middle = rows.nth(2);
  await middle.hover();
  await expect(middle.getByRole('button', { name: 'Видалити рядок' })).toBeDisabled();
  await middle.getByRole('button', { name: 'Дії рядка' }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Порожній', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  const ids = () => rows.evaluateAll(nodes => nodes.map(node => node.dataset.pgEntryId));
  const before = await ids();
  const handle = rows.nth(3).getByRole('button', { name: 'Перемістити рядок' });
  await handle.focus();
  await handle.press('ArrowUp');
  expect(await ids()).toEqual(before);
  await handle.press('ArrowDown');
  await expect(rows.last()).toHaveAttribute('data-pg-table-separator', '');
  await expect(gap).toBeDisabled();
  await expect(rows.nth(2).getByRole('button', { name: 'Видалити рядок' })).toBeEnabled();
});


test('row menu places two compact toolbars side by side and fits the input switch', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const id = await rows.first().getAttribute('data-pg-entry-id');
  const first = page.locator('[data-pg-entry-id="' + id + '"]');
  const trigger = first.getByRole('button', { name: 'Дії рядка' });
  await first.getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await trigger.click();
  const popup = first.locator('.pg-menu__panel');
  const formats = popup.getByRole('toolbar', { name: 'Форматування рядка' });
  const inserts = popup.getByRole('group', { name: 'Створення рядка' });
  await expect(popup.locator('.pg-menu__separator')).toHaveCount(0);
  await expect(formats).toHaveClass('pg-toolbar');
  await expect(formats).toHaveAttribute('data-pg-variant', 'floating');
  await expect(formats).toHaveAttribute('data-pg-density', 'compact');
  await expect(formats.locator('.pg-mini-button')).toHaveCount(5);
  await expect(inserts).toHaveClass('pg-toolbar');
  await expect(inserts).toHaveAttribute('data-pg-density', 'compact');
  await expect(inserts.locator('.pg-mini-button')).toHaveCount(2);
  await expect(inserts.getByRole('button', { name: 'Створити вгорі' })).toHaveText('');
  await expect(inserts.getByRole('button', { name: 'Створити внизу' })).toHaveText('');
  const mode = popup.getByRole('radiogroup', { name: 'Режим вводу' });
  await expect(mode).toHaveAttribute('data-pg-fit', 'true');
  const [left, right, bounds, switchBounds] = await Promise.all([
    formats.boundingBox(), inserts.boundingBox(), popup.boundingBox(), mode.boundingBox(),
  ]);
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  expect(right.x).toBeGreaterThan(left.x + left.width - 1);
  expect(bounds.x + bounds.width - right.x - right.width).toBeLessThanOrEqual(8);
  expect(switchBounds.width).toBeLessThan(bounds.width * .75);
  expect(Math.abs(switchBounds.x + switchBounds.width / 2 - bounds.x - bounds.width / 2)).toBeLessThan(2);
  await expect(formats.getByRole('button')).toHaveCount(5);
  await expect(inserts.getByRole('button')).toHaveCount(2);
  await expect(formats.getByRole('button', { name: 'Жирний', exact: true })).toBeDisabled();
  const merge = formats.getByRole('button', { name: 'Об’єднати' });
  await merge.click();
  await expect(merge).toHaveAttribute('aria-pressed', 'true');
  await expect(first.getByRole('textbox', { name: 'Кількість' })).toHaveCount(0);
  await expect(first.locator('[colspan="2"]')).toHaveCount(1);
  await merge.click();
  await expect(first.getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await formats.getByRole('button', { name: 'Заголовок H3' }).click();
  await expect(first.locator('h3')).toHaveCount(1);
  await expect(popup.getByRole('menuitemradio', { checked: true })).toHaveCount(0);
  await formats.getByRole('button', { name: 'Заголовок H3' }).click();
  await expect(first).toHaveAttribute('data-pg-entry-kind', 'data');
  await formats.getByRole('button', { name: 'Жирний', exact: true }).click();
  await expect(first.locator('td > strong')).toHaveCount(2);
  await formats.getByRole('button', { name: 'Курсив' }).click();
  await expect(first.locator('em')).toHaveCount(2);
  await popup.getByText('Поле', { exact: true }).click();
  await expect(first.getByRole('textbox', { name: 'Назва' })).toHaveAttribute('aria-multiline', 'true');
  await inserts.getByRole('button', { name: 'Створити вгорі' }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await expect(popup).toBeVisible();
  await inserts.getByRole('button', { name: 'Створити внизу' }).click();
  await expect(rows).toHaveCount(3);
});


test('settings stay open through repeated type, format, label and insertion presses, then dismiss on leave', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  const row = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const popup = row.locator('.pg-menu__panel');
  const trigger = row.getByRole('button', { name: 'Дії рядка' });
  await row.hover();
  await trigger.click();
  await expect(popup).toHaveAttribute('data-pg-popup-motion', '');
  await expect(popup).toBeVisible();
  const types = ['Порожній', 'Звичайний', 'Підзаголовок', 'Звичайний'];
  const kinds = ['separator', 'data', 'subheader', 'data'];
  for (let i = 0; i < types.length; i++) {
    await popup.getByRole('menuitemradio', { name: types[i], exact: true }).click();
    await expect(row).toHaveAttribute('data-pg-entry-kind', kinds[i]);
    await expect(popup).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  }
  await popup.getByRole('button', { name: 'Курсив' }).click();
  await expect(popup.getByRole('button', { name: 'Курсив' })).toHaveAttribute('aria-pressed', 'true');
  await popup.getByText('Поле', { exact: true }).click();
  await expect(row.getByRole('textbox', { name: 'Назва' })).toHaveAttribute('aria-multiline', 'true');
  await expect(popup).toBeVisible();
  // A short transit outside the surface must not swallow an intended click.
  await page.mouse.move(5, 5);
  await popup.getByText('Строка', { exact: true }).click();
  await expect(row.getByRole('textbox', { name: 'Назва' })).toHaveAttribute('aria-multiline', 'false');
  await popup.getByRole('button', { name: 'Створити внизу' }).click();
  await expect(page.locator('#pg-instruments-panel-tables .pg-table tbody tr')).toHaveCount(2);
  await expect(popup).toBeVisible();
  await popup.getByRole('button', { name: 'Створити внизу' }).click();
  await expect(page.locator('#pg-instruments-panel-tables .pg-table tbody tr')).toHaveCount(3);
  await expect(popup).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(popup).toHaveJSProperty('inert', true);
  await expect(popup).toBeHidden();
});


test('active page shortcuts append without cell focus and protect adjacent separators', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(2);
  await expect(rows.last().getByRole('textbox', { name: 'Назва' })).toBeFocused();
  await page.keyboard.press('Control+Shift+Enter');
  await expect(rows).toHaveCount(3);
  await expect(rows.last()).toHaveAttribute('data-pg-entry-kind', 'separator');
  await page.keyboard.press('Control+Shift+Enter');
  await expect(rows).toHaveCount(3);
  await page.keyboard.press('Control+Delete');
  await expect(rows).toHaveCount(2);
  await expect(rows.last().getByRole('textbox', { name: 'Назва' })).toBeFocused();
  await page.keyboard.press('Control+Delete');
  await page.keyboard.press('Control+Delete');
  await expect(rows).toHaveCount(1);
  await page.locator('.pg-shell__local-nav').click();
  await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(2);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(5, 5);
  await page.keyboard.press('Control+Delete');
  await expect(rows).toHaveCount(2);
  await rows.last().hover();
  await page.keyboard.press('Control+Delete');
  await expect(rows).toHaveCount(1);
  await page.goto('/tools');
  await page.keyboard.press('Control+Enter');
  await expect(page.locator('#pg-instruments-panel-tables')).toHaveCount(0);
});

test('field mode grows with plain Enter while Control+Enter appends a row', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const first = rows.first();
  await first.hover();
  await first.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByText('Поле', { exact: true }).click();
  await page.keyboard.press('Escape');
  const name = first.getByRole('textbox', { name: 'Назва' });
  await name.fill('Перший рядок');
  const before = (await first.boundingBox()).height;
  await name.press('End');
  for (let i = 0; i < 4; i++) {
    await name.press('Enter');
    await page.keyboard.insertText('Наступний рядок');
  }
  await expect.poll(async () => (await first.boundingBox()).height).toBeGreaterThan(before);
  await expect(rows).toHaveCount(1);
  await name.press('Control+Enter');
  await expect(rows).toHaveCount(2);
  await expect(rows.last().getByRole('textbox', { name: 'Назва' })).toBeFocused();
});

test('holding a dragged row at the scrollport edge scrolls and stops on release', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 650 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const panel = page.locator('#pg-instruments-panel-tables');
  const rows = panel.locator('.pg-table tbody tr');
  await rows.first().getByRole('textbox', { name: 'Назва' }).focus();
  for (let i = 0; i < 26; i++) await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(27);
  await panel.evaluate(el => { el.scrollTop = 0; });
  const id = await rows.first().getAttribute('data-pg-entry-id');
  const row = panel.locator('[data-pg-entry-id="' + id + '"]');
  await row.hover();
  const handle = await row.getByRole('button', { name: 'Перемістити рядок' }).boundingBox();
  const bounds = await panel.boundingBox();
  const x = handle.x + handle.width / 2;
  await page.mouse.move(x, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, bounds.y + bounds.height - 5, { steps: 12 });
  await expect(row).toHaveAttribute('data-pg-drag-item', 'active');
  await expect.poll(() => panel.evaluate(el => el.scrollTop)).toBeGreaterThan(100);
  await page.mouse.up();
  await expect(row).not.toHaveAttribute('data-pg-drag-item');
  const after = await panel.evaluate(el => el.scrollTop);
  await page.waitForTimeout(180);
  expect(await panel.evaluate(el => el.scrollTop)).toBe(after);
  expect(await row.evaluate(el => el.rowIndex)).toBeGreaterThan(0);
});


test('drag handle click never opens settings, including after separator shortcut', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.keyboard.press('Control+Shift+Enter');
  await expect(rows).toHaveCount(2);
  const row = rows.last();
  const handle = row.getByRole('button', { name: 'Перемістити рядок' });
  const trigger = row.getByRole('button', { name: 'Дії рядка' });
  await row.hover();
  await handle.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await handle.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await handle.press('ArrowUp');
  await expect(rows.first()).toHaveAttribute('data-pg-entry-kind', 'separator');
  await rows.first().hover();
  await rows.first().getByRole('button', { name: 'Дії рядка' }).click();
  await expect(page.getByRole('menu', { name: 'Дії рядка' })).toBeVisible();
});

test('page shortcuts respect external editors and modal dialogs', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'external-shortcut-editor';
    document.body.append(input);
    input.focus();
  });
  await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(1);
  await page.evaluate(() => {
    document.querySelector('#external-shortcut-editor').remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'shortcut-test-dialog';
    dialog.append(document.createElement('button'));
    document.body.append(dialog);
    dialog.showModal();
  });
  await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(1);
  await page.evaluate(() => document.querySelector('#shortcut-test-dialog').remove());
  await page.keyboard.press('Control+Enter');
  await expect(rows).toHaveCount(2);
});


test('draft survives immediate reload and navigation with stable row order and values', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await page.keyboard.press('Control+Enter');
  await rows.last().getByRole('textbox', { name: 'Назва' }).fill('Білки');
  await rows.last().getByRole('textbox', { name: 'Кількість' }).fill('0');
  await rows.last().hover();
  await rows.last().getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('button', { name: 'Курсив' }).click();
  await page.keyboard.press('Escape');
  const handle = rows.last().getByRole('button', { name: 'Перемістити рядок' });
  await handle.focus();
  await handle.press('ArrowUp');
  await page.reload();
  await expect(rows).toHaveCount(2);
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Білки');
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveText('0');
  await expect(rows.first().locator('em')).toHaveCount(2);
  await expect(rows.last().getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await rows.first().getByRole('textbox', { name: 'Назва' }).fill('Нова назва');
  await page.getByRole('link', { name: 'Демонстрації', exact: true }).click();
  await page.getByRole('link', { name: 'Таблиці', exact: true }).click();
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Нова назва');
});

test('refresh cancels safely or resets document and saved draft after confirmation', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await page.keyboard.press('Control+Enter');
  const refresh = page.getByRole('button', { name: 'Оновити таблицю' });
  await expect(refresh).toHaveClass(/\bpg-mini-button\b/);
  await expect(refresh).toHaveCSS('width', '32px');
  await expect(refresh).toHaveCSS('height', '32px');
  await refresh.hover();
  await expect.poll(() => refresh.evaluate(el => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(16);
  await refresh.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Скасувати' }).click();
  await expect(rows).toHaveCount(2);
  await refresh.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Очистити', exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Пищевая ценность');
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveText('');
  await page.reload();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveText('');
});


test('language switch rolls canonical heading and persists without translating custom text', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const name = rows.first().getByRole('textbox', { name: 'Назва' });
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  await page.keyboard.press('Control+Enter');
  await rows.last().getByRole('textbox', { name: 'Назва' }).fill('Моя назва');
  const height = (await rows.first().boundingBox()).height;
  await page.evaluate(() => {
    window.__pgReelObserved = null;
    const observer = new MutationObserver(() => {
      const track = document.querySelector('.pg-vertical-reel__text-host > .pg-vertical-reel > .pg-vertical-reel__track');
      if (track) {
        window.__pgReelObserved = { duration: getComputedStyle(track).transitionDuration, text: track.textContent };
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await lang.getByText('UA', { exact: true }).click();
  await expect(name).toHaveText('Харчова цінність');
  const observed = await page.evaluate(() => window.__pgReelObserved);
  expect(observed?.duration).toBe('0.28s');
  expect(observed?.text).toBe('Харчова цінністьПищевая ценность');
  await expect(rows.first().locator('.pg-vertical-reel__text-host > .pg-vertical-reel')).toHaveCount(0);
  expect((await rows.first().boundingBox()).height).toBe(height);
  await expect(rows.last().getByRole('textbox', { name: 'Назва' })).toHaveText('Моя назва');
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveText('25 г');
  await page.reload();
  await expect(lang.getByRole('radio', { name: 'UA' })).toBeChecked();
  await expect(name).toHaveText('Харчова цінність');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await lang.getByText('RU', { exact: true }).click();
  await expect(name).toHaveText('Пищевая ценность');
  await expect(rows.first().locator('.pg-vertical-reel__text-host > .pg-vertical-reel')).toHaveCount(0);
  await lang.getByText('UA', { exact: true }).click();
  await page.getByRole('button', { name: 'Оновити таблицю' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Очистити', exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(name).toHaveText('Харчова цінність');
  await name.fill('Свій заголовок');
  await lang.getByText('RU', { exact: true }).click();
  await expect(name).toHaveText('Свій заголовок');
});


test('aside templates are bilingual, persist and reuse an existing separator', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await lang.getByText('UA', { exact: true }).click();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await aside.getByRole('button', { name: 'Додати харчову цінність' }).click();
  await expect(rows).toHaveCount(11);
  await expect(rows.nth(1).getByRole('textbox', { name: 'Назва' })).toHaveText('Калорії');
  await rows.nth(1).getByRole('textbox', { name: 'Кількість' }).fill('0');
  await rows.nth(2).getByRole('textbox', { name: 'Назва' }).fill('Моя назва');
  await aside.getByRole('button', { name: 'Додати вітаміни' }).click();
  await expect(rows).toHaveCount(24);
  await aside.getByRole('button', { name: 'Додати амінокислоти' }).click();
  await expect(rows).toHaveCount(44);
  await aside.getByRole('button', { name: 'Розділювач', exact: true }).click();
  await aside.getByRole('button', { name: 'Інгредієнти', exact: true }).click();
  await expect(rows).toHaveCount(47);
  await expect(rows.nth(45).getByRole('textbox', { name: 'Назва' })).toHaveText('Інгредієнти');
  await expect(rows.nth(46).getByRole('textbox', { name: 'Назва' })).toHaveAttribute('aria-multiline', 'true');
  await aside.getByRole('button', { name: 'Додати попередження' }).click();
  await expect(rows).toHaveCount(49);
  await aside.getByRole('button', { name: 'Додати різний склад' }).click();
  await expect(rows).toHaveCount(51);
  await lang.getByText('RU', { exact: true }).click();
  await expect(rows.nth(1).getByRole('textbox', { name: 'Назва' })).toHaveText('Калории');
  await expect(rows.nth(1).getByRole('textbox', { name: 'Кількість' })).toHaveText('0');
  await expect(rows.nth(2).getByRole('textbox', { name: 'Назва' })).toHaveText('Моя назва');
  await expect(rows.nth(45).getByRole('textbox', { name: 'Назва' })).toHaveText('Ингредиенты');
  await page.reload();
  await expect(rows).toHaveCount(51);
  await expect(rows.nth(1).getByRole('textbox', { name: 'Кількість' })).toHaveText('0');
});


test('ingredients are one rounded group and multiline controls do not move', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Інгредієнти', exact: true }).click();
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(4);
  const header = rows.nth(2), field = rows.nth(3);
  await expect(rows.nth(1).locator('td').nth(1)).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
  const corners = row => row.evaluate(el => {
    const data = [...el.cells].slice(1, -1).filter(cell => !cell.hasAttribute('data-pg-cell-collapsed'));
    const a = getComputedStyle(data[0]), b = getComputedStyle(data.at(-1));
    return [a.borderTopLeftRadius, b.borderTopRightRadius, a.borderBottomLeftRadius, b.borderBottomRightRadius];
  });
  expect(await corners(header)).toEqual(['16px','16px','0px','0px']);
  expect(await corners(field)).toEqual(['0px','0px','16px','16px']);
  const offsets = row => row.evaluate(el => {
    const top = el.getBoundingClientRect().top;
    return [...el.querySelectorAll('[data-pg-drag-handle], [data-pg-action="delete-row"], [role="textbox"]:not([hidden])')]
      .map(node => node.getBoundingClientRect().top - top);
  });
  const before = await offsets(field), height = (await field.boundingBox()).height;
  const input = field.getByRole('textbox', { name: 'Назва' });
  await input.fill('Перший рядок');
  await input.press('End');
  for (let i = 0; i < 5; i++) {
    await input.press('Enter');
    await page.keyboard.insertText('Наступний рядок');
  }
  await expect.poll(async () => (await field.boundingBox()).height).toBeGreaterThan(height);
  const after = await offsets(field);
  expect(after.length).toBe(before.length);
  after.forEach((value, i) => expect(Math.abs(value - before[i])).toBeLessThan(1));
  await page.reload();
  expect(await corners(header)).toEqual(['16px','16px','0px','0px']);
  expect(await corners(field)).toEqual(['0px','0px','16px','16px']);
});


test('serving language errors use shared field token and switch corrects known forms', async ({ page }) => {
  await page.goto('/instruments');
  const first = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const amount = first.getByRole('textbox', { name: 'Кількість' });
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await lang.getByText('UA', { exact: true }).click();
  await amount.fill('100 грамм');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  expect(await amount.evaluate(el => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--pg-color-input-error)';
    el.parentElement.append(probe);
    const result = getComputedStyle(el).color === getComputedStyle(probe).color;
    probe.remove(); return result;
  })).toBe(true);
  await lang.getByText('RU', { exact: true }).click();
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
  await lang.getByText('UA', { exact: true }).click();
  await expect(amount).toHaveText('100 грам');
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
  await amount.fill('2 капсулы');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await lang.getByText('RU', { exact: true }).click();
  await lang.getByText('UA', { exact: true }).click();
  await expect(amount).toHaveText('2 капсули');
  await amount.fill('100 грамм');
  await page.reload();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await amount.fill('100 грам');
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
});


test('hyphen-prefixed nutrition labels keep the same horizontal position during language reel', async ({ page }) => {
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Додати харчову цінність' }).click();
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(11);
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await page.evaluate(() => {
    window.__pgIndentedReels = [];
    const observer = new MutationObserver(() => {
      const hosts = [...document.querySelectorAll('.pg-vertical-reel__text-host[data-pg-rolling="true"]')];
      for (const host of hosts) {
        const target = host.querySelector('[contenteditable]');
        if (!target?.textContent.startsWith('- ')) continue;
        const slots = [...host.querySelectorAll('.pg-vertical-reel__slot')];
        if (slots.length !== 2) continue;
        function hyphenOffset(node) {
          const range = document.createRange();
          range.setStart(node.firstChild, 0);
          range.setEnd(node.firstChild, 1);
          return range.getBoundingClientRect().left - node.getBoundingClientRect().left;
        }
        window.__pgIndentedReels.push({
          text: target.textContent,
          live: hyphenOffset(target),
          incoming: hyphenOffset(slots[0]),
          outgoing: hyphenOffset(slots[1]),
          whiteSpace: getComputedStyle(target).whiteSpace,
          slotSpace: getComputedStyle(slots[0]).whiteSpace,
        });
      }
      if (window.__pgIndentedReels.length >= 4) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await lang.getByText('UA', { exact: true }).click();
  await expect(rows.nth(3).getByRole('textbox', { name: 'Назва' })).toHaveText('- насичені');
  const measured = await page.evaluate(() => window.__pgIndentedReels);
  expect(measured.length).toBeGreaterThanOrEqual(4);
  for (const item of measured) {
    expect(item.whiteSpace).toBe('pre');
    expect(item.slotSpace).toBe(item.whiteSpace);
    expect(Math.abs(item.incoming - item.live)).toBeLessThan(0.5);
    expect(Math.abs(item.outgoing - item.live)).toBeLessThan(0.5);
  }
  await lang.getByText('RU', { exact: true }).click();
  await expect(rows.nth(3).getByRole('textbox', { name: 'Назва' })).toHaveText('- насыщенные');
});


test('copies exact HTML and BR source, validates serving and handles rejected clipboard', async ({ page }) => {
  await page.addInitScript(() => {
    window.__pgClipboard = [];
    window.__pgClipboardReject = false;
    window.__pgClipboardValue = '';
    window.__pgClipboardReads = 0;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      readText: async () => { window.__pgClipboardReads++; return window.__pgClipboardValue; },
      writeText: async value => {
        if (window.__pgClipboardReject) throw new Error('denied');
        window.__pgClipboard.push(value);
        window.__pgClipboardValue = value;
      },
    } });
  });
  await page.goto('/instruments');
  const aside = page.locator('#pg-aside-panel');
  const header = page.locator('.pg-shell__header-actions');
  const html = header.locator('[data-pg-action="copy-html"]');
  const br = header.locator('[data-pg-action="copy-br"]');
  await expect(aside).toBeHidden();
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const amount = rows.first().getByRole('textbox', { name: 'Кількість' });
  await expect(html).toBeHidden();
  await expect(br).toBeHidden();
  expect(await page.evaluate(() => window.__pgClipboard)).toEqual([]);
  await page.getByRole('radiogroup', { name: 'Мова складу' }).getByText('UA', { exact: true }).click();
  await amount.fill('100 грамм');
  await expect(html).toBeHidden();
  await expect(br).toBeHidden();
  expect(await page.evaluate(() => window.__pgClipboard)).toEqual([]);
  await amount.fill('100 грам');
  await expect(html).toBeVisible();
  await expect(br).toBeVisible();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await aside.getByRole('button', { name: 'Додати харчову цінність' }).click();
  await rows.nth(1).getByRole('textbox', { name: 'Кількість' }).fill('0');
  await html.click();
  await expect.poll(() => page.evaluate(() => window.__pgClipboard.length)).toBe(1);
  expect(await page.evaluate(() => window.__pgClipboard[0])).toBe('<table><tbody><tr><th><strong>Харчова цінність</strong></th><th><strong>100 грам</strong></th></tr><tr><td>Калорії</td><td>0</td></tr></tbody></table>');
  await br.click();
  await expect.poll(() => page.evaluate(() => window.__pgClipboard.length)).toBe(2);
  expect(await page.evaluate(() => window.__pgClipboard[1])).toBe('<strong>100 грам</strong><br>Калорії 0<br>');
  const readCount = await page.evaluate(() => window.__pgClipboardReads);
  await br.click();
  await expect.poll(() => page.evaluate(() => window.__pgClipboardReads)).toBe(readCount + 1);
  expect(await page.evaluate(() => window.__pgClipboard.length)).toBe(2);
  await expect(page.locator('.pg-toast').filter({ hasText: 'Склад на 1 порцію скопійовано' })).toHaveCount(1);
  await html.click();
  await expect.poll(() => page.evaluate(() => window.__pgClipboard.length)).toBe(3);
  await page.evaluate(() => { window.__pgClipboardValue = 'external'; });
  await html.click();
  await expect.poll(() => page.evaluate(() => window.__pgClipboard.length)).toBe(4);
  await page.evaluate(() => {window.__pgClipboardReject = true; window.__pgClipboardValue = 'external';});
  await br.click();
  await expect(page.locator('.pg-toast').filter({ hasText: 'Помилка копіювання' })).toHaveCount(1);
  expect(await page.evaluate(() => window.__pgClipboard.length)).toBe(4);
});


test('shared disclosure hides rows without resetting data and leaves copy actions available', async ({ page }) => {
  await page.goto('/instruments');
  await page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first().getByRole('textbox', { name: 'Кількість' }).fill('100 грамм');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  const disclosure = aside.getByRole('button', { name: 'Рядки', exact: true });
  const add = aside.getByRole('button', { name: 'Новий рядок', exact: true });
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
  await add.click();
  await expect(rows).toHaveCount(2);
  await disclosure.click();
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  const panel = aside.locator('.pg-disclosure').filter({ has: disclosure }).locator('.pg-disclosure__panel');
  await expect(panel).toHaveJSProperty('inert', true);
  await expect.poll(() => panel.evaluate(el => el.getBoundingClientRect().height)).toBe(0);
  const header = page.locator('.pg-shell__header-actions');
  await expect(header.getByRole('button', { name: 'Склад', exact: true })).toHaveClass(/\bpg-button--group\b/);
  await expect(header.getByRole('button', { name: '1 порція', exact: true })).toBeVisible();
  await expect(aside.locator('[data-pg-action^="copy-"]')).toHaveCount(0);
  await expect(aside.locator('.pg-aside__divider')).toHaveCount(1);
  for (const list of await aside.locator('.pg-disclosure .pg-aside__list').all()) {
    await expect(list).toHaveCSS('padding-left', '0px');
    await expect(list).toHaveCSS('padding-bottom', '0px');
  }
  await expect(aside.getByRole('button', { name: 'Додати харчову цінність' })).toBeVisible();
  await expect(rows).toHaveCount(2);
  await disclosure.press('Enter');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(add).toBeVisible();
  await add.click();
  await expect(rows).toHaveCount(3);
});


test('aside grows to its natural content height and scrolls only at the viewport limit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await expect(aside).toBeVisible();
  const metrics = () => aside.evaluate(el => ({
    height: el.getBoundingClientRect().height,
    bottom: el.getBoundingClientRect().bottom,
    client: el.clientHeight, scroll: el.scrollHeight,
    available: innerHeight - 12,
  }));
  // The full instrument Aside fits on a tall viewport.
  await expect.poll(async () => { const m = await metrics(); return m.scroll - m.client; }).toBeLessThanOrEqual(1);
  // Verify the shared shell limit with a larger contextual content block.
  const initialHeight = (await metrics()).height;
  await aside.evaluate(el => {
    const extra = document.createElement('div');
    extra.style.height = '200px';
    el.querySelector('.pg-aside__controls').append(extra);
  });
  await expect.poll(async () => (await metrics()).height).toBeGreaterThan(initialHeight + 190);
  await expect.poll(async () => { const m = await metrics(); return m.scroll - m.client; }).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 1440, height: 380 });
  await expect.poll(async () => { const m = await metrics(); return m.bottom - m.available; }).toBeLessThanOrEqual(1);
  await expect.poll(async () => { const m = await metrics(); return m.scroll - m.client; }).toBeGreaterThan(0);
  await aside.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect.poll(() => aside.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1);
});


test('aside header stays at its initial position during overflow scroll with feathered glass', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  const header = aside.locator('.pg-aside__header');
  const title = header.locator('.pg-aside__heading');
  const pin = header.locator('[data-pg-action="aside-pin"]');
  await expect(aside).toBeVisible();
  await expect(aside).toHaveAttribute('data-pg-scrolled', 'false');
  await aside.evaluate(el => {
    const extra = document.createElement('div');
    extra.style.height = '1000px';
    el.querySelector('.pg-aside__controls').append(extra);
  });
  const before = await header.boundingBox();
  const titleBefore = await title.boundingBox();
  const pinBefore = await pin.boundingBox();
  await aside.evaluate(el => { el.scrollTop = 250; });
  await expect(aside).toHaveAttribute('data-pg-scrolled', 'true');
  const after = await header.boundingBox();
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  expect(Math.abs((await title.boundingBox()).y - titleBefore.y)).toBeLessThan(1);
  expect(Math.abs((await pin.boundingBox()).y - pinBefore.y)).toBeLessThan(1);
  const glass = await header.evaluate(el => {
    const style = getComputedStyle(el, '::before');
    return { blur: style.backdropFilter, mask: style.maskImage, opacity: style.opacity, pointer: style.pointerEvents };
  });
  expect(glass.blur).toBe('blur(6px)');
  expect(glass.mask).toContain('linear-gradient');
  expect(glass.opacity).toBe('1');
  expect(glass.pointer).toBe('none');
  await expect(pin).toBeVisible();
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await aside.evaluate(el => { el.scrollTop = 0; });
  await expect(aside).toHaveAttribute('data-pg-scrolled', 'false');
});


test('main disclosure style is transparent and both aside groups collapse independently', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  const rows = aside.getByRole('button', { name: 'Рядки', exact: true });
  const templates = aside.getByRole('button', { name: 'Заповнення', exact: true });
  for (const trigger of [rows, templates]) {
    await expect(trigger).toHaveClass(/\bpg-button--disclosure\b/);
    await expect(trigger).toHaveCSS('font-weight', '500');
    await expect(trigger).toHaveCSS('padding-left', '8px');
    await trigger.hover();
    await expect(trigger).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(trigger.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '1');
  }
  await page.mouse.move(5, 5);
  await expect(rows.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '0');
  await expect(templates.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '0');
  await templates.click();
  await expect(templates).toHaveAttribute('aria-expanded', 'false');
  await expect(rows).toHaveAttribute('aria-expanded', 'true');
  await expect(aside.getByRole('button', { name: 'Додати харчову цінність' })).toHaveCount(0);
  await page.mouse.move(5, 5);
  await expect(templates.locator('.pg-disclosure__chevron')).toHaveCSS('opacity', '1');
  await expect(aside.getByRole('button', { name: 'Новий рядок', exact: true })).toBeVisible();
  await templates.press('Enter');
  await expect(templates).toHaveAttribute('aria-expanded', 'true');
  await expect(aside.getByRole('button', { name: 'Додати харчову цінність' })).toBeVisible();
});


test('copy actions reuse header reveal, react to validity and fit narrow navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const header = page.locator('.pg-shell__header-actions');
  const nav = page.locator('#pg-local-navigation');
  const group = header.locator('[role="group"][aria-label="Результат"]');
  const html = group.locator('[data-pg-action="copy-html"]');
  const br = group.locator('[data-pg-action="copy-br"]');
  const amount = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first().getByRole('textbox', { name: 'Кількість' });
  await expect(group).toHaveAttribute('data-pg-state', 'hidden');
  await expect(header.getByRole('radiogroup', { name: 'Мова складу' })).toBeVisible();
  const initialHeight = (await header.boundingBox()).height;
  await amount.fill('100 грамм');
  await page.mouse.move(0, 0);
  await expect(group).toHaveAttribute('data-pg-state', 'visible');
  await expect(group).toHaveClass(/\bpg-reveal-panel\b/);
  await expect(group).toHaveAttribute('data-pg-reveal-direction', 'top');
  await expect(group).toHaveClass(/\bpg-toolbar\b/);
  await expect(group).not.toHaveClass(/\bpg-button-group\b/);
  const actions = group.locator('.pg-button-group');
  await expect(actions).toHaveCount(1);
  await expect(actions).toHaveAttribute('data-pg-variant', 'connected');
  await expect(actions).toHaveAttribute('data-pg-size', 'xs');
  await expect(group.locator('[aria-haspopup="menu"]')).toHaveCount(0);
  await expect(actions).toHaveCSS('height', '32px');
  await expect(group).toHaveCSS('height', '32px');
  expect((await header.boundingBox()).height).toBe(initialHeight);
  for (const button of [html, br]) {
    await expect(button).toHaveClass(/\bpg-button--group\b/);
    await expect(button).toHaveAttribute('data-pg-tone', 'tertiary');
    await expect(button).toHaveAttribute('data-pg-appearance', 'soft');
    await expect(button).toHaveCSS('height', '32px');
    const expectedBackground = await button.evaluate((el, appearance) => {
      const probe = document.createElement('span');
      probe.style.backgroundColor = `var(--pg-tone-tertiary-${appearance})`;
      el.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    }, 'soft');
    expect(expectedBackground).not.toBe('rgba(0, 0, 0, 0)');
    await expect(button).toHaveCSS('background-color', expectedBackground);
    await expect(button).toHaveCSS('color', 'rgb(170, 51, 0)');
    await expect(button).not.toHaveAttribute('aria-pressed', /.+/);
  }
  const a = await html.boundingBox(), b = await br.boundingBox();
  expect(Math.abs(a.y - b.y)).toBeLessThan(1);
  expect(Math.abs(b.x - (a.x + a.width) - 2)).toBeLessThanOrEqual(1);
  await expect(br).toBeVisible();
  await amount.fill('100 грам');
  await expect(group).toBeHidden();
  await expect(group).toHaveJSProperty('inert', true);
  await amount.fill('100 грамм');
  await expect(group).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.pg-shell__footer').getByRole('button', { name: 'Склад', exact: true })).toBeVisible();
  await expect(header.locator('[data-pg-action="copy-html"]')).toHaveCount(0);
  await expect(nav.locator('[data-pg-action="copy-html"]')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(group).toBeVisible();
  await amount.fill('');
  await expect(group).toBeHidden();
});


test('external table rails stay transparent on hover, focus, typing and open menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const row = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const field = row.getByRole('textbox', { name: 'Кількість' });
  const rails = row.locator(':scope > :is(.pg-collection-view__selection-cell, .pg-collection-view__actions-cell)');
  const transparent = async () => {
    await expect(rails).toHaveCount(2);
    for (const rail of await rails.all()) {
      await expect(rail).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(rail).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
    }
  };
  for (const theme of ['light', 'dark']) {
    await page.evaluate(value => document.documentElement.setAttribute('data-theme', value), theme);
    await page.mouse.move(5, 5);
    await transparent();
    await row.hover();
    await transparent();
    await field.fill('100 грамм');
    await page.mouse.move(5, 5);
    await expect(field).toBeFocused();
    await transparent();
    await field.press('End');
    await field.press('X');
    await transparent();
    await row.hover();
    await row.getByRole('button', { name: 'Дії рядка' }).click();
    await expect(page.getByRole('menu', { name: 'Дії рядка' })).toBeVisible();
    await transparent();
    await page.keyboard.press('Escape');
  }
});


test('language change mounts the existing Thinking progress in a modal top strip', async ({ page }) => {
  await page.setViewportSize({width:1440,height:900});
  const columns=['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key'];
  await page.route('**/api/glossary',route=>route.fulfill({json:{terms:[columns,[1,'section','Харчова цінність','Пищевая ценность','Nutrition facts','','','','','','section.nutrition']]}}));
  await page.goto('/instruments');
  const name=page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first().getByRole('textbox',{name:'Назва'});
  await page.evaluate(()=>{
    window.__pgTranslationStrip=null;
    const observer=new MutationObserver(()=>{
      const dialog=document.querySelector('dialog.pg-busy-overlay[data-pg-variant="thinking"][open]');
      if(!dialog)return;
      const bar=dialog.querySelector('.pg-thinking-progress');
      if(!bar)return;
      const rect=bar.getBoundingClientRect();
      window.__pgTranslationStrip={top:rect.top,left:rect.left,width:rect.width,height:rect.height,modal:dialog.matches(':modal'),label:bar.getAttribute('aria-label')};
      observer.disconnect();
    });
    observer.observe(document.body,{childList:true,subtree:true});
  });
  const lang=page.getByRole('radiogroup',{name:'Мова складу'});
  await lang.getByText('UA',{exact:true}).click();
  await expect(name).toHaveText('Харчова цінність');
  await expect(page.locator('.pg-busy-overlay')).toHaveCount(0);
  await expect(lang.getByRole('radio',{name:'UA'})).toBeEnabled();
  const strip=await page.evaluate(()=>window.__pgTranslationStrip);
  expect(strip).toMatchObject({modal:true,label:'Переклад складу'});
  expect(strip.top).toBeLessThan(12);
  expect(strip.width).toBeGreaterThan(1400);
  expect(strip.height).toBe(4);
  await expect(page.locator('.pg-table-surface')).not.toHaveAttribute('aria-busy','true');
});

test('Thinking overlay blocks the entire page and cleans up after a failed operation',async({page})=>{
  await page.goto('/instruments');
  await page.evaluate(async()=>{
    const {runWithBusyOverlay}=await import('/src/ui/busy-overlay/busy-overlay.js');
    window.__pgThinkingTask=runWithBusyOverlay(()=>new Promise((resolve,reject)=>{window.__pgFailThinking=reject;}),{variant:'thinking',delay:0,label:'Переклад складу'}).catch(()=>{});
  });
  const overlay=page.locator('dialog.pg-busy-overlay[data-pg-variant="thinking"]');
  await expect(overlay.getByRole('progressbar',{name:'Переклад складу'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>typeof window.__pgFailThinking)).toBe('function');
  expect(await overlay.evaluate(node=>node.matches(':modal'))).toBe(true);
  await page.evaluate(()=>document.querySelector('[data-pg-tab="glossary"]').focus());
  await expect(page.getByRole('tab',{name:'Глосарій'})).not.toBeFocused();
  await page.evaluate(async()=>{window.__pgFailThinking(new Error('test'));await window.__pgThinkingTask;});
  await expect(overlay).toHaveCount(0);
});

test('delayed busy overlay appears only while a real operation is pending', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/instruments');
  await page.evaluate(async () => {
    const { runWithBusyOverlay } = await import('/src/ui/busy-overlay/busy-overlay.js');
    window.__pgBusyTask = runWithBusyOverlay(() => new Promise(resolve => {
      window.__pgFinishBusy = resolve;
    }), { label: 'Обробка тесту', delay: 300 });
    const overlay = document.querySelector('.pg-busy-overlay');
    window.__pgInitialBusy = {
      state: overlay.dataset.pgState,
      backdrop: getComputedStyle(overlay, '::backdrop').backgroundColor,
      indicator: getComputedStyle(overlay.firstElementChild).visibility,
    };
  });
  expect(await page.evaluate(() => window.__pgInitialBusy)).toEqual({
    state: 'pending', backdrop: 'rgba(0, 0, 0, 0)', indicator: 'hidden',
  });
  const overlay = page.locator('.pg-busy-overlay');
  await expect(overlay).toHaveAttribute('data-pg-state', 'visible');
  await expect(overlay.locator('.pg-busy-overlay__indicator')).toHaveCSS('visibility', 'visible');
  const box = await overlay.boundingBox();
  expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(2);
  expect(Math.abs(box.y + box.height / 2 - 450)).toBeLessThan(2);
  await page.evaluate(async () => { window.__pgFinishBusy(); await window.__pgBusyTask; });
  await expect(overlay).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: 'Мова складу' })).toBeVisible();
});

test('Magic reads the HTML clipboard table, previews the serving column, and persists one import', async ({ page }) => {
  await page.setViewportSize({ width: 1230, height: 892 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const trigger = page.getByRole('button', { name: 'Магія', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Магія' });
  const source = dialog.getByRole('textbox', { name: 'Текст етикетки' });
  await expect(source).toBeFocused();
  expect((await source.getAttribute('placeholder'))?.trim() ?? '').toBe('');
  await expect(dialog.getByRole('table')).toBeHidden();
  expect((await dialog.boundingBox()).height).toBeLessThan(360);
  const text = 'Nutrition Facts Serving size: 10 g L-leucine 20 000 mg 2 000 mg';
  const html = [
    '<p>Nutrition Facts</p><p>Serving size: 10 g</p>',
    '<table><tr><th>Active ingredients</th><th>Per 100 g</th><th>Per serving</th></tr>',
    '<tr><td>L-leucine</td><td>20 000 mg</td><td>2 000 mg</td></tr>',
    '<tr><th colspan="3">EAA SUPPORT</th></tr>',
    '<tr><td>L-glutamine</td><td>5 500 mg</td><td><img src="/magic-clipboard-probe">550 mg</td></tr>',
    '</table><p hidden>Hidden text</p><script>document.body.dataset.magicScript = "ran"</script>',
  ].join('');
  const requested = [];
  page.on('request', request => {
    if (request.url().endsWith('/magic-clipboard-probe')) requested.push(request.url());
  });
  await source.evaluate((textarea, { text, html }) => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    data.setData('text/html', html);
    textarea.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, { text, html });
  await expect(source).toHaveValue(/L-leucine\t20 000 mg\t2 000 mg/);
  const preview = dialog.getByRole('table', { name: 'Попередній перегляд імпорту' });
  await expect(preview.getByRole('row').filter({ hasText: 'L-leucine' })).toContainText('2 000 mg');
  await expect(preview.getByRole('row').filter({ hasText: 'L-leucine' })).not.toContainText('20 000 mg');
  await expect(preview.getByText('EAA', { exact: true })).toBeVisible();
  await expect(preview.getByText('EAA SUPPORT')).toBeVisible();
  const leucine = preview.getByRole('row').filter({ hasText: 'L-leucine' });
  await expect(leucine.getByRole('cell', { name: '2 000 mg' })).toHaveCSS('text-align', 'end');
  const layout = await leucine.evaluate(row => {
    const [name, value] = row.cells;
    const hint = name.querySelector('.pg-badge').getBoundingClientRect();
    const label = document.createRange();
    label.selectNode(name.firstChild);
    return {
      nameWidthPercent: Math.round(name.offsetWidth * 100 / row.offsetWidth),
      inset: parseFloat(getComputedStyle(name).paddingInlineStart),
      hintBelowName: hint.top >= label.getBoundingClientRect().bottom,
    };
  });
  expect(layout).toMatchObject({ nameWidthPercent: 70, hintBelowName: true });
  expect(layout.inset).toBeGreaterThanOrEqual(12);
  expect((await dialog.boundingBox()).height).toBeLessThan(page.viewportSize().height * .75);
  await expect(rows).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Додати до таблиці' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1).getByRole('textbox', { name: 'Кількість' })).toHaveText('2 000 mg');
  await expect(page.locator('body')).not.toHaveAttribute('data-magic-script', 'ran');
  expect(requested).toEqual([]);
  await page.reload();
  await expect(rows).toHaveCount(4);
  await expect(rows.first().getByRole('textbox', { name: 'Кількість' })).toHaveText('10 g');
});

test('Magic keeps review text editable in a narrow dialog and cancel leaves the document intact', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const trigger = page.getByRole('button', { name: 'Магія', exact: true });
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Магія' });
  const source = dialog.getByRole('textbox', { name: 'Текст етикетки' });
  const preview = dialog.getByRole('table', { name: 'Попередній перегляд імпорту' });
  await source.fill('Білок 25 г\nНевідома примітка');
  await expect(preview.getByText('Перевірити', { exact: true })).toBeVisible();
  await source.fill('Білок 25 г\nЖир 1,250 г');
  await expect(preview.getByText('Перевірити', { exact: true })).toHaveCount(0);
  await expect(preview.getByRole('cell', { name: '1,250 г' })).toBeVisible();
  const cancel = dialog.getByRole('button', { name: 'Скасувати' });
  const longName = 'НерозривнийТекстЕтикетки'.repeat(4);
  await source.fill(Array.from({ length: 18 }, (_, index) => longName + index + ' 25 г').join('\n'));
  await expect(preview.getByRole('row').filter({ hasText: longName })).toHaveCount(18);
  const initialButton = await cancel.boundingBox();
  const viewport = await dialog.locator('.pg-dialog__body').evaluate(body => {
    body.scrollTop = body.scrollHeight;
    return { scrolled: body.scrollTop > 0, overflow: body.scrollWidth > body.clientWidth };
  });
  expect(viewport).toEqual({ scrolled: true, overflow: false });
  expect((await cancel.boundingBox()).y).toBeCloseTo(initialButton.y, 0);
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(rows).toHaveCount(1);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(source).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});


test('joined serving units cannot bypass copy guard and spacing repairs on blur', async ({ page }) => {
  await page.goto('/instruments');
  const first = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const amount = first.getByRole('textbox', { name: 'Кількість' });
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  const copy = page.locator('[data-pg-action="copy-html"]');
  await lang.getByText('UA', { exact: true }).click();
  await expect(lang.getByRole('radio', { name: 'UA' })).toBeEnabled();
  await amount.fill('100грамм');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(copy).toBeHidden();
  await amount.evaluate(el => el.blur());
  await expect(amount).toHaveText('100 грамм');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(copy).toBeHidden();
  await amount.fill('100таблеток');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(copy).toBeHidden();
  await amount.evaluate(el => el.blur());
  await expect(amount).toHaveText('100 таблеток');
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
  await expect(copy).toBeVisible();
  await amount.fill('25мл');
  await expect(copy).toBeHidden();
  await amount.evaluate(el => el.blur());
  await expect(amount).toHaveText('25 мл');
  await expect(copy).toBeVisible();
});


test('disabled table capabilities omit the language control and leave joined units unchanged', async ({ page }) => {
  await page.goto('/tools');
  await page.evaluate(async () => {
    const { createTableGenerator } = await import('/src/features/table-generator/index.js');
    const generator = createTableGenerator({ languageSwitch: false, servingSpacing: false, servingLanguageGuard: false, requiredServingGuard: false });
    const fixture = document.createElement('div');
    fixture.id = 'pg-capability-test';
    fixture.append(generator.headerActions, generator.element);
    document.querySelector('.pg-shell__content').replaceChildren(fixture);
    window.addEventListener('pagehide', () => generator.destroy(), { once: true });
  });
  const fixture = page.locator('#pg-capability-test');
  await expect(fixture.getByRole('radiogroup', { name: 'Мова складу' })).toHaveCount(0);
  const amount = fixture.getByRole('textbox', { name: 'Кількість' }).first();
  await expect(fixture.getByRole('button', { name: 'Склад', exact: true })).toBeVisible();
  await amount.fill('100грам');
  await amount.evaluate(el => el.blur());
  await expect(amount).toHaveText('100грам');
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
  await expect(fixture.getByRole('button', { name: 'Склад', exact: true })).toBeVisible();
  await expect(fixture.getByRole('button', { name: 'Оновити таблицю' })).toBeVisible();
});


test('Magic preview and imported nutrition labels match the manual template', async ({ page }) => {
  await page.goto('/instruments');
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await lang.getByText('UA', { exact: true }).click();
  await page.getByRole('button', { name: 'Магія', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Магія' });
  await dialog.getByRole('textbox', { name: 'Текст етикетки' }).fill('Розмір порції: 1 жувальна таблетка\nУсього вуглеводів 2 г\nУсього цукру 1 г\nМістить 1 г доданого цукру');
  const preview = dialog.getByRole('table', { name: 'Попередній перегляд імпорту' });
  await expect(preview.getByRole('cell', { name: 'Вуглеводи', exact: true })).toBeVisible();
  await expect(preview.getByRole('cell', { name: '- цукор', exact: true })).toBeVisible();
  await expect(preview.getByRole('cell', { name: 'Доданий цукор', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Додати до таблиці' }).click();
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1).getByRole('textbox', { name: 'Назва' })).toHaveText('Вуглеводи');
  await expect(rows.nth(2).getByRole('textbox', { name: 'Назва' })).toHaveText('- цукор');
  await expect(rows.nth(3).getByRole('textbox', { name: 'Назва' })).toHaveText('Доданий цукор');
  await expect(rows.nth(1).getByRole('textbox', { name: 'Кількість' })).toHaveText('2 г');
});


test('row hints update outside editable cells and survive draft reload', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables table.pg-table tbody tr');
  const serving = rows.first().getByRole('textbox', { name: 'Кількість' });
  await serving.fill('50 г');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await add.click();
  const row = rows.nth(1);
  const name = row.getByRole('textbox', { name: 'Назва' });
  const amount = row.getByRole('textbox', { name: 'Кількість' });
  await name.fill('Вуглеводи');
  const before = await row.boundingBox();
  await amount.fill('250 мг');
  const hint = row.locator('[data-pg-hint="mass-share"]');
  await expect(hint).toHaveText('1%');
  await expect(hint).toHaveAttribute('data-pg-tone', 'secondary');
  await expect(hint).toHaveAttribute('data-pg-appearance', 'soft');
  await expect(row.locator('td:nth-child(2) .pg-badge')).toHaveCount(0);
  await expect(row.locator('td:nth-child(3) .pg-badge')).toHaveCount(1);
  await expect(name).toHaveText('Вуглеводи');
  await expect(amount).toHaveText('250 мг');
  const after = await row.boundingBox();
  expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1);
  await hint.evaluate(badge => Promise.all(badge.closest('.pg-reveal-panel__flow').getAnimations({ subtree: true }).map(animation => animation.finished.catch(() => {}))));
  const geometry = await hint.evaluate(badge => {
    const cell = badge.closest('td');
    const editor = cell.querySelector('[contenteditable]');
    const a = badge.getBoundingClientRect(), b = editor.getBoundingClientRect(), c = cell.getBoundingClientRect();
    const style = getComputedStyle(cell);
    const end = c.right - parseFloat(style.paddingRight);
    return { right: Math.abs(end - a.right), separated: a.left >= b.right - 1,
      sameLine: a.top < b.bottom && a.bottom > b.top };
  });
  expect(geometry.right).toBeLessThanOrEqual(2);
  expect(geometry.separated).toBe(true);
  expect(geometry.sameLine).toBe(true);
  await serving.fill('25 г');
  await expect(row.locator('[data-pg-hint="mass-share"]')).toHaveText('1%');
  await name.fill('Лейцин');
  await expect(row.locator('[data-pg-hint="mass-share"]')).toHaveCount(0);
  await expect(row.locator('td:nth-child(3) [data-pg-hint="essential"]')).toHaveText('BCAA');
  await expect(row.locator('[data-pg-hint="essential"]')).toHaveAttribute('data-pg-tone', 'secondary');
  await expect(row.locator('[data-pg-hint="essential"]')).toHaveAttribute('data-pg-appearance', 'soft');
  await serving.fill('2 капсули');
  await expect(row.locator('[data-pg-hint="essential"]')).toHaveText('BCAA');
  await page.reload();
  await expect(rows.nth(1).locator('[data-pg-hint="essential"]')).toHaveText('BCAA');
  await rows.nth(1).getByRole('textbox', { name: 'Назва' }).fill('Гліцин');
  await expect(rows.nth(1).locator('[data-pg-hint="essential"]')).toHaveCount(0);
});

test('quality claim is a secondary badge in the quantity cell, not a mass percentage', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables table.pg-table tbody tr');
  await rows.first().getByRole('textbox',{name:'Кількість'}).fill('100 г');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button',{name:'Новий рядок'}).click();
  const row = rows.nth(1);
  await row.getByRole('textbox',{name:'Назва'}).fill('Цукор');
  await row.getByRole('textbox',{name:'Кількість'}).fill('250 мг');
  const badge = row.locator('td:nth-child(3) [data-pg-hint="nutrition-quality"][data-pg-state="visible"]');
  await expect(badge).toHaveText('Sugar Free');
  await expect(badge).toHaveAttribute('data-pg-tone','secondary');
  await expect(badge).toHaveAttribute('data-pg-appearance','soft');
  await expect(row.locator('[data-pg-hint="mass-share"]')).toHaveCount(0);
  await row.getByRole('textbox',{name:'Кількість'}).fill('3 г');
  await expect(badge).toHaveText('Low Sugar');
  await row.getByRole('textbox',{name:'Кількість'}).fill('10 г');
  await expect(badge).toHaveCount(0);
});


test('serving structure blocks both copy actions and restores them on correction', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  await page.getByRole('radiogroup', { name: 'Мова складу' }).getByText('UA', { exact: true }).click();
  const amount = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first().getByRole('textbox', { name: 'Кількість' });
  const copy = page.locator('[data-pg-action="copy-html"]');
  for (const value of ['100', '0 грам', '-5 грам', '25 абв', '2 капсули +', '100 грам (', '1,250 грам', '100 ккал']) {
    await amount.fill(value);
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(copy).toBeHidden();
  }
  for (const value of ['100 грам', '2 капсули', '2 капсули (1,5 грам)', '25 мл', '0,5 таблетки', '2 капсули + 1 таблетка']) {
    await amount.fill(value);
    await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
    await expect(copy).toBeVisible();
  }
});


test('right quantity cells reject prose and unknown units, and translate activity on UA/RU', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const lang=page.getByRole('radiogroup',{name:'Мова складу'});
  await lang.getByText('UA',{exact:true}).click();
  const rows=page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await rows.first().getByRole('textbox',{name:'Кількість'}).fill('100 грам');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.getByRole('button',{name:'Новий рядок',exact:true}).click();
  const value=rows.nth(1).getByRole('textbox',{name:'Кількість'});
  const copy=page.locator('[data-pg-action="copy-html"]');
  for (const invalid of ['текст','5 abc','-5 мг','400 МЕ']) {
    await value.fill(invalid);
    await expect(value).toHaveAttribute('aria-invalid','true');
    await expect(copy).toBeHidden();
  }
  await value.fill('10 мкг (400 МО)');
  await expect(value).not.toHaveAttribute('aria-invalid','true');
  await expect(copy).toBeVisible();
  await lang.getByText('RU',{exact:true}).click();
  await expect(value).toHaveText('10 мкг (400 МЕ)');
  await value.fill('5 млрд КОЕ');
  await lang.getByText('UA',{exact:true}).click();
  await expect(value).toHaveText('5 млрд КУО');
});


test('Magic restores facts header styling, valid serving and live fat hints', async ({ page }) => {
  await page.goto('/instruments');
  const language=page.getByRole('radiogroup',{name:'Мова складу'});
  await language.getByText('UA',{exact:true}).click();
  await page.getByRole('button',{name:'Магія',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Магія'});
  await dialog.getByRole('textbox',{name:'Текст етикетки'}).fill('Харчова цінність\t50 грам\nЖирі\t7.45 г\nБілок\t12.5 г');
  const preview=dialog.getByRole('table',{name:'Попередній перегляд імпорту'});
  await expect(preview.locator('tr[data-pg-entry-kind="header"]')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Додати до таблиці'}).click();
  const rows=page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toHaveAttribute('data-pg-entry-kind','header');
  await expect(rows.first().getByRole('textbox',{name:'Кількість'})).not.toHaveAttribute('aria-invalid','true');
  await expect(rows.nth(1).locator('[data-pg-hint="mass-share"]')).toHaveCount(0);
  await rows.nth(1).getByRole('textbox',{name:'Назва'}).fill('Жири');
  await expect(rows.nth(1).locator('[data-pg-hint="mass-share"]')).toHaveText('15%');
  await expect(rows.nth(2).locator('[data-pg-hint="mass-share"]')).toHaveText('25%');
  await expect(page.locator('[data-pg-action="copy-html"]')).toBeVisible();
});

test('manual fat name follows UA and RU without changing its quantity', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  await lang.getByText('UA', { exact: true }).click();
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('100 грам');
  await page.keyboard.press('Control+Enter');
  const name = rows.last().getByRole('textbox', { name: 'Назва' });
  const amount = rows.last().getByRole('textbox', { name: 'Кількість' });
  await name.fill('Жиры');
  await amount.fill('7.45 г');
  await lang.getByText('RU', { exact: true }).click();
  await expect(name).toHaveText('Жиры');
  await lang.getByText('UA', { exact: true }).click();
  await expect(name).toHaveText('Жири');
  await expect(amount).toHaveText('7.45 г');
});

test('Fat Error hides both copy buttons and fixing the quantity reveals them', async ({ page }) => {
  await page.goto('/instruments');
  await page.getByRole('radiogroup', { name: 'Мова складу' }).getByText('UA', { exact: true }).click();
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await rows.first().getByRole('textbox', { name: 'Кількість' }).fill('100 грам');
  await page.keyboard.press('Control+Enter');
  await rows.last().getByRole('textbox', { name: 'Назва' }).fill('Жири');
  await rows.last().getByRole('textbox', { name: 'Кількість' }).fill('7.45 г');
  await page.keyboard.press('Control+Enter');
  await rows.last().getByRole('textbox', { name: 'Назва' }).fill('- насичені');
  const amount = rows.last().getByRole('textbox', { name: 'Кількість' });
  await amount.fill('5 г');
  const html = page.locator('[data-pg-action="copy-html"]');
  const br = page.locator('[data-pg-action="copy-br"]');
  await expect(html).toBeVisible();
  await expect(br).toBeVisible();
  await amount.fill('50 г');
  await expect(rows.nth(1).getByText('Fat Error', { exact: true })).toBeVisible();
  await expect(html).toBeHidden();
  await expect(br).toBeHidden();
  await amount.fill('5 г');
  await expect(html).toBeVisible();
  await expect(br).toBeVisible();
});

test('row hint badges reuse the right reveal and cancel exit when the same error returns', async ({ page }) => {
  await page.goto('/instruments');
  const state = await page.evaluate(async () => {
    const { createRowHintBadges } = await import('/src/features/table-generator/row-hint-badges.js');
    const hints = createRowHintBadges();
    document.body.append(hints.element);
    const baseline = { massShare: '7%' };
    const error = { ...baseline, checks: [{ label: 'Fat Error', tone: 'danger', detail: 'Test' }] };
    hints.render(baseline);
    const share = hints.element.querySelector('[data-pg-hint="mass-share"]');
    const settle = () => Promise.all(hints.element.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {})));
    await settle();
    const right = share.getBoundingClientRect().x;
    hints.render(error);
    const badge = hints.element.querySelector('[data-pg-hint="nutrition-quality"]');
    await settle();
    const left = share.getBoundingClientRect().x;
    const direction = badge.dataset.pgRevealDirection;
    const transition = getComputedStyle(badge).transitionProperty;
    const entered = badge.dataset.pgState;
    hints.render(baseline);
    const leaving = badge.dataset.pgState;
    const stillMounted = badge.isConnected;
    await new Promise(resolve => setTimeout(resolve, 100));
    const during = share.getBoundingClientRect().x;
    const movingBeforeRemoval = badge.isConnected && during > left + 1 && during < right - 1;
    hints.render(error);
    const reused = hints.element.querySelector('[data-pg-hint="nutrition-quality"]') === badge &&
      hints.element.querySelector('[data-pg-hint="mass-share"]') === share;
    await settle();
    const visible = badge.dataset.pgState;
    hints.render(baseline);
    await new Promise(resolve => setTimeout(resolve, 800));
    const removed = !badge.isConnected;
    const finalPosition = share.getBoundingClientRect().x;
    hints.destroy();
    hints.element.remove();
    return { direction, transition, entered, leaving, stillMounted, reused, visible, removed,
      movingBeforeRemoval, noFinalJump: Math.abs(finalPosition - right) < 1 };
  });
  expect(state).toMatchObject({ direction: 'right', entered: 'visible', leaving: 'leaving',
    stillMounted: true, reused: true, visible: 'visible', removed: true,
    movingBeforeRemoval: true, noFinalJump: true });
  expect(state.transition).toContain('transform');
});


test('Glossary is an independent page and CSV terms translate ingredient blocks', async ({page}) => {
  await page.route('**/api/glossary', route=>route.fulfill({json:{available:false}}));
  await page.goto('/instruments');
  await expect(page.locator('#pg-instruments-panel-tables')).toBeVisible();
  await expect(page.locator('.pg-shell__local-nav [role=tablist]')).toHaveCount(0);
  const glossary=page.getByRole('link',{name:'Глосарій',exact:true});
  await glossary.click();
  await expect(page.getByRole('tabpanel',{name:'Глосарій',exact:true})).toBeVisible();
  await expect(page.locator('#pg-instruments-panel-tables')).toHaveCount(0);
  const csv='local_id,param_type,name_uk,name_ru,name_en,aliases_uk,aliases_ru,aliases_en,template_group,template_order,system_key\n1,ingredient,кава,кофе,coffee,,,,,,\n';
  await page.locator('input[type="file"][accept=".csv,text/csv"]').setInputFiles({name:'Terms.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await expect(page.getByRole('cell',{name:'coffee',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Таблиці',exact:true}).click();
  await expect(page.locator('#pg-instruments-panel-tables')).toBeVisible();
  await glossary.click();
  await expect(page.getByRole('cell',{name:'coffee',exact:true})).toBeVisible();
});


test('Instruments mounts without icon errors and local glossary endpoint is registered', async ({page,request}) => {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/glossary', route=>route.fulfill({json:{available:false}}));
  await page.goto('/instruments');
  await expect(page.locator('#pg-instruments-panel-tables')).toBeVisible();
  await page.getByRole('link',{name:'Глосарій',exact:true}).click();
  await expect(page.getByRole('button',{name:'Імпортувати CSV',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
  const response=await request.get('/api/glossary');
  expect([200,503]).toContain(response.status());
  expect(response.headers()['content-type']).toContain('application/json');
  const favicon=await request.get('/favicon.svg');
  expect(favicon.ok()).toBeTruthy();
});


test('switching glossary pages preserves first generator row and collection shell contexts', async ({page}) => {
  await page.route('**/api/glossary', route=>route.fulfill({json:{available:false}}));
  await page.goto('/instruments');
  const tables=page.getByRole('link',{name:'Таблиці',exact:true});
  const glossary=page.getByRole('link',{name:'Глосарій',exact:true});
  const panel=page.locator('#pg-instruments-panel-tables');
  const first=panel.locator('tbody tr').first();
  await expect(first).toBeVisible();
  const id=await first.getAttribute('data-pg-entry-id');
  await first.getByRole('textbox',{name:'Кількість'}).fill('37 г');
  for(let i=0;i<3;i++){
    await glossary.click();
    await expect(page.locator('.pg-search')).toBeHidden();
    await expect(page.locator('#pg-glossary-panel-glossary .pg-page')).toHaveCount(0);
    await expect(page.locator('[data-pg-action="refresh-glossary"]')).toBeHidden();
    await tables.click();
    await expect(first).toHaveAttribute('data-pg-entry-id',id);
    await expect(first.getByRole('textbox',{name:'Кількість'})).toHaveText('37 г');
    await expect(first).toBeInViewport();
    await expect(page.locator('.pg-search')).toBeHidden();
  }
});

test('shared collection states A/B/C keep geometry and restore controls', async ({page}) => {
  let phase='missing', releaseEmpty;
  const emptyGate=new Promise(resolve=>{releaseEmpty=resolve;});
  const columns=['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key'];
  await page.route('**/api/glossary',async route=>{
    const current=phase;
    if(current==='empty')await emptyGate;
    return route.fulfill({json:current==='missing'?{available:false,reason:'not-configured'}:{
      terms:current==='empty'?[columns]:[columns,[1,'ingredient','кава','кофе','coffee']]
    }});
  });
  await page.goto('/glossary');
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  const panel=page.locator('#pg-glossary-panel-glossary');
  const root=panel.locator('.pg-collection-view');
  const empty=panel.locator('[data-pg-centered]');
  const search=page.locator('.pg-search');
  const refresh=page.locator('[data-pg-action="refresh-glossary"]');
  await expect(root).toHaveAttribute('data-pg-presentation','unavailable');
  await expect(empty.getByText('Словник не підключено',{exact:true})).toBeVisible();
  await expect(search).toBeHidden();await expect(refresh).toBeHidden();
  await expect(page.locator('[data-pg-action="aside-toggle"]')).toBeHidden();
  await expect(page.locator('[data-pg-action="aside-fab-toggle"]')).toBeHidden();
  await expect(page.locator('.pg-shell__footer')).toHaveAttribute('data-pg-has-content','false');
  await expect(panel.locator('.pg-pagination')).toHaveCount(0);
  await expect(empty.locator('.pg-cloud-gradient')).toBeVisible();
  await expect.poll(()=>empty.evaluate(node=>{
    const a=node.getBoundingClientRect(),b=node.closest('[role=tabpanel]').getBoundingClientRect();
    const msg=node.querySelector('.pg-empty-state__message').getBoundingClientRect();
    const c=node.querySelector('.pg-cloud-gradient').getBoundingClientRect();
    return Math.abs((msg.x+msg.width/2)-(c.x+c.width/2))<3 &&
      Math.abs((msg.y+msg.height/2)-(c.y+c.height/2))<3 &&
      Math.abs((a.y+a.height/2)-(b.y+b.height/2))<3 && a.height>=b.height-3;
  })).toBeTruthy();
  phase='empty';await page.getByRole('button',{name:'Повторити підключення',exact:true}).click();
  await expect(root).toHaveAttribute('data-pg-presentation','loading');
  await expect(panel.getByRole('progressbar')).toBeVisible();
  await expect(panel.locator('.pg-material-loader .pg-busy-overlay__indicator')).toHaveCSS('animation-name','pg-button-loading-turn, pg-button-loading-morph');
  await expect(panel.locator('.pg-thinking-progress')).toHaveCount(0);
  await expect(page.locator('dialog.pg-busy-overlay')).toHaveCount(0);
  await expect(panel.locator('.pg-cloud-gradient')).toHaveCount(0);
  await expect(search).toBeHidden();
  releaseEmpty();
  phase='ready';await page.reload();
  await page.getByRole('tab',{name:'Глосарій',exact:true}).click();
  await expect(panel.getByRole('cell',{name:'coffee',exact:true})).toBeVisible();
  await expect(search).toBeVisible();await expect(refresh).toBeVisible();
  await expect(page.locator('.pg-shell__footer')).toHaveAttribute('data-pg-has-content','true');
  const input=page.getByRole('searchbox',{name:'Шукати у Глосарії'});
  await input.fill('zzzz-not-found');
  await expect(root).toHaveAttribute('data-pg-presentation','no-results');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('zzzz-not-found');
  await expect(panel.getByRole('columnheader',{name:'Українська'})).toBeVisible();
  await expect(panel.locator('.pg-cloud-gradient')).toBeVisible();
  await expect(search).toBeVisible();await expect(refresh).toBeVisible();
  await expect(page.locator('.pg-shell__footer')).toHaveAttribute('data-pg-has-content','true');
  await input.fill('');
  await expect(root).toHaveAttribute('data-pg-presentation','ready');
  await expect(input).toBeFocused();
  await expect(panel.locator('.pg-cloud-gradient')).toHaveCount(0);
  await expect(panel.getByRole('cell',{name:'coffee',exact:true})).toBeVisible();
});


test('EN is the third shared language segment and preserves the selected draft', async ({ page }) => {
  await page.goto('/instruments');
  const lang = page.getByRole('radiogroup', { name: 'Мова складу' });
  const first = page.locator('#pg-instruments-panel-tables .pg-table tbody tr').first();
  const name = first.getByRole('textbox', { name: 'Назва' });
  const amount = first.getByRole('textbox', { name: 'Кількість' });
  await expect(lang.getByRole('radio')).toHaveCount(3);
  await amount.fill('21 капсула');
  await lang.getByRole('radio', { name: 'EN' }).click();
  await expect(name).toHaveText('Nutrition facts');
  await expect(amount).toHaveText('21 capsules');
  await expect(lang.getByRole('radio', { name: 'EN' })).toBeChecked();
  await page.reload();
  await expect(lang.getByRole('radio', { name: 'EN' })).toBeChecked();
  await expect(amount).toHaveText('21 capsules');
  await lang.getByRole('radio', { name: 'UA' }).click();
  await expect(name).toHaveText('Харчова цінність');
  await expect(amount).toHaveText('21 капсула');
});


test('ingredient translation highlights unresolved ranges and rolls recognized terms separately',async({page})=>{
 await page.goto('/tools');
 const result=await page.evaluate(async()=>{
  const {mountTextReel}=await import('/src/ui/vertical-reel/vertical-reel.js');
  const {createGlossary,TERM_COLUMNS}=await import('/src/core/glossary.js');
  const g=createGlossary({terms:[TERM_COLUMNS,
    [1,'ingredient','кава','кофе','coffee'],[2,'ingredient','молоко','молоко','milk']]});
  const target=document.createElement('span');target.contentEditable='plaintext-only';
  target.textContent='кава, невідомий склад, молоко (25%)';
  const reel=mountTextReel(target);
  reel.element.style.cssText='position:fixed;left:10px;top:100px;width:700px;line-height:24px;font-size:16px;';
  document.body.append(reel.element);
  const detailed=g.translateDetailed(target.textContent,'en');
  reel.replaceParts(detailed.text,detailed.segments);
  reel.setUntranslated(g.translateDetailed(target.textContent,'en').segments);
  const initial={value:target.textContent,children:target.childElementCount,
    parts:reel.element.querySelectorAll('[data-pg-reel-part]').length,
    whole:reel.element.hasAttribute('data-pg-rolling'),
    warnings:[...(CSS.highlights.get('pg-untranslated')??[])].filter(r=>target.contains(r.startContainer)).map(r=>r.toString())};
  reel.cancel();
  const clean=reel.element.querySelectorAll('[data-pg-reel-part]').length;
  reel.destroy();reel.element.remove();
  return {initial,clean};
 });
 expect(result.initial).toEqual({value:'coffee, невідомий склад, milk (25%)',children:0,parts:2,whole:false,warnings:['невідомий склад']});
 expect(result.clean).toBe(0);
});

test('untranslated amino acid names receive the same yellow range diagnostic as ingredients',async({page})=>{
  const columns=['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key'];
  await page.route('**/api/glossary',route=>route.fulfill({json:{terms:[columns,[55,'amino_acid','Тирозин','Тирозин','Tyrosine','тірозин; тірозін','','','aminos',19,'amino.tyrosine']]}}));
  await page.goto('/instruments');
  const lang=page.getByRole('radiogroup',{name:'Мова складу'});
  await lang.getByRole('radio',{name:'EN'}).click();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button',{name:'Новий рядок',exact:true}).click();
  const rows=page.locator('#pg-instruments-panel-tables table.pg-table tbody tr');
  const name=rows.last().getByRole('textbox',{name:'Назва'});
  await name.fill('Тирозін');
  await expect(name).toHaveAttribute('data-pg-untranslated','1');
  const ranges=()=>name.evaluate(node=>[...(CSS.highlights.get('pg-untranslated')??[])].filter(r=>node.contains(r.startContainer)).map(r=>r.toString()));
  await expect.poll(ranges).toEqual(['Тирозін']);
  await name.fill('Tyrosine');
  await expect(name).not.toHaveAttribute('data-pg-untranslated',/./);
  await expect.poll(ranges).toEqual([]);
  await expect(name).toHaveText('Tyrosine');
  await expect(name.locator('*')).toHaveCount(0);
});


test('correction reuses danger-soft Badge and opens a replacement only on hover, applies only that span and refreshes EAA',async({page})=>{
  const columns=['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key'];
  const correctionColumns=['correction_id','source_lang','wrong','target_sheet','target_id','scope','status','source','protein_offers','amino_offers','source_url'];
  await page.route('**/api/glossary',route=>route.fulfill({json:{terms:[columns,[45,'amino_acid','Гістидин','Гистидин','Histidine'],[55,'amino_acid','Тирозин','Тирозин','Tyrosine','тирозін']],corrections:[correctionColumns,[1,'ua','Гістідін','Terms',45,'label_or_ingredient','approved'],[2,'ua','Тирозін','Terms',55,'label_or_ingredient','approved']]}}));
  await page.goto('/instruments');
  await page.getByRole('radiogroup',{name:'Мова складу'}).getByRole('radio',{name:'UA'}).click();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button',{name:'Новий рядок',exact:true}).click();
  const row=page.locator('#pg-instruments-panel-tables table.pg-table tbody tr').last();
  const name=row.getByRole('textbox',{name:'Назва'});
  const amount=row.getByRole('textbox',{name:'Кількість'});
  await name.fill('Гістідін');
  await amount.fill('1000 мг');
  const header=page.locator('#pg-instruments-panel-tables table.pg-table tbody tr').first();
  await header.getByRole('textbox',{name:'Кількість'}).fill('100 грам');
  const suggestion=row.getByRole('button',{name:'Замінити Гістідін на Гістидин'});
  const backing=row.locator('[data-pg-correction-badge]');
  await expect(backing).toHaveCount(1);
  await expect(backing).toHaveCSS('pointer-events','none');
  await expect(backing).toHaveClass(/pg-badge--text/);
  await expect(backing).toHaveAttribute('data-pg-tone','danger');
  await expect(backing).toHaveAttribute('data-pg-appearance','soft');
  await expect(backing).toBeEmpty();
  expect(await backing.evaluate(node=>{
    const field=node.parentElement.querySelector('[contenteditable]');
    const range=document.createRange();range.selectNodeContents(field);
    const word=range.getBoundingClientRect(),surface=node.getBoundingClientRect();
    const style=getComputedStyle(node);
    return surface.left<word.left&&surface.right>word.right&&surface.height>word.height&&
      style.borderTopWidth==='0px'&&
      getComputedStyle(field,'::highlight(pg-text-error)').color===style.color;
  })).toBe(true);
  await expect(suggestion).toBeHidden();
  await expect(name).toHaveAttribute('data-pg-text-errors','1');
  const word=await backing.boundingBox();
  await page.mouse.move(word.x+word.width/2,word.y+word.height/2);
  await expect(suggestion).toBeVisible();
  await expect(suggestion).toHaveClass(/pg-tooltip/);
  await expect(suggestion).not.toHaveClass(/pg-button--pill/);
  expect(await suggestion.evaluate(node=>{
    const standard=document.createElement('div');
    standard.className='pg-tooltip pg-tooltip--visible';
    standard.textContent=node.textContent;
    document.body.append(standard);
    const a=getComputedStyle(node),b=getComputedStyle(standard);
    const same=['backgroundColor','color','borderRadius','padding','fontSize','fontFamily','lineHeight','boxShadow'].every(key=>a[key]===b[key]);
    standard.remove();return same;
  })).toBe(true);
  await expect(page.locator('[data-pg-action="copy-html"]')).toBeHidden();
  await expect(page.locator('[data-pg-action="copy-br"]')).toBeHidden();
  await expect.poll(async()=>suggestion.evaluate(button=>{
    const field=button.closest('td,th').querySelector('[contenteditable]');
    const range=document.createRange();range.selectNodeContents(field);
    const text=range.getBoundingClientRect(),badge=button.getBoundingClientRect();
    return badge.bottom<=text.top+1||badge.top>=text.bottom-1;
  })).toBe(true);
  await page.keyboard.press('Escape');
  await expect(suggestion).toBeHidden();
  await name.focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(suggestion).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(name).toHaveText('Гістидин');
  await expect(backing).toHaveCount(0);
  await expect(amount).toHaveText('1000 мг');
  await expect(suggestion).toHaveCount(0);
  await expect(name).not.toHaveAttribute('data-pg-text-errors',/./);
  await expect(page.locator('[data-pg-action="copy-html"]')).toBeVisible();
  await expect(page.locator('[data-pg-action="copy-br"]')).toBeVisible();
  await expect(row.locator('[data-pg-hint="essential"]')).toHaveText('EAA');
  await expect(name.locator('*')).toHaveCount(0);
});


test('crowded correction remains clickable across the gap between text and shared replacement button',async({page})=>{
  await page.goto('/tools');
  await page.evaluate(async()=>{
    const {mountTextReel}=await import('/src/ui/vertical-reel/vertical-reel.js');
    const {createCorrectionSuggestions}=await import('/src/features/table-generator/correction-suggestions.js');
    const target=document.createElement('span');
    target.contentEditable='plaintext-only';
    target.style.cssText='display:block;white-space:normal;line-height:24px;font-size:16px;';
    target.textContent='антистежуючий агент: діоксид кремнію';
    const reel=mountTextReel(target);
    reel.element.id='correction-hover-fixture';
    reel.element.style.cssText='position:fixed;z-index:1000;left:100px;top:200px;width:340px;';
    document.body.append(reel.element);
    const suggestions=createCorrectionSuggestions({target,reel,onApply({start,end,suggestion}){
      target.textContent=target.textContent.slice(0,start)+suggestion+target.textContent.slice(end);
      suggestions.sync([]);
    }});
    suggestions.sync([{status:'correction',source:'антистежуючий агент',suggestion:'агент проти злежування',correctionId:'test'},{status:'known',source:': діоксид кремнію'}]);
  });
  const host=page.locator('#correction-hover-fixture');
  const button=host.getByRole('button',{name:'Замінити антистежуючий агент на агент проти злежування'});
  const word=await host.locator('[contenteditable]').evaluate(node=>{
    const r=document.createRange();r.setStart(node.firstChild,0);r.setEnd(node.firstChild,'антистежуючий агент'.length);
    const b=r.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height};
  });
  await expect(button).toBeHidden();
  await page.mouse.move(word.x+word.width/2,word.y+word.height/2);
  await expect(button).toBeVisible();
  await expect.poll(async()=>{const b=await button.boundingBox();return b!==null&&b.y+b.height<word.y;}).toBeTruthy();
  const b=await button.boundingBox();
  const x=Math.max(word.x+4,Math.min(word.x+word.width/2,b.x+b.width-4));
  const gapY=(word.y+b.y+b.height)/2;
  await page.mouse.move(x,gapY,{steps:6});
  // Longer than the dismissal grace: a stationary pointer in the bridge
  // must keep the badge available, not merely delay its disappearance.
  await page.waitForTimeout(500);
  await expect(button).toBeVisible();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8});
  await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
  await expect(host.locator('[contenteditable]')).toHaveText('агент проти злежування: діоксид кремнію');
  await expect(button).toHaveCount(0);
});


test('unavailable glossary hides language control and diagnostics; retry restores both',async({page})=>{
  let online=false;
  const columns=['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key'];
  const correctionColumns=['correction_id','source_lang','wrong','target_sheet','target_id','scope','status','source','protein_offers','amino_offers','source_url'];
  await page.route('**/api/glossary',route=>online?route.fulfill({json:{terms:[columns,[45,'amino_acid','Гістидин','Гистидин','Histidine']],corrections:[correctionColumns,[1,'ua','Гістідін','Terms',45,'label_or_ingredient','approved']]}}):route.fulfill({status:503,json:{error:'unavailable'}}));
  await page.goto('/instruments');
  const notice=page.locator('[data-pg-glossary-notice]');
  const language=page.getByRole('radiogroup',{name:'Мова складу'});
  await expect(notice).toBeVisible();
  await expect(language).toBeHidden();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button',{name:'Новий рядок'}).click();
  const row=page.locator('#pg-instruments-panel-tables tbody tr').last();
  const name=row.getByRole('textbox',{name:'Назва'});
  await name.fill('Гістідін');
  await expect(name).not.toHaveAttribute('data-pg-text-errors',/./);
  await expect(name).not.toHaveAttribute('data-pg-untranslated',/./);
  online=true;
  await notice.getByRole('button',{name:'Повторити підключення глосарія'}).click();
  await expect(notice).toBeHidden();
  await expect(language).toBeVisible();
  await expect(name).toHaveAttribute('data-pg-text-errors','1');
  await page.evaluate(async()=>{const {loadGlossary}=await import('/src/core/glossary.js');await loadGlossary({force:true,fetcher:async()=>({ok:false,status:503})});});
  await expect(notice).toBeVisible();
  await expect(language).toBeHidden();
  await expect(name).not.toHaveAttribute('data-pg-text-errors',/./);
  await expect(row.locator('[data-pg-correction]')).toHaveCount(0);
  await expect(name).toHaveText('Гістідін');
});

 test('compact document keeps a single row menu rail and the same delete action', async ({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/instruments');
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button',{name:'Новий рядок',exact:true}).click();
  const row=page.locator('#pg-instruments-panel-tables table.pg-table tbody tr').last();
  const remove=row.locator('[data-pg-action="delete-row"]');
  await remove.evaluate(node=>{window.__documentDelete=node;});
  await page.setViewportSize({width:320,height:760});
  await expect(remove).toBeHidden();
  await expect(row.locator('.pg-collection-view__actions-cell')).toHaveCSS('width','40px');
  await expect(row.locator('[data-pg-drag-handle]')).toHaveCSS('width','40px');
  const menu=row.getByRole('button',{name:'Дії рядка',exact:true});
  await menu.click();
  await expect(remove).toBeVisible();
  expect(await remove.evaluate(node=>node===window.__documentDelete)).toBe(true);
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:1440,height:900});
  expect(await remove.evaluate(node=>node===window.__documentDelete&&node.parentElement.classList.contains('pg-collection-view__row-controls'))).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await menu.click();
  await remove.click();
  await expect(page.locator('#pg-instruments-panel-tables table.pg-table tbody tr')).toHaveCount(1);
 });

test('root opens the workspace without the old welcome modal', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/instruments$/);
  await expect(page.getByRole('dialog', { name: 'Pinguin V6' })).toHaveCount(0);
});
