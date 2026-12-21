import assert from 'node:assert/strict';
import test from 'node:test';
import {buildVisibleHighwayRegistryCsv} from '../src/highway-import.js';
import {planControlSectionCsvReview as plan} from '../roadnet.js';

const timestamp='2026-12-21T10:00:00.001002Z';
const route={id:'qa-4157',route_code:'4157',official_name:'ชื่อสายทาง ไม่ใช่ชื่อตอน',is_active:true};
const local={id:'qa-42',route_code:'0042',official_name:'สายทางสังเคราะห์',is_active:true};
const a={id:'qa-piece-a',route_id:route.id,section_code:'0101',section_name:'กาน้ำ “หนึ่ง”, ปัตตานี',km_start_m:0,km_end_m:2185,
 depot_id:'qa-nong',is_active:true,updated_at:timestamp,origin_name:'ไม่อยู่ใน CSV',destination_name:'ห้ามเขียนทับ',
 reference_geom:{type:'LineString',coordinates:[[101,6],[101.03,6.4]]}};
const b={...a,id:'qa-piece-b',section_name:'ชื่อตอนเดิมที่สอง',km_start_m:5385,km_end_m:10500,depot_id:'qa-other'};
const c={...a,id:'qa-42-c',route_id:local.id,section_code:'0201',section_name:'=ชื่อตอนไม่ใช่สูตร',km_start_m:2000,km_end_m:2900,depot_id:null};
const reg={routes:[route,local],sections:[a,b,c],depot_assignment_v1:true,depots:[{id:'qa-nong'},{id:'qa-other'}]};
const exported=sections=>buildVisibleHighwayRegistryCsv(reg.routes,sections).csv;
const hdr='Road No.,CS No.,Description,Start,End,Length\r\n';
const file=(...rows)=>hdr+rows.join('\r\n');
const status=r=>r.reviewRows.map(x=>x.status);
const codes=r=>r.reviewRows.map(x=>x.code);

test('actual exchange export reimports as unchanged; route-only editable values are not present',()=>{
 const out=buildVisibleHighwayRegistryCsv(reg.routes,reg.sections);
 assert.equal(out.count,3);
 assert.equal(out.csv.replace(/^\uFEFF/,'').split('\r\n')[0],hdr.trimEnd());
 assert.ok(!out.csv.includes(route.official_name));
 assert.equal(buildVisibleHighwayRegistryCsv([route],[]).count,0,'routes with no section have no rows');
 const fixture=structuredClone(reg);
 const result=plan(out.csv,fixture);
 assert.deepEqual(result.fileErrors,[]);
 assert.deepEqual(status(result),['unchanged','unchanged','unchanged']);
 assert.deepEqual(result.rows,[]);
 assert.deepEqual(result.reviewRows.map(r=>r.section_id),[a.id,b.id,c.id]);
 assert.deepEqual(fixture,reg);
});

test('4157 repeated codes match exact piece, preserving the original reviewed name and targeting only Description',()=>{
 const input=exported([a,{...b,section_name:'ชื่อตอน  ใหม่, "ตามไฟล์"'}]);
 const got=plan(input,reg);
 assert.deepEqual(status(got),['unchanged','changed']);
 const expected={section_id:b.id,route_id:route.id,route_code:'4157',section_code:'0101',
  km_start_m:5385,km_end_m:10500,depot_id:b.depot_id,updated_at:timestamp,section_name:b.section_name};
 assert.deepEqual(got.rows,[{row_no:3,expected,patch:{section_name:'ชื่อตอน  ใหม่, "ตามไฟล์"'}}]);
 assert.deepEqual(got.reviewRows[1].changes,[{field:'section_name',label:'ชื่อตอนควบคุม',before:b.section_name,after:'ชื่อตอน  ใหม่, "ตามไฟล์"'}]);
});

test('blank Description and Length are no-ops; normalized numeric codes match but canonical zeros remain',()=>{
 const got=plan(file('4157,101,,0+000,2+185,','42,201,ชื่อใหม่,2+000,2+900,0.9'),reg);
 assert.deepEqual(status(got),['unchanged','changed']);
 assert.equal(got.rows[0].expected.route_code,'0042');
 assert.equal(got.rows[0].expected.section_code,'0201');
 assert.equal(got.rows[0].patch.section_name,'ชื่อใหม่');
});

