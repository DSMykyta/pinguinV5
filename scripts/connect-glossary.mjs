#!/usr/bin/env node
/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LOCAL GLOSSARY CONNECTION
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірити приватний доступ і записати локальну конфігурацію.
 * ║ ЗАЛЕЖНОСТІ: Node.js, server/integrations/glossary-source.js.
 * ║ ПУБЛІЧНИЙ API: npm run glossary:connect -- <key path> <spreadsheet ID/URL>.
 * ║ ПРИНЦИП: Ключ не копіюється, не виводиться і не потрапляє у Git.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { readFile, realpath, writeFile, rename, unlink } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { createGlossarySource } from '../server/integrations/glossary-source.js';

async function main(){
  const [keyPath,book]=process.argv.slice(2);
  if(!keyPath||!book)throw new Error('Використання: npm run glossary:connect -- "шлях до JSON" "посилання або ID Google Sheets"');
  const root=await realpath(process.cwd()),key=await realpath(resolve(keyPath));
  const rel=relative(root,key);
  if(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep))throw new Error('Збережіть JSON ключ поза папкою репозиторію.');
  if(/[\r\n"'#$]/u.test(key))throw new Error('Шлях до ключа має бути без лапок, #, $ і переносів рядків.');
  const account=JSON.parse(await readFile(key,'utf8'));
  if(account.type!=='service_account'||typeof account.client_email!=='string'||typeof account.private_key!=='string')throw new Error('Потрібен JSON ключ Service Account.');
  const id=book.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1]??book;
  if(!/^[A-Za-z0-9_-]+$/.test(id))throw new Error('Некоректний ID Google Sheets.');
  console.log('Service Account: '+account.client_email);
  const environment={SPREADSHEET_ID_TRANSLATIONS:id,GOOGLE_APPLICATION_CREDENTIALS:key};
  const read=createGlossarySource({environment,authorize:principal=>principal?.local===true});
  // Do not save an unverified configuration.
  const snapshot=await read({local:true});
  const path=resolve(root,'.env.local');
  let previous='';
  try{previous=await readFile(path,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  const retained=previous.split(/\r?\n/u).filter(line=>!/^\s*(?:export\s+)?(?:SPREADSHEET_ID_TRANSLATIONS|GOOGLE_APPLICATION_CREDENTIALS)\s*=/u.test(line)).join('\n').trimEnd();
  const content=(retained?retained+'\n':'')+'SPREADSHEET_ID_TRANSLATIONS='+id+'\nGOOGLE_APPLICATION_CREDENTIALS="'+key.replaceAll('\\','/')+'"\n';
  const temp=path+'.glossary-'+process.pid;
  try{await writeFile(temp,content,{flag:'wx',mode:0o600});await rename(temp,path);}
  finally{await unlink(temp).catch(()=>{});}
  console.log('Підключено: '+(snapshot.terms.length-1)+' термінів, '+(snapshot.servingForms.length-1)+' форм. Перезапустіть npm run dev.');
}
main().catch(error=>{console.error('Не підключено: '+error.message);process.exitCode=1;});
