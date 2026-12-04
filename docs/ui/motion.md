# Motion Physics — простір і ефекти в Pinguin Next

**Гілка:** `work`. **Початок застосування:** 2026-11-12. **Джерело:** [M3 motion physics](https://m3.material.io/styles/motion/overview/how-it-works).

## Контракт

Material 3 розділяє рух на **spatial** (позиція, розмір, обертання, радіус) і **effects** (колір, opacity), а також швидкості fast/default/slow. Для робочого desktop UI використовуємо **стриманий standard-style motion**, без додавання пружного overshoot у кожний елемент. CSS cubic-bezier — практична апроксимація, не фізичний spring solver.

Власник — `src/styles/tokens.css`:

| Канал | Токени | Призначення |
| --- | --- | --- |
| Spatial | `--pg-motion-spatial-{fast,normal,slow}-duration`, `--pg-motion-spatial-selection-duration` (280 ms), `--pg-motion-spatial-ease`, `--pg-motion-spatial-fast-ease` (сумісна стара крива) | translate/transform, зміни форми, розмірів, layout |
| Effects | `--pg-motion-effects-{fast,normal,slow}-duration`, `--pg-motion-effects-ease` | color, background, opacity, border color |

Існуючі `--pg-duration-fast`, `--pg-duration-normal`, `--pg-ease`, `--pg-duration-layout`, `--pg-ease-layout` залишаються **alias** на нові токени з тими самими обчисленими значеннями. Це забезпечує backward compatibility без масової зміни 100+ CSS правил.

Міграційні приклади: `button-group` (shape та color — окремі канали), `segment-switch` (рух плашки та колір label), `collection-view` (новий параметр щільності не викликає додаткової анімації).

## Обов'язкові винятки, які зберігають затверджену поведінку

- **FAB (обидва екземпляри):** `src/shell/aside/fab.css` — ті самі анімації і поворот, жодних змін.
- **Toast:** `src/ui/toast/toast.css` — FIFO stack, вихід нижче екрана, тривалість/траєкторія без змін.
- **RevealPanel:** `src/ui/reveal-panel/reveal-panel.css` — ті самі interruptible transitions, напрямок і час; лише inherited legacy aliases.
- **Shell / Section Navigator / плитковий hover:** геометрія й затверджений рух залишаються без змін.
- `prefers-reduced-motion` продовжує працювати через `src/styles/foundation.css` та локальні винятки компонентів.

## Перевірка

1. CSS токени існують і правильні alias значення в light/dark.
2. `ButtonGroup`: радіус/transform — spatial, колір/fill — effects, без зміщення вкладок.
3. `SegmentSwitch`: той самий час/траєкторія рухомої плашки.
4. FAB, Toast, RevealPanel: computed `transition-duration` і `transition-timing-function` не змінюються.
5. `prefers-reduced-motion` — без непотрібного руху; при вимиканні повертається звичайна поведінка.

**Межа:** не створювати другі animation classes у feature, глобальний animation manager чи дублікати місцевих transitions. Нові компоненти використовують виключно токени.

## Vertical Reel

Винесено існуючу стрічку Markdown/HTML у `src/ui/vertical-reel`. Два слоти, обрізане нерухоме вікно, translateY(-50%)/0 та чинний spatial selection 280ms. `createVerticalReel` підтримує реверсивний перехід; `mountTextReel` тимчасово показує старий і новий текст із рухом униз, зберігаючи реальний editable node. На focus/pointerdown або повторній зміні стрічка прибирається; reduced motion — миттєва заміна. Єдиний CSS owner, незалежні екземпляри, без глобального менеджера. Споживачі: glyph редактора і заголовок складу.

Vertical Reel для тексту успадковує фактичні computed typography/white-space/text-indent від цільового елемента в обидва слоти. Перший рядок має однаковий baseline, початкові пробіли не зникають на початку або наприкінці анімації. Геометрія glyph reel не змінена.

## Disclosure

`createDisclosure({label,content,expanded})` — незалежний компонент для будь-якого контейнера. Native button з aria-expanded/controls, aria-hidden та inert для закритого вмісту, відновлення фокусу до trigger. CSS grid 0fr↔1fr і поворот спільної стрілки на 90° використовують spatial selection tokens, реверсивні та підтримують reduced motion. Збереження DOM/обробників, без таймерів і глобального state.

## Feathered glass edges

Параметри чинного скла редактора винесено в спільні `--pg-glass-edge-*` tokens (6px blur, 36% tint, 22px extension, top/bottom masks). Aside використовує той самий top mask у sticky header при scrollTop > 0.5, без окремої анімації чи прямої нижньої межі. Контроли над склом інтерактивні, overlay pointer-events none. Editor top/bottom зберігають попередні значення.

Disclosure узгоджено з main: стрілка 18px, поворот 90°, opacity 150ms, поворот через чинний effects-normal 210ms (у main 200ms). На desktop у відкритій групі стрілка прихована до hover/focus-visible; закрита група і touch завжди показують індикатор. Чинний плавний grid 0fr↔1fr збережено.

VerticalReel підтримує `replaceParts(value, segments, {animate})`: окремі однорядкові змінені діапазони, без анімації цілого текстового поля. CSS Custom Highlights маскують лише відповідний Range і фарбують невідомі ділянки (`setUntranslated`). Використовуються чинні warning/motion токени. Без внесення розмітки в editable; очищення при повторній зміні, focus, input, destroy. Wrapped matches/reduced motion оновлюються миттєво. Джерело механізму: [CSS Custom Highlight API](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API), [Range.getClientRects](https://developer.mozilla.org/en-US/docs/Web/API/Range/getClientRects).

## Спільний crossfade вмісту

Чинний crossfade CollectionView (`ready` ↔ `no-results`) винесено в `createBodyTransition({element})`, без зміни effects-токенів, тривалості або easing. PhotoGallery використовує його для переходів між EmptyState і фото, між активними фото й при додаванні/видаленні мініатюр. Дані оновлюються синхронно; старий візуальний шар інертний і не змінює геометрії. Реальний CloudGradient зберігається до завершення виходу. Попередня анімація скасовується при новій зміні, reduced motion і destroy. Без feature-specific animation.
