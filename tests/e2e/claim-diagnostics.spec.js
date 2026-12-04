/**
 * ╔═══════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CLAIM DIAGNOSTICS E2E                                     ║
 * ╠═══════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірити підсвітку через форматування та перехід до збігу.   ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, RichTextEditor, Claim Diagnostics.                 ║
 * ║ ПУБЛІЧНИЙ API: regression для адаптера редактора.                         ║
 * ║ ПРИНЦИП: Підсвітка не записується в HTML.                                  ║
 * ╚═══════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('diagnostics map matches across markup without mutating editor output', async ({ page }) => {
  await page.goto('/tools');
  await page.evaluate(async () => {
    const { createRichTextEditor } = await import('/src/ui/rich-text-editor/rich-text-editor.js');
    const { mountClaimDiagnostics } = await import('/src/ui/rich-text-editor/claim-diagnostics.js');
    const description = 'Доказ для тесту';
    const results = document.createElement('div');
    results.id = 'pg-diagnostics-test';
    let diagnostics;
    const editor = createRichTextEditor({
      content: '<p><strong>Лікує</strong> застуду.</p><p>Лікує</p><p>застуду.</p>',
      onChange: () => diagnostics?.refresh(),
      onModeChange: () => diagnostics?.refresh(),
    });
    const needle = 'Лікує застуду';
    diagnostics = mountClaimDiagnostics({
      editor, results, scan(text) {
        const start = text.indexOf(needle);
        return start < 0 ? [] : [{
          start, end: start + needle.length, level: 'prohibited', ruleId: 'test-disease',
          reason: description, sourceUrl: 'javascript:alert(1)',
        }];
      },
    });
    document.body.append(results, editor.element);
    diagnostics.refresh();
    window.pgDiagnosticsTest = { editor, diagnostics };
  });
  const results = page.locator('#pg-diagnostics-test');
  await expect(results.getByRole('button', { name: 'Заборонено', exact: true })).toBeVisible();
  expect(await page.evaluate(() => CSS.highlights.get('pg-claims-prohibited')?.size)).toBe(1);
  expect(await page.evaluate(() => window.pgDiagnosticsTest.editor.getHTML()))
    .toBe('<p><strong>Лікує</strong> застуду.</p><p>Лікує</p><p>застуду.</p>');
  await page.evaluate(() => window.pgDiagnosticsTest.editor.setMode('html'));
  await expect(results.getByRole('button', { name: 'Заборонено', exact: true })).toBeVisible();
  await results.getByRole('button', { name: /Лікує застуду/ }).click();
  expect(await page.evaluate(() => window.getSelection().toString())).toBe('Лікує застуду');
  await expect(results.getByText('Доказ для тесту')).toHaveCount(0);
  const tooltip = page.locator('[data-pg-claim-tooltip]');
  await expect(tooltip).toHaveCount(0);
  const point = await page.evaluate(() => {
    const rect = window.getSelection().getRangeAt(0).getClientRects()[0];
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  await page.mouse.move(point.x, point.y);
  await expect(tooltip).toBeVisible();
  await expect(tooltip.locator('strong')).toHaveText('Заборонене твердження');
  await expect(tooltip).toHaveText(/Доказ для тесту/);
  await expect(tooltip).toHaveCSS('pointer-events', 'none');
  await page.mouse.move(1, 1);
  await expect(tooltip).toHaveCount(0);
  await expect(results.locator('a')).toHaveCount(0);
  await page.evaluate(() => window.pgDiagnosticsTest.diagnostics.destroy());
  expect(await page.evaluate(() => CSS.highlights.has('pg-claims-prohibited'))).toBe(false);
});
