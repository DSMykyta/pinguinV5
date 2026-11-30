/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOBAL FIVE-ZONE LAYOUT                                                              ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдині координати, прихований footer і незалежні панелі.                         ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, Vite і спільні UI-компоненти.                                            ║
 * ║ ПУБЛІЧНИЙ API: Браузерні тести.                                                                    ║
 * ║ ПРИНЦИП: Перевіряємо глобальну схему без винятків для сторінок.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

async function coordinates(page) {
  await page.locator('.pg-shell').evaluate(el => Promise.all(el.getAnimations()
    .map(a => a.finished.catch(() => {}))));
  const [header, tabs, main] = await Promise.all([
    page.locator('h1.pg-shell__page-name').boundingBox(),
    // The tab row may be absent on mobile; contextual actions are independent.
    page.locator('.pg-shell__local-nav').boundingBox(),
    page.locator('.pg-shell__content').boundingBox(),
  ]);
  const inset = await page.locator('.pg-shell__content').evaluate(node =>
    parseFloat(getComputedStyle(node).paddingLeft));
  return {
    headerX: header.x, tabX: tabs?.x ?? main.x,
    contentStartX: main.x + inset, chromeX: main.x, mainY: main.y,
  };
}

test('five global zones reserve a real empty 56px footer rail', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  await expect(page.locator('.pg-shell')).toBeVisible();
  await expect(page.locator('.pg-sidebar')).toBeVisible();
  await expect(page.locator('.pg-shell__header')).toBeVisible();
  await expect(page.locator('.pg-shell__content')).toBeVisible();
  await expect(page.locator('.pg-shell__footer')).toHaveCount(1);
  await expect(page.locator('.pg-shell__footer')).toBeVisible();
  await expect(page.locator('.pg-shell__footer')).toBeEmpty();
  await expect(page.locator('.pg-shell__footer')).toHaveCSS('height', '56px');
  await expect(page.locator('#pg-aside-panel')).toBeHidden();

  const title = await page.locator('.pg-shell__page-name').boundingBox();
  await page.getByRole('tab',{name:'Макети даних'}).click();
  // The contextual toolbar now travels down from above the viewport.
  // Measure its resting position, not an intermediate animation frame.
  await page.locator('.pg-shell__context-tools').evaluate(element =>
    Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {}))));
  const search = await page.locator('.pg-search__field').boundingBox();
  const asideButton = await page.locator('[data-pg-action="aside-toggle"]').boundingBox();
  expect(Math.abs(title.y + title.height / 2 - (search.y + search.height / 2)))
    .toBeLessThan(3);
  // Compare visible edges, not the transformed (.975 scale) hidden aside.
  await page.locator('[data-pg-action="aside-toggle"]').click();
  const aside = page.locator('#pg-aside-panel');
  await expect(aside).toBeVisible();
  await aside.evaluate(el => Promise.all(el.getAnimations()
    .map(animation => animation.finished.catch(() => {}))));
  const asideBox = await aside.evaluate(el => {
    const box = el.getBoundingClientRect();
    return { x: box.x, right: box.right, width: box.width };
  });
  expect(Math.abs(search.x - asideBox.x)).toBeLessThan(1);
  expect(Math.abs(asideButton.x + asideButton.width - asideBox.right))
    .toBeLessThan(1);
  expect(Math.abs(asideBox.width -
    (search.width + 6 + asideButton.width))).toBeLessThan(1);
  expect(Math.abs(title.y + title.height / 2 - (asideButton.y + asideButton.height / 2)))
    .toBeLessThan(3);

  const x = await coordinates(page);
  expect(Math.abs(x.headerX - x.tabX)).toBeLessThan(1);
  expect(Math.abs(x.headerX - x.chromeX)).toBeLessThan(1);
});

test('tab changes do not move shared header, tabs or main section', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  const before = await coordinates(page);
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const after = await coordinates(page);
  for (const key of Object.keys(before))
    expect(Math.abs(after[key] - before[key]), key).toBeLessThan(1);
  await page.getByRole('tab', { name: 'Таблиці' }).click();
  const restored = await coordinates(page);
  for (const key of Object.keys(before))
    expect(Math.abs(restored[key] - before[key]), key).toBeLessThan(1);
});

