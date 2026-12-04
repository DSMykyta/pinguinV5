/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET TRANSPORT
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Спільний транспорт Google Sheets для всіх дозволених джерел.
 * ║ ЗАЛЕЖНОСТІ: Явні вхідні дані та стандартні API.
 * ║ ПУБЛІЧНИЙ API: createSheetTransport().
 * ║ ПРИНЦИП: Єдина конфігурація, без секретів у клієнті.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { SHEETS_ACCESS_MODE,readPublicSheet,resolveSheetOperation } from '../../src/core/sheet-access.js';
import { createSheetsReader } from './sheets-reader.js';

export function createSheetTransport({mode=SHEETS_ACCESS_MODE,environment=process.env,authorize,getAccessToken,fetcher=globalThis.fetch}={}){
  if(!['public','authenticated'].includes(mode)||typeof authorize!=='function')throw new Error('Invalid Sheets transport configuration');
  const reader=mode==='authenticated'?createSheetsReader({environment,authorize,getAccessToken,fetcher}):null;
  return Object.freeze({
    async read(key,principal){
      resolveSheetOperation(key);
      if(!principal||await authorize(principal,key)!==true)throw new Error('Sheet read forbidden');
      if(reader)return reader.read(key,principal);
      return readPublicSheet(key,{environment,fetcher});
    }
  });
}
