# Badge — спільний пасивний індикатор

## Дослідження 2026-11-28

- [Material 3](https://m3.material.io/components/badges/overview), [специфікація](https://www.getbook.com/en/book/material-design-3/components/badges/specs): Dot 6dp, Numeric 16dp, капсула для кількох цифр, накладення на іконку.
- [MUI Badge](https://mui.com/material-ui/react-badge/): нуль прихований за замовчуванням, showZero для значущого нуля, max та + для переповнення, доступне ім'я власника.
- [Adobe Spectrum](https://spectrum.adobe.com/page/badge/): пасивна текстова мітка для важливого статусу, без імітації кнопки.
- Legacy: css/components/feedback/badge.css (32px badge, hover/active scale), counter.css (нейтральний текстовий лічильник), js/components/table/table-badges.js (статуси та severity). У V6 статус бренду мав окремий CSS 23px, success-soft; інші статуси нейтральні. Переносимо цей точний вигляд до shared Text. Legacy hover/active для пасивної мітки не копіюємо.
- SelectionActions та Pagination повідомляють ширший текст («вибрано», «показано»), Listbox chips є інтерактивними. Вони не є overlay Badge та не мігрують.

## Контракт

`createBadge({ variant = 'numeric', value, max = 99, showZero = false, tone, appearance, anchor = null, label = '', decorative = false, wrap = false, action = false })` повертає `{ element, badge, setValue(), getValue() }`.

- Dot: boolean, 6×6px, true/false показує/ховає. Потрібний label або decorative.
- Numeric: безпечне невід'ємне ціле число, 16px у висоту, 1 цифра — коло, кілька — капсула, 100 → 99+ (max налаштовується); нуль прихований, якщо showZero=false. Справжнє число зберігається і доступне AT. formatBadgeCount — чиста функція, відхиляє дроби, від'ємні й небезпечні числа.
- Text: короткий рядок, 23px мінімальної висоти, порожня мітка прихована. Зберігає геометрію і кольори попередніх статусів бренду.
- tone: neutral / main / secondary / tertiary / danger / warning / success / info. appearance: solid / soft. За замовчуванням Dot/Numeric danger-solid (сповіщення), Text neutral-soft. Повідомлення про кількість без помилки може бути secondary-solid за рішенням власника.
- anchor: DOM-елемент, який буде переміщено у відносний контейнер; Badge накладається у верхньому кінці (логічні властивості для RTL), не збільшує його layout та не перехоплює натискання. Власник має забезпечити місце й не обрізати overflow. Для вже створеної кнопки можна обгорнути її цілком або передати її звичайну іконку перед монтуванням; не замінювати внутрішню іконку спеціальних Button-варіантів, що залежать від прямих дочірніх селекторів.
- Для інтерактивної кнопки власник задає актуальний aria-label з повним числом і decorative=true на Badge, щоб уникнути дублювання. Окремий Numeric має role=status та доступне повне число; Dot — role=img і зрозумілий label. Без tab stop.
- При зміні видимого Dot/Numeric короткий scale/opacity на чинних motion tokens, не анімуємо геометрію власника. Reduced motion вимикає анімацію. Нуль ховається одразу. Text не анімується.
- Демо: /tools → Елементи → Badge. Реальні споживачі Text: таблиця і плитки «Макети даних». Нових npm-залежностей немає.

## Перевірка

Node test: формат чисел, межі. Playwright: zero, 99+, коло/капсула, розмір anchor, aria, semantic tones, reduced motion, сумісність status. Запуск: npm run check; npm run test:e2e -- tests/e2e/badge.spec.js tests/e2e/semantic-colors.spec.js. Браузерний огляд потрібен окремо.

## Split Badge (2026-11-28)

[Shields.io Static Badge](https://shields.io/badges/) демонструє пару label/value з незалежним кольором частин. У Pinguin використовуємо власну геометрію Split Button: 2px між частинами, зовнішні повні радіуси, внутрішні 4px. Обидві частини — існуючий Text Badge (23px), без нових кольорів, кнопок чи механізмів.

`createSplitBadge({start:{value,tone,appearance},end:{value,tone,appearance},label,decorative})` повертає `{element,getValue,setValue}`. Значення — непорожній рядок або скінченне число; setValue({start,end}) перевіряє обидва значення до оновлення. Початок за замовчуванням neutral-soft, кінець secondary-solid. Кольори та appearance незалежні; label необов'язковий, decorative приховує від AT. Не інтерактивний, без tab stop, hover-ефектів чи меню. Для дій використовувати Button.

Демо: Інструменти → Елементи → Badge → Split Badge: ID/20954, UA/RU, Залишок/24. Окремі звичайні Badge залишаються незмінними.

`createBadge({variant:'text',wrap:true,...})` — опційне перенесення довгих підписів у вузькій групі. Правило належить Badge; викликач визначає тільки геометрію групи. E-добавки використовують цю опцію без локального стилю Badge.

## Підкладка словникової помилки (2026-11-30)

Corrections повторно використовує справжній декоративний Text Badge `danger/soft` як підкладку за Range, без тексту всередині декоративного DOM. Розмір розраховується з реального текстового діапазону та штатних padding/min-block-size Badge; колір самого editable-тексту — `--pg-tone-danger-on-soft`. Жодного нового skin, варіанта Badge або нейтральної рамки. Дія виправлення — native button зі спільною поверхнею Tooltip, не інтерактивний Badge. [Контракт](table-generator.md).

Окремий Text Badge може бути дією через `createBadge({ variant: 'text', action: true })`. Він лишається тим самим бейджем, отримує нативний фокус і клік, без додаткового Button-оформлення. Звичайні, накладені й декоративні бейджі залишаються пасивними.

`createBadgeSummary({values,label,tone='secondary',appearance='soft'})` повертає один Text Badge першого значення та, за потреби, Text Badge `+N` з повним переліком у штатному Tooltip при наведенні або фокусі. Це винесена без зміни вигляду логіка E-добавок; також використовується для XML-ідентифікаторів catalog-review. Власник визначає розташування групи. Порожній масив не створює контролів.

Глобальне правило: для компактних масивів у таблицях і read-only представленнях `createBadgeSummary()` є обов'язковим спільним API. Бейджі вирівнюються біля лівого краю, Tooltip повного переліку підтримує виділення і копіювання. Демо: Інструменти → Елементи → Badge Summary. Не копіювати логіку `+N` у feature. Редаговані chips і навмисно повні списки зберігають семантику.
