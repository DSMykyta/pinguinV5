/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — IMAGE RENDERING
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Canvas-трансформації та рендеринг порівняння.
 * ║ ЗАЛЕЖНОСТІ: Browser Canvas 2D, Blob.
 * ║ ПУБЛІЧНИЙ API: imageDimensions(), transformImage(), drawComparison(), encodeImage(), decodeImage().
 * ║ ПРИНЦИП: Одна модель пікселів для preview та експорту, без UI.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

export const MAX_SIDE = 8192;
export const MAX_PIXELS = 40000000;
export const MAX_FILE_BYTES = 32 * 1024 * 1024;
export const COMPARISON_SIZE = 1000;
export const IMAGE_FORMATS = Object.freeze([
  { value: 'image/jpeg', label: 'JPEG' }, { value: 'image/png', label: 'PNG' },
  { value: 'image/webp', label: 'WebP' }, { value: 'image/avif', label: 'AVIF' },
]);
export function imageDimensions(width, height, mode, targetWidth, targetHeight) {
  const w = mode === 'square' ? Math.max(width, height) : targetWidth ?? width;
  const h = mode === 'square' ? Math.max(width, height) : targetHeight ?? height;
  if (![w,h].every(n => Number.isSafeInteger(n) && n > 0 && n <= MAX_SIDE) || w*h > MAX_PIXELS) {
    throw new RangeError('Розмір полотна має бути від 1 до 8192 px і до 40 Мп.');
  }
  return { width: w, height: h };
}
export function decodeImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error('Браузер не зміг прочитати зображення.'));
    image.src = src;
  });
}
function canvasFor(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  return canvas;
}
export function transformImage(image, mode, targetWidth, targetHeight) {
  const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
  const size = imageDimensions(w,h,mode,targetWidth,targetHeight);
  const canvas = canvasFor(size.width,size.height);
  const ctx = canvas.getContext('2d');
  if (mode === 'resize') ctx.drawImage(image,0,0,size.width,size.height);
  else {
    // Біле тло є частиною пікселів результату, незалежно від теми інтерфейсу.
    ctx.fillStyle = 'white'; ctx.fillRect(0,0,size.width,size.height);
    ctx.drawImage(image,(size.width-w)/2,(size.height-h)/2,w,h);
  }
  return canvas;
}
export function encodeImage(canvas, mime, quality = .9) {
  return new Promise((resolve,reject) => {
    try {
      canvas.toBlob(blob => {
        if (!blob || blob.type !== mime) reject(Error('Браузер не підтримує вихідний формат ' + mime + '.'));
        else resolve(blob);
      },mime,quality);
    } catch(error) { reject(error); }
  });
}
export function exportCanvas(image,mime) {
  const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height;
  imageDimensions(w,h,'resize');
  const canvas = canvasFor(w,h), ctx = canvas.getContext('2d');
  if (mime === 'image/jpeg') { ctx.fillStyle = 'white'; ctx.fillRect(0,0,w,h); }
  ctx.drawImage(image,0,0,w,h);
  return canvas;
}
export function fittedRect(width,height,x,y,maxWidth,maxHeight,scale=1) {
  const factor = Math.min(maxWidth/width,maxHeight/height)*scale;
  const w=width*factor,h=height*factor;
  return { x:x+(maxWidth-w)/2, y:y+(maxHeight-h)/2, width:w, height:h };
}
export function wrapText(text, measure, maxWidth) {
  const lines=[];
  for (const paragraph of String(text).split('\n')) {
    let line='';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next=line ? line+' '+word : word;
      if (line && measure(next)>maxWidth) { lines.push(line); line=word; }
      else line=next;
    }
    lines.push(line);
  }
  return lines;
}
export function comparisonHit(x,y,count) {
  const colW=COMPARISON_SIZE/count;
  const index=Math.max(0,Math.min(count-1,Math.floor(x/colW)));
  if(y<275)return {kind:'title'};
  if(y<725){
    for(let i=1;i<count;i++)if(Math.abs(x-colW*i)<=30&&Math.abs(y-500)<=30)return {kind:'arrow'};
    return {kind:'photo',index};
  }
  if(y<776)return {kind:'label',index};
  return {kind:'footer'};
}
export function drawComparison(canvas,{ title,footer,slots,showArrow },{omitText=null}={}) {
  const size=COMPARISON_SIZE;
  if(canvas.width!==size)canvas.width=size;
  if(canvas.height!==size)canvas.height=size;
  const ctx=canvas.getContext('2d'), colW=size/slots.length;
  ctx.fillStyle='white';ctx.fillRect(0,0,size,size);
  ctx.fillStyle='black';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='400 50px Geologica, sans-serif';
  if(omitText?.kind!=='title')ctx.fillText(title,size/2,137.5,940);
  for (const [i,slot] of slots.entries()) {
    if(!slot.image)continue;
    const image=slot.image, x=colW*i;
    const rect=fittedRect(image.naturalWidth||image.width,image.naturalHeight||image.height,x,275,colW,450,slot.scale/100);
    ctx.save();ctx.beginPath();ctx.rect(x,275,colW,450);ctx.clip();
    ctx.drawImage(image,rect.x,rect.y,rect.width,rect.height);ctx.restore();
  }
  if(showArrow) for(let i=1;i<slots.length;i++){
    ctx.save();ctx.translate(colW*i-30,470);ctx.scale(2.5,2.5);
    ctx.strokeStyle='black';ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(4,12);ctx.lineTo(20,12);ctx.moveTo(20,12);ctx.lineTo(16,8);ctx.moveTo(20,12);ctx.lineTo(16,16);ctx.stroke();ctx.restore();
  }
  ctx.fillStyle='black';ctx.font='400 25px Geologica, sans-serif';
  slots.forEach((slot,i)=>{if(omitText?.kind!=='label'||omitText.index!==i)ctx.fillText(slot.label,colW*(i+.5),750.5,colW-20);});
  ctx.font='400 35px Geologica, sans-serif';ctx.textBaseline='top';
  const lines=wrapText(footer,value=>ctx.measureText(value).width,800);
  const lineHeight=Math.min(44,204/Math.max(1,lines.length));
  if(lineHeight<44)ctx.font='400 '+(35*lineHeight/44)+'px Geologica, sans-serif';
  const y=776+(224-lines.length*lineHeight)/2;
  if(omitText?.kind!=='footer')lines.forEach((line,i)=>ctx.fillText(line,size/2,y+i*lineHeight,800));
  return canvas;
}
