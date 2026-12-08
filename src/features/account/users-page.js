/**
 * ╔ PINGUIN NEXT — USERS PAGE
 * ╠ ПРИЗНАЧЕННЯ: Адміністратор переглядає і створює реальні акаунти.
 * ║ ЗАЛЕЖНОСТІ: CollectionView, Dialog, Input, Select, Badge, Auth API.
 * ║ ПУБЛІЧНИЙ API: mount(host,context).
 * ║ ПРИНЦИП: Спільні компоненти та перевірена сервером сесія.
 * ╚
 */
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createIconButton, withButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createInput } from '../../ui/input/input.js';
import { createPasswordInput } from '../../ui/input/password-input.js';
import { createSelect } from '../../ui/select/select.js';
import { createFieldStack } from '../../ui/compound-field/compound-field.js';
import { showDialog } from '../../ui/dialog/dialog.js';
import { showToast } from '../../ui/toast/toast.js';
import { createSwitch } from '../../ui/switch/switch.js';
import { requestAuth } from '../../core/auth-api.js';
import { createRoleBadge,ROLE_LABELS } from './role-badge.js';

export function mount(host,{signal,setHeaderActions,setFooterContent,setAsideContext}){
  let authorized=false, pending=false, dialogOpen=false,currentUserId=null,users=[];
  const statusWrites=new Set();
  const columns=[
    {key:'display_name',label:'Ім’я',primary:true},
    {key:'username',label:'Логін',mobileSummary:true},
    {key:'role',label:'Роль',mobileSummary:true,render:row=>createRoleBadge(row.role)},
    {key:'status',label:'Статус',width:140,align:'center',render:(row,{signal:rowSignal})=>{
      const control=createSwitch({label:'Доступ',checked:row.status==='active',disabled:row.id===currentUserId||statusWrites.has(row.id),onChange:enabled=>setStatus(row.id,enabled)});
      control.input.setAttribute('aria-label','Доступ: '+row.display_name);
      rowSignal.addEventListener('abort',()=>control.destroy(),{once:true});
      return control.element;
    }}
  ];
  const collection=createCollectionView({label:'Користувачі',columns,initialSort:{key:'display_name',direction:'asc'},pageSize:25});
  const toolbar=document.createElement('div');configureToolbar(toolbar,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити користувачів',icon:'refresh',action:'refresh-users',variant:'mini',tooltip:true,onClick:()=>void load()});
  toolbar.append(refresh);
  function syncFab(){if(!signal.aborted)setAsideContext({title:'Користувачі',unavailable:true,fabAction:{label:'Створити користувача',icon:'plus',popup:'dialog',disabled:!authorized||pending||statusWrites.size>0,onActivate:()=>void createUser()}});}
  syncFab();
  host.replaceChildren(collection.element);setHeaderActions(toolbar);setFooterContent(collection.footerContent);
  async function setStatus(id,enabled){
    if(!authorized||pending||statusWrites.has(id)||signal.aborted||id===currentUserId)return false;
    statusWrites.add(id);syncFab();
    try{
      const result=await requestAuth('setUserStatus',{id,enabled});
      if(result.user?.id!==id||result.user.status!==(enabled?'active':'disabled'))throw new Error('Сервер не підтвердив зміну статусу.');
      users=users.map(user=>user.id===id?result.user:user);
      if(!signal.aborted){
        showToast(enabled?'Доступ відновлено.':'Доступ вимкнено.',{type:'success'});
      }
      return true;
    }catch(error){
      if(!signal.aborted){if(error.status===401||error.status===403)deny(error);showToast(error.message,{type:'error'});}
      return false;
    }finally{
      statusWrites.delete(id);
      if(!signal.aborted){
        if(authorized&&!statusWrites.size)collection.setRows(users);
        syncFab();
      }
    }
  }
  function deny(error){
    authorized=false;users=[];syncFab();collection.setRows([]);collection.setDataState('error',error.message);
  }
  async function load(){
    if(pending||statusWrites.size||signal.aborted)return;
    pending=true;syncFab();
    collection.setDataState('loading');
    try{
      const result=await withButtonLoading(refresh,()=>requestAuth('listUsers'));
      if(signal.aborted)return;
      if(!Array.isArray(result.users))throw new Error('Реєстр користувачів недоступний.');
      authorized=true;currentUserId=result.currentUserId??null;users=result.users;collection.setRows(users);
    }catch(error){if(!signal.aborted)deny(error);}
    finally{pending=false;syncFab();}
  }
  async function createUser(){
    if(!authorized||dialogOpen||statusWrites.size||signal.aborted)return;
    dialogOpen=true;
    const name=createInput({label:'Ім’я',required:true});
    const login=createInput({label:'Логін',required:true,autocomplete:'off'});
    const password=createPasswordInput({label:'Пароль',required:true,autocomplete:'new-password'});
    const role=createSelect({label:'Роль',options:Object.entries(ROLE_LABELS).map(([value,label])=>({value,label})),value:'viewer',required:true});
    const controls=[name,login,password,role];
    const content=createFieldStack(...controls.map(c=>c.element));
    const draft=()=>({display_name:name.getValue().trim(),username:login.getValue().trim(),password:password.getValue(),role:role.getValue()});
    function validate(){
      const d=draft();
      const errors=[!d.display_name||d.display_name.length>128?'Вкажіть ім’я (до 128 символів)':'',
        !/^[a-zA-Z0-9._-]{3,64}$/.test(d.username)?'Логін: 3–64 латинські літери, цифри, крапка, дефіс або підкреслення':'',
        [...d.password].length<6?'Пароль: мінімум 6 символів':new TextEncoder().encode(d.password).length>72?'Пароль надто довгий':'',
        !Object.hasOwn(ROLE_LABELS,d.role)?'Оберіть роль':''];
      controls.forEach((c,i)=>c.setError(errors[i]));
      return errors.every(e=>!e);
    }
    try{
      await showDialog({title:'Створити користувача',content,confirmText:'Створити',cancelText:'Скасувати',validate,
        onConfirm:async()=>{
          if(signal.aborted||!authorized)return false;
          try{await requestAuth('createUser',{draft:draft()});password.setValue('');showToast('Користувача створено.',{type:'success'});await load();return true;}
          catch(error){if(error.status===401||error.status===403)deny(error);showToast(error.message,{type:'error'});return false;}
        }});
    }finally{password.setValue('');controls.forEach(c=>c.destroy());dialogOpen=false;}
  }
  void load();
  return ()=>{collection.destroy();toolbar.remove();};
}
