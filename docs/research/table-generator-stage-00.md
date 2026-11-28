# Етап 00 — базова поведінка та геометрія

Дата: 2026-11-29. Статус: **частково виконано**. Базовий work: 95da1e1aa9b264da5c05e979746a72b460710e97. Legacy: 718aad5d7a1524cff7162061ead766f46f3985b5. [Основний план](table-generator-migration.md).

## 1. Результат фактичної перевірки

- Прочитано відкриту локальну вкладку користувача `http://localhost:5173/tools` через доступ до текстового представлення браузера. Підтверджено наявність восьми вкладок: Таблиці, Макети даних, Медіатека, Елементи, Складні структури, Тексти, Переходи, Ефекти. У DOM «Таблиці» містять Test Toast, хвилясте завантаження, «Думання», «Вітання Pinguin V6». Контекст містить посилання «Генератор у legacy», «Правила компонентів», кнопку закріплення, FAB «Відкрити швидкі дії». Це підтверджує структуру DOM, не видимість прихованих панелей, розміри чи фактичний HEAD локальної копії.
- У середовищі виконання є Node 22.16.0, npm 10.9.2, Chromium. Спроба `git ls-remote` для двох гілок завершилася `Could not resolve host: github.com`. Репозиторій доступний через GitHub connector, але не як локальний checkout. Browser connector має лише читання відкритої вкладки. Legacy у браузері не відкрито, скриншоти не створено, повний npm/Playwright не запускався.
- Виконані оригінальні тіла функцій legacy HTML/BR builder, перевірки порції і Magic parser у незалежному JS harness. Імпорти/експорти адаптовані для ізоляції, DOM рядків замінено контрольним mock, активні плагіни Magic передано явно відповідно до gm-main. Не запускалися сам app, event handlers, storage, clipboard, drag, hints UI. Отримано 7 сценаріїв експорту (HTML, BR і блокування) та 6 сценаріїв парсера. [Машиночитані зафіксовані результати](fixtures/table-generator-legacy.json).
- Один export fixture містить перші два рядки HTML, наданого користувачем 26.11.2026: «Харчова цінність / 1 вегакапсула», «Фірмова рослинна суміш / 400 мг». Це уривок, а не повна етикетка; решта сценаріїв синтетичні, не товарні дані. Складні реальні етикетки ще додати, не підміняти вигаданими значеннями.

## 2. Висновки з fixtures

| Сценарій | Спостережений результат legacy | Вимога work |
| --- | --- | --- |
| user-composition-excerpt | HTML з th/strong для порції, th для суміші; BR обидва рядки жирні, назву харчової цінності прибрано | Зберегти |
| missing-serving | Перевірка блокує, хоча низькорівневий HTML builder повертає рядок | Валідація перед copy/insert |
| template-zero-and-empty | Шаблонний 0 збережено; порожній шаблон пропущено; звичайний текст без кількості залишено | Зберегти |
| separators-and-heading | HTML не створює порожніх таблиць; h3 поза table; BR зберігає кожен separator | Зберегти |
| row-layout-and-format | colspan2 має пріоритет над single; автоматичні em у дужках можуть вкладатися; BR ігнорує italic; newline буквальний; MSM заміна; 1,250 → 1.250 | Зафіксовано; неоднозначні випадки не змінювати мовчки |
| escaping-defect | Символи <, >, & не екрануються | Виправити у work; fixture не є вимогою копіювати небезпечний результат |
| ingredients-only | Без заголовка харчової цінності експорт дозволено | Зберегти |
| serving-ua, tsv-dv | Порція виділяється, створюється RU заголовок, окрема колонка % видаляється, блок інгредієнтів відокремлено | Зберегти поточну семантику, мову окремо погодити |
| units | ALU, HUT/mg, RAE, альтернативне IU, CFU, kcal/kJ, калорії без одиниці розпізнаються | Зберегти |
| orphan-and-unparsed | Значення на наступному рядку приєднується; невідомий текст залишається | Зберегти |
| no-normalization | Назви та порядок залишаються введеними | Обов'язково зберегти |
| ambiguity | Magic перетворює 1,250 на 1250, тоді як exporter на 1.250; < і > збережено | Не домислювати кількість, окреме правило для неоднозначної коми |

