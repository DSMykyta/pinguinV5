/**
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — MORPHOLOGY TESTS                                                  ║
 * ╠══════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Регресії аналізу, словозміни та неоднозначності.                      ║
 * ║ ЗАЛЕЖНОСТІ: Node test, assert, glossary, morphology.                              ║
 * ║ ПУБЛІЧНИЙ API: node --test src/core/morphology.test.js.                           ║
 * ║ ПРИНЦИП: Синтетичні ID; жодних приватних даних чи зовнішніх залежностей.           ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlossary,TERM_COLUMNS} from './glossary.js';
import {createMorphology,MORPHOLOGY_COLUMNS} from './morphology.js';

const glossary=createGlossary({terms:[TERM_COLUMNS,
  [1,'ingredient','гіркий апельсин','горький апельсин','bitter orange'],
  [2,'ingredient','плід','плод','fruit'],
  [3,'ingredient','плоди','плоды','fruits'],
  [4,'ingredient','CoQ10','CoQ10','CoQ10']
]});
const source='fixture';
const row=(id,lang,gender,number,c,form,status='approved')=>[id,lang,'NOUN',gender,number,c,form,status,source];
const data=[MORPHOLOGY_COLUMNS,
  row(1,'ua','Masc','Sing','Nom','гіркий апельсин'),
  row(1,'ua','Masc','Sing','Gen','гіркого апельсина'),
  row(1,'ru','Masc','Sing','Gen','горького апельсина'),
  row(1,'en','','Sing','','bitter orange'),
  row(2,'ua','','Plur','Nom','плоди'),
  row(2,'ua','','Plur','Gen','плодів'),
  row(2,'ru','','Plur','Gen','плодов'),
  row(2,'en','','Sing','','fruit'),
  row(2,'ua','','Plur','Ins','плодами','candidate')
];
const build=rows=>createMorphology({glossary,rows});
const gen={pos:'NOUN',number:'Sing',case:'Gen'};
test('recognizes a complete inflected term and resolves the requested target form',()=>{
  const index=build(data);
  const [analysis]=index.analyze('Гіркого  апельсина','ua');
  assert.equal(analysis.termId,'1');assert.equal(analysis.case,'Gen');
  assert.equal(index.inflect(analysis.termId,'ru',gen).form,'горького апельсина');
  assert.equal(index.inflect(analysis.termId,'en',{...gen,case:''}).form,'bitter orange');
  assert.equal(index.analyze('гіркого апельсину','ua').length,0);
  assert.equal(index.analyze('плід і плоди','ua').length,0);
  assert.ok(Object.isFrozen(analysis));
  assert.ok(Object.isFrozen(index.analyze('плодів','ua')));
});
test('keeps candidates out and reports missing forms without guessing',()=>{
  const index=build(data);
  assert.equal(index.approvedCount,8);assert.equal(index.candidateCount,1);
  assert.equal(index.analyze('плодами','ua').length,0);
  assert.equal(index.inflect(2,'ua',{pos:'NOUN',number:'Plur',case:'Ins'}).status,'missing-form');
  assert.equal(index.inflect(2,'en',{pos:'NOUN',number:'Plur',case:''}).form,null);
});
test('retains syncretism and competing concepts; refuses ambiguous generation',()=>{
  const index=build([...data,row(2,'ua','','Plur','Acc','плоди'),row(3,'ua','','Plur','Nom','плоди'),
    row(1,'ru','Masc','Sing','Gen','горького апельсина (вариант)')]);
  assert.equal(index.analyze('плоди','ua').length,3);
  const result=index.inflect(1,'ru',gen);
  assert.equal(result.status,'ambiguous');assert.equal(result.form,null);
});
test('validates references, grammar, provenance and schema',()=>{
  for(const invalid of [row(999,'ua','Masc','Sing','Gen','x'),row(1,'ru','Masc','Sing','Voc','x'),
    row(1,'en','Masc','Sing','','x'),row(2,'ua','Masc','Plur','Gen','x'),row(1,'ua','Masc','Sing','Gen','123'),
    [1,'ua','NOUN','Masc','Sing','Gen','x','approved',''],data[1]]){
    assert.throws(()=>build([...data,invalid]),TypeError);
  }
  assert.throws(()=>build([['bad']]),TypeError);
  assert.throws(()=>build(data).inflect(1,'ua',{number:'Sing'}),TypeError);
});
