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
import {createGlossary,TERM_COLUMNS,FORM_COLUMNS,CORRECTION_COLUMNS,parseGlossaryCsv,setGlossary,getGlossary,loadGlossary,getGlossaryStatus,subscribeGlossaryStatus} from './glossary.js';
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
 const states=[];const unsubscribe=subscribeGlossaryStatus(state=>states.push(state));
 try{
  assert.equal(getGlossaryStatus(),'ready');
  assert.equal(await loadGlossary({force:true,fetcher:async()=>({ok:false,status:503})}),g);
  assert.equal(getGlossaryStatus(),'unavailable');
  assert.equal(getGlossary(),g);
  await loadGlossary({fetcher:async()=>({ok:true,headers:new Headers({'content-type':'application/json'}),json:async()=>({terms,servingForms:forms})})});
  assert.equal(getGlossaryStatus(),'ready');
  assert.deepEqual(states,['loading','unavailable','loading','ready']);
 }finally{unsubscribe();}
});


test('numeric IDs are independent of optional semantic keys; new author terms need no key',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'section','Харчова цінність','Пищевая ценность','Nutrition facts','','','','','','section.nutrition'],
 [2,'ingredient','кава','кофе','coffee'],
 [304,'ingredient','молоко','молоко','milk']]});
 assert.equal(g.get('section.nutrition').id,'1');
 assert.equal(g.get(2).systemKey,'');
 assert.equal(g.find('coffee').id,'2');
 assert.equal(g.translate('кава, молоко','ru'),'кофе, молоко');
 assert.equal(g.nextId(),305);
 assert.throws(()=>createGlossary({terms:[TERM_COLUMNS,[1,'ingredient','а','б','c'],[1,'ingredient','г','д','e']]}));
});


test('valid header-only Terms represents a connected empty table',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS]});
 assert.equal(g.entries.length,0);
 assert.equal(g.translate('кава','ru'),'кава');
 assert.equal(g.nextId(),1);
 assert.throws(()=>createGlossary({terms:[]}));
});

test('synonyms and identical names across languages keep unambiguous ingredient matches',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'ingredient','какао','какао','cocoa','какао-порошок','какао-порошок','cacao'],
 [2,'ingredient','молоко','молоко','milk']]});
 assert.equal(g.translate('какао-порошок, молоко','en'),'cocoa, milk');
 assert.equal(g.translate('cacao, milk','ua'),'какао, молоко');
 assert.equal(g.translate('какао-порошок','ua'),'какао-порошок');
});
test('ambiguous long ingredient phrase is preserved, never partially translated',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'ingredient','білкова суміш','белковая смесь','protein blend'],
 [2,'ingredient','білкова суміш','смесь протеинов','protein mixture'],
 [3,'ingredient','суміш','смесь','blend']]});
 assert.equal(g.translate('білкова суміш','en'),'білкова суміш');
});

test('detailed translation exposes each match and unverified gap without marking punctuation',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'nutrient','Білок','Белок','Protein'],
 [2,'ingredient','какао-порошок','какао-порошок','cocoa powder'],
 [3,'ingredient','мальтодекстрин','мальтодекстрин','maltodextrin']]});
 const result=g.translateDetailed('Гідролізований пептидний білок яловичини HydroBeef, какао-порошок (25%), мальтодекстрин','ru');
 assert.equal(result.text,'Гідролізований пептидний белок яловичини HydroBeef, какао-порошок (25%), мальтодекстрин');
 assert.deepEqual(result.segments.filter(p=>p.status==='unknown').map(p=>p.text),['Гідролізований пептидний','яловичини HydroBeef']);
 assert.deepEqual(result.segments.filter(p=>p.status==='translated').map(p=>[p.source,p.text]),[['білок','белок']]);
 assert.ok(result.segments.every(p=>result.text.slice(p.start,p.end)===p.text));
 const en=g.translateDetailed(result.text,'en');
 assert.deepEqual(en.segments.filter(p=>p.status==='translated').map(p=>p.text),['protein','cocoa powder','maltodextrin']);
 assert.equal(en.segments.filter(p=>p.status==='unknown').length,2);
});


