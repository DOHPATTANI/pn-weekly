import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pnOwnerDeviceNewKey,pnOwnerDeviceSign,pnOwnerDeviceDigest} from '../../src/owner-device.js';
import {createPnOwnerDeviceRoutes} from './pn-owner-device-edge.mjs';

const {PGlite}=await import(process.env.PGLITE_ENTRY||'@electric-sql/pglite');
const db=new PGlite();
try{
 await db.exec("create role anon; create role authenticated; create role service_role;");
 const files=['../../supabase/migrations/20261208112158_highway_registry.sql','../../supabase/migrations/20261208130338_highway_phase2.sql','phase2-confirm-draft.sql','registry-confirm-draft.sql','owner-csv-plan-store.sql','pn-owner-csv-service.sql','owner-device-v1.sql'];
 for(const file of files)await db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
 const origin='https://weekly.example',projectRef='iiuearxdsbilcpsfzhyp';
 const rpcArgs={pn2_owner_device_begin:['p_key','p_nonce'],pn2_owner_device_challenge_key:['p_key','p_nonce'],pn2_owner_device_exchange:['p_key','p_nonce','p_session'],pn2_owner_device_registry:['p_session','p_kind','p_value']};
 const handler=createPnOwnerDeviceRoutes({projectRef,origin,rpc:async(name,args)=>{
  const cols=rpcArgs[name];
  const params=cols.map(k=>k==='p_value'?JSON.stringify(args[k]):args[k]);
  const {rows}=await db.query('select public.'+name+'('+cols.map((k,i)=>'$'+(i+1)).join(',')+') result',params);
  return rows[0].result;
 }});
 const post=async(path,value,token='',from=origin)=>{
  const headers={origin:from,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})};
  const response=await handler(new Request(origin+'/roadnet/device/'+path,{method:'POST',headers,body:JSON.stringify(value)}));
  return {status:response.status,data:await response.json()};
 };
 const owner=await pnOwnerDeviceNewKey(),stranger=await pnOwnerDeviceNewKey();
 assert.equal(owner.privateKey.extractable,false);
 const challenge=keys=>post('challenge',{keyHash:keys.keyHash});
 const form={kind:'route',value:{route_code:'0042',official_name:'ตัวอย่าง',network_owner_code:'DOH'}};
 assert.equal((await challenge(owner)).status,403);
 assert.equal((await post('registry',form)).status,403);
 await db.query('insert into pn_owner_device_private.device(key_digest,public_key) values($1,$2)',[owner.keyHash,owner.publicKey]);
 assert.equal((await post('challenge',{keyHash:owner.keyHash},'','https://untrusted.example')).status,403);
 assert.equal((await challenge(stranger)).status,403);
 const {nonce}=(await challenge(owner)).data;
 assert.equal((await post('session',{keyHash:owner.keyHash,nonce,signature:await pnOwnerDeviceSign(stranger.privateKey,projectRef,owner.keyHash,nonce)})).status,403);
 const proof={keyHash:owner.keyHash,nonce,signature:await pnOwnerDeviceSign(owner.privateKey,projectRef,owner.keyHash,nonce)};
 const [approved,duplicate]=await Promise.all([post('session',proof),post('session',proof)]);
 const ok=[approved,duplicate].find(x=>x.status===200);assert.equal([approved,duplicate].filter(x=>x.status===200).length,1);
 const {token}=ok.data;
 const auth=(await db.query('select public.pn2_owner_csv_authorize($1) doc',[await pnOwnerDeviceDigest(token)])).rows[0].doc;
 assert.equal(auth.permission,'roadnet:import');
 const rejected=await post('registry',{kind:'route',value:{...form.value,workspace_id:'not allowed'}},token);assert.equal(rejected.status,400);
 const created=await post('registry',form,token);assert.equal(created.status,200,JSON.stringify(created.data));
 const id=created.data.route.id;
 const updated=await post('registry',{kind:'route',value:{...form.value,id,official_name:'แก้ในชุดทดลอง'}},token);assert.equal(updated.status,200);
 assert.equal((await db.query('select official_name from public.doh_highway_routes where id=$1',[id])).rows[0].official_name,'แก้ในชุดทดลอง');
 const archived=await post('registry',{kind:'active',value:{entity_kind:'route',target_id:id,next_active:false}},token);
 assert.equal(archived.status,200,JSON.stringify(archived.data));
 assert.equal((await db.query('select is_active from public.doh_highway_routes where id=$1',[id])).rows[0].is_active,false);
 await db.query('select pn_owner_device_private.revoke($1)',[owner.keyHash]);
 assert.equal((await post('registry',form,token)).status,403);
 assert.equal((await db.query('select public.pn2_owner_csv_authorize($1) doc',[await pnOwnerDeviceDigest(token)])).rows[0].doc,null);
 const access=(await db.query("select has_function_privilege('anon','public.pn2_owner_device_registry(text,text,jsonb)','EXECUTE') anon, has_function_privilege('authenticated','public.pn2_owner_device_exchange(text,text,text)','EXECUTE') other")).rows[0];
 assert.deepEqual(access,{anon:false,other:false});
 console.log('PASS paired browser: unapproved, wrong key, origin, replay and revocation denied; existing route create/edit/deactivate and scoped ledger session work.');
}finally{await db.close();}
