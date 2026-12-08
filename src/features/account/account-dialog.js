/**
 * ╔ PINGUIN NEXT — ACCOUNT DIALOG
 * ╠ ПРИЗНАЧЕННЯ: Показує підтверджений сервером профіль поточного користувача.
 * ║ ЗАЛЕЖНОСТІ: спільні Dialog, Input.
 * ║ ПУБЛІЧНИЙ API: showAccountDialog().
 * ║ ПРИНЦИП: Лише власний профіль; без локальної копії облікової бази.
 * ╚
 */
import { showDialog } from '../../ui/dialog/dialog.js';
import { createInput } from '../../ui/input/input.js';

const ROLE_LABELS = Object.freeze({admin:'Адміністратор',editor:'Редактор',viewer:'Переглядач'});

export async function showAccountDialog(user) {
  const content = document.createElement('div');
  const fields = [
    ['Ім’я', user.display_name || user.username],
    ['Логін', user.username],
    ['Роль', ROLE_LABELS[user.role] || user.role],
    ['ID користувача', user.id],
  ].map(([label,value]) => createInput({label,value,readOnly:true}));
  content.append(...fields.map(field => field.element));
  try {
    return await showDialog({title:'Кабінет',content,confirmText:'Закрити'});
  } finally {
    fields.forEach(field => field.destroy());
  }
}
