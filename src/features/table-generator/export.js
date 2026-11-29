/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE EXPORT                                                                        ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: HTML/BR код та перевірка готовності документа.                                        ║
 * ║ ЗАЛЕЖНОСТІ: Serving language, snapshot.                                                            ║
 * ║ ПУБЛІЧНИЙ API: exportHtml(), exportBr(), getTableResult().                                         ║
 * ║ ПРИНЦИП: Чисті функції без DOM, storage або clipboard.                                             ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { isServingHeader, isServingValueInvalid } from './serving-language.js';
import { resolveTableCapabilities } from './capabilities.js';

// Preserve legacy normalization; escape text before introducing fixed markup.
function sanitize(text, preserveSource = false) {
  const value = text.trim();
  const normalized = preserveSource ? value : value.replace(/МСМ/g, 'MSM').replace(/(\d+),(\d+)/g, '$1.$2');
  return normalized.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function exportedText(text, row) {
  const escaped = sanitize(text, row.preserveSource);
  // Imported prose retains paragraph boundaries in the rendered result.
  return row.preserveSource && row.layout === 'single' && row.inputMode === 'field'
    ? escaped.replace(/\r\n|\r|\n/g, '<br>') : escaped;
}
function twoCells(row) {
  return row.layout === 'two' && row.kind !== 'heading';
}
function hasContent(row) {
  if (row.kind === 'separator') return false;
  const right = twoCells(row) ? row.value.trim() : '';
  if (row.isTemplate && !right) return false;
  return Boolean(row.name.trim() || right);
}
function cellContent(text, row) {
  let content = exportedText(text, row).replace(/\(([^)]+)\)/g, '<em>($1)</em>');
  if (row.italic) content = '<em>' + content + '</em>';
  if (row.kind === 'header' || row.bold) content = '<strong>' + content + '</strong>';
  return content;
}
export function exportHtml(entries) {
  const output = [];
  let open = false;
  function closeTable() {
    if (open) output.push('</tbody></table>');
    open = false;
  }
  for (const row of entries) {
    if (row.kind === 'separator') { closeTable(); continue; }
    if (!hasContent(row)) continue;
    if (row.kind === 'heading') {
      closeTable();
      output.push('<h3>' + sanitize(row.name, row.preserveSource) + '</h3>');
      continue;
    }
    if (!open) { output.push('<table><tbody>'); open = true; }
    const tag = ['header', 'subheader'].includes(row.kind) ? 'th' : 'td';
    const colspan = row.layout === 'merged' ? ' colspan="2"' : '';
    const left = '<' + tag + colspan + '>' + cellContent(row.name, row) + '</' + tag + '>';
    const right = twoCells(row) ? '<' + tag + '>' + cellContent(row.value, row) + '</' + tag + '>' : '';
    output.push('<tr>' + left + right + '</tr>');
  }
  closeTable();
  return output.join('');
}
export function exportBr(entries) {
  const output = [];
  for (const row of entries) {
    if (row.kind === 'separator') { output.push('<br>'); continue; }
    if (!hasContent(row)) continue;
    const left = isServingHeader(row) ? '' : exportedText(row.name, row);
    const right = twoCells(row) ? sanitize(row.value, row.preserveSource) : '';
    let line = [left, right].filter(Boolean).join(' ');
    if (!line) continue;
    // Legacy BR keeps strong hierarchy but ignores italic.
    if (row.bold || ['header', 'subheader', 'heading'].includes(row.kind)) line = '<strong>' + line + '</strong>';
    output.push(line + '<br>');
  }
  return output.join('');
}
export function getTableResult({ entries, language }, overrides) {
  const capabilities = resolveTableCapabilities(overrides);
  const errors = [];
  for (const row of entries) {
    if (!isServingHeader(row)) continue;
    const hasServing = row.layout === 'two' && Boolean(row.value.trim());
    if (!hasServing && capabilities.requiredServingGuard) {
      errors.push({ code: 'missing-serving', id: row.id, message: 'Заповніть розмір порції у заголовку харчової цінності.' });
    } else if ((hasServing && isServingValueInvalid(row.value, language, capabilities)) ||
      (capabilities.servingLanguageGuard && row.name !== (language === 'ua' ? 'Харчова цінність' : 'Пищевая ценность'))) {
      errors.push({ code: 'serving-language', id: row.id, message: 'Перевірте мову заголовка та розміру порції.' });
    }
  }
  const html = exportHtml(entries);
  const br = exportBr(entries);
  if (!html && !errors.length) errors.push({ code: 'empty', message: 'Немає заповнених рядків для копіювання.' });
  return { html, br, errors };
}
