// MYKYTA — Independent native Etalon SKU list search (no V6 dependency).
(() => {
  'use strict';
  const barSelector = '[data-id="eHeaderAfter"]';
  const inputSelector = 'input:not([type]),input[type=text],input[type=search]';
  const selectSelector = 'select:not([multiple])';
  const has = (select, value) => Array.from(select.options).some(o => o.value === value);
  function operatorOf(input, bar) {
    const name = input.getAttribute('name') || input.getAttribute('data-name');
    const exact = name && Array.from(bar.querySelectorAll(selectSelector)).find(s =>
      [s.name, s.getAttribute('data-name')].includes('spec-' + name));
    if (exact) return exact;
    for (let node = input; node && node !== bar; node = node.parentElement) {
      const prev = node.previousElementSibling;
      if (prev?.matches(selectSelector)) return prev;
      if (prev?.matches('label,span,div') && !prev.querySelector('input,button,a') &&
          prev.querySelectorAll(selectSelector).length === 1) return prev.querySelector(selectSelector);
      if (node.parentElement?.querySelectorAll(inputSelector).length !== 1) break;
    }
    return null;
  }
  function skuInput(input) {
    return !input.disabled && !input.readOnly &&
      /^(?:пошук|поиск|search)\s*(?:(?:по|за|by)\s+)?(?:артикул[а-яіїєґ]*|sku|code)(?:\s*[.:…])?$/iu
        .test((input.placeholder || input.getAttribute('aria-label') || '').trim());
  }
  function enhance(bar) {
    const selects = Array.from(bar.querySelectorAll(selectSelector));
    const donor = selects.find(s => has(s, '=|') && has(s, 'IN|') && has(s, '>|') && has(s, '<|'));
    if (!donor) return;
    const original = Array.from(donor.options).find(o => o.value === 'IN|');
    for (const input of bar.querySelectorAll(inputSelector)) {
      if (!skuInput(input)) continue;
      const operator = operatorOf(input, bar);
      if (!operator || operator === donor || has(operator, 'IN|') ||
          !has(operator, '*-*|') || !has(operator, '=|')) continue;
      const value = operator.value;
      const option = original.cloneNode(true);
      option.removeAttribute('id');
      option.removeAttribute('selected');
      option.defaultSelected = false;
      option.selected = false;
      operator.append(option);
      operator.value = value;
      // Native Etalon owns the submit and server request; no replacement handlers.
    }
  }
  function scan() {
    for (const bar of document.querySelectorAll(barSelector)) enhance(bar);
  }
  function normalize(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !skuInput(input)) return;
    const bar = input.closest(barSelector);
    if (!bar || operatorOf(input, bar)?.value !== 'IN|') return;
    if (event.type === 'keydown' && (event.key !== 'Enter' || event.isComposing)) return;
    if (input.value.includes(',')) input.value = input.value.split(',').map(v => v.trim()).filter(Boolean).join(',');
  }
  function start() {
    if (!document.documentElement) {
      document.addEventListener('DOMContentLoaded', start, {once:true});
      return;
    }
    let pending = false;
    new MutationObserver(records => {
      if (pending || !records.some(r =>
        r.target instanceof Element && (r.target.closest(barSelector) ||
          Array.from(r.addedNodes).some(n => n instanceof Element && (n.matches(barSelector) || n.querySelector(barSelector)))))) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; scan(); });
    }).observe(document.documentElement, {childList:true,subtree:true});
    document.addEventListener('keydown', normalize, true);
    document.addEventListener('change', normalize, true);
    scan();
  }
  start();
})();
