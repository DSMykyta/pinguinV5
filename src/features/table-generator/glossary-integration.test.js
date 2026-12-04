/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY INTEGRATION TESTS
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірки споживачів словника.
 * ║ ЗАЛЕЖНОСТІ: Glossary, Model, Magic.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Синтетичний fixture, без приватних даних.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {setGlossary,TERM_COLUMNS,FORM_COLUMNS} from '../../core/glossary.js';
import {createTableModel} from './model.js';
import {parseMagicSource} from './magic-parser.js';
import {getNutrientKey} from './nutrition-labels.js';
import {getTemplateEntries} from './templates.js';
import {translateServing} from './serving-language.js';
import {translateQuantity} from './nutrition-quantity.js';
test('registered templates, semantic IDs and ingredient text share the same glossary',()=>{
 setGlossary({terms:[TERM_COLUMNS,
 ['section.nutrition','section','Харчова цінність','Пищевая ценность','Nutrition facts'],
 ['section.ingredients','section','Інгредієнти','Ингредиенты','Ingredients'],
 ['nutrient.fat','nutrient','Жири','Жиры','Fat','загальні ліпіди','','','nutrition',1],
 ['ingredient.whey','ingredient','концентрат сироваткового білка','концентрат сывороточного белка','whey protein concentrate'],
 ['ingredient.milk','ingredient','концентрат молочного білка','концентрат молочного белка','milk protein concentrate'],
 ['unit.iu','unit','МО','МЕ','IU']],
 servingForms:[FORM_COLUMNS,['serving.capsule','капсула','капсула','capsule','капсули','капсул','капсули','капсулы','капсул','капсулы','capsules']]});
 assert.equal(getNutrientKey('загальні ліпіди'),'fat');
 assert.deepEqual(getTemplateEntries('nutrition','ru'),[{name:'Жиры',isTemplate:true}]);
 assert.equal(translateServing('2 capsules','ua'),'2 капсули');
 assert.equal(translateQuantity('10 мкг (400 IU)','ru'),'10 мкг (400 МЕ)');
 const model=createTableModel();model.setLanguage('ua');
 const rows=model.addTemplate('ingredients');
 const input='Концентрат сироваткового білка, концентрат молочного білка (25%)';
 const expected='Концентрат сывороточного белка, концентрат молочного белка (25%)';
 model.updateEntry(rows.at(-1).id,{name:input});
 const warning=model.addTemplate('warning');model.updateEntry(warning.at(-1).id,{name:input});
 model.setLanguage('ru');
 const snapshot=model.getSnapshot();
 assert.equal(snapshot.entries.find(r=>r.id===rows.at(-1).id).name,expected);
 assert.equal(snapshot.entries.find(r=>r.id===warning.at(-1).id).name,input);
 const magic=parseMagicSource('Інгредієнти: '+input,'ru');
 assert.equal(magic.rows.at(-1).fields.name,expected);
});


test('EN uses the shared glossary, serving forms, quantity grammar and draft model',()=>{
  const model=createTableModel();
  model.setLanguage('ua');
  const heading=model.getSnapshot().entries[0];
  model.updateEntry(heading.id,{value:'21 капсула'});
  const ingredients=model.addTemplate('ingredients');
  model.updateEntry(ingredients.at(-1).id,{name:'концентрат сироваткового білка, Unknown'});
  model.setLanguage('en');
  const snapshot=model.getSnapshot();
  assert.equal(snapshot.language,'en');
  assert.equal(snapshot.entries[0].name,'Nutrition facts');
  assert.equal(snapshot.entries[0].value,'21 capsules');
  assert.equal(snapshot.entries.find(row=>row.id===ingredients.at(-1).id).name,'whey protein concentrate, Unknown');
  assert.equal(translateServing('1 капсула','en'),'1 capsule');
  assert.equal(translateServing('0,5 капсули','en'),'0,5 capsules');
  assert.equal(translateQuantity('10 мкг (400 МО)','en'),'10 mcg (400 IU)');
  const restored=createTableModel();
  restored.restore(snapshot);
  assert.equal(restored.getLanguage(),'en');
  restored.setLanguage('ru');
  assert.equal(restored.getSnapshot().entries[0].name,'Пищевая ценность');
  assert.equal(restored.getSnapshot().entries[0].value,'21 капсула');
  const magic=parseMagicSource('Інгредієнти: концентрат сироваткового білка','en');
  assert.equal(magic.rows.at(-1).fields.name,'whey protein concentrate');
});