test('invariant scientific and brand names and compact formulae are known, other words remain unknown',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'ingredient','Bacillus coagulans','Bacillus coagulans','Bacillus coagulans'],
 [2,'ingredient','Withania somnifera','Withania somnifera','Withania somnifera'],
 [3,'ingredient','PepForm®','PepForm®','PepForm®','PepForm','PepForm','PepForm'],
 [4,'ingredient','NaCl','NaCl','NaCl'],
 [5,'ingredient','пептиди L-лейцину','пептиды L-лейцина','L-leucine peptides'],
 [6,'ingredient','Ca(OH)2','Ca(OH)2','Ca(OH)2']]});
 for(const lang of ['ua','ru','en']){
   const input='PepForm®, Bacillus coagulans, Withania somnifera, NaCl, Ca(OH)2, H2O, C6H12O6, CO₂, Unknown word, Xy2Z3, B12, невідомий';
   const result=g.translateDetailed(input,lang);
   assert.equal(result.text,input);
   assert.deepEqual(result.segments.filter(p=>p.status==='known').map(p=>p.text),['PepForm®','Bacillus coagulans','Withania somnifera','NaCl','Ca(OH)2','H2O','C6H12O6','CO₂']);
   assert.deepEqual(result.segments.filter(p=>p.status==='unknown').map(p=>p.text),['Unknown word','Xy2Z3','B12','невідомий']);
   assert.ok(result.segments.every(p=>result.text.slice(p.start,p.end)===p.text));
 }
 assert.equal(g.translate('пептиди L-лейцину, PepForm®','en'),'L-leucine peptides, PepForm®');
 assert.equal(g.translate('PepForm® L-leucine peptides','ua'),'PepForm® Пептиди L-лейцину');
});


test('case adaptation never changes registered brand or taxon inside a translated phrase',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'ingredient','PepForm®','PepForm®','PepForm®'],
 [2,'ingredient','Bacillus coagulans','Bacillus coagulans','Bacillus coagulans'],
 [3,'ingredient','PepForm® L-лейцинові пептиди','PepForm® L-лейциновые пептиды','PepForm® L-leucine peptides','пептиди PepForm® L-лейцину; пептиди PepForm® L-leucine'],
 [4,'ingredient','екстракт Bacillus coagulans','экстракт Bacillus coagulans','Bacillus coagulans extract']]});
 assert.equal(g.translate('пептиди PepForm® L-leucine','en'),'PepForm® L-leucine peptides');
 assert.equal(g.translate('ПЕПТИДИ PEPFORM® L-ЛЕЙЦИНУ','en'),'PepForm® L-leucine peptides');
 assert.equal(g.translate('ЕКСТРАКТ BACILLUS COAGULANS','en'),'Bacillus coagulans extract');
});


test('approved typo remains unchanged until the explicit local correction',()=>{
 const columns=['correction_id','source_lang','wrong','target_sheet','target_id','scope','status','source','protein_offers','amino_offers','source_url'];
 const g=createGlossary({terms:[TERM_COLUMNS,[45,'amino_acid','Гістидин','Гистидин','Histidine','','',''],[55,'amino_acid','Тирозин','Тирозин','Tyrosine','тирозін']],corrections:[columns,[1,'ua','Гістідін','Terms',45,'label_or_ingredient','approved'],[2,'ua','Тирозін','Terms',55,'label_or_ingredient','approved']]});
 const result=g.translateDetailed('Гістідін, Тирозін, невідомий','ua');
 assert.equal(result.text,'Гістідін, Тирозін, невідомий');
 assert.deepEqual(result.segments.filter(p=>p.status==='correction').map(p=>[p.source,p.suggestion]),[['Гістідін','Гістидин'],['Тирозін','Тирозин']]);
 assert.equal(g.translateDetailed('Гістідін','en').segments[0].suggestion,'Histidine');
 assert.equal(g.translateDetailed('Гістидин','ua').segments[0].status,'known');
 assert.equal(g.translateDetailed('Гістідіновий','ua').segments[0].status,'unknown');
});


test('diagnostic ranges exclude invariant brands within a translated compound',()=>{
  const g=createGlossary({terms:[TERM_COLUMNS,
    [521,'ingredient','PepForm®','PepForm®','PepForm®'],
    [516,'ingredient','PepForm® L-лейцинові пептиди','PepForm® L-лейциновые пептиды','PepForm® L-leucine peptides','PepForm® L -лейцинові пептиди']
  ]});
  const source='PepForm® L -лейцинові пептиди';
  const detail=g.translateDetailed(source,'ru');
  assert.equal(detail.text,'PepForm® L-лейциновые пептиды');
  assert.deepEqual(detail.segments[0].warningRanges.map(r=>source.slice(r.start,r.end)),['L -лейцинові пептиди']);
  assert.equal(g.translateDetailed(detail.text,'ru').segments[0].status,'known');
});


