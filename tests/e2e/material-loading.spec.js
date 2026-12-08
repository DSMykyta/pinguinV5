/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — MATERIAL 3 BUTTON LOADING E2E                                                      ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє нову форму Loading на існуючій Button без другого індикатора.                ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, /tools, src/ui/button/button.js і button.css.                               ║
 * ║ ПУБЛІЧНИЙ API: Browser regression tests.                                                           ║
 * ║ ПРИНЦИП: Центрований морфінг, без layout shift; навігаційне кільце лишається самостійним.           ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';
import { TERM_COLUMNS, INVARIANT_COLUMNS } from '../../src/core/glossary.js';
import { E_ADDITIVE_COLUMNS } from '../../src/core/e-additives.js';

test('loading replaces label with animated Material-inspired shape without moving existing button', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const state = await page.evaluate(async () => {
    const { setButtonLoading } = await import('/src/ui/button/button.js');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pg-button pg-button--primary';
    button.textContent = 'Зберегти';
    button.style.setProperty('--pg-button-loading-ink', 'hotpink');
    document.body.append(button);
    let activations = 0;
    button.addEventListener('click', () => { activations++; });
    const firstChild = button.firstChild;
    const before = button.getBoundingClientRect();
    const ink = getComputedStyle(button).color;
    const original = button.getAttribute('aria-label');
    setButtonLoading(button, true);
    setButtonLoading(button, true);
    const during = button.getBoundingClientRect();
    const shape = getComputedStyle(button, '::after');
    const busy = {
      state: button.dataset.pgLoading,
      accessibleName: button.getAttribute('aria-label'),
      ariaBusy: button.getAttribute('aria-busy'),
      ariaDisabled: button.getAttribute('aria-disabled'),
      width: shape.width,
      height: shape.height,
      centered: Math.abs(parseFloat(shape.left) - during.width / 2) <= 2 &&
        Math.abs(parseFloat(shape.top) - during.height / 2) <= 2,
      content: shape.content,
      clip: shape.clipPath,
      background: shape.backgroundColor,
      backgroundImage: shape.backgroundImage,
      animations: shape.animationName,
      animationDurations: shape.animationDuration,
      staticChildren: button.firstChild === firstChild,
      sameWidth: before.width === during.width,
      sameHeight: before.height === during.height,
    };
    button.click();
    setButtonLoading(button, false);
    const recovered = {
      actions: activations,
      busy: button.hasAttribute('data-pg-loading'),
      ariaBusy: button.hasAttribute('aria-busy'),
      ariaDisabled: button.hasAttribute('aria-disabled'),
      label: button.getAttribute('aria-label'),
      ink: button.style.getPropertyValue('--pg-button-loading-ink'),
      sameChild: button.firstChild === firstChild,
      visible: getComputedStyle(button).color === ink,
    };
    button.remove();
    return { busy, recovered, original };
  });

  expect(state.busy.state).toBe('true');
  expect(state.busy.accessibleName).toBe('Зберегти');
  expect(state.busy.ariaBusy).toBe('true');
  expect(state.busy.ariaDisabled).toBe('true');
  expect(state.busy.width).toBe('22px');
  expect(state.busy.height).toBe('22px');
  expect(state.busy.centered).toBe(true);
  expect(state.busy.content).toBe('""');
  expect(state.busy.clip).toMatch(/^polygon\(/);
  expect(state.busy.backgroundImage).toBe('none');
  expect(state.busy.animations).toContain('pg-button-loading-morph');
  expect(state.busy.animations).toContain('pg-button-loading-turn');
  expect(state.busy.staticChildren).toBe(true);
  expect(state.busy.sameWidth).toBe(true);
  expect(state.busy.sameHeight).toBe(true);
  expect(state.recovered).toEqual({
    actions: 0,
    busy: false,
    ariaBusy: false,
    ariaDisabled: false,
    label: null,
    ink: 'hotpink',
    sameChild: true,
    visible: true,
  });
  expect(state.original).toBeNull();
});

test('mini button uses a smaller centered shape, keeping its icon node, original label and size', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
  const state = await page.evaluate(async () => {
    const { createIconButton, setButtonLoading } = await import('/src/ui/button/button.js');
    const button = createIconButton({
      label: 'Шукати', icon: 'search', variant: 'mini',
    });
    document.body.append(button);
    const icon = button.firstElementChild;
    const normalColor = getComputedStyle(button).color;
    const before = button.getBoundingClientRect();
    setButtonLoading(button, true);
    const during = button.getBoundingClientRect();
    const shape = getComputedStyle(button, '::after');
    const hidden = getComputedStyle(icon).visibility;
    const values = {
      width: shape.width, height: shape.height,
      hidden, name: button.getAttribute('aria-label'),
      ink: shape.backgroundColor,
      normalColor,
      sameWidth: before.width === during.width,
      sameHeight: before.height === during.height,
    };
    setButtonLoading(button, false);
    values.iconRestored = button.firstElementChild === icon;
    values.labelRestored = button.getAttribute('aria-label') === 'Шукати';
    values.visibleAgain = getComputedStyle(icon).visibility === 'visible';
    button.remove();
    return values;
  });
  expect(state.width).toBe('18px');
  expect(state.height).toBe('18px');
  expect(state.hidden).toBe('hidden');
  expect(state.name).toBe('Шукати');
  expect(state.ink).toBe(state.normalColor);
  expect(state.sameWidth).toBe(true);
  expect(state.sameHeight).toBe(true);
  expect(state.iconRestored).toBe(true);
  expect(state.labelRestored).toBe(true);
  expect(state.visibleAgain).toBe(true);
});

