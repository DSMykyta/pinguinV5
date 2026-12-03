/**
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOSITION GRAMMAR TESTS                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка конструкцій, напрямків і інтеграції моделі.                 ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, glossary, morphology, table model.                 ║
 * ║ ПУБЛІЧНИЙ API: node --test src/core/composition-grammar.test.js.                   ║
 * ║ ПРИНЦИП: Синтетичні поняття; не активні словникові записи.                         ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlossary,setGlossary,TERM_COLUMNS} from './glossary.js';
import {MORPHOLOGY_COLUMNS} from './morphology.js';
import {createTableModel} from '../features/table-generator/model.js';

const terms=[TERM_COLUMNS,
  [1,'ingredient','екстракт','экстракт','extract'],
  [2,'ingredient','плід','плод','fruit'],
  [3,'ingredient','гіркий апельсин','горький апельсин','bitter orange'],
  [4,'ingredient','порошок','порошок','powder'],
  [5,'ingredient','корінь','корень','root'],
  [6,'ingredient','імбир','имбирь','ginger']
];
const row=(id,l,n,c,f)=>[id,l,'NOUN',l==='en'||n==='Plur'?'':'Masc',n,c,f,'approved','fixture'];
const morphology=[MORPHOLOGY_COLUMNS,
  row(1,'ua','Sing','Nom','екстракт'),row(1,'ru','Sing','Nom','экстракт'),row(1,'en','Sing','','extract'),
  row(2,'ua','Plur','Gen','плодів'),row(2,'ru','Plur','Gen','плодов'),row(2,'en','Sing','','fruit'),
  row(3,'ua','Sing','Gen','гіркого апельсина'),row(3,'ru','Sing','Gen','горького апельсина'),row(3,'en','Sing','','bitter orange'),
  row(4,'ua','Sing','Nom','порошок'),row(4,'ru','Sing','Nom','порошок'),row(4,'en','Sing','','powder'),
  row(5,'ua','Sing','Gen','кореня'),row(5,'ru','Sing','Gen','корня'),row(5,'en','Sing','','root'),
  row(6,'ua','Sing','Gen','імбиру'),row(6,'ru','Sing','Gen','имбиря'),row(6,'en','Sing','','ginger')
];
const compositionRoles=['preparation','part','source','preparation','part','source'].map((role,i)=>({
  termId:i+1,role,englishNumber:'Sing',slavicNumber:i===1?'Plur':'Sing'
}));
const fixture={terms,morphology,compositionRoles};
const build=(override={})=>createGlossary({...fixture,...override}).compositionGrammar;
test('all six directions preserve constituent meaning and target order',()=>{
  const grammar=build();
  for(const phrases of [
    ['Екстракт плодів гіркого апельсина','Экстракт плодов горького апельсина','Bitter orange fruit extract'],
    ['Порошок кореня імбиру','Порошок корня имбиря','Ginger root powder'],
    ['Екстракт гіркого апельсина','Экстракт горького апельсина','Bitter orange extract']
  ])for(const [i,from] of ['ua','ru','en'].entries())for(const [j,to] of ['ua','ru','en'].entries()){
    if(i===j)continue;
    assert.deepEqual(grammar.translate(phrases[i],from,to),{status:'translated',text:phrases[j]});
  }
});
test('does not rewrite structured data or invent missing constituents and forms',()=>{
  const grammar=build();
  for(const value of ['Екстракт плодів гіркого апельсина 20 мг','Екстракт (гіркого апельсина)','CoQ10 (MicroActive®)','Екстракт, інулін'])
    assert.equal(grammar.translate(value,'ua','en'),null);
  assert.deepEqual(grammar.translate('Екстракт невідомої рослини','ua','en'),{status:'unresolved',text:'Екстракт невідомої рослини'});
  const missing=build({morphology:morphology.filter(r=>!(r[0]===2&&r[1]==='ru'))});
  assert.equal(missing.translate('Екстракт плодів гіркого апельсина','ua','ru').status,'missing-form');
  const noDefault=build({compositionRoles:compositionRoles.map(r=>r.termId===2?{...r,slavicNumber:undefined}:r)});
  assert.equal(noDefault.translate('Bitter orange fruit extract','en','ua').status,'missing-form');
});
test('exact dictionary phrase and ambiguous target forms retain their own precedence',()=>{
  const exact=build({terms:[...terms,[7,'ingredient','Екстракт плодів гіркого апельсина','Экстракт плодов горького апельсина','Bitter orange fruit extract']]});
  assert.equal(exact.translate('Екстракт плодів гіркого апельсина','ua','en'),null);
  const ambiguous=build({morphology:[...morphology,row(3,'ru','Sing','Gen','горького апельсину')]});
  assert.equal(ambiguous.translate('Екстракт плодів гіркого апельсина','ua','ru').status,'ambiguous');
});
test('opt-in glossary snapshot connects grammar to reversible model names',()=>{
  setGlossary(fixture);
  const model=createTableModel();model.setLanguage('ua');
  const row=model.addEntry({name:'Екстракт плодів гіркого апельсина',value:'20 мг'});
  const current=()=>model.getSnapshot().entries.find(e=>e.id===row.id);
  model.setLanguage('en');assert.equal(current().name,'Bitter orange fruit extract');assert.equal(current().value,'20 mg');
  model.setLanguage('ru');assert.equal(current().name,'Экстракт плодов горького апельсина');
  model.setLanguage('ua');assert.equal(current().name,'Екстракт плодів гіркого апельсина');assert.equal(current().value,'20 мг');
});


test('connector registry selects from or with by grammatical case',()=>{
  const columns=['connector_id','role','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','uk_case','ru_case','status','source'];
  const connectors=[columns,['1','source','з','из','from','із; зі','','','Gen','Gen','approved','fixture'],
    ['2','accompaniment','з','с','with','із; зі','со','','Ins','Ins','approved','fixture']];
  const grammar=build({connectors,morphology:[...morphology,row(6,'ua','Sing','Ins','імбиром'),row(6,'ru','Sing','Ins','имбирём')]});
  assert.equal(grammar.translate('Екстракт із імбиру','ua','en').text,'Extract from ginger');
  assert.equal(grammar.translate('Екстракт з імбиром','ua','en').text,'Extract with ginger');
  assert.equal(grammar.translate('Extract with ginger','en','ru').text,'Экстракт с имбирём');
  assert.equal(grammar.translate('Екстракт з невідомим','ua','en').status,'unresolved');
});
