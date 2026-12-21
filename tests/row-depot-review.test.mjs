import test from 'node:test';
import assert from 'node:assert/strict';
import {buildVisibleHighwaySegmentsCsv,normalizeImportBatch,parseRowCsv,planRowDepotReviewCsv} from '../src/highway-import.js';

const routes=[{id:'r42',route_code:'0042'},{id:'r4157',route_code:'4157'}];
const sections=[
 {id:'s1',route_id:'r42',section_code:'0201',km_start_m:69000,km_end_m:80000,depot_id:'K'},
 {id:'s2',route_id:'r4157',section_code:'0101',km_start_m:0,km_end_m:2185,depot_id:'N'},
 {id:'s3',route_id:'r4157',section_code:'0101',km_start_m:5385,km_end_m:10500,depot_id:'N'}
];
const stamp='2026-12-21T14:00:00.000007+07:00', opaque='a'.repeat(64);
const segment=(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m,more={})=>({
 id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m,updated_at:stamp,...more
});
const segments=[
 segment('a','s1','69759.25','69811.00',null,'19.15',{row_edit_version_v1:opaque}),
 segment('b','s1',70000,71000,'13.4','5.00'),
 segment('c','s3',6000,7000,7,4),
 segment('d','s2',0,500,3,4)
];
const header='route_code,section_code,km_start,km_end,row_width_left_m,row_width_right_m';
const context={routes,sections,segments};
function review(text,opts={}){
 const rows=normalizeImportBatch(parseRowCsv(text),{routes,sections,rowCsvAggregate:true});
 return planRowDepotReviewCsv(rows,{...context,...opts});
}
test('ROW comparison is exact by official section/depot and decimal station; zero replaces unknown and blanks preserve stored sides',()=>{
 const csv=header+'\n42,201,69+759.25,69+811,0,\n0042,0201,70+000,71+000,13.400,5.0\n4157,101,6+000,7+000,8,\n';
 const original=structuredClone(context);
 const out=review(csv,{depotId:'K'});
 assert.deepEqual(context,original);
 assert.deepEqual(out.reviewRows.map(r=>r.status),['changed','unchanged','conflict']);
 assert.equal(out.reviewRows[0].section_id,'s1');
 assert.match(out.reviewRows[2].reason,/นอกหมวด/);
 assert.deepEqual(out.reviewRows[0].changes,[{field:'row_width_left_m',before:null,after:0}]);
 assert.deepEqual(out.rows[0].normalized,{section_id:'s1',km_start_m:69759.25,km_end_m:69811,row_width_left_m:0});
 assert.deepEqual(out.rows[0].expected,{id:'a',updated_at:stamp,row_edit_version_v1:opaque});
 const mixed=review(csv);
 assert.deepEqual(mixed.rows.map(row=>row.expected.id),['a','c']);
});

test('ROW review skips unchanged exported widths and compares exact SQL numeric(8,2) rounding without writing totals or zeros for unknown',()=>{
 const rows=segments.slice(0,2).map(r=>({...r,route_code:'0042',section_code:'0201'}));
 const csv=buildVisibleHighwaySegmentsCsv(rows,'row');
 const noOp=review(csv);
 assert.deepEqual(noOp.rows,[]);
 assert.deepEqual(noOp.reviewRows.map(r=>r.status),['unchanged','unchanged']);
 const same=review(header+'\n0042,0201,70+000,71+000,13.404,\n');
 assert.equal(same.reviewRows[0].status,'unchanged');
 const different=review(header+'\n0042,0201,70+000,71+000,13.405,\n');
 assert.deepEqual(different.rows[0].normalized,{section_id:'s1',km_start_m:70000,km_end_m:71000,row_width_left_m:13.41});
 const risky=review(header+'\n0042,0201,70+000,71+000,999999.995,\n');
 assert.equal(risky.reviewRows[0].status,'conflict');
 assert.deepEqual(risky.rows,[]);
});

test('ROW preview keeps all sides of duplicates, overlaps, invalid exact identifiers and unmatched records out of writes',()=>{
 const duplicate=review(header+'\n0042,0201,70+000,71+000,16,\n42,201,70+000,71+000,18,\n');
 assert.deepEqual(duplicate.reviewRows.map(r=>r.status),['conflict','conflict']);
 assert.deepEqual(duplicate.rows,[]);
 const overlap=review(header+'\n0042,0201,70+000,71+000,16,\n42,201,70+500,71+500,18,\n');
 assert.deepEqual(overlap.reviewRows.map(r=>r.reason),Array(2).fill('ช่วง กม. ทับซ้อนกับแถวอื่นในไฟล์'));
 assert.deepEqual(overlap.rows,[]);
 const prior='0042,0201,70+000,71+000,16,';
 for(const additional of [
   [segment('dup','s1',70000,71000,5,6)],
   [segment('overlap','s1',70500,72000,5,6)],
   [{...segments[1],side:'left'}]
 ]){
  const result=review(header+'\n'+prior,{segments:additional[0].side?additional:[...segments,...additional]});
  assert.equal(result.reviewRows[0].status,'conflict');assert.deepEqual(result.rows,[]);
 }
 const noMatch=review(header+'\n0042,0201,72+000,73+000,18,\n4157,0101,2+000,6+000,14,\n0042,0201,82+000,83+000,18,\n');
 assert.deepEqual(noMatch.reviewRows.map(r=>r.status),['conflict','conflict','conflict']);
 assert.deepEqual(noMatch.rows,[]);
 assert.match(noMatch.reviewRows[0].reason,/ไม่นำเข้าเป็นรายการใหม่/);
});

test('ROW Changed preview requires authoritative persisted identity and valid version',()=>{
 const csv=header+'\n0042,0201,69+759.25,69+811,0,\n';
 for(const override of [{id:''},{updated_at:'not a timestamp'},{row_edit_version_v1:'invalid'}]){
  const result=review(csv,{segments:[{...segments[0],...override}]});
  assert.equal(result.reviewRows[0].status,'conflict');
  assert.equal(result.rows.length,0);
 }
});
