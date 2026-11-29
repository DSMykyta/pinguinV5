/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE EXPORT TESTS                                                                  ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Golden fixtures, escaping, validation.                                                ║
 * ║ ЗАЛЕЖНОСТІ: Node test, legacy fixtures, exporter.                                                  ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                        ║
 * ║ ПРИНЦИП: Без DOM, перевірка фактичних рядків.                                                      ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exportHtml, exportBr, getTableResult } from './export.js';
import {setGlossary,TERM_COLUMNS,CORRECTION_COLUMNS} from '../../core/glossary.js';
import {getCopyIssue,copyTableResult} from './copy-result.js';
const fixtures = JSON.parse(readFileSync(new URL('../../../docs/research/fixtures/table-generator-legacy.json', import.meta.url), 'utf8')).exports;
function fromLegacy(rows) {
  return rows.map(({ left, right, classes }, index) => ({
    id: 'entry-' + (index + 1), name: left, value: right,
    kind: classes.includes('new-table') ? 'separator' : classes.includes('h3') ? 'heading' :
      classes.includes('th-strong') ? 'header' : classes.includes('th') ? 'subheader' : 'data',
    layout: classes.includes('colspan2') ? 'merged' : classes.includes('single') ? 'single' : 'two',
    isTemplate: classes.includes('added'), bold: classes.includes('bold'), italic: classes.includes('italic'),
  }));
}
for (const fixture of fixtures) test('legacy golden: ' + fixture.id, () => {
  const entries = fromLegacy(fixture.rows);
  const language = entries.some(row => row.name === 'Харчова цінність') ? 'ua' : 'ru';
  const result = getTableResult({ entries, language });
  const safe = fixture.id === 'escaping-defect';
  assert.equal(result.html, safe ? '<table><tbody><tr><td>A &amp; B &lt; C</td><td>&gt; 2 мг</td></tr></tbody></table>' : fixture.html);
  assert.equal(result.br, safe ? 'A &amp; B &lt; C &gt; 2 мг<br>' : fixture.br);
  assert.equal(Boolean(result.errors.length), fixture.blocked);
});
function row(fields = {}) {
  return { id: 'entry-1', name: '', value: '', kind: 'data', layout: 'two', isTemplate: false, bold: false, italic: false, ...fields };
}
test('escaping includes quotes and prevents user markup', () => {
  const entries = [row({name: '<img src=x onerror="x"> & \'a\'', value: '<script>bad</script>'})];
  assert.equal(exportHtml(entries), '<table><tbody><tr><td>&lt;img src=x onerror=&quot;x&quot;&gt; &amp; &#39;a&#39;</td><td>&lt;script&gt;bad&lt;/script&gt;</td></tr></tbody></table>');
  assert.equal(exportBr(entries).includes('<script>'), false);
});
test('hidden content cannot create empty table or leak into result', () => {
  const entries = [row({kind:'separator'}), row({layout:'single',value:'hidden'}), row({kind:'heading',value:'hidden'}), row({kind:'separator'})];
  assert.equal(exportHtml(entries), '');
  assert.equal(exportBr(entries), '<br><br>');
  assert.equal(getTableResult({entries, language:'ru'}).errors[0].code, 'empty');
});
test('all serving headers and explicit ingredient blocks validated', () => {
  const good = row({kind:'header', name:'Харчова цінність', value:'100 грам'});
  const wrong = row({id:'entry-2',kind:'header',name:'Харчова цінність',value:'100 грамм'});
  const missing = row({id:'entry-3',kind:'header',name:'Харчова цінність',layout:'single',value:'100 грам'});
  const result = getTableResult({entries:[good,wrong,missing],language:'ua'});
  assert.deepEqual(result.errors.map(e => [e.code,e.id]), [['serving-language','entry-2'],['missing-serving','entry-3']]);
  assert.equal(getTableResult({entries:[good],language:'ua'}).errors.length,0);
  const ingredients = row({name:'Інгредієнти',kind:'header',layout:'single'});
  assert.ok(getTableResult({entries:[ingredients],language:'ua'}).errors.some(e=>e.message.startsWith('Missing Ingredients:')));
  assert.equal(getTableResult({entries:[ingredients,row({id:'entry-2',name:'Лецитин',layout:'single'})],language:'ua'}).errors.length,0);
  assert.equal(getTableResult({entries:[row({name:'Пищевая ценность',kind:'header',value:'2 капсули'})],language:'ua'}).errors[0].code,'serving-language');
});


test('copy readiness rejects joined known serving units in both languages', () => {
  for (const [language, name, valid] of [
    ['ua', 'Харчова цінність', '100 грам'],
    ['ru', 'Пищевая ценность', '100 грамм'],
  ]) {
    for (const value of ['100грамм', '100таблеток', '25мл']) {
      const result = getTableResult({ entries: [row({ kind: 'header', name, value })], language });
      assert.equal(result.errors[0].code, 'serving-language');
    }
    assert.equal(getTableResult({ entries: [row({ kind: 'header', name, value: valid })], language }).errors.length, 0);
  }
});

test('critical nutrition QA blocks both formats until corrected; warning does not block', () => {
  const entries = [
    row({ kind: 'header', name: 'Харчова цінність', value: '100 грам' }),
    row({ id: 'entry-2', name: 'Жири', value: '7.45 г' }),
    row({ id: 'entry-3', name: '- насичені', value: '50 г' }),
    row({ id: 'entry-4', name: 'Вуглеводи', isTemplate: true }),
  ];
  const snapshot = { entries, language: 'ua' };
  let result = getTableResult(snapshot);
  assert.ok(result.errors.some(e => e.id === 'entry-2' && e.message.startsWith('Fat Error:')));
  assert.equal(getTableResult(snapshot, { nutritionQualityHints: false }).errors.length, 1);
  assert.equal(getTableResult(snapshot, { nutritionQualityGuard: false }).errors.length, 0);
  entries[2].value = '5 г';
  assert.equal(getTableResult(snapshot).errors.length, 0);
  entries[2].value = '50 МО';
  assert.equal(getTableResult(snapshot).errors.length, 0);
});


test('confirmed spelling errors block both copy formats but unknown terms do not', async()=>{
  setGlossary({terms:[TERM_COLUMNS,[45,'amino_acid','Гістидин','Гистидин','Histidine']],corrections:[CORRECTION_COLUMNS,[1,'ua','Гістідін','Terms',45,'label_or_ingredient','approved']]});
  const bad=row({name:'Гістідін',value:'1000 мг'});
  const unknown=row({name:'Невідомий компонент',value:'1000 мг'});
  const fixed={...bad,name:'Гістидин'};
  const result=entry=>getTableResult({entries:[entry],language:'ua'});
  for(const format of ['html','br']){
    assert.equal(result(bad).errors[0].code,'glossary-correction');
    assert.ok(getCopyIssue(result(bad),format));
    assert.equal(await copyTableResult({result:result(bad),format,writeText:()=>assert.fail('blocked clipboard'),notify:()=>{}}),false);
    assert.equal(getCopyIssue(result(unknown),format),null);
    assert.equal(getCopyIssue(result(fixed),format),null);
    assert.equal(getCopyIssue(result({...bad,isTemplate:true,value:''}),format)?.type,'error'); // empty result, not a glossary error
  }
  const ingredientEntries=[row({id:'header',kind:'header',layout:'single',name:'Інгредієнти'}),row({id:'ingredient',layout:'single',name:'Гістідін, невідомий',inputMode:'field'})];
  assert.ok(getTableResult({entries:ingredientEntries,language:'ua'}).errors.some(e=>e.id==='ingredient'&&e.code==='glossary-correction'));
});
