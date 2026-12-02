/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PHOTO GALLERY MODEL
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Незалежна модель і правила фотографій.
 * ║ ЗАЛЕЖНОСТІ: Немає.
 * ║ ПУБЛІЧНИЙ API: parsePhotoUrls(), resolveVariantPhotos(), photoFilename(), validatePhotoFile(), movePhoto().
 * ║ ПРИНЦИП: Не знає про DOM, товар або сховище.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

export const MAX_PHOTOS = 10;
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
export function parsePhotoUrls(raw) {
  if (typeof raw === 'string') {
    raw = raw.trim();
    if (!raw) return [];
    try { raw = JSON.parse(raw); } catch { raw = [raw]; }
  }
  if (typeof raw === 'string') raw = [raw];
  return Array.isArray(raw) ? raw.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim()) : [];
}
export function resolveVariantPhotos(variant, parent) {
  const own = parsePhotoUrls(variant), base = parsePhotoUrls(parent);
  return own.length === 0 ? base : own.length === 1 ? [own[0], ...base.slice(1)] : own;
}
export function photoFilename(baseName, position, entry) {
  const base = String(baseName || '').normalize('NFKC').trim()
    .replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^[-.]+|[-.]+$/g, '') || 'photo';
  const type = entry.file?.type || '';
  const ext = ({'image/jpeg':'jpg','image/svg+xml':'svg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif'})[type]
    || (entry.file?.name || entry.url || '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i)?.[1]?.toLowerCase() || 'jpg';
  return base + '_' + (position + 1) + '.' + ext;
}
export function validatePhotoFile(file, maxBytes = MAX_PHOTO_BYTES) {
  if (!file || !file.size) return 'Порожній або недоступний файл.';
  if (!String(file.type).startsWith('image/')) return 'Файл не є зображенням.';
  if (file.size > maxBytes) return 'Зображення перевищує дозволений розмір.';
  return '';
}
export function movePhoto(entries, from, to) {
  if (![from, to].every(i => Number.isInteger(i) && i >= 0 && i < entries.length)) return [...entries];
  const copy = [...entries];
  copy.splice(to, 0, copy.splice(from, 1)[0]);
  return copy;
}
