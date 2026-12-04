/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS MANIFEST
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Реєструє окрему сторінку брендів.
 * ║ ЗАЛЕЖНОСТІ: Page Registry, index.js.
 * ║ ПУБЛІЧНИЙ API: manifest, TABS.
 * ║ ПРИНЦИП: Спільний Shell та локальні вкладки.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

export const TABS=Object.freeze([
  {id:'brands',label:'Бренди',scroll:'contained'},
  {id:'lines',label:'Лінійки',scroll:'contained'},
]);
export const manifest=Object.freeze({
  id:'brands',title:'Бренди',route:'/brands',type:'collection',
  navigation:{icon:'table-2',order:5.25,tabs:TABS},
  load:()=>import('./index.js'),
});
