import assert from 'node:assert/strict';
import test from 'node:test';
import {startPnOwnerRuntime,verifyPnOAuthProviders} from './owner-runtime.mjs';

const projectUrl='https://iiuearxdsbilcpsfzhyp.supabase.co';
function rootNode(){
 const d={createElement(){return {ownerDocument:d,append(){},prepend(){},setAttribute(){},addEventListener(){},remove(){}};}};
 return d.createElement();
}
test('one native session routes original writers and ledger review, but off mode is inert',async ()=>{
 const hits=[];let clientSettings, unsubscribe=false, state;
 const legacyRequest=async(...args)=>{hits.push(['legacy',...args]);return 'legacy';};
 const dormant=startPnOwnerRuntime({legacyRequest,createClient(){throw Error('unexpected boot');}});
 assert.equal(dormant.active,false);
 assert.equal(dormant.registryRequest,null);
 assert.equal(await dormant.request('pn2_save_entry',{}),'legacy');
 const root=rootNode(),storage={};
 const opts={enabled:true,projectUrl,projectKey:'sb_publishable_fixture',root,storage,legacyRequest};
 assert.throws(()=>startPnOwnerRuntime({...opts,projectUrl:'https://other.supabase.co',createClient(){}}),/Invalid PN/);
 assert.throws(()=>startPnOwnerRuntime({...opts,projectKey:'sb_secret_fixture',createClient(){}}),/Invalid PN/);
 const notified=new Promise(resolve=>{state=resolve;});
 const active=startPnOwnerRuntime({...opts,onOwnerState:state,
  createClient(url,key,settings){
   assert.equal(url,projectUrl);assert.equal(key,'sb_publishable_fixture');clientSettings=settings;
   return {auth:{
    async getSession(){return {data:{session:{access_token:'fixture-owner-session'}}};},
    onAuthStateChange(){return {data:{subscription:{unsubscribe(){unsubscribe=true;}}}};},
   },async rpc(...args){hits.push(['rpc',...args]);return {data:args[0]==='pn2_site_owner_access'?true:{saved:true}};}};
  },
  async network(url, options){hits.push(['ledger',url,options]);return Response.json({status:'saved'});},
 });
 assert.equal(await notified,true);
 assert.equal(active.active,true);
 assert.equal(clientSettings.auth.storage,storage);
 assert.equal(clientSettings.auth.flowType,'pkce');
 assert.equal(await active.request('pn2_load_screen',{}),'legacy');
 assert.deepEqual(await active.request('pn2_save_entry',{report_id:'fixture'}),{saved:true});
 assert.deepEqual(await active.registryRequest('route',{id:'sample'}),{saved:true});
 assert.deepEqual(await active.registryRequest('section',{id:'sample-section'}),{saved:true});
 assert.deepEqual(await active.registryRequest('active',{entity_kind:'route',target_id:'sample',next_active:false}),{saved:true});
 await assert.rejects(()=>active.registryRequest('toString',{}),/ไม่รองรับ/);
 assert.deepEqual(hits.filter(i=>i[0]==='rpc'&&i[2]?.p_action?.startsWith('pn2_highway')).map(i=>i[2]),[
  {p_action:'pn2_highway_upsert_route',p_arguments:{payload:{id:'sample'}}},
  {p_action:'pn2_highway_upsert_control_section',p_arguments:{payload:{id:'sample-section'}}},
  {p_action:'pn2_highway_toggle_active',p_arguments:{entity_kind:'route',target_id:'sample',next_active:false}},
 ]);
 assert.deepEqual(await active.ledgerRequest('confirm',{reviewToken:'fixture'}),{status:'saved'});
 const network=hits.find(x=>x[0]==='ledger');
 assert.match(network[1],/pn-owner-site-ledger\/roadnet\/csv\/confirm$/);
 assert.equal(network[2].headers.authorization,'Bearer fixture-owner-session');
 await assert.rejects(()=>active.ledgerRequest('other',{}),/ยืนยันสิทธิ์/);
 active.dispose();
 assert.equal(active.active,false);assert.equal(unsubscribe,true);
 await assert.rejects(()=>active.ledgerRequest('review',{}),/ยืนยันสิทธิ์/);
 await assert.rejects(()=>active.request('pn2_save_entry',{}),/ยืนยันสิทธิ์/);
 await assert.rejects(()=>active.registryRequest('route',{id:'sample'}),/ยืนยันสิทธิ์/);
});

