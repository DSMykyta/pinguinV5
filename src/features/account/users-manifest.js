/**
 * ╔ PINGUIN NEXT — USERS MANIFEST
 * ╠ ПРИЗНАЧЕННЯ: Реєструє приховану для неадміністраторів сторінку.
 * ║ ЗАЛЕЖНОСТІ: Page Registry.
 * ║ ПУБЛІЧНИЙ API: manifest.
 * ║ ПРИНЦИП: Спільні компоненти та перевірена сервером сесія.
 * ╚
 */
export const manifest=Object.freeze({id:'users',title:'Користувачі',route:'/users',type:'collection',load:()=>import('./users-page.js')});
