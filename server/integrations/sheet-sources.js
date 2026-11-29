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
  translations: book('SPREADSHEET_ID_TRANSLATIONS', ['Terms', 'ServingForms']),
  price: book('SPREADSHEET_ID_PRICE', ['Price']),
  users: book('SPREADSHEET_ID_USERS',
    ['Users', 'Roles', 'PermissionsCatalog', 'RolePermissions', 'Tasks']),
});

// Only schema-audited dictionary sources are enabled; catalog is not permission.
const operations = Object.freeze({
  banned: Object.freeze({ book: 'main', sheet: 'Banned', columns: 'A:Z', maxRows: 10000 }),
  glossary: Object.freeze({ book: 'main', sheet: 'Glossary', columns: 'A:Z', maxRows: 10000 }),
  translationTerms: Object.freeze({ book: 'translations', sheet: 'Terms', columns: 'A:K', maxRows: 10000 }),
  translationForms: Object.freeze({ book: 'translations', sheet: 'ServingForms', columns: 'A:L', maxRows: 10000 }),
});

export function resolveReadSource(key, environment = process.env) {
  if (typeof key !== 'string' || !Object.hasOwn(operations, key)) {
    throw new Error('Unsupported sheet read operation');
  }
  const source = operations[key];
  const id = environment[sheetSources[source.book].environmentKey];
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Sheet source is not configured');
  }
  const [first, last] = source.columns.split(':');
  return Object.freeze({
    spreadsheetId: id,
    range: "'" + source.sheet + "'!" + first + '1:' + last + source.maxRows,
    maxRows: source.maxRows,
  });
}
