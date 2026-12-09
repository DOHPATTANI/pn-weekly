import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOwnerCsvIntake} from './owner-csv-intake.mjs';
const origin='https://weekly.example',projectRef='pn-fixture', token='A'.repeat(43);
const req=(path,body,o=origin)=>new Request(origin+'/roadnet/csv/'+path,{method:'POST',headers:{origin:o,'content-type':'application/json'},body:JSON.stringify(body)});
function make({actor={id:'owner',projectRef,permission:'roadnet:import'},status='saved',actionable=true}={}){
 const calls=[];
 const handler=createOwnerCsvIntake({origin,projectRef,authorizeOwner:async()=>actor,
  buildReview:async(a,b)=>{calls.push(['review',a.id]);return {publicRows:[{status:'new'}],actionable,confirmedPlan:{hash:'server-only',kind:b.kind}};},
  planStore:{issue:async args=>{calls.push(['issue',args]);return token;},consumeAndApply:async args=>{calls.push(['apply',args]);return {status,committed:1,private:'not returned'};}}});
 return {handler,calls};
}
test('wrong origin or missing exact owner/project scope is denied before repository',async()=>{
 for(const makeArgs of [{}, {actor:null},{actor:{id:'owner',projectRef:'other',permission:'roadnet:import'}}]){
  const {handler,calls}=make(makeArgs);
  const o=makeArgs.actor===undefined?'https://other.example':origin;
  assert.equal((await handler(req('review',{kind:'row',csv:'fixture'},o))).status,403);assert.deepEqual(calls,[]);
 }
});
test('submit review shows rows, no apply; confirm uses actor-bound token only',async()=>{
 const {handler,calls}=make();
 const v=await (await handler(req('review',{kind:'row',csv:'fixture'}))).json();
 assert.deepEqual(v,{rows:[{status:'new'}],reviewToken:token});
 assert.equal(calls.length,2);assert.equal(calls[1][1].confirmedPlan.hash,'server-only');
 assert.equal((await handler(req('confirm',{reviewToken:token,rows:[123]}))).status,400);
 const rr=await (await handler(req('confirm',{reviewToken:token}))).json();
 assert.deepEqual(rr,{status:'saved',committed:1});assert.deepEqual(calls[2],['apply',{actorId:'owner',projectRef,token}]);
});
test('stale yields a structured response, not a silent retry or a leaked record',async()=>{
 const {handler,calls}=make({status:'stale'});
 assert.deepEqual(await (await handler(req('confirm',{reviewToken:token}))).json(),{status:'stale'});
 assert.equal(calls.length,1);
});
test('no changes produces no confirmation handle',async()=>{
 const {handler,calls}=make({actionable:false});
 assert.equal((await (await handler(req('review',{kind:'row',csv:'fixture'}))).json()).reviewToken,null);
 assert.equal(calls.length,1);
});

test('registry and unknown modes fail closed before the review adapter',async()=>{
 const {handler,calls}=make();
 for(const kind of ['registry','unrecognized'])assert.equal((await handler(req('review',{kind,csv:'fixture'}))).status,400);
 assert.deepEqual(calls,[]);
});
