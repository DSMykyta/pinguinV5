/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — EMPTY STATE
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдине оформлення порожньої області — текст поверх CloudGradient.
 * ║ ЗАЛЕЖНОСТІ: CloudGradient, DOM.
 * ║ ПУБЛІЧНИЙ API: createEmptyState().
 * ║ ПРИНЦИП: Не містить правил колекції, фото або збереження.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createCloudGradient } from '../cloud-gradient/cloud-gradient.js';

export function createEmptyState({message='Немає записів',tone='tertiary',background='page',description='',recovery=null}={}) {
  const element=document.createElement('div');
  element.className='pg-empty-state';
  element.setAttribute('role','status');
  const cloud=createCloudGradient({tone,background});
  cloud.element.classList.add('pg-empty-state__cloud');
  const content=document.createElement('div');
  content.className='pg-empty-state__message';
  const title=document.createElement('strong');
  element.append(cloud.element,content);
  let frame=0,disposed=false,mounted=false;
  function setContent({message,description='',recovery=null}){
    title.textContent=String(message);
    content.replaceChildren(title);
    if(description){const text=document.createElement('span');text.textContent=description;content.append(text);}
    if(recovery instanceof HTMLElement)content.append(recovery);
  }
  function mount(){
    if(disposed||mounted||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(disposed||!element.isConnected)return;
      cloud.mount();mounted=true;
    });
  }
  function destroy(){
    if(disposed)return;
    disposed=true;
    if(frame)cancelAnimationFrame(frame);
    cloud.destroy();element.remove();
  }
  setContent({message,description,recovery});
  return Object.freeze({element,setContent,mount,destroy});
}
