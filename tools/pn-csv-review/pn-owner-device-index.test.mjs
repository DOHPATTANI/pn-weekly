import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('dedicated deployed entrypoint reaches the narrow device RPCs and rejects other origins',async t=>{
 const project='iiuearxdsbilcpsfzhyp';
 const endpoint='https://'+project+'.supabase.co';
 const origin='https://dohpattani.github.io';
 const seen=[];
 let handle;
 const env={SUPABASE_URL:endpoint,SUPABASE_SERVICE_ROLE_KEY:'fixture-only'};
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  const name=new URL(url).pathname.split('/').at(-1);
  seen.push(name);
  assert.equal(url,endpoint+'/rest/v1/rpc/'+name);
  assert.equal(options.headers.apikey,env.SUPABASE_SERVICE_ROLE_KEY);
  const outcomes={pn2_owner_device_begin:false,pn2_owner_device_challenge_key:null,pn2_owner_device_registry:{code:'not_authorized'}};
  assert.ok(Object.hasOwn(outcomes,name));
  return Response.json(outcomes[name]);
 });
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'Deno');
 Object.defineProperty(globalThis,'Deno',{configurable:true,value:{env:{get:name=>env[name]},serve:fn=>{handle=fn;}}});
 t.after(()=>descriptor?Object.defineProperty(globalThis,'Deno',descriptor):delete globalThis.Deno);
 await import('./pn-owner-device-index.ts');
 const entry=await readFile(new URL('./pn-owner-device-index.ts',import.meta.url),'utf8');
 const allowed=entry.match(/const allowed=new Set\(\[([\s\S]*?)\]\);/)[1].match(/pn2_[a-z_]+/g).sort();
 assert.deepEqual(allowed,['pn2_owner_csv_apply_review','pn2_owner_csv_authorize','pn2_owner_csv_issue_review','pn2_owner_csv_snapshot','pn2_owner_device_begin','pn2_owner_device_can_use','pn2_owner_device_challenge_key','pn2_owner_device_exchange','pn2_owner_device_registry']);
 const keyHash='a'.repeat(64);
 const nonce='A'.repeat(43);
 const call=(path,body,headers={})=>handle(new Request(endpoint+'/functions/v1/pn-owner-device/roadnet/device/'+path,{method:'POST',headers:{origin,'content-type':'application/json',...headers},body:JSON.stringify(body)}));
 assert.equal((await call('challenge',{keyHash},{origin:'https://example.invalid'})).status,403);
 assert.deepEqual(seen,[]);
 const denial=await call('challenge',{keyHash});
 assert.equal(denial.status,403);
 assert.deepEqual(await denial.json(),{code:'not_paired_or_busy'});
 assert.equal((await call('session',{keyHash,nonce,signature:'A'.repeat(86)})).status,403);
 assert.equal((await call('registry',{kind:'route',value:{route:'test'}},{authorization:'Bearer '+nonce})).status,403);
 assert.deepEqual(seen,['pn2_owner_device_begin','pn2_owner_device_challenge_key','pn2_owner_device_registry']);
});
