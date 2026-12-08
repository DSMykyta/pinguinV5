/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHARED TOOLTIP                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдина спливаюча підказка для елементів інтерфейсу.                                   ║
 * ║ ЗАЛЕЖНОСТІ: DOM, CSS компонента та data-pg-tooltip.                                                ║
 * ║ ПУБЛІЧНИЙ API: initTooltips({ implicitHint }) → dispose().                                                         ║
 * ║ ПРИНЦИП: Делеговані події, поведінка legacy, жодних браузерних title-плашок.                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

/**
 * Inspired by legacy/js/components/feedback/tooltip.js:
 * Fast hover delay, anchored selectable text, stays inside the viewport,
 * gentle scale/opacity entrance, and works with dynamically created controls.
 * Keyboard focus gets the same tooltip beside its element.
 */
// Both passive hints and explicitly actionable anchored hints use one skin.
export function createTooltipSurface({ doc = document, text, action = false } = {}) {
  const element = doc.createElement(action ? 'button' : 'div');
  element.className = 'pg-tooltip';
  if (action) element.type = 'button';
  else element.setAttribute('role', 'tooltip');
  element.textContent = text;
  return element;
}

export function initTooltips({ doc = document, view = window, implicitHint = null } = {}) {
  const controller = new view.AbortController();
  const { signal } = controller;
  const SELECTOR = ['[data-pg-tooltip], [data-pg-tooltip-collapsed], [data-tooltip], [title]',
    implicitHint?.selector].filter(Boolean).join(', ');
  const OFFSET = 4;
  const LEAVE_GRACE = 300;
  const EDGE = 8;

  let target = null;
  let tooltip = null;
  let timer = null;
  let mode = 'pointer';
  let keyboardNavigation = false;
  let pointerX = 0;
  let frame = null;
  let leaveTimer = null;
  let leaveCandidate = null;
  let selecting = false;
  let previousDescription = null;
  const targetObserver = new view.MutationObserver(() => {
    if (target && (!shouldShow(target) || !resolveTarget(target))) hide();
    else if (target && tooltip) updateText();
  });

  function resolveTarget(node) {
    const element = node?.closest?.(SELECTOR);
    if (!element || element.closest('[inert]') || !element.isConnected) return null;
    // Native modal puts the rest of the document into an inert state. Never
    // resurrect tooltips from the page underneath an active modal.
    const modal = doc.querySelector('dialog:modal');
    if (modal && !modal.contains(element)) return null;

    // Legacy compatibility: convert title once, before the native browser hint appears.
    if (element.hasAttribute('title')) {
      const title = element.getAttribute('title');
      if (title && !element.hasAttribute('data-pg-tooltip')) {
        element.dataset.pgTooltip = title;
      }
      element.removeAttribute('title');
    }
    return element;
  }

  function textFor(element) {
    return element.dataset.pgTooltip ?? element.dataset.pgTooltipCollapsed ?? element.dataset.tooltip ??
      (element.matches(implicitHint?.selector || ':not(*)') ? implicitHint.text(element) : '');
  }

  function shouldShow(element) {
    if (!element.isConnected || element.closest('[inert], [hidden], [data-pg-drag-state="active"]') ||
        element.matches(':disabled, [aria-disabled="true"]') ||
        (element.hasAttribute('aria-haspopup') && element.getAttribute('aria-expanded') === 'true')) return false;
    if (element.hasAttribute('data-pg-tooltip-collapsed')) {
      return element.closest('.pg-shell')?.dataset.pgSidebarState === 'collapsed' &&
        !view.matchMedia('(max-width: 1080px)').matches;
    }
    // Explicitly labelled icon-only commands retain tooltips. Text gets a
    // hint only when it is actually cropped in either axis.
    const clipped = element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1 ||
      element.clientHeight > 0 && element.scrollHeight > element.clientHeight + 1;
    if (clipped) return true;
    if (element.matches(implicitHint?.selector || ':not(*)') && implicitHint.text(element)) return true;
    if (!element.hasAttribute('data-pg-tooltip-always') && !element.hasAttribute('data-tooltip-always')) return false;
    // Explicit hints are for missing information, not a second copy of a visible label.
    const visibleText = element.innerText?.trim().replace(/\s+/g, ' ') ?? '';
    const hint = textFor(element).trim().replace(/\s+/g, ' ');
    return !visibleText || visibleText !== hint;
  }

  function cancelTimer() {
    if (timer !== null) {
      view.clearTimeout(timer);
      timer = null;
    }
  }

  function clearTooltip() {
    if (frame !== null) {
      view.cancelAnimationFrame(frame);
      frame = null;
    }
    if (tooltip?.matches(':popover-open')) tooltip.hidePopover();
    tooltip?.remove();
    tooltip = null;
    if (target && previousDescription !== null) {
      if (previousDescription) target.setAttribute('aria-describedby', previousDescription);
      else target.removeAttribute('aria-describedby');
    }
    previousDescription = null;
  }

  function hide() {
    cancelTimer();
    cancelLeave();
    selecting = false;
    targetObserver.disconnect();
    clearTooltip();
    target = null;
  }

  function inSurface(node) {
    return !!tooltip && node instanceof view.Node && tooltip.contains(node);
  }

  function inTarget(node) {
    return !!target && node instanceof view.Node && target.contains(node);
  }

  function cancelLeave() {
    if (leaveTimer !== null) view.clearTimeout(leaveTimer);
    leaveTimer = null;
    leaveCandidate = null;
  }

  function scheduleLeave(candidate = null) {
    if (!tooltip) { hide(); return; }
    if (selecting) return;
    // A native selection is not a hover trigger. Only an active drag can
    // delay dismissal. Moving among unrelated descendants must not restart it.
    leaveCandidate = candidate;
    if (leaveTimer !== null) return;
    leaveTimer = view.setTimeout(() => {
      const next = leaveCandidate;
      leaveTimer = null;
      leaveCandidate = null;
      if (selecting) return;
      if (next?.isConnected && next.matches(':hover')) start(next, 'pointer');
      else hide();
    }, LEAVE_GRACE);
  }

  function position() {
    if (!tooltip || !target?.isConnected) return;
    const rect = target.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    const x = mode === 'focus' ? rect.left : Math.max(rect.left, Math.min(rect.right, pointerX)) - 8;
    let y = rect.bottom + OFFSET;
    if (y + height + EDGE > view.innerHeight) y = rect.top - height - OFFSET;
    tooltip.style.left = Math.max(EDGE, Math.min(x, view.innerWidth - width - EDGE)) + 'px';
    tooltip.style.top = Math.max(EDGE, Math.min(y, view.innerHeight - height - EDGE)) + 'px';
  }

  function updateText() {
    const text = textFor(target);
    // Replacing text nodes would clear the user's native selection.
    if (tooltip.textContent !== text) {
      tooltip.textContent = text;
      position();
    }
  }

  function show() {
    timer = null;
    if (!target?.isConnected || !shouldShow(target) || !resolveTarget(target)) {
      hide();
      return;
    }
    const label = textFor(target);
    if (!label) {
      hide();
      return;
    }

    tooltip = createTooltipSurface({ doc, text: label });
    tooltip.id = 'pg-global-tooltip';
    const modal = doc.querySelector('dialog:modal');
    // Listbox/Combobox/Menu panels also use native popovers. A normal
    // body-level tooltip (even at z-index:10000) renders BEHIND their top
    // layer. Always promote the tooltip after the target popover, including
    // outside dialogs. The global text surface is selectable via shared CSS.
    const owner = modal ?? doc.body;
    owner.append(tooltip);
    targetObserver.observe(owner, { childList: true, subtree: true });
    if (typeof tooltip.showPopover === 'function') {
      tooltip.setAttribute('popover', 'manual');
      tooltip.showPopover();
    }

    previousDescription = target.getAttribute('aria-describedby') ?? '';
    target.setAttribute('aria-describedby', [
      previousDescription, tooltip.id,
    ].filter(Boolean).join(' '));
    position();
    frame = view.requestAnimationFrame(() => {
      frame = null;
      tooltip?.classList.add('pg-tooltip--visible');
    });
  }

  function start(element, nextMode) {
    if (!element || !textFor(element) || !shouldShow(element)) {
      hide();
      return;
    }
    if (target === element && (timer !== null || tooltip !== null)) return;
    hide();
    target = element;
    targetObserver.observe(element, { attributes: true, attributeFilter: [
      'aria-expanded', 'aria-haspopup', 'aria-disabled', 'disabled', 'hidden', 'inert',
      'data-pg-tooltip', 'data-tooltip', 'data-pg-tooltip-always', 'data-tooltip-always', 'href',
    ] });
    mode = nextMode;
    timer = view.setTimeout(show, nextMode === 'focus' ? 70 : 140);
  }

  function onMouseOver(event) {
    if (inSurface(event.target) || inTarget(event.target)) { cancelLeave(); return; }
    if (selecting) return;
    pointerX = event.clientX;
    const candidate = resolveTarget(event.target);
    if (tooltip) { scheduleLeave(candidate); return; }
    start(candidate, 'pointer');
  }

  function onMouseOut(event) {
    if (!target || !(inTarget(event.target) || inSurface(event.target))) return;
    if (inTarget(event.relatedTarget) || inSurface(event.relatedTarget)) { cancelLeave(); return; }
    scheduleLeave(resolveTarget(event.relatedTarget));
  }

  function onKeyDown(event) {
    if (event.key === 'Tab' || (typeof event.key==='string' && event.key.startsWith('Arrow'))) keyboardNavigation = true;
    if (event.key === 'Escape') hide();
  }

  function onFocusIn(event) {
    if (inSurface(event.target) || selecting) return;
    if (keyboardNavigation) start(resolveTarget(event.target), 'focus');
  }

  function onFocusOut(event) {
    if (target && target === event.target && !selecting &&
        !inSurface(event.relatedTarget) && !tooltip?.matches(':hover')) hide();
  }

  function onPointerDown(event) {
    keyboardNavigation = false;
    if (inSurface(event.target)) { selecting = true; cancelLeave(); return; }
    if (!inTarget(event.target) || event.pointerType === 'touch') hide();
  }

  function onPointerUp(event) {
    if (!selecting) return;
    selecting = false;
    const hit = doc.elementFromPoint(event.clientX, event.clientY);
    if (!inSurface(hit) && !inTarget(hit)) scheduleLeave(resolveTarget(hit));
  }

  function onPointerMove(event) {
    if (!target || event.pointerType === 'touch') return;
    if (selecting && event.buttons === 0) selecting = false;
    // Reconcile actual hit-testing when a top-layer popover or a selection
    // drag prevented a matching mouseout, without restarting the leave timer.
    if (selecting || mode !== 'pointer') return;
    const hit = doc.elementFromPoint(event.clientX, event.clientY);
    if (inTarget(hit) || inSurface(hit)) { cancelLeave(); return; }
    if (tooltip) scheduleLeave(resolveTarget(hit));
    else if (timer !== null) hide();
  }

  function onViewportLeave() {
    // No active hover remains when leaving the document, even if the browser
    // kept :hover or a native text selection on the old popover.
    if (mode === 'pointer' || selecting) hide();
  }

  function onClick(event) {
    if (inSurface(event.target)) return;
    // Theme and pin controls can change their labels while hovered.
    if (target && !shouldShow(target)) { hide(); return; }
    if (tooltip && target) updateText();
  }

  function onScroll(event) {
    if (!inSurface(event.target)) hide();
  }

  function onVisibilityChange() {
    if (doc.hidden) hide();
  }

  doc.addEventListener('mouseover', onMouseOver, { signal });
  doc.addEventListener('mouseout', onMouseOut, { signal });
  doc.addEventListener('keydown', onKeyDown, { signal });
  doc.addEventListener('focusin', onFocusIn, { signal });
  doc.addEventListener('focusout', onFocusOut, { signal });
  doc.addEventListener('pointerdown', onPointerDown, { signal });
  doc.addEventListener('pointerup', onPointerUp, { capture: true, signal });
  doc.addEventListener('pointermove', onPointerMove, { capture: true, signal });
  doc.addEventListener('pointercancel', hide, { signal });
  doc.documentElement.addEventListener('pointerleave', onViewportLeave, { signal });
  view.addEventListener('blur', hide, { signal });
  doc.addEventListener('dragstart', event => { if (!inSurface(event.target)) hide(); }, { signal });
  doc.addEventListener('pg:drag-start', hide, { signal });
  doc.addEventListener('click', onClick, { signal });
  doc.addEventListener('visibilitychange', onVisibilityChange, { signal });
  // Dialog announces top-layer changes, so pending hints and background
  // hints vanish immediately rather than waiting for another mouse event.
  doc.addEventListener('pg:modal-change', hide, { signal });
  view.addEventListener('scroll', onScroll, { capture: true, signal });
  view.addEventListener('resize', hide, { signal });

  return function disposeTooltips() {
    controller.abort();
    hide();
  };
}
