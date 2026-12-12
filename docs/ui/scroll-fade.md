# Scroll Fade — глобальний шарм країв прокрутки

Статус: OPEN до браузерного приймання.

## Дослідження

[Scroll Fade List, dqnamo](https://www.dqnamo.com/experiments/scroll-fade-list) використовує незалежні висоти верхнього/нижнього градієнта залежно від фактичної відстані до початку/кінця прокрутки, обмежені 76px. Події scroll об'єднуються в requestAnimationFrame; ResizeObserver реагує на зміну viewport і вмісту. Не переносимо React, список країн, рамку, висоту або білий фон. [Ticket](https://www.dqnamo.com/lab/ticket) має інше призначення.

V6 уже має градієнтні скляні краї RichTextEditor (blur 6px, tint 36%, extent 22px). Виносимо спільну поведінку і матеріал до Scroll Fade; не додаємо дубль поверх редактора. Auto layout лишається незмінним; contained використовує чинні header/stats-host як anchors, без зміни DOM документа, scrollport, padding, caret або синтаксичного шару. Механізм не замінює Scrollbar, SectionNavigator, PhotoCharm.

## API

`mountScrollFade(frame, { scrollers, maxFadeHeight = 76, topAnchor, bottomAnchor })` → `{ refresh, destroy }`.

- frame — нерухома рамка, що містить вертикальні scrollports (масив DOM-елементів; перший видимий активний). Для звичайної рамки без anchors — позиціонований контейнер із одним scrollport, який займає всю площу. Рамка та скролер мають бути окремими елементами. Розміри, overflow, native scrollbar і фокус належать споживачу.
- Звичайний режим: псевдоелементи зверху/знизу, поверхня з `--pg-scroll-fade-surface` (типово surface), actual scrollbar gutter виключений. Немає маскування самого тексту або перехоплення подій.
- Glass mode: передати чинні topAnchor/bottomAnchor (будь-який із них); той самий розрахунок змінює лише протяжність градієнтного краю від панелі. Саме скло панелі збережено навіть без overflow. У редакторі maxFadeHeight 22px через чинний токен. Кольори/радіус задаються семантичними токенами, не локальним skin.
- Верх: clamp(scrollTop,0,maxFadeHeight); низ: clamp(scrollHeight-clientHeight-scrollTop,0,maxFadeHeight); обидва 0 без overflow. Максимум також обмежено половиною viewport, щоб краї не перекривали весь вміст. Scroll, input, зміни DOM/видимості, resize; refresh після програмної зміни value. Один RAF; destroy очищує спостереження, атрибути, custom properties. Немає циклічної анімації; reduced motion не потребує переходів.
- Демо: «Ефекти» → Scroll Fade; чинні «Тексти» → contained редактор. Не змінюємо інші scrollports без явного підключення.

Перевірки: межі, короткий контент, зміни розмірів і вмісту, перемикання редактора, destroy, відсутність pointer interception. Візуальне приймання окремо.
