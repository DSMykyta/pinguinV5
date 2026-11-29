/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірки схеми і буквального перекладу.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Без приватних даних, довільного коду або залежності від UI.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlossary,TERM_COLUMNS,FORM_COLUMNS,parseGlossaryCsv,setGlossary,getGlossary,loadGlossary} from './glossary.js';
const terms=[TERM_COLUMNS,
 ['ingredient.blend','ingredient','суміш молочних білків','смесь молочных белков','milk protein blend'],
 ['ingredient.whey','ingredient','концентрат сироваткового білка','концентрат сывороточного белка','whey protein concentrate'],
 ['ingredient.milk','ingredient','концентрат молочного білка','концентрат молочного белка','milk protein concentrate'],
 ['ingredient.concentrate','ingredient','концентрат','концентрат','concentrate'],
 ['nutrient.energy','nutrient','Калорії','Калории','Calories','','','','nutrition',1],
 ['nutrient.fat','nutrient','Жири','Жиры','Fat','','','total fat','nutrition',2]];
const forms=[FORM_COLUMNS,['serving.capsule','капсула','капсула','capsule','капсули','капсул','капсули','капсулы','капсул','капсулы','capsules']];
const sample='Суміш молочних білків (концентрат сироваткового білка, концентрат молочного білка) – 25%';
test('longest literal term preserves separators and quantities',()=>{
 const g=createGlossary({terms,servingForms:forms});
 assert.equal(g.translate(sample,'ru'),'Смесь молочных белков (концентрат сывороточного белка, концентрат молочного белка) – 25%');
 assert.equal(g.translate(sample,'en'),'Milk protein blend (whey protein concentrate, milk protein concentrate) – 25%');
 assert.equal(g.translate('неконцентрат, невідомий інгредієнт','en'),'неконцентрат, невідомий інгредієнт');
 assert.equal(g.find('total fat',new Set(['nutrient'])).id,'nutrient.fat');
 assert.deepEqual(g.template('nutrition').map(t=>t.id),['nutrient.energy','nutrient.fat']);
 assert.equal(g.form('capsules').ru[1],'капсулы');
});
test('CSV quotes, BOM and invalid schema; failed replacement preserves active data',async()=>{
 assert.deepEqual(parseGlossaryCsv('\uFEFFa,b\r\n"one,two","a""b"\r\n'),[['a','b'],['one,two','a"b']]);
 assert.throws(()=>parseGlossaryCsv('"unclosed'));
 const g=setGlossary({terms,servingForms:forms});
 assert.throws(()=>setGlossary({terms:[TERM_COLUMNS,terms[1],terms[1]]}));
 assert.equal(getGlossary(),g);
 assert.equal(await loadGlossary({force:true,fetcher:async()=>({ok:false})}),g);
});
