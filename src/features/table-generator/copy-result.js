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

export async function copyTableResult({ result, format, writeText, notify }) {
  if (!['html', 'br'].includes(format)) throw new RangeError('Unknown export format');
  if (result.errors.length) {
    notify(result.errors[0].message, { type: 'error' });
    return false;
  }
  const value = result[format];
  if (!value || (format === 'br' && !value.replace(/<br>/g, '').trim())) {
    notify('Немає заповнених рядків для копіювання.', { type: 'warning' });
    return false;
  }
  try {
    await writeText(value);
  } catch {
    notify('Помилка копіювання', { type: 'error' });
    return false;
  }
  notify(format === 'html' ? 'Таблицю складу скопійовано' : 'Склад на 1 порцію скопійовано', { type: 'success' });
  return true;
}