test('header and content stay aligned with docked aside and on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  await page.locator('[data-pg-action="sidebar-toggle"]').click();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  const desktop = await coordinates(page);
  expect(Math.abs(desktop.headerX - desktop.tabX)).toBeLessThan(1);
  expect(Math.abs(desktop.headerX - desktop.chromeX)).toBeLessThan(1);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await coordinates(page);
  await expect(page.locator('.pg-shell__local-nav-frame')).toBeHidden();
  expect(Math.abs(mobile.tabX - mobile.chromeX)).toBeLessThan(1);
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const mobileText = await coordinates(page);
  for (const key of Object.keys(mobile))
    expect(Math.abs(mobileText[key] - mobile[key]), key).toBeLessThan(1);
});


test('previous accepted spacing and fixed right controls survive aside pinning', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');

  const header = page.locator('.pg-shell__header');
  const main = page.locator('.pg-shell__content');
  const context = page.locator('[data-pg-action="aside-toggle"]');
  const search = page.locator('.pg-search__field');
  await page.getByRole('tab',{name:'Макети даних'}).click();
  const mainStyle = await main.evaluate(node => {
    const css = getComputedStyle(node);
    return { top: css.paddingTop, left: css.paddingLeft,
      radius: css.borderTopLeftRadius, background: css.backgroundColor };
  });
  await expect(header).toHaveCSS('height', '60px');
  expect(mainStyle.top).toBe('0px');
  expect(parseFloat(mainStyle.left)).toBe(0);
  expect(mainStyle.radius).toBe('0px');
  expect(mainStyle.background).toBe('rgba(0, 0, 0, 0)');
  await expect(main.locator('#pg-tools-panel-data-views .pg-collection-view')).toBeVisible();
  await expect(page.locator('#pg-tools-panel-elements .pg-page')).toBeHidden();

  const beforeContext = await context.boundingBox();
  const beforeSearch = await search.boundingBox();
  await context.click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-aside-mode', 'docked');
  await page.locator('.pg-shell').evaluate(node =>
    Promise.all(node.getAnimations().map(a => a.finished.catch(() => {}))));

  const afterContext = await context.boundingBox();
  const afterSearch = await search.boundingBox();
  for (const key of ['x', 'y']) {
    expect(Math.abs(beforeContext[key] - afterContext[key]), 'context ' + key).toBeLessThan(1);
    expect(Math.abs(beforeSearch[key] - afterSearch[key]), 'search ' + key).toBeLessThan(1);
  }
  expect(Math.abs(afterContext.x + afterContext.width - 1428)).toBeLessThan(1);

  await page.locator('[data-pg-action="sidebar-toggle"]').click();
  const afterCollapse = await context.boundingBox();
  expect(Math.abs(afterCollapse.x - beforeContext.x)).toBeLessThan(1);
  expect(Math.abs(afterCollapse.y - beforeContext.y)).toBeLessThan(1);
});

test('main workspace stays transparent in dark theme across tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/tools');

  const theme = page.locator('[data-pg-action="theme-cycle"]');
  await theme.click(); // system → light
  await theme.click(); // light → dark
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const main = page.locator('.pg-shell__content');
  for (const tab of ['Таблиці', 'Макети даних', 'Медіатека', 'Елементи', 'Тексти', 'Переходи']) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await expect(main).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }

  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(main).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('expanded sidebar labels do not repeat as tooltips', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');

  const link = page.getByRole('navigation', { name: 'Інструменти' })
    .getByRole('link', { name: 'Інструменти' });
  await expect(link).toHaveAttribute('data-pg-tooltip-collapsed', 'Інструменти');
  await expect(link).not.toHaveAttribute('data-pg-tooltip-always');
  await link.hover();
  // Longer than the shared tooltip's 500ms delay.
  await page.waitForTimeout(650);
  await expect(page.getByRole('tooltip')).toHaveCount(0);

  await page.locator('[data-pg-action="sidebar-toggle"]').click();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-sidebar-state', 'collapsed');
  await link.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Інструменти');
});


