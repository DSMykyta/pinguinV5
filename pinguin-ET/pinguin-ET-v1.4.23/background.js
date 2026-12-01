const origin='https://etalon.sport-atlet.ua/';
chrome.action.onClicked.addListener(tab=>{
  if(!tab.id)return;
  chrome.tabs.sendMessage(tab.id,{type:'pget-menu-toggle'},{frameId:0}).catch(()=>{});
});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url?.startsWith(origin)||message?.type!=='pget-relay')return;
  const query=message.query;
  if(!['pget-status','pget-field'].includes(query?.type))return;
  chrome.tabs.sendMessage(sender.tab.id,query).then(respond,()=>respond(null));
  return true;
});


// SKU resolver: a single inactive, real Etalon tab per requesting tab.
const skuTabs=new Map();
const skuOrigin='https://etalon.sport-atlet.ua';
function skuRoute(raw){
  try{
    const u=new URL(raw);if(u.origin!==skuOrigin||!u.pathname.startsWith('/p/run/'))return false;
    const p=new URLSearchParams(u.pathname.slice('/p/run/'.length));
    if(p.get('h')!=='table'||p.get('a[action]')!=='view')return false;
    const table=p.get('a[name]');
    if(table!=='price'&&!(table==='article'&&p.get('a[config]')==='article-item'))return false;
    const keys=[...p.keys()].filter(k=>k.startsWith('a[filter]['));
    if(keys.length!==1||!['a[filter][code]','a[filter][variantID]'].includes(keys[0]))return false;
    return /^(?:=|\*-\*)\|[^|]+$/.test(p.get(keys[0])||'');
  }catch{return false;}
}
async function skuClose(owner){
  const job=skuTabs.get(owner);skuTabs.delete(owner);
  if(job?.tabId)try{await chrome.tabs.remove(job.tabId);}catch{}
}
async function skuMessage(message,sender){
  const owner=sender.tab.id, kind=message.type;
  if(kind==='pget-sku-close'){await skuClose(owner);return {ok:true};}
  let job=skuTabs.get(owner);
  if(kind==='pget-sku-navigate'){
    if(!skuRoute(message.url))throw Error('Недозволений маршрут пошуку.');
    if(!job){
      job={tabId:null,url:message.url};skuTabs.set(owner,job);
      const tab=await chrome.tabs.create({url:message.url,active:false,openerTabId:owner});
      if(skuTabs.get(owner)!==job){await chrome.tabs.remove(tab.id);throw Error('Пошук скасовано.');}
      job.tabId=tab.id;
    }else{
      job.url=message.url;
      await chrome.tabs.update(job.tabId,{url:message.url});
    }
    return {ok:true};
  }
  if(kind==='pget-sku-read'){
    if(!job||job.url!==message.url||!job.tabId)return {error:'Службова вкладка пошуку відсутня або була закрита.'};
    try{return await chrome.tabs.sendMessage(job.tabId,{type:'pget-sku-read-rendered',url:job.url},{frameId:0});}
    catch{return {pending:true};}
  }
  return {error:'Невідома команда.'};
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!sender.tab?.id||sender.frameId!==0||!sender.url?.startsWith(origin)||!['pget-sku-navigate','pget-sku-read','pget-sku-close'].includes(message?.type))return;
  // A helper cannot itself own another helper.
  if([...skuTabs.values()].some(j=>j.tabId===sender.tab.id))return;
  skuMessage(message,sender).then(respond,e=>respond({error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(id=>{
  if(skuTabs.has(id))skuClose(id);
  for(const [owner,job] of skuTabs)if(job.tabId===id)skuTabs.delete(owner);
});