test('old salt typo and imported amino labels round trip with quantity units',()=>{
 const model=createTableModel();model.setLanguage('ua');
 const salt=model.addEntry({name:'Cіль',value:'0,7 г'});
 const amino=model.addEntry({name:'Аланін',value:'9100 мг'});
 for(const [lang,saltName,aminoName,saltValue,aminoValue] of [['en','Salt','Alanine','0,7 g','9100 mg'],['ru','Соль','Аланин','0,7 г','9100 мг'],['ua','Сіль','Аланін','0,7 г','9100 мг']]){
  model.setLanguage(lang);const rows=model.getSnapshot().entries;
  assert.equal(rows.find(r=>r.id===salt.id).name,saltName);
  assert.equal(rows.find(r=>r.id===salt.id).value,saltValue);
  assert.equal(rows.find(r=>r.id===amino.id).name,aminoName);
  assert.equal(rows.find(r=>r.id===amino.id).value,aminoValue);
 }
});


test('compound numeric labels use the same phrase matcher as ingredient fields in all languages',()=>{
  setGlossary({terms:[TERM_COLUMNS,
    [521,'ingredient','PepForm®','PepForm®','PepForm®'],
    [529,'ingredient','Triple-Matrix','Triple-Matrix','Triple-Matrix'],
    [516,'ingredient','PepForm® L-лейцинові пептиди','PepForm® L-лейциновые пептиды','PepForm® L-leucine peptides','PepForm® L -лейцинові пептиди'],
    [517,'ingredient','PepForm® BCAA пептиди','PepForm® BCAA пептиды','PepForm® BCAA peptides'],
    [320,'ingredient','триптофанові пептиди','триптофановые пептиды','tryptophan peptides']
  ]});
  const model=createTableModel();model.setLanguage('ua');
  const row=model.addEntry({name:'PepForm® Triple-Matrix (PepForm® L -лейцинові пептиди, PepForm® BCAA пептиди 2:1:1, PepForm® Триптофанові пептиди)',value:'1000 мг'});
  for(const [language,expected,amount] of [
    ['ru','PepForm® Triple-Matrix (PepForm® L-лейциновые пептиды, PepForm® BCAA пептиды 2:1:1, PepForm® Триптофановые пептиды)','1000 мг'],
    ['en','PepForm® Triple-Matrix (PepForm® L-leucine peptides, PepForm® BCAA peptides 2:1:1, PepForm® Tryptophan peptides)','1000 mg'],
    ['ua','PepForm® Triple-Matrix (PepForm® L -лейцинові пептиди, PepForm® BCAA пептиди 2:1:1, PepForm® Триптофанові пептиди)','1000 мг']
  ]){
    model.setLanguage(language);
    const actual=model.getSnapshot().entries.find(r=>r.id===row.id);
    assert.equal(actual.name,expected);assert.equal(actual.value,amount);
  }
});


test('exact ingredient labels preserve initial case from the first language switch and Magic import',()=>{
 setGlossary({terms:[TERM_COLUMNS,
  [758,'ingredient','екстракт кореня кульбаби','экстракт корня одуванчика','dandelion root extract'],
  [611,'ingredient','екстракт насіння гуарани','экстракт семян гуараны','guarana seed extract'],
  [768,'ingredient','екстракт кореня кропиви','экстракт корня крапивы','nettle root extract'],
  [144,'ingredient','фолієва кислота','фолиевая кислота','folic acid'],
  [13,'nutrient','Білок','Белок','Protein','білки'],
  [800,'ingredient','HydroBeef','HydroBeef','HydroBeef']
 ]});
 const model=createTableModel();model.setLanguage('ua');
 const examples=[
  ['Екстракт кореня кульбаби','Экстракт корня одуванчика','Dandelion root extract'],
  ['Екстракт насіння гуарани','Экстракт семян гуараны','Guarana seed extract'],
  ['Екстракт кореня кропиви','Экстракт корня крапивы','Nettle root extract'],
  ['Фолієва кислота','Фолиевая кислота','Folic acid'],
  ['екстракт кореня кульбаби','экстракт корня одуванчика','dandelion root extract'],
  ['HydroBeef','HydroBeef','HydroBeef']
 ];
 const rows=examples.map(([name])=>model.addEntry({name,value:'100 мг'}));
 for(const [language,index] of [['ru',1],['en',2],['ua',0],['en',2],['ru',1],['ua',0]]){
  model.setLanguage(language);
  const snapshot=model.getSnapshot();
  rows.forEach((row,i)=>{
   const actual=snapshot.entries.find(r=>r.id===row.id);
   assert.equal(actual.name,examples[i][index]);
   assert.equal(actual.value,language==='en'?'100 mg':'100 мг');
  });
 }
 const imported=parseMagicSource('Екстракт кореня кульбаби\t100 мг','en');
 assert.ok(imported.rows.some(row=>row.fields.name==='Dandelion root extract'));
 const lower=parseMagicSource('екстракт кореня кульбаби\t100 мг','en');
 assert.ok(lower.rows.some(row=>row.fields.name==='dandelion root extract'));
});


