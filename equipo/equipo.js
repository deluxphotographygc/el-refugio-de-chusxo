'use strict';
(() => {
const $ = id => document.getElementById(id);
const show = (id, on) => { $(id).hidden = !on; };
const tell = (s = '') => { $('status').textContent = s; };
const node = (tag, text, cls) => { const el = document.createElement(tag); if (text) el.textContent = text; if (cls) el.className = cls; return el; };
const url = 'https://diebzfdswsucuipkxaol.supabase.co';
const key = 'sb_publishable_O3L23K8uYnf8GgRVe2Wr_w_zVdgmjW5';
if (!window.supabase?.createClient) { tell('No se pudo cargar el acceso. Recarga la página para volver a intentarlo.'); return; }
const db = window.supabase.createClient(url, key, {auth:{storageKey:'refugio-equipo-v1'},global:{fetch:(u,o)=>fetch(u,{...o,cache:'no-store'})}});
const intro = new URLSearchParams(location.hash.slice(1)).get('type');
let user = null, member = null, epoch=0, guests=[], events=[], selected='', monthVersion=0, edit=null;
const now = new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
let [year, month] = now.startsWith('2026') ? [2027,1] : now.split('-').map(Number);
const pad = n => String(n).padStart(2,'0');
const iso = (y,m,d) => y+'-'+pad(m)+'-'+pad(d);
const dateText = value => new Intl.DateTimeFormat('es-ES',{dateStyle:'long',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
const panels=['agenda','invitados','posibles','opiniones','recordatorios','grabacion'];
const candidateStates=['Por contactar','Contactado'];
const guestStates=['Por contactar','Contactado','Confirmado','Grabado','Archivado'];
const eventStates=['Previsto','Confirmado','Hecho','Cancelado'];
const types=['Grabación','Publicación'];
const yesNo=[['No','false'],['Sí','true']];
function clearData() {
 clearProduction();
 guests=[]; events=[]; selected=''; edit=null; monthVersion++; reviewRevision++; reviewPage=0;
 $('review-status').textContent=''; $('review-state').value='pendiente'; for(const panel of panels){show(panel,panel==='agenda');$('show-'+panel).setAttribute('aria-pressed',String(panel==='agenda'));}
 ['guest-list','event-list','calendar','fields','review-results','candidate-list'].forEach(id=>$(id).replaceChildren());
 $('member').textContent=''; $('query').value=''; $('candidate-query').value=''; $('type-filter').value='';
 if($('edit').open)$('edit').close();
}
async function authView(session, setPassword = false) {
 const change = ++epoch;
 member=null; user=session?.user?.id??null; clearData();
 ['login','workspace','setpass'].forEach(id=>show(id,false));
 if(!user){tell('');show('login',true);return;}
 tell('Comprobando los permisos del equipo…');
 try {
  const {data,error}=await db.from('refugio_miembros').select('nombre').eq('usuario',user).maybeSingle();
  if(change!==epoch)return;
  if(error)throw error;
  if(!data){user=null;await db.auth.signOut({scope:'local'});if(change!==epoch)return;user=null;show('login',true);tell('Esta cuenta aún no tiene permiso para entrar en el equipo.');return;}
  member=data.nombre;
  if(setPassword){tell('');show('setpass',true);return;}
  $('member').textContent='Sesión de '+member;show('workspace',true);
  await loadAll(change);
 }catch{if(change===epoch){show('login',true);tell('No pude comprobar el acceso. Vuelve a intentarlo.');}}
}
async function loadAll(change = epoch) {
 if(!member)return;
 tell('Cargando agenda y fichas…');
 const g=await db.from('refugio_invitados').select('id,nombre,telefono,correo,redes,estado,observaciones,anotaciones,formulario_recibido,fotos_enviadas').order('nombre').limit(1000);
 if(change!==epoch)return;
 if(g.error){tell('No se pudieron cargar las fichas. Pulsa Actualizar para intentarlo de nuevo.');return;}
 guests=g.data;renderGuests();renderCandidates();
 await loadEvents();
}
async function loadEvents() {
 if(!member)return;
 const rev=++monthVersion, end = new Date(Date.UTC(year,month,1));
 const q=await db.from('refugio_agenda').select('id,titulo,fecha,hora,tipo,estado,invitado').gte('fecha',iso(year,month,1)).lt('fecha',iso(end.getUTCFullYear(),end.getUTCMonth()+1,1)).order('fecha').order('hora',{nullsFirst:false});
 if(rev!==monthVersion||!member)return;
 if(q.error){tell('No se pudo cargar el mes. Pulsa Actualizar.');return;}
 events=q.data;renderCalendar();tell('');
}
function renderCalendar(focusDay='') {
 const filter=$('type-filter').value;
 const visible=events.filter(e=>!filter||e.tipo===filter);
 const marked=new Set(visible.map(e=>e.fecha));
 const cal=$('calendar');cal.replaceChildren();
 $('month-label').textContent=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month-1,1)));
 for(const s of ['L','M','X','J','V','S','D'])cal.append(node('span',s,'cal-label'));
 const offset=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
 for(let i=0;i<offset;i++)cal.append(node('span'));
 const last=new Date(Date.UTC(year,month,0)).getUTCDate();
 for(let d=1;d<=last;d++){
  const day=iso(year,month,d), b=node('button',String(d),marked.has(day)?'marked':'');
  b.type='button';b.setAttribute('aria-pressed',String(day===selected));b.setAttribute('aria-label',dateText(day)+(marked.has(day)?', con actividad':''));
  b.dataset.day=day;b.addEventListener('click',()=>{selected=selected===day?'':day;renderCalendar(day);});cal.append(b);
 }
 if(focusDay)cal.querySelector('[data-day="'+focusDay+'"]')?.focus({preventScroll:true});
 const list=$('event-list');list.replaceChildren();
 const rows=visible.filter(e=>!selected||e.fecha===selected);
 if(!rows.length)list.append(node('li', selected?'No hay fechas para este día.':'No hay fechas para este mes.'));
 for(const e of rows) {
  const guest=guests.find(g=>g.id===e.invitado);
  list.append(record(e.titulo,[dateText(e.fecha),e.hora?.slice(0,5),e.tipo,e.estado,guest?.nombre],()=>openEditor('event',e)));
 }
}
function record(title, details, open) {
 const li=node('li'), copy=node('div'), b=node('button','Abrir','small');
 copy.append(node('strong',title),node('small',details.filter(Boolean).join(' · ')));
 b.type='button';b.setAttribute('aria-label','Abrir '+title);b.addEventListener('click',open);
 li.append(copy,b);return li;
}
const normalize=s=>String(s??'').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function renderGuests() {
 const search=normalize($('query').value.trim()), l=$('guest-list');l.replaceChildren();
 const filtered=guests.filter(g=>normalize(g.nombre).includes(search));
 if(!filtered.length)l.append(node('li',search?'No hay coincidencias.':'Todavía no hay invitados guardados.'));
 for(const g of filtered)l.append(record(g.nombre,[g.estado],()=>openEditor('guest',g)));
}

function instagramHandle(input) {
 const text=String(input??'').trim();
 if(!text)return '';
 const raw=text.replace(/^@/,'');
 if(/^[a-z0-9._]{1,30}$/i.test(raw))return raw;
 try {
  const u=new URL(/^https?:\/\//i.test(text)?text:'https://'+text);
  const match=u.pathname.match(/^\/([a-z0-9._]{1,30})\/?$/i);
  if(!['https:','http:'].includes(u.protocol)||!['instagram.com','www.instagram.com','m.instagram.com'].includes(u.hostname)||u.username||u.password||u.port||!match||['p','reel','reels','stories','explore','accounts','direct'].includes(match[1].toLowerCase()))return null;
  return match[1];
 }catch{return null;}
}
function candidateSocial(source) {
 const raw=String(source??'').trim(), lines=raw.split(/\r?\n/);
 const tagged=lines[0].match(/^Instagram:\s*(.+)$/i);
 if(tagged){
  const handle=instagramHandle(tagged[1]);
  if(handle)return {handle,other:lines.slice(1).join('\n')};
 }
 const only=instagramHandle(raw);
 if(only&&(/^(?:@|https?:\/\/|(?:www\.|m\.)?instagram\.com\/)/i.test(raw)))return {handle:only,other:''};
 return {handle:'',other:raw};
}
function renderCandidates(){
 const search=normalize($('candidate-query').value.trim().replace(/^@/,'')), l=$('candidate-list');
 l.replaceChildren();
 const filtered=guests.filter(g=>candidateStates.includes(g.estado)&&normalize(g.nombre+' '+candidateSocial(g.redes).handle).includes(search));
 if(!filtered.length){l.append(node('li',search?'No hay coincidencias.':'Todavía no hay posibles invitados.'));return;}
 for(const g of filtered){
  const handle=candidateSocial(g.redes).handle;
  const li=record(g.nombre,[g.estado],()=>openEditor('candidate',g));
  const links=node('div',null,'candidate-links');
  function add(label,href,external){
   const a=node('a',label);a.href=href;
   if(external){a.target='_blank';a.rel='noopener noreferrer';}
   links.append(a);
  }
  if(handle)add('Instagram','https://www.instagram.com/'+encodeURIComponent(handle)+'/',true);
  const email=String(g.correo??'').trim(), tel=String(g.telefono??'').trim().replace(/[^+0-9]/g,'');
  if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))add('Escribir','mailto:'+encodeURIComponent(email).replace(/%40/g,'@'),false);
  if(/^\+?\d{6,15}$/.test(tel))add('Llamar','tel:'+tel,false);
  if(links.childElementCount)li.firstElementChild.append(links);
  l.append(li);
 }
}
function field(name,label,options={}) {
 const l=node('label',label); let el;
 if(options.choices){
  el=node('select');for(const opt of options.choices){const [label,value]=Array.isArray(opt)?opt:[opt,opt];const o=node('option',label);o.value=value;el.append(o);}
 }else if(options.textarea){el=node('textarea');el.rows=3;}
 else{el=node('input');el.type=options.type||'text';}
 el.name=name;el.required=!!options.required;if(options.max)el.maxLength=options.max;
 if(options.value!=null)el.value=options.value;
 if(options.placeholder)el.placeholder=options.placeholder;
 l.append(el);$('fields').append(l);
}
function openEditor(type,row={}) {
 if(!member)return;
 edit={type,id:row.id||null,otherSocial:type==='candidate'?candidateSocial(row.redes).other:'',sourceRedes:row.redes,sourceEstado:row.estado};
 $('edit-title').textContent=type==='guest'?(row.id?'Ficha del invitado':'Nuevo invitado'):type==='candidate'?(row.id?'Editar posible invitado':'Nuevo posible invitado'):(row.id?'Editar fecha':'Añadir fecha');
 $('editor-status').textContent='';$('fields').replaceChildren(); 
 if(type==='candidate'){
  const {handle}=candidateSocial(row.redes);
  field('nombre','Nombre o alias',{value:row.nombre,required:true,max:160});
  field('instagram','Perfil de Instagram',{value:handle?'@'+handle:'',placeholder:'@perfil o enlace de Instagram',max:240});
  field('correo','Correo electrónico',{value:row.correo,type:'email',max:254});
  field('telefono','Teléfono',{value:row.telefono,type:'tel',max:40});
  field('estado','Estado',{value:row.estado||'Por contactar',choices:[...candidateStates,'Confirmado']});
 }else if(type==='guest'){
  field('nombre','Nombre',{value:row.nombre,required:true,max:160});
  field('telefono','Teléfono',{value:row.telefono,type:'tel',max:40});
  field('correo','Correo',{value:row.correo,type:'email',max:254});
  field('redes','Redes sociales',{value:row.redes,textarea:true,max:500});
  field('estado','Estado',{value:row.estado,choices:guestStates});
  field('formulario_recibido','Formulario recibido',{value:String(row.formulario_recibido===true),choices:yesNo});
  field('fotos_enviadas','Fotos enviadas',{value:String(row.fotos_enviadas===true),choices:yesNo});
  field('observaciones','Observaciones',{value:row.observaciones,textarea:true,max:3000});
  field('anotaciones','Anotaciones internas',{value:row.anotaciones,textarea:true,max:6000});
 }else{
  field('titulo','Título',{value:row.titulo,required:true,max:180});
  field('fecha','Fecha',{value:row.fecha||selected||iso(year,month,1),type:'date',required:true});
  field('hora','Hora (Canarias)',{value:row.hora?.slice(0,5),type:'time'});
  field('tipo','Tipo',{value:row.tipo,choices:types});field('estado','Estado',{value:row.estado,choices:eventStates});
  field('invitado','Invitado',{value:row.invitado??'',choices:[['Sin asignar',''],...guests.map(g=>[g.nombre,g.id])]});
 }
 $('edit').showModal();
}
$('edit-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!edit||!member)return;
 const {type,id,otherSocial,sourceRedes,sourceEstado}=edit, who=epoch,f=e.currentTarget, b=f.querySelector('button[type=submit]');
 const row=Object.fromEntries(Array.from(new FormData(f),([k,v])=>[k,String(v).trim()]));
 if(type==='event'){row.hora ||= null;row.invitado ||= null;}
 else if(type==='candidate'){
  const handle=instagramHandle(row.instagram);
  if(handle===null){$('editor-status').textContent='Escribe un @usuario o el enlace a un perfil de Instagram.';f.elements.instagram.focus();return;}
  delete row.instagram;
  row.redes=[handle?'Instagram: @'+handle:'',otherSocial].filter(Boolean).join('\n');
  if(row.redes.length>500){$('editor-status').textContent='No hay espacio para añadir Instagram sin borrar otras redes de esta ficha.';return;}
  if(!id){row.formulario_recibido=false;row.fotos_enviadas=false;}
 }
 else {row.formulario_recibido=row.formulario_recibido==='true';row.fotos_enviadas=row.fotos_enviadas==='true';}
 if(!(row.nombre||row.titulo)){ $('editor-status').textContent='Escribe un nombre o título.';return; }
 b.disabled=true;$('editor-status').textContent='Guardando…';
 try{
  const tbl=db.from(type==='event'?'refugio_agenda':'refugio_invitados');
  let q=id?tbl.update(row).eq('id',id):tbl.insert(row);
  if(id&&type==='candidate'){
   q=q.eq('estado',sourceEstado);
   q=sourceRedes==null?q.is('redes',null):q.eq('redes',sourceRedes);
  }
  const {data,error}=await q.select('id').single();
  if(who!==epoch||!member)return;
  if(error||!data)throw error||Error('Sin confirmación');
  $('edit').close();if(type==='event'){[year,month]=row.fecha.split('-').map(Number);selected=row.fecha;}
  await loadAll();
 }catch{if(who===epoch&&member)$('editor-status').textContent='No se guardó. Comprueba los campos o vuelve a intentarlo.';}
 finally{b.disabled=false;}
});
$('cancel').addEventListener('click',()=>$('edit').close());
$('signin').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;tell('Iniciando sesión…');
 try{
  const {data,error}=await db.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});
  f.elements.password.value='';if(error)throw error;
  await authView(data.session);
 }catch{tell('No se pudo entrar. Revisa tu correo y contraseña.');}
 finally{b.disabled=false;}
});
$('setform').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');b.disabled=true;
 try{
  const {error}=await db.auth.updateUser({password:f.elements.password.value});f.elements.password.value='';
  if(error)throw error;const {data}=await db.auth.getSession();await authView(data.session);
 }catch{tell('No se pudo guardar la contraseña. Prueba otra de al menos 12 caracteres.');}
 finally{b.disabled=false;}
});
$('signout').addEventListener('click',async()=>{await authView(null);await db.auth.signOut({scope:'local'});});
$('refresh').addEventListener('click',()=>{void loadAll();if(!$('recordatorios').hidden)void loadRem();if(!$('grabacion').hidden)void loadKit();});
let reviewRevision=0, reviewPage=0;
const reviewLabels={pendiente:'No hay opiniones pendientes.',publicada:'Todavía no hay opiniones publicadas.',archivada:'No hay opiniones archivadas.'};
async function loadReviews(){
 if(!member)return;
 const rev=++reviewRevision, who=epoch, estado=$('review-state').value, list=$('review-results'), status=$('review-status'), offset=20*reviewPage;
 list.replaceChildren();status.textContent='Cargando…';$('review-prev').disabled=true;$('review-next').disabled=true;
 try{
  const {data,error}=await db.from('refugio_opiniones').select('id,perfil,estrellas,alias,comentario').eq('estado',estado).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+20);
  if(rev!==reviewRevision||who!==epoch||!member)return;
  if(error)throw error;
  if(!data.length&&reviewPage>0){reviewPage--;return void loadReviews();}
  status.textContent=data.length?'':reviewLabels[estado];
  $('review-prev').disabled=reviewPage===0;$('review-next').disabled=data.length<21;
  for(const entry of data.slice(0,20)){
   const li=node('li'), title=node('strong',(entry.alias||'Anónimo')+' · '+(entry.perfil==='invitado'?'Invitado/a':'Público')+' · '+entry.estrellas+'/5 estrellas');
   li.append(title,node('p',entry.comentario||'Sin comentario.'));
   const controls=node('div',null,'bar');
   for(const [to,label] of [['publicada','Publicar'],['archivada','Archivar']]){
    if(estado===to)continue;
    const b=node('button',label);b.type='button';
    b.addEventListener('click',async()=>{
     if(!member||epoch!==who||rev!==reviewRevision)return;
     for(const btn of controls.querySelectorAll('button'))btn.disabled=true;
     try{
      const {data,error}=await db.from('refugio_opiniones').update({estado:to}).eq('id',entry.id).eq('estado',estado).select('id').maybeSingle();
      if(epoch!==who||rev!==reviewRevision||!member)return;
      if(error||!data)throw Error('Not updated');
      void loadReviews();
     }catch{
      if(epoch!==who||rev!==reviewRevision||!member)return;
      status.textContent='No se pudo guardar el cambio. Actualiza la lista e inténtalo otra vez.';
      for(const btn of controls.querySelectorAll('button'))btn.disabled=false;
     }
    });
    controls.append(b);
   }
   li.append(controls);list.append(li);
  }
 }catch{if(rev===reviewRevision&&who===epoch&&member)status.textContent='No se pudieron cargar las opiniones.';}
}
$('review-state').addEventListener('change',()=>{reviewPage=0;void loadReviews();});
$('review-refresh').addEventListener('click',()=>void loadReviews());
$('review-prev').addEventListener('click',()=>{if(reviewPage>0){reviewPage--;void loadReviews();}});
$('review-next').addEventListener('click',()=>{reviewPage++;void loadReviews();});
for(const panel of panels){
 $('show-'+panel).addEventListener('click',()=>{
  for(const other of panels){show(other,panel===other);$('show-'+other).setAttribute('aria-pressed',String(panel===other));}
  if(panel==='opiniones')void loadReviews();else reviewRevision++;
  if(panel==='posibles')void loadAll();
  if(panel==='recordatorios')void loadRem();
  if(panel==='grabacion')void loadKit();
 });
}
for(const [id,delta] of [['prev',-1],['next',1]])$(id).addEventListener('click',()=>{const d=new Date(Date.UTC(year,month-1+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth()+1;selected='';events=[];renderCalendar();void loadEvents();});
$('type-filter').addEventListener('change',()=>renderCalendar());
$('query').addEventListener('input',renderGuests);
$('candidate-query').addEventListener('input',renderCandidates);
$('new-candidate').addEventListener('click',()=>openEditor('candidate'));
$('new-event').addEventListener('click',()=>openEditor('event'));
$('new-guest').addEventListener('click',()=>openEditor('guest'));

let remRows=[], remId=null, remRev=0, kitRev=0, kitRows=[];
const kitCategories=['Cámaras','Audio','Iluminación','Set y documentación','Comprobaciones','Otros'];
function prodButton(label,action){const b=node('button',label,'small');b.type='button';b.addEventListener('click',action);return b;}
function productionError(error){return ['42P01','PGRST205','PGRST204'].includes(error?.code)?'Apartado pendiente de activar en la base de datos. No se han guardado cambios.':'No se pudo completar la operación. Pulsa Actualizar e inténtalo de nuevo.';}
function kitEnabled(on){for(const x of $('kit-form').elements)x.disabled=!on;$('kit-reset').disabled=!on||!kitRows.some(r=>r.hecho);}
function clearProduction(){
 remRev++;kitRev++;remRows=[];kitRows=[];remId=null;
 for(const id of ['rem-list','kit-list'])$(id).replaceChildren();
 for(const id of ['rem-status','kit-status'])$(id).textContent='';
 $('rem-form').reset();$('kit-form').reset();show('rem-form',false);show('kit-progress',false);$('rem-filter').value='pendientes';$('rem-new').disabled=true;kitEnabled(false);
}
async function loadRem(){
 if(!member)return;const rev=++remRev,who=epoch;
 $('rem-status').textContent='Cargando…';$('rem-new').disabled=true;$('rem-list').replaceChildren();
 const {data,error}=await db.from('refugio_recordatorios').select('id,titulo,fecha,hora,responsable,prioridad,notas,hecho').order('fecha').order('hora',{nullsFirst:false});
 if(who!==epoch||rev!==remRev||!member)return;
 if(error){$('rem-status').textContent=productionError(error);return;}
 remRows=data;$('rem-new').disabled=false;$('rem-status').textContent='';renderRem();
}
function renderRem(){
 const list=$('rem-list');list.replaceChildren();const f=$('rem-filter').value;
 const rows=remRows.filter(r=>f==='todos'||(f==='hechos'?r.hecho:!r.hecho));
 if(!rows.length)list.append(node('li','No hay recordatorios en esta vista.'));
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
 for(const r of rows){
  const li=node('li'),copy=node('div'),controls=node('div',null,'production-actions');
  const label=r.hecho?'Realizado':r.fecha<today?'Vencido':r.fecha===today?'Hoy':'Pendiente';
  copy.append(node('strong',r.titulo),node('small',[dateText(r.fecha),r.hora?.slice(0,5),r.responsable,'Prioridad '+r.prioridad.toLowerCase(),label].filter(Boolean).join(' · ')));
  if(r.notas)copy.append(node('p',r.notas));
  if(r.hecho)li.classList.add('production-done');
  controls.append(prodButton(r.hecho?'Reabrir':'Realizado',e=>remWrite(e.currentTarget,'update',r.id,{hecho:!r.hecho})),prodButton('Editar',()=>openRem(r)),prodButton('Eliminar',e=>{if(confirm('¿Eliminar este recordatorio?'))void remWrite(e.currentTarget,'delete',r.id);}));
  li.append(copy,controls);list.append(li);
 }
}
function openRem(r={}){
 if(!member)return;remId=r.id??null;const f=$('rem-form');f.reset();
 for(const key of ['titulo','fecha','hora','responsable','prioridad','notas'])if(r[key]!=null)f.elements[key].value=key==='hora'?r[key].slice(0,5):r[key];
 if(!r.fecha)f.elements.fecha.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Atlantic/Canary'}).format(new Date());
 $('rem-title').textContent=remId?'Editar recordatorio':'Nuevo recordatorio';show('rem-form',true);f.elements.titulo.focus();
}
async function remWrite(button,mode,id,row){
 if(!member)return false;const who=epoch;button.disabled=true;$('rem-status').textContent='Guardando…';
 try{
 const t=db.from('refugio_recordatorios');
 const q=mode==='delete'?t.delete().eq('id',id):mode==='update'?t.update(row).eq('id',id):t.insert(row);
 const {data,error}=await q.select('id').single();
 if(who!==epoch||!member)return false;
 if(error||!data)throw error||Error('Sin confirmación');
 await loadRem();return who===epoch&&!!member;
 }catch(error){if(who===epoch&&member)$('rem-status').textContent=productionError(error);return false;}
 finally{button.disabled=false;}
}
$('rem-new').addEventListener('click',()=>openRem());
$('rem-cancel').addEventListener('click',()=>{remId=null;show('rem-form',false);});
$('rem-filter').addEventListener('change',renderRem);
$('rem-form').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,who=epoch;
 const row=Object.fromEntries(Array.from(new FormData(f),([k,v])=>[k,String(v).trim()]));
 if(!row.titulo)return;row.hora ||= null;
 if(await remWrite(f.querySelector('[type=submit]'),remId?'update':'insert',remId,row)&&who===epoch){show('rem-form',false);remId=null;f.reset();}
});
async function loadKit(){
 if(!member)return;const rev=++kitRev,who=epoch;
 $('kit-status').textContent='Cargando…';kitEnabled(false);$('kit-list').replaceChildren();show('kit-progress',false);
 const {data,error}=await db.from('refugio_material').select('id,titulo,categoria,fijo,hecho,orden').order('orden').order('id');
 if(who!==epoch||rev!==kitRev||!member)return;
 if(error){$('kit-status').textContent=productionError(error);return;}
 kitRows=data;$('kit-status').textContent='';kitEnabled(true);renderKit();
}
function renderKit(){
 const root=$('kit-list');root.replaceChildren();const n=kitRows.filter(r=>r.hecho).length;
 $('kit-count').textContent=n+' de '+kitRows.length+' preparados';$('kit-bar').max=kitRows.length||1;$('kit-bar').value=n;show('kit-progress',true);
 for(const category of kitCategories){
 const items=kitRows.filter(r=>r.categoria===category);if(!items.length)continue;
 root.append(node('h3',category));const list=node('ul',null,'records production-records');
 for(const r of items){
 const li=node('li'),label=node('label',null,'kit-check'),check=node('input');check.type='checkbox';check.checked=r.hecho;
 const copy=node('span',r.titulo);if(r.fijo)copy.append(node('small','Fijo'));
 label.append(check,copy);li.append(label);
 if(r.hecho)li.classList.add('production-done');
 check.addEventListener('change',async()=>{if(!await kitWrite(check,'update',r.id,{hecho:check.checked}))check.checked=r.hecho;});
 if(!r.fijo)li.append(prodButton('Eliminar',e=>{if(confirm('¿Eliminar este elemento de la lista permanente?'))void kitWrite(e.currentTarget,'delete',r.id);}));
 list.append(li);
 }root.append(list);
 }
}
async function kitWrite(button,mode,id,row){
 if(!member)return false;const who=epoch;button.disabled=true;$('kit-status').textContent='Guardando…';
 try{
 const t=db.from('refugio_material');
 const q=mode==='reset'?t.update({hecho:false}).eq('hecho',true):mode==='delete'?t.delete().eq('id',id):mode==='update'?t.update(row).eq('id',id):t.insert(row);
 const res=mode==='reset'?await q:await q.select('id').single();
 if(who!==epoch||!member)return false;
 if(res.error||(mode!=='reset'&&!res.data))throw res.error||Error('Sin confirmación');
 await loadKit();return who===epoch&&!!member;
 }catch(error){if(who===epoch&&member)$('kit-status').textContent=productionError(error);return false;}
 finally{button.disabled=false;if(mode==='reset')$('kit-reset').disabled=!kitRows.some(r=>r.hecho);}
}
$('kit-form').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,who=epoch,titulo=f.elements.titulo.value.trim();
 if(titulo&&await kitWrite(f.querySelector('[type=submit]'),'insert',null,{titulo,categoria:f.elements.categoria.value})&&who===epoch)f.reset();
});
$('kit-reset').addEventListener('click',e=>{if(confirm('¿Desmarcar todo para la próxima grabación? No se eliminará ningún elemento.'))void kitWrite(e.currentTarget,'reset');});

db.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'&&user)void authView(null);if(event==='PASSWORD_RECOVERY')setTimeout(()=>authView(session,true),0);});
db.auth.getSession().then(({data,error})=>{if(error){show('login',true);tell('No se pudo comprobar la sesión.');return;}void authView(data.session,intro==='invite'||intro==='recovery');}).catch(()=>{show('login',true);tell('No se pudo comprobar la sesión.');});
})();
