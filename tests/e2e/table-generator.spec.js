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
  await expect(panel.locator('caption, input, textarea, .pg-field, .pg-input, .pg-collection-view, .pg-tools-toast-demo')).toHaveCount(0);
  await expect(first.locator(':scope > :is(td, th)')).toHaveCount(4);
  await first.hover();
  await expect(first.getByRole('button', { name: 'Перемістити рядок' })).toBeVisible();
  await expect(first.getByRole('button', { name: 'Дії рядка' })).toBeVisible();
  await amount.fill('25 г');
  await expect(amount).toHaveText('25 г');
  await expect(panel.locator('.pg-cell-editor, input, textarea')).toHaveCount(0);
  await first.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitem', { name: 'Підзаголовок', exact: true }).click();
  await expect(first.locator('th')).toHaveCount(2);
  await expect(first.locator('th > strong')).toHaveCount(0);
  await expect(amount).toHaveText('25 г');
  await first.hover();
  await first.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitem', { name: 'Звичайний', exact: true }).click();
  await expect(first.locator('th')).toHaveCount(0);
  await expect(first.locator('td')).toHaveCount(4);
  await expect(name).toHaveText('Пищевая ценность');
  await first.hover();
  await first.getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitem', { name: 'Заголовок', exact: true }).click();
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
  await rows.nth(1).hover();
  await rows.nth(1).getByRole('button', { name: 'Дії рядка' }).click();
  await page.getByRole('menuitem', { name: 'Перемістити вище' }).click();
  await expect(rows.first().getByRole('textbox', { name: 'Назва' })).toHaveText('Білки');
  await page.goto('/tools');
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-toast-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-wave-demo')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-tables .pg-tools-thinking-progress-demo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Вітання Pinguin V6' })).toBeVisible();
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


test('document row fills its entire width and outer corners follow its first and last rows', async ({ page }) => {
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
  expect(new Set(cells.map(c => c.tone)).size).toBe(1);
  expect(cells[0].tl).toBe('16px');
  expect(cells[3].tr).toBe('16px');
  expect(cells[0].bl).toBe('16px');
  expect(cells[3].br).toBe('16px');
  expect(cells.every(c => c.line === 'none')).toBe(true);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const add = page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' });
  await add.click();
  await add.click();
  await page.mouse.move(10, 10);
  await expect(rows).toHaveCount(3);
  cells = await inspect(rows.first());
  expect(new Set(cells.map(c => c.tone)).size).toBe(1);
  expect(cells[0].tl).toBe('16px');
  expect(cells[3].tr).toBe('16px');
  expect(cells[0].bl).toBe('0px');
  expect(cells[3].br).toBe('0px');
  expect(cells.every(c => c.line === 'none' && c.border === '1px' && c.borderColor !== 'rgba(0, 0, 0, 0)')).toBe(true);
  const middle = await inspect(rows.nth(1));
  expect(middle.every(c => [c.tl,c.tr,c.bl,c.br].every(radius => radius === '0px'))).toBe(true);
  const last = await inspect(rows.last());
  expect(last[0].tl).toBe('0px');
  expect(last[3].tr).toBe('0px');
  expect(last[0].bl).toBe('16px');
  expect(last[3].br).toBe('16px');
  expect(last.every(c => c.line === 'none' && c.border === '0px')).toBe(true);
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
  await page.getByRole('menuitem', { name: 'Підзаголовок', exact: true }).click();
  expect((await inspect(rows.first()))[2].width).toBe('1px');
});


test('drag handle uses the whole rendered row as its native drag image', async ({ page }) => {
  await page.goto('/instruments');
  const rows = page.locator('#pg-instruments-panel-tables .pg-table tbody tr');
  await expect(rows).toHaveCount(1);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('#pg-aside-panel').getByRole('button', { name: 'Новий рядок' }).click();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByRole('textbox', { name: 'Назва' }).fill('Білки');
  await rows.nth(1).getByRole('textbox', { name: 'Кількість' }).fill('25 г');
  const result = await rows.nth(1).evaluate(row => {
    const handle = row.querySelector('[data-pg-action="move-row"]');
    const bounds = row.getBoundingClientRect();
    const button = handle.getBoundingClientRect();
    const data = new DataTransfer();
    let image;
    data.setDragImage = (node, x, y) => {
      image = { wholeRow: node === row, width: node.getBoundingClientRect().width,
        name: node.cells[1].textContent, amount: node.cells[2].textContent, x, y };
    };
    handle.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: data,
      clientX: button.left + button.width / 2, clientY: button.top + button.height / 2 }));
    handle.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: data }));
    return { image, width: bounds.width, offsetX: Math.round(button.left + button.width / 2 - bounds.left),
      offsetY: Math.round(button.top + button.height / 2 - bounds.top) };
  });
  expect(result.image).toEqual({ wholeRow: true, width: result.width, name: 'Білки',
    amount: '25 г', x: result.offsetX, y: result.offsetY });
});
