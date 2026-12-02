/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LINK DEMO                                                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Демонструє нативні текстові та зовнішні посилання.                                        ║
 * ║ ЗАЛЕЖНОСТІ: ../../ui/link/link.js.                                                                     ║
 * ║ ПУБЛІЧНИЙ API: createLinkDemo().                                                                       ║
 * ║ ПРИНЦИП: Демо в робочій області, оформлення належить shared Link.                                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createLink } from '../../ui/link/link.js';

export function createLinkDemo() {
  const element = document.createElement('section');
  element.id = 'pg-tools-link-demo';
  element.className = 'pg-tools-link-demo';
  const title = document.createElement('h3');
  title.textContent = 'Посилання — createLink()';
  const paragraph = document.createElement('p');
  const native = document.createElement('a');
  native.href = '#pg-tools-link-demo';
  native.textContent = 'звичайне посилання';
  paragraph.append('Текст із ', native, ' та ', createLink({
    label: 'зовнішнім посиланням',
    href: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/link.md',
    newTab: true,
  }), '.');
  const row = createLink({
    label: 'Документація компонента',
    href: 'https://github.com/DSMykyta/pinguinV5/blob/work/docs/ui/link.md',
    variant: 'row', icon: 'file-text', newTab: true,
  });
  element.append(title, paragraph, row);
  return element;
}
