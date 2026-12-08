# Pinguin V6 — підготовка релізу (OPEN)

## Межа релізу

Production збирається через існуючий `npm run build`. Залишено робочі маршрути `/instruments`, `/text-editor`, `/brands`, `/images`, `/glossary` (останній пункт меню, три глосарії). `/instruments` має назву «Таблиці» та тільки генератор. `/tools` (усі демонстраційні вкладки) і `/login-demo` прибрано з релізного bundle. За рішенням власника 08.12.2026 `/catalog-review` включено до production із серверною авторизацією та записом лише audit. `npm run dev` і `npm run build:work` зберігають робочу поведінку. Звичайний Vercel Preview гілки work також зберігає демо.

Для окремого Vercel Preview-приймання production-режиму використати серверну змінну `PG_RELEASE_MODE=release` лише для цільового Preview. Ідентифікувати deployment за SHA. Не змінювати налаштування або деплоїти вручну до окремого етапу приймання.

## Авторизація

Підключено погоджену форму V6 (ті самі Input, PasswordInput, Button та CloudGradient), без нового UI-скіну. На старті Production перевіряє серверну сесію: форма входу монтується без Shell, шапки, меню, footer і заголовка сторінки, лише форма з CloudGradient. Робочий Shell монтується тільки після успіху. Прямі адреси, reload, відновлення сесії, вихід є окремими сценаріями.

Джерело акаунтів — чинна закрита книга Users Database, змінна `SPREADSHEET_ID_USERS`, bcrypt-хеші й ролі admin/editor/viewer як у V5. Схема прочитана за назвами колонок через спільний resolver, не за позицією. 04.12.2026 додано відсутні заголовки O1:S1 у чинному Users, які відповідали вже наявним даним V5: status, updated_at, updated_by, password_changed_at, auth_version. Значень акаунтів не змінено. Рядок примітки без ID, username та password_hash не є акаунтом. Старі записи з порожніми status/auth_version сумісні з чинною логікою V5 (active/1).

`/api/auth`: login, verify (включно з refresh), logout. Підписані JWT HS256 із чинним JWT_SECRET, окремий issuer/audience V6, Secure HttpOnly SameSite=Strict cookies, без паролів і токенів у localStorage. На кожному приватному запиті перевіряються поточна роль, статус і auth_version. Локальний rate limit подібний до V5, обмежений інстансом serverless. Вихід очищає cookies; глобальна серверна ревокація усіх сесій потребує зміни auth_version. Адмінування акаунтів, оновлення профілю й запис last_login із V5 не перенесені цим кроком.

`/api/glossary`, `/api/sheets-read` використовують спільний авторизований Sheets transport і allowlist; Users/Price/Tasks не доступні через ці операції. У production немає прямого public CSV fallback. Hosted writer підключено до наявного createGlossaryWriter: POST тільки для admin/editor, same-origin JSON, обмеження тіла та явний GLOSSARY_WRITE_ENABLED=1. Прапорець Vercel ще не ввімкнено. До ввімкнення — перевірка live запису на тестовому записі, обмеження загального доступу за рішенням власника та захист від конкурентних serverless-записів (чинна черга writer є per-instance).

## Перевірки та блокери

- `npm run check`: конвенції, шапки, іконки, модульні й integration тести, збірка.
- `npm run test:release`: реальна production-збірка у Chromium, тестові HTTP-сесії, перевірка відсутності демо-чанків та public fallback. Серверний auth тестується окремо з тестовим bcrypt-хешем, JWT і підставним Google transport.
- `npm run test:e2e`: звичайні робочі UI-сценарії.
- Vercel project pinguin-v5: JWT_SECRET, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, SPREADSHEET_ID_USERS існують у Production/Preview. SPREADSHEET_ID_TRANSLATIONS додано в існуючому проєкті для Preview, Production і Development; саме налаштування не замінило V5. Чинному Vercel Service Account надано прямий Editor-доступ до книги Глосарій. За рішенням власника загальний доступ книги змінено на reader, прямий Editor Service Account і власник збережені; схема як у legacy. Перевірені дозволи Drive після зміни. Реальний вхід, refresh/logout, ролі, всі погоджені реєстри і запис залишаються на прийманні. Не відкривати Users і не переключати спільний доступ книг до приймання. Деталі: [Sheets OPEN](sheets-access.md).
- **Рішення власника 04.12.2026: повна заміна V5 на V6.** Злиття гілок заборонено. Створити звичайний коміт із єдиним батьківським комітом актуального main і точним деревом актуального work. Перед публікацією звірити ідентичність tree SHA; оновлення main лише fast-forward після приймання. Історію V5 збережено в батьківському коміті, усі V5-only файли (включно з pinguin-ET) не входять до нового дерева main. PR #314 закрити, конфлікти merge не усувати. Перед публікацією зафіксувати попередній main SHA для rollback.
- **Статус OPEN:** створено окремий Vercel Preview коміту 2fc18c00, READY, GET / повертає 200; без сесії /api/sheets-read та /api/glossary повертають 401. URL: https://pinguin-v5-9myf6r0xq-dsmykytas-projects.vercel.app. Успішний реальний вхід і дані після нього ще не підтверджено. main, reserve, legacy і production deployment не змінено.

### Локальні результати

285/285 модульних та інтеграційних тестів і production build пройшли. Два release E2E пройшли у Chromium 158 із тестовими HTTP-відповідями. Звичайний work E2E (login-demo, navigation, shell, brands, catalog-review): 16/22; ті самі шість невдалих сценаріїв відтворені на c01246d7 без зміни коду (Brands timeout; Catalog Review tooltip; неоднозначний status у login-demo test; кореневий маршрут/таблиця; mobile focus; очікування legacy link FAB). Не трактувати як нові регресії або повне E2E-приймання.

### Підготовка запису

287/287 unit/integration і production build пройшли. Додано integration перевірку відмови для viewer, cross-origin, непідтвердженої сесії, вимкненого прапорця, невідомої операції та oversized body; успішний editor POST виконує справжній writer із підставним Google transport, зберігає стабільний E-код. Це не є live-прийманням.

## Рішення власника 05.12.2026 — паритет work/main

Обидві збірки запускають mountReleaseApp, реальний Users login, cookie-сесію і авторизовані Sheets API. RELEASE_MODE керує лише включенням демонстрацій та тимчасової приватної черги Catalog Review. Локальний Vite передає дозволені same-origin API до чинного production backend без локальних ключів. `ui-test` є окремим тестовим режимом, недоступним у build або Vercel; старі браузерні демо-тести використовують його. Збережено приватність черги Catalog Review.

## Рішення власника 08.12.2026 — локальний work без обов’язкового входу

Тільки `npm run dev` (Vite serve development, без VERCEL, loopback) монтує Shell без сесії. Доступні публічні читання з чинного allowlist. Приватні книги, Catalog Review API та запис у Google Sheets не отримують привілейованого локального principal; залишаються під чинною перевіркою сесії. Кабінет без підтвердженої сесії не показує профіль. `npm run build`, `build:work`, hosted preview і production зберігають обов’язкову авторизацію. Локальний режим не повинен публікуватися через мережу. Перевірка: CI production/work login, окремий браузерний сценарій npm run dev без login і перевірка недоступності Users.

## Рішення власника 08.12.2026 — реліз усіх актуальних змін work
Catalog Review включено до робочого production; demo залишаються виключеними. Hosted GET дозволено admin/editor/viewer, PUT тільки admin/editor; viewer read-only. Чинний Service Account, без зміни описів чи sharing. Точне дерево актуального work переноситься поверх main з історією rollback.
