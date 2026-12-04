/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідація та незалежний пошук/переклад термінів.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: createGlossary(), getGlossary(), setGlossary(), loadGlossary(), parseGlossaryCsv(), projectGlossaryRows().
 * ║ ПРИНЦИП: Без приватних даних, довільного коду або залежності від UI.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { matchesSheetColumns, projectSheetRows } from './sheet-columns.js';
import { SHEETS_ACCESS_MODE,readPublicSheet,parseSheetCsv,glossaryReadOperations,assembleGlossarySnapshot } from './sheet-access.js';
import { createMorphology } from './morphology.js';
import { createCompositionGrammar } from './composition-grammar.js';
import { readMorphologySheet, createRuleIndexes } from './glossary-rules.js';
export { parseSheetCsv as parseGlossaryCsv };
export const TERM_COLUMNS = Object.freeze(['local_id','param_type','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','template_group','template_order','system_key']);
export const FORM_COLUMNS = Object.freeze(['local_id','name_uk','name_ru','name_en','uk_2_4','uk_5_plus','uk_fraction','ru_2_4','ru_5_plus','ru_fraction','en_plural','system_key','aliases_uk','aliases_ru','aliases_en']);
export const CORRECTION_COLUMNS = Object.freeze(['correction_id','source_lang','wrong','target_sheet','target_id','scope','status','source','protein_offers','amino_offers','source_url']);
export const INVARIANT_COLUMNS = Object.freeze(['local_id','kind','notation','aliases','source_url']);
const languages = ['ua','ru','en'];
export const NOTATION_CATEGORIES=Object.freeze(['brand','botanical','microorganism','formula','strain','identifier','taxon']);
const types = new Set(['section','nutrient','vitamin','amino_acid','phrase','unit','ingredient']);
const groups = new Set(['nutrition','vitamins','aminos']);
const key = s => String(s).normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase();
// Form keys are independent of term keys: typographic variations are equivalent,
// but word boundaries remain meaningful (softgel and soft gel need explicit aliases).
export const servingFormKey = s => key(s).replace(/[’ʼ‘＇]/gu,"'").replace(/\s*[-‐‑‒–—−]\s*/gu,' ');
const labelKey = s => key(s).replace(/^[-–—•]\s*/u,'');
const escape = s => s.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&');
const glossaryColumnOptions=columns=>columns===FORM_COLUMNS?{widths:[11,12,15]}:columns===TERM_COLUMNS?{widths:[10,11]}:{};
export function matchesGlossaryHeader(row,columns){
  return matchesSheetColumns(row,columns,glossaryColumnOptions(columns));
}
export function projectGlossaryRows(rows,columns){
  return projectSheetRows(rows,columns,glossaryColumnOptions(columns));
}
function records(rows, columns, allowEmpty=false) {
  if (!Array.isArray(rows) || rows.length < (allowEmpty?1:2) || rows.length > 10000 ||
      !matchesGlossaryHeader(rows[0],columns)) throw new Error('Invalid glossary headers or size');
  rows=projectGlossaryRows(rows,columns);
  const result=[], ids=new Set(), systemKeys=new Set();
  for(const raw of rows.slice(1)){
    if(!Array.isArray(raw)||raw.slice(columns.length).some(v=>String(v).trim()))throw new Error('Invalid glossary row');
    const values=columns.map((_,i)=>String(raw[i]??'').trim());
    if(values.every(v=>!v))continue;
    const row=Object.fromEntries(columns.map((c,i)=>[c,values[i]]));
    // Accept old CSV exports during migration; new IDs are fixed positive integers.
    const numeric=/^[1-9]\d*$/.test(row.local_id)&&Number.isSafeInteger(Number(row.local_id));
    const legacy=/^[a-z][a-z0-9_.-]{1,100}$/.test(row.local_id);
    if(legacy&&!row.system_key)row.system_key=row.local_id;
    if((!numeric&&!legacy)||ids.has(row.local_id)||
       (row.system_key&&(!/^[a-z][a-z0-9_.-]{1,100}$/.test(row.system_key)||systemKeys.has(row.system_key)))||
       values.some(v=>v.length>2000||/[\u0000-\u001f\u007f]/u.test(v))||
       !row.name_uk||!row.name_ru||!row.name_en)throw new Error('Invalid glossary row: '+row.local_id);
    ids.add(row.local_id);if(row.system_key)systemKeys.add(row.system_key);result.push(row);
  }
  if(!result.length&&!allowEmpty)throw new Error('Empty glossary');
  return result;
}
function aliasList(s){return s.split(';').map(v=>v.trim()).filter(Boolean);}
function caseLike(source,target,protectedPattern){
  if(protectedPattern?.test(target))return target;
  if(source===source.toUpperCase()&&source!==source.toLowerCase()&&source.length>6)return target.toUpperCase();
  if(source[0]===source[0].toUpperCase()&&source[0]!==source[0].toLowerCase())
    return target[0].toUpperCase()+target.slice(1);
  if(source[0]===source[0].toLowerCase()&&source[0]!==source[0].toUpperCase()&&
     /^\p{Lu}\p{Ll}/u.test(target))return target[0].toLowerCase()+target.slice(1);
  return target;
}
// Diagnostic output preserves text exactly, with UTF-16 offsets into output.
// Recognize only standalone, case-sensitive compact molecular formulae with
// explicit atom counts. Other notation (including brands and taxonomic names)
// is protected by exact invariant Terms entries, not by guessing from Latin.
const elementSymbols=new Set('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' '));
function isCompactFormula(value){
  if(!/[0-9₀-₉]/u.test(value))return false;
  const atoms=[...value.matchAll(/([A-Z][a-z]?)[0-9₀-₉]*/gu)];
  return atoms.length>=2&&atoms.map(m=>m[0]).join('')===value&&atoms.every(m=>elementSymbols.has(m[1]));
}
function detailSegments(text,pattern,map,protectedPattern){
  const segments=[];let cursor=0,offset=0;
  function add(source,value,status){
    if(!source)return;
    const part={source,text:value,status,start:offset,end:offset+value.length};
    // Keep complete phrase translation/animation, but never paint an invariant
    // brand or scientific name as an untranslated word inside that phrase.
    if(protectedPattern&&['translated','ambiguous','unknown'].includes(status)){
      const ranges=[];let from=0,matched=false;
      function warning(start,end){
        while(start<end&&/\s/u.test(source[start]))start++;
        while(end>start&&/\s/u.test(source[end-1]))end--;
        if(end>start)ranges.push({start,end});
      }
      for(const hit of source.matchAll(new RegExp(protectedPattern.source,'giu'))){
        matched=true;warning(from,hit.index);from=hit.index+hit[0].length;
      }
      if(matched){warning(from,source.length);part.warningRanges=ranges;}
    }
    segments.push(part);
    offset+=value.length;
  }
  function unknownGap(value){
    let from=0;
    for(const match of value.matchAll(/\p{L}[\p{L}\p{M}\p{N}'’]*(?:[-‑]\p{L}[\p{L}\p{M}\p{N}'’]*)*(?:[ \t]+\p{L}[\p{L}\p{M}\p{N}'’]*(?:[-‑]\p{L}[\p{L}\p{M}\p{N}'’]*)*)*/gu)){
      add(value.slice(from,match.index),value.slice(from,match.index),'neutral');
      add(match[0],match[0],'unknown');from=match.index+match[0].length;
    }
    add(value.slice(from),value.slice(from),'neutral');
  }
  function gap(value){
    let from=0;
    for(const match of value.matchAll(/(?<![\p{L}\p{N}_])(?:[A-Z][a-z]?[0-9₀-₉]*){2,}(?![\p{L}\p{N}_])/gu)){
      if(!isCompactFormula(match[0]))continue;
      unknownGap(value.slice(from,match.index));
      add(match[0],match[0],'known');
      from=match.index+match[0].length;
    }
    unknownGap(value.slice(from));
  }
  if(pattern)for(const match of text.matchAll(pattern)){
    gap(text.slice(cursor,match.index));
    const hit=map.get(key(match[0]));
    if(hit?.correction){
      add(match[0],match[0],'correction');
      Object.assign(segments.at(-1),{correctionId:hit.correction.id,suggestion:caseLike(match[0],hit.correction.suggestion,protectedPattern)});
      cursor=match.index+match[0].length;
      continue;
    }
    const value=hit?.value?caseLike(match[0],hit.value,protectedPattern):match[0];
    add(match[0],value,!hit||hit.values.size!==1?'ambiguous':value===match[0]?'known':'translated');
    cursor=match.index+match[0].length;
  }
  gap(text.slice(cursor));
  return {text:segments.map(part=>part.text).join(''),segments};
}
// One internal index, with separate authoring registries. During migration
// an exact duplicate is accepted only across registries, never within one.
function combineRegistries(terms,units,invariants,scientificNames,brandedIngredients){
  const all=records(terms,TERM_COLUMNS,true),byId=new Map(all.map(r=>[r.local_id,r]));
  const kinds=new Map(),sources=new Map(),registries=new Map();
  function add(row){
    const old=byId.get(row.local_id);
    if(old){
      if(TERM_COLUMNS.some(c=>old[c]!==row[c]))throw new Error('Conflicting registry ID: '+row.local_id);
    }else{all.push(row);byId.set(row.local_id,row);}
  }
  if(units!==null)for(const r of records(units,TERM_COLUMNS,true)){
    if(r.param_type!=='unit'||r.template_group||r.template_order)throw new Error('Invalid unit registry row');
    add(r);
  }
  for(const [registry,notationRows,allowed] of [['Invariants',invariants,NOTATION_CATEGORIES],['ScientificNames',scientificNames,['botanical','microorganism','strain','taxon']],['BrandedIngredients',brandedIngredients,['brand']]])if(notationRows!==null){
    if(!Array.isArray(notationRows)||notationRows.length>10000)throw new Error('Invalid invariant headers');
    const invariants=projectGlossaryRows(notationRows,INVARIANT_COLUMNS),seen=new Set();
    for(const raw of invariants.slice(1)){
      if(!Array.isArray(raw)||raw.slice(5).some(Boolean))throw new Error('Invalid invariant row');
      const [id,kind,name,aliases,url]=INVARIANT_COLUMNS.map((_,i)=>String(raw[i]??'').trim());
      if(!id&&!kind&&!name&&!aliases&&!url)continue;
      if(!allowed.includes(kind)||seen.has(id))throw new Error('Invalid invariant kind or duplicate ID: '+id);
      seen.add(id);
      if(kinds.has(id)&&(kinds.get(id)!==kind||sources.get(id)!==url))throw new Error('Conflicting invariant metadata: '+id);
      const [r]=records([TERM_COLUMNS,[id,'ingredient',name,name,name,aliases,aliases,aliases]],TERM_COLUMNS);
      kinds.set(id,kind);sources.set(id,url);registries.set(id,registry);add(r);
    }
  }
  // Cross-registry semantic keys must also remain globally unique.
  const semantic=all.map(r=>r.system_key).filter(Boolean);
  if(new Set(semantic).size!==semantic.length)throw new Error('Duplicate registry system key');
  return {all,kinds,sources,registries};
}
export function createGlossary({terms,servingForms=null,corrections=null,units=null,invariants=null,morphology=null,compositionRoles=null,morphologySheet=null,scientificNames=null,brandedIngredients=null,connectors=null,normalization=null}={}){
  const {all,kinds,sources,registries}=combineRegistries(terms,units,invariants,scientificNames,brandedIngredients);
  const entries=all.map(r=>{
    const localizedKind=NOTATION_CATEGORIES.includes(r.param_type)?r.param_type:'';
    if(!types.has(r.param_type)&&!localizedKind)throw new Error('Invalid term category: '+r.local_id);
    if(localizedKind&&(r.system_key||r.template_group||r.template_order))throw new Error('Invalid localized notation metadata: '+r.local_id);
    if(r.system_key&&!r.system_key.startsWith(r.param_type+'.')&&
      !(r.param_type==='phrase'&&r.system_key.startsWith('text.'))&&
      !(r.param_type==='amino_acid'&&r.system_key.startsWith('amino.')))throw new Error('Invalid system key: '+r.system_key);
    if(r.template_group ? !groups.has(r.template_group)||!/^[1-9]\d{0,3}$/.test(r.template_order) : Boolean(r.template_order))
      throw new Error('Invalid template order: '+r.local_id);
    return Object.freeze({id:r.local_id,systemKey:r.system_key,type:localizedKind?'ingredient':r.param_type,...(localizedKind?{localizedKind}:{}),registry:registries.get(r.local_id)??(r.param_type==='unit'?'Units':'Terms'),invariantKind:kinds.get(r.local_id)??'',names:Object.freeze({ua:r.name_uk,ru:r.name_ru,en:r.name_en}),
      aliases:Object.freeze({ua:Object.freeze(aliasList(r.aliases_uk)),ru:Object.freeze(aliasList(r.aliases_ru)),en:Object.freeze(aliasList(r.aliases_en))}),
      group:r.template_group,order:Number(r.template_order)||0,...(kinds.has(r.local_id)?{sourceUrl:sources.get(r.local_id)}:{})});
  });
  const byId=new Map(entries.map(t=>[t.id,t])), byKey=new Map(entries.filter(t=>t.systemKey).map(t=>[t.systemKey,t])), labels=new Map(), byGroup=new Map();
  for(const term of entries){
    if(term.group){
      const group=byGroup.get(term.group)??[];
      if(group.some(t=>t.order===term.order))throw new Error('Duplicate template order');
      group.push(term);byGroup.set(term.group,group);
    }
    for(const lang of languages)for(const spelling of [term.names[lang],...term.aliases[lang]]){
      const k=labelKey(spelling);if(!k)continue;
      const list=labels.get(k)??new Set();list.add(term);labels.set(k,list);
    }
  }
  const forms=new Map();
  const formRecords=servingForms?records(servingForms,FORM_COLUMNS,true):null;
  if(formRecords)for(const r of formRecords){
    if((r.system_key&&!r.system_key.startsWith('serving.'))||FORM_COLUMNS.slice(0,11).some(c=>!r[c]))throw new Error('Invalid serving form');
    const form=Object.freeze({ua:Object.freeze([r.name_uk,r.uk_2_4,r.uk_5_plus]),ru:Object.freeze([r.name_ru,r.ru_2_4,r.ru_5_plus]),
      en:Object.freeze([r.name_en,r.en_plural,r.en_plural]),fractional:Object.freeze([r.uk_fraction,r.ru_fraction,r.en_plural])});
    for(const spelling of [...form.ua,...form.ru,...form.en,...form.fractional,
      ...aliasList(r.aliases_uk),...aliasList(r.aliases_ru),...aliasList(r.aliases_en)]){
      const k=servingFormKey(spelling);
      if(forms.has(k)&&forms.get(k)!==form)throw new Error('Conflicting serving form: '+spelling);
      forms.set(k,form);
    }
  }
  const textTypes=new Set(['ingredient','phrase','vitamin','amino_acid','nutrient']);
  const invariantSpellings=new Set();
  for(const term of entries)if(textTypes.has(term.type)&&languages.every(lang=>term.names[lang]===term.names.en)){
    for(const spelling of [term.names.en,...term.aliases.en]){
      if(languages.every(lang=>term.names[lang]===spelling||term.aliases[lang].includes(spelling)))invariantSpellings.add(spelling);
    }
  }
  const invariantAlternatives=[...invariantSpellings].sort((a,b)=>b.length-a.length)
    .map(s=>escape(s).replace(/\s+/gu,'\\s+'));
  const protectedPattern=invariantAlternatives.length?new RegExp('(?<![\\p{L}\\p{N}])(?:'+invariantAlternatives.join('|')+')(?![\\p{L}\\p{N}])','iu'):null;
  const correctionRules=new Map(), correctionIds=new Set(), redundantCorrectionIds=[];
  if(corrections!==null){
    if(!Array.isArray(corrections)||corrections.length>10000)throw new Error('Invalid glossary corrections headers');
    corrections=projectGlossaryRows(corrections,CORRECTION_COLUMNS);
    for(const raw of corrections.slice(1)){
      if(!Array.isArray(raw)||raw.slice(11).some(Boolean))throw new Error('Invalid glossary correction row');
      const [id,lang,wrong,sheet,targetId,scope,status]=raw.map(v=>String(v??'').trim());
      if(!id&&!wrong)continue;
      const target=byId.get(targetId);
      if(!/^[1-9]\d*$/u.test(id)||correctionIds.has(id)||!languages.includes(lang)||!wrong||wrong.length>250||/[\u0000-\u001f\u007f]/u.test(wrong)||!['Terms','Invariants','ScientificNames','BrandedIngredients'].includes(sheet)||!target||(sheet!=='Terms'&&sheet!==target.registry&&!(sheet==='Invariants'&&target.invariantKind))||(!textTypes.has(target.type)&&target.type!=='section')||scope!=='label_or_ingredient'||!['approved','pending','rejected'].includes(status))throw new Error('Invalid glossary correction: '+id);
      correctionIds.add(id);
      if(status!=='approved')continue;
      const k=key(wrong),existing=correctionRules.get(k);
      if(existing&&existing.target!==target)throw new Error('Conflicting glossary correction: '+wrong);
      const matches=labels.get(labelKey(wrong))??[];
      // A valid spelling of another concept is a real conflict. A canonical
      // spelling of this same concept is not a typo: normal translation wins.
      for(const term of matches){
        if(term!==target)throw new Error('Correction collides with valid term: '+wrong);
      }
      if(languages.some(l=>key(target.names[l])===k)){
        redundantCorrectionIds.push(id);
        continue;
      }
      correctionRules.set(k,{id,wrong,target});
    }
  }
  let ruleIndexes;
  const matchers=new Map();
  function matcher(target){
    if(matchers.has(target))return matchers.get(target);
    const map=new Map();
    for(const term of entries)if(textTypes.has(term.type)){
      const result=term.names[target].replace(/^[-–—•]\s*/u,'');
      for(const source of languages)for(const spelling of [term.names[source],...term.aliases[source]]){
        const clean=spelling.normalize('NFC').replace(/^[-–—•]\s*/u,'').trim(),k=key(clean);
        if(!k||clean.length>250)continue;
        const hit=map.get(k)??{literal:clean,values:new Map(),targetSpelling:false,sources:new Set()};
        hit.values.set(key(result),result);
        hit.sources.add(source);
        if(source===target)hit.targetSpelling=true;
        map.set(k,hit);
      }
    }
    // Match ambiguous phrases as a whole but leave them unchanged. Identical
    // spellings and aliases of a single concept do not create false conflicts.
    for(const hit of map.values())hit.value=hit.values.size===1&&!hit.targetSpelling?[...hit.values.values()][0]:null;
    for(const rule of ruleIndexes?.normalizations??[]){
      const term=byId.get(rule.termId),k=key(rule.variant),value=term.names[target];
      map.set(k,{literal:rule.variant,values:new Map([[key(value),value]]),value});
    }
    for(const [k,rule] of correctionRules)map.set(k,{literal:rule.wrong,correction:{id:rule.id,suggestion:rule.target.names[target]}});
    const alternatives=[...map.values()].sort((a,b)=>b.literal.length-a.literal.length)
      .map(o=>escape(o.literal).replace(/\s+/gu,'\\s+'));
    const pattern=alternatives.length?new RegExp('(?<![\\p{L}\\p{N}])(?:'+alternatives.join('|')+')(?![\\p{L}\\p{N}])','giu'):null;
    const result={map,pattern};matchers.set(target,result);return result;
  }
  const glossary=Object.freeze({
    entries:Object.freeze(entries),
    servingForms:formRecords===null?null:Object.freeze(formRecords.map(r=>Object.freeze(FORM_COLUMNS.map(c=>r[c])))),
    correctionCount:correctionRules.size,
    redundantCorrectionIds:Object.freeze(redundantCorrectionIds),
    get:id=>byId.get(String(id))??byKey.get(id)??null,
    nextId:()=>Math.max(0,...entries.map(t=>Number(t.id)||0))+1,
    find(value,allowed=types){const hits=[...(labels.get(labelKey(value))??[])].filter(t=>allowed.has(t.type));return hits.length===1?hits[0]:null;},
    template(group){return [...(byGroup.get(group)??[])].sort((a,b)=>a.order-b.order);},
    form:value=>forms.get(servingFormKey(value))??null,
    labelName(term,source,target){
      const value=term.names[target];
      if(term.invariantKind||languages.every(lang=>term.names[lang]===value))return value;
      // User-authored ingredient labels use the same case policy as phrases.
      // Standard nutrient/template aliases retain their canonical spelling,
      // but never lose a capital initial already present in the source.
      if(term.type==='ingredient'||/^\p{Lu}/u.test(source.trim())&&/^\p{Ll}/u.test(value))
        return caseLike(source.trim(),value,protectedPattern);
      return value;
    },
    hasForeignTerm(text,target){
      if(target!=='ua'&&target!=='ru')return false;
      const input=String(text).normalize('NFC');
      if(!/\p{Script=Cyrillic}/u.test(input))return false;
      const {map,pattern}=matcher(target);
      if(!pattern)return false;
      const other=target==='ua'?'ru':'ua';
      for(const [spelling] of input.matchAll(pattern)){
        const hit=map.get(key(spelling));
        if(/\p{Script=Cyrillic}/u.test(spelling)&&hit?.sources?.size===1&&
           hit.sources.has(other)&&hit.values.size===1&&!hit.targetSpelling)return true;
      }
      return false;
    },
    translateDetailed(text,target){
      if(!languages.includes(target))throw new TypeError('Invalid glossary language');
      const {map,pattern}=matcher(target);
      return detailSegments(String(text),pattern,map,protectedPattern);
    },
    translate(text,target){
      if(!languages.includes(target))throw new TypeError('Invalid glossary language');
      const {map,pattern}=matcher(target);
      return detailSegments(String(text),pattern,map,protectedPattern).text;
    }
  });
  ruleIndexes=createRuleIndexes({glossary,connectors,normalization});
  if(morphologySheet!==null){
    if(morphology!==null||compositionRoles!==null)throw new TypeError('Duplicate morphology source');
    const parsed=readMorphologySheet(morphologySheet);morphology=parsed.forms;compositionRoles=parsed.roles;
  }
  if(morphology===null&&compositionRoles===null)return glossary;
  if(morphology===null||compositionRoles===null)throw new TypeError('Incomplete composition grammar snapshot');
  const index=createMorphology({glossary,rows:morphology});
  return Object.freeze({...glossary,compositionGrammar:createCompositionGrammar({glossary,morphology:index,roles:compositionRoles,connectors:ruleIndexes.connectors})});
}
let active=null,source='none',pending=null,status='idle',revision=0;
const statusListeners=new Set();
export function getGlossaryStatus(){return status;}
export function subscribeGlossaryStatus(listener){statusListeners.add(listener);return ()=>statusListeners.delete(listener);}
function setStatus(next){
  if(status===next)return;
  status=next;
  for(const listener of statusListeners)listener(status);
}
export function getGlossary(){return active;}
export function getGlossarySource(){return source;}
export function setGlossary(snapshot,origin='local'){
  const next=createGlossary(snapshot);revision++;active=next;source=origin;setStatus(next.entries.length?'ready':'unavailable');return next;
}
export function termName(id,lang,fallback){return active?.get(id)?.names[lang]??fallback;}
export function findTerm(name,types){return active?.find(name,new Set(types))??null;}
export function localizedTermLabel(term,source,language){return active?.labelName(term,source,language)??term.names[language];}
export function translateGlossaryDetailed(text,lang){
  return active?.translateDetailed(text,lang)??detailSegments(String(text),null,null);
}
export function translateCompositionName(text,from,to){return active?.compositionGrammar?.translate(text,from,to)??null;}
export function translateGlossaryText(text,lang){return translateGlossaryDetailed(text,lang).text;}
export function isIngredientTitle(name){
  const term=findTerm(name,['section']);
  return ['section.ingredients','section.other_ingredients','section.composition'].includes(term?.systemKey)||
    /^(?:інгредієнти|ингредиенты|ingredients|інші інгредієнти|другие ингредиенты|other ingredients|склад|состав|composition)$/iu.test(String(name).trim().replace(/:$/u,''));
}
export function loadGlossary({force=false,fetcher=globalThis.fetch}={}){
  if(!force&&status==='ready')return Promise.resolve(active);
  if(pending)return pending;
  const started=revision;
  pending=Promise.resolve().then(async()=>{
    if(started!==revision)return active;
    setStatus('loading');
    try{
      // Same-origin local transport avoids cross-origin CSV redirects. Static
      // hosting can read public CSV directly when that local route is absent.
      const res=await fetcher('/api/glossary',{headers:{Accept:'application/json',...(force?{'X-PG-Refresh':'1'}:{})},cache:'no-store',signal:AbortSignal.timeout(35000)});
      if(res.ok&&res.headers.get('content-type')?.includes('application/json')){
        const payload=await res.json();
        if(payload?.available===false)return active;
        return started===revision?setGlossary(payload,'sheets'):active;
      }
      if(SHEETS_ACCESS_MODE!=='public')return active;
      const transient=res.status===503&&res.headers?.get('content-type')?.includes('application/json')&&(await res.json().catch(()=>null))?.retryable===true;
      if(res.status!==404&&!transient)return active;
      const parts=await Promise.all(Object.values(glossaryReadOperations).map(op=>readPublicSheet(op,{fetcher})));
      return started===revision?setGlossary(assembleGlossarySnapshot(parts),'sheets'):active;
    }catch{return active;}
    finally{pending=null;if(status==='loading')setStatus('unavailable');}
  });
  return pending;
}
