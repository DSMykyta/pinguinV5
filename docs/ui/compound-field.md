# Складені поля (CompoundField)

## Дослідження та рішення

Три референси власника від 2026-11-28: двомовний текст із напрямками перекладу, плюс у підписі поля порції, список режимів перед текстовим пошуком. Legacy `css/components/forms/input-box.css` має content-line/input-box для композиції, але V6 уже має shared Field з leading/trailing, Input, Listbox, Select і Split Button. Не відновлюємо старий CSS або окремий popup. [W3C Grouping Controls](https://www.w3.org/WAI/tutorials/forms/grouping/) — семантичне групування і доступні окремі підписи; [Material 3 text fields](https://www.getbook.com/en/book/material-design-3/components/text-fields/accessibility) — зрозумілі доступні імена інтерактивних іконок; [USWDS Input prefix/suffix](https://designsystem.digital.gov/components/input-prefix-suffix/) — окремі контекстні афікси. Геометрія Split Button адаптована до двох окремих Field, без підміни вибору меню дій.

## API

- `createBilingualField({ label, value: {uk,ru}, name, translate, onChange, disabled })` — два незалежні Input із одним видимим груповим підписом, кнопками напрямків і позначками мов справа. `translate({from,to,text,signal})` повертає string або Promise; відсутність callback вимикає кнопки. Не відправляє дані назовні автоматично. Відкидає застарілий результат, якщо текст змінився під час запиту. Повертає element/getValue/setValue/destroy. Ручне введення можливе незалежно від перекладу.
- `labelAction` у Field/Input/Select/Listbox — готова кнопка Button поруч із підписом, замість info. Семантика кліку належить викликачу; disabled поля вимикає кнопку. Приклад: Select «Вміст порції», плюс відкриває наявний Dialog із Input; новий варіант реально додається та вибирається.
- `createSplitInput({label, inputLabel, selectLabel, options, selection, value, placeholder, name, selectName, disabled, onChange})` — Select та Input із 2px стиком і split-радіусами; спільний Listbox володіє popup та клавіатурою. Повертає element/getValue/setValue/destroy. onChange повертає {selection,value}; режим і рядок незалежні. Демонструє вибір режиму, не виконує пошук каталогу.
- Немає нового button skin, popup, залежностей або глобального стану; спільні розміри 40/44px. Демо: /tools → Складні структури. Переклад у демо лише трьох явних фраз українською/російською, не підключений до реального сервісу.
