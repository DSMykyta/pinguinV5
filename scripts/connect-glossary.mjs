#!/usr/bin/env node
/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LOCAL GLOSSARY CONNECTION
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірити приватний доступ і записати локальну конфігурацію.
 * ║ ЗАЛЕЖНОСТІ: Node.js, server/integrations/glossary-source.js.
 * ║ ПУБЛІЧНИЙ API: npm run glossary:connect -- [--write] [key path spreadsheet ID/URL].
 * ║ ПРИНЦИП: Ключ не копіюється, не виводиться і не потрапляє у Git.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { readFile, realpath, writeFile, rename, unlink } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { loadEnv } from 'vite';
import { createGlossarySource, createServiceAccountToken } from '../server/integrations/glossary-source.js';
import { createSheetTransport } from '../server/integrations/sheet-transport.js';
import { publicSheetBooks } from '../src/core/sheet-access.js';
import { parseEAdditives } from '../src/core/e-additives.js';

async function main(){
  const args=process.argv.slice(2),write=args.includes('--write');
  const positional=args.filter(arg=>arg!=='--write');
  if(positional.length!==0&&positional.length!==2||positional.some(arg=>arg.startsWith('--')))
    throw new Error('Використання: npm run glossary:connect -- --write ["шлях до JSON" "посилання або ID Google Sheets"]');
  const root=await realpath(process.cwd());
  const existing={...loadEnv('development',root,''),...process.env};
  const [keyPath,book=existing.SPREADSHEET_ID_TRANSLATIONS??publicSheetBooks.translations.id]=positional;
  const id=book.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1]??book;
  if(!/^[A-Za-z0-9_-]+$/.test(id))throw new Error('Некоректний ID Google Sheets.');
  if(write&&id!==publicSheetBooks.translations.id)throw new Error('Запис дозволено лише до чинної книги глосарію.');
  const environment={...existing,SPREADSHEET_ID_TRANSLATIONS:id};
  let key;
  if(keyPath||environment.GOOGLE_APPLICATION_CREDENTIALS){
    key=await realpath(resolve(keyPath||environment.GOOGLE_APPLICATION_CREDENTIALS));
    const rel=relative(root,key);
    if(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep))throw new Error('Збережіть JSON ключ поза папкою репозиторію.');
    if(/[\r\n"'#$]/u.test(key))throw new Error('Шлях до ключа має бути без лапок, #, $ і переносів рядків.');
    const account=JSON.parse(await readFile(key,'utf8'));
    if(account.type!=='service_account'||!account.client_email||!account.private_key)throw new Error('Потрібен JSON ключ Service Account.');
    environment.GOOGLE_APPLICATION_CREDENTIALS=key;
    console.log('Service Account: '+account.client_email);
  }else{
    if(!environment.GOOGLE_SERVICE_ACCOUNT_EMAIL||!environment.GOOGLE_PRIVATE_KEY)
      throw new Error('Немає локальних облікових даних Google. Вкажіть шлях до наявного JSON ключа Service Account поза репозиторієм.');
    console.log('Service Account: '+environment.GOOGLE_SERVICE_ACCOUNT_EMAIL);
  }
  const authorize=principal=>principal?.local===true;
  const getAccessToken=createServiceAccountToken(environment,globalThis.fetch,{scope:write?'https://www.googleapis.com/auth/spreadsheets':'https://www.googleapis.com/auth/spreadsheets.readonly'});
  // Public CSV success does not prove the service account can access Google.
  // Force authenticated reads before saving a local configuration.
  const read=createGlossarySource({environment,authorize,getAccessToken,mode:'authenticated'});
  const snapshot=await read({local:true});
  const transport=createSheetTransport({environment,authorize,getAccessToken,mode:'authenticated'});
  const additives=await transport.read('translationEAdditives',{local:true});
  if(additives.potentiallyTruncated)throw new Error('Перевищено ліміт EAdditives.');
  parseEAdditives(additives.rows);
  const path=resolve(root,'.env.local');
  let previous='';
  try{previous=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  const keys=key?['SPREADSHEET_ID_TRANSLATIONS','GOOGLE_APPLICATION_CREDENTIALS','GLOSSARY_WRITE_ENABLED']:['SPREADSHEET_ID_TRANSLATIONS','GLOSSARY_WRITE_ENABLED'];
  const retained=previous.split(/\r?\n/u).filter(line=>!keys.some(name=>new RegExp('^\\s*(?:export\\s+)?'+name+'\\s*=').test(line))).join('\n').trimEnd();
  const content=(retained?retained+'\n':'')+'SPREADSHEET_ID_TRANSLATIONS='+id+'\n'+
    (key?'GOOGLE_APPLICATION_CREDENTIALS="'+key.replaceAll('\\','/')+'"\n':'')+'GLOSSARY_WRITE_ENABLED='+(write?'1':'0')+'\n';
  const temp=path+'.glossary-'+process.pid;
  try{await writeFile(temp,content,{flag:'wx',mode:0o600});await rename(temp,path);}
  finally{await unlink(temp).catch(()=>{});}
  console.log('Підключено: '+(snapshot.terms.length-1)+' термінів, '+(snapshot.servingForms.length-1)+' форм.');
  if(write)console.log('Локальний запис увімкнено. Service Account повинен мати роль Редактор у Google Sheets. Перевірено авторизоване читання; право запису підтверджується при збереженні. Дані таблиці не змінено.');
  else console.log('Режим читання. Для редагування повторіть команду з --write.');
  console.log('Перезапустіть npm run dev.');
}
main().catch(error=>{console.error('Не підключено: '+error.message);process.exitCode=1;});