test('split registries retain global IDs and accept only identical migration copies',()=>{
 const units=[TERM_COLUMNS,[58,'unit','г','г','g','','','','','','unit.g']];
 const invariants=[['local_id','kind','notation','aliases','source_url'],[521,'brand','PepForm®','PepForm',''],[526,'formula','NaCl','','']];
 const terms=[TERM_COLUMNS,[45,'amino_acid','Гістидин','Гистидин','Histidine']];
 const g=createGlossary({terms,units,invariants});
 assert.equal(g.entries.length,4);assert.equal(g.get('unit.g').names.en,'g');assert.equal(g.get(521).registry,'Invariants');assert.equal(g.nextId(),527);
 assert.equal(g.translate('PepForm®, NaCl, Гістидин','en'),'PepForm®, NaCl, Histidine');
 assert.equal(createGlossary({terms:[...terms,units[1]],units,invariants}).entries.length,4);
 assert.throws(()=>createGlossary({terms:[...terms,[58,'unit','мг','мг','mg']],units,invariants}),/Conflicting registry ID/);
 assert.throws(()=>createGlossary({terms,units,invariants:[...invariants,invariants[1]]}),/duplicate ID/);
});


test('ServingForms accepts optional language aliases, legacy headers and rejects collisions',()=>{
 const row=[28,'софтгел','софтгель','softgel','софтгелі','софтгелів','софтгелу','софтгеля','софтгелей','софтгеля','softgels','serving.softgel',"софтгель; гелева капсула; гелеві капсули; гелевих капсул; гелевої капсули; м'яка капсула; м'які капсули; м'яких капсул; м'якої капсули",'мягкая капсула; мягкие капсулы; мягких капсул; мягкой капсулы; гелевая капсула; гелевые капсулы; гелевых капсул; гелевой капсулы','soft gel; soft gels; soft capsule; soft capsules; softgel capsule; softgel capsules; soft gel capsule; soft gel capsules'];
 const g=createGlossary({terms,servingForms:[FORM_COLUMNS,row]});
 for(const variant of ['Soft Gels','soft-gels','soft‑gels','soft  gels','softgel','гелеві капсули','м’які капсули','мягкие капсулы'])assert.equal(g.form(variant).ua[0],'софтгел');
 assert.equal(g.form('capsules'),null);
 for(const width of [11,12])assert.equal(createGlossary({terms,servingForms:[FORM_COLUMNS.slice(0,width),row.slice(0,width)]}).form('softgels').en[0],'softgel');
 assert.throws(()=>createGlossary({terms,servingForms:[FORM_COLUMNS,row,[29,'капсула','капсула','capsule','капсули','капсул','капсули','капсулы','капсул','капсулы','capsules','serving.capsule','','','soft gels']]}),/Conflicting serving form/);
});


test('canonical names of the same concept are not typos and never disable the glossary',()=>{
 const columns=['correction_id','source_lang','wrong','target_sheet','target_id','scope','status','source','protein_offers','amino_offers','source_url'];
 const terms=[TERM_COLUMNS,[198,'ingredient','ксантанова камедь','ксантановая камедь','xanthan gum'],[199,'ingredient','сіль','соль','salt']];
 const corrections=[columns,[473,'ua','ксантановая камедь','Terms',198,'label_or_ingredient','approved'],[474,'ua','ксантановва камедь','Terms',198,'label_or_ingredient','approved']];
 const g=createGlossary({terms,corrections});
 assert.deepEqual(g.redundantCorrectionIds,['473']);
 assert.equal(g.correctionCount,1);
 assert.equal(g.translate('ксантановая камедь','ua'),'ксантанова камедь');
 assert.equal(g.translateDetailed('ксантановва камедь','ua').segments[0].status,'correction');
 assert.throws(()=>createGlossary({terms,corrections:[columns,[475,'ua','соль','Terms',198,'label_or_ingredient','approved']]}),/Correction collides with valid term/);
});


