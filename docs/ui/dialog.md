# Pinguin Next — Dialog / Confirm

Статус: специфікація модального вікна; з 2026-11-27 єдиний статичний backdrop без live blur для продуктивності. Власник замовив дослідження до реалізації і окремі UI-файли. [База Pinguin UI](overview.md).

## Призначення

Dialog — модальна взаємодія, що вимагає уваги: повідомлення, рішення, підтвердження небезпечної дії. Confirm — **спеціалізація того самого Dialog**, а не другий незалежний набір DOM/CSS/обробників.

## Перевірені зовнішні джерела

- [MDN — HTMLDialogElement.showModal()](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal): браузер піднімає діалог у top layer, створює ::backdrop, робить фонові елементи inert. Не потрібне ручне дублювання focus trap.
- [W3C WAI-ARIA Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/): фокус залишається в діалозі, Escape закриває, під час закриття фокус повертається до ініціатора; для незворотної дії початковий фокус на менш ризикованій дії.
- [MDN — CSS backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter): CSS filter розмиває елементи **позаду** backdrop, потрібна напівпрозорість.
- [MDN — dialog HTML element](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog): використовувати showModal()/close(), а не вручну перемикати open-атрибут.

## Аналіз legacy — тільки джерело існуючих практик, не канонічний стандарт

- legacy/js/components/modal/modal-main.js: спільний оркестратор і різні сценарії Confirm/Info.
- legacy/js/components/modal/modal-core.js: шаблони HTML, обробники backdrop/Escape, повернення з анімацією; великі глобальні слухачі і небезпечні insertions HTML.
- legacy/css/components/overlays/modal.css: плавна поява, центрування, розмірний ряд small/medium/full, blur backdrop.
- legacy/templates/modals/modal-confirm.html: зрозумілі заголовок, текст, дві дії.

**Зберігаємо:** затемнення тла, лаконічну панель, прості кнопки підтвердження/відміни. **Не переносимо:** HTML-шаблони через fetch, global click delegation, arbitrary HTML у заголовках/повідомленнях, фіксовані ширини з legacy, зайву кількість DOM-рівнів.

## Власна реалізація Pinguin

- Файл логіки: src/ui/dialog/dialog.js. Файл стилів: src/ui/dialog/dialog.css. Браузерні тести: tests/e2e/dialog.spec.js. Усі кольори — тільки src/styles/tokens.css.
- Одне HTML-діалогове вікно через showModal() із role dialog/native aria-modal, aria-labelledby і aria-describedby.
- ::backdrop — єдине статичне напівпрозоре затемнення з чинного theme token. Без live blur, масок чи додаткових шарів. Сама панель залишається чіткою, фон перестає приймати натискання. Для prefers-reduced-transparency: reduce — непрозора поверхня теми.
- Центр екрана, ширина до 440px для простих повідомлень, мобільна максимальна ширина viewport - 32px, max-height viewport - 32px і внутрішня прокрутка.
- Тема визначається семантичними змінними, не дублюємо CSS кольорів. Плавна поява без bounce; prefers-reduced-motion вимикає анімацію.
- При відкритті фокус у діалозі; для Confirm небезпечної дії початковий фокус на кнопці «Скасувати». Tab циклічний завдяки native showModal; Escape, кнопка закриття, клік поза панеллю — скасування, не підтвердження.
- Підтвердження — тільки явною натиснутою кнопкою, результат promise. Якщо діалог закрито з іншої причини — cancel/false. Кнопки блокуються під час закриття, результат завершується рівно раз.
- Текст лише через textContent, сторонній HTML не приймаємо. Одночасно лише одне активне модальне вікно; інші виклики очікують у черзі.
- При HMR/component cleanup все закриваємо й повертаємо фокус/завершуємо promise з результатом cancel.

## API

