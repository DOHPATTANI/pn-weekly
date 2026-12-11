import test from 'node:test';
import assert from 'node:assert/strict';
import {createPnLedgerDeployment} from './ledger-deployment.mjs';

const origin='https://dohpattani.github.io';
const base='https://iiuearxdsbilcpsfzhyp.supabase.co';
const make=(part='/roadnet/csv/review',method='POST',site=origin,token)=>new Request(base+'/functions/v1/pn-owner-site-ledger'+part,{method,headers:{origin:site,...(token?{authorization:'Bearer '+token}:{})}});
const valid={PN_SITE_OWNER_LEDGER_ENABLED:'1',PN_SITE_OWNER_LEDGER_SECRET:'ab'.repeat(32),SUPABASE_URL:base,SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-private'};
const fake=(env,transport)=>createPnLedgerDeployment(k=>env[k],transport);
const noNetwork=()=>{throw Error('Unexpected fixture request');};

test('default-off returns 404 without reading credential values',async()=>{
 const seen=[];const h=createPnLedgerDeployment(k=>{seen.push(k);return undefined},noNetwork);
 assert.equal((await h(make())).status,404);
 assert.deepEqual(seen,['PN_SITE_OWNER_LEDGER_ENABLED']);
});
test('on rejects incomplete, wrong-project and shared-key configuration',async()=>{
 for(const config of [{PN_SITE_OWNER_LEDGER_SECRET:'abc'},{SUPABASE_URL:'https://elsewhere.example'},{SUPABASE_SERVICE_ROLE_KEY:'test-public'}]){
  assert.equal((await fake({...valid,...config},noNetwork)(make())).status,503);
 }
});
test('on supports only approved origin, paths and method; no creds 401',async()=>{
 const h=fake(valid,noNetwork);
 assert.equal((await h(make('/roadnet/csv/review','OPTIONS'))).status,204);
 assert.equal((await h(make('/roadnet/csv/review','GET'))).status,405);
 assert.equal((await h(make('/roadnet/csv/something'))).status,404);
 assert.equal((await h(make('/roadnet/csv/review','POST','https://wrong.example'))).status,403);
 assert.equal((await h(make())).status,401);
});
test('unsigned or rejected Auth does not reach lease or writes',async()=>{
 const urls=[];
 const h=fake(valid,async url=>{urls.push(url);return new Response(null,{status:401})});
 assert.equal((await h(make('/roadnet/csv/confirm','POST',origin,'a.b.c'))).status,403);
 assert.deepEqual(urls,[base+'/auth/v1/user']);
});
