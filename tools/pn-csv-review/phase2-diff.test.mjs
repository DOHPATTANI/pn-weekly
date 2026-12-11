import test from 'node:test';
import assert from 'node:assert/strict';
import {diffPhase2Csv as diff} from './phase2-diff.mjs';
const pavement={section_id:'s',survey_year:2569,side:'left',lane:'all',km_start_m:69759,km_end_m:70000,surface_type:'AC',width_m:'11.00',geometry:{type:'LineString',coordinates:[[101,6],[101.2,6.2]]}};
const row={section_id:'s',side:'left',km_start_m:69759,km_end_m:70000,row_width_left_m:20,row_width_right_m:null,legal_reference:'เดิม',geometry:null};
const asOld=(o,id='saved')=>({...o,id,is_active:true,updated_at:'2026-12-09T00:00:00Z',geometry_revision:3});
test('numeric and JSON key ordering equiv; equal omitted',()=>{
 const r=diff('pavement',[{normalized:{...pavement,width_m:11,geometry:{coordinates:pavement.geometry.coordinates,type:'LineString'}}}],[asOld(pavement)]);
 assert.deepEqual(r.counts,{equal:1,new:0,changed:0,blocked:0});assert.deepEqual(r.actionable,[]);
});
test('width edit only, preserves unseen geometry for legacy updater',()=>{
 const {actionable:[r]}=diff('pavement',[{normalized:{...pavement,width_m:'12.50',geometry:null},providedFields:['width_m']}],[asOld(pavement)]);
 assert.deepEqual(r.changes,[{field:'width_m',old:11,new:12.5}]);
 assert.deepEqual(r.normalized.geometry,pavement.geometry);
 assert.equal(r.expected.geometry_revision,3);
});
test('absent/implicit blank vs explicitly null vs ambiguous blank',()=>{
 assert.equal(diff('row',[{normalized:{...row,legal_reference:''}}],[asOld(row)]).counts.equal,1);
 const r=diff('row',[{normalized:{...row,legal_reference:null},providedFields:['legal_reference']}],[asOld(row)]);
 assert.deepEqual(r.actionable[0].changes,[{field:'legal_reference',old:'เดิม',new:null}]);
 assert.equal(diff('row',[{normalized:{...row,legal_reference:''},providedFields:['legal_reference']}],[asOld(row)]).errors[0].code,'ambiguous_blank:legal_reference');
});
test('new same section different year or disjoint half-open adjacent',()=>{
 const r=diff('pavement',[{normalized:{...pavement,km_start_m:70000,km_end_m:71000}},{normalized:{...pavement,survey_year:2570}}],[asOld(pavement)]);
 assert.equal(r.counts.new,2);
});
test('exact left plus existing both blocked, all vs lane overlap blocked',()=>{
 const r=diff('pavement',[{normalized:pavement}],[asOld(pavement),asOld({...pavement,side:'both'},'another')]);
 assert.equal(r.errors[0].code,'existing_nonexact_overlap');
 const r2=diff('pavement',[{normalized:{...pavement,lane:'2'}}],[asOld(pavement)]);
 assert.equal(r2.errors[0].code,'existing_nonexact_overlap');
});
test('incoming duplicate or partial overlap fails entire batch',()=>{
 const r=diff('row',[{normalized:row},{normalized:{...row,side:'both',km_start_m:69800}}],[]);
 assert.equal(r.errors[0].code,'incoming_overlap_or_duplicate');assert.deepEqual(r.actionable,[]);
});
test('multiple exact identities, imperfect snapshot, decimal excess rejected',()=>{
 assert.equal(diff('row',[{normalized:row}],[asOld(row),asOld(row,'dupe')]).errors[0].code,'multiple_existing_matches');
 const slim=asOld(pavement);delete slim.geometry;
 assert.equal(diff('pavement',[{normalized:pavement}],[slim]).errors[0].code,'incomplete_snapshot:geometry');
 assert.equal(diff('pavement',[{normalized:{...pavement,width_m:'11.001'}}],[]).errors[0].code,'bad_numeric:width_m');
});
test('new changes include known metadata and preserve numeric zero as distinct from null',()=>{
 const r=diff('row',[{normalized:{...row,row_width_left_m:0}}],[]);
 assert.deepEqual(r.actionable[0].changes[0],{field:'row_width_left_m',old:null,new:0});
});
