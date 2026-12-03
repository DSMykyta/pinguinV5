/**
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY RULES                                                     ║
 * ╠══════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Валідація Morphology, Connectors та Normalization.                   ║
 * ║ ЗАЛЕЖНОСТІ: morphology.js; переданий глосарій.                                    ║
 * ║ ПУБЛІЧНИЙ API: заголовки реєстрів, readMorphologySheet(), createRuleIndexes().    ║
 * ║ ПРИНЦИП: Явні правила, без підстановок за здогадкою та без мережі.                  ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 */
import {MORPHOLOGY_COLUMNS} from './morphology.js';
export const MORPHOLOGY_SHEET_COLUMNS=Object.freeze([...MORPHOLOGY_COLUMNS,'role','english_number','slavic_number']);
export const CONNECTOR_COLUMNS=Object.freeze(['connector_id','role','name_uk','name_ru','name_en','aliases_uk','aliases_ru','aliases_en','uk_case','ru_case','status','source']);
export const NORMALIZATION_COLUMNS=Object.freeze(['normalization_id','source_lang','variant','target_id','status','source']);
const languages=['ua','ru','en'];
const key=s=>String(s).normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
const statuses=['approved','candidate','rejected'];
const roles=new Set(['source','accompaniment','absence','form','subset','conjunction','alternative','contains','may_contain','standardization','as','basis','calculated_as','minimum']);
const contextual={source:'Gen',accompaniment:'Ins',absence:'Gen',form:'Gen'};
function records(rows,columns){
  if(!Array.isArray(rows)||!Array.isArray(rows[0])||!columns.every((c,i)=>rows[0][i]===c)||rows[0].slice(columns.length).some(Boolean))throw new TypeError('Invalid registry headers: '+columns[0]);
  return rows.slice(1).map(row=>{
    if(!Array.isArray(row)||row.slice(columns.length).some(Boolean))throw new TypeError('Invalid registry row');
    const values=columns.map((_,i)=>String(row[i]??'').trim());
    if(values.some(v=>v.length>2000||/[\u0000-\u001f\u007f]/u.test(v)))throw new TypeError('Invalid registry value');
    return values;
  }).filter(row=>row.some(Boolean));
}
export function readMorphologySheet(rows){
  const forms=[MORPHOLOGY_COLUMNS],byId=new Map();
  for(const row of records(rows,MORPHOLOGY_SHEET_COLUMNS)){
    forms.push(row.slice(0,9));
    const [role,englishNumber,slavicNumber]=row.slice(9);
    if(!role&&!englishNumber&&!slavicNumber)continue;
    if(!['preparation','part','source'].includes(role)||!['Sing','Plur','Mass'].includes(englishNumber)||(slavicNumber&&!['Sing','Plur'].includes(slavicNumber)))throw new TypeError('Invalid morphology role');
    if(row[7]!=='approved')continue;
    const rule={termId:row[0],role,englishNumber,...(slavicNumber?{slavicNumber}:{})};
    if(byId.has(row[0])&&JSON.stringify(byId.get(row[0]))!==JSON.stringify(rule))throw new TypeError('Conflicting morphology role');
    byId.set(row[0],rule);
  }
  return {forms,roles:[...byId.values()]};
}
export function createRuleIndexes({glossary,connectors=null,normalization=null}){
  const connectorRules=[],normalizationRules=[],ids=new Set(),roleIds=new Set();
  if(connectors!==null)for(const row of records(connectors,CONNECTOR_COLUMNS)){
    const [id,role,ua,ru,en,au,ar,ae,uc,rc,status,source]=row;
    if(!id||ids.has(id)||!roles.has(role)||!ua||!ru||!en||!statuses.includes(status)||!['','Nom','Gen','Dat','Acc','Ins','Loc','Voc'].includes(uc)||!['','Nom','Gen','Dat','Acc','Ins','Loc'].includes(rc))throw new TypeError('Invalid connector: '+id);
    ids.add(id);
    if(status!=='approved')continue;
    if(!source||roleIds.has(role)||!Object.hasOwn(contextual,role)||uc!==contextual[role]||rc!==contextual[role])throw new TypeError('Unsupported approved connector: '+id);
    roleIds.add(role);
    const names=Object.freeze({ua,ru,en});
    const spellings=Object.freeze(Object.fromEntries(languages.map((l,i)=>[l,Object.freeze([names[l],...[au,ar,ae][i].split(';').map(s=>s.trim()).filter(Boolean)].map(key))])));
    connectorRules.push(Object.freeze({id,role,names,spellings,cases:Object.freeze({ua:uc,ru:rc,en:''})}));
  }
  ids.clear();
  const variants=new Map();
  if(normalization!==null)for(const row of records(normalization,NORMALIZATION_COLUMNS)){
    const [id,lang,variant,targetId,status,source]=row;
    const term=glossary.get(targetId);
    if(!id||ids.has(id)||!languages.includes(lang)||!variant||variant.length>250||!term||!statuses.includes(status))throw new TypeError('Invalid normalization: '+id);
    ids.add(id);
    if(status!=='approved')continue;
    if(!source||term.type==='unit'||term.invariantKind||term.localizedKind||!term.aliases[lang].some(s=>key(s)===key(variant))||/[\p{N}]/u.test(variant+term.names[lang]))throw new TypeError('Unsafe normalization: '+id);
    const owners=glossary.entries.filter(t=>languages.some(l=>[t.names[l],...t.aliases[l]].some(s=>key(s)===key(variant))));
    if(owners.some(t=>t.id!==term.id))throw new TypeError('Conflicting normalization: '+variant);
    const k=key(variant);
    if(variants.has(k))throw new TypeError('Duplicate normalization: '+variant);
    variants.set(k,id);
    normalizationRules.push(Object.freeze({variant,termId:term.id,lang}));
  }
  return Object.freeze({connectors:Object.freeze(connectorRules),normalizations:Object.freeze(normalizationRules)});
}