test('structural side rails and footer share compact sidebar width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');

  const shell = page.locator('.pg-shell');
  const workspace = page.locator('.pg-shell__workspace');
  const main = page.locator('.pg-shell__content');
  const footer = page.locator('.pg-shell__footer');
  const aside = page.locator('#pg-aside-panel');

  async function measure() {
    await shell.evaluate(el => Promise.all(el.getAnimations().map(
      animation => animation.finished.catch(() => {}))));
    const [outer, work, canvas, bottom] = await Promise.all([
      shell.boundingBox(), workspace.boundingBox(), main.boundingBox(), footer.boundingBox(),
    ]);
    return {
      left: work.x - outer.x,
      right: outer.x + outer.width - work.x - work.width,
      bottom: work.y + work.height - canvas.y - canvas.height,
      footer: bottom.height,
      canvasWidth: canvas.width,
      canvasRight: canvas.x + canvas.width,
      canvasTop: canvas.y,
      marginLeft: await main.evaluate(el => getComputedStyle(el).marginLeft),
    };
  }

  const expanded = await measure();
  expect(expanded.left).toBe(228);
  expect(expanded.right).toBe(56);
  expect(expanded.bottom).toBe(56);
  expect(expanded.footer).toBe(56);
  expect(expanded.marginLeft).toBe('0px');

  await page.locator('[data-pg-action="sidebar-toggle"]').click();
  const collapsed = await measure();
  for (const key of ['left', 'right', 'bottom', 'footer']) {
    expect(collapsed[key], key).toBe(56);
  }
  expect(Math.abs(collapsed.canvasTop - expanded.canvasTop)).toBeLessThan(1);

  await page.locator('[data-pg-action="aside-toggle"]').click();
  await expect(aside).toHaveCSS('top', '64px');
  const floating = await measure();
  expect(floating.canvasWidth).toBe(collapsed.canvasWidth);
  expect(floating.right).toBe(56);

  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(shell).toHaveAttribute('data-pg-aside-mode', 'docked');
  const pinned = await measure();
  expect(pinned.left).toBe(56);
  expect(pinned.right).toBe(302 + 12 + 8);
  // Visual symmetry: the 8px space after the sidebar's visible button matches the gap before the aside.
  expect(pinned.bottom).toBe(56);
  expect(pinned.footer).toBe(56);
  expect(pinned.canvasWidth).toBeLessThan(collapsed.canvasWidth - 250);
  expect(Math.abs(collapsed.canvasTop - pinned.canvasTop)).toBeLessThan(1);

  await aside.evaluate(el => Promise.all(el.getAnimations().map(
    animation => animation.finished.catch(() => {}))));
  const asideBox = await aside.boundingBox();
  const sidebarLinkBox = await page.locator('.pg-sidebar__link[aria-current="page"]').boundingBox();
  const mainBox = await main.boundingBox();
  const visibleLeftGap = mainBox.x - sidebarLinkBox.x - sidebarLinkBox.width;
  const visibleRightGap = asideBox.x - mainBox.x - mainBox.width;
  expect(visibleLeftGap).toBe(8);
  expect(visibleRightGap).toBe(8);
  expect(Math.abs(visibleLeftGap - visibleRightGap)).toBeLessThan(1);
  expect(Math.abs(asideBox.y - 64)).toBeLessThan(1);

  await page.locator('[data-pg-action="aside-pin"]').click();
  const unpinned = await measure();
  expect(unpinned.right).toBe(56);
  expect(unpinned.bottom).toBe(56);
  expect(Math.abs(unpinned.canvasWidth - collapsed.canvasWidth)).toBeLessThan(1);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await measure();
  expect(mobile.footer).toBeGreaterThanOrEqual(56);
  expect(mobile.bottom).toBeCloseTo(mobile.footer,0);
  expect(mobile.marginLeft).toBe('0px');
});