test('split notation registries and normalization retain stable IDs',()=>{
 const terms=[TERM_COLUMNS,[1,'ingredient','інулін','инулин','inulin','інулін порошок']];
 const hdr=['local_id','kind','notation','aliases','source_url'];
 const brand=[2,'brand','PepForm®','','source'],taxon=[3,'botanical','Withania somnifera','','source'];
 const normalization=[['normalization_id','source_lang','variant','target_id','status','source'],[1,'ua','інулін порошок',1,'approved','fixture']];
 const g=createGlossary({terms,invariants:[hdr,brand,taxon],scientificNames:[hdr,taxon],brandedIngredients:[hdr,brand],normalization});
 assert.equal(g.entries.length,3);assert.equal(g.get(2).registry,'BrandedIngredients');assert.equal(g.get(3).registry,'ScientificNames');
 assert.equal(g.translate('інулін порошок','ua'),'інулін');
 assert.equal(g.translate('PepForm® Withania somnifera','ru'),'PepForm® Withania somnifera');
 assert.throws(()=>createGlossary({terms,normalization:[normalization[0],[1,'ua','20 мг',1,'approved','fixture']]}),/Unsafe normalization/);
});


test('retired invariant records stay protected in Terms and ScientificNames without a legacy sheet',()=>{
 const terms=[TERM_COLUMNS,[526,'formula','NaCl','NaCl','NaCl'],[741,'ingredient','коензим Q10','коэнзим Q10','coenzyme Q10','Q10; CoQ10','Q10; CoQ10','Q10; CoQ10'],[421,'ingredient','5-гідрокситриптофан','5-гидрокситриптофан','5-hydroxytryptophan','5-HTP','5-HTP','5-HTP']];
 const scientificNames=[['local_id','kind','notation','aliases','source_url'],[2045,'taxon','Perna canaliculus','','']];
 const g=createGlossary({terms,scientificNames});
 assert.equal(g.get(526).registry,'Terms');assert.equal(g.get(2045).registry,'ScientificNames');
 assert.equal(g.find('Q10').id,'741');assert.equal(g.find('5-HTP').id,'421');
 assert.equal(g.translate('NaCl, Perna canaliculus, Q10, 5-HTP','ru'),'NaCl, Perna canaliculus, Q10, 5-HTP');
});

test('flags only unambiguous glossary spellings exclusive to the other Cyrillic language',()=>{
 const g=createGlossary({terms:[TERM_COLUMNS,
 [1,'phrase','смак','вкус','Taste','ароматизатор; присмак','ароматизатор','Flavor'],
 [2,'ingredient','какао','какао','cocoa'],
 [3,'phrase','вид','тип','kind'],
 [4,'phrase','вигляд','вид','appearance'],
 [5,'phrase','смак шоколаду','смак шоколаду','chocolate flavor'],
 [6,'phrase','назва','название','Protein'],
 [7,'phrase','запах','дух','odor'],
 [8,'phrase','дух','духовность','spirit']]});
 assert.equal(g.hasForeignTerm('Protein: СМАК, присмак', 'ru'),true);
 assert.equal(g.hasForeignTerm('вкус', 'ua'),true);
 assert.equal(g.hasForeignTerm('смак', 'ua'),false);
 assert.equal(g.hasForeignTerm('Protein Flavor, какао, ароматизатор, вид, невідоме, смакота', 'ru'),false);
 assert.equal(g.hasForeignTerm('смак  шоколаду', 'ru'),false);
 assert.equal(g.hasForeignTerm('дух', 'ru'),false);
 assert.equal(g.hasForeignTerm('смак', 'en'),false);
});

test('an approved label correction may reference a section title',()=>{
 const g=createGlossary({
  terms:[TERM_COLUMNS,[3,'section','Амінокислотна матриця','Аминокислотная матрица','Amino acid profile']],
  corrections:[CORRECTION_COLUMNS,[571,'ua','аміннокислотний профіль','Terms',3,'label_or_ingredient','approved']],
 });
 const [segment]=g.translateDetailed('аміннокислотний профіль','ua').segments;
 assert.equal(segment.status,'correction');
 assert.equal(segment.suggestion,'амінокислотна матриця');
});

test('glossary terms and serving forms survive reversed header and rows',()=>{
  const reverse=rows=>rows.map(row=>rows[0].map((_,i)=>row[rows[0].length-1-i]??''));
  const original=createGlossary({terms,servingForms:forms});
  const moved=createGlossary({terms:reverse(terms),servingForms:reverse(forms)});
  assert.deepEqual(moved.entries,original.entries);
  assert.deepEqual(moved.servingForms,original.servingForms);
});
