const SITE = 'https://elrefugiodechusxo.com';
const HANDLE = 'elrefugiodechusxo';
const SCOPES = 'user.info.basic,video.list';
const API = 'https://open.tiktokapis.com';
const STATE_COOKIE = '__Host-tt-setup';
const FORM_COOKIE = '__Host-tt-form';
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
    if(url.pathname==='/api/tiktok'&&req.method==='GET'){
      const result=await service(env,'videos');
      return json(await result.json(),result.status,{...cors(req),'Cache-Control':result.ok?'public, max-age=120':'no-store'});
    }
    if(url.pathname==='/admin/connect'&&req.method==='GET'){
      const challenge=nonce();
      return html(msg('Conectar TikTok','Solo para la persona que administra El Refugio de Chusxo.')+
        '<form method="post" action="/admin/connect"><input type="hidden" name="challenge" value="'+challenge+'"><label>Clave de configuración <input type="password" name="password" required maxlength="256"></label><button>Continuar a TikTok</button></form>',
        200,{'Referrer-Policy':'same-origin','Content-Security-Policy':SECURITY['Content-Security-Policy'].replace("form-action 'self'","form-action 'self' https://www.tiktok.com"),'Set-Cookie':FORM_COOKIE+'='+challenge+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600'});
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
      if(!result.ok) return html(msg('Conexión no completada','Comprueba que se trata de @elrefugiodechusxo y que TikTok concedió los permisos solicitados.'),result.status,clear);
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
  const response=await fetch(API+path,{...init,signal:AbortSignal.timeout(10000),redirect:'error'});
  const data=await response.json();
  if(!response.ok||data.error&&(typeof data.error==='string'||data.error.code!=='ok')) throw new Error('upstream');
  return data;
}
async function token(env,grant){
  const payload=await request('/v2/oauth/token/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_key:env.TIKTOK_CLIENT_KEY,client_secret:env.TIKTOK_CLIENT_SECRET,...grant})});
  if(!payload.open_id||!payload.access_token||!payload.refresh_token||!approvedScope(payload.scope)||!(payload.expires_in>0)||!(payload.refresh_expires_in>0)) throw new Error('invalid_token');
  return {openId:payload.open_id,access:payload.access_token,refresh:payload.refresh_token,accessUntil:Date.now()+payload.expires_in*1000,refreshUntil:Date.now()+payload.refresh_expires_in*1000};
}
function video(row){
  const id=String(row.id??'');
  if(!/^\d{15,25}$/.test(id)) throw new Error('bad_id');
  const link=new URL(row.share_url), cover=new URL(row.cover_image_url);
  if(link.protocol!=='https:'||link.hostname!=='www.tiktok.com'||!new RegExp('^/@'+HANDLE+'/(video|photo)/'+id+'/?$','i').test(link.pathname)||cover.protocol!=='https:'||cover.username||cover.password||cover.port||!['tiktokcdn.com','tiktokcdn-us.com','tiktokv.com','byteoversea.com'].some(h=>cover.hostname===h||cover.hostname.endsWith('.'+h))) throw new Error('unexpected_account_or_cover');
  const label=String(row.title||row.video_description||'Vídeo de El Refugio de Chusxo').replace(/\s+/g,' ').trim().slice(0,160);
  return {id,title:label||'Vídeo de El Refugio de Chusxo',cover:cover.href,url:'https://www.tiktok.com'+link.pathname,created_at:Number(row.create_time)||0};
}
async function list(account){
  const fields='id,create_time,cover_image_url,share_url,title,video_description';
  const payload=await request('/v2/video/list/?fields='+fields,{method:'POST',headers:{Authorization:'Bearer '+account.access,'Content-Type':'application/json'},body:JSON.stringify({max_count:6})});
  if(!Array.isArray(payload.data?.videos)) throw new Error('invalid_list');
  return [...new Map(payload.data.videos.slice(0,6).map(row=>{const post=video(row);return [post.id,post]})).values()].sort((a,b)=>b.created_at-a.created_at);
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
      const current=await this.storage.get('account');
      const account=await token(this.env,{grant_type:'authorization_code',code,redirect_uri:this.env.ORIGIN+callbackPath});
      if(current&&current.openId!==account.openId) return json({error:'unexpected_account'},403);
      const posts=await list(account);
      if(!posts.length) return json({error:'cannot_confirm_account'},403);
      await this.storage.put({account,feed:{posts,until:Date.now()+300000}});
      return json({ok:true});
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
