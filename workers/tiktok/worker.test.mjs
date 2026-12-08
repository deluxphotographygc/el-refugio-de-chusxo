import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{TikTokState} from './worker.mjs';
test('owner authorization, single-use state, public read, refresh and account pin',async()=>{
  const storage=new Map();
  const env={ORIGIN:'https://test-prueba.workers.dev',SETUP_PASSWORD:'local-test-only-password',TIKTOK_CLIENT_KEY:'mock_key',TIKTOK_CLIENT_SECRET:'mock_secret'};
  const instance=new TikTokState({storage:{get:async k=>storage.get(k),put:async(k,v)=>typeof k==='string'?storage.set(k,v):Object.entries(k).forEach(([a,b])=>storage.set(a,b)),delete:async k=>storage.delete(k)}},env);
  env.TIKTOK_STATE={idFromName:()=>1,get:()=>({fetch:(url,opts)=>instance.fetch(new Request(url,opts))})};
  const real=globalThis.fetch;
  let handle='elrefugiodechusxo', exchanges=0, refreshes=0;
  globalThis.fetch=async (url,opts) => {
    assert.ok(url.startsWith('https://open.tiktokapis.com/'));
    assert.equal(opts.redirect,'manual');
    if(opts.body==='grant_type=authorization_code') return Response.json({error:'invalid_request'});
    if(url.endsWith('/oauth/token/')&&typeof opts.body==='string') opts.body=new URLSearchParams(opts.body);
    if(url.endsWith('/oauth/token/')){
      assert.equal(opts.body.get('client_secret'),'mock_secret');
      const refresh=opts.body.get('grant_type')==='refresh_token';
      if(refresh){refreshes++;assert.equal(opts.body.get('refresh_token'),'rotate-me');} else exchanges++;
      return Response.json({open_id:'pinned',access_token:'secret-access',refresh_token:refresh?'new-refresh':'rotate-me',expires_in:86400,refresh_expires_in:864000,scope:'user.info.basic,video.list'});
    }
    assert.equal(opts.headers.Authorization,'Bearer secret-access');
    assert.equal(JSON.parse(opts.body).max_count,6);
    return Response.json({error:{code:'ok'},data:{videos:Array.from({length:6},(_,i)=>({id:String(7715356057014521110n+BigInt(i)),create_time:i,share_url:handle==='elrefugiodechusxo'?'https://vm.tiktok.com/mock/':'https://www.tiktok.com/@'+handle+'/video/'+String(7715356057014521110n+BigInt(i))+'?tracking=test',cover_image_url:'https://p16-sign.tiktokcdn-eu.com/path',title:'Clip '+i}))}});
  };
  const call=(path,init)=>worker.fetch(new Request(env.ORIGIN+path,init),env);
  async function start(){
    const view=await call('/admin/connect');
    assert.equal(view.headers.get('Referrer-Policy'),'same-origin');
    assert.match(view.headers.get('Set-Cookie'),/HttpOnly; SameSite=Strict/);
    const cookie=view.headers.get('Set-Cookie').split(';')[0];
    const challenge=(await view.text()).match(/name="challenge" value="([a-f0-9]{64})"/)[1];
    const body=new URLSearchParams({password:env.SETUP_PASSWORD,challenge});
    assert.equal((await call('/admin/connect',{method:'POST',headers:{Origin:'https://evil.example',Cookie:cookie},body})).status,403);
    assert.equal((await call('/admin/connect',{method:'POST',headers:{Origin:'null'},body})).status,403);
    const r=await call('/admin/connect',{method:'POST',headers:{Origin:'null',Cookie:cookie},body});
    assert.equal(r.status,303);
    const auth=new URL(r.headers.get('Location'));
    const state=auth.searchParams.get('state');
    return [state,r.headers.get('Set-Cookie').split(';')[0]];
  }
  try{
    assert.deepEqual(await (await call('/sandbox/health')).json(),{revision:6,tokenEndpoint:'token_invalid_request',storage:true});
    assert.equal((await call('/api/tiktok')).status,503);
    assert.equal((await call('/admin/connect',{method:'POST',headers:{Origin:'https://evil.example'},body:new URLSearchParams({password:env.SETUP_PASSWORD})})).status,403);
    const [state,cookie]=await start(), cb='/auth/callback?state='+state+'&code=mock_code';
    assert.equal((await call(cb)).status,400);
    const connected=await call(cb,{headers:{Cookie:cookie}});
    assert.equal(connected.status,200);
    const previewCookie=connected.headers.getSetCookie().find(c=>c.startsWith('__Host-tt-preview=')).split(';')[0];
    assert.equal((await call('/sandbox/preview')).status,403);
    const preview=await call('/sandbox/preview',{headers:{Cookie:previewCookie}});
    assert.equal(preview.status,200);
    assert.equal(preview.headers.get('X-Robots-Tag'),'noindex, nofollow');
    assert.equal((await preview.text()).match(/class="card"/g).length,6);
    assert.equal((await call(cb,{headers:{Cookie:cookie}})).status,400);
    assert.equal(exchanges,1);
    const feed=await call('/api/tiktok',{headers:{Origin:'https://elrefugiodechusxo.com'}});
    assert.equal(feed.headers.get('Access-Control-Allow-Origin'),'https://elrefugiodechusxo.com');
    const {posts}=await feed.json();
    assert.equal(posts.length,6);
    assert.equal(posts[0].title,'Clip 5');
    assert.ok(!JSON.stringify(posts).includes('secret-access'));
    assert.ok(!posts[0].url.includes('?'));
    storage.get('account').accessUntil=0;
    storage.delete('feed');
    const both = await Promise.all([call('/api/tiktok'),call('/api/tiktok')]);
    assert.deepEqual(both.map(r=>r.status),[200,200]);
    assert.equal(refreshes,1);
    assert.equal(storage.get('account').refresh,'new-refresh');
    handle='another_account';
    const [s,c]=await start();
    const refused=await call('/auth/callback?state='+s+'&code=mock_code',{headers:{Cookie:c}});
    assert.equal(refused.status,403);
    assert.match(await refused.text(),/TT-06/);
    assert.equal(storage.get('account').refresh,'new-refresh');
  }finally{globalThis.fetch=real;}
});
