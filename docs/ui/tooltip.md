# Shared Tooltip — show text hints only when clipped

The existing delegated `initTooltips()` owns all text/icon hints and converts native `title` values to its accessible tooltip presentation without introducing a second tooltip system.

**Global text rule (2026-11-10):** a string from `title`, `data-tooltip`, or `data-pg-tooltip` displays only when its owning element is actually clipped (`scrollWidth > clientWidth` or `scrollHeight > clientHeight`, with small pixel-rounding tolerance). A fully visible table name, file name, or label never displays an unnecessary tooltip. The text must be laid out within its actual available width before measuring it; `text-overflow: ellipsis` alone is not sufficient.

**Explicit exceptions (revised 2026-11-27):** intentionally opted-in icon controls and compact count badges that conceal a list use `data-pg-tooltip-always`; collapsed Sidebar uses `data-pg-tooltip-collapsed`. `createIconButton()` does not create a visual hint unless `tooltip:true` is passed. The accessible `aria-label` is always preserved. Never infer `always` from the presence of a native `title` attribute.

The shared Tooltip delegates hover/focus handling, keyboard feedback, hiding and lifecycle to one instance. It does not mutate component geometry, invent a new CSS class for hover cards, or display unrelated business-specific text.

Regression scenarios: fully visible brand/file name => no tooltip; constrained ellipsis name => delayed shared tooltip; explicit icon-only action => tooltip; collapsed sidebar => unchanged; text selection and click behavior => unchanged.


## Active native modal (2026-11-10)

Native `dialog.showModal()` **and** native Listbox/Combobox/Menu popovers are in the browser **top layer**; ordinary `z-index: 10000` cannot put a body-level tooltip above them. The same shared Tooltip therefore uses `popover="manual"` / `showPopover()` **for every hint** when the browser supports it, so the hint is promoted after the already-open popup. When a dialog is active the tooltip stays a descendant of that dialog; otherwise it is attached to `body`. The global text surface allows pointer interaction and native text selection, does not become an independently focusable overlay and retains the existing CSS skin. In browsers without Popover API the previous fixed-position/z-index fallback remains.

`Dialog` dispatches the lightweight DOM `pg:modal-change` notification on open and close. The Tooltip cancels pending timers and immediately removes stale hints; a background element is rejected while a modal is active. Shell ignores backdrop keyboard/pointer behavior while the native modal handles user input. Pointer hover delay is 140 ms, keyboard-focus delay 70 ms (previous legacy values were 500/250 ms); the text surface is anchored beside its target and does not follow the pointer. These timings apply globally, not as a special workspace-only override.

Verification: tooltip inside large Workspace Dialog is visible above the modal and has `:popover-open`; the `Вибрати всі` tooltip stays visibly above the open Listbox (`:popover-open`) instead of hiding behind it; hovering the inert background produces no hint; dismissing the dialog restores ordinary Shell tooltips. Reduced-motion behavior and existing truncated-text guards are unchanged. See `tests/e2e/workspace-dialog.spec.js` and `tooltip.spec.js`.

## Усунення надлишкових підказок (2026-11-27)

Глобальний Tooltip відкидає дублікати повністю видимого тексту навіть за legacy always, disabled/inert/hidden контролі та тригери з aria-haspopup, коли aria-expanded=true. Спостерігається лише поточна ціль, щоб при відкритті popup негайно прибрати вже показану підказку. Іконковий column filter з автоматичним hover-open використовує існуючу фабрику Button з tooltip:false, зберігаючи aria-label. Підказки справді обрізаного тексту, згорнутого Sidebar та неочевидних іконкових команд залишаються. Події pg:modal-change тепер також супроводжують відкриття/закриття внутрішнього підтвердження Workspace.


## Підказки лише за потреби — 2026-11-27

Звичайні хрестики закриття діалогів, очищення полів/пошуку, іконка видимості пароля, прості шеврони розгортання редактора та його навігації не потребують Tooltip. За замовчуванням `createIconButton({tooltip:false})`; `aria-label` не видаляється. Явно залишено Badge +N зі списком прихованих значень (не дублювання видимого тексту), контекстні іконки Shell, поточну тему, закріплення панелі, масовий вибір, пояснення `i`, команди форматування з гарячими клавішами або неочевидними символами, окремі операції збереження/видалення/оновлення запису та обрізаний текст. Підказки сегментів — тільки за обрізанням, без native title. Демо-дії з конкретним призначенням можуть явно підключати підказку. Новий icon button не повинен автоматично створювати її.

## Єдина поверхня підказки виправлення

`createTooltipSurface({doc,text,action})` створює ту саму `.pg-tooltip` для пасивної підказки (`div[role=tooltip]`) і явної дії (`button[type=button]`). Відмінність лише в семантиці та pointer-events; фон, текст, шрифт, padding, radius, shadow і motion спільні. Corrections використовує цю фабрику і positionPopup для прив’язки до Range Badge, не `pg-button--pill` і не власний skin. Дія лишається доступною через Alt+ArrowDown/Enter/Escape та touch.

Глобальний `createLinkGroup()` споживає `createTooltipSurface()` з інтерактивним вмістом (role=dialog, `data-pg-tooltip-interactive`). Та сама палітра, шрифт, тінь і радіус; інтерактивність і scroll дозволені лише цій явно позначеній поверхні. Пасивний Tooltip залишається незмінним. Власник Link керує фокусом, наведенням і життєвим циклом. Див. [Link](link.md).

## Глобальне виділення й копіювання (2026-12-04)

Відповідно до вимоги власника та [WCAG 2.2 SC 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html), спільний `initTooltips()` показує закріплену біля цілі текстову підказку. Вона не рухається за курсором; 300 ms дають перейти через проміжок. Наведення на підказку або ціль скасовує закриття. Нативне виділення мишею та Ctrl/Cmd+C доступні без заміни текстових вузлів при незмінному тексті. Виділення доступне під час наведення або активного перетягування миші; завершене виділення не фіксує підказку. Після виходу курсора з обох поверхонь підказка закривається за наявні 300 ms без повторного запуску таймера при русі поза ними. Вихід за межі документа, blur або pointercancel прибирають її одразу; Escape, зовнішнє натискання, scroll та втрата актуальності також закривають. Перевіряти hit-testing на pointermove, щоб не залежати від застарілого :hover топ-шару. Прокручування самої підказки дозволено. Звичайні правила clipped/always, семантика role=tooltip і кольори збережені. Для всіх сторінок; окремі feature-обробники заборонені.
