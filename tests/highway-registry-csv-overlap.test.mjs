import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('../src/highway-controller.js',import.meta.url),'utf8');
const start=source.indexOf('async function commitRegistryBundleImport(){');
const end=source.indexOf('async function commitHighwayImportBatch(',start);
assert.ok(start>=0&&end>start);
const handler=source.slice(start,end);
const route={id:'r42',routeCode:'0042',networkOwnerCode:'DOH'};
const base={id:'s201',routeId:'r42',sectionCode:'0201',kmStartM:69759,kmEndM:90000,
 referenceGeom:{type:'LineString',coordinates:[[101.1,6.8],[101.2,6.85]]},kmDirectionStatus:'ascending'};
const row={route_code:'0042',section_code:'0201',km_start_m:69759,km_end_m:90000,section_name:'Fixture'};
async function run(sections,{zip=false,existing=[base]}={}){
 const calls=[],notices=[];
 const imp={bundleCsvParsed:zip?null:{},bundleZipParsed:zip?{}:null,
  bundleMerged:{routes:[{route_code:'0042',network_owner_code:'DOH',official_name:'Fixture'}],sections,errors:[]}};
 const context={highwayState:{importState:imp,registryData:{routes:[route],sections:existing}},cloudMode:true,navigator:{onLine:true},
  ensureHighwayRegistrySeed(){},render(){},toast(t){notices.push(t);},loadHighwayRegistry:async()=>{},
  isSameNetworkRoute:(a,b)=>a.routeCode===b.routeCode&&a.networkOwnerCode===b.networkOwnerCode,
  DEFAULT_HIGHWAY_CONFIG:{defaultProvince:'Fixture'},
  cloud:{upsertHighwayRouteCloud:async p=>{calls.push(['route',p]);return {route:{id:'r42'}};},
   upsertHighwaySectionCloud:async p=>calls.push(['section',p])}};
 await runInNewContext(handler+'\ncommitRegistryBundleImport()',{...context,host:{...context,online:true}});
 return {calls,notices,imp};
}

test('CSV partially overlapping an existing section stops before the first write',async()=>{
 const x=await run([{...row,section_code:'0202',km_start_m:90000,km_end_m:91000},{...row,km_start_m:70000}]);
 assert.deepEqual(x.calls,[]);
 assert.match(x.imp.error,/ทับข้อมูลเดิม/);
});
test('CSV matching span retains direction with no geometry payload, and touching ends are allowed',async()=>{
 const x=await run([row,{...row,km_start_m:90000,km_end_m:91000}]);
 const writes=x.calls.filter(c=>c[0]==='section').map(c=>c[1]);
 assert.equal(writes.length,2);assert.equal(writes[0].id,base.id);
 assert.equal(writes[0].km_direction_status,'ascending');
 assert.equal(Object.hasOwn(writes[0],'reference_geom'),false);
 assert.equal(Object.hasOwn(writes[1],'id'),false);
});
test('ZIP geometry import and CSV inactive history are not changed by the new guard',async()=>{
 const zip=await run([{...row,km_start_m:70000,referenceGeom:base.referenceGeom}],{zip:true});
 assert.equal(zip.calls[1][1].reference_geom.type,'LineString');
 const csv=await run([{...row,km_start_m:70000}],{existing:[{...base,isActive:false}]});
 assert.equal(csv.calls.length,2);
});
