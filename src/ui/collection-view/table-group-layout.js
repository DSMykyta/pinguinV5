/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GROUP LAYOUT                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Межі груп упорядкованих табличних рядків.                                        ║
 * ║ ЗАЛЕЖНОСТІ: DOM rows.                                  ║
 * ║ ПУБЛІЧНИЙ API: syncTableGroupEdges(rows).                                                             ║
 * ║ ПРИНЦИП: Межі груп незалежні від типу та кількості комірок.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

// The caller supplies document order (also when drag commits before the DOM move).
export function syncTableGroupEdges(rows) {
  const list = Array.from(rows);
  const isGap = row => !row || row.hasAttribute('data-pg-table-separator') ||
    row.hasAttribute('data-pg-table-heading');
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const group = !isGap(row);
    row.toggleAttribute('data-pg-group-start', group && isGap(list[i - 1]));
    row.toggleAttribute('data-pg-group-end', group && isGap(list[i + 1]));
  }
}
