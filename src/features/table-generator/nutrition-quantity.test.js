/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION QUANTITY TESTS
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка кількостей та мовних одиниць.
 * ║ ЗАЛЕЖНОСТІ: Node test, Nutrition Quantity, Model, Export.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Не перераховує активність у масу.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getQuantityIssue, isAmountSyntax, translateQuantity } from './nutrition-quantity.js';
import { createTableModel } from './model.js';
import { getTableResult } from './export.js';
import { resolveTableCapabilities } from './capabilities.js';

test('quantity syntax admits label units, equivalents, activity, range and explicit compound measurements', () => {
  for (const value of ['0 г','5 г','250 мг','325 мкг RE','900 mcg RAE','306 мкг DFE (180 мкг фолієвої кислоти)','16 мг NE','12 мг α-TE','10 мкг (400 МО)','5 млрд КУО','5 × 10^9 CFU†','2 500 HUT/400 мг','500 FCC ALU','398 kJ / 94 kcal','≤ 5,25 мкг','10–20 mg','1,500 mcg','0','25 %']) assert.ok(isAmountSyntax(value),value);
  for (const value of ['10','abc','мг','-5 г','25 xyz','25 г 50%','5 мг (довільний текст)','5 г /','1/0 г','20–10 мг','5 г · 10 г','5 г abc']) assert.equal(isAmountSyntax(value),false,value);
  assert.ok(isAmountSyntax('10','Калорії'));
});
test('language switch keeps magnitudes and international enzyme/ vitamin equivalent codes', () => {
  assert.equal(translateQuantity('10 мкг (400 IU)','ua'),'10 мкг (400 МО)');
  assert.equal(translateQuantity('5 млрд КУО','ru'),'5 млрд КОЕ');
  assert.equal(translateQuantity('5 тыс. КОЕ','ua'),'5 тис. КУО');
  assert.equal(translateQuantity('2 500 HUT/400 мг','ru'),'2 500 HUT/400 мг');
  assert.equal(translateQuantity('325 мкг RE','ru'),'325 мкг RE');
  const model=createTableModel();
  model.setLanguage('ua');
  model.updateEntry(model.getSnapshot().entries[0].id,{value:'100 грам'});
  const row=model.addEntry({name:'Вітамін D',value:'10 мкг (400 МО)'});
  const probiotic=model.addEntry({name:'Пробіотик',value:'5 млрд КУО'});
  model.setLanguage('ru');
  const entries=model.getSnapshot().entries;
  assert.equal(entries.find(e=>e.id===row.id).value,'10 мкг (400 МЕ)');
  assert.equal(entries.find(e=>e.id===probiotic.id).value,'5 млрд КОЕ');
  assert.equal(getTableResult(model.getSnapshot()).errors.length,0);
  model.updateEntry(row.id,{value:'abc'});
  assert.equal(getTableResult(model.getSnapshot()).errors[0].code,'quantity-format');
  assert.equal(getTableResult(model.getSnapshot(),{nutrientQuantityGuard:false}).errors.length,0);
  model.updateEntry(row.id,{value:'400 МО'});
  assert.equal(getTableResult(model.getSnapshot()).errors[0].code,'quantity-language');
  assert.equal(getTableResult(model.getSnapshot(),{nutrientQuantityLanguage:false}).errors.length,0);
  model.updateEntry(row.id,{layout:'single'});
  assert.equal(getTableResult(model.getSnapshot()).errors.length,0);
});

test('spore counts retain their original dimension, including millions', () => {
  for (const value of ['350 млн спор', '350 000 000 spores', '350,000,000 spores', '2 спори', '2 споры']) {
    assert.ok(isAmountSyntax(value), value);
  }
  assert.equal(translateQuantity('350 млн спор', 'ru'), '350 млн спор');
  assert.equal(translateQuantity('2 споры', 'ua'), '2 спори');
  assert.equal(translateQuantity('2 спори', 'ru'), '2 споры');
  const model = createTableModel();
  model.setLanguage('ua');
  model.updateEntry(model.getSnapshot().entries[0].id, { value: '40 грам' });
  model.addEntry({ name: 'LactoSpore™', value: '350 млн спор' });
  assert.equal(getTableResult(model.getSnapshot()).errors.length, 0);
  assert.match(getTableResult(model.getSnapshot()).html, /350 млн спор/);
});


test('UA/RU/EN quantities round trip without changing numbers or dimensions',()=>{
 for(const [ua,en] of [['147,8 ккал','147,8 kcal'],['1 г','1 g'],['1000 мг','1000 mg'],['10 мкг (400 МО)','10 mcg (400 IU)'],['398 кДж / 94 ккал','398 kJ / 94 kcal'],['350 млн спор','350 million spores'],['5 млрд КУО','5 billion CFU'],['306 мкг DFE (180 мкг фолієвої кислоти)','306 mcg DFE (180 mcg folic acid)']]){
 assert.equal(translateQuantity(ua,'en'),en);
 assert.equal(translateQuantity(en,'ua'),ua);
 assert.equal(translateQuantity(translateQuantity(en,'ru'),'ua'),ua);
 }
 assert.equal(translateQuantity('10 µg','ua'),'10 мкг');
 assert.equal(translateQuantity('unknown 10 mg','ru'),'unknown 10 mg');
});