test('reduced motion keeps a static, centered shape and withButtonLoading recovers after rejected task', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/tools');
  const state = await page.evaluate(async () => {
    const { withButtonLoading } = await import('/src/ui/button/button.js');
    const button = document.createElement('button');
    button.className = 'pg-button pg-button--outline';
    button.textContent = 'Перевірити';
    document.body.append(button);
    let motion;
    let caught = false;
    try {
      await withButtonLoading(button, async () => {
        const shape = getComputedStyle(button, '::after');
        motion = { animationName: shape.animationName, transform: shape.transform,
          clip: shape.clipPath, busy: button.getAttribute('aria-busy') };
        throw new Error('Expected rejection');
      });
    } catch (error) { caught = error.message === 'Expected rejection'; }
    const restored = !button.hasAttribute('data-pg-loading') &&
      !button.hasAttribute('aria-busy') && button.textContent === 'Перевірити';
    button.remove();
    return { motion, caught, restored };
  });
  expect(state.motion.animationName).toBe('none');
  expect(state.motion.transform).not.toBe('none');
  expect(state.motion.clip).toMatch(/^polygon\(/);
  expect(state.motion.busy).toBe('true');
  expect(state.caught).toBe(true);
  expect(state.restored).toBe(true);
});

test('navigator keeps the existing determinate gesture ring, not loading shapes', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Переходи' }).click();
  await expect(page.locator('.pg-section-navigator__ring-fill').first()).toHaveAttribute('pathLength', '100');
  await expect(page.locator('.pg-section-navigator__handle[data-pg-loading]')).toHaveCount(0);
});

for (const config of [
  { tab: 'Глосарій', action: 'refresh-glossary', url: '**/api/glossary',
    payload: { terms: [TERM_COLUMNS, ['1','ingredient','кава','кофе','coffee']], units: [TERM_COLUMNS], invariants: [INVARIANT_COLUMNS] } },
  { tab: 'E-добавки', action: 'refresh-e-additives', url: '**/api/sheets-read?source=translationEAdditives',
    payload: { rows: [E_ADDITIVE_COLUMNS, ['E100','Куркумін','Куркумин','Curcumin']] } },
]) {
  test(config.tab + ' refresh uses shared loading until success or failure', async ({ page }) => {
    let gate = null, requests = 0;
    await page.route('**/api/glossary', route => route.fulfill({
      json: { terms: [TERM_COLUMNS, ['1','ingredient','кава','кофе','coffee']], units: [TERM_COLUMNS], invariants: [INVARIANT_COLUMNS] },
    }));
    await page.route(config.url, async route => {
      requests++;
      const current = gate;
      if (current) await current.promise;
      if (current?.fail) return route.fulfill({ status: 503, json: { error: 'Unavailable' } });
      return route.fulfill({ json: config.payload });
    });
    await page.goto('/glossary');
    await page.getByRole('tab', { name: config.tab, exact: true }).click();
    const button = page.locator('[data-pg-action="' + config.action + '"]');
    await expect(button).toBeVisible();
    await expect(button).toHaveClass(/pg-mini-button/);
    for (const fail of [false, true]) {
      let release;
      gate = { fail, promise: new Promise(resolve => { release = resolve; }) };
      try {
        const before = await button.boundingBox();
        const count = requests;
        await button.click();
        await expect(button).toHaveAttribute('data-pg-loading', 'true');
        await expect(button).toHaveAttribute('aria-busy', 'true');
        await expect(button).toHaveAttribute('aria-disabled', 'true');
        const shape = await button.evaluate(node => {
          const style = getComputedStyle(node, '::after');
          return { width: style.width, animation: style.animationName, icon: getComputedStyle(node.firstElementChild).visibility };
        });
        expect(shape.width).toBe('18px');
        expect(shape.animation).toContain('pg-button-loading-morph');
        expect(shape.icon).toBe('hidden');
        const during = await button.boundingBox();
        expect(during.width).toBe(before.width);
        expect(during.height).toBe(before.height);
        await expect.poll(() => requests).toBe(count + 1);
        await button.evaluate(node => node.click());
        expect(requests).toBe(count + 1);
      } finally {
        release();
        gate = null;
      }
      await expect(button).not.toHaveAttribute('data-pg-loading', 'true');
      await expect(button).not.toHaveAttribute('aria-busy', 'true');
      await expect(button).toBeEnabled();
      expect(await button.evaluate(node => getComputedStyle(node.firstElementChild).visibility)).toBe('visible');
    }
  });
}


