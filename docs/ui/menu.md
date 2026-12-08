# Menu — actions, not value selection
Design contract · 2026-11-09. Reference: old MiniMax action/appearance example, but no Brands page or inline global selectors.

- Trigger is a native button with `aria-haspopup=menu`, expanded/controls. Popup is a `role=menu` containing native buttons with menuitem, menuitemcheckbox or menuitemradio semantics.
- Arrow keys, Home/End and type-to-select operate on non-disabled items; Enter/Space activate; Escape restores trigger focus; outside click dismisses. Focus is managed on items, not on a text input.
- Checkable menu entries are actions with checked state; their selection is not a replacement for native Select or Switch. Destructive actions use a clearly distinct label/style, not automatic irreversible operation.
- `createMenu({label,items,disabled?,align?,onSelect?})` returns `{element,trigger,open,close,destroy}`. Item type `action`, `navigation`, `check` or `radio` and `value,label,disabled,checked,danger`.
- Mount/destroy is local; floating menu has viewport-safe position with narrow mobile fallback. Do not hardcode page names.

## Композиція зі Split Button

`anchorGroup: true` прив'язує кореневу панель до всього контейнера Menu, враховує його ширину в межах спільного viewport-контракту. Повертається також `panel` для композиції. Опційний `icon` на action/navigation додає наявну Material-іконку перед текстом; check зберігає власну галочку. [Split Button](split-button.md) використовує цей контракт.

## Вкладені дії — підменю збоку (2026-11-11)

Це **розширення існуючого `createMenu()`**, не новий компонент. Джерело візуальної поведінки — наданий власником скриншот контекстного меню ChatGPT: наведення на рядок із стрілкою відкриває сусідню панель праворуч; біля правого краю екрана підменю автоматично відкривається ліворуч, не обрізається скрол-контейнером.

API:

```js
createMenu({
  label: 'Дії',
  items: [
    { label: 'Редагувати', value: 'edit' },
    { label: 'Плагіни', items: [
      { label: 'Open Notion page', value: 'open-notion' },
    ] },
  ],
  onSelect: (value, item, event) => { /* власник виконує реальну дію */ },
});
```

- Опційна властивість `items: [...] ` на окремому пункті робить його `menuitem` із `aria-haspopup="menu"`, `aria-expanded`, `aria-controls` та стрілкою (наявний `createIcon('chevron-right')` або еквівалентний Material Symbol). Сам пункт **не викликає `onSelect`**; викликає його лише кінцевий листок. Підтримуються кілька рівнів без нових інстанцій `Menu`.
- Mouse/pen: `pointerenter` відкриває підменю; короткий grace-period між рядком і вкладеною панеллю запобігає мерехтінню при переході через проміжок. Наведення на інший пункт закриває попереднє підменю. Touch: натискання відкриває дочірню панель. Порожні / disabled пункти не відкриваються.
- Keyboard: `Right` / `Enter` / `Space` на пункті з підменю відкривають його й фокусують перший доступний пункт; `Left` повертає до батьківського; `Escape` спершу закриває поточний підрівень, потім кореневе меню; `Up`, `Down`, `Home`, `End` діють **лише всередині поточного рівня**, `Tab` закриває весь ланцюг. Повернення фокусу кореневого меню — на trigger. Листкові check/danger/navigation зберігають поточний контракт.
- Позиціонування належить **лише** `positionPopup()`, який отримує опційне `placement: 'inline'`, із viewport clamp/flip та maxHeight. [CSS Anchor Positioning](anchor-positioning.md) є основним шляхом для звичайних popover; старий clamp/flip зберігається як резерв. Використовується той самий Popover Top Layer (`popover="manual"`), а не новий popup manager, вручну задана ширина чи залежність від Shell.
- Одна інстанція `createMenu()`: один `AbortController`, один зовнішній click / resize / scroll-dismiss життєвий цикл; усі відкриті підменю закриваються при виборі листка, закритті кореня й destroy. Стилі лише в `menu.css` із поточними border/shadow/tokens/button skin; у демо — лише приклад використання, без копій CSS.
- Не створюємо реальний Notion-конектор із тестового пункту: у `/tools` приклад тільки показує вибрану дію. Реальні інтеграції належать feature-власнику.

