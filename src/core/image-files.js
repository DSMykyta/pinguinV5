/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE FILE TRANSPORT
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Завантажує файл з URL із контролем розміру.
 * ║ ЗАЛЕЖНОСТІ: Browser Fetch, File.
 * ║ ПУБЛІЧНИЙ API: fetchImageFile().
 * ║ ПРИНЦИП: Без UI, проксі, токенів або збереження.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export async function fetchImageFile(address, { signal, maxBytes } = {}) {
  const url = new URL(address);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error('Неприпустимий URL.');
  const response = await fetch(url.href, { signal, credentials: 'omit' });
  if (!response.ok) throw Error('HTTP ' + response.status);
  if (Number(response.headers.get('content-length')) > maxBytes) throw Error('Файл завеликий.');
  const blob = await response.blob();
  if (!blob.size || blob.size > maxBytes || !blob.type.startsWith('image/')) throw Error('Неприпустимий файл зображення.');
  return new File([blob], url.pathname.split('/').pop() || 'photo', { type: blob.type });
}
