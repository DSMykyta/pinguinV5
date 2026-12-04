/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHEET COLUMN IDENTITY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Визначає фізичні колонки за стабільними ключами.
 * ║ ЗАЛЕЖНОСТІ: Немає.
 * ║ ПУБЛІЧНИЙ API: resolveSheetColumns(), projectSheetRows(), matchesSheetColumns().
 * ║ ПРИНЦИП: Індекси джерела використовуються тільки на межі адаптера.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

const present=value=>String(value??'').trim()!=='';

export function resolveSheetColumns(header,columns,{widths=[columns.length],allowUnknown=false,normalizeHeader=value=>String(value??'').trim()}={}){
  if(!Array.isArray(header)||!Array.isArray(columns)||!columns.length||new Set(columns).size!==columns.length)
    throw new TypeError('Invalid sheet headers');
  const positions=new Map();
  for(const [index,raw] of header.entries()){
    const key=normalizeHeader(raw);
    if(!key)continue;
    if(positions.has(key))throw new TypeError('Duplicate sheet column: '+key);
    if(!allowUnknown&&!columns.includes(key))throw new TypeError('Unknown sheet column: '+key);
    positions.set(key,index);
  }
  const keys=columns.filter(key=>positions.has(key));
  if(!widths.some(width=>keys.length===width&&columns.slice(0,width).every(key=>positions.has(key))))
    throw new TypeError('Missing or invalid sheet headers: '+columns.filter(key=>!positions.has(key)).join(', '));
  const named=new Set(positions.values());
  return Object.freeze({
    keys:Object.freeze(keys),
    index(key){if(!positions.has(key))throw new TypeError('Missing sheet column: '+key);return positions.get(key);},
    project(row){
      if(!Array.isArray(row))throw new TypeError('Invalid sheet row');
      if(row.some((value,index)=>present(value)&&!named.has(index)))throw new TypeError('Data in unnamed sheet column');
      return keys.map(key=>row[positions.get(key)]??'');
    }
  });
}
export function matchesSheetColumns(header,columns,options){
  try{resolveSheetColumns(header,columns,options);return true;}catch{return false;}
}
export function projectSheetRows(rows,columns,options){
  if(!Array.isArray(rows)||!rows.length)throw new TypeError('Invalid sheet headers');
  const schema=resolveSheetColumns(rows[0],columns,options);
  const unchanged=rows[0].length===schema.keys.length&&schema.keys.every((key,i)=>rows[0][i]===key);
  const projected=rows.slice(1).map(row=>{
    const values=schema.project(row);
    return unchanged?row:values;
  });
  return unchanged?rows:[schema.keys,...projected];
}