\`\`\`js
const disposeDialogs = mountDialogs(); // тільки app bootstrap

const result = await showDialog({
  title: 'Інформація',
  message: 'Операцію завершено.',
  confirmText: 'Зрозуміло',
});
// result === 'confirm' | 'cancel'

const approved = await showConfirmDialog({
  title: 'Видалити запис?',
  message: 'Цю дію не можна скасувати.',
  confirmText: 'Видалити',
  cancelText: 'Скасувати',
  destructive: true,
});
// approved === boolean
\`\`\`

На `/tools` є один виклик інформаційного Dialog у вкладці «Текст». Окремий демонстраційний виклик Confirm вилучено: його поведінка перевіряється реальним локальним видаленням 2+ вибраних записів у «Макетах даних» і «Медіатеці». Toast залишається окремою перевіркою у вкладці «Таблиці». Демо не створюють глобальних кнопок у Shell.

## Критерії готовності

1. CSS isolated, --pg-* токени, неймінг, build.
2. Dim ::backdrop фактично обчислюється в браузері на desktop/mobile, backdrop-filter дорівнює none, фоновий Shell не інтерактивний.
3. Cancel/Confirm/клік поза/ESC повертають коректні значення та фокус.
4. Темна тема, reduced motion/transparency, мобільна ширина й довгі повідомлення.
5. Одне активне вікно, наступне відкривається після закриття; HMR cleanup без слухачів/таймерів.
6. Вкладки мають незалежні власні panel DOM, їхній контент змінюється, коли натискають вкладку. Тимчасові UI-дезоми не живуть поза panel DOM.

## Editor/Form composition (2026-11-08)

The shared Dialog additionally supports an `editor` size, caller-owned DOM `content`, async `validate` / `onConfirm`, `closeGuard`, an optional destructive left action, and a stationary header/footer around a scrollable body. `src/ui/form-dialog/form-dialog.js` composes these primitives and delegates business validation/persistence to the calling feature. Compact Dialog/Confirm remain unchanged. See [form-dialog.md](form-dialog.md).

### Діалог із ширшим вмістом

Розмір `wide` дає спільному Dialog ширину до 680 px і підлаштовується під висоту вмісту. Залишає звичайну шапку, область прокрутки та кнопки. Явний `autofocus` у вмісті задає початковий фокус.

## Актуалізація обробки дій (2026-11-10)

- Кнопки Dialog/Confirm/Form Dialog мають стандартні класи `pg-button` із варіантами `primary`, `secondary` або `destructive`. `pg-dialog__button` позначає лише структурну роль; локальних primary/secondary/danger skin немає.
- Під час асинхронного підтвердження або лівої дії лише натиснута кнопка отримує `setButtonLoading()` із спільного `button.js`; інші дії тимчасово недоступні. Після відмови, помилки чи завершення стан повертається.
- Зайву кнопку «Відкинути зміни» не створюємо для звичайних Dialog/Confirm. Вона існує тільки за переданого `closeGuard` і показується при відхиленій спробі закриття.
- `showFormDialog()` повторно використовує `validate/save` і, за потреби, наскрізні `confirmTone/confirmAppearance`. Особливі правила збереження та видалення залишаються власністю feature.

## Workspace Editor — компактна вертикальна композиція кутових дій (2026-11-10)

- **Верхній лівий кут:** уже наявна кнопка `createWorkspaceLayout` для розгортання/згортання списку розділів (`workspace-nav-toggle`), замість старої великої `refresh`. Окреме меню та повторний toggle не створюємо.
- **Верхній правий кут:** основна кнопка `Закрити діалог` (існуючий спільний `createIconButton(corner)`), безпосередньо під нею — стандартна менша `createIconButton(mini)` **Оновити**. Менша кнопка не використовує анімацію кутової кнопки, не змінює свого положення на hover.
- **Нижній правий кут:** вище — стандартна менша `createIconButton(mini)` **Зберегти**, яка перевіряє поля, викликає `onConfirm` і **залишає редактор відкритим**; внизу — головна `createIconButton(corner)` з Google Material Symbol `check`, `aria-label=Зберегти і закрити`, яка перевіряє/зберігає і закриває редактор тільки після успішного callback.
- **Нижній лівий кут:** чинне `Видалити`, без перенесення. Запити `onRefresh`, `onDelete`, dirty confirmation, `closeGuard`, validation та busy захищаються спільним Dialog, без дублювання save/refresh.
- Обидві Save-дії користуються **одним** асинхронним validation/persistence потоком. Feature-адаптер сам оновлює свій `baseline` тільки після успішного збереження без закриття, щоб `isDirty` не блокував наступне закриття помилково.
- Суміжні маленькі кнопки позиціонуються лише сіткою `WorkspaceLayout`, з наявним `pg-mini-button`; немає нового skin, анімації, FAB чи окремого менеджера меню.


## Продуктивність і відгук — 2026-11-12

Виявлені фіксовані очікування та дорогі для компонування анімації, рішення й обмеження задокументовані в [аудиті](../research/dialog-performance.md).

- Звичайний Dialog: 140 мс entrance/exit з м'якою transform-анімацією (раніше 190 мс).
- Великий Workspace Dialog: 120 мс лише opacity (без трансформації всієї великої форми); native `showModal()` збережено; з 2026-11-27 backdrop є статичним.
- Закриття через JS знімає вікно після відповідної тривалості й зберігає dirty-guard, чергу, повернення фокусу та Promise-результат.
- Дитячі секції використовують **той самий** `SectionNavigator` із коротшим `motion:'responsive'`; звичайний Section Navigator не змінено.
- Перевірки: `tests/e2e/dialog-performance.spec.js`. Синтаксична перевірка й статус build окремі від візуального профілю.


## Історичне усунення повноекранного GPU blur у Workspace — 2026-11-13

Це рішення замінено єдиним статичним backdrop 2026-11-27. Нижче — історія оптимізації, а не чинна реалізація.

Для великого Workspace, який закриває майже все вікно, нативний `::backdrop` зберігає затемнення, але **не розмиває невидиму площу позаду редактора**. Чотири малі `backdrop-filter:blur(8px)`-смуги всередині єдиного Dialog manager розмивають **лише реально видимі краї** навколо форми. Фактичні Chrome-замірювання наведені в [аудиті](../research/dialog-performance.md). Звичайні модальні вікна й Confirm не змінені. Додатковий візуальний шар не приймає події, прихований від accessibility tree, прибирається разом з діалогом, у мобільному full-screen Workspace не показується. Підтримано `prefers-reduced-transparency`.


## Призупинення фонового руху при відкритому Dialog — 2026-11-13

Нативний `showModal()` уже робить решту документа `inert` для користувацької взаємодії (кліки, tab focus, pointer). **Додатково** `src/ui/dialog/dialog.css` паузить `animation-play-state` на `#app` та його descendants, поки в body присутній відкритий `dialog.pg-dialog`. Після закриття браузер відновлює таймлайн анімацій; жодних ручних копій стану чи другого modal manager.

