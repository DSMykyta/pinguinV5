/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE EXPORT
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Записує Blob через браузер або вибрану папку.
 * ║ ЗАЛЕЖНОСТІ: Browser File System Access API.
 * ║ ПУБЛІЧНИЙ API: downloadImage(), writeImage(), pickImageDirectory().
 * ║ ПРИНЦИП: Один експорт для обох редакторів.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export function downloadImage(blob,name) {
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url;link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function pickImageDirectory() {
  if(typeof window.showDirectoryPicker!=='function')throw Error('Вибір папки недоступний. Скористайтеся звичайним завантаженням.');
  return window.showDirectoryPicker({mode:'readwrite'});
}
export async function writeImage(directory,blob,name) {
  const dot=name.lastIndexOf('.'),base=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';
  let candidate=name;
  for(let i=0;;i++){
    candidate=i===0?name:base+'-'+i+ext;
    try{await directory.getFileHandle(candidate);}
    catch(error){if(error?.name==='NotFoundError')break;throw error;}
  }
  const handle=await directory.getFileHandle(candidate,{create:true});
  const writable=await handle.createWritable();
  try{await writable.write(blob);await writable.close();}
  catch(error){await writable.abort().catch(()=>{});throw error;}
}
