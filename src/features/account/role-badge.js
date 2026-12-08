/**
 * ╔ PINGUIN NEXT — ROLE BADGE
 * ╠ ПРИЗНАЧЕННЯ: Однакове позначення ролей у кабінеті та реєстрі.
 * ║ ЗАЛЕЖНОСТІ: Shared Badge.
 * ║ ПУБЛІЧНИЙ API: ROLE_LABELS, createRoleBadge().
 * ║ ПРИНЦИП: Спільні компоненти та перевірена сервером сесія.
 * ╚
 */
import { createBadge } from '../../ui/badge/badge.js';
export const ROLE_LABELS=Object.freeze({admin:'Адміністратор',editor:'Редактор',viewer:'Переглядач'});
const tones=Object.freeze({admin:'main',editor:'secondary',viewer:'neutral'});
export function createRoleBadge(role){
  return createBadge({variant:'text',value:ROLE_LABELS[role]??String(role??''),tone:tones[role]??'neutral',appearance:'soft',label:'Роль'}).element;
}
