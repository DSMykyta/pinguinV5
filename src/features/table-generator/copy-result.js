/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE COPY                                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Копіювання коду з перевіркою та сповіщенням.                                          ║
 * ║ ЗАЛЕЖНОСТІ: Table result, injected writeText and notify.                                           ║
 * ║ ПУБЛІЧНИЙ API: copyTableResult().                                                                  ║
 * ║ ПРИНЦИП: Успіх лише після clipboard resolve.                                                       ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { copyText } from '../../core/clipboard.js';

// One readiness rule for both the live action group and the clipboard guard.
export function getCopyIssue(result, format) {
  if (!['html', 'br'].includes(format)) throw new RangeError('Unknown export format');
  if (result.errors.length) return { message: result.errors[0].message, type: 'error' };
  const value = result[format];
  if (!value || (format === 'br' && !value.replace(/<br>/g, '').trim())) {
    return { message: 'Немає заповнених рядків для копіювання.', type: 'warning' };
  }
  return null;
}

export async function copyTableResult({ result, format, clipboard, writeText, notify }) {
  const issue = getCopyIssue(result, format);
  if (issue) {
    notify(issue.message, { type: issue.type });
    return false;
  }
  const value = result[format];
  try {
    const status = await copyText(value, { clipboard: clipboard ?? (writeText ? { writeText } : undefined) });
    if (status === 'unchanged') return true;
  } catch {
    notify('Помилка копіювання', { type: 'error' });
    return false;
  }
  notify(format === 'html' ? 'Таблицю складу скопійовано' : 'Склад на 1 порцію скопійовано', { type: 'success' });
  return true;
}
