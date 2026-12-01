// Independent list search: native full SKU searches, then display the matching records.
(() => {
  'use strict';
  if(window!==window.top)return;
  const filterKey=k=>'a[filter]['+k+']';
  const split=s=>[...new Set(s.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean))];
  const clean=s=>(s||'').replace(/\s+/g,' ').trim();
  const paramsOf=url=>new URLSearchParams(new URL(url,location.href).pathname.split('/p/run/')[1]||'');
  const route=p=>new URL('/p/run/'+p.toString(),location.origin).href;
  const base=(table,config='')=>{const p=new URLSearchParams({'h':'table','a[name]':table,'a[action]':'view'});if(config)p.set('a[config]',config);return p;};
  const isTable=p=>p.get('h')==='table'&&(p.get('a[name]')==='price'||p.get('a[name]')==='article'&&p.get('a[config]')==='article-item');
  const exact=(table,field,value,op='=')=>{const p=base(table,table==='article'?'article-item':'');p.set(filterKey(field),op+'|'+value);return p;};
  function parseIds(doc,p){
    const key=[...p.keys()].find(k=>k.startsWith('a[filter][')),value=p.get(key);
    const matchesLink=a=>{try{const q=paramsOf(a.getAttribute('href'));return q.get(key)===value&&q.get('a[name]')===p.get('a[name]');}catch{return false;}};
    // Etalon renders the collection asynchronously. Confirm the exact filter
    // from its own generated sort links, not merely from the requested URL.
    const candidates=[...doc.querySelectorAll('[data-id="eArticle"] table,table')];
    for(const table of candidates){
      const rows=[...table.rows];
      const idHeader=c=>c.tagName==='TH'&&(/^ID$/i.test(clean(c.textContent))||[...c.querySelectorAll('a[href]')].some(a=>{try{return paramsOf(a.getAttribute('href')).has('a[sort][ID]');}catch{return false;}}));
      const head=rows.find(r=>[...r.cells].some(idHeader));
      if(!head||![...head.querySelectorAll('a[href]')].some(matchesLink))continue;
      const cols=[...head.cells],idCol=cols.findIndex(idHeader);
      const codeCol=cols.findIndex(c=>/^(?:артикул|code|sku)$/i.test(clean(c.textContent)));
      const ids=[];
      for(const row of rows){
        if(row===head||row.cells.length!==cols.length||[...row.cells].some(c=>c.tagName==='TH'))continue;
        const id=clean(row.cells[idCol]?.textContent);
        if(!/^\d+$/.test(id))continue;
        if(codeCol>=0&&key===filterKey('code')&&clean(row.cells[codeCol]?.textContent)!==value.slice(value.indexOf('|')+1))continue;
        ids.push(id);
      }
      const unique=[...new Set(ids)];
      if(unique.length>10)throw Error('Штатний пошук повернув забагато записів; результат не використано.');
      if(doc.querySelector('[data-id="eArticleAfter"] .pagination a[href*="a%5Bp%5D=2"]'))throw Error('Штатний пошук повернув кілька сторінок; результат не використано.');
      return unique;
    }
    return null;
  }
  chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
    if(sender.id!==chrome.runtime.id||msg?.type!=='pget-sku-read-rendered')return;
    const expected=paramsOf(msg.url),actual=paramsOf(location.href),key=[...expected.keys()].find(k=>k.startsWith('a[filter]['));
    if(!key||actual.get('a[name]')!==expected.get('a[name]')||actual.get(key)!==expected.get(key)){respond({pending:true});return;}
    try{
      if(document.readyState!=='complete'){respond({pending:true,stage:'завантаження документа'});return;}
      const ids=parseIds(document,expected);
      if(ids===null){respond({pending:true,stage:'очікування таблиці або штатного фільтра',title:document.title});return;}
      // Require the same collection twice: a header can arrive before its rows.
      const signature=JSON.stringify(ids);
      if(window.__pgetSkuRendered?.url!==msg.url||window.__pgetSkuRendered?.signature!==signature){
        window.__pgetSkuRendered={url:msg.url,signature,stable:1};respond({pending:true,stage:'очікування стабільної таблиці'});return;
      }
      if(document.documentElement.classList.contains('work')||document.body?.classList.contains('work')||document.querySelector('[data-id="eArticle"].work,[data-id="eArticle"] .work')){window.__pgetSkuRendered.stable=0;respond({pending:true,stage:'Etalon ще завантажує таблицю'});return;}
      if(++window.__pgetSkuRendered.stable<3){respond({pending:true,stage:'очікування стабільної таблиці'});return;}
      respond({ids});
    }catch(e){respond({error:e.message});}
  });
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function query(p,signal){
    const url=route(p);
    if(signal.aborted)throw Error('Скасовано.');
    const nav=await chrome.runtime.sendMessage({type:'pget-sku-navigate',url});
    if(!nav?.ok)throw Error(nav?.error||'Не вдалося відкрити службову вкладку.');
    let stage='очікування службової вкладки';
    for(let i=0;i<100;i++){
      if(signal.aborted)throw Error('Скасовано.');
      await delay(400);
      const result=await chrome.runtime.sendMessage({type:'pget-sku-read',url});
      if(result?.error)throw Error(result.error);
      if(result?.stage)stage=result.stage+(result.title?' · '+result.title:'');
      if(Array.isArray(result?.ids))return result.ids;
    }
    throw Error('Etalon не відобразив підтверджену таблицю: '+stage+'.');
  }
  async function resolveOne(code,table,signal){
    // For article the live native single-SKU contains filter is confirmed.
    // Retain the full original code; never infer an extID or parent from its digits.
    if(table==='article')return query(exact('article','code',code,'*-*'),signal);
    return query(exact('price','code',code,'='),signal);
  }
  let current=null,handledUrl='',panel=null;
  function ui(){
    panel?.remove();
    const host=document.createElement('div');
    host.setAttribute('data-pget-sku-progress','');
    Object.assign(host.style,{position:'fixed',right:'16px',bottom:'16px',zIndex:'2147483647'});
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent='section{font:14px/1.45 system-ui,sans-serif;color:#222;background:#fff;border:1px solid #aaa;border-radius:9px;padding:14px;max-width:min(420px,85vw);box-shadow:0 4px 24px #0003}p{margin:6px 0;overflow-wrap:anywhere}progress{width:100%}button{font:inherit;margin:8px 8px 0 0;padding:5px 12px;cursor:pointer}details{max-height:180px;overflow:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px system-ui}';
    const box=document.createElement('section'),title=document.createElement('strong'),status=document.createElement('p'),progress=document.createElement('progress'),cancel=document.createElement('button'),show=document.createElement('button'),details=document.createElement('details'),summary=document.createElement('summary'),report=document.createElement('pre');
    title.textContent='Пошук за списком артикулів';status.setAttribute('role','status');cancel.textContent='Скасувати';show.textContent='Показати знайдені';show.hidden=true;summary.textContent='Результат за кожним артикулом';details.hidden=true;details.append(summary,report);box.append(title,status,progress,cancel,show,details);shadow.append(style,box);document.documentElement.append(host);panel=host;
    return {status,progress,cancel,show,details,report};
  }
  function resultUrl(original,ids){
    const p=new URLSearchParams(original);
    p.delete(filterKey('code'));p.delete('a[p]');p.delete('a[page]');p.set('a[action]','view');
    // Combine with a pre-existing native ID filter only when it is an explicit list.
    const prev=p.get(filterKey('ID'));let filtered=ids;
    if(prev?.startsWith('IN|')||prev?.startsWith('=|')){
      const allow=new Set(split(prev.slice(prev.indexOf('|')+1)));filtered=ids.filter(id=>allow.has(id));
    }else if(prev)throw Error('Зніміть попередній числовий фільтр ID перед пошуком за списком.');
    if(!filtered.length)return null;
    p.set(filterKey('ID'),'IN|'+filtered.join(','));
    return route(p);
  }
  async function start(list,original){
    if(current)return;
    const codes=split(list);
    if(!codes.length)return;
    const view=ui(),controller=new AbortController(),job={controller};current=job;
    view.cancel.onclick=()=>{controller.abort();chrome.runtime.sendMessage({type:'pget-sku-close'}).catch(()=>{});view.status.textContent='Пошук скасовано.';view.cancel.textContent='Закрити';view.cancel.onclick=()=>panel?.remove();};
    view.progress.max=codes.length;view.progress.value=0;
    if(codes.length>300){view.status.textContent='За один пошук дозволено до 300 унікальних артикулів. Розділіть список.';view.cancel.textContent='Закрити';view.cancel.onclick=()=>panel?.remove();current=null;return;}
    const table=original.get('a[name]'),found=new Set(),missing=[],errors=[],matches=[];let cursor=0,done=0;
    const update=()=>{view.progress.value=done;view.status.textContent='Пошук за повними артикулами. '+done+' / '+codes.length+' перевірено · '+found.size+' записів · '+missing.length+' не знайдено · '+errors.length+' помилок';};
    update();
    async function worker(){
      while(!controller.signal.aborted&&cursor<codes.length){
        const code=codes[cursor++];
        try{const ids=await resolveOne(code,table,controller.signal);if(ids.length){ids.forEach(id=>found.add(id));matches.push(code+' — знайдено '+ids.length+' записів');}else missing.push(code);}
        catch(e){if(controller.signal.aborted)return;errors.push(code+' — '+e.message);}
        done++;if(current!==job)return;update();
        // If the first probes all fail structurally, do not flood the server.
        if(done>=3&&errors.length===done){controller.abort();break;}
      }
    }
    try{
      await worker();
      if(current!==job)return;
      if(controller.signal.aborted&&done===0)return;
      view.cancel.textContent='Закрити';view.cancel.onclick=()=>panel?.remove();
      view.details.hidden=false;view.report.textContent=[...matches,...missing.map(c=>c+' — не знайдено'),...errors].join('\n');
      if(errors.length===done&&done<codes.length){view.status.textContent='Поточна таблиця не є перевіреним результатом. Etalon не підтвердив точні запити; пошук зупинено після '+done+' перевірок.';return;}
      if(controller.signal.aborted&&done<codes.length){view.status.textContent='Пошук зупинено. '+done+' / '+codes.length+' перевірено.';return;}
      if(!found.size){view.status.textContent='Перевірених записів не знайдено. Поточна таблиця не є результатом списку. '+missing.length+' не знайдено, '+errors.length+' помилок.';return;}
      const url=resultUrl(original,[...found].sort((a,b)=>Number(a)-Number(b)));
      if(!url){view.status.textContent='Знайдені записи не перетинаються з попереднім фільтром ID.';return;}
      if(!errors.length&&!missing.length){view.status.textContent='Усі '+codes.length+' артикулів перевірено · '+found.size+' унікальних записів. Відкрийте штатну таблицю результатів.';view.show.hidden=false;view.show.onclick=()=>location.assign(url);return;}
      view.status.textContent+=' · Перегляньте звіт або відкрийте знайдені.';
      view.show.hidden=false;view.show.onclick=()=>location.assign(url);
    }catch(e){view.status.textContent=e.message;view.cancel.textContent='Закрити';view.cancel.onclick=()=>panel?.remove();}
    finally{if(current===job){current=null;await chrome.runtime.sendMessage({type:'pget-sku-close'}).catch(()=>{});}}
  }
  function routeScan(){
    const href=location.href;if(href===handledUrl)return;
    if(current){current.controller.abort();current=null;panel?.remove();chrome.runtime.sendMessage({type:'pget-sku-close'}).catch(()=>{});}
    handledUrl=href;
    const p=paramsOf(href),filter=p.get(filterKey('code'));
    if(isTable(p)&&filter&&((filter.startsWith('IN|')&&split(filter.slice(3)).length)||(filter.startsWith('*-*|')&&split(filter.slice(4)).length>1)))start(filter.slice(filter.indexOf('|')+1),p);
  }
  window.addEventListener('pagehide',()=>{if(current){current.controller.abort();chrome.runtime.sendMessage({type:'pget-sku-close'}).catch(()=>{});}});
  window.addEventListener('popstate',routeScan);
  function ready(){
    routeScan();
    new MutationObserver(()=>{if(location.href!==handledUrl)routeScan();}).observe(document.documentElement,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
