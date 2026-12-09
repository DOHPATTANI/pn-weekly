import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
const src=readFileSync(process.env.PN_RECONNECT_SOURCE||new URL('../src/operations.js',import.meta.url),'utf8');
const start=src.indexOf('async function reconnectWorkspace(){');
const end=src.indexOf("window.addEventListener('offline'",start);
assert.ok(start>=0&&end>start);
const body=src.slice(start,end);
function fixture({view='projects',hasDraft=false,outbox=[],fail=false,navigates=false}={}){
 const calls=[];
 const fs={funding:'DOH',year:2569,reportId:'report'};
 const cache={local:true};
 const c={
  cloudMode:false,cloud:{config:()=>true},navigator:{onLine:true},outbox,editDrafts:new Map(hasDraft?[['a',1]]:[]),
  state:cache,view,year:2569,funding:'DOH',selected:'report',
  activeRowsCache:null,historyCache:{clear(){}},connectionError:'',syncError:'',
  storageWarning:false,enqueueSave:fn=>fn(),render:()=>calls.push('render'),
  cacheWorkspace:async()=>{},validateLoadedWorkspace:()=>{},normalizeState:()=>{},
  updateSaveStatus:()=>{},loadHighwayRegistry:()=>calls.push('highways'),loadAssetHistory:()=>calls.push('asset'),
  flushOutbox:async()=>calls.push('outbox'),
  loadWorkspace:async(scope,opts)=>{calls.push(['read',opts.allowRepair]);if(fail)throw Error('fixture unavailable');if(navigates)c.funding='PROVINCE';return {loadedScope:fs};},
 };
 c.window={addEventListener:(name,cb)=>{c.online=cb;}};
 runInNewContext(body,c);
 return {c,calls,cache};
}
test('online event reopens shared scope read-only without pending edits',async()=>{
 const {c,calls}=fixture({view:'highways'});c.online();await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,[['read',false],'render','highways','outbox']);assert.equal(c.cloudMode,true);
});
test('pending records use original outbox and an unsaved draft prevents replacement',async()=>{
 const pending=fixture({outbox:[{kind:'patch'}]});pending.c.online();await new Promise(r=>setImmediate(r));assert.deepEqual(pending.calls,['outbox']);
 const x=fixture({hasDraft:true});await x.c.reconnectWorkspace();assert.deepEqual(x.calls,[]);assert.equal(x.c.state,x.cache);
});
test('unreachable or stale scope keeps cached data and does not claim cloud',async()=>{
 for(const options of [{fail:true},{navigates:true}]){
  const x=fixture(options);await x.c.reconnectWorkspace();assert.equal(x.c.state,x.cache);assert.equal(x.c.cloudMode,false);
 }
});
test('asset save no longer replaces the shared online/offline result with an unconditional cloud receipt',()=>{
 if(process.env.PN_RECONNECT_SOURCE)return;
 assert.doesNotMatch(src,/บันทึกบัญชีลักษณะผิวทางลงฐานข้อมูลแล้ว/);
 assert.match(src,/บันทึกบนเครื่องแล้ว — รอส่งฐานข้อมูล/);
 assert.match(src,/if\(allowRepair&&!data\.contractors\)/);
});
