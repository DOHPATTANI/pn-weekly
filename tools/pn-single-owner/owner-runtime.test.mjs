import assert from 'node:assert/strict';
import test from 'node:test';
import {startPnOwnerRuntime} from './owner-runtime.mjs';

const projectUrl='https://iiuearxdsbilcpsfzhyp.supabase.co';
function rootNode(){
 const d={createElement(){return {ownerDocument:d,append(){},setAttribute(){},addEventListener(){},remove(){}};}};
 return d.createElement();
}
test('one native session routes original writers and ledger review, but off mode is inert',async ()=>{
 const hits=[];let clientSettings, unsubscribe=false, state, capability=null;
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
   },async rpc(...args){hits.push(['rpc',...args]);if(args[1]?.p_action==='pn2_highway_registry_csv_status')return capability===null?{error:{code:'22023',message:'unsupported_owner_action'}}:{data:capability};
    return {data:args[0]==='pn2_site_owner_access'?true:{saved:true}};}};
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
  {p_action:'pn2_highway_registry_csv_status',p_arguments:{}},
  {p_action:'pn2_highway_upsert_route',p_arguments:{payload:{id:'sample'}}},
  {p_action:'pn2_highway_upsert_control_section',p_arguments:{payload:{id:'sample-section'}}},
  {p_action:'pn2_highway_toggle_active',p_arguments:{entity_kind:'route',target_id:'sample',next_active:false}},
 ]);
 assert.equal(active.registryCsvReady,false);
 await assert.rejects(()=>active.request('pn2_highway_review_registry_csv',{rows:[]}),/ฐานข้อมูลยังไม่พร้อม/);
 capability={contract:'unrecognized',ready:true};
 assert.equal(await active.refreshRegistryCsv(),false);
 capability={contract:'pn_registry_csv_v1',ready:true};
 assert.equal(await active.refreshRegistryCsv(),true);
 assert.deepEqual(await active.request('pn2_highway_review_registry_csv',{rows:[]}),{saved:true});
 capability=null;
 assert.equal(await active.refreshRegistryCsv(),false);
 await assert.rejects(()=>active.request('pn2_highway_confirm_registry_csv',{review_id:'fixture'}),/ฐานข้อมูลยังไม่พร้อม/);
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
