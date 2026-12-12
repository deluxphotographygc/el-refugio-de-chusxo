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
const $=id=>document.getElementById(id),status=$('contact-status'),list=$('contact-list'), inbox=$('contact-inbox'),more=$('contact-next');
const db=window.supabase.createClient('https://diebzfdswsucuipkxaol.supabase.co',"sb_publishable_O3L23K8uYnf8GgRVe2Wr_w_zVdgmjW5",{auth:{storageKey:'refugio-equipo-v1'},global:{fetch:(u,o)=>fetch(u,{...o,cache:'no-store'})}});const owner='elrefugiodechusxo@gmail.com',limit=30;let page=0, busy=false, allowed=false;
function node(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
function reset(){allowed=false;list.replaceChildren();inbox.hidden=true;$('contact-login').hidden=false;status.textContent='Entra con la cuenta del podcast para ver esta bandeja.';}
async function load(clear){
  if(busy||!allowed)return;busy=true;more.disabled=true;$('contact-refresh').disabled=true;status.textContent='Cargando solicitudes…';
  try {
    const {data:auth,error:authError}=await db.auth.getUser();
    if(authError||auth?.user?.email?.toLowerCase()!==owner){reset();return;}
    const p=clear?0:page,{data,error}=await db.from('refugio_historias').select('id,creado,nombre,origen,perfil,correo').order('creado',{ascending:false}).order('id',{ascending:false}).range(p*limit,p*limit+limit-1);
    if(error)throw error;
    if(!allowed)return;
    if(clear)list.replaceChildren();
    for(const row of data){
      const li=node('li'),full=node('strong',row.nombre);li.append(full,node('p',row.origen+' · '+new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Atlantic/Canary'}).format(new Date(row.creado))));
      const url=row.perfil?perfilSeguro(row.perfil):null;
      if(url){const a=node('a','Abrir perfil ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}
      if(row.correo&&correoSeguro(row.correo)){const a=node('a','Escribir por correo ↗');a.href='mailto:'+encodeURIComponent(row.correo).replace(/%40/i,'@');const wrapper=node('p');wrapper.append(a);li.append(wrapper);}
      list.append(li);
    }
    page=p+1;more.hidden=data.length<limit;status.textContent=list.childElementCount?'':'Todavía no hay solicitudes.';
  }catch{status.textContent='No pude cargar las solicitudes. Pulsa Actualizar para intentarlo de nuevo.';}
  finally{busy=false;more.disabled=false;$('contact-refresh').disabled=false;}
}
db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')reset();});
$('contact-refresh').addEventListener('click',()=>load(true));more.addEventListener('click',()=>load(false));
db.auth.getUser().then(({data,error})=>{if(error||data?.user?.email?.toLowerCase()!==owner){reset();return;}allowed=true;inbox.hidden=false;load(true);}).catch(reset);
})();