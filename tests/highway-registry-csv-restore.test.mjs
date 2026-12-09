import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../src/operations.js',import.meta.url),'utf8');
const start=source.indexOf('async function commitRegistryBundleImport(){');
const end=source.indexOf('async function commitHighwayImportBatch',start);
assert.ok(start>=0&&end>start);
const importHandler=source.slice(start,end);
const existingRoute={id:'r42',routeCode:'0042',networkOwnerCode:'DOH',officialName:'ชื่อเดิม'};
const existingSection={id:'s201',routeId:'r42',sectionCode:'0201',kmStartM:69759,kmEndM:90000,referenceGeom:{type:'LineString'},kmDirectionStatus:'ascending'};
const csvRoute={route_code:'0042',network_owner_code:'DOH',official_name:'ทล.42'};
const csvSection={route_code:'0042',section_code:'0201',km_start_m:69759,km_end_m:90000,section_name:'นาจวก - ดอนยาง'};
async function run({sections=[csvSection],offline=false,zip=false,readOnly=false, failAt=0}={}){
 const calls=[],notices=[];
 const importState={bundleCsvParsed:{},bundleZipParsed:zip?{}:null,bundleMerged:{routes:[csvRoute],sections,errors:[]}};
 const context={
  PN_ROADNET_READ_ONLY:readOnly,PN_ROADNET_READ_ONLY_NOTICE:'read-only',
  highwayState:{importState,registryData:{routes:[existingRoute],sections:[existingSection]}},
  ensureHighwayRegistrySeed(){},render(){},toast(t){notices.push(t);},
  cloudMode:true,navigator:{onLine:!offline},loadHighwayRegistry:async()=>{},
  isSameNetworkRoute:(a,b)=>a.routeCode===b.routeCode&&a.networkOwnerCode===b.networkOwnerCode,
  DEFAULT_HIGHWAY_CONFIG:{defaultProvince:'ปัตตานี'},
  cloud:{
   upsertHighwayRouteCloud:async p=>{calls.push(['route',p]);return {route:{id:'r42'}}},
   upsertHighwaySectionCloud:async p=>{calls.push(['section',p]);if(calls.length===failAt)throw Error('fake rejection')},
  },
 };
 await runInNewContext(importHandler+'\ncommitRegistryBundleImport()',context);
 return {calls,notices,result:importState.bundleCommitResult};
}
test('same CSV skips both existing route and existing section',async()=>{
 const x=await run(); assert.equal(x.calls.length,0);assert.equal(x.result.existingSectionsKept,1);
});
test('overlap stops before first request, including earlier valid sections',async()=>{
 const x=await run({sections:[csvSection,{...csvSection,section_code:'0202',km_start_m:90000,km_end_m:100000},{...csvSection,km_start_m:70759}]});
 assert.equal(x.calls.length,0);assert.match(x.notices[0],/ทับข้อมูลเดิม/);
});
test('new control section is sent once, old route and existing section are not changed',async()=>{
 const x=await run({sections:[csvSection,{...csvSection,section_code:'0202',km_start_m:90000,km_end_m:100000}]});
 assert.deepEqual(x.calls.map(v=>v[0]),['section']);assert.equal(x.calls[0][1].id,undefined);
 assert.equal(x.calls[0][1].route_id,'r42');assert.equal(x.result.sectionsCount,1);
});
test('offline and read-only paths do not write or report success',async()=>{
 const offline=await run({offline:true});assert.equal(offline.result,undefined);assert.match(offline.notices[0],/ไม่มีข้อมูลถูกบันทึก/);
 const ro=await run({readOnly:true});assert.equal(ro.calls.length,0);assert.equal(ro.notices[0],'read-only');
});
test('CSV with Shapefile continues through the existing separate path',async()=>{
 const x=await run({zip:true,sections:[{...csvSection,referenceGeom:{type:'LineString'}}]});
 assert.equal(x.calls[1][1].reference_geom.type,'LineString');
});
