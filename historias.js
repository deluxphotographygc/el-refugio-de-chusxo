(()=>{'use strict';
function perfilSeguro(value) {
  let raw=value.trim();if(!raw)return null;
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw='https://'+raw;
  try {
    let u=new URL(raw);
    if(u.protocol!=='https:'||u.port||u.username||u.password||raw.includes('\\'))return null;
    const host=u.hostname.replace(/^www\./,'').replace(/^m\.facebook\.com$/,'facebook.com').replace(/^twitter\.com$/,'x.com').replace(/^threads\.net$/,'threads.com');
    const path=u.pathname.replace(/\/$/,'');
    const rules={'instagram.com':/^\/[a-z0-9._]{1,30}$/i,'tiktok.com':/^\/@[a-z0-9._]{1,40}$/i,'facebook.com':/^\/[a-z0-9._-]{2,100}$/i,'youtube.com':/^\/(@[a-z0-9._-]{1,80}|(channel|c|user)\/[a-z0-9._-]{1,100})$/i,'x.com':/^\/[a-z0-9_]{1,30}$/i,'threads.com':/^\/@[a-z0-9._]{1,40}$/i,'linkedin.com':/^\/in\/[a-z0-9._%-]{1,100}$/i,'twitch.tv':/^\/[a-z0-9_]{1,30}$/i};
    if(!Object.hasOwn(rules,host)||!rules[host].test(path)||/^\/(l|login|reels|explore|stories|direct|share|help|home|accounts|settings|intent)(\/|$)/i.test(path))return null;
    if(host==='facebook.com'&&path==='/profile.php'){const id=u.searchParams.get('id');return id&&/^[0-9]{1,25}$/.test(id)?'https://www.facebook.com/profile.php?id='+id:null}
    return 'https://'+(({ 'instagram.com':'www.instagram.com','tiktok.com':'www.tiktok.com','facebook.com':'www.facebook.com','youtube.com':'www.youtube.com','linkedin.com':'www.linkedin.com','twitch.tv':'www.twitch.tv' })[host]||host)+path;
  } catch{return null}
}
const correoSeguro=value=>value.trim().length<=254&&/^[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i.test(value.trim());
const $=id=>document.getElementById(id),form=$('story-form');if(!form)return;const send=form.querySelector('button'),status=$('story-status');
function show(text){status.hidden=false;status.textContent=text;}
const noProfile=$('story-no-profile'),profile=$('story-profile'),profileField=$('story-profile-field');
function syncProfile(){profileField.hidden=noProfile.checked;profile.required=!noProfile.checked;profile.disabled=noProfile.checked;}
noProfile.addEventListener('change',syncProfile);syncProfile();send.disabled=false;
form.addEventListener('submit',async e=>{e.preventDefault();if(send.disabled)return;
  const n=$('story-name').value.trim(),o=$('story-origin').value.trim(),raw=noProfile.checked?'':profile.value.trim(),p=perfilSeguro(raw),mail=$('story-email').value.trim();
  if(n.length<2||o.length<2){show('Escribe tu nombre y tu isla o municipio.');return;}
  if(!noProfile.checked&&!p){show('Pega un enlace válido a tu perfil o marca «No tengo redes sociales».');$('story-profile').focus();return;}
  if(!mail||!correoSeguro(mail)){show('Revisa tu correo electrónico.');$('story-email').focus();return;}
  if($('story-website').value)return;
  send.disabled=true;send.textContent='Enviando…';status.hidden=true;
  try{
    const r=await fetch('https://diebzfdswsucuipkxaol.supabase.co/rest/v1/rpc/refugio_enviar_historia_contacto',{method:'POST',headers:{apikey:"sb_publishable_O3L23K8uYnf8GgRVe2Wr_w_zVdgmjW5",'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000),body:JSON.stringify({p_nombre:n,p_origen:o,p_perfil:p,p_correo:mail})});
    if(!r.ok||await r.json()!==true)throw Error('not confirmed');
    form.reset();syncProfile();show('Solicitud recibida. Gracias por querer compartir tu historia con El Refugio.');
  }catch{show('No pudimos confirmar el envío. Vuelve a intentarlo en unos minutos.');}
  finally{send.disabled=false;send.textContent='Enviar solicitud';}
});
})();