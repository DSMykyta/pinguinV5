# Floating Cell Editor

Дослідження: [AG Grid cell editors](https://www.ag-grid.com/javascript-data-grid/cell-editors/) (inline та popup editing); [MUI Data Grid editing](https://mui.com/x/react-data-grid/editing/) (double click, Enter, Escape); legacy table-expandable.js розгортає вміст рядка, а price-edit-modal.js відкриває модалку. Для поточного сценарію обидва не підходять: потрібна незмінна геометрія рядків, а не вкладений блок або повна модалка.

## Контракт

`createCellEditor({host})` — один редактор на колекцію. `open({anchor,focusTarget,label,value,type,min,max,step,onSave,onClosed})` відкриває окремий native popover (fallback fixed). Поле — shared Input/NumberField; save (дискетка) і x — чинні mini IconButton. Поле трохи ширше клітинки, кнопки виїжджають праворуч З-ПІД нього через спільний RevealPanel з напрямком left. Кнопки лишаються праворуч і біля краю вікна: спільний positionPopup з overlap зсуває редактор у viewport. Усе поза layout таблиці. Не створено нових токенів або кнопкових стилів.

Enter/дискетка підтверджує, Escape/x скасовує. Невалідне значення не зберігається. Click/focus поза редактором, scroll, resize, прихована вкладка та перемальовування рядків закривають чернетку. Збереження синхронне: onSave повертає undefined/true, false або текст помилки. Колекція оновлює копію даних після прийняття, а після завершення виходу оновлює таблицю. Можливе переміщення запису після збереження за активним сортуванням — це зміна даних, а не анімація.

Демо: Інструменти → Макети даних → режим Таблиця, колонки Товари та SKU. Збереження змінює локальні записи, не бекенд. Звичайний режим редагування назви не змінено.

Перевірка: tests/e2e/cell-editor.spec.js — відкриття, праві кнопки, збереження і скасування, незмінні bounding boxes, scroll, reduced motion. Ручний візуальний огляд та CI необхідні окремо.

## Пряме редагування документних клітинок (2026-11-29)

`createInlineCellInput({label,value,placeholder,onInput,signal})` повертає текстовий input для таблиці. Він успадковує типографіку клітинки, без фону та рамки Field; має доступну назву, видимий keyboard focus, зберігає порожні значення, передає буквальний текст при input. Власник передає AbortSignal для cleanup. Це окремий режим існуючого CellEditor для авторського документа, popup редактор колекцій без змін. Немає локальних скінів у feature.