test('every tools tab uses a shared responsive Main without extra page gutters', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const main = page.locator('.pg-shell__content');
  const tabs = [
    ['Таблиці', 'tables', '.pg-page'],
    ['Макети даних', 'data-views', '.pg-tools-data-views__root'],
    ['Медіатека', 'media-library', '.pg-media-library__root'],
    ['Елементи', 'elements', '.pg-page'],
    ['Тексти', 'texts', '.pg-rich-text-editor__main'],
    ['Переходи', 'navigation', '.pg-tools-section-navigator-demo'],
    ['Ефекти', 'effects', '.pg-page'],
  ];
  async function checkTabs(inset = 0) {
    await expect(main).toHaveCSS('padding-left', inset + 'px');
    await expect(main).toHaveCSS('padding-right', inset + 'px');
    const nav = page.locator('.pg-shell__local-nav');
    await expect(nav).toHaveCSS('padding-left', inset + 'px');
    await expect(nav).toHaveCSS('padding-right', inset + 'px');
    for (const [label,id,selector] of tabs) {
      if (inset) await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
      await page.getByRole('tab', { name: label, exact: true }).click();
      const panel = main.locator('#pg-tools-panel-' + id);
      const surface = panel.locator(selector).first();
      await expect(surface).toBeVisible();
      const geometry = await panel.evaluate((node, target) => {
        const surface = node.querySelector(target);
        const rect = surface.getBoundingClientRect();
        const outer = node.getBoundingClientRect();
        const css = getComputedStyle(surface);
        return { left: rect.left - outer.left, right: outer.right - rect.right,
          startPadding: parseFloat(css.paddingInlineStart), endPadding: parseFloat(css.paddingInlineEnd) };
      }, selector);
      expect(Math.abs(geometry.left), label + ' left').toBeLessThan(1);
      const mainBox = await main.boundingBox();
      const panelBox = await panel.boundingBox();
      expect(Math.abs(panelBox.x - mainBox.x - inset), label + ' shared left inset').toBeLessThan(1);
      expect(Math.abs(mainBox.x + mainBox.width - panelBox.x - panelBox.width - inset), label + ' shared right inset').toBeLessThan(1);
      // A native vertical scrollbar may reserve a small strip on the right.
      const scrollbar = await panel.evaluate(node => node.offsetWidth - node.clientWidth);
      expect(Math.abs(geometry.right - scrollbar), label + ' right').toBeLessThan(1);
      expect(geometry.startPadding, label + ' padding start').toBe(0);
      expect(geometry.endPadding, label + ' padding end').toBe(0);
    }
  }
  await checkTabs();
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await checkTabs();
  for (const width of [1080, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await checkTabs(16);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login-demo');
  const login = page.locator('.pg-login-demo');
  await expect(login).toHaveCSS('padding-left', '0px');
  await expect(login).toHaveCSS('padding-right', '0px');
  await expect(main).toHaveCSS('padding-left', '16px');
  await expect(main).toHaveCSS('padding-right', '16px');
  const loginBox = await login.boundingBox();
  const mainBox = await main.boundingBox();
  expect(Math.abs(loginBox.x - mainBox.x - 16)).toBeLessThan(1);
  expect(Math.abs(mainBox.x + mainBox.width - loginBox.x - loginBox.width - 16)).toBeLessThan(1);
});

test('desktop page scrollbar stays at screen edge and mirrors the active scrollport', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  const source = page.locator('#pg-tools-panel-elements');
  const rail = page.locator('.pg-scrollbar--edge');
  const main = page.locator('.pg-shell__content');
  await expect(rail).toBeVisible();
  await expect(source).toHaveCSS('scrollbar-width', 'none');
  const right = async () => { const box = await rail.boundingBox(); return box.x + box.width; };
  expect(await right()).toBeCloseTo(1440, 0);
  await source.evaluate(node => { node.scrollTop = 400; });
  await expect.poll(() => rail.evaluate(node => node.scrollTop)).toBeGreaterThan(300);
  await rail.evaluate(node => { node.scrollTop = 0; });
  await expect.poll(() => source.evaluate(node => node.scrollTop)).toBeLessThan(2);
  await page.locator('[data-pg-action="aside-toggle"]').click();
  await page.locator('[data-pg-action="aside-pin"]').click();
  await expect(rail).toBeVisible();
  expect(await right()).toBeCloseTo(1440, 0);
  expect((await main.boundingBox()).y).toBeCloseTo((await rail.boundingBox()).y, 0);
  await page.getByRole('tab', { name: 'Ефекти', exact: true }).click();
  await expect(page.locator('#pg-tools-panel-effects')).toHaveAttribute('data-pg-scrollbar-detached', '');
  await expect(source).not.toHaveAttribute('data-pg-scrollbar-detached', '');
  await page.getByRole('tab', { name: 'Тексти', exact: true }).click();
  await expect(rail).toBeHidden();
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  await expect(rail).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rail).toBeHidden();
  await expect(source).not.toHaveAttribute('data-pg-scrollbar-detached', '');
  await expect(source).not.toHaveCSS('scrollbar-width', 'none');
});