test('slow table route shows the shared Material loader and navigation stays usable',async({page})=>{
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/api/glossary',async route=>{
    await gate;
    await route.fulfill({json:{terms:[TERM_COLUMNS],units:[TERM_COLUMNS],invariants:[INVARIANT_COLUMNS]}});
  });
  try{
    await page.goto('/instruments',{waitUntil:'domcontentloaded'});
    const main=page.locator('#pg-main-content');
    const loader=main.getByRole('progressbar',{name:'Завантаження: Таблиці'});
    await expect(loader).toBeVisible();
    await expect(main).toHaveAttribute('aria-busy','true');
    await expect(loader).toHaveCSS('animation-name','pg-button-loading-turn, pg-button-loading-morph');
    const boxes=await Promise.all([main.boundingBox(),loader.boundingBox()]);
    for(const axis of ['x','y']){
      const dimension=axis==='x'?'width':'height';
      expect(Math.abs(boxes[0][axis]+boxes[0][dimension]/2-boxes[1][axis]-boxes[1][dimension]/2)).toBeLessThan(2);
    }
    await page.locator('.pg-sidebar').getByText('Зображення',{exact:true}).click();
    await expect(main.locator('.pg-photo-gallery')).toBeVisible();
    await expect(main).not.toHaveAttribute('aria-busy','true');
    await expect(main.locator('.pg-material-loader')).toHaveCount(0);
    release();
    await page.waitForURL('**/images');
    await expect(main.locator('.pg-photo-gallery')).toBeVisible();
  }finally{release();}
});

test('route loader is removed on success and failed module load without stale busy state',async({page})=>{
  await page.goto('/tools');
  const result=await page.evaluate(async()=>{
    const {createPageOutlet}=await import('/src/shell/page-outlet.js');
    const content=document.createElement('main'),pageName=document.createElement('h1'),localNavigation=document.createElement('div');
    document.body.append(content);
    const noop=()=>{};
    const outlet=createPageOutlet({content,pageName,localNavigation,sidebar:{setActiveRoute:noop},onNavigate:noop,onRouteChange:noop,onAsideContext:noop,onSearchEntries:noop});
    const manifest={id:'test',title:'Тест',route:'/test',type:'tool'};
    let resolve;
    const pending=outlet.displayPage({...manifest,load:()=>new Promise(r=>resolve=r)});
    const busy=content.getAttribute('aria-busy')==='true'&&!content.querySelector('.pg-material-loader');
    resolve({mount(host){host.textContent='Готово';}});await pending;
    await new Promise(r=>setTimeout(r,250));
    const success=content.textContent==='Готово'&&!content.hasAttribute('aria-busy')&&!content.querySelector('.pg-material-loader');
    await outlet.displayPage({...manifest,load:async()=>{throw Error('test failure');}});
    const failure=!!content.querySelector('.pg-route-message')&&!content.hasAttribute('aria-busy')&&!content.querySelector('.pg-material-loader');
    outlet.dispose();content.remove();return {busy,success,failure};
  });
  expect(result).toEqual({busy:true,success:true,failure:true});
});


test('shared region loader waits for the grace period and cancels fast operations',async({page})=>{
  await page.goto('/tools');
  const result=await page.evaluate(async()=>{
    const {mountMaterialLoading}=await import('/src/ui/busy-overlay/busy-overlay.js');
    const host=document.createElement('div');
    document.body.append(host);
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const visible=()=>Boolean(host.querySelector('.pg-material-loader'));
    const fast=mountMaterialLoading(host);
    const immediate=visible();
    const busy=host.getAttribute('aria-busy');
    fast.destroy();
    host.textContent='Готово';
    await wait(250);
    const fastClean=!visible()&&host.textContent==='Готово'&&!host.hasAttribute('aria-busy')&&!host.hasAttribute('aria-describedby');
    const slow=mountMaterialLoading(host);
    const beforeDelay=visible();
    await wait(250);
    const afterDelay=visible()&&slow.isVisible()&&host.hasAttribute('aria-describedby');
    slow.destroy();
    const slowClean=!visible()&&!host.hasAttribute('aria-busy')&&!host.hasAttribute('aria-describedby');
    host.remove();
    return {immediate,busy,fastClean,beforeDelay,afterDelay,slowClean};
  });
  expect(result).toEqual({immediate:false,busy:'true',fastClean:true,beforeDelay:false,afterDelay:true,slowClean:true});
});
