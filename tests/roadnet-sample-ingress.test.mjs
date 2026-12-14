import assert from 'node:assert/strict';
import test from 'node:test';
import * as Rules from '../src/highway-rules.js';

import { createHighwayController } from '../src/highway-controller.js';

for(const fixtureRowReads of [false,true])test('Roadnet keeps real data and removes explicitly marked samples and their known dependents ('+
 (fixtureRowReads?'deferred fixture':'eager default')+')',async()=>{
 const routes=[{id:'actual-route',name:'QA label is not used to identify a sample'},{id:'actual-route',isReadOnlySample:true},
  {id:'sample-route',source_system:'synthetic_phase1_sample'}];
 const sections=[{id:'actual-section',route_id:'actual-route'},{id:'sample-section',route_id:'sample-route'},
  {id:'tagged-section',route_id:'actual-route',sourceSystem:'synthetic_phase1_sample'},{id:'unlinked-section',route_id:'unknown'}];
 const segments=[{id:'actual-ledger',section_id:'actual-section'},{id:'sample-dependent',sectionId:'sample-section'},
  {id:'sample-section-dependent',section_id:'tagged-section'},{id:'sample-via-route',routeId:'sample-route'},
  {id:'legacy-explicit',source_system:'synthetic_phase2_sample'},{id:'unknown-reference',sectionId:'unknown'}];
 const data={routes,sections,audit:[{id:'real-history'}],scope:'test'};
 const config=Object.freeze({url:'https://fixture.supabase.co',key:'fixture-only'});
 const calls=[];let failRegistry=false;
 const host={online:true,cloud:{
  config:()=>config,
  async loadHighwayRegistryCloud(){calls.push('registry');if(failRegistry)throw Error('offline');return data;},
  async loadHighwaySegmentsCloud({kind}){calls.push(kind);return fixtureRowReads?{kind,section_id:null,segments}:{segments};},
  async loadHighwayImportBatchCloud(){calls.push('history');return {batches:[{id:'fixture-audit'}]};}
 },view:'elsewhere',render(){},cloudMode:true,DEFAULT_HIGHWAY_CONFIG:Rules.DEFAULT_HIGHWAY_CONFIG,
  filterRoadnetSampleRegistry:Rules.filterRoadnetSampleRegistry,filterRoadnetSampleSegments:Rules.filterRoadnetSampleSegments};
 // Exercise real controller closures in both modes. Opening ROW ensures the
 // fixture reads both ledgers instead of just testing its cold skip branch.
 const controller=fixtureRowReads?createHighwayController(host,{fixtureRowReads:true}):createHighwayController(host);
 const state=controller.highwayState;
 state.tab='row';
 await controller.loadHighwayRegistry();
 assert.equal(state.error,'');
 assert.deepEqual(state.registryData.routes.map(x=>x.id),['actual-route']);
 assert.deepEqual(state.registryData.sections.map(x=>x.id),['actual-section','unlinked-section']);
 assert.deepEqual(state.registryData.audit,data.audit);
 assert.equal(state.registryData.scope,'test');
 for(const key of ['pavementSegments','rowSegments'])assert.deepEqual(state[key].map(x=>x.id),['actual-ledger','unknown-reference']);
 assert.deepEqual(state.importState.batches,[{id:'fixture-audit'}]);
 assert.equal(controller.rowStatus(),fixtureRowReads?'ready':null);
 const last=state.registryData,ledgers=structuredClone([state.pavementSegments,state.rowSegments]);
 failRegistry=true;
 await controller.loadHighwayRegistry(true);
 assert.match(state.error,/offline/);
 assert.strictEqual(state.registryData,last);
 assert.deepEqual([state.pavementSegments,state.rowSegments],ledgers);
 assert.equal(routes.length,3);assert.equal(sections.length,4);assert.equal(segments.length,6);
 assert.equal(calls.filter(c=>c==='registry').length,2);
 assert.equal(calls[0],'registry');assert.equal(calls.at(-1),'registry');
 assert.deepEqual(calls.slice(1,-1).sort(),['history','pavement','row']);
});
