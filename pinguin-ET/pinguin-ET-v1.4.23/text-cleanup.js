// Pinguin ET — product-only text cleanup workspace.
(() => {
  'use strict';
  if (window !== window.top) return;
  const root=document.documentElement, key='pget-text-cleanup', flag='data-pget-text-cleanup', hiddenColumn='data-pget-cleanup-column';
  const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
  const allowed=new Set(['id','name','photo','category','stock']);
  let enabled=false,pending=false;
  try{enabled=sessionStorage.getItem(key)==='1';}catch{}
  function isProductPage(){
    try{
      const url=new URL(location.href),q=new URLSearchParams(url.pathname.split('/p/run/')[1]||'');
      if(q.get('a[config]'))return q.get('h')==='table'&&q.get('a[name]')==='article'&&q.get('a[config]')==='article-item';
    }catch{}
    return Boolean(document.querySelector('[data-pget-main-table][data-name="article"][data-config="article-item"]'));
  }
  function active(){return enabled&&root.hasAttribute('data-pget-shell')&&isProductPage();}
  function mark(node,value){if(node.hasAttribute(hiddenColumn)!==value)node.toggleAttribute(hiddenColumn,value);}
  function sync(){
    pending=false;
    const on=active();if(root.hasAttribute(flag)!==on)root.toggleAttribute(flag,on);
    const table=on&&document.querySelector('[data-pget-main-table]');
    const header=table?.tHead&&[...table.tHead.rows].findLast(row=>row.querySelector('th'));
    const kinds=header&&[...header.cells].map(c=>c.dataset.pgetProductKind);
    const keep=new Set();
    // Only project columns after the existing V6 product adapter recognizes them.
    if(kinds&&[...allowed].every(k=>kinds.includes(k))){
      for(const row of [...table.rows]){
        if(row.closest('table')!==table||row.cells.length!==kinds.length||[...row.cells].some(c=>c.colSpan!==1))continue;
        for(let i=0;i<kinds.length;i++)if(!allowed.has(kinds[i]))keep.add(row.cells[i]);
      }
      for(const group of table.querySelectorAll(':scope > colgroup')){
        if(group.children.length===kinds.length)[...group.children].forEach((c,i)=>{if(!allowed.has(kinds[i]))keep.add(c);});
      }
    }
    for(const node of document.querySelectorAll('['+hiddenColumn+']'))if(!keep.has(node))mark(node,false);
    for(const node of keep)mark(node,true);
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(sync);}}
  function toggle(){
    if(!enabled&&!isProductPage())return false;
    if(document.querySelector('.pget-row-editor[open]'))return enabled;
    enabled=!enabled;
    if(enabled&&globalThis.PGETShell&&!globalThis.PGETShell.enabled)globalThis.PGETShell.toggle();
    try{sessionStorage.setItem(key,enabled?'1':'0');}catch{}
    sync();return enabled;
  }
  new MutationObserver(records=>{
    if(records.some(r=>r.target===root||!globalThis.PGETRowEditor?.owns(r.target)))schedule();
  }).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-pget-shell','data-pget-main-table','data-pget-product-kind','data-config']});
  window.addEventListener('popstate',schedule);document.addEventListener('pget-appearance-change',schedule);
  document.addEventListener('keydown',event=>{
    if(active()&&event.key==='Insert'&&!event.target?.matches?.('textarea,input,[contenteditable=true]')){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  function shouldOpen(form,mode){return mode==='update'&&active()&&form.closest('table')===document.querySelector('[data-pget-main-table]');}
  const description=/^(?:опис|описание|description)$/iu;
  const textLabel=/^(?:текст|text|опис|описание|description)$/iu;
  function fieldsOf(form){
    const blocks=[...form.querySelectorAll('.block')].filter(block=>textLabel.test(clean(block.querySelector(':scope > .header')?.textContent)));
    const pairs=[];
    for(const block of blocks){
      const fields=[...block.querySelectorAll('textarea[data-l]')];
      if(fields.length!==2||fields[0].dataset.l===fields[1].dataset.l)continue;
      const map=new Map();
      for(const input of fields){
        const row=input.closest('.line');if(!row||!block.contains(row))continue;
        const translator=row.querySelector('button[onclick*="translateField("]');
        const target=clean(translator?.textContent).split('→').at(-1).trim().toLowerCase();
        let language=/^(?:укр|uk|ua)\.?$/u.test(target)?'uk':/^(?:рус|рос|ru)\.?$/u.test(target)?'ru':null;
        if(!language){
          const lang=(input.getAttribute('lang')||'').toLowerCase();
          if(/^(uk|ua)(?:-|$)/.test(lang))language='uk';
          if(/^ru(?:-|$)/.test(lang))language='ru';
        }
        if(language&&!map.has(language))map.set(language,input);
      }
      if(map.size===2&&map.has('uk')&&map.has('ru'))pairs.push(map);
    }
    return pairs.length===1?pairs[0]:null;
  }
  function mount(editor,workspace,title,requestClose,createClose){
    const {dialog,form}=editor;
    dialog.setAttribute('data-pget-cleanup-editor','');
    const ui=document.createElement('section');ui.className='pget-cleanup-layout';
    const header=document.createElement('header');header.className='pget-cleanup-header';
    const left=document.createElement('button');left.type='button';left.className='pg-button pget-cleanup-close';left.textContent='Закрити';left.addEventListener('click',requestClose);
    const heading=document.createElement('h2');heading.id='pget-cleanup-title';heading.textContent=title;heading.tabIndex=-1;
    header.append(left,heading,createClose());dialog.setAttribute('aria-labelledby',heading.id);
    const body=document.createElement('div');body.className='pget-cleanup-fields';
    const fields=new Map();
    for(const [lang,label] of [['uk','UA'],['ru','RU']]){
      const wrap=document.createElement('label');wrap.className='pget-cleanup-field';
      const caption=document.createElement('span');caption.textContent=label;
      const field=document.createElement('textarea');field.lang=lang;field.spellcheck=false;field.disabled=true;field.setAttribute('aria-label',label+' — HTML');
      wrap.append(caption,field);body.append(wrap);fields.set(lang,field);
    }
    const footer=document.createElement('footer');footer.className='pget-cleanup-footer';
    const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Завантаження опису…';
    const save=document.createElement('button');save.type='button';save.className='pg-button pget-cleanup-save';save.textContent='Зберегти';save.disabled=true;footer.append(status,save);
    ui.append(header,body,footer);dialog.append(ui);
    let pair=null,selected=null,saving=false,stopped=false;
    function nativeSave(){return form.querySelector(':scope > .toolbar :is([data-action$="-save-close-all"],[data-action$="-save-close"],[onclick*="saveAllRowClose("])');}
    function refresh(){
      if(stopped||!form.isConnected)return;
      const tab=editor.sections.find(section=>description.test(clean(section.label)))?.tab;
      if(tab&&selected!==tab){selected=tab;tab.click();return queueMicrotask(refresh);}
      const next=tab&&fieldsOf(form),source=nativeSave();
      if(!pair&&next&&source){
        pair=next;for(const [lang,field] of fields){field.value=pair.get(lang).value;field.disabled=false;}status.textContent='';
      }
      const available=Boolean(pair&&source&&[...pair.values()].every(input=>input.isConnected&&!input.disabled&&!input.readOnly));
      const disabled=saving||!available||Boolean(source?.disabled)||source?.getAttribute('aria-disabled')==='true';
      if(save.disabled!==disabled)save.disabled=disabled;
      if(!pair)status.textContent=tab?'Очікування штатних HTML-полів опису…':'Вкладку «Опис» не знайдено.';
      if(pair&&!available&&!saving)status.textContent='Штатні поля недоступні. Збереження заблоковано.';
    }
    const watch=new MutationObserver(refresh);
    watch.observe(form,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled','readonly','aria-disabled']});
    save.addEventListener('click',()=>{
      if(save.disabled||saving||!pair)return;
      const current=fieldsOf(form),source=nativeSave();
      if(!source||source.disabled||source.getAttribute('aria-disabled')==='true'||!current||
         [...pair].some(([lang,input])=>current.get(lang)!==input||!input.isConnected||input.disabled||input.readOnly)){
        status.textContent='Форму оновлено. Збереження заблоковано.';save.disabled=true;return;
      }
      saving=true;save.disabled=true;status.textContent='Збереження…';
      for(const [lang,input] of pair){input.value=fields.get(lang).value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
      // Existing Etalon save-and-close action; no custom write endpoint.
      source.click();
      setTimeout(()=>{if(!stopped&&form.isConnected){saving=false;status.textContent='Форма залишилася відкритою. Перевірте повідомлення Еталону.';refresh();}},1200);
    });
    refresh();heading.focus({preventScroll:true});
    return{destroy(){stopped=true;watch.disconnect();ui.remove();dialog.removeAttribute('data-pget-cleanup-editor');}};
  }
  globalThis.PGETTextCleanup=Object.freeze({get enabled(){return enabled;},get active(){return active();},isProductPage,toggle,shouldOpen,mount});
  sync();
})();
