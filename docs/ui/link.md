# Link — спільний візуал посилань

## Дослідження (2026-11-28)

- Pinguin Next: foundation скидав колір і підкреслення для всіх anchor; Rich Text Editor окремо повертав бренд і підкреслення. Aside мав локальну геометрію 42px та hover; Sidebar використовує власну навігаційну семантику та shared Button.
- Legacy: у `GPT CSS/TextLink-hyfuyd7n.css` є референсний TextLink з inline-flex, wrap, focus ring і різними underline-режимами. Це архівний зразок, не активний власник Pinguin Next. У foundation legacy немає окремого links.css. Не копіюємо хешовані класи чи сторонні змінні.
- [GOV.UK Links](https://design-system.service.gov.uk/styles/links/) — підкреслення в тексті, посилений hover, focus; visited можна не відрізняти в динамічній адміністративній панелі.
- [Fluent 2 Link](https://fluent2.microsoft.design/components/web/react/core/link/usage) — для inline-посилань підкреслення вже у спокої, в інших контекстах на hover/focus/pressed.
- [USWDS Link](https://designsystem.digital.gov/components/link/) — зрозуміле призначення тексту, явне повідомлення про відкриття нової вкладки.
- [WCAG F73](https://www.w3.org/WAI/WCAG22/Techniques/failures/F73) — не покладатися тільки на колір для розпізнавання посилань у тексті. [Primer](https://primer.style/accessibility/design-guidance/links-and-buttons/) — link веде до ресурсу, button виконує дію.

## Рішення

Один CSS-власник: `src/ui/link/link.css`. Використовує бренд `--pg-color-accent` (#113855 / #7bbad4), focus, hover та motion tokens. Немає нових кольорів чи залежностей. Текстові посилання завжди підкреслені; hover/focus змінює товщину лінії та колір без зміни розміру тексту. Active має виразніше підкреслення. Visited має той самий вигляд: робочі дані можуть змінюватися. Row зберігає геометрію aside, має hover-підкладку, underline при hover/focus і активний accent-soft. Нова вкладка — спільний Material Symbols `external-link` та повідомлення в доступному імені. Нативний focus ring foundation і reduced motion збережено.

## API

- Нативний `<a href="...">Назва</a>` без CSS-класу або з `class="pg-link"` — inline-вигляд. Anchor без href не є посиланням.
- `createLink({ label, href, variant = 'inline', icon, newTab = false })` повертає HTMLAnchorElement. `variant: 'row'` — контекстний рядок, опційна провідна іконка. `newTab: true` — target, rel, іконка і повідомлення для скринридера. Не підміняє нативну навігацію, контекстне меню, Ctrl+click чи Enter.
- URL дозволені http/https, mailto, tel, відносні адреси та фрагменти; недопустимі схеми відхиляються. Текст задається textContent. Редактор зберігає власний HTML sanitizer, не додає службові класи в експорт.
- Sidebar та інші спеціалізовані навігаційні контроли з власними класами не перефарбовуються. Для дії без переходу використовувати Button. Не створювати disabled anchor з фіктивним href; за відсутності ресурсу показувати текст.
- Демо: /tools → Елементи → Посилання. Aside споживає row; rich text і звичайний HTML споживають CSS напряму. Не імпортувати feature або Shell з Link.

## Перевірка

E2E: inline underline, hover без зміни геометрії, light/dark, keyboard focus, нова вкладка та rel, row в aside, ізоляція Sidebar. Ручний огляд у браузері: довгі адреси/переноси, контраст на фактичних поверхнях, reduced motion. `npm run check`, `npm run test:e2e -- tests/e2e/link.spec.js`. Написаний тест не означає виконаний тест.
