import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {sdkSha256} from './prepare-preview.mjs';
import {startPnOwnerRuntime} from './owner-runtime.mjs';

const path=process.env.PN_OWNER_SDK_FILE;
const project='https://iiuearxdsbilcpsfzhyp.supabase.co';
const redirect='https://dohpattani.github.io/pn-weekly/';
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function host(){
 const d={createElement(){return {ownerDocument:d,children:[],events:{},
  append(...x){this.children.push(...x);},setAttribute(){},addEventListener(name,fn){this.events[name]=fn;},remove(){}};}};
 return d.createElement();
}
test('pinned Supabase browser SDK uses one verified session for original writers and ledger',{skip:!path},async t=>{
 const bytes=await readFile(path);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),sdkSha256);
 const hits=[];
 let dbDenied=false;
 const uid='10000000-0000-4000-8000-000000000001', exp=Math.floor(Date.now()/1000)+3600;
 const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({exp,sub:uid,role:'authenticated'})+'.fixture';
 const user={id:uid,aud:'authenticated',role:'authenticated',email:'owner@example.invalid',app_metadata:{},user_metadata:{}};
 const fakeFetch=async(url,init)=>{
  const at=new URL(typeof url==='string'||url instanceof URL?url:url.url);
  assert.equal(at.origin,project);
  const headers=new Headers(init?.headers);
  const body=init?.body?JSON.parse(init.body):null;
  hits.push([at.pathname,headers.get('authorization'),body]);
  switch(at.pathname){
   case '/auth/v1/otp':
    assert.equal(at.searchParams.get('redirect_to'),redirect);
    assert.equal(body.email,user.email);assert.equal(body.create_user,false);
    assert.equal(body.code_challenge_method,'s256');return Response.json({});
   case '/auth/v1/token':
    assert.equal(at.searchParams.get('grant_type'),'pkce');
    assert.equal(body.auth_code,'fixture-email-code');
    assert.equal(typeof body.code_verifier,'string');
    return Response.json({access_token:token,refresh_token:'fixture-refresh',expires_in:3600,token_type:'bearer',user});
   case '/rest/v1/rpc/pn2_site_owner_access':
    assert.equal(headers.get('authorization'),'Bearer '+token);
    return Response.json(true);
   case '/rest/v1/rpc/pn2_site_owner_write':
    assert.equal(headers.get('authorization'),'Bearer '+token);
    assert.deepEqual(body,{p_action:'pn2_save_entry',p_arguments:{report_id:'fixture-report'}});
    return dbDenied?Response.json({message:'owner_required'},{status:403}):Response.json({saved:true});
   case '/functions/v1/pn-owner-site-ledger/roadnet/csv/review':
    assert.equal(headers.get('authorization'),'Bearer '+token);
    return Response.json({reviewToken:'synthetic-review'});
   case '/auth/v1/logout':
    assert.equal(headers.get('authorization'),'Bearer '+token);return new Response(null,{status:204});
   default: throw Error('unexpected staged SDK path '+at.pathname);
  }
 };
 const sdk=runInNewContext(bytes.toString()+'\n;supabase;',{
  console,URL,URLSearchParams,AbortController,Headers,Response,Request,TextEncoder,TextDecoder,
  AbortSignal,crypto,btoa,atob,setTimeout,clearTimeout,setInterval,clearInterval,fetch:fakeFetch,
  WebSocket:class {constructor(){throw Error('No realtime for owner rehearsal');}},
 });
 const storage=new Map(),root=host();
 const changed=[];
 let client;
 const runtime=startPnOwnerRuntime({enabled:true,projectUrl:project,projectKey:'sb_publishable_fixture',root,network:fakeFetch,
  storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  createClient(url,key,options){client=sdk.createClient(url,key,{...options,global:{fetch:fakeFetch},auth:{...options.auth,autoRefreshToken:false}});return client;},
  legacyRequest(name){assert.equal(name,'pn2_load_screen');return 'legacy-public-read';},
  onOwnerState(ok){changed.push(ok);},
 });
 t.after(()=>runtime.dispose());
 const [{children:[form,signOut]}]=root.children;
 form.children[0].children[0].value=user.email;
 await assert.rejects(()=>runtime.request('pn2_save_entry',{}),/ยืนยันสิทธิ์/);
 await form.events.submit({preventDefault(){}});
 assert.equal((await client.auth.exchangeCodeForSession('fixture-email-code')).error,null);
 for(let i=0;!runtime.active&&i<40;i++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(runtime.active,true);
 assert.equal(await runtime.request('pn2_load_screen',{}),'legacy-public-read');
 assert.equal((await runtime.request('pn2_save_entry',{report_id:'fixture-report'})).saved,true);
 assert.deepEqual(await runtime.ledgerRequest('review',{}),{reviewToken:'synthetic-review'});
 dbDenied=true;
 await assert.rejects(()=>runtime.request('pn2_save_entry',{report_id:'fixture-report'}),/owner_required/);
 await signOut.events.click();
 assert.equal(runtime.active,false);
 await assert.rejects(()=>runtime.ledgerRequest('review',{}),/ยืนยันสิทธิ์/);
 assert.equal(changed.at(-1),false);
 assert.equal(hits.filter(([p])=>p.endsWith('/token')).length,1);
});
