/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE POLICY
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Розподіл декоративних фото та розміри Wikimedia.
 * ║ ЗАЛЕЖНОСТІ: Немає; чисті функції.
 * ║ ПУБЛІЧНИЙ API: planFallbacks(), imagePreviewUrl().
 * ║ ПРИНЦИП: Не змінює джерела даних і не завантажує файли.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

export function planFallbacks(keys,assets,seed=0){
  const pool=[...new Set(assets)];
  const plan=new Map();
  if(!pool.length)return plan;
  const recent=new Set(),queue=[];
  for(const key of keys){
    let hash=2166136261;
    for(const char of String(key))hash=Math.imul(hash^char.codePointAt(0),16777619);
    const start=((hash^seed)>>>0)%pool.length;
    let chosen=pool[start];
    for(let step=0;step<pool.length;step++){
      const candidate=pool[(start+step)%pool.length];
      if(!recent.has(candidate)){chosen=candidate;break;}
    }
    plan.set(key,chosen);
    recent.add(chosen);queue.push(chosen);
    if(queue.length>=pool.length)recent.delete(queue.shift());
  }
  return plan;
}

export function imagePreviewUrl(src,size='tile'){
  if(size==='original')return src;
  try{
    const url=new URL(src);
    const match=url.pathname.match(/^\/wikipedia\/commons\/([0-9a-f]\/([0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|webp)))$/i);
    if(url.protocol!=='https:'||url.hostname!=='upload.wikimedia.org'||!match||url.search||url.hash)return src;
    const width=size==='thumbnail'?120:500;
    return url.origin+'/wikipedia/commons/thumb/'+match[1]+'/'+width+'px-'+match[3];
  }catch{return src;}
}
