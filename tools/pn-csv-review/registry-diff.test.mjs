import assert from 'node:assert/strict';
import test from 'node:test';
import {planPnRegistryCsv} from './registry-diff.mjs';
import {parseRegistryCsv} from '../../src/highway-import.js';

const fixture={sourceIndex:1,route_code:'9787',section_code:'0031',section_name:'ต้นทาง - ปลายทางทดสอบ',km_start_m:1001,km_end_m:1999,district_name:'แขวงตัวอย่าง',district_code:'0001',depot_name:'หมวดตัวอย่าง',depot_code:'0002',errors:[]};
const route={networkOwnerCode:'DOH',routeCode:'9787',id:'test-route',officialName:'ชื่อทางการในฐานจำลอง',isActive:true};
const section={id:'test-section',routeId:'test-route',sectionCode:'31',kmStartM:1001,kmEndM:1999,sectionName:'ต้นทาง – ปลายทางทดสอบ',districtCode:'1',subdistrictCode:'หมวดตัวอย่าง',isActive:true,kmDirectionStatus:'ascending',referenceGeom:{type:'LineString'},validFrom:null,sourceUpdatedAt:'2025-01-01'};
const make=(records=[fixture],routes=[route],sections=[section])=>planPnRegistryCsv({records,errors:[]},{routes,sections});

test('parses exact synthetic 12-header Roadnet3-style CSV and proposes only additions',()=>{
 const csv='\ufeffDistrict Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark\r\n0001,แขวงตัวอย่าง,9787,0031,0002,หมวดตัวอย่าง,"ต้นทาง - ปลายทางทดสอบ",1+001,1+999,0.998,,,\r\n0001,แขวงตัวอย่าง,9787,0031,0002,หมวดตัวอย่าง,"ต้นทาง - ปลายทางทดสอบ",2+001,2+999,0.998,,,';
 const parsed=parseRegistryCsv(csv);
 assert.equal(Object.keys(parsed.columns).length,12);
 const plan=planPnRegistryCsv(parsed,{routes:[],sections:[]});
 assert.deepEqual(plan.counts,{added:2,changed:0,unchanged:0,protected:0,conflict:0});
 assert.equal(plan.newRoutes.length,1);
 assert.equal(plan.rows[0].values.section_code,'0031');
 assert.equal(plan.canApply,true);
});
test('equal input does not produce updates, including equivalent whitespace, labels and numeric codes',()=>{
 const plan=make();
 assert.equal(plan.counts.unchanged,1);
 assert.deepEqual(plan.rows[0].values,{});
 assert.equal(plan.canApply,false);
});
test('Thai diff supplies old and new values, never geometry, direction, optional omitted values or audit dates',()=>{
 const plan=make([{...fixture,section_name:'ชื่อใหม่',district_name:'แขวงใหม่',district_code:'0003',depot_name:'',depot_code:'',proclaim_date:'2026-03-01'}]);
 assert.equal(plan.canApply,true);
 assert.deepEqual(plan.rows[0].values,{section_name:'ชื่อใหม่',district_code:'0003',valid_from:'2026-03-01'});
 assert.deepEqual(plan.rows[0].expected,{section_name:'ต้นทาง – ปลายทางทดสอบ',district_code:'1',valid_from:null});
 assert.deepEqual(plan.rows[0].changes.map(x=>[x.label,x.oldValue,x.newValue]),[
  ['ชื่อตอนควบคุม','ต้นทาง – ปลายทางทดสอบ','ชื่อใหม่'],['แขวงทางหลวง','1','0003'],['วันที่ประกาศ',null,'2026-03-01']
 ]);
});
test('rejects overlapping, duplicate, incomplete or ambiguous authoritative entries',()=>{
 const {districtCode,...unknown}=section;
 const scenarios=[
  make([{...fixture,km_start_m:1002}]),make([fixture,fixture]),
  make([fixture],[route,{...route,id:'test-route2'}]),make([fixture],[route],[section,{...section,id:'test-section2'}]),
  make([{...fixture,proclaim_date:'2026-02-29'}]),make([fixture],[route],[unknown]),
 ];
 for(const plan of scenarios){assert(plan.counts.conflict>=1);assert.equal(plan.canApply,false);}
});
test('inactive rows and routes are protected; another network owner is separate',()=>{
 assert.equal(make([fixture],[{...route,isActive:false}],[]).counts.protected,1);
 assert.equal(make([{...fixture,section_name:'อื่น'}],[route],[{...section,isActive:false}]).counts.protected,1);
 assert.equal(make([fixture],[{...route,networkOwnerCode:'RURAL'}]).counts.added,1);
});
test('adjacent windows add without modifying old fields',()=>{
 const plan=make([{...fixture,km_start_m:1999,km_end_m:2999}]);
 assert.equal(plan.counts.added,1);
 assert.deepEqual(plan.rows[0].values,{section_code:'0031',km_start_m:1999,km_end_m:2999,section_name:'ต้นทาง - ปลายทางทดสอบ',district_code:'แขวงตัวอย่าง',subdistrict_code:'หมวดตัวอย่าง'});
});
