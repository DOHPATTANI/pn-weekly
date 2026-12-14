import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/highway-rules.js';
import { selectPavementViewModel, selectRowViewModel } from '../src/highway-selectors.js';
import { createRoadnetFilterProjection } from '../src/roadnet-tab-projection.prototype.js';
import { createRoadnetLedgerReads, createRoadnetTabController } from '../src/roadnet-tab-loading.prototype.js';

const registryData = {
 routes:[{id:'r42',route_code:'0042'},{id:'r43',routeCode:'0043'}],
 sections:[{id:'s201',route_id:'r42',section_code:'0201',section_name:'นาจวก',km_start_m:1000,km_end_m:3000},
  {id:'s202',routeId:'r43',sectionCode:'0202',sectionName:'บ้านกลาง',kmStartM:1000,kmEndM:4000}]
};
const base={section_id:'s201',km_start_m:1000,km_end_m:1200};
const pav=[{...base,id:'pa',side:'left',survey_year:2568,surface_type:'AC',lanes_left:1},
 {...base,id:'pb',side:'right',surveyYear:2569,surfaceType:'Concrete'},
 {...base,id:'pc',section_id:'s202',side:'both',survey_year:2569,surface_type:'AC'},
 {...base,id:'pd',is_active:false,side:'left',survey_year:2568,surface_type:'AC'}];
const row=[{...base,id:'ra',side:'left',row_width_left_m:12,legal_reference:'ประกาศ 42'},
 {...base,id:'rb',side:'right',rowWidthRightM:8},
 {...base,id:'rc',section_id:'s202',side:'both',row_width_left_m:10,row_width_right_m:20},
 {...base,id:'rd',is_active:false,side:'left',row_width_left_m:17}];
const scopeKey='workspace:test|registry:v3';
const request = kind => ({ requested_kind: kind, requested_section_id: null, requested_survey_year: null });
const scope={scopeKey,registryScopeKey:scopeKey,ledgerScopeKey:scopeKey,registryData,ledgerRequest:request('pavement')};
const scopeFor = kind => ({ ...scope, ledgerRequest: request(kind) });

test('canonical pavement and ROW projections retain legacy counts across mixed DTO casing, survey years, Thai query, section, side and width',()=>{
 const adapt=createRoadnetFilterProjection(scopeFor);
 const suites=[
  ['pavement',pav,selectPavementViewModel,[{}, {sectionId:'s201'}, {surveyYear:'2569'}, {surveyYear:'2568',side:'left',surfaceType:'ac'}, {query:'ทล. 42'}, {query:'บ้านกลาง'}, {surveyYear:'9999'}]],
  ['row',row,selectRowViewModel,[{}, {sectionId:'s201',side:'left'}, {widthMin:'11',widthMax:'15'}, {query:'ประกาศ'}, {query:'ทล.43'}, {widthMin:'90'}]]
 ];
 for(const [kind,rows,legacy,matrix] of suites) for(const filters of matrix){
  const expected=legacy({registryData,[kind==='row'?'rowSegments':'pavementSegments']:rows,filters}).filteredSegments;
  assert.deepEqual(adapt(kind,rows,filters),expected);
 }
 assert.equal(adapt('pavement',pav,{surveyYear:'2568',side:'left',surfaceType:'AC'}).length,1);
 assert.equal(adapt('row',row,{widthMin:'90'}).length,0);
});

test('mismatched scopes and incomplete legacy registry yield unknown, and valid empty stays known zero',()=>{
 for (const invalid of [{...scope,ledgerScopeKey:'workspace:other'}, {...scope,registryScopeKey:'old'}, {...scope,registryData:{}}]) {
  assert.equal(createRoadnetFilterProjection(()=>invalid)('pavement',pav,{}),null);
 }
 assert.deepEqual(createRoadnetFilterProjection(scopeFor)('pavement',[],{}),[]);
});

test('cached rows remain visible but count is withheld until save or reconnect refresh completes successfully',async()=>{
 let resolve;
 const reads=createRoadnetLedgerReads(()=>new Promise(r=>{resolve=r;}));
 const controller=createRoadnetTabController({enabled:true,reads,filterVisible:createRoadnetFilterProjection(scopeFor)});
 const startup=controller.event('startup',{tab:'pavement'});await Promise.resolve();
 assert.equal(controller.ledger('pavement').count,null);
 resolve({segments:pav});await startup;
 assert.equal(controller.ledger('pavement',{surveyYear:2568}).count,1);
 const saved=controller.event('save',{kind:'pavement'});await Promise.resolve();
 assert.equal(controller.ledger('pavement').count,null);
 assert.deepEqual(controller.ledger('pavement').rows,pav);
 resolve({});await saved;
 assert.equal(controller.ledger('pavement').count,null);
 assert.deepEqual(controller.ledger('pavement').rows,pav);
 const reconnect=controller.event('reconnect');await Promise.resolve();
 assert.equal(controller.ledger('pavement').count,null);
 resolve({segments:[]});await reconnect;
 assert.equal(controller.ledger('pavement').count,0);
});

test('badge provenance rejects partial, missing or wrong-kind RPC reads',()=>{
 const cases = [
  undefined, {}, request('row'),
  {...request('pavement'),requested_section_id:'s201'},
  {...request('pavement'),requested_survey_year:2568},
  {...request('pavement'),requested_section_id:undefined}
 ];
 for (const ledgerRequest of cases) {
  const project=createRoadnetFilterProjection(()=>({...scope,ledgerRequest}));
  assert.equal(project('pavement',pav,{sectionId:'s201',surveyYear:2568}),null);
 }
 assert.equal(createRoadnetFilterProjection(scopeFor)('pavement',pav,{sectionId:'s201',surveyYear:2568}).length,1);
});
