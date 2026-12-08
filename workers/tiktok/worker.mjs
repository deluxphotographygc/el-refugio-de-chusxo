const SITE = 'https://elrefugiodechusxo.com';
const HANDLE = 'elrefugiodechusxo';
// Existing public posts from the podcast provide independent proof of account ownership
// if TikTok returns a short share URL. Once connected, open_id remains pinned.
const KNOWN_POSTS = new Set(['7715356057014521110','7715190187298491670','7712730803871976726','7711623835421887766','7711267500104764694','7710900720597290262']);
const COVER_HOSTS = ['tiktokcdn.com','tiktokcdn-us.com','tiktokcdn-eu.com','tiktokv.com','byteoversea.com'];
const SETUP_ERRORS = {
  token_client:'TikTok rechazó las claves de la aplicación de prueba (TT-01).',
  token_grant:'TikTok rechazó el código de autorización. Inicia de nuevo la conexión (TT-02).',
  missing_permissions:'TikTok no concedió los permisos de perfil y vídeos públicos (TT-03).',
  token_response:'TikTok no devolvió todos los datos de acceso y renovación esperados (TT-04).',
  invalid_state:'La sesión de autorización ha caducado o ya se usó. Inicia de nuevo la conexión (TT-05).',
  unverified_account:'No se pudo confirmar que el perfil autorizado fuera @elrefugiodechusxo (TT-06).',
  video_denied:'La API de TikTok no permitió consultar los vídeos. Revisa video.list en Prueba Refugio (TT-07).',
  empty_feed:'TikTok no devolvió vídeos públicos con miniaturas para mostrar (TT-08).',
  service_error:'No se pudo contactar con TikTok o guardar la conexión (TT-09).',
  token_network:'El servidor no pudo completar la petición al servicio de autorización de TikTok (TT-10).',
  token_invalid_request:'TikTok rechazó el formato de la solicitud de acceso (TT-11).',
  token_unexpected:'TikTok devolvió una respuesta de autorización que no se pudo interpretar (TT-12).',
  account_storage:'TikTok autorizó la lectura, pero el servidor no pudo guardar la conexión (TT-13).',
};
const SCOPES = 'user.info.basic,video.list';
const API = 'https://open.tiktokapis.com';
const STATE_COOKIE = '__Host-tt-setup';
const FORM_COOKIE = '__Host-tt-form';
const PREVIEW_COOKIE = '__Host-tt-preview';
const SECURITY = {'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const SITE_ORIGINS = [SITE,'https://www.elrefugiodechusxo.com'];
const COOKIE_ATTRS = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const TXT = new TextEncoder();
const json = (body,status=200,headers={}) => Response.json(body,{status,headers:{...SECURITY,...headers}});
const html = (str,status=200,headers={}) => new Response('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TikTok · El Refugio</title><main>'+str+'</main></html>',{status,headers:{...SECURITY,'Content-Type':'text/html; charset=utf-8',...headers}});
const nonce = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('');
const validNonce = value => /^[a-f0-9]{64}$/.test(value ?? '');
const cookie = (req,name) => req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const msg = (title,details) => '<h1>'+title+'</h1><p>'+details+'</p>';
async function equal(a,b) {
  if(typeof a !== 'string'||typeof b !== 'string'||!a||!b||a.length>256||b.length>256) return false;
  const [x,y] = await Promise.all([a,b].map(v=>crypto.subtle.digest('SHA-256',TXT.encode(v))));
  let v=0;
  const ax=new Uint8Array(x), ay=new Uint8Array(y);
  for(let i=0;i<32;i++) v|=ax[i]^ay[i];
  return v===0;
}
const callbackPath = '/auth/callback';
const present = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const previewHTML = posts => '<style>body{margin:0;background:#17110e;color:#fff4e5;font:1rem/1.5 system-ui}main{max-width:820px;margin:auto;padding:2rem 1rem}h1{font:2.4rem Georgia;margin:.4em 0}main>a,.small{color:#f2b77b}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.card{display:block;color:inherit;text-decoration:none;background:#221611;border:1px solid #735336;border-radius:12px;overflow:hidden}.card img{width:100%;aspect-ratio:4/5;object-fit:cover;display:block;background:#2c1e19}.card span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:.6rem;line-height:1.35;min-height:2.7em;font-size:.95rem}@media(max-width:550px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>'+
  '<p class="small">El Refugio de Chusxo · Vista de prueba</p><h1>Detrás de bastidores</h1><p>Últimos '+posts.length+' vídeos públicos de @elrefugiodechusxo, cargados desde TikTok.</p><div class="grid">'+
  posts.map(p=>'<a class="card" href="'+present(p.url)+'" target="_blank" rel="noopener noreferrer"><img src="'+present(p.cover)+'" alt="" referrerpolicy="no-referrer"><span>'+present(p.title)+'</span></a>').join('')+
  '</div><p><a class="small" href="'+SITE+'/#making">Volver a la web pública</a></p>';
function configured(env) {
  return Boolean(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET && env.SETUP_PASSWORD && env.ORIGIN && env.TIKTOK_STATE);
}
function service(env,path,data) {
  const state=env.TIKTOK_STATE.get(env.TIKTOK_STATE.idFromName('owner-account'));
  return state.fetch('https://internal.invalid/'+path,data===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
}
function cors(req) {
  const from=req.headers.get('Origin');
  return {'Vary':'Origin',...(SITE_ORIGINS.includes(from)?{'Access-Control-Allow-Origin':from}:{})};
}
export default {async fetch(req,env) {
  const url = new URL(req.url);
  if(!configured(env)) return json({error:'not_configured'},503);
  if(url.origin!==env.ORIGIN) return json({error:'not_found'},404);
  try {
    if(url.pathname==='/sandbox/health'&&req.method==='GET'&&env.ORIGIN.includes('-prueba.')){
      const result=await service(env,'diagnose');
      return json(await result.json(),result.status);
    }
    if(url.pathname==='/api/tiktok'&&req.method==='GET'){
      const result=await service(env,'videos');
      return json(await result.json(),result.status,{...cors(req),'Cache-Control':result.ok?'public, max-age=120':'no-store'});
    }
    if(url.pathname==='/sandbox/preview'&&req.method==='GET'&&env.ORIGIN.includes('-prueba.')){
      const session=cookie(req,PREVIEW_COOKIE);
      const result=validNonce(session)?await service(env,'preview',{session}):null;
      if(!result?.ok)return html(msg('Vista de prueba','Autoriza el perfil para acceder a la vista de prueba.')+'<p><a href="/admin/connect">Conectar TikTok</a></p>',403,{'X-Robots-Tag':'noindex, nofollow'});
      const {posts}=await result.json();
      return html(previewHTML(posts),200,{'X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src https://*.tiktokcdn.com https://*.tiktokcdn-us.com https://*.tiktokcdn-eu.com https://*.tiktokv.com https://*.byteoversea.com; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"});
    }
    if(url.pathname==='/admin/connect'&&req.method==='GET'){
      const challenge=nonce();
      return html(msg('Conectar TikTok','Solo para la persona que administra El Refugio de Chusxo.')+
        '<form method="post" action="/admin/connect"><input type="hidden" name="challenge" value="'+challenge+'"><label>Clave de configuración <input type="password" name="password" required maxlength="256"></label><button>Continuar a TikTok</button></form>',
        200,{'X-Refugio-Setup-Revision':'7','Referrer-Policy':'same-origin','Content-Security-Policy':SECURITY['Content-Security-Policy'].replace("form-action 'self'","form-action 'self' https://www.tiktok.com"),'Set-Cookie':FORM_COOKIE+'='+challenge+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600'});
    }
    if(url.pathname==='/admin/connect'&&req.method==='POST'){
      const origin=req.headers.get('Origin');
      if((origin&&origin!=='null'&&origin!==env.ORIGIN)||Number(req.headers.get('Content-Length')??0)>4096) return json({error:'forbidden'},403);
      const form=await req.formData();
      const challenge=form.get('challenge');
      if(typeof challenge!=='string'||!validNonce(challenge)||!await equal(challenge,cookie(req,FORM_COOKIE))){
        return html(msg('Abre de nuevo el formulario','La sesión de configuración no está disponible. Vuelve a abrir la página para continuar.')+
          '<p><a href="/admin/connect">Volver a conectar TikTok</a></p>',403);
      }
      if(!await equal(form.get('password'),env.SETUP_PASSWORD)) return html(msg('Clave incorrecta','Vuelve a la página de configuración.'),403);
      const state=nonce();
      const saved=await service(env,'begin',{state});
      if(!saved.ok) return html(msg('No se pudo iniciar','Vuelve a intentarlo.'),503);
      const auth=new URL('https://www.tiktok.com/v2/auth/authorize/');
      auth.search=new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY,response_type:'code',scope:SCOPES,redirect_uri:env.ORIGIN+callbackPath,state,disable_auto_auth:'1'});
      return new Response(null,{status:303,headers:{...SECURITY,Location:auth.href,'Set-Cookie':STATE_COOKIE+'='+state+'; '+COOKIE_ATTRS+'; Max-Age=600'}});
    }
    if(url.pathname===callbackPath&&req.method==='GET'){
      const clear={'Set-Cookie':STATE_COOKIE+'=; '+COOKIE_ATTRS+'; Max-Age=0'};
      const state=url.searchParams.get('state'), code=url.searchParams.get('code');
      if(!validNonce(state)||!await equal(state,cookie(req,STATE_COOKIE))||!code||code.length>2048||url.searchParams.has('error')) {
        return html(msg('Conexión no completada','Vuelve a iniciar la autorización y permite la lectura de los vídeos públicos.'),400,clear);
      }
      const result=await service(env,'connect',{state,code});
      if(!result.ok){
        const {error}=await result.json();
        const notice=Object.hasOwn(SETUP_ERRORS,error)?SETUP_ERRORS[error]:SETUP_ERRORS.service_error;
        return html(msg('Conexión no completada',notice)+'<p><a href="/admin/connect">Volver a conectar TikTok</a></p>',result.status,clear);
      }
      if(env.ORIGIN.includes('-prueba.')){
        const {preview}=await result.json();
        if(validNonce(preview)){
          const page=html(msg('Cuenta conectada','Se han verificado los vídeos públicos de @elrefugiodechusxo.')+
            '<p><a href="/sandbox/preview">Ver los vídeos de la prueba</a></p>',200,clear);
          page.headers.append('Set-Cookie',PREVIEW_COOKIE+'='+preview+'; '+COOKIE_ATTRS+'; Max-Age=3600');
          return page;
        }
      }
      return html(msg('Cuenta conectada','Se han verificado los vídeos públicos de @elrefugiodechusxo.')+
        '<p><a href="'+SITE+'/#making">Volver a Detrás de bastidores</a></p>',200,clear);
    }
    return json({error:'not_found'},404);
  } catch {return json({error:'temporarily_unavailable'},503,cors(req));}
}, async scheduled(_event, env) {
  if(configured(env)) await service(env,'videos');
}};
function approvedScope(value) {
  const set=new Set(String(value??'').split(/[\s,]+/));
  return SCOPES.split(',').every(s=>set.has(s));
}
async function request(path,init) {
  const videoRequest=path.startsWith('/v2/video/');
  let response,data;
  try {response=await fetch(API+path,{...init,signal:AbortSignal.timeout(12000),redirect:'manual'});}
  catch {throw new Error(videoRequest?'video_denied':'token_network');}
  if(response.status>=300&&response.status<400) throw new Error(videoRequest?'video_denied':'token_unexpected');
  try {data=await response.json();}
  catch {throw new Error(videoRequest?'video_denied':'token_unexpected');}
  if(!response.ok||data.error&&(typeof data.error==='string'?data.error!=='ok':data.error.code!=='ok')){
    const code=typeof data.error==='string'?data.error:data.error?.code;
    if(path.startsWith('/v2/video/')) throw new Error('video_denied');
    if(code==='invalid_client'||code==='unauthorized_client'||code==='client_key_invalid'||code==='client_secret_invalid') throw new Error('token_client');
    if(code==='invalid_grant') throw new Error('token_grant');
    if(code==='invalid_request') throw new Error('token_invalid_request');
    if(code==='scope_not_authorized'||code==='invalid_scope') throw new Error('missing_permissions');
    throw new Error('service_error');
  }
  return data;
}
async function token(env,grant){
  const payload=await request('/v2/oauth/token/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Cache-Control':'no-cache'},body:new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY.trim(),client_secret:env.TIKTOK_CLIENT_SECRET.trim(),...grant}).toString()});
  if(!approvedScope(payload.scope)) throw new Error('missing_permissions');
  if(!payload.open_id||!payload.access_token||!payload.refresh_token||!(payload.expires_in>0)||!(payload.refresh_expires_in>0)) throw new Error('token_response');
  return {openId:payload.open_id,access:payload.access_token,refresh:payload.refresh_token,accessUntil:Date.now()+payload.expires_in*1000,refreshUntil:Date.now()+payload.refresh_expires_in*1000};
}
function urlOf(value){try{return new URL(value)}catch{return null;}}
function shareAccount(row){
  const u=urlOf(row.share_url);
  if(u?.protocol!=='https:'||!['www.tiktok.com','m.tiktok.com','tiktok.com'].includes(u.hostname)) return '';
  const content=u.pathname.match(/^\/@([^/]+)\/(?:video|photo)\/(\d{19})\/?$/i);
  if(content&&content[2]===String(row.id))return content[1].toLowerCase();
  return '';
}
function video(row){
  const id=String(row.id??''), link=urlOf(row.share_url), cover=urlOf(row.cover_image_url);
  if(!/^\d{19}$/.test(id)||cover?.protocol!=='https:'||cover.username||cover.password||cover.port||!COVER_HOSTS.some(h=>cover.hostname===h||cover.hostname.endsWith('.'+h))) return null;
  const type=shareAccount(row)===HANDLE&&link.pathname.split('/')[2]==='photo'?'photo':'video';
  const label=String(row.title||row.video_description||'Vídeo de El Refugio de Chusxo').replace(/\s+/g,' ').trim().slice(0,160);
  return {id,title:label||'Vídeo de El Refugio de Chusxo',cover:cover.href,url:'https://www.tiktok.com/@'+HANDLE+'/'+type+'/'+id,created_at:Number(row.create_time)||0};
}
async function list(account, requireProof=false){
  const fields='id,create_time,cover_image_url,share_url,title,video_description';
  const payload=await request('/v2/video/list/?fields='+fields,{method:'POST',headers:{Authorization:'Bearer '+account.access,'Content-Type':'application/json'},body:JSON.stringify({max_count:6})});
  const rows=payload.data?.videos;
  if(!Array.isArray(rows)||!rows.length) throw new Error('empty_feed');
  const accounts=rows.map(shareAccount).filter(Boolean);
  if(accounts.some(h=>h!==HANDLE)||requireProof&&!accounts.includes(HANDLE)&&!rows.some(r=>KNOWN_POSTS.has(String(r.id)))) throw new Error('unverified_account');
  const posts=rows.slice(0,6).map(video).filter(Boolean);
  if(!posts.length) throw new Error('empty_feed');
  return [...new Map(posts.map(p=>[p.id,p])).values()].sort((a,b)=>b.created_at-a.created_at);
}
export class TikTokState {
  constructor(ctx,env){this.storage=ctx.storage;this.env=env;this.queue=Promise.resolve();}
  fetch(r){
    const path=new URL(r.url).pathname;
    const run=this.queue.then(()=>this.handle(path,r)).catch(()=>json({error:'temporarily_unavailable'},503));
    this.queue=run.then(()=>undefined);
    return run;
  }
  async handle(path,r){
    if(path==='/diagnose'&&r.method==='GET'){
      const cached=await this.storage.get('diag_v6');
      if(cached?.until>Date.now()) return json(cached.outcome);
      let tokenEndpoint='unexpected_success';
      try {
        // This probe uses only synthetic input and the real token request transport.
        await request('/v2/oauth/token/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=authorization_code'});
      } catch(e) {tokenEndpoint=Object.hasOwn(SETUP_ERRORS,e?.message)?e.message:'service_error';}
      const outcome={revision:6,tokenEndpoint,storage:true};
      await this.storage.put({'diag_v6':{outcome,until:Date.now()+1800000}});
      return json(outcome);
    }
    if(path==='/begin'&&r.method==='POST'){
      const {state}=await r.json();
      if(!validNonce(state)) return json({error:'invalid_state'},400);
      await this.storage.put('setup',{state,until:Date.now()+600000});
      return json({ok:true});
    }
    if(path==='/connect'&&r.method==='POST'){
      const {state,code}=await r.json();
      const setup=await this.storage.get('setup');
      if(!setup||setup.until<Date.now()||!await equal(setup.state,state)) return json({error:'invalid_state'},400);
      await this.storage.delete('setup');
      try {
        const current=await this.storage.get('account');
        const account=await token(this.env,{grant_type:'authorization_code',code,redirect_uri:this.env.ORIGIN+callbackPath});
        if(current&&current.openId!==account.openId) throw new Error('unverified_account');
        const posts=await list(account,!current);
        const preview=this.env.ORIGIN.includes('-prueba.')?nonce():null;
        try {await this.storage.put({account,feed:{posts,until:Date.now()+300000},...(preview?{preview:{session:preview,until:Date.now()+3600000}}:{})});}
        catch {throw new Error('account_storage');}
        return json({ok:true,preview});
      } catch(e) {
        const reason=Object.hasOwn(SETUP_ERRORS,e?.message)?e.message:'service_error';
        return json({error:reason},reason==='unverified_account'||reason==='missing_permissions'?403:502);
      }
    }
    if(path==='/preview'&&r.method==='POST'&&this.env.ORIGIN.includes('-prueba.')){
      const {session}=await r.json(), saved=await this.storage.get('preview');
      if(!saved||saved.until<Date.now()||!await equal(session,saved.session)) return json({error:'not_found'},403);
      return this.handle('/videos',new Request('https://internal.invalid/videos'));
    }
    if(path==='/videos'&&r.method==='GET'){
      const now=Date.now(), cached=await this.storage.get('feed');
      if(cached?.until>now) return json({posts:cached.posts});
      let account=await this.storage.get('account');
      if(!account||account.refreshUntil<=now) return json({error:'connection_required'},503);
      if(account.accessUntil<=now+120000){
        const refreshed=await token(this.env,{grant_type:'refresh_token',refresh_token:account.refresh});
        if(refreshed.openId!==account.openId) throw new Error('unexpected_account');
        await this.storage.put('account',refreshed);
        account=refreshed;
      }
      const posts=await list(account);
      if(!posts.length) return json({error:'empty_feed'},503);
      await this.storage.put('feed',{posts,until:Date.now()+300000});
      return json({posts});
    }
    return json({error:'not_found'},404);
  }
}
