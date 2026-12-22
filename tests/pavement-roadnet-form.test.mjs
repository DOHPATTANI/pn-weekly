import test from 'node:test';
import assert from 'node:assert/strict';
import {pnValidatePavementForm as validate,pnPavementDistances as distances,pnPavementLaneKeys as laneKeys} from '../src/pavement-roadnet-form.js';
const section={km_start_m:69759,km_end_m:90000};
const body={km_start_m:'89+919',km_end_m:'90+000',lanes_left:'2',lanes_right:'2',surface_type:'AC.',province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'บางเขา',lane_details:[{lane:'L1',surface_type:'Conc.'},{lane:'R1',surface_type:'AC.'}]};
test('calculates two distances using rounded equivalent-lane kilometres',()=>{
 for(const [from,to,l,r,d,e] of [['10+000','11+320',1,1,1.32,1.32],['20+120','20+370',4,4,.25,1],['70+100','70+181',2,2,.081,.162]])assert.deepEqual(distances(from,to,l,r),{distanceKm:d,twoLaneDistanceKm:e});
 assert.deepEqual(distances('89+919','90+000','',2),{distanceKm:.081,twoLaneDistanceKm:null});
 assert.deepEqual(distances('89+919','90+000',1,0),{distanceKm:.081,twoLaneDistanceKm:.041});
});
test('passes distinct left/right lane and optional shoulder values without guessing',()=>{
 const x=validate(body,section); assert.equal(Object.hasOwn(x,'survey_year'),false);
 assert.deepEqual(x.lane_details,[{lane:'L1',surface_type:'Conc.',shoulder_type:null},{lane:'L2',surface_type:null,shoulder_type:null},{lane:'R1',surface_type:'AC.',shoulder_type:null},{lane:'R2',surface_type:null,shoulder_type:null}]);
 assert.equal(x.median_width_m,null); assert.equal(x.km_start_m,89919);assert.deepEqual(laneKeys(0,1),['R1']);
});
test('rejects out-of-bounds, bad scope values, forged derived fields and lane mismatch',()=>{
 for(const change of [{km_end_m:'90+001'},{km_start_m:'90+000'},{lanes_left:'',lanes_right:'0'},{lanes_left:0,lanes_right:0},{surface_type:''},{amphoe_name:null},{width_m:0},{distance_km:99},{lane_details:[{lane:'L3'}]},{lane_details:[{lane:'L2'},{lane:'L2'}]}])
  assert.throws(()=>validate({...body,...change},section));
 assert.equal(validate({...body,median_width_m:0},section).median_width_m,0);
 assert.throws(()=>validate({...body,survey_year:'retired field'},section),/ไม่รองรับ/);
});
