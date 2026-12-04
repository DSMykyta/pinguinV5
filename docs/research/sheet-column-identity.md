# Ідентичність колонок у Pinguin V6 — дослідження та аудит

Рішення власника 04.12.2026: порядок фізичних колонок не визначає їх значення. Стан: статичний аудит, міграція коду активних реєстрів; CI та живе/браузерне приймання OPEN.

## Джерела і висновки

- Google Sheets API: [Developer metadata](https://developers.google.com/workspace/sheets/api/guides/metadata), [metadata resource](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.developerMetadata), [DataFilter](https://developers.google.com/workspace/sheets/api/reference/rest/v4/DataFilter). Метадані прив'язуються до рядків/колонок і можуть переміщуватися разом з ними. Корисні для майбутньої авторизованої адресації, але CSV не містить метаданих; для поточного public-режиму достатньо стабільних машинних заголовків.
- [W3C CSVW](https://www.w3.org/TR/tabular-data-model/): заголовки задають імена полів, при цьому фізична послідовність комірок у CSV значуща. Адаптер має відновити відповідність заголовків і значень, а не сортувати самі заголовки окремо від рядків.
- TanStack [column definitions](https://tanstack.com/table/latest/docs/guide/column-defs) та [column ordering](https://tanstack.com/table/v8/docs/guide/column-ordering): ідентичність поля/аксесора і порядок показу розділені. Pinguin CollectionView вже має той самий принцип через column.key; стороння бібліотека не потрібна.

## Аудит work до змін

Базовий SHA: 4f7b8259eb59e4fe6eca94b5765fd4103e0d0fe7. Перевірено manifest маршрутів, реєстр механізмів та доступні файли реальних споживачів. Перелік дерева work отримано через GitHub Git Trees API (719 записів, truncated=false на 8e77413f); перевірено всі маршрути, реєстр механізмів і відповідні споживачі. Локальний git не має мережі, тому не виконано повний локальний grep/браузерний запуск.

| Сфера | Власник | Висновок |
| --- | --- | --- |
| CollectionView, header, filters, page controls | src/ui/collection-view | key, row[key], Map, stable row ID: відповідає |
| Інструменти / Brands | src/core/brands.js | точний фізичний порядок: міграція необхідна |
| Інструменти / EAdditives | src/core/e-additives.js | позиційні схеми 8/11/12: міграція необхідна |
| Глосарій / Terms, Units, ServingForms | src/core/glossary.js | позиційні заголовки: міграція необхідна |
| ScientificNames, BrandedIngredients, Corrections | src/core/glossary.js | позиційні: міграція необхідна |
| Morphology, Connectors, Normalization | src/core/glossary-rules.js, morphology.js | позиційні: міграція необхідна |
| BannedClaims / текстовий редактор | src/core/claim-rules.js | уже шукає заголовки через indexOf; потрібен спільний resolver |
| CSV імпорт глосарію | src/features/glossary/index.js | позиційне розпізнавання схем і Units: міграція необхідна |
| Запис Terms/Units/нотацій, ServingForms, EAdditives | server/integrations/glossary-writer.js | позиційні значення і start.columnIndex: критична міграція |
| Транспорт translations | sheet-access.js, sheet-sources.js | обрізання за A:K/A:L тощо може втратити переміщений ключ |
| Вичитка каталогу | src/features/catalog-review/index.js | об'єкти JSON, ключі та stable ID: відповідає |
| Демо колекцій / Медіатека | src/features/tools/data-views-demo.js, media-library-demo.js | named keys: відповідає |
| Генератор складу | src/features/table-generator/model.js | документні entry.kind, name, amount та семантика рядків; порядок документа значущий, не реєстр |
| Інші дозволені аркуші main/products/texts | sheet-access.js | каталог читання з обмеженими діапазонами; не підтверджено активні сторінки V6, окреме приймання перед підключенням |
| Images, Login | page-registry, images/index.js | не табличні реєстри |

Не плутати індекс канонічного масиву після проєкції з фізичним індексом аркуша. Зовнішнє одночасне ручне переміщення стовпців/рядків між GET та batchUpdate залишається ризиком Google Values API; локальна черга серіалізує лише власні операції. Потрібне живе приймання, за потреби developer metadata та контроль конкурентності.

## Порівняння legacy

Гілка legacy: дерево Git Trees API (845 записів, truncated=false), js/components/table/table-columns.js використовує column.id для вибору й пошуку. js/pages/brands/brands-data.js читає CSV через Papa.parse з header:true і row.brand_id, але запис формує A:I і масив у фіксованому порядку. Отже зберігаємо семантичний ключ і усуваємо розбіжність між reader/writer, без перенесення старого UI.

## Реалізація

src/core/sheet-columns.js є єдиним resolver для всіх 12 активних аркушів translations (Terms, Units, ServingForms, ScientificNames, BrandedIngredients, Corrections, Morphology, Connectors, Normalization, BannedClaims, EAdditives, Brands) і CSV. Після проєкції канонічний DTO може мати визначений порядок незалежно від джерела. Запис розв'язує колонки зі свіжого фізичного заголовка; mock тести покривають перестановку полів, редагування EAdditives/Terms/ServingForms, append і збереження ID/порожніх колонок. Вхідний контракт форм і term payload збережено. CollectionView не переписано. Жодної зміни живих даних, тем, Vercel або інших гілок.

Первинний CI reader-коміту 8e77413f: нові тести проєкції пройшли, виявлено застаріле очікування A1 у тесті glossary-source (оновлено під allowlisted whole-tab). Також виявлено сторонню регресію image-rendering.test.js (comparison filename follows legacy transliteration), її не виправляємо в задачі таблиць. Остаточний CI і браузерне приймання OPEN.

## Фактична перевірка після міграції

- Чинні заголовки всіх 12 активних аркушів translations прочитано через Google Sheets API (04.12.2026). Кожен набір ключів збігається з чинною схемою; зокрема Brands має local_id, parent_id, notation, aliases, source_url, country_uk, description_short_uk, description_short_ru. Живі записи не змінено.
- Коміт реалізації 96ac41a2a9efeb56a278bed245907ce4f267782d, [Verify Work #47382968830](https://github.com/DSMykyta/pinguinV5/actions/runs/47382968830): 275 модульних тестів, 274 пройшли, один сторонній тест упав. Усі нові тести ключів колонок, переміщених заголовків, reader/writer і mock-запису пройшли.
- Єдина помилка: src/features/images/image-rendering.test.js — comparison filename follows legacy transliteration. Вона відтворена до початку цієї задачі, [Verify Work #47381136543](https://github.com/DSMykyta/pinguinV5/actions/runs/47381136543) на 6b4aa9a. Не змінено сторонній модуль.
- CI зупинився на npm test до build/live checks/Chromium/E2E. Статичний аудит і модульні тести підтверджують механізм, але браузерне та живе авторизоване приймання залишається OPEN. Не оголошувати всі сценарії прийнятими.
