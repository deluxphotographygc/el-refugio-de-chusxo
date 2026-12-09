'use strict';
(() => {
 const key="sb_publishable_O3L23K8uYnf8GgRVe2Wr_w_zVdgmjW5", api='https://diebzfdswsucuipkxaol.supabase.co/rest/v1/rpc/';
 const form=document.querySelector('#review-form'), section=document.querySelector('#opiniones');
 if(!form||!section)return;
 const send=form.querySelector('button'), status=document.querySelector('#review-submit-status'), list=document.querySelector('#review-list'), score=document.querySelector('#review-score');
 const rpc=async(name,body)=>{
  const response=await fetch(api+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Request failed'); return response.json();
 };
 const el=(tag,content,cls)=>{const item=document.createElement(tag);item.textContent=content;if(cls)item.className=cls;return item;};
 async function load(){
  try{
   const data=await rpc('refugio_opiniones_publicas',{});
   if(!data.total){score.textContent='Todavía no hay valoraciones publicadas. ¿Te animas a dejar la primera?';return;}
   const average=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(data.media);
   score.textContent=average+' / 5 · '+data.total+(data.total===1?' valoración':' valoraciones');
   for(const review of data.opiniones){
    const card=el('article','','review-card'), stars=el('div','★'.repeat(review.estrellas)+'☆'.repeat(5-review.estrellas),'review-star-text');
    stars.setAttribute('role','img');stars.setAttribute('aria-label',review.estrellas+' de 5 estrellas');
    card.append(stars,el('small',(review.alias||'Anónimo')+' · '+(review.perfil==='invitado'?'Invitado/a':'Público')));
    if(review.comentario)card.append(el('p',review.comentario));list.append(card);
   }
  }catch{score.textContent='No pudimos cargar las valoraciones ahora mismo.';}
 }
 let pending=false, id=null;
 send.disabled=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(pending||!form.reportValidity())return;
  pending=true;send.disabled=true;status.textContent='Enviando…';
  try{
   id??=crypto.randomUUID();
   const v=new FormData(form);
   const saved=await rpc('refugio_enviar_opinion',{p_id:id,p_perfil:v.get('perfil'),p_estrellas:Number(v.get('estrellas')),p_alias:v.get('alias').trim(),p_comentario:v.get('comentario').trim()});
   if(saved!==true)throw Error('Not saved');
   form.reset();id=null;status.textContent='¡Gracias! Tu valoración llegó al equipo y queda pendiente de revisión.';
  }catch{status.textContent='No pudimos confirmar el envío. Espera un momento y vuelve a intentarlo.';}
  finally{pending=false;send.disabled=false;}
 });
 if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void load();}},{rootMargin:'350px'});observer.observe(section);
 }else{void load();}
})();