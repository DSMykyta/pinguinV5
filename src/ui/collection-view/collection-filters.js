/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COLLECTION COLUMN FILTERS                                   ║
 * ╠══════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Scalar/list values, AND/OR matching and contextual counts.     ║
 * ║ ЗАЛЕЖНОСТІ: Standard JavaScript only.                                     ║
 * ║ ПУБЛІЧНИЙ API: getFilterValue(s), matchesColumnFilters, getColumnOptions.   ║
 * ║ ПРИНЦИП: Pure data logic; no DOM, persistence or duplicate collection state.║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

const collator = new Intl.Collator('uk', { numeric: true, sensitivity: 'base' });

export function getFilterValue(row, column) {
  const value = column.filterValue ? column.filterValue(row) : row[column.key];
  return String(value ?? '');
}

export function getFilterValues(row, column) {
  const value = column.filterValue ? column.filterValue(row) : row[column.key];
  const values = Array.isArray(value) ? value : [value];
  return values.length ? [...new Set(values.map(item => String(item ?? '')))] : [''];
}

export function matchesColumnFilters(row, columns, filters, exceptKey = null) {
  return columns.every(column => column.key === exceptKey || !filters.has(column.key) ||
    getFilterValues(row, column).some(value => filters.get(column.key).has(value)));
}

export function getColumnOptions(rows, column, matchingRows) {
  const counts = new Map();
  for (const row of rows) for (const value of getFilterValues(row, column)) counts.set(value, 0);
  for (const row of matchingRows) {
    for (const value of getFilterValues(row, column)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].map(([value, count]) => ({ value, label: value || 'Порожньо', count }))
    .sort((a, b) => a.value === '' ? 1 : b.value === '' ? -1 : collator.compare(a.label, b.label));
}