Для JS-анімації текстових підказок `src/main.js` використовує **вже існуючий** `pg:modal-change` з Dialog manager та **вже існуючий** `setRotatingPlaceholdersPaused()` з Input. При відкритті невидимий scheduler зупиняється, при закритті відновлюється. Активний Dialog є сусідом `#app` в `document.body`, тому внутрішні анімації, форми, збереження, перевірки, Promise-обробники й дії Dialog **не заморожуються**. Інші мережеві задачі та критичні таймери програми свідомо не зупиняються: це могло б зіпсувати дані. Немає blanket `display:none`, layout reset, блокування worker, чи другого focus trap.


## Повноформатний контент без шапки та підвалу — 2026-11-13

Для фото, відео та інших повноформатних візуальних матеріалів доступне **оформлення того самого Dialog**:

```js
showDialog({
  title: 'Перегляд вмісту',
  presentation: 'edge-to-edge',
  content: contentElement,
});
```

- `presentation:'edge-to-edge'` — один загальний варіант **розміщення**, без другого modal manager, нового API для закриття або окремої кнопки.
- Вміст займає **усю внутрішню площу Dialog** без заголовка, футера, відступів і рамки навколо вмісту. Зберігається зовнішній радіус стандартного Dialog.
- Поверх вмісту — **існуюча** іконкова кнопка `Закрити діалог` у верхньому правому куті, з її чинним Button skin і доступним підписом. Вона отримує початковий фокус.
- Заголовок `title` обов'язковий як **доступна назва** (`aria-label`), але не показується в DOM шапки. Параметр `content` обов'язковий. Не допускаються footer actions, форма підтвердження, `closeGuard`, `message` або `size:'workspace'`; для них залишається звичайний Dialog.
- Native `showModal()`, Escape, клік по backdrop, повернення фокуса та черга працюють без змін.
- Геометрія: стандартна ширина до 440px, висота до 420px у межах viewport. Заміна лише компонування, тому медіаконтент може повторно використати цей самий варіант.

