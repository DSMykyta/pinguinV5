# Activity Audit — глобальна атрибуція та журнал дій

Статус: DESIGN / OPEN. Запропонований контракт 12.12.2026; не активна реалізація, не міграція живих даних. Перша інтеграція — Catalog Review. 

## Мета й межі

Єдиний серверний механізм фіксує підтверджені зміни робочих записів і керування акаунтами: хто, коли, у якому модулі, над якою сутністю та що змінив. Не записує всі кліки, введення, буфер обміну, перегляди чи екран. Читання та UI-анімації не є бізнес-мутаціями. Без паролів, password_hash, токенів, cookies, секретів, повних HTML-описів чи довільного тіла HTTP-запиту. Зміни — allowlist полів, мінімальні значення, безпечні метадані; для довгих текстів достатньо факту зміни/хешу. Не зберігати облікові дані в журналі.

## Ідентичність

Використовувати чинні `server/auth/session.js`, `server/auth/accounts.js`, `Users.id` як opaque string. Історичні ID можуть бути числовими; createUser генерує UUID. Не змінювати ID акаунтів і не створювати другий реєстр авторизації. Якщо потрібне саме числове відображення, окремий стабільний account_no — окрема міграція, не заміна внутрішнього ID. Actor визначає сервер через перевірену активну сесію та актуальну роль; клієнт не може передавати actor_id як авторитетне значення. Service Account є транспортом, а не особою. Системний імпорт — окремий явно зареєстрований principal; зовнішня ручна зміна Google Sheets не має підтвердженої атрибуції Pinguin.

Local work без входу: читання та демо зберегти; реальні мутації з обов'язковою атрибуцією вимагають підтвердженої сесії або явно дозволеного системного principal, не припускати admin і не вигадувати ID. Існуючий verifyLocalApiSession є основою для авторизованих локальних записів. Зміни прав і поведінки local work вводити поетапно.

## Поточний стан запису (проєкція)

Catalog Review: додати заголовок `audit_by` безпосередньо після `audit` за іменами колонок, а не фіксованою літерою. `audit=true` — записати Users.id того, хто підтвердив; `audit=false` — очистити поточний audit_by, але зберегти автора скасування в журналі. Повторне підтвердження вже встановленого стану — no-op, не перезаписувати автора. 255 історичних TRUE без достовірного автора зберегти з порожнім audit_by; не приписувати поточному користувачеві. Запис boolean та actor в одному batchUpdate, повторне читання обох значень. Reader/schema resolver працює за заголовками. Автор не замінює local_id групи. Поле audit_by містить тільки ідентифікатор, без username/display_name/email. Каталог доступний за Reader link у поточній архітектурі, тому навіть opaque actor ID може бути кореляційним ідентифікатором: перед live інтеграцією погодити видимість поля (приватне джерело/псевдонім) та доступ до книги. Не змінювати sharing автоматично.

## Центральний журнал

Пропоноване зберігання — окремий приватний durable ActivityLog, доступний серверному writer, адміністраторське читання через сервер. Не публічна вкладка каталогу, не localStorage, не Vercel ephemeral FS, не Users sheet із доступними клієнтові секретами. Логічна append-only історія; обмежені права доступу, резервні копії, політика строку зберігання. Google Sheets не забезпечує незмінності від власника; не називати журнал tamper-proof.

Поля: event_id (UUID, стабільний на повтор операції), actor_id, timestamp (UTC server), module, action, entity_id (opaque), changes (allowlist), status. Для різних джерел target identity включає namespace/registry. Визначити action enum на сервері: catalog.audit.set, catalog.audit.clear, glossary.entry.add/edit/move, glossary.form.edit, glossary.e_additive.edit, account.create/status/name; доповнювати тільки за контрактом. Метадані не використовують довільний клієнтський текст як ім'я події.

## Узгодженість

Google Sheets batchUpdate атомарний в одній книзі, не між книгами. Приватний журнал і бізнес-таблиця мають різні межі транзакцій. Не писати лог тільки після зміни (ризик втрати автора після timeout). Протокол: durable intent з event_id перед мутацією; атомарна бізнес-зміна з actor і correlation marker там, де це підтримує джерело; readback; terminal event/стан committed. Відома відмова — failed; невідомий результат — pending/uncertain до перевірки, не failed і не автоматичний повтор. Для target без durable correlation marker відновлення має явно показувати неоднозначність, не вгадувати за збігом значення. Відсутність доступного журналу блокує нову атрибутовану мутацію до запису intent. Повтор запиту з event_id не створює подвійного бізнес-ефекту; конкурентні зміни, редагування напряму в Sheets і переміщення рядків потребують окремих гарантій. До приймання перевірити сценарії відмови кожної фази.

## Порядок інтеграції

1. Спільний server-side Activity Audit API, приватне сховище і schema, тести actor/role, redaction, event lifecycle, idempotency та reconciliation.
2. Catalog Review — audit_by, атомарний запис та перевірка; reader/viewer без запису; історичні TRUE невідомі.
3. Glossary writer (Terms, ServingForms, EAdditives), Accounts mutations (createUser/setUserStatus/updateName), збереження чинних дозволів.
4. Майбутні writer-и використовують спільний механізм, не власні журнали. Адміністраторський перегляд журналу й статистика за actor_id, module/action — після перевірки сховища/політики доступу. 

Джерела: [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), [Google Sheets batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate). Локальні джерела: server/auth/accounts.js, server/auth/session.js, server/integrations/local-api-proxy.js, server/integrations/catalog-review-store.js, server/integrations/glossary-writer.js, vite.config.js.
