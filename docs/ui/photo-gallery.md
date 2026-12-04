# PhotoGallery / ImageShow

## Джерело main

Вивчено стан `main` [d3baa69b](https://github.com/DSMykyta/pinguinV5/tree/d3baa69b928fbbef348bedb6aa7fd4e8d9255f66): `products-crud-photos.js`, `products-crud-variant-photos.js`, `products-crud-variant-photos-inline.js`, `products-crud.js`, `templates/modals/product-edit.html`, `image-show.js`, `utils-file.js`. Три реалізації дублюють завантаження, сортування і головне фото; у товару blob-підготовка до save, у варіантів окреме завантаження. У V6 одна фабрика на будь-який запис; стан не залежить від DOM ID, товару чи Drive.

## Контракт

- `createPhotoGallery({label,value,baseName,maxPhotos,maxBytes,onChange,uploadFile,fetchFile,notify})`: масив або JSON URL; ліміт 10, 4 МБ; файли, drop, paste, HTTP(S) URL через fetch (CORS) або адаптер. Перша позиція — головна. Ім'я від бази та поточного порядку, розміри з naturalWidth/Height, тип у Badge.
- `getValue()`: незалежні копії записів {id,url,file,owned}; `getSavedUrls()` виключає pending. `setValue()`, `setBaseName()`, `addFiles()`, `removePhoto(id)`, `move(from,to)`, `destroy()`. DragReorder керує DOM; модель керує порядком. Видалення має 5 секунд undo; прострочені blob звільняються, при destroy — усі власні. Ліміти застосовуються також при undo.
- `commitPending()`: лише через переданий `uploadFile(file,{index,name,signal})`, результат URL або {thumbnailUrl}. Успішні записи замінюють blob, невдалі зберігають файл і повертаються в failed. Власник викликає після збереження запису. Демо не пише в Google Drive; production-адаптер не підключений.
- `resolveVariantPhotos(variant,parent)`: 0 власних — усі батьківські; 1 — замінює перше; 2+ — лише власні.
- `initImageShow()`: один глобальний opt-in шарм, `img[data-pg-image-show]` або legacy `img[show]`; 1000 мс, слідує за курсором, затиснутий у viewport, спільна PopupSurface, закривається при виході, scroll, Escape, зміні modal, демонтажі. Правий клік доступний на оригінальному img, preview не перехоплює події. Touch не запускає hover.

## Компактне додавання фото

Одна рамка спільного Input; `URL зображення` — placeholder, без видимого label чи підпису. За порожнього поля кругла MiniButton має іконку folder_open, після введення адреси — download, без зміни її геометрії. `data-pg-icon-motion` запускає появу нового SVG за чинними motion tokens; reduced motion вимикає анімацію. Enter діє лише за непорожнього поля. Поведінка з main (`charm-dropzone.js`, `input-box.css`): активний dropzone збільшує висоту Field втричі, з пунктирною рамкою лише під час drag, плавно повертається назад. Рядки DataRow використовують `separator:false` — однакові радіуси, без ліній. Ліміти доступні в tooltip та aria-describedby, помилки — у Toast та доступному стані Input. Зміни застосовуються до всіх екземплярів PhotoGallery.

## Демо

`/tools` → «Фото». Два незалежні екземпляри, базова назва, спадкування, локальна картинка, hover. Дизайн із чинних Input, IconButton, DataRow, Badge, Input з вбудованими mini IconButton, PhotoCharm, DragReorder, Toast, PopupSurface. Немає нового skin чи Sortable.js.

Глобальний порожній стан головного фото: [EmptyState](empty-state.md). `urlMode:'reference'` — пряме додавання HTTPS URL без завантаження файлу, `getDraftUrl()`/`commitUrl()` для перевірки при збереженні форми. E використовує цей режим з `maxPhotos:1`, оскільки поле Sheets L зберігає один HTTPS URL. `emptyBackground:'surface'` для відповідності темі модалки. Декоративні фото плиток не є даними редактора.

Галерея в усіх місцях використовує одну геометрію: природний розмір обмежується доступною висотою контейнера (container block units), фото вписує глобальний PhotoCharm з чинним `fit:'contain'`, список фото прокручується за потреби. Жоден CSS-селектор галереї не залежить від Workspace, демо або конкретної сторінки.

## Опційний вибір для обробки

`selectable:true` використовує наявні Checkbox, Input, DataRow та PhotoCharm. Активне фото незалежне від множини вибраних. `getActive()`, `getSelectedIds()`, `clearSelection()`, `replaceFile(id,file,expectedUrl)` і `onActiveChange` доступні редактору без залежності галереї від feature. Стандартний режим з головним фото, перетягуванням і варіантами не змінено. `fetchImageFile` — спільний транспорт HTTP(S) без credentials.

Глобальна геометрія PhotoGallery: кореневий `.pg-photo-gallery` не задає `gap`. Правило діє для всіх екземплярів, включно з Workspace, демо та сторінкою «Зображення». Локальний виняток `row-gap:0` для Workspace більше не потрібний; внутрішні проміжки дочірніх елементів не змінено.

Компактне завантаження винесено в `createPhotoUpload({zone,dropTarget,maxPhotos,maxBytes,referenceOnly,isBusy,onFiles,onUrl,onError,onReferenceFile})` у тому самому UI-модулі. Галерея та порівняння використовують спільні Input, іконку folder/download, підказки, drop/paste та Enter; транспорт і модель залишаються у власника. Слот порівняння може приймати drop на всю зону. Нового CSS-скіна не створено.

`readOnly:true` для перегляду реєстрового запису без підключеного writer: та сама PhotoGallery, природна геометрія, metadata, PhotoCharm і EmptyState. Приховані наявні upload/remove/reorder дії, модель не приймає користувацькі зміни. Немає локальних стилів або окремого preview. Зовнішній setValue доступний для оновлення snapshot.

### Пакетний вибір у полі завантаження

У `selectable:true` штатний `createCheckbox({showLabel:false})` передається в `leading` спільного `createPhotoUpload` → `createInput`. Чекбокс знаходиться всередині рамки ліворуч, назва доступна через Tooltip та доступну мітку. Порожня галерея приховує весь leading slot без зайвого відступу, як у legacy `gim-selection.js`. Вибір усіх, частковий вибір та очищення зберігають поточну модель; при досягненні maxPhotos URL і додавання вимкнені, але чекбокс залишається активним. Звичайні галереї й порівняння без selectable не змінюють композицію. Без CSS-винятків.

Назва файла в `selectable:true` використовує спільний `createInlineInput()` зі штатною текстовою роллю DataRow. Редагування відбувається на місці, без зміни розмірів рядка, рамки або фону; актуальна назва передається в модель і використовується при експорті.

Dropzone розширюється вниз: чекбокс, URL і кнопка вибору файла залишаються у верхньому рядку, не центруються по висоті збільшеної рамки. Геометрія належить [спільному Field](field.md).

У режимі `selectable:true` бейдж «Активне» не створюється: поточне фото позначене наявним фоном DataRow (`aria-current`). Кожний вибраний чекбокс додає `data-pg-selected=true` своєму рядку, який отримує той самий фон. Після зняття вибору підсвіченим залишається поточне фото. У звичайній галереї бейдж «Головне» збережено.

### Обмежена висота та незалежна прокрутка

PhotoGallery використовує доступну висоту батьківського size container (`100cqh`) та `block-size:100%` у визначеній області. Розмір stage не залежить від intrinsic розміру фотографії: PhotoCharm `contain` вписується в grid track, а список мініатюр прокручується незалежно через штатний Scrollbar. Лічильник і поле додавання залишаються нерухомими. На вузькій ширині список розташовано під фото та обмежено 35% висоти контейнера. Для редакторів із власною прокруткою використовується `createPageView({contained:true})` і `Tabs` `scroll:'contained'`.

Поява/зникнення головного фото, порожньої хмари й мініатюр — чинний спільний crossfade таблиць (`createBodyTransition`). Старий вміст залишається в інертному вихідному шарі до завершення; розмір області, лічильник, upload і модель не анімуються. Додавання/видалення не очікує завершення анімації, повторна зміна скасовує попередню.