Повноформатне оформлення залишається універсальною можливістю Dialog; тимчасові демо градієнтів перенесено в `trash/2026-11-13-decorative-effects/`.

## Внутрішнє підтвердження Workspace (2026-11-27)

Видалення, оновлення та відкидання змін використовують одну поверхню decision-panel із загальним оформленням Dialog. Повідомлення й обидві дії всередині панелі; overlay використовує спільну статичну матову вуаль для editor. Зберігаються існуючі Button, менеджер і native modal, без нового шару повноекранного blur. Alertdialog має доступну назву й опис, початковий фокус на «Скасувати», фон редактора inert; Escape не перериває вже запущену асинхронну дію. При вході/виході очищаються глобальні підказки.

## Єдиний статичний backdrop — 2026-11-27

Усі standard/editor/workspace/edge-to-edge Dialog використовують один нативний `::backdrop` із `--pg-color-dialog-backdrop`, без `backdrop-filter`. Допоміжні чотири смуги та їхній JS lifecycle видалені. Немає анімації фільтра, CSS-маски, знімків екрана, клонування DOM або примусових GPU-шарів. Колір теми, тінь панелі, focus trap, Escape, close-on-backdrop, motion і пауза фонових анімацій залишаються. При reduced transparency фон непрозорий. Візуальна зміна: фон залишається чітким під затемненням; статична матова текстура нижче є чинним оформленням. [Аудит і вимірювання](../research/dialog-performance.md#єдиний-статичний-backdrop--2026-11-27).

## Pseudo Frosted Glass — 2026-11-27

Погоджене оформлення єдиного нативного `::backdrop`: димчасте темне скло у світлій темі (76% alpha), глибоке графітово-синє у темній (82% alpha), чотири перекривні статичні radial-gradient з кольорів теми та локальна 64×64 SVG-текстура `src/ui/dialog/frost-grain.svg` із заздалегідь заданими точками. SVG не містить filter/feTurbulence, скриптів або анімації; градієнти не залежать від пікселів сторінки. Усі п'ять шарів — один CSS background, без додаткових DOM-вузлів, JS, Canvas, WebGL, скриншотів або залежностей. Текст за діалогом фізично не розмивається. Підтримується матовий theme token як background-color при відсутності зображення; при prefers-reduced-transparency: reduce використовується суцільна поверхня теми, без градієнта та зерна. Не анімувати самі градієнти, фільтри або background-position; не повертати backdrop-filter або filter на Shell. Рух лише transform/opacity, описаний нижче. Усі розміри й модальні сценарії використовують цей контракт. Внутрішній decision overlay перевикористовує ті самі CSS background declarations без дублювання. Попередній слабкий варіант 44/60% з майже непомітним зерном замінено після зауваження власника.

Темне скло в обох темах — варіант для візуального порівняння за запитом власника. Попередня світла вуаль залишається в історії Git (`f6a5641`). Змінено тільки шість колірних токенів; зерно, геометрія, reduced-transparency та механізм діалогу незмінні.

## Atmospheric Glass — 2026-11-27

За запитом власника: зерно 148 замість 560 точок, alpha .07/.05 замість .16/.11; чотири перекривні хмарні плями з виразнішими синьо-графітовими кольорами. База темного скла лишається 76/82%. Один native backdrop має inset:-50% (2× ширина і висота), цикл 80 секунд: повільний рух вліво-вгору з поворотом -7°, потім вправо-вниз +7° і плавне повернення. Лише transform, без will-change та без анімації градієнтів. Вхід через opacity 210 мс з @starting-style та чинним entering/visible, вихід 120 мс у межах чинного closing lifecycle. Decision overlay використовує ті самі хмари та grain, лише fade-in: його інтерактивні кнопки не рухаються. При reduced motion рух і fade вимкнено, при reduced transparency хмари, зерно та oversized рух вимкнено. Немає нового JS, DOM чи залежностей. Велика композитна поверхня може потребувати більше відеопам'яті: продуктивність виміряти на цільовому ПК. Джерела: [web.dev high-performance animations](https://web.dev/articles/animations-guide), [MDN @starting-style](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40starting-style).

При відкритому внутрішньому decision overlay рамка та тінь неактивного Workspace не малюються; прозорий border зберігає геометрію. Після скасування підтвердження оформлення відновлюється автоматично. Decision-panel зберігає власну рамку і тінь.