Критерії: open on hover, stable traversal between panels, mouse switch, touch click, keyboard hierarchy, close outside, Escape, long labels, viewport flip, nested items, independent existing row action menus, popup scrolling, cleanup. Браузерні тести потрібні перед production-висновком.

Джерела: [WAI-ARIA Menu and Menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/), [Radix Dropdown Menu SubTrigger/SubContent](https://www.radix-ui.com/primitives/docs/components/dropdown-menu), [MDN Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API).


## Фокус і наведення

Автоматичний фокус першого пункту під час відкриття зберігається для клавіатурної навігації. Спільний `pg-button--list-item` підсвічується лише через `:hover` або `:focus-visible`, а не через будь-який `:focus`. Після відкриття мишею пункт без наведення не виглядає активним. Клавіатурний фокус залишається видимим. Галочка відображає checked-стан незалежно від фокусу та hover.

## Взаємовиключні параметри контекстного меню

`type: 'radio', checked: boolean` — група взаємовиключних команд одного рівня Menu. Нативний role menuitemradio, aria-checked та наявна trailing checkmark. Вибір встановлює рівно один checked, повторний вибір не знімає галочку. Початково дозволено нуль або один вибраний, більше одного — помилка контракту. Звичайні check-пункти залишаються незалежними, окремі підменю мають власні групи. Hover/focus не змінюють вибір. Для звичайних form fields лишається Select. Стилі галочки спільні в button.css.

`setItemDisabled(value, disabled)` — змінює доступність кореневого пункту за його value без перебудови Menu або втрати checked. Оновлює і DOM, і внутрішній запис; повертає false для невідомого value.

## Композиційні секції

Опційні `sections: HTMLElement[]` додають нативні керування після списку команд у тому самому popup з горизонтальними розділювачами. Роль menu залишається на списку, групи і радіоперемикачі зберігають власну семантику. Escape закриває, Tab переходить з команд до секцій, зовнішній focus/click закриває панель. `preferredWidth` задає бажану ширину, positionPopup обмежує viewport. Власник секцій відповідає за їхній lifecycle. `setCheckedRadio(value|null)` синхронізує checked кореневої radio-групи, null знімає позначку.

`sectionDividers: false` прибирає горизонтальні лінії між композиційними секціями, не змінюючи їхнього порядку, клавіатурної навігації або інших меню. За замовчуванням розділювачі лишаються.

Композиційна секція `.pg-menu__section-row` розміщує незалежні контроли поруч, з токеном проміжку та перенесенням при нестачі ширини. Прямі fit-контроли меню центровані. Шкіри та поведінка дочірніх компонентів незмінні.

**Режим налаштувань рядка:** `interaction: 'settings'` залишає popup відкритим під час зміни типу, форматування, режиму та вставлення рядків. Після вставлення фокус не переводиться до нового рядка, щоб дозволити серію дій. На mouse/pen вихід за межі тригера й панелі запускає 220ms grace, повернення скасовує закриття; натискання та клавіатурна взаємодія захищені. Зовнішнє натискання, Escape, реальний зовнішній фокус та scroll закривають панель. Поверхня використовує той самий `pg-popup-surface`/`data-pg-popup-motion`/`inert`, що й фільтри CollectionView, без дублювання анімації. Звичайні action menu зберігають чинне закриття після вибору.

Опційний `heading: string` — пасивний текст над списком команд із чинним розділювачем та композиційною секцією Menu. Не є командою, не входить до keyboard traversal; текст вставляється через textContent. Кабінет використовує display_name із підтвердженої сесії (fallback username). Без окремого CSS.

`headingAccessory` приймає штатний DOM-компонент, наприклад Badge; `setHeading()` змінює тільки пасивний текст заголовка, зберігаючи меню і життєвий цикл. Без окремого CSS.
