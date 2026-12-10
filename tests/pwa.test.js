/**
 * ╔════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PWA CONTRACT TEST
 * ╠════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє маніфест, іконки та правила переходів.
 * ║ ЗАЛЕЖНОСТІ: Стандартні браузерні або Node API.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Без кешування приватних даних та примусових переходів.
 * ╚════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { isExternalWebUrl, initPwa, bindInstallButton } from '../src/core/pwa.js';

test('PWA manifest and real PNG dimensions', () => {
  const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url)));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(item => item.sizes === size + 'x' + size);
    assert.ok(icon);
    const png = readFileSync(new URL('../public' + icon.src, import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    const chunks = [];
    for (let offset = 8; offset + 12 <= png.length;) {
      const length = png.readUInt32BE(offset);
      if (png.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
      offset += length + 12;
    }
    assert.equal(inflateSync(Buffer.concat(chunks)).length, size * (size * 4 + 1));
  }
});

test('only external HTTP(S) links are candidates for opening outside Pinguin', () => {
  const origin = 'https://pinguin.example';
  assert.equal(isExternalWebUrl('https://shop.example/item', origin), true);
  for (const href of ['/instruments', '#details', 'https://pinguin.example/login', 'mailto:a@example.com', 'javascript:void(0)', 'blob:https://pinguin.example/id']) {
    assert.equal(isExternalWebUrl(href, origin), false);
  }
});

test('installation action is only visible with a live browser prompt', async () => {
  const win = new EventTarget();
  win.navigator = {};
  win.matchMedia = () => Object.assign(new EventTarget(), { matches: false });
  const doc = new EventTarget();
  const button = new EventTarget();
  const dispose = initPwa(win, doc);
  const unbind = bindInstallButton(button, win);
  try {
    assert.equal(button.hidden, true);
    const event = new Event('beforeinstallprompt', {cancelable:true});
    let called = 0;
    event.prompt = async () => { called++; };
    win.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    assert.equal(button.hidden, false);
    button.dispatchEvent(new Event('click'));
    assert.equal(called, 1);
    assert.equal(button.hidden, true);
  } finally { unbind(); dispose(); }
});

test('standalone link click preserves the app and sets safe target', () => {
  const win = new EventTarget();
  win.navigator = {};
  win.location = { origin: 'https://pinguin.example' };
  let standalone = true;
  win.matchMedia = query => Object.assign(new EventTarget(), { matches: standalone && query.includes('standalone') });
  const doc = new EventTarget();
  const dispose = initPwa(win, doc);
  function click(href, download = false) {
    const rel = new Set();
    const link = { href, target: '', relList: { add: (...values) => values.forEach(value => rel.add(value)) },
      hasAttribute: name => name === 'download' && download, getAttribute: () => null };
    const event = new Event('click', { cancelable: true });
    Object.defineProperty(event, 'target', { value: { closest: () => link } });
    doc.dispatchEvent(event);
    return { target: link.target, rel: [...rel], prevented: event.defaultPrevented };
  }
  try {
    assert.deepEqual(click('https://shop.example/product'), { target: '_blank', rel: ['noopener', 'noreferrer'], prevented: false });
    assert.equal(click('https://pinguin.example/instruments').target, '');
    assert.equal(click('https://shop.example/file', true).target, '');
    standalone = false;
    assert.equal(click('https://shop.example/product').target, '');
  } finally { dispose(); }
});
