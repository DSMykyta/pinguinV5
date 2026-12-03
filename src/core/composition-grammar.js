/**
 * ╔══════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — COMPOSITION GRAMMAR                                               ║
 * ╠══════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Обмежені граматичні конструкції ботанічних складів.                   ║
 * ║ ЗАЛЕЖНОСТІ: Валідований глосарій, індекс морфології, ролі понять.                  ║
 * ║ ПУБЛІЧНИЙ API: createCompositionGrammar().                                       ║
 * ║ ПРИНЦИП: Семантичні ролі та засвідчені форми; жодних здогадок.                    ║
 * ╚══════════════════════════════════════════════════════════════════════════════════╝
 */
const languages=['ua','ru','en'];
const rolesAllowed=['preparation','part','source'];
const normalize=text=>text.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
const nominalGroup=/^[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*(?:[ \u00a0]+[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*)*$/u;
const capitalize=text=>text.charAt(0).toUpperCase()+text.slice(1);

export function createCompositionGrammar({glossary,morphology,roles,connectors=[]}={}){
  if(!Array.isArray(glossary?.entries)||!morphology||!Array.isArray(roles))throw new TypeError('Invalid composition grammar inputs');
  const roleById=new Map(),owners=new Map();
  for(const term of glossary.entries){
    for(const lang of languages)for(const form of [term.names[lang],...term.aliases[lang]]){
      const k=JSON.stringify([lang,normalize(form)]);
      if(!owners.has(k))owners.set(k,new Set());
      owners.get(k).add(String(term.id));
    }
  }
  for(const rule of roles){
    const id=String(rule?.termId??''),term=glossary.get(id);
    if(!term||term.registry!=='Terms'||term.type!=='ingredient'||term.invariantKind||term.localizedKind||
        languages.every(l=>term.names[l]===term.names.en)||roleById.has(id)||!rolesAllowed.includes(rule.role)||
        !['Sing','Plur','Mass'].includes(rule.englishNumber)||
        (rule.slavicNumber!==undefined&&!['Sing','Plur'].includes(rule.slavicNumber)))
      throw new TypeError('Invalid composition role: '+id);
    roleById.set(id,Object.freeze({role:rule.role,englishNumber:rule.englishNumber,slavicNumber:rule.slavicNumber}));
  }
  function match(surface,lang,role,grammaticalCase){
    const surfaceOwners=owners.get(JSON.stringify([lang,normalize(surface)]));
    return morphology.analyze(surface,lang).filter(a=>{
      const rule=roleById.get(a.termId);
      return rule?.role===role&&a.pos==='NOUN'&&a.case===grammaticalCase&&
        (lang!=='en'||a.number===rule.englishNumber)&&
        (!surfaceOwners||[...surfaceOwners].every(id=>id===a.termId));
    }).map(a=>({termId:a.termId,role,number:lang==='en'?(roleById.get(a.termId).slavicNumber??null):a.number}));
  }
  // Context distinguishes source (Gen) from accompaniment (Ins).
  function translateRelation(body,from,to){
    const words=body.split(/[ \u00a0]+/u),out=new Map();
    if(!connectors.length||words.length>20)return null;
    let recognized=false,missing=false;
    const headCase=from==='en'?'':'Nom';
    const getNouns=(surface,lang,c)=>morphology.analyze(surface,lang).filter(a=>a.pos==='NOUN'&&a.case===c&&
      (!owners.get(JSON.stringify([lang,normalize(surface)]))||[...owners.get(JSON.stringify([lang,normalize(surface)]))].every(id=>id===a.termId)));
    for(let i=1;i<words.length-1;i++)for(let j=i+1;j<words.length;j++){
      const connector=normalize(words.slice(i,j).join(' '));
      const candidates=connectors.filter(r=>r.spellings[from].includes(connector));
      if(!candidates.length)continue;
      const heads=getNouns(words.slice(0,i).join(' '),from,headCase);
      if(!heads.length)continue;
      recognized=true;
      for(const rule of candidates)for(const h of heads)for(const dep of getNouns(words.slice(j).join(' '),from,rule.cases[from])){
        const form=(node,c)=>{
          const n=from==='en'&&to!=='en'?(roleById.get(node.termId)?.slavicNumber??(node.number==='Mass'?null:node.number)):
            to==='en'?(roleById.get(node.termId)?.englishNumber??node.number):node.number;
          if(!n||n==='Mass'&&to!=='en')return null;
          const value=morphology.inflect(node.termId,to,{pos:'NOUN',number:n,case:c});
          return value.status==='known'?value.form:null;
        };
        const left=form(h,to==='en'?'':'Nom'),right=form(dep,rule.cases[to]);
        if(!left||!right){missing=true;continue;}
        out.set(JSON.stringify([rule.role,h.termId,h.number,dep.termId,dep.number]),left+' '+rule.names[to]+' '+right);
      }
    }
    if(out.size===1&&!missing)return {status:'known',text:[...out.values()][0]};
    if(out.size>1||out.size&&missing)return {status:'ambiguous'};
    return recognized?{status:missing?'missing-form':'unresolved'}:null;
  }
  function parse(text,lang){
    const words=text.split(/[ \u00a0]+/u);
    if(words.length<2||words.length>20)return {status:'unhandled'};
    const isEnglish=lang==='en',caseHead=isEnglish?'':'Nom',caseDependent=isEnglish?'':'Gen';
    const groups=new Map();
    let hasPreparation=false;
    function add(preparation,part,source){
      for(const p of preparation)for(const b of part??[null])for(const s of source){
        const tree={preparation:p,part:b,source:s};
        groups.set(JSON.stringify(tree),tree);
      }
    }
    const span=(a,b)=>words.slice(a,b).join(' ');
    for(let i=1;i<words.length;i++){
      if(isEnglish){
        const head=match(span(i),lang,'preparation',caseHead);
        if(head.length)hasPreparation=true;
        add(head,null,match(span(0,i),lang,'source',caseDependent));
        for(let j=1;j<i;j++)add(head,match(span(j,i),lang,'part',caseDependent),match(span(0,j),lang,'source',caseDependent));
      }else{
        const head=match(span(0,i),lang,'preparation',caseHead);
        if(head.length)hasPreparation=true;
        add(head,null,match(span(i),lang,'source',caseDependent));
        for(let j=i+1;j<words.length;j++)add(head,match(span(i,j),lang,'part',caseDependent),match(span(j),lang,'source',caseDependent));
      }
    }
    return groups.size===1?{status:'known',tree:[...groups.values()][0]}:
      {status:groups.size?'ambiguous':hasPreparation?'unresolved':'unhandled'};
  }
  function render(tree,lang){
    const isEnglish=lang==='en',nodes=isEnglish?[tree.source,tree.part,tree.preparation]:[tree.preparation,tree.part,tree.source];
    const forms=[];
    for(const node of nodes.filter(Boolean)){
      const number=isEnglish?roleById.get(node.termId).englishNumber:node.number;
      if(!number)return {status:'missing-form'};
      const result=morphology.inflect(node.termId,lang,{pos:'NOUN',number,case:isEnglish?'':node.role==='preparation'?'Nom':'Gen'});
      if(result.status!=='known')return {status:result.status};
      forms.push(result.form);
    }
    return {status:'known',text:forms.join(' ')};
  }
  return Object.freeze({
    translate(text,from,to){
      if(typeof text!=='string'||!languages.includes(from)||!languages.includes(to))throw new TypeError('Invalid composition language');
      if(from===to)return null;
      const body=text.trim();
      if(!nominalGroup.test(body))return null;
      // The existing matcher owns corrections and exact phrases, including ambiguous ones.
      const detail=glossary.translateDetailed(body,to);
      if(detail.segments.some(s=>s.status==='correction')||
          (detail.segments.length===1&&['translated','known','ambiguous'].includes(detail.segments[0].status)))return null;
      const relation=translateRelation(body,from,to);
      if(relation){
        if(relation.status!=='known')return {status:relation.status,text};
        const value=/^\p{Lu}/u.test(body)?capitalize(relation.text):relation.text;
        return {status:value===body?'known':'translated',text:text.replace(body,value)};
      }
      const analysis=parse(body,from);
      if(analysis.status==='unhandled')return null;
      if(analysis.status!=='known')return {status:analysis.status,text};
      const target=render(analysis.tree,to);
      if(target.status!=='known')return {status:target.status,text};
      const value=/^\p{Lu}/u.test(body)?capitalize(target.text):target.text;
      return {status:value===body?'known':'translated',text:text.replace(body,value)};
    }
  });
}
