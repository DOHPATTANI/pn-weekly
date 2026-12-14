import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { mergeRegistrySources } from '../src/highway-import.js';

const src=fs.readFileSync(new URL('../src/operations.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const roadnet=fs.readFileSync(new URL('../src/highway-controller.js',import.meta.url),'utf8');
const start=src.indexOf('let networkEpoch=0;');
const end=src.indexOf("window.addEventListener('offline'",start);
const source=src.slice(start,end);
function fixture(options={}){
 const fresh={revision:12,loadedScope:{funding:'DOH',year:2569,reportId:'R1'}};
 const initial={revision:11,reports:[{id:'R1'}]};
 const calls=[], events={};
 const c=vm.createContext({
  navigator:{onLine:true},cloud:{config:()=>true},busy:false,scopePending:null,pendingWrites:1,
  editDrafts:new Map(),outbox:[],cloudMode:false,$:()=>null,
  state:initial,view:'weekly',selected:'R1',funding:'DOH',year:2569,
  reportMatchesScope:()=>true,
  loadWorkspace:async(scope,opts)=>{calls.push(opts.allowRepair===false?'read':'repair');return options.load?options.load(scope):fresh;},
  validateLoadedWorkspace:s=>{if(!s)throw Error('invalid');},normalizeState:()=>{},
  activeRowsCache:123,historyCache:new Map([['x',1]]),connectionError:'',syncError:'',storageWarning:false,
  cacheWorkspace:async()=>calls.push('cache'),render:()=>calls.push('render'),updateSaveStatus:()=>{},
  loadHighwayRegistry:async()=>{},loadAssetHistory:async()=>{},
  enqueueSave:fn=>{c.job=fn();return c.job;},flushOutbox:async()=>calls.push('outbox'),
  window:{addEventListener:(type,fn)=>{events[type]=fn;}}
 });
 vm.runInContext(source,c);
 return {c,calls,initial,fresh,events};
}
test('online event uses one non-writing read and swaps the same scope',async()=>{
 const {c,calls,events,fresh}=fixture();events.online();await c.job;
 assert.deepEqual(calls,['read','cache','render']);
 assert.equal(c.state,fresh);assert.equal(c.cloudMode,true);assert.equal(c.historyCache.size,0);
});
test('pending edits and dialogs block refresh; pending saves take the original outbox path',async()=>{
 for(const guard of [c=>c.editDrafts.set('row',{}),c=>{c.$=()=>({});},c=>{c.scopePending={};},c=>{c.pendingWrites=2;}]){
  const {c,calls}=fixture();guard(c);await c.reconnectWorkspace();assert.deepEqual(calls,[]);
 }
 const {c,calls,events}=fixture();c.outbox.push({kind:'mutation'});events.online();await c.job;assert.deepEqual(calls,['outbox']);
});
test('navigation, edits after the request, stale revision and network errors leave the local data intact',async()=>{
 for(const change of [c=>{c.view='projects';},c=>{c.editDrafts.set('row',{});},c=>{c.navigator.onLine=false;}]){
  let resolve;const {c,calls,initial,fresh}=fixture({load:()=>new Promise(r=>{resolve=r;})});
  const running=c.reconnectWorkspace();change(c);resolve(fresh);await running;assert.equal(c.state,initial);assert.deepEqual(calls,['read']);
 }
 const {c,initial,fresh}=fixture();fresh.revision=10;await c.reconnectWorkspace();assert.equal(c.state,initial);
 const failure=fixture({load:()=>Promise.reject(Error('network'))});await failure.c.reconnectWorkspace();
 assert.equal(failure.c.state,failure.initial);assert.match(failure.c.syncError,/ข้อมูลบนเครื่องยังอยู่/);
});
test('read-only reconnection cannot call the legacy workspace repair write',()=>{
 assert.match(src,/if\(!allowRepair\)throw Error\([^)]*\);normalizeState\(data\);const result=await cloud\.saveCloud/);
});
test('Roadnet keeps names separate, uses paired recorded codes and never invents a district identity',()=>{
 const r={route_code:'0042',section_code:'0201',section_name:'ทดสอบ',km_start_m:0,km_end_m:1000,district_name:'แขวงทดสอบ',depot_name:'หมวดทดสอบ'};
 const noCode=mergeRegistrySources([r],[]).sections[0];
 assert.equal(noCode.district_code,null);assert.equal(noCode.subdistrict_code,null);
 assert.equal(noCode.district_name,'แขวงทดสอบ');assert.equal(noCode.depot_name,'หมวดทดสอบ');assert.equal(noCode.source_record_id,null);
 const [withCodes]=mergeRegistrySources([r],[{...r,district_code:'0313',depot_code:'031305'}]).sections;
 assert.equal(withCodes.district_code,'0313');assert.equal(withCodes.subdistrict_code,'031305');
 assert.equal(withCodes.source_record_id,'0313/0042/0201/0-1000');
 assert.match(roadnet,/district_code:sec\.district_code\?\?existing\?\.districtCode\?\?existing\?\.district_code\?\?null/);
 assert.match(roadnet,/subdistrict_code:sec\.subdistrict_code\?\?existing\?\.subdistrictCode\?\?existing\?\.subdistrict_code\?\?null/);
});
