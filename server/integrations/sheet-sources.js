/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET SOURCES
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Каталог книг і дозволених операцій читання.
 * ║ ЗАЛЕЖНОСТІ: Node.js, injected credentials/authorization.
 * ║ ПУБЛІЧНИЙ API: sheetSources, resolveReadSource()
 * ║ ПРИНЦИП: Server only, fail closed, no arbitrary ranges.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { resolveSheetOperation } from '../../src/core/sheet-access.js';

const book = (environmentKey, sheets) => Object.freeze({
  environmentKey, sheets: Object.freeze(sheets),
});

export const sheetSources = Object.freeze({
  main: book('SPREADSHEET_ID', ['Banned', 'Brands', 'BrandLines', 'Glossary',
    'Mapper_Marketplaces', 'Mapper_Categories', 'Mapper_Characteristics', 'Mapper_Options',
    'Mapper_MP_Categories', 'Mapper_MP_Characteristics', 'Mapper_MP_Options',
    'Mapper_Map_Categories', 'Mapper_Map_Characteristics', 'Mapper_Map_Options',
    'Характеристики', 'Аркуш26', 'АЛО КАТЕГОРІЇ!']),
  products: book('SPREADSHEET_ID_PRODUCTS',
    ['Products', 'ProductVariants', 'ProductGroups', 'RedirectTarget', 'Banners', 'Blog']),
  texts: book('SPREADSHEET_ID_TEXTS',
    ['mogutaBADTexts', 'mogutaexts', 'property', 'blog_export', 'text-SM', 'text-FS',
      'etalon-nameFormed', 'Glossary']),
  translations: book('SPREADSHEET_ID_TRANSLATIONS', ['Terms', 'ServingForms', 'EAdditives', 'EAdditiveGuide', 'Corrections', 'Units', 'ScientificNames', 'BrandedIngredients', 'Morphology', 'Connectors', 'Normalization', 'BannedClaims', 'Brands']),
  price: book('SPREADSHEET_ID_PRICE', ['Price']),
  users: book('SPREADSHEET_ID_USERS',
    ['Users', 'Roles', 'PermissionsCatalog', 'RolePermissions', 'Tasks']),
});

// Explicit public operations can also be resolved by the future server transport.
// Private price/users books stay in the inventory, not in the browser allowlist.
export function resolveReadSource(key, environment = process.env) {
  const source = resolveSheetOperation(key);
  const id = environment[sheetSources[source.book].environmentKey];
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Sheet source is not configured');
  }
  const [first, last] = source.columns.split(':');
  return Object.freeze({
    spreadsheetId: id,
    range: source.book==='translations'?"'"+source.sheet+"'":"'" + source.sheet + "'!" + first + '1:' + last + source.maxRows,
    maxRows: source.maxRows,
  });
}
