import test from 'node:test';
import assert from 'node:assert/strict';
import {pnPavementChoices} from '../src/pavement-roadnet-dialog.js';
const rows=[
 {road_type:'ทางหลัก',road_form:'แบบแบ่งทิศ',median_type:'เกาะกลางแบบสี',province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'บางเขา',surface_type:'Conc.',lane_details:[{lane:'L1',surface_type:'AC.',shoulder_type:'ลาดยาง'}]},
 {roadType:'อีกประเภท',roadForm:'แบบไม่แบ่งทิศ',medianType:'ไม่มีเกาะกลาง',provinceName:'ปัตตานี',amphoeName:'โคกโพธิ์',tambonName:'นาเกตุ'},
 {is_active:false,road_type:'ไม่ใช้งาน',province_name:'ไม่ใช้งาน',tambon_name:'ไม่ใช้งาน'}
];
test('uses separate existing road types, forms and medians; excludes inactive and blank data',()=>{
 assert.deepEqual(pnPavementChoices(rows,'road_type'),['ทางหลัก','อีกประเภท']);
 assert.deepEqual(pnPavementChoices(rows,'road_form'),['แบบแบ่งทิศ','แบบไม่แบ่งทิศ']);
 assert.deepEqual(pnPavementChoices(rows,'median_type'),['เกาะกลางแบบสี','ไม่มีเกาะกลาง']);
});
test('area choices stay inside selected province and district',()=>{
 assert.deepEqual(pnPavementChoices(rows,'province_name'),['ปัตตานี']);
 assert.deepEqual(pnPavementChoices(rows,'amphoe_name',{province_name:'ปัตตานี'}),['หนองจิก','โคกโพธิ์']);
 assert.deepEqual(pnPavementChoices(rows,'tambon_name',{province_name:'ปัตตานี',amphoe_name:'หนองจิก'}),['บางเขา']);
 assert.deepEqual(pnPavementChoices(rows,'tambon_name',{amphoe_name:'หนองจิก'}),[]);
});
test('per-lane explicit surface and shoulder options do not populate unknown lanes',()=>{
 assert.deepEqual(pnPavementChoices(rows,'lane_surface'),['AC.','CONC.']);
 assert.deepEqual(pnPavementChoices(rows,'surface_type'),['AC.','CONC.']);
 assert.deepEqual(pnPavementChoices(rows,'shoulder_type'),['ลาดยาง']);
 assert.equal(pnPavementChoices(rows,'lanes_left').length,17);
});
