/**
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — MORPHOLOGY                                                        ║
 * ╠══════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Індекс засвідчених словоформ та їх граматичних ознак.                 ║
 * ║ ЗАЛЕЖНОСТІ: Валідований snapshot глосарію, переданий викликачем.                  ║
 * ║ ПУБЛІЧНИЙ API: MORPHOLOGY_COLUMNS, createMorphology().                            ║
 * ║ ПРИНЦИП: Тільки затверджені форми, без здогадок і без DOM/мережі.                  ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 */

export const MORPHOLOGY_COLUMNS=Object.freeze(['term_id','lang','pos','gender','number','case','form','status','source']);
const cases={ua:['Nom','Gen','Dat','Acc','Ins','Loc','Voc'],ru:['Nom','Gen','Dat','Acc','Ins','Loc'],en:['']};
const genders=['','Masc','Fem','Neut'];
const parts=['NOUN','ADJ','PART'];
const allowedTypes=new Set(['ingredient','nutrient','vitamin','amino_acid','phrase']);
const spelling=value=>value.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
const slot=(termId,lang,pos,gender,number,grammaticalCase)=>JSON.stringify([termId,lang,pos,gender,number,grammaticalCase]);
const empty=Object.freeze([]);
function validLanguage(lang){return Object.hasOwn(cases,lang);}
function assertFeatures(lang,pos,gender,number,grammaticalCase){
  if(!validLanguage(lang)||!parts.includes(pos)||!genders.includes(gender)||
      !(lang==='en'?['Sing','Plur','Mass']:['Sing','Plur']).includes(number)||
      !cases[lang].includes(grammaticalCase)||(lang==='en'&&gender)||
      (number==='Plur'&&gender))throw new TypeError('Invalid morphology features');
}
function add(index,key,value){
  const values=index.get(key)??[];
  values.push(value);index.set(key,values);
}
function matches(record,features){
  return ['pos','gender','number','case'].every(k=>features[k]===undefined||features[k]===record[k]);
}

/** Build once per validated glossary snapshot. No candidate can influence output.
 * Syncretism is represented as several analyses; a collision is never guessed.
 */
export function createMorphology({glossary,rows}={}){
  if(!Array.isArray(glossary?.entries)||!Array.isArray(rows)||!rows.length||
      !Array.isArray(rows[0])||rows[0].length!==MORPHOLOGY_COLUMNS.length||
      !MORPHOLOGY_COLUMNS.every((key,i)=>rows[0][i]===key))
    throw new TypeError('Invalid morphology headers or glossary');
  const terms=new Map(glossary.entries.map(term=>[String(term.id),term]));
  const bySurface=new Map(),byTerm=new Map(),seen=new Set();
  let approvedCount=0,candidateCount=0;
  for(const raw of rows.slice(1)){
    if(!Array.isArray(raw)||raw.slice(MORPHOLOGY_COLUMNS.length).some(v=>String(v??'').trim()))
      throw new TypeError('Invalid morphology row');
    const values=MORPHOLOGY_COLUMNS.map((_,i)=>String(raw[i]??'').trim());
    if(values.every(v=>!v))continue;
    const [termId,lang,pos,gender,number,grammaticalCase,form,status,source]=values;
    const term=terms.get(termId);
    if(!term||term.registry!=='Terms'||term.invariantKind||term.localizedKind||!allowedTypes.has(term.type))
      throw new TypeError('Invalid morphology term: '+termId);
    assertFeatures(lang,pos,gender,number,grammaticalCase);
    if(!form||!/[\p{L}]/u.test(form)||/[\r\n\t]/u.test(form)||!['approved','candidate'].includes(status)||
        (status==='approved'&&!source))throw new TypeError('Invalid morphology form: '+termId);
    const key=slot(termId,lang,pos,gender,number,grammaticalCase);
    const identity=JSON.stringify([key,spelling(form),status]);
    if(seen.has(identity))throw new TypeError('Duplicate morphology form: '+termId);
    seen.add(identity);
    if(status==='candidate'){candidateCount++;continue;}
    const record=Object.freeze({termId,lang,pos,gender,number,case:grammaticalCase,form,source});
    add(bySurface,JSON.stringify([lang,spelling(form)]),record);
    add(byTerm,JSON.stringify([termId,lang]),record);
    approvedCount++;
  }
  for(const index of [bySurface,byTerm])for(const records of index.values())Object.freeze(records);
  return Object.freeze({
    approvedCount,candidateCount,
    analyze(text,lang){
      if(typeof text!=='string'||!validLanguage(lang))throw new TypeError('Invalid morphology analysis');
      return bySurface.get(JSON.stringify([lang,spelling(text)]))??empty;
    },
    inflect(termId,lang,features){
      if(!validLanguage(lang)||!features||typeof features!=='object'||Array.isArray(features)||
          !Object.hasOwn(features,'pos')||!Object.hasOwn(features,'number')||!Object.hasOwn(features,'case')||
          Object.keys(features).some(k=>!['pos','gender','number','case'].includes(k)))
        throw new TypeError('Incomplete morphology request');
      assertFeatures(lang,features.pos,features.gender??'',features.number,features.case);
      const records=(byTerm.get(JSON.stringify([String(termId),lang]))??empty).filter(r=>matches(r,features));
      const forms=[...new Set(records.map(r=>r.form))];
      return Object.freeze({status:forms.length===1?'known':forms.length?'ambiguous':'missing-form',
        form:forms.length===1?forms[0]:null,analyses:Object.freeze(records)});
    }
  });
}
