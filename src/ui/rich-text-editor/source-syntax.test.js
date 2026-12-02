/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SOURCE SYNTAX TESTS                                                       ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє позначення непарних тегів без змін коду.           ║
 * ║ ЗАЛЕЖНОСТІ: Node test і sourceTokens.                 ║
 * ║ ПУБЛІЧНИЙ API: Регресійні перевірки.                   ║
 * ║ ПРИНЦИП: Зберігає вихідний HTML без змін.         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { repairHtmlClosingTypos, sourceTokens } from './source-syntax.js';

function errors(value) {
  const parts = sourceTokens(value, 'html');
  assert.equal(parts.map(([, text]) => text).join(''), value);
  return parts.filter(([kind]) => kind === 'error').map(([, text]) => text);
}

test('HTML syntax flags missing ends, stray ends and unfinished tags without altering source', () => {
  assert.deepEqual(errors('<p><strong>Опис</p><br></i><section'), ['<strong>', '</i>', '<section']);
  assert.deepEqual(errors('<section><h3>Опис</h3>'), ['<section>']);
  assert.deepEqual(errors('<div class="незавершене'), ['<div class="незавершене']);
  assert.deepEqual(errors('<p><strong>Опис</strong></p><br>'), []);
});

test('HTML syntax leaves optional ends, void elements and quoted angles alone', () => {
  assert.deepEqual(errors('<ul><li>А<li>Б</ul><p>Текст<p>Інший<br><img alt="a > b">'), []);
  assert.deepEqual(errors('<table><tr><td>А<td>Б</table>'), []);
  assert.deepEqual(errors('<script>const text = "<strong>";</script><!-- <b> -->'), []);
  assert.deepEqual(errors('<dl><dt>Назва<dd>Вміст</dl>'), []);
  assert.deepEqual(errors('a < 4 &amp; &lt;strong&gt;'), []);
});

test('HTML syntax flags the opening tags entered in place of closing p and li', () => {
  const input = '<ul>\n<li>Нормалізація психоемоційного стану.<li>\n<li>Стабілізація функціонування ЦНС.</li>\n</ul>'
    + '\n<p>Проконсультуйтеся з лікарем.<p>\n<p>Протипоказання.</p>';
  assert.deepEqual(errors(input), ['<li>', '<p>']);
  assert.deepEqual(errors(input.replace('стану.<li>', 'стану.</li>').replace('лікарем.<p>', 'лікарем.</p>')), []);
  assert.deepEqual(errors('<ul><li>Один<li>Другий</ul><p>Перший<p>Другий'), []);
  assert.deepEqual(errors('<p>Перший</p><p></p><p>Другий</p>'), []);
});

test('HTML repair closes unequivocal mistyped headings and inline tags without changing real nesting', () => {
  assert.equal(repairHtmlClosingTypos('<h3>Склад<h3>\n<p>Опис</p>'), '<h3>Склад</h3>\n<p>Опис</p>');
  assert.equal(repairHtmlClosingTypos('<p><strong>Опис<strong></p>'), '<p><strong>Опис</strong></p>');
  assert.equal(repairHtmlClosingTypos('<section>Опис<section>'), '<section>Опис</section>');
  const legitimate = '<div>Зовнішній<div>\n<p>Вкладений</p></div></div><ul><li>Перший<li>\n<p>Другий</p></li></ul>';
  assert.equal(repairHtmlClosingTypos(legitimate), legitimate);
  assert.deepEqual(errors('<h3>Склад<h3>\n<p>Опис</p>'), ['<h3>']);
});
