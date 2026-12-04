# Pinguin V6 — робочий кабінет і зовнішні дані

Дата аудиту: 2026-11-29. Гілка work. Початок інтеграції; це не оголошення готової авторизації чи міграції.

## Перевірені джерела

Зіставлено конфігурації main/legacy з метаданими п'яти живих книг Google Sheets (37 аркушів). Дані та доступи не змінювалися. Назви книг відрізняються від історичних коментарів у коді. Інвентаризація не означає, що всі аркуші необхідні для V6.

| Логічна книга | Фактична назва | Аркуші |
| --- | --- | --- |
| main | Співставлення | Banned, Brands, BrandLines, Glossary, Mapper_Marketplaces, Mapper_Categories, Mapper_Characteristics, Mapper_Options, Mapper_MP_Categories, Mapper_MP_Characteristics, Mapper_MP_Options, Mapper_Map_Categories, Mapper_Map_Characteristics, Mapper_Map_Options, Характеристики, Аркуш26, АЛО КАТЕГОРІЇ! |
| products | Продуктові дані | Products, ProductVariants, ProductGroups, RedirectTarget, Banners, Blog |
| texts | ТЕксти | mogutaBADTexts, mogutaexts, property, blog_export, text-SM, text-FS, etalon-nameFormed, Glossary |
| price | Прайс | Price |
| users/tasks | Users Database | Users, Roles, PermissionsCatalog, RolePermissions, Tasks |

Джерела: main/legacy `js/config/spreadsheet-config.js`, `server/utils/google-sheets.js`, `server/utils/sheet-security.js`, `server/accounts.js`, `server/access-policy.js`, `api/auth/index.js`, `api/sheets/index.js`. Чинні правила словників: [sheets-rule-integration.md](sheets-rule-integration.md).

## Межі та порядок інтеграції

- Один серверний транспорт Google, конфігурація книг через environment variables (наявні імена main), без ключів у Vite bundle. Невідоме джерело не підміняється main. Реєстр відокремлює каталог від allowlist операцій. Не відкривати загальний proxy для довільних A1 ranges, CSV gid чи spreadsheet IDs.
- Окремі серверні домени accounts, permissions та tasks навіть у спільній фізичній книзі. Legacy має admin/editor/viewer; у живій книзі є Roles, PermissionsCatalog, RolePermissions. Семантику ролей, паролів і сесій перевірити до перенесення. Ніколи не віддавати хеші паролів клієнту, не створювати demo login як справжній вхід.
- Адаптери доменів: brands, glossary, banned, products, variants, groups, mappings, texts, price, tasks, banners, blog, redirects. Додаткові аркуші — інвентаризовані, але не дозволені до читання без перевірки схеми та призначення. Glossary у texts не прирівнювати до Glossary у main.
- Нормалізація, переклад, аналіз термінів і перевірки — незалежні сервіси, що приймають валідовані дані. Переклад із глосарію відділити від зовнішнього провайдера; не надсилати весь документ для словникового пошуку. Не переносити legacy UI або статичні словники замість інтеграції.
- Для Banned/Glossary: bounded reads, header validation, stable IDs, deduplication, versioned snapshot, freshness, явні категорії. Числові формули та пороги залишаються тестованою логікою. Деталі — чинний документ правил.
- Етапи: (1) приховати демо без видалення; каталог і серверний read adapter; (2) service account та реальна сесія, серверні перевірки дозволів; (3) словникові адаптери й кеш, нормалізація/переклад/підсвічування у генераторі; (4) доменні колекції на спільному CollectionView; (5) контрольовані записи по stable ID, конкурентне редагування, журнал змін, інтеграційні тести.
- Кабінет використовує чинні Shell, Page Registry, CollectionView, Pagination, Tabs, Dialog, Input, FAB. Не створювати дублікати, не реєструвати порожні сторінки. /instruments залишається робочою стартовою сторінкою. /tools і /login-demo доступні за прямою адресою для розробки й E2E, але не в меню.

## Серверний контракт цього етапу

`server/integrations/sheet-sources.js` — каталог перевірених книг/аркушів і двох початкових операцій читання (Banned, Glossary). `server/integrations/sheets-reader.js` — Google REST reader з ін'єкцією access token і серверної перевірки доступу. Він не є HTTP endpoint; не підключений до UI, не має запису та не видає сирі дані accounts. Сторінки, auth session, token provider та кеш ще не підключені. Ліміт рядків явний; при досягненні межі результат позначений як потенційно обрізаний, його не можна вважати повним словником.

## Зовнішні джерела

- [Google Sheets scopes](https://developers.google.com/workspace/sheets/api/scopes) — scope на рівні книги, не окремого аркуша.
- [Google Workspace credentials](https://developers.google.com/workspace/guides/create-credentials) — service account та окреме надання доступу до файлів.
- [Google Sheets usage limits](https://developers.google.com/workspace/sheets/api/limits) — кеш, обмеження, batching та backoff.
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) — deny by default, перевірка кожної операції.

## Приймання

Підтвердити доступ service account V6 окремо від ChatGPT connector. Перевірити дозволені й заборонені операції, відмови Google, неповні дані, відсутність credentials, кеш, ролі, ізоляцію accounts/tasks. До завершення не змінювати production, не публікувати книгу і не записувати у живі таблиці з work.
