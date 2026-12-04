# Перенесення інструментів зображень

Джерела: legacy/images.html, templates/aside/aside-image-tool.html, templates/aside/aside-compare.html, js/generators/generator-image (loader, renderer, selection, transformer, saver, filenames), js/generators/generator-compare/gcmp-main.js.

Legacy має глобальні DOM ID, стан файлів, окремі listener-и при рендерингу, data URL. V6 вже має PhotoGallery (об'єктні URL, cleanup, drop/paste, URL), ImageField, NumberField, Slider, SegmentSwitch, Tabs та Shell FAB. Переносимо функціональність; не переносимо CSS і старі скрипти ініціалізації. Для обробки потрібні незалежний активний запис і груповий вибір, яких раніше не мала PhotoGallery. Розширюємо її опційно через той самий Checkbox/DataRow/Input.

Canvas 2D залишається доречним для resize/canvas/JPEG-композиції. Використовуємо Blob замість data URL; перевіряємо фактичний MIME, бо браузер повертає PNG для непідтримуваного формату. Вибір папки — File System Access API з нативним діалогом; fallback — звичайне завантаження. URL — fetch з CORS, без проксі та облікових даних.
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker
- https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image

Візуальна мова, відступи Shell і компоненти залишаються V6; зони зображення, шрифт і підписи вихідного JPEG — legacy. [Контракт](../ui/images.md).
