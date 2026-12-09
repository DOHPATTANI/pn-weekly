import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeRegistrySources, parseRegistryCsv} from '../src/highway-import.js';

const code=readFileSync(new URL('../src/operations.js',import.meta.url),'utf8');
const take=(from,to)=>code.slice(code.indexOf(from),code.indexOf(to,code.indexOf(from)));
const commit=take('async function commitRegistryBundleImport(){','async function commitHighwayImportBatch(batchId){');
const read=take('function hwRecomputeRegistryBundle(){','function hwReparseCurrentImport(){');
const geometry={type:'LineString',coordinates:[[101,7],[101.05,7.01]]};
const replacement={type:'LineString',coordinates:[[101,7],[101.07,7.02]]};
const raw='Road No.,CS No.,Description,Start,End,Length\n0042,0201,นาจวก - ดอนยาง,69+759,90+000,20.241';
const route={id:'route-42',routeCode:'0042',networkOwnerCode:'DOH'};
const section={id:'section-201',routeId:route.id,sectionCode:'0201',kmStartM:69759,kmEndM:90000,referenceGeom:geometry,geometryRevision:7,km_direction_status:'reversed'};
const csv=parseRegistryCsv(raw);
const zip=[{...csv.records[0],geometry:replacement}];
function setup({useCloud=false,withZip=false,combined=false,pnReadOnly=false}={}){
 const writes=[];
 const imp={bundleCsvParsed:!withZip||combined?csv:null,bundleZipParsed:withZip?zip:null};
 imp.bundleMerged=mergeRegistrySources(imp.bundleCsvParsed,imp.bundleZipParsed);
 const highwayState={importState:imp,registryData:{routes:[{...route}],sections:[{...section}]}};
 const ctx={
  PN_ROADNET_READ_ONLY:pnReadOnly,PN_ROADNET_READ_ONLY_NOTICE:'read-only',highwayState,cloudMode:useCloud,
  navigator:{onLine:true},cloud:{upsertHighwayRouteCloud:async()=>({route}),upsertHighwaySectionCloud:async p=>writes.push(p)},
  ensureHighwayRegistrySeed(){},render(){},loadHighwayRegistry:async()=>{},toast(){},isSameNetworkRoute:(a,b)=>a.networkOwnerCode===b.networkOwnerCode&&a.routeCode===b.routeCode,
  DEFAULT_HIGHWAY_CONFIG:{defaultProvince:'ปัตตานี'},uid:()=>99
 };
 return {imp,highwayState,writes,run:new Function(...Object.keys(ctx),commit+';return commitRegistryBundleImport;')(...Object.values(ctx))};
}
test('registry CSV changes keep the existing map line, direction, and revision locally',async()=>{
 const x=setup(); await x.run(); assert.equal(x.imp.error,'');
 const [s]=x.highwayState.registryData.sections;
 assert.equal(s.section_name,'นาจวก - ดอนยาง');assert.deepEqual(s.referenceGeom,geometry);
 assert.equal(s.geometryRevision,7);assert.equal(s.km_direction_status,'reversed');
 assert.equal(x.imp.bundleCommitResult.withGeomCount,0);
});
test('CSV keeps the reference geometry field absent in the existing cloud RPC payload',async()=>{
 const x=setup({useCloud:true});await x.run();
 assert.equal(x.writes.length,1);assert.equal(x.writes[0].id,section.id);
 assert.ok(!Object.hasOwn(x.writes[0],'reference_geom'));
 assert.equal(x.writes[0].km_direction_status,'reversed');
});
test('ZIP alone can change a line; simultaneous CSV and ZIP cannot commit, and the read-only gate remains',async()=>{
 const shape=setup({withZip:true});await shape.run();
 assert.deepEqual(shape.highwayState.registryData.sections[0].referenceGeom,replacement);
 assert.equal(shape.highwayState.registryData.sections[0].geometryRevision,8);
 const mixed=setup({useCloud:true,withZip:true,combined:true});
 await assert.rejects(mixed.run(),/แยกกัน/);assert.equal(mixed.writes.length,0);
 const publicPage=setup({useCloud:true,pnReadOnly:true});await publicPage.run();assert.equal(publicPage.writes.length,0);
});
test('choosing CSV independently clears the prior ZIP and ignores a stale async ZIP read',async()=>{
 const highwayState={importState:{bundleZipParsed:zip,bundleZipFileName:'prior.zip'}};
 let acceptZip;
 const load=new Function('highwayState','render','mergeRegistrySources','parseRegistryCsv','parseShapefileZip',read+';return hwReadRegistryImportFile;')
  (highwayState,()=>{},mergeRegistrySources,parseRegistryCsv,()=>new Promise(resolve=>{acceptZip=resolve;}));
 const old=load('zip',{name:'late.zip',arrayBuffer:async()=>new ArrayBuffer(0)});
 await Promise.resolve();
 await load('csv',{name:'new.csv',text:async()=>raw});
 acceptZip(zip);await old;
 const s=highwayState.importState;
 assert.equal(s.bundleZipParsed,null);assert.equal(s.bundleZipFileName,'');
 assert.equal(s.bundleCsvFileName,'new.csv');assert.equal(s.bundleMerged.sections[0].hasGeometry,false);
});
