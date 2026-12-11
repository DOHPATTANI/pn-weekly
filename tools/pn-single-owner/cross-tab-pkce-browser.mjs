// Fully isolated real pinned SDK test. No network request escapes localhost.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {sdkSha256} from './prepare-preview.mjs';
const sdk=await readFile(process.argv[2]);
assert.equal(createHash('sha256').update(sdk).digest('hex'),sdkSha256);
const adapter=await readFile(new URL('./pkce-storage.mjs',import.meta.url));
const calls={otp:0,token:0};let delivered='',challenge='',origin;
const user={id:'10000000-0000-4000-8000-000000000001',email:'owner@example.invalid',aud:'authenticated',role:'authenticated'};
const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:user.role})).toString('base64url')+'.fixture';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const reply=(body,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
 try{
  if(url.pathname==='/sdk.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(sdk);}
  if(url.pathname==='/storage.mjs'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(adapter);}
  if(url.pathname==='/auth/v1/otp'||url.pathname==='/auth/v1/token'){
   let raw='';for await(const chunk of req)raw+=chunk;
   const form=JSON.parse(raw);
   if(url.pathname==='/auth/v1/otp'){
    calls.otp++;challenge=form.code_challenge;assert.equal(form.code_challenge_method,'s256');
    assert.equal(form.create_user,false);
    const next=new URL(url.searchParams.get('redirect_to'));
    assert.equal(next.origin,origin);
    assert.equal(next.searchParams.get('sb_flow_id'),null); // pinned default, no experimental flow-ID redirect
    next.searchParams.set('code','fixture');delivered=next.href;
    return reply({});
   }
   calls.token++;assert.equal(form.auth_code,'fixture');
   assert.equal(createHash('sha256').update(form.code_verifier).digest('base64url'),challenge);
   return reply({access_token:token,refresh_token:'fixture-session-tab-only',expires_in:3600,token_type:'bearer',user});
  }
  if(url.pathname!=='/fixture')return reply({},404);
  res.writeHead(200,{'Content-Type':'text/html'});res.end(`<!doctype html><script src="/sdk.js"></script><script type="module">
    import {createPnPkceStorage} from "/storage.mjs";
    const mode=new URL(location).searchParams.get('mode');
    const client=window.supabase.createClient(location.origin,'sb_publishable_fixture',{auth:{
      flowType:'pkce',persistSession:true,detectSessionInUrl:true,autoRefreshToken:false,
      storageKey:'pn-weekly-site-owner',storage:mode==='split'?createPnPkceStorage(sessionStorage,localStorage):sessionStorage
    }});
    window.fixture=client; window.ready=client.auth.getSession();
    </script>`);
 }catch(error){return reply({error:error.message},400);}
});
await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.PN_CHROMIUM_PATH||undefined,headless:true});
try{
 for(const mode of ['tab','split']){
  const c=await browser.newContext({serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  try{
   const sender=await c.newPage(),url=origin+'/fixture?mode='+mode;
   await sender.goto(url);await sender.waitForFunction(()=>window.fixture);
   const result=await sender.evaluate(async redirectTo=>await window.fixture.auth.signInWithOtp({email:'owner@example.invalid',options:{emailRedirectTo:redirectTo,shouldCreateUser:false}}),url);
   assert.equal(result.error,null);assert(delivered);
   const opened=await c.newPage(); // no opener, so sessionStorage is not cloned
   await opened.goto(delivered);await opened.waitForFunction(()=>window.fixture);
   const callback=await opened.evaluate(()=>window.ready);
   if(mode==='tab'){
    assert.equal(callback.data.session,null);assert.equal(calls.token,0);
    console.log('Baseline: second tab receives redirect code but sends zero token exchanges');
   }else{
    assert.equal(callback.data.session.user.id,user.id);assert.equal(calls.token,1);
    assert.equal(await sender.evaluate(async()=>Boolean((await window.fixture.auth.getSession()).data.session)),false);
    assert.equal(await opened.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('pn-weekly-site-owner')).length),0);
    assert.equal(await opened.evaluate(()=>Boolean(sessionStorage.getItem('pn-weekly-site-owner'))),true);
    console.log('Fixed: redirect completes PKCE exchange; consumed proof removed; only callback tab has session');
   }
  }finally{await c.close();}
 }
 assert.equal(calls.otp,2);
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
