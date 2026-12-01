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
