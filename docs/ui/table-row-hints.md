# Похідні підказки таблиці — етап 08

## Дослідження та межі

Legacy [gt-calculator](https://github.com/DSMykyta/pinguinV5/blob/legacy/js/generators/generator-table/gt-calculator.js) та [gt-config](https://github.com/DSMykyta/pinguinV5/blob/legacy/js/generators/generator-table/gt-config.js): БЖВ, перша цифра порції, округлення до цілого та substring EAA. Через це капсули помилково трактуються як грами, одиниці не конвертуються, а підказки можуть залишатися після правки. Work вже має словник UA/RU/EN у templates.js, окремий імпорт доданого цукру, serving-language, Badge і EAA у magic-parser. Повторно не створюємо їхні стилі або словник шаблонних нутрієнтів.

- [BIPM — SI prefixes](https://www.bipm.org/en/measurement-units/si-prefixes): кг = 1000 г, мг = 0,001 г, мкг = 0,000001 г.
- [Protein (2018), PubMed](https://pubmed.ncbi.nlm.nih.gov/30060014/): дев'ять незамінних амінокислот.
- [FDA — Nutrition Facts Label](https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label): загальний цукор включає доданий, добова норма має іншу базу. Підказка не є % DV, не підсумовує вкладені нутрієнти та не змінює їхні назви/кількість.

## Власники

| Механізм | Файл |
| --- | --- |
| Однозначна маса | mass.js |
| Масова частка | nutrient-mass-share.js |
| EAA для редактора і Магії | essential-amino-acids.js |
| Похідні підказки документа | row-hints.js |
| Адаптер спільного Badge | row-hint-badges.js |

Масова частка лише для БЖВ: точні стандартні назви жирів, вуглеводів і білка та їхні чинні синоніми. Інші нутрієнти не отримують масових %. Окремий QA-механізм може показувати твердження або NRV.

Порція має позитивну однозначну масу; підтримано явну загальну масу у дужках після кількості капсул/таблеток/ложок тощо. Не виводити результат для чистої кількості одиниць, об'єму, приблизних значень, діапазонів, подвійних значень, IU, неоднозначного 1,250/1.250, маси понад порцію. Пробіли між розрядами підтримано. Нуль не показує масову мітку, як у main. Відсоток = маса нутрієнта / маса порції × 100, Math.round до цілого, без десяткових. Кожен заголовок порції задає власну базу, розділювач/інший заголовок/merged підзаголовок обнуляє контекст. Невідомі основи імпорту не підміняються масою попереднього розділу.

EAA: дев'ять точних назв UA/RU/EN, префікси L/D і явні уточнення в дужках. Не залежить від порції. Заголовки, приховані кількості та одноколонковий текст не мають підказок редактора. У Магії спільна функція замінює попередній regex; вітамінні підказки лишаються чинними.

## Підключення та незалежне вимкнення

capabilities.js: nutrientMassShare, essentialAminoAcidHints, nutritionQualityHints. Другий вимикає також EAA в Магії, не чіпає вітамінні форми. При всіх трьох false немає підписки редактора та Badge-адаптерів. Підказки обчислюються із snapshot при мутації, повторно синхронізуються після монтажу/перестановки рядків. Badge поза editable-вузлом, у кінці правої комірки кількості. Чинний Text Badge `secondary/soft` (напівпрозорий вторинний фон, контрастний суцільний вторинний текст), з чинним tooltip та доступним ім'ям. Використано опційний trailing layout власника спільної таблиці, без feature CSS або нового скіна. Підказки не серіалізуються в чернетку, HTML або BR.

Приймання: unit-тести маси, цукру, EAA, ізоляції бази, незалежних вимикачів; E2E — зміна порції, очищення підказки, перезавантаження, імпорт. Браузерна геометрія та повний прогін ще потребують перевірки.

## Зіставлення з актуальним main

Джерела: [table-row.html](https://github.com/DSMykyta/pinguinV5/blob/main/templates/partials/table-row.html), [pseudo-table.css](https://github.com/DSMykyta/pinguinV5/blob/main/css/components/tables/pseudo-table.css), [gt-calculator.js](https://github.com/DSMykyta/pinguinV5/blob/main/js/generators/generator-table/gt-calculator.js), [gt-nutrition-checks.js](https://github.com/DSMykyta/pinguinV5/blob/main/js/generators/generator-table/gt-nutrition-checks.js), [gt-sugar-claims.js](https://github.com/DSMykyta/pinguinV5/blob/main/js/generators/generator-table/gt-sugar-claims.js), [gt-ingredient-highlights.js](https://github.com/DSMykyta/pinguinV5/blob/main/js/generators/generator-table/gt-ingredient-highlights.js).

Main розміщує `tag` у `input-box small` після кількості, група міток вирівнюється до кінця. Одноколонкові поля можуть отримувати окремі QA-підказки. Інформаційні підказки secondary; винятки — реальні помилки/попередження. Work відтворює правий слот і secondary/soft для чинних масових та EAA-підказок, не переносить CSS main. Виправлено помилкове розташування в першій колонці, яке створювало додатковий рядок. На достатній ширині розмір рядка не змінюється, при нестачі ширини допускається перенесення замість накладання на текст.

Main має додаткові механізми, яких попередній аудит legacy не охоплював: BCAA окремо від EAA; NRV вітамінів/мінералів; EPA/DHA/Elemental; Sugar Free/No Added Sugar/Low Sugar, Fat Free/Low Fat, Salt Free/Very Low Salt/Low Salt, Low Calorie/Calorie Free, Source of Fiber/High Fiber, Source of Protein/High Protein; Missing Value/Ingredients, Unit Check, Duplicate, Sugar/Carb/Fat/Mass Error, Calorie Check, Polyol Warning; лексичні підсвічування цукру, підсолоджувачів, аспартаму, кофеїну й алергенів. Ці механізми не перенесені цим виправленням і не вважаються готовими; перед портом потрібні незалежні контракти й перевірка порогів та джерел. У main масові % тільки для БЖВ; розширене покриття work не змінено цією правкою.

## Третій незалежний механізм (main)

`nutritionQualityHints`: окремі інформаційні Badge і QA. `nutrition-quantity.js` використовує mass.js, додає об'єм і енергію; `nutrition-labels.js` використовує чинні шаблони та додаткові ключі main; `sugar-claims.js` — інгредієнти і цукрові твердження; `nutrition-claims.js` — порогові твердження; `nutrition-references.js` — NRV/EPA/DHA/Elemental; `nutrition-checks.js` — секції, одиниці, дублі, суми і калорії; `nutrition-quality.js` — композиція. Інформаційні мітки secondary/soft, помилки danger/soft, попередження warning/soft, як семантичні винятки main. Спільний слот, без CSS. BCAA для лейцину, ізолейцину, валіну належить другому ключу; EAA у Магії збережено як у main.

Пороги джерел: [МОЗ №1145, додаток 1](https://zakon.rada.gov.ua/laws/show/z0745-20#Text); [Закон №2639-VIII, додатки 9–11](https://zakon.rada.gov.ua/laws/show/2639-19#Text). Лексичне No Added Sugar не є підтвердженням рецептури; явний доданий цукор або невалідна його кількість блокує цю мітку. Додаткова перевірка: доданий цукор не може перевищувати загальний. Цукри, жир, сіль, енергія, клітковина і білок мають пороги main; відсутній контекст не замінюється грамами. NRV не є відсотком маси. Мітки не експортуються. Підсвічування слів інгредієнтів (mirror у main) не є Badge і не переноситься цією зміною. Потрібне окреме приймання геометрії та повного E2E.
