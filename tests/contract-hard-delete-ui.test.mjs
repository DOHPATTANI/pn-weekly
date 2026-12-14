import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {executeRegistryHardDelete} from '../projects-page.js';
const source=readFileSync('src/operations.js','utf8');
const helper=source.slice(source.indexOf('function confirmRegistryHardDelete'),source.indexOf('async function deleteSelection'));
function fixture({reply,blocked=false,persisted=true,revision=7}={}){
 const prior={revision:7,contractRegistry:[{id:'A',projectId:'P-A',contract:'QA A'},{id:'B',projectId:'P-B',contract:'QA B'}],projects:[{id:'P-A',registryId:'A'},{id:'P-B',registryId:'B'}]};
 const calls=[],reads=[],toasts=[];
 const env={funding:'DOH',year:2569,view:'projects',scopeRequest:1,state:prior,cloudMode:true,scopeLoading:false,syncing:false,pendingWrites:0,
  editDrafts:new Map(blocked?[['k','pending']]:[]),outbox:[],navigator:{onLine:true},
  lastSavedAt:null,storageWarning:false,tableSelections:new Map([['registry:DOH:2569',{}]]),
  cloud:{async loadFullCloud(){reads.push(1);return reads.length===1?{...prior,revision}:{
   revision:7+calls[0].ids.length,contractRegistry:persisted?prior.contractRegistry.filter(r=>!calls[0].ids.includes(r.id)):prior.contractRegistry,
   projects:persisted?prior.projects.filter(r=>!calls[0].ids.includes(r.registryId)):prior.projects};},
  async deleteRegistryHardCloud(ids,version,bulk){calls.push({ids:[...ids],version,bulk});if(reply instanceof Error)throw reply;
    return reply??(bulk?{status:'deleted',revision:version+ids.length,count:ids.length}:{status:'deleted',revision:8,registryId:ids[0]});}},
  loadRegistryDeleteModule:async()=>({executeRegistryHardDelete}),normalizeState:x=>x,cacheWorkspace:async()=>{},render:()=>{},toast:m=>toasts.push(m),
  confirmAction:(title,msg,run)=>{env.confirm={title,msg,run};},
  enqueueSave:async task=>{env.pendingWrites++;try{return await task();}finally{env.pendingWrites--;}}
 };
 vm.runInNewContext(helper,env);
 return {env,calls,reads,toasts};
}
test('single and batch wait for explicit confirmation then reread authoritative rows',async()=>{
 for(const bulk of [false,true]){
  const {env,calls,reads,toasts}=fixture();
  const ids=bulk?['A','B']:['A'];
  env.confirmRegistryHardDelete(ids,bulk?{key:'registry:DOH:2569'}:{});
  assert.equal(calls.length,0);assert.match(env.confirm.msg,/ลบถาวร/);
  ids.push('unexpected');
  await env.confirm.run();
  assert.deepEqual(calls,[{ids:bulk?['A','B']:['A'],version:7,bulk}]);
  assert.equal(reads.length,2);assert.match(toasts[0],/ลบสัญญาถาวรแล้ว/);
  assert.equal(env.state.contractRegistry.length,bulk?0:1);
 }
});
test('cancel, pending edits, stale revision and scope never invoke a write',async()=>{
 for(const gate of ['cancel','pending','offline','stale','scope']){
  const {env,calls}=fixture({blocked:gate==='pending',revision:gate==='stale'?8:7});
  if(gate==='offline')env.navigator.onLine=false;
  env.confirmRegistryHardDelete(['A']);
  if(gate==='pending'||gate==='offline')assert.equal(env.confirm,undefined);
  if(gate==='scope'){env.year=2568;assert.throws(()=>env.confirm.run(),/ข้อมูลเปลี่ยน/);}
  if(gate==='stale')await assert.rejects(env.confirm.run(),/ข้อมูลเปลี่ยน/);
  assert.equal(calls.length,0);
 }
});
test('unavailable, linked references, wrong receipt and unverified removal fail closed',async()=>{
 const cases=[
  [Object.assign(new Error(),{code:'PGRST202'}),true,/ยังไม่รองรับ/],
  [Object.assign(new Error(),{code:'23503'}),true,/ประวัติอ้างอิง/],
  [{status:'deleted',revision:8,registryId:'other'},true,/ยังตรวจยืนยัน/],
  [undefined,false,/ยังตรวจยืนยัน/]
 ];
 for(const [reply,persisted,expected] of cases){
  const {env,calls,toasts}=fixture({reply,persisted});
  env.confirmRegistryHardDelete(['A']);
  await assert.rejects(env.confirm.run(),expected);
  assert.equal(calls.length,1);assert.equal(toasts.length,0);assert.equal(env.state.contractRegistry.length,2);
 }
});

test('bulk refuses a one-step receipt for two committed revisions',async()=>{
 const {env,reads,toasts}=fixture({reply:{status:'deleted',count:2,revision:8}});
 env.confirmRegistryHardDelete(['A','B'],{key:'registry:DOH:2569'});
 await assert.rejects(env.confirm.run(),/ยังตรวจยืนยัน/);
 assert.equal(reads.length,1);
 assert.equal(toasts.length,0);
});
