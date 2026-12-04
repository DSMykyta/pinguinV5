# Pinguin Next

Модульна перебудова сайту у гілці `work`. `main` — чинна опублікована версія; `legacy` — незмінний V5; `reserve` — резерв попереднього релізу.

## Поточний стан

- Єдиний Shell із п'ятьма зонами: ліва панель, шапка, основна область, правий aside та структурний footer 56px (порожній без контексту, із пагінацією та власним FAB на колекціях).
- Заголовок сторінки зліва; **видимий пошук і контекстна кнопка справа на його рівні**.
- Локальні текстові вкладки у спільному рядку **під заголовком**, не в sidebar.
- Основна робоча секція під вкладками, вирівняна за спільним лівим краєм.
- Закріплений aside відсуває робочу область, не змінюючи вигляд меню.
- Теми та глобальні tooltip адаптовано з legacy.
- Тестовий маршрут `/tools` із вкладками «Таблиці» і «Текст». `/` перенаправляє на нього. «Огляд» відсутній.

**У вкладці «Текст» є базовий Rich Text Editor** (форматування, редагований режим HTML, undo/redo), без додаткових npm-залежностей. Повноцінного генератора таблиць поки немає.

## Документація

- [Архітектура та неймінг](docs/conventions.md)
- [Погоджені правила інтерфейсу, геометрії та журнал помилок](docs/approved-ui-rules.md)
- [Правила реалізації, редактора, перевірок та передавання змін](docs/implementation-rules.md)
- [Шарми legacy — дослідження, сучасні методи й карта перенесення](docs/legacy-behavior-research.md)
- [База спільного UI](docs/ui/overview.md)
- [Slider — геометрія й взаємодія Material 3](docs/ui/slider.md)
- [Button Group — геометрія, форми та інтеграція Tabs](docs/ui/button-group.md)
- [Motion Physics — єдині просторові/ефектні токени](docs/ui/motion.md)
- [Діалоги: аудит затримок та оптимізація відгуку](docs/research/dialog-performance.md)
- [Collection Density — компактний і комфортний режим](docs/ui/collection-density.md)
- [Rotating Placeholder — HTML opt-in, локальна історія і нативне autocomplete](docs/ui/rotating-placeholder.md)
- [Текстовий редактор: API й готові можливості](docs/ui/rich-text-editor.md)
- [Дослідження легасі та сучасних редакторів](docs/research/rich-text-editor.md)
- [Toast — дослідження, контракт і стани](docs/ui/toast.md)
- [Переходи між блоками — дослідження, контракт і демо](docs/ui/section-navigator.md)
- [Правила шапок файлів](docs/file-headers.md)
- [Глобальна навігація](docs/page-navigation.md)
- [Універсальний п'ятизонний шаблон](docs/universal-page-layout.md)
- [Shell, тема й панелі](docs/shell.md)
- [План розвитку](docs/start-here.md)

## Запуск і перевірки

```bash
npm install
npm run dev
npm run check
npm run check:headers
npm run test:e2e
```

Робота відбувається тільки у `work`, без змін до `main`, `reserve` та `legacy`.

## UI SDK — Web Components та навичка для агентів

Проєкт працює на JavaScript + Vite без React. Для нього оголошені залежності `@ui-sdk/web` та `@ui-sdk/core` (зафіксована beta-версія); вони встановлюються через звичайне `npm install`. Поточні компоненти сайту не замінюються автоматично. Нові Web Components підключаються точково, через імпорт конкретного entry point, наприклад `import '@ui-sdk/web/dialog'`.

Навичка UI SDK із [vercel-labs/ui](https://github.com/vercel-labs/ui) розміщена в [`.agents/skills/ui-sdk/SKILL.md`](.agents/skills/ui-sdk/SKILL.md) разом із її вихідними довідниками; сумісні AI-агенти можуть прочитати її без окремого завантаження. Для роботи з API першочергово читати встановлені `node_modules/@ui-sdk/web/docs/llms.txt` та вибрані сторінки документації — вони відповідають фактичній версії бібліотеки. Якщо середовище не підхоплює навички автоматично, потрібно прямо вказати агенту шлях до `SKILL.md`.

**Пріоритет правил Pinguin:** `docs/conventions.md`, `docs/approved-ui-rules.md` і `docs/implementation-rules.md`. UI SDK — допоміжний інструмент; він не дозволяє створювати дублікати наявних `src/ui` компонентів, змінювати стилі без перевірки, вводити React або переносити код між `main` та `work`. Нові UI-компоненти потребують тестів та перевірок проєкту.

## Реєстр механізмів

[Єдина карта активних та припаркованих механізмів](docs/ui/mechanism-registry.md) — обов’язкова перевірка перед створенням нового коду. Демо голографічної фольги: `/tools` → «Ефекти».

## Локальне редагування Google Sheets

Якщо Service Account вже налаштований, виконайте `npm run glossary:connect -- --write`, потім перезапустіть `npm run dev`. Для першого підключення: `npm run glossary:connect -- --write "абсолютний шлях до JSON ключа" "ID або URL чинної книги Глосарій"`. Ключ зберігати поза Git; надати саме Service Account роль Редактор у книзі. Читання за посиланням лишається Reader. Команда перевіряє авторизоване читання, не змінює дані Sheets і записує локальний прапорець тільки після успіху. [Деталі](docs/ui/glossary.md).

## Єдиний стандарт колонок реєстрів
[Стабільні ключі колонок, правила читання та запису](docs/ui/sheet-columns.md) · [дослідження і аудит](docs/research/sheet-column-identity.md).

## Підготовка production V6

[`docs/release-readiness.md`](docs/release-readiness.md) — production-маршрути, вхід через чинні акаунти, режим work та критерії приймання. `npm run dev` залишає демо; `npm run build` за замовчуванням збирає реліз, `npm run build:work` — робочу версію. Для перевірки релізу: `npm run test:release`. Статус приймання OPEN.
