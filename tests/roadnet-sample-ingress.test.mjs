import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as Rules from '../src/highway-rules.js';

const source=readFileSync(new URL('../src/highway-controller.js',import.meta.url),'utf8');
const start=source.indexOf('function ensureHighwayRegistrySeed(');
const end=source.indexOf('/** Render highways',start);
assert.ok(start>=0&&end>start);

test('Roadnet keeps real data and removes explicitly marked samples and their known dependents',async()=>{
 const routes=[{id:'actual-route',name:'QA label is not used to identify a sample'},{id:'actual-route',isReadOnlySample:true},
  {id:'sample-route',source_system:'synthetic_phase1_sample'}];
 const sections=[{id:'actual-section',route_id:'actual-route'},{id:'sample-section',route_id:'sample-route'},
  {id:'tagged-section',route_id:'actual-route',sourceSystem:'synthetic_phase1_sample'},{id:'unlinked-section',route_id:'unknown'}];
 const segments=[{id:'actual-ledger',section_id:'actual-section'},{id:'sample-dependent',sectionId:'sample-section'},
  {id:'sample-section-dependent',section_id:'tagged-section'},{id:'sample-via-route',routeId:'sample-route'},
  {id:'legacy-explicit',source_system:'synthetic_phase2_sample'},{id:'unknown-reference',sectionId:'unknown'}];
 const data={routes,sections,audit:[{id:'real-history'}],scope:'test'};
 const state={importState:{}};
 const navigator={onLine:true};
 const calls=[];let failRegistry=false;
 const loader=new Function('highwayState','host',
 'let highwayLoadToken=0,highwayLoadPromise=null,highwayHasRegistrySnapshot=false;'+source.slice(start,end)+';return loadHighwayRegistry;')(
 state,{online:navigator.onLine,cloud:{
  async loadHighwayRegistryCloud(){calls.push('registry');if(failRegistry)throw Error('offline');return data;},
  async loadHighwaySegmentsCloud({kind}){calls.push(kind);return {segments};},
  async loadHighwayImportBatchCloud(){return {batches:[{id:'fixture-audit'}]};}
 },view:'elsewhere',render(){},cloudMode:true,filterRoadnetSampleRegistry:Rules.filterRoadnetSampleRegistry,filterRoadnetSampleSegments:Rules.filterRoadnetSampleSegments});
 await loader();
 assert.deepEqual(state.registryData.routes.map(x=>x.id),['actual-route']);
 assert.deepEqual(state.registryData.sections.map(x=>x.id),['actual-section','unlinked-section']);
 assert.deepEqual(state.registryData.audit,data.audit);
 assert.equal(state.registryData.scope,'test');
 for(const key of ['pavementSegments','rowSegments'])assert.deepEqual(state[key].map(x=>x.id),['actual-ledger','unknown-reference']);
 const last=state.registryData;failRegistry=true;
 await loader(true);assert.strictEqual(state.registryData,last);
 assert.equal(routes.length,3);assert.equal(sections.length,4);assert.equal(segments.length,6);assert.equal(calls.filter(c=>c==='registry').length,2);
});
