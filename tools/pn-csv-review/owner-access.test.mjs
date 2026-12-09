import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPnOwnerAuthorizer,takePnOwnerInvite,withPnIntakeCors} from './owner-access.mjs';
const projectRef='pn-fixture',origin='https://weekly.example', token='M'.repeat(43), url='https://api.example/roadnet/csv/review';
const req=header=>new Request(url,{headers:{authorization:header}});
test('only hashed token is looked up and project, expiry and revocation are enforced',async()=>{
 let scenario='valid',lookups=[];
 const approve=createPnOwnerAuthorizer({projectRef,lookupActiveInvite:async(d,p)=>{
  lookups.push([d,p]);return {projectRef:scenario==='other'?'other':projectRef,id:'owner-001',permission:'roadnet:import',expiresMs:Date.now()+(scenario==='expired'?-1:60000),revoked:scenario==='revoked'};
 }});
 assert.equal(await approve(req('Bearer junk')),null);assert.equal(lookups.length,0);
 assert.deepEqual(await approve(req('Bearer '+token)),{id:'owner-001',projectRef,permission:'roadnet:import'});
 assert.match(lookups[0][0],/^[0-9a-f]{64}$/);assert.notEqual(lookups[0][0],token);
 for(const v of ['other','expired','revoked']){scenario=v;assert.equal(await approve(req('Bearer '+token)),null);}
});
test('browser removes private fragment without persisting invite',()=>{
 const replaced=[];
 assert.equal(takePnOwnerInvite({hash:'#pn-import='+token,pathname:'/pn-weekly/highways',search:'?tab=import'},
  {state:null,replaceState:(...a)=>replaced.push(a)}),token);
 assert.deepEqual(replaced,[[null,'','/pn-weekly/highways?tab=import']]);
});
test('preflight never grants blanket access or calls intake',async()=>{
 let sent=0;
 const handler=withPnIntakeCors({origin,intake:async()=>{sent++;return new Response(null,{status:403});}});
 const check=(o,path=url)=>handler(new Request(path,{method:'OPTIONS',headers:{origin:o,'access-control-request-method':'POST'}}));
 assert.equal((await check('https://elsewhere.example')).status,403);
 assert.equal((await check(origin,'https://api.example/other')).status,403);
 assert.equal((await check(origin)).headers.get('access-control-allow-origin'),origin);assert.equal(sent,0);
 assert.equal((await handler(new Request(url,{method:'POST',headers:{origin}}))).status,403);
});
