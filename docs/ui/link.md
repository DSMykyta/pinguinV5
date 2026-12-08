# Link — спільний візуал посилань

## Дослідження (2026-11-28)

- Pinguin Next: foundation скидав колір і підкреслення для всіх anchor; Rich Text Editor окремо повертав бренд і підкреслення. Aside мав локальну геометрію 42px та hover; Sidebar використовує власну навігаційну семантику та shared Button.
- Legacy: у `GPT CSS/TextLink-hyfuyd7n.css` є референсний TextLink з inline-flex, wrap, focus ring і різними underline-режимами. Це архівний зразок, не активний власник Pinguin Next. У foundation legacy немає окремого links.css. Не копіюємо хешовані класи чи сторонні змінні.
- [GOV.UK Links](https://design-system.service.gov.uk/styles/links/) — підкреслення в тексті, посилений hover, focus; visited можна не відрізняти в динамічній адміністративній панелі.
- [Fluent 2 Link](https://fluent2.microsoft.design/components/web/react/core/link/usage) — для inline-посилань підкреслення вже у спокої, в інших контекстах на hover/focus/pressed.
- [USWDS Link](https://designsystem.digital.gov/components/link/) — зрозуміле призначення тексту, явне повідомлення про відкриття нової вкладки.
- [WCAG F73](https://www.w3.org/WAI/WCAG22/Techniques/failures/F73) — не покладатися тільки на колір для розпізнавання посилань у тексті. [Primer](https://primer.style/accessibility/design-guidance/links-and-buttons/) — link веде до ресурсу, button виконує дію.

## Рішення

Один CSS-власник: `src/ui/link/link.css`. За референсом власника від 2026-11-28 звичайний текст успадковує колір оточення і має крапкове підкреслення ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-decoration-style)). Hover/focus — secondary: контрастний `--pg-tone-secondary-solid` для тексту і `--pg-tone-secondary-base` для крапок. Active зберігає крапковий стиль. Row зберігає геометрію aside, крапки на текстовій мітці, hover-підкладку і secondary-soft при натисканні. Для зовнішнього переходу або нової вкладки фабрика використовує наявний Material Symbol `arrow-up`, повернутий на 45°, без рамки. SVG 1em × 1em, vertical-align: middle, у рядку — flex align-items: center. Стрілка успадковує колір тексту. Нативний focus ring foundation і reduced motion збережено. Нових токенів, іконок та залежностей немає.

## API

- Нативний `<a href="...">Назва</a>` без CSS-класу або з `class="pg-link"` — inline-вигляд. Anchor без href не є посиланням.
- `createLink({ label, href, variant = 'inline', icon, newTab = false })` повертає HTMLAnchorElement. `variant: 'row'` — контекстний рядок, опційна провідна іконка. `newTab: true` — target, rel, іконка і повідомлення для скринридера. Не підміняє нативну навігацію, контекстне меню, Ctrl+click чи Enter.
- `externalLinkHint` — провайдер для спільного Tooltip, підключений у main. Для зовнішніх HTTP(S) адрес іншого origin (включно з нативними anchor редактора) показує повний URL при hover або клавіатурному фокусі. Внутрішні посилання не отримують URL-підказки. Escape закриває підказку; успадковано чинну поведінку Tooltip. Це текстова підказка, без інтерактивних кнопок, favicon або мережевих запитів. Стрілка належить DOM фабрики; сирий HTML редактора не декорується службовими SVG, щоб зберегти чистий експорт.
- URL дозволені http/https, mailto, tel, відносні адреси та фрагменти; недопустимі схеми відхиляються. Текст задається textContent. Редактор зберігає власний HTML sanitizer, не додає службові класи в експорт.
- Sidebar та інші спеціалізовані навігаційні контроли з власними класами не перефарбовуються. Для дії без переходу використовувати Button. Не створювати disabled anchor з фіктивним href; за відсутності ресурсу показувати текст.
- Демо: /tools → Елементи → Посилання. Aside споживає row; rich text і звичайний HTML споживають CSS напряму. Не імпортувати feature або Shell з Link.

## Перевірка

E2E: крапкове підкреслення, secondary hover без зміни геометрії, light/dark, keyboard focus, стрілка 1em, URL-підказка лише для зовнішнього переходу, нова вкладка та rel, row в aside, ізоляція Sidebar. Ручний огляд у браузері: довгі адреси/переноси, контраст на фактичних поверхнях, reduced motion. `npm run check`, `npm run test:e2e -- tests/e2e/link.spec.js`. Написаний тест не означає виконаний тест.

## Глобальні мультипосилання — createLinkGroup()

`createLinkGroup({links,label,signal})` — єдина фабрика компактної групи посилань у `src/ui/link/link.js`. `links: [{href,label?,group?}]`; label групи задає доступне ім’я тригера та підказки. Усі посилання, включно з одним, відкриваються чинною mini IconButton з Material Symbols Rounded `link`, secondary/soft; загальна кількість доступна в aria-label, без видимої цифри. Повний список відкривається при наведенні або натисканні; необов’язкові group і label дають секції й підписи джерел як у референсі власника. Адреси залишаються нативними anchor з новою вкладкою та rel. Використовується той самий TooltipSurface: темна підказка у світлій темі, чинний контрастний Tooltip у темній темі. Жодних нових кольорів або скіна.

Підказка закріплена біля тригера; курсор можна перемістити на будь-яке посилання (220 ms grace), не переслідуючи курсор. Enter відкриває з фокусом на першому посиланні, Escape повертає фокус; зовнішній клік, прокручування зовнішньої області, від'єднання/приховування та abort закривають. Нативний auto popover забезпечує взаємовиключення й top layer; звичайна URL-підказка не перекриває список. Демо: /tools → Елементи → Мультипосилання. Споживач: catalog-review → Джерела. Для нових груп використовувати цю фабрику без локального popover або стилю. E2E у link.spec.js та catalog-review.spec.js. Статус приймання OPEN до проходження браузерних перевірок.

**Уточнення 05.12.2026:** у LinkGroup видалено контекстне flex-рознесення тексту й індикатора. Inline Link у підказці використовує ту саму природну текстову геометрію та `margin-inline-start:0.2em`, що і всюди. Стрілка йде одразу після адреси незалежно від ширини підказки. Довгі адреси переносяться через чинний `overflow-wrap:anywhere`. Затверджений row-варіант Aside не змінено.

**Рішення власника 08.12.2026 — одиночний прямий перехід:** для одного URL, коли іконка є дією переходу (ID Еталону), використовувати існуючий mini IconButton `link`, secondary/soft, із синхронним відкриттям URL в новій вкладці та звичайним Tooltip з URL. Не вимагати другого кліку в LinkGroup. Контракт LinkGroup для груп і джерел, які потребують вибору/переліку, не змінюється.
