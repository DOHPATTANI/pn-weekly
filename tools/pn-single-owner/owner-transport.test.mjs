import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createPnOwnerTransport} from './owner-transport.mjs';

test('opt-in transports only the existing configured writes and does not bypass a denial',async ()=>{
 const calls=[];
 const legacyRequest=async (...args)=>{calls.push(['legacy',...args]);return {legacy:true};};
 let allowed=true;
 const client={async rpc(...args){calls.push(['rpc',...args]);return allowed?{data:{saved:true}}:{error:{code:'42501',message:'not allowed'}};}};
 const off=createPnOwnerTransport({client,legacyRequest});
 const on=createPnOwnerTransport({enabled:true,client,legacyRequest});
 await off('pn2_save_entry',{revision:2});
 await on('pn2_load_screen',{});
 assert.deepEqual(await on('pn2_save_entry',{report_id:'sample'}),{saved:true});
 allowed=false;
 await assert.rejects(()=>on('pn2_highway_toggle_active',{entity_kind:'section'}),err=>err.status===403);
 assert.deepEqual(calls.map(x=>x[0]),['legacy','legacy','rpc','rpc']);
 assert.deepEqual(calls[2],['rpc','pn2_site_owner_write',{p_action:'pn2_save_entry',p_arguments:{report_id:'sample'}}]);
});

test('each canonical SQL command has the same browser-side route',async ()=>{
 const schema=await readFile(new URL('../../supabase/schema.sql',import.meta.url),'utf8');
 // A historical rehearsal copy is not the deployed action contract.
 const marker='CREATE OR REPLACE FUNCTION public.pn2_site_owner_write(';
 const definition=schema.slice(schema.lastIndexOf(marker));
 assert.ok(definition.startsWith(marker),'canonical writer missing from generated schema');
 const body=definition.slice(0,definition.indexOf('REVOKE ALL ON FUNCTION public.pn2_site_owner_write'));
 assert.ok(body.includes("ELSE\n")&&body.includes("unsupported_owner_action"),'canonical writer default-deny dispatch missing');
 const sql=body;
 const transport=await readFile(new URL('./owner-transport.mjs',import.meta.url),'utf8');
 const local=[...transport.split('export function')[0].matchAll(/'(pn2_\w+)'/g)].map(x=>x[1]).sort();
 const server=[...sql.matchAll(/WHEN '(pn2_\w+)' THEN/g)].map(x=>x[1]).sort();
 assert.deepEqual(local,server);
});

test('registry CSV actions use the same authenticated writer and never fall back on denial',async ()=>{
 const calls=[];
 const client={async rpc(...args){calls.push(args);return {error:{code:'42501',message:'owner_required'}};}};
 const send=createPnOwnerTransport({enabled:true,client,legacyRequest:async()=>assert.fail('unexpected legacy fallback')});
 for(const [action,args] of [
  ['pn2_highway_registry_csv_status',{}],
  ['pn2_highway_review_registry_csv',{rows:[{route_code:'0042'}]}],
  ['pn2_highway_confirm_registry_csv',{review_id:'sample'}],
 ]){
  await assert.rejects(()=>send(action,args),e=>e.status===403);
  assert.deepEqual(calls.at(-1),['pn2_site_owner_write',{p_action:action,p_arguments:args}]);
 }
});