**Уточнення:** [gm-main](https://github.com/DSMykyta/pinguinV5/blob/718aad5d7a1524cff7162061ead766f46f3985b5/js/generators/generator-magic/gm-main.js) має прямий коментар, що нормалізацію вимкнено навмисно через небажану зміну назв та порядку. Не підключати її при міграції. Фікстури — спостережені legacy-результати, а не повний контракт V6; відмінності через виправлення безпеки та точності мають окремо тестуватися.

## 3. Перевірені точки UI

### Reset та Preview

- [charm-refresh](https://github.com/DSMykyta/pinguinV5/blob/legacy/js/components/charms/charm-refresh.js): атрибут refresh створює кнопку «Оновити» у групі section-header; подія charm:refresh запускає gt-reset. Отже, відтворення — штатна контекстна дія header, не жест і не нова панель. Саме очищення документа реалізується на етапі 07.
- Перевірено index.html, aside-table, preview-modal-table, gt-event-handler, layout-plugin-aside-loader, layout-plugin-context, modal-core, products-crud-table-generator, product-edit. У цих джерелах не знайдено trigger для preview-modal-table. Є тільки обробник modal-opened з previewTarget та шаблон, а «Склад»/«1 порція» безпосередньо копіюють. Не вводити окремий Preview UI до підтвердження реального шляху. Це обмежений статичний пошук, не доказ відсутності тригера в усьому репозиторії.

### Aside / FAB

- [aside.js](https://github.com/DSMykyta/pinguinV5/blob/work/src/shell/aside/aside.js): controls — один HTMLElement; заголовок, pin, list, controlsHost уже належать Shell. [aside.css](https://github.com/DSMykyta/pinguinV5/blob/work/src/shell/aside/aside.css) має одну прокрутку, max-height 420px із обмеженням висотою viewport, 302px максимальну ширину popover, padding controls 12/10/20px. Не переробляти оболонку. Для коротких груп використати composition з двома відкритими details/summary, якщо наявний UI не має готового disclosure. Окремі fixed/scroll/footer внутрішні зони legacy не копіювати без реальної потреби; перевірити вузьку висоту.
- [fab.js](https://github.com/DSMykyta/pinguinV5/blob/work/src/shell/aside/fab.js): current trigger завжди викликає setOpen, context підтримує links або fabActions.items/onSelect; прямий action відсутній. У legacy FAB відразу відкриває Magic modal. Пропозиція до погодження: мінімальний direct action (label, icon, callback) у тому самому createAsideFab, збереження чинного trigger та геометрії, відновлення menu mode при зміні вкладки. Не використовувати новий FAB чи заміну shell CSS. Поки контракт не прийнято, не активувати непрацюючу дію.

### Іконки

Перевірено actual keys у [material-symbols.js](https://github.com/DSMykyta/pinguinV5/blob/work/src/ui/icon/material-symbols.js). createIcon кидає помилку на невідомому ключі.

| Legacy | Наявний work key / наступний крок |
| --- | --- |
| code, refresh | code, refresh |
| add, tune, close, warning | plus, sliders, x, triangle-alert (наявні відповідні семантичні символи) |
| format_bold, format_italic, format_h3, chevron_right | format-bold, format-italic, format-h3, chevron-right |
| notes | file-text — можливий наявний семантичний аналог, точний glyph перевірити |
| expand_all | swap-vert — можливий аналог, не затверджена заміна |
| rectangle, science, call_split, nutrition, local_pharmacy, pill, auto_fix_high, fit_page, crop_portrait, post_add | точні ключі відсутні; спочатку звірити наявні аналоги; якщо необхідні, додати офіційні Material Symbols Rounded в існуючий registry, без окремого SVG/CSS |

### Поля та рядки

- createInput має labelPresentation sr-only, onInput, leading/trailing і текстовий input; createFieldFrame допускає hidden label, але embedded обмежено кнопкою без аксесуарів. createSplitInput поєднує Select + Input, не два текстові поля. Тому не використовувати його примусово і не обходити shared Field локальним скіном. На етапі 01 визначити спосіб структурної композиції та потрібний мінімальний shared API для двох текстових клітинок. Видимі labels у формах лишаються як затверджено.
- Legacy Sortable config: handle .btn-icon.drag, animation 150ms; на етапі 04 зберегти незалежність drag від вводу, не переносити глобальну Sortable без перевірки.

## 4. Браузерна матриця — ще не виконана

На окремих checkout і портах, без зміни гілок основного робочого дерева, відтворити: перший рядок; hover/focus/меню рядка; усі типи та layout; textarea; reorder; обидві групи aside; Magic modal; refresh; copy; реальний Preview, якщо знайдеться. Work: записати координати header/tabs/main/aside, межі видимості, overlay/pinned, desktop 1440x900, narrow 1024x768, mobile 390x844, light/dark, keyboard/reduced-motion. Розміри viewport — пропоновані контрольні значення, не виміряні розміри користувача. Не вважати DOM snapshot скриншотом.

## 5. Стан переходу

- [x] Відкрито актуальний план та джерела двох гілок.
- [x] Прочитано DOM чинної локальної вкладки work.
- [x] Перевірено прив'язки reset/preview, контракти aside/FAB, поля та ключі іконок.
- [x] Виконано 13 ізольованих контрольних сценаріїв, зафіксовано результати.
- [ ] Окремі локальні checkout, реальний запуск legacy, скриншоти та порівняння геометрії.
- [ ] Повні етикетки користувача і браузерні сценарії.
- [ ] Прийняття візуального baseline / явне відкладення невиконаної браузерної частини.

Код сайту не змінено. Етап 01 не розпочато. Візуальне приймання перенести тільки за рішенням власника; не позначати етап 00 повністю виконаним без браузера.
