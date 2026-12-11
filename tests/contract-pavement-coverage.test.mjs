import test from 'node:test';
import assert from 'node:assert/strict';
import { contractPavementCoverage as coverage } from '../src/contract-pavement-coverage.js';
const s={workspaceId:'w',sectionId:'0201',kmStartM:100,kmEndM:350,direction:'LT+RT',surveyYear:2026};
const row=(id,side,lane,a,b,geometry=null)=>({id,workspace_id:'w',section_id:'0201',survey_year:2026,is_active:true,side,lane,km_start_m:a,km_end_m:b,surface_type:'AC',geometry});
test('clips to contract, separates sides, and deduplicates overlapping lane records',()=>{
 const r=coverage(s,[row('a','left','L1',40,250),row('b','left','L1',180,400),row('c','left','L2',100,350),row('d','right','R1',100,200),row('e','left','L3',351,510)]);
 assert.equal(r.contractLengthM,250);
 assert.deepEqual(r.sides.map(x=>[x.side,x.actualCoveredM,x.equivalentTwoLaneM]),[['left',250,250],['right',100,50]]);
});
test('left contract does not consume right or treat shared inventory as surveyed geometry',()=>{
 const r=coverage({...s,direction:'LT'},[row('x','right','R1',100,350),row('shared','both','1',100,350)]);
 assert.deepEqual(r.sides,[{side:'left',records:[],actualCoveredM:null,equivalentTwoLaneM:null}]);
 assert.equal(r.shared[0].mapSource,'reference-only');
});
test('fails closed for ambiguous direction, tenant, section and survey year',()=>{
 assert.throws(()=>coverage({...s,direction:''},[]),/ระบุ/);
 const a=row('a','left','L1',40,250);
 for(const v of [{workspace_id:'wrong'},{section_id:'0202'},{survey_year:2025},{is_active:false}])
  assert.throws(()=>coverage(s,[{...a,...v}]),/ขอบเขต/);
});