test('optional selected depot allows only those exact sections, independent of route-wide assignment',()=>{
 const input=file('4157,0101,ใหม่ ก,0+000,2+185,2.185','4157,0101,ใหม่ ข,5+385,10+500,5.115','0042,0201,ใหม่ ค,2+000,2+900,0.9');
 const scoped=plan(input,reg,{depotId:'qa-nong'});
 assert.deepEqual(status(scoped),['changed','conflict','conflict']);
 assert.deepEqual(codes(scoped),[undefined,'wrong_depot','wrong_depot']);
 assert.deepEqual(scoped.rows.map(r=>r.expected.section_id),[a.id]);
 assert.deepEqual(plan(input,reg,{depotId:'unassigned'}).rows.map(r=>r.expected.section_id),[c.id]);
 assert.deepEqual(plan(input,reg,{depotId:'missing'}).fileErrors.map(r=>r.code),['depot_unavailable']);
 assert.deepEqual(plan(input,{...reg,depot_assignment_v1:false},{depotId:'qa-nong'}).fileErrors.map(r=>r.code),['depot_unavailable']);
});

test('altered or missing bounds/code, fabricated segments, and inconsistent calculated length cannot be written',()=>{
 const bad=plan(file('4157,0101,แก้ช่วง,0+001,2+185,2.184','0042,0201,ไม่มีต้น,,2+900,',
  '4157,1999,ไม่พบ,11+000,12+000,1','9999,0101,ไม่พบ,11+000,12+000,1',
  '4157,0101,ความยาวผิด,5+385,10+500,88.000'),reg);
 assert.deepEqual(codes(bad),['station_mismatch','missing_identity','section_not_found','route_not_unique','length_mismatch']);
 assert.deepEqual(bad.rows,[]);
});

test('duplicate imported keys and ambiguous active snapshots hold every affected entry',()=>{
 const duplicate=plan(file('0042,0201,ชื่อหนึ่ง,2+000,2+900,0.9','42,201,,2+000,2+900,0.900'),reg);
 assert.deepEqual(codes(duplicate),['duplicate_identity','duplicate_identity']);
 assert.deepEqual(duplicate.rows,[]);
 const input=file('4157,0101,ใหม่,0+000,2+185,2.185');
 assert.deepEqual(codes(plan(input,{...reg,routes:[...reg.routes,{...route,id:'duplicate-route'}]})),['route_not_unique']);
 assert.deepEqual(codes(plan(input,{...reg,sections:[...reg.sections,{...a,id:'duplicate-section'}]})),['section_ambiguous']);
 assert.deepEqual(codes(plan(input,{...reg,sections:[{...a,is_active:false},b]})),['station_mismatch']);
 assert.deepEqual(codes(plan(input,{...reg,sections:[{...a,updated_at:''},b]})),['missing_revision']);
});

test('reject forged field columns and malformed filenames are not an input to the planner',()=>{
 assert.deepEqual(plan(hdr.replace('Length','Length,reference_geom')+'4157,0101,ใหม่,0+000,2+185,2.185,{}',reg).fileErrors.map(x=>x.code),['unexpected_headers']);
 assert.deepEqual(plan(hdr.replace('Length','Start')+'4157,0101,ใหม่,0+000,2+185,2.185',reg).fileErrors.map(x=>x.code),['unexpected_headers']);
 assert.deepEqual(plan(hdr+'4157,0101,"ไม่ปิด,0+000,2+185,2.185',reg).fileErrors.map(x=>x.code),['invalid_csv']);
 assert.deepEqual(codes(plan(file('4157,0101,ฟิลด์เกิน,0+000,2+185,2.185,unexpected'),reg)),['invalid_column_count']);
 const quoted='4157,0101,"สอง\nบรรทัด",0+000,2+185,2.185';
 assert.deepEqual(codes(plan(file(quoted),reg)),['invalid_name']);
});
