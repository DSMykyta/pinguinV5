/**
 * ╔ PINGUIN NEXT — PRIVATE ACCOUNTS
 * ╠ ПРИЗНАЧЕННЯ: Читає чинні акаунти V5 через приватний Users sheet.
 * ║ ЗАЛЕЖНОСТІ: Google Service Account, sheet-columns, bcrypt.
 * ║ ПУБЛІЧНИЙ API: createAccounts(), parseAccounts().
 * ║ ПРИНЦИП: Стабільні ключі колонок, жодного публічного доступу до Users.
 * ╚
 */
import { resolveSheetColumns } from '../../src/core/sheet-columns.js';
import { createServiceAccountToken } from '../integrations/glossary-source.js';
import bcrypt from 'bcryptjs';

const required = ['id','username','password_hash','role','created_at','last_login','display_name','avatar','menu'];
const optional = ['status','auth_version'];
const roles = new Set(['admin','editor','viewer']);
const dummyHash = '$2a$12$xewujj83nIrUng90T3MRDOEyobqVuxRX2MY2j/4BwtF3mHRGBgZKa';

export function parseAccounts(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length >= 1000) throw new Error('Invalid Users response');
  const normalize = value => String(value ?? '').trim().toLowerCase();
  const keys = [...required, ...optional.filter(key => rows[0].some(value => normalize(value) === key))];
  const schema = resolveSheetColumns(rows[0], keys, { allowUnknown: true, normalizeHeader: normalize });
  const ids = new Set(), usernames = new Set();
  return rows.slice(1).flatMap(row => {
    // Legacy sheet contains standalone notes outside the account records.
    // Only rows identified as accounts can participate in authentication.
    if (['id','username','password_hash'].every(key => !String(row[schema.index(key)]??'').trim())) return [];
    // A preallocated numeric ID alone is not an account. The live Users
    // sheet contains such a row; it must not deny service to real accounts.
    const idIndex = schema.index('id');
    if (/^\d+$/.test(String(row[idIndex]??'').trim()) &&
        row.every((value,index) => index===idIndex || !String(value??'').trim())) return [];
    const projected = schema.project(row);
    const account = Object.fromEntries(keys.map((key, index) => [key, projected[index]]));
    const id = String(account.id).trim(), username = String(account.username).trim();
    if (!id || !username || ids.has(id) || usernames.has(normalize(username))) throw new Error('Invalid Users identity');
    ids.add(id); usernames.add(normalize(username));
    const role = normalize(account.role);
    const status = normalize(account.status || 'active');
    const authVersion = Number(account.auth_version || 1);
    if (!Number.isSafeInteger(authVersion) || authVersion < 1 || !['active','disabled'].includes(status)) throw new Error('Invalid Users security schema');
    return [{ id, username, role, status, authVersion, passwordHash: String(account.password_hash), display_name: String(account.display_name || username), avatar: normalize(account.avatar) }];
  });
}

export function createAccounts({ environment = process.env, fetcher = globalThis.fetch, getAccessToken = createServiceAccountToken(environment, fetcher) } = {}) {
  async function load() {
    const id = environment.SPREADSHEET_ID_USERS;
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) throw new Error('Users source not configured');
    const token = await getAccessToken();
    const response = await fetcher('https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id) + '/values/Users', {
      headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Users source unavailable');
    return parseAccounts((await response.json()).values);
  }
  const active = account => account?.status === 'active' && roles.has(account.role);
  return Object.freeze({
    async login(username, password) {
      const account = (await load()).find(item => item.username.toLowerCase() === username.trim().toLowerCase());
      const valid = await bcrypt.compare(password, active(account) ? account.passwordHash : dummyHash);
      return valid && active(account) ? account : null;
    },
    async resolve(claims) {
      const account = (await load()).find(item => item.id === claims.id);
      return active(account) && account.authVersion === claims.authVersion ? account : null;
    },
  });
}