test('public settings gate each built-in provider independently and require signup disabled',async ()=>{
 const disabled={google:false,facebook:false,line:false};
 for(const [body,expected] of [
  [{external:{google:true,facebook:false,line:false},disable_signup:true},{google:true,facebook:false,line:false}],
  [{external:{google:false,facebook:true,line:false},disable_signup:true},{google:false,facebook:true,line:false}],
  [{external:{google:true,facebook:true,line:false},disable_signup:true},{google:true,facebook:true,line:false}],
  [{external:{google:true,facebook:true,line:false},disable_signup:false},disabled],
  [{external:{google:true,facebook:true,line:false}},disabled],
  [{external:{google:'true','custom:line':true},disable_signup:true},disabled],
  [null,disabled],
 ]){
  assert.deepEqual(await verifyPnOAuthProviders({projectKey:'sb_publishable_fixture',async network(url,opts){
   assert.equal(url,projectUrl+'/auth/v1/settings');assert.equal(opts.method,'GET');
   assert.deepEqual(opts.headers,{apikey:'sb_publishable_fixture',accept:'application/json'});
   assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
   return Response.json(body);
  }}),expected);
 }
 for(const network of [async()=>{throw Error('offline');},async()=>new Response('bad json'),async()=>Response.json({external:{google:true},disable_signup:true},{status:503})]){
  assert.deepEqual(await verifyPnOAuthProviders({network,projectKey:'sb_publishable_fixture'}),disabled);
 }
});
test('signed-out and signed-in non-owner cannot write after Google is offered',async ()=>{
 for(const token of ['', 'fixture-google-non-owner']){
  const calls=[];let ready;
  const notified=new Promise(resolve=>{ready=resolve;});
  const active=startPnOwnerRuntime({
   enabled:true,projectUrl,projectKey:'sb_publishable_fixture',root:rootNode(),storage:{},onOwnerState:ready,
   legacyRequest(){throw Error('must not use a legacy writer');},
   async network(url){assert.match(url,/auth\/v1\/settings$/);return Response.json({external:{google:true},disable_signup:true});},
   createClient(){return {auth:{
    async signInWithOAuth(){throw Error('no browser sign-in from boot');},
    async getSession(){return {data:{session:token?{access_token:token}:null}};},
    onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};},
   },async rpc(name){calls.push(name);return {data:false};}};},
  });
  assert.equal(await notified,false);assert.equal(active.active,false);
  await assert.rejects(()=>active.request('pn2_save_entry',{}),/ยืนยันสิทธิ์/);
  await assert.rejects(()=>active.registryRequest('route',{id:'sample'}),/ยืนยันสิทธิ์/);
  await assert.rejects(()=>active.ledgerRequest('review',{}),/ยืนยันสิทธิ์/);
  assert.deepEqual(calls,token?['pn2_site_owner_access']:[]);
  active.dispose();
 }
});

test('certified custom LINE plus live no-signup stays fail closed on contradictory provider state',async ()=>{
 for(const [flag,settings,expected] of [
  ['custom:line',{external:{},disable_signup:true},true],
  ['custom:line',{external:{'custom:line':false},disable_signup:true},false],
  ['custom:line',{external:{},disable_signup:false},false],
  [null,{external:{'custom:line':true},disable_signup:true},false],
 ]){
  const status=await verifyPnOAuthProviders({projectKey:'sb_publishable_fixture',verifiedLineProvider:flag,network:async()=>Response.json(settings)});
  assert.equal(status.line,expected);
 }
});

test('direct social rollout permits only configured Google/Facebook with signups enabled',async()=>{
 const caps=await verifyPnOAuthProviders({projectKey:'sb_publishable_fixture',directSocialSignIn:true,network:async()=>Response.json({disable_signup:false,external:{google:true,facebook:true,'custom:line':true}})});
 assert.deepEqual(caps,{google:true,facebook:true,line:false});
});

test('PN Weekly enables LINE only for explicitly verified custom:line and not on provider disable',async()=>{
 for(const external of [{google:true,facebook:true},{'custom:line':false}]){
  const caps=await verifyPnOAuthProviders({projectKey:'sb_publishable_fixture',directSocialSignIn:true,verifiedLineProvider:'custom:line',network:async()=>Response.json({disable_signup:false,external})});
  assert.equal(caps.line,external['custom:line']!==false);
 }
});
