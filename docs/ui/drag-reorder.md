# Drag Reorder

**Призначення.** Спільне вертикальне переміщення реального DOM-вузла з ручки захоплення. Без HTML Drag and Drop preview, клонів, сторонньої бібліотеки чи знання про feature.

**Дослідження.** Legacy `js/utils/utils-sortable-config.js` задавав Sortable.js handle та 150ms анімацію. Нативний DataTransfer.setDragImage у work залежав від системної прозорості. [MDN Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events), [Pointer Capture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture), [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action), [Chrome — Rearrange Items with Drag and Drop](https://developer.chrome.google.cn/docs/modern-web-guidance/guides/ui-behaviors/drag-and-drop), [WCAG 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements): Pointer Events, захоплення стабільного контейнера, обчислення позицій від природного layout, фінальний DOM-порядок і альтернатива перетягуванню.

## API

`mountDragReorder({container, itemSelector, onMove})` → `{move(item,to), cancel(), destroy()}`.

- container — стабільний DOM-батько вертикального списку. itemSelector відбирає його безпосередніх дітей. Ручка — наявна кнопка з `data-pg-drag-handle`. Підтримано звичайний вертикальний layout з рівномірним gap, зокрема tbody/tr різної висоти; без горизонтальних сіток, міжспискових переносів, віртуалізації чи сторонніх transform/translate на цих вузлах.
- onMove({item,from,to}) — синхронний callback, який фіксує дані. false відхиляє операцію. Механізм сам переставляє DOM-вузол; callback не повинен перемальовувати чи переставляти дітей. Нумерація від 0. `move` застосовує той самий шлях для меню/клавіатури; повертає boolean.
- Поріг 4px відокремлює click від drag. Після захоплення реальний елемент зсувається лише по Y, непрозорий, зі збереженням ширини й геометрії. Сусіди зміщуються за серединами природних позицій, незалежно від поточної анімації. Після відпускання порядок DOM збігається з моделлю. Для скасування або drop виконується коротке доведення до позиції через чинні motion tokens; reduced motion без анімації.
- Escape, pointercancel, lostpointercapture, blur, resize, приховування вкладки, destroy завершують/скасовують сесію. Scroll коригує координати; автопрокручування біля краю використовує наявні scrollports. DOM і дані не змінюються до drop. Діти/геометрія мають залишатися стабільними протягом жесту; при зовнішній зміні споживач викликає cancel().
- CSS-модуль володіє лише тимчасовим translate, шаром, курсором та touch-action ручки. Вигляд рядка належить CollectionView. Подія `pg:drag-start` закриває shared Tooltip; during drag підказки всередині контейнера пригнічені. Текстове виділення поза ручкою не перехоплюється.

**Споживач:** `features/table-generator`, tbody, itemSelector tr, модель moveEntry. Пункти «Перемістити вище/нижче» прибрано за вимогою власника. Спільна ручка підтримує ArrowUp/ArrowDown з тим самим commit; focus залишається на ручці. API move() лишається для інших споживачів.

**Перевірки:** pure geometry tests і Playwright для фактичного pointer drag, непрозорості, того самого вузла, зміщення сусідів, drop, Escape, клавіатурної альтернативи через ручку. Повний браузерний прогін і ручний огляд ще потрібні; edge autoscroll додано, браузерне приймання відкрите.

Автопрокручування: спільний Drag Reorder визначає вертикальні scrollports серед предків і документа, враховує видиму область та межі, прискорюється у крайовій зоні 48px до 720px/s. RAF працює лише протягом активного жесту, зупиняється на drop/cancel/destroy; субпіксельні кроки накопичуються. Без нового scroll-контейнера або feature CSS.