test('ServingForms aliases translate through the existing serving grammar and validation',()=>{
 setGlossary({terms:[TERM_COLUMNS],servingForms:[FORM_COLUMNS,[28,'софтгел','софтгель','softgel','софтгелі','софтгелів','софтгелу','софтгеля','софтгелей','софтгеля','softgels','serving.softgel',"софтгель; гелева капсула; гелеві капсули; гелевих капсул; гелевої капсули; м'яка капсула; м'які капсули; м'яких капсул; м'якої капсули",'мягкая капсула; мягкие капсулы; мягких капсул; мягкой капсулы; гелевая капсула; гелевые капсулы; гелевых капсул; гелевой капсулы','soft gel; soft gels; soft capsule; soft capsules; softgel capsule; softgel capsules; soft gel capsule; soft gel capsules']]});
 for(const [input,ua,ru,en] of [
  ['1 soft gel','1 софтгел','1 софтгель','1 softgel'],
  ['2 soft-gels','2 софтгелі','2 софтгеля','2 softgels'],
  ['5 soft‑gels','5 софтгелів','5 софтгелей','5 softgels'],
  ['3 гелеві капсули','3 софтгелі','3 софтгеля','3 softgels'],
  ['1,5 м’якої капсули','1,5 софтгелу','1,5 софтгеля','1,5 softgels'],
  ['2soft  gels','2 софтгелі','2 софтгеля','2 softgels'],
 ]){
  assert.equal(translateServing(input,'ua'),ua);
  assert.equal(translateServing(input,'ru'),ru);
  assert.equal(translateServing(input,'en'),en);
 }
 assert.equal(translateServing('2 Soft Gels','ua'),'2 Софтгелі');
 assert.equal(translateServing('2 capsules','ua'),'2 капсули');
});


test('custom composition names translate from their original source and restore exact aliases after reload',()=>{
  setGlossary({terms:[TERM_COLUMNS,
    [1,'ingredient','гіркий апельсин','горький апельсин','bitter orange','гіркого апельсину; гіркого апельсина'],
    [2,'ingredient','екстракт плодів','экстракт плодов','fruit extract']
  ]});
  const model=createTableModel();model.setLanguage('ua');
  const source='Екстракт плодів  гіркого апельсину (25%)';
  const row=model.addEntry({name:source,value:'100 мг'});
  const get=(m)=>m.getSnapshot().entries.find(r=>r.id===row.id);
  model.setLanguage('en');
  assert.equal(get(model).name,'Fruit extract  bitter orange (25%)');
  const saved=JSON.parse(JSON.stringify(model.getSnapshot()));
  const restored=createTableModel();restored.restore(saved);
  restored.updateEntry(row.id,{value:'200 mg',bold:true});
  restored.setLanguage('ru');
  assert.equal(get(restored).name,'Экстракт плодов  горький апельсин (25%)');
  restored.setLanguage('ua');
  assert.equal(get(restored).name,source);
  assert.equal(get(restored).value,'200 мг');
  restored.setLanguage('en');
  restored.updateEntry(row.id,{name:'Bitter orange (new)'});
  restored.setLanguage('ua');
  assert.equal(get(restored).name,'Гіркий апельсин (new)');
  restored.setLanguage('en');
  assert.equal(get(restored).name,'Bitter orange (new)');
});

test('ingredient block retains its accepted source, and malformed provenance is rejected atomically',()=>{
  setGlossary({terms:[TERM_COLUMNS,[1,'ingredient','інулін','инулин','inulin','інуліну']]});
  const model=createTableModel();model.setLanguage('ua');
  const row=model.addTemplate('ingredients').at(-1);
  model.updateEntry(row.id,{name:'інуліну'});
  model.setLanguage('en');
  assert.equal(model.getSnapshot().entries.find(r=>r.id===row.id).name,'inulin');
  const before=model.getSnapshot();
  assert.throws(()=>model.restore({...before,nameSources:[{id:'entry-999',lang:'ua',text:'fake',scope:'ingredient'}]}),TypeError);
  assert.deepEqual(model.getSnapshot(),before);
  const restored=createTableModel();restored.restore(before);
  restored.setLanguage('ua');
  assert.equal(restored.getSnapshot().entries.find(r=>r.id===row.id).name,'інуліну');
  restored.reset();
  assert.deepEqual(restored.getSnapshot().nameSources,[]);
});
