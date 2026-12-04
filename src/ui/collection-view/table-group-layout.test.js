/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GROUP LAYOUT TESTS                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Межі груп упорядкованих табличних рядків.                                        ║
 * ║ ЗАЛЕЖНОСТІ: DOM rows.                                  ║
 * ║ ПУБЛІЧНИЙ API: syncTableGroupEdges(rows).                                                             ║
 * ║ ПРИНЦИП: Межі груп незалежні від типу та кількості комірок.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncTableGroupEdges } from './table-group-layout.js';

function row(kind = 'data') {
  const attrs = new Set(kind === 'separator' || kind === 'heading' ? ['data-pg-table-' + kind] : []);
  return { hasAttribute: name => attrs.has(name), toggleAttribute(name, force) { force ? attrs.add(name) : attrs.delete(name); } };
}
const edges = rows => rows.map(r => ['data-pg-group-start','data-pg-group-end'].map(key => r.hasAttribute(key)));
test('groups use document order, not cell layout or stale previous flags', () => {
  const a = row(), gap = row('separator'), h = row(), field = row(), heading = row('heading'), z = row();
  syncTableGroupEdges([a,gap,h,field,heading,z]);
  assert.deepEqual(edges([a,gap,h,field,heading,z]), [[true,true],[false,false],[true,false],[false,true],[false,false],[true,true]]);
  syncTableGroupEdges([a,h,gap,field,z,heading]);
  assert.deepEqual(edges([a,h,gap,field,z,heading]), [[true,false],[false,true],[false,false],[true,false],[false,true],[false,false]]);
  syncTableGroupEdges([field]);
  assert.deepEqual(edges([field]), [[true,true]]);
});
