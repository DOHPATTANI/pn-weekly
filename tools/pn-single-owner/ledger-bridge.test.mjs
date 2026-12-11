import assert from 'node:assert/strict';
import test from 'node:test';
import {createPnOwnerLedgerBridge} from './ledger-bridge.mjs';

test('auth-owner bridge reuses legacy review/confirm without exposing the internal bearer',async ()=>{
 const origin='https://dohpattani.github.io',base='https://example.test/functions/v1/pn-owner-site-ledger/roadnet/csv/';
 const uid='10000000-0000-4000-8000-000000000001',sessionId='20000000-0000-4000-8000-000000000001';
 let allowed=true, active=true;const provision=[],received=[];
 const handle=createPnOwnerLedgerBridge({origin,serverKey:new Uint8Array(32).fill(7),
  async verifyOwner(token){return allowed&&token==='header.claims.signature'?{uid,sessionId}:null;},
  async ensureScopedInvite(s){provision.push(s);return active;},
  async legacyIntake(req){received.push({url:req.url,auth:req.headers.get('authorization'),data:await req.json()});return Response.json({status:'ok'});}
 });
 function call(path='review',token='header.claims.signature',o=origin,data={}){
  return handle(new Request(base+path,{method:'POST',headers:{origin:o,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data)}));
 }
 assert.equal((await call('review','not-a-jwt')).status,401);
 assert.equal((await call('approve')).status,404);
 assert.equal((await call('review','header.claims.signature','https://example.test')).status,403);
 assert.equal(received.length,0);
 const review=await call('review','header.claims.signature',origin,{kind:'manual',dataset:'pavement'});
 assert.equal(review.status,200);
 const confirm=await call('confirm','header.claims.signature',origin,{reviewToken:'fixture'});
 assert.equal(confirm.status,200);
 assert.equal(received[0].auth,received[1].auth);
 assert.notEqual(received[0].auth,'Bearer header.claims.signature');
 assert.match(received[0].auth,/^Bearer [\w-]{43}$/);
 assert.deepEqual((await review.json()),{status:'ok'});
 assert.equal(received[0].url,'https://example.test/pn-owner-csv-intake/roadnet/csv/review');
 assert.deepEqual(received[1].data,{reviewToken:'fixture'});
 assert.deepEqual(provision[0],provision[1]);
 assert.match(provision[0].digest,/^[a-f0-9]{64}$/);
 allowed=false;
 assert.equal((await call()).status,403);
 allowed=true;active=false;
 assert.equal((await call()).status,403);
 assert.equal(received.length,2);
});
