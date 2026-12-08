// Isolate the cleanup editor from Etalon's global header/table/textarea rules.
(() => {
  'use strict';
  const css = String.raw`
    :host { display:block; color:var(--pget-ink,#242428); font:14px/1.45 var(--pget-font,system-ui); color-scheme:light; }
    *,*::before,*::after { box-sizing:border-box; }
    .layout { display:grid; grid-template-rows:auto minmax(0,1fr) auto; width:100%; height:100%; min-width:0; min-height:0; padding:16px 24px 20px; gap:16px; background:var(--pget-surface,#fff); }
    .top { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:12px; min-width:0; }
    h2 { margin:0; font:620 19px/1.35 var(--pget-font,system-ui); letter-spacing:-.025em; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; outline:0; }
    .fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:minmax(0,1fr); gap:16px; min-width:0; min-height:0; }
    .column { display:grid; grid-template-rows:auto minmax(0,1fr) auto; gap:8px; min-height:0; min-width:0; }
    label { justify-self:start; font:600 12px/1.4 var(--pget-font,system-ui); color:var(--pget-muted,#62626c); background:var(--pget-selected,#f4f4f5); border-radius:8px; padding:3px 8px; }
    textarea { display:block; min-width:0; min-height:0; width:100%; height:100%; margin:0; padding:14px; resize:none; border:1px solid var(--pget-strong,#e3e3e6); border-radius:10px; background:var(--pget-surface,#fff); color:var(--pget-ink,#242428); font:400 14px/1.5 var(--pget-font,system-ui); text-align:start; white-space:pre-wrap; overflow-wrap:anywhere; overflow:auto; outline:none; }
    textarea:hover:not(:disabled) { border-color:var(--pget-text-muted,#85858e); }
    textarea:focus { border-color:var(--pget-focus,#245677); box-shadow:0 0 0 2px var(--pget-accent-soft,#e7eff5); }
    textarea[aria-invalid=true] { border-color:var(--pget-error,#b1343b); }
    textarea:disabled { opacity:.6; }
    button.pg-button { display:grid; place-items:center; width:100%; height:40px; min-height:40px; padding:8px 12px; margin:0; border:1px solid var(--pget-strong,#e3e3e6); border-radius:10px; background:var(--pget-surface,#fff); color:var(--pget-ink,#242428); font:600 13px/1.25 var(--pget-font,system-ui); cursor:pointer; transition:background-color 150ms ease,border-color 150ms ease; }
    button.pg-button:hover:not(:disabled) { background:var(--pget-hover,#f1f1f2); }
    button:focus-visible { outline:2px solid var(--pget-focus,#245677); outline-offset:2px; }
    button.pg-button:disabled { opacity:.45; cursor:default; }
    .bottom { display:grid; grid-template-rows:auto auto; gap:6px; min-width:0; }
    .status { margin:0; color:var(--pget-muted,#62626c); font-size:12px; overflow-wrap:anywhere; }
    .status:empty { display:none; }
    button.close { width:auto; min-width:88px; }
    button.paste[data-pg-tone=secondary] { border-color:transparent; background:var(--pg-tone-secondary-soft,color-mix(in srgb,#007aff 10%,transparent)); color:var(--pg-tone-secondary-on-soft,#0053a6); }
    button.paste[data-pg-tone=secondary]:hover:not(:disabled) { background:color-mix(in srgb,var(--pg-tone-secondary-base,#007aff) 16%,transparent); }
    button.save[data-pg-tone=success] { height:48px; min-height:48px; border-color:transparent; background:var(--pg-tone-success-solid,#08714c); color:var(--pg-tone-success-on-solid,#fff); font-size:14px; }
    button.save[data-pg-tone=success]:hover:not(:disabled) { background:color-mix(in srgb,var(--pg-tone-success-solid,#08714c) 88%,black); }
    button.save[data-pg-tone=success][data-language-error] { opacity:1; color:var(--pget-error,#b1343b); background:var(--pget-soft,#f8f8f9); border-color:var(--pget-error,#b1343b); }
    @media(max-width:700px) { .layout { padding:12px; gap:12px; } .fields { gap:8px; } h2 { font-size:15px; } textarea { padding:10px; } }
    @media(prefers-reduced-motion:reduce) { button { transition:none!important; } }
  `;
  function wrongLetters(html,lang){
    // Template content stays inert, and only displayed text is examined.
    const template=document.createElement('template');
    template.innerHTML=String(html);
    template.content.querySelectorAll('script,style,template,noscript').forEach(node=>node.remove());
    const text=(template.content.textContent||'').normalize('NFC');
    const forbidden=lang==='uk'?/[ыъэё]/giu:/[іїєґ]/giu;
    return [...new Set((text.match(forbidden)||[]).map(char=>char.toLowerCase()))];
  }
  function create(dialog,title,createClose){
    const host=document.createElement('div');
    host.className='pget-cleanup-host';
    for(const [prop,value] of Object.entries({position:'absolute',inset:'0',display:'block',width:'auto',height:'auto','min-width':'0','min-height':'0','max-width':'none','max-height':'none',margin:'0',padding:'0',overflow:'hidden','box-sizing':'border-box'}))host.style.setProperty(prop,value,'important');
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');style.textContent=css;
    const layout=document.createElement('div');layout.className='layout';
    const top=document.createElement('div');top.className='top';
    const heading=document.createElement('h2');heading.textContent=title;heading.tabIndex=-1;
    const right=createClose();right.className='pg-button close';right.textContent='Закрити';right.removeAttribute('title');top.append(heading,right);
    const body=document.createElement('div');body.className='fields';
    const fields=new Map(),pastes=new Map();
    const bottom=document.createElement('div');bottom.className='bottom';
    const status=document.createElement('p');status.className='status';status.setAttribute('role','status');status.textContent='Завантаження опису…';
    const save=document.createElement('button');save.type='button';save.className='pg-button save';save.dataset.pgTone='success';save.dataset.pgAppearance='solid';save.textContent='Зберегти';save.disabled=true;
    bottom.append(status,save);
    for(const [lang,label] of [['uk','UA'],['ru','RU']]){
      const column=document.createElement('div');column.className='column';
      const caption=document.createElement('label');caption.textContent=label;caption.htmlFor='cleanup-'+label;
      const field=document.createElement('textarea');field.id=caption.htmlFor;field.lang=lang;field.spellcheck=false;field.disabled=true;field.setAttribute('aria-label',label+' — HTML');
      const paste=document.createElement('button');paste.type='button';paste.className='pg-button paste';paste.dataset.pgTone='secondary';paste.dataset.pgAppearance='soft';paste.textContent='Вставити '+label;paste.disabled=true;
      fields.set(lang,field);pastes.set(lang,paste);column.append(caption,field,paste);body.append(column);
    }
    layout.append(top,body,bottom);shadow.append(style,layout);
    globalThis.PGETMiniButton?.mount(shadow);
    // aria-labelledby cannot cross the shadow boundary reliably; use the title as the dialog label.
    dialog.removeAttribute('aria-labelledby');dialog.setAttribute('aria-label',title);dialog.append(host);
    return {host,shadow,heading,right,fields,pastes,status,save};
  }
  globalThis.PGETTextCleanupUI=Object.freeze({create,wrongLetters});
})();
