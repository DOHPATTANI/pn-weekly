import assert from 'node:assert/strict';
import test from 'node:test';
import {createPnOwnerLedgerServer} from './ledger-server.mjs';

const projectUrl='https://iiuearxdsbilcpsfzhyp.supabase.co';
const origin='https://dohpattani.github.io', uid='10000000-0000-4000-8000-000000000001',sid='20000000-0000-4000-8000-000000000001';
const call=(handle,claims)=>handle(new Request(projectUrl+'/functions/v1/pn-owner-site-ledger/roadnet/csv/review',{
 method:'POST',headers:{origin,'content-type':'application/json',authorization:'Bearer x.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.y'},body:'{}',
}));
test('ledger server is default-off and rejects unverified or mismatched auth before service calls',async ()=>{
 const hits=[];let authOk=false;
 const transport=async(url,options)=>{
  hits.push({url,options});
  if(url.endsWith('/auth/v1/user'))return authOk?Response.json({id:uid,email_confirmed_at:'2026-12-10',is_anonymous:false}):new Response(null,{status:401});
  if(url.endsWith('/pn2_site_owner_ledger_lease'))return Response.json(false);
  throw Error('unexpected stage network call');
 };
 const setup={projectUrl,publishableKey:'fixture-public',serviceKey:'fixture-service',bridgeKey:new Uint8Array(32).fill(1),transport};
 const good={sub:uid,session_id:sid,iss:projectUrl+'/auth/v1'};
 assert.equal((await call(createPnOwnerLedgerServer(setup),good)).status,404);
 assert.deepEqual(hits,[]);
 const handle=createPnOwnerLedgerServer({...setup,enabled:true});
 assert.equal((await call(handle,good)).status,403);
 assert.deepEqual(hits.map(x=>x.url),[projectUrl+'/auth/v1/user']);
 authOk=true;
 assert.equal((await call(handle,{...good,iss:'https://example.test/auth/v1'})).status,403);
 assert.equal((await call(handle,good)).status,403);
 assert.equal(hits.filter(x=>x.url.includes('/rest/')).length,1);
 assert.equal(hits.at(-1).options.headers.authorization,'Bearer fixture-service');
 assert.equal(hits[0].options.headers.apikey,'fixture-public');
 const lease=JSON.parse(hits.at(-1).options.body);
 assert.equal(lease.p_owner,uid);
 assert.equal(lease.p_session,sid);
 assert.match(lease.p_digest,/^[0-9a-f]{64}$/);
});
