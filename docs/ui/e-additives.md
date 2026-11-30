# E-добавки V6

Окрема вкладка «Інструменти → E-добавки» (`/instruments`), поруч із Глосарієм. Джерело: аркуш EAdditives (gid 1007) книги перекладів; читання через дозволену операцію `translationEAdditives` і чинний транспорт Sheets. Не додається до `createGlossary`, snapshot термінів або індексу перекладу.

Контракт A:K: e_code, name_uk, name_ru, name_en, aliases_uk, aliases_ru, aliases_en, source_url, type, description_short_uk, description_long_uk. Перші 8 колонок сумісні з попередньою схемою; нові поля необов'язкові до завершення наповнення. Тип — технологічна функція (додаток I до Регламенту ЄС 1333/2008), не оцінка небезпеки за E-кодом. Декілька функцій можливі. Коротке та розлоге пояснення українською; чинні мовні назви та синоніми збережені. Джерела: https://eur-lex.europa.eu/eli/reg/2008/1333/oj та https://food.ec.europa.eu/food-safety/food-improvement-agents/additives/database_en.

Інтерфейс: чинні Tabs, CollectionView, CollectionPageControls, Dialog, IconButton, Toast, штатні пошук, сортування, фільтр типу, щільність і пагінація. Окремий стан колекції, завантаження при першому відкритті, ручне оновлення зі збереженням попереднього snapshot при помилці. Натискання E-коду відкриває повне пояснення у чинному Dialog. Без нового CSS. На першому етапі дані редагуються в Sheets, а сайт читає їх; запис через сайт не реалізований.

## Loading кнопки оновлення — 2026-11-30

`refresh-e-additives` у Header використовує спільний mini IconButton і `setButtonLoading` до завершення `loadEAdditives()`, включно з помилкою. Старий snapshot зберігається. Див. [Button](button.md) та [CollectionView](collection-view.md).