test('shared local navigation feathers its lower edge only while the active page is scrolled', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  const frame = page.locator('.pg-shell__local-nav-frame');
  const source = page.locator('#pg-tools-panel-elements');
  const main = page.locator('.pg-shell__content');
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'false');
  const initial = await main.boundingBox();
  const navBox = await frame.boundingBox();
  const glass = () => frame.evaluate(el => {
    const s = getComputedStyle(el, '::before');
    return { opacity: s.opacity, blur: s.backdropFilter, mask: s.maskImage, pointer: s.pointerEvents, height: s.height, top: s.top, bottom: s.bottom };
  });
  expect(navBox.height).toBe(54);
  expect(Math.abs(navBox.y + navBox.height - initial.y)).toBeLessThan(1);
  expect((await glass()).opacity).toBe('0');
  await source.evaluate(el => { el.scrollTop = 250; });
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'true');
  expect(await glass()).toMatchObject({ opacity: '1', blur: 'blur(6px)', pointer: 'none', height: '54px', top: '0px', bottom: '0px' });
  expect((await frame.boundingBox()).height).toBe(navBox.height);
  expect((await glass()).mask).toContain('linear-gradient');
  expect((await main.boundingBox()).y).toBe(initial.y);
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  expect((await glass()).opacity).toBe('1');
  await page.getByRole('tab', { name: 'Тексти', exact: true }).click();
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'false');
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'true');
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(frame).toBeHidden();
  await expect(source).toHaveCSS('scroll-padding-top', '0px');
  await source.evaluate(el => { el.scrollTop = 0; });
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'false');
  await source.evaluate(el => { el.scrollTop = 250; });
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'true');
  await page.goto('/instruments');
  await expect(frame).toHaveAttribute('data-pg-scrolled', 'false');
  await page.goto('/login-demo');
  await expect(frame).toBeHidden();
});


test('local navigation glass adds no strip and preserves the first row position', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/instruments');
  const frame = page.locator('.pg-shell__local-nav-frame');
  const main = page.locator('.pg-shell__content');
  const panel = page.locator('#pg-instruments-panel-tables');
  const table = panel.locator('.pg-table');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 700 });
    const nav = await frame.boundingBox();
    const canvas = await main.boundingBox();
    const viewport = await panel.boundingBox();
    const first = await table.boundingBox();
    // On mobile, the existing copy/recovery row can remain if it has actions.
    // There is never a separate visible tab strip.
    if (width <= 1080) {
      await expect(page.locator('.pg-shell__local-nav [role="tablist"]')).toHaveCount(0);
      if (!nav) {
        expect(Math.abs(viewport.y - canvas.y)).toBeLessThan(1);
        await expect(panel).toHaveCSS('scroll-padding-top', '0px');
        continue;
      }
    }
    expect(nav.height).toBe(width <= 640 ? 48 : 54);
    expect(Math.abs(nav.y + nav.height - canvas.y)).toBeLessThan(1);
    expect(Math.abs(first.y - canvas.y)).toBeLessThan(1);
    expect(Math.abs(viewport.y + 22 - canvas.y)).toBeLessThan(1);
    await expect(panel).toHaveCSS('scroll-padding-top', '22px');
    expect(await frame.evaluate(el => {
      const s = getComputedStyle(el, '::before');
      return [s.top, s.bottom, s.height];
    })).toEqual(['0px', '0px', nav.height + 'px']);
  }
});
