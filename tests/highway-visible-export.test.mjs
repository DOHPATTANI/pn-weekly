import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegmentsCsv, buildVisibleHighwaySegmentsCsv, parseRowCsv, normalizeImportRow } from '../src/highway-import.js';

const row = {
 route_code: '0042', section_code: '0201', section_id: 'PRIVATE-UUID',
 km_start_m: 69759, km_end_m: 90000, length_m: 20241, survey_year: 2568,
 side: 'both', direction: 'PRIVATE-DIRECTION', lane: 'all', width_m: 0,
 surface_type: '=formula()', legal_reference: '@DOH-ref', row_width_left_m: 0, row_width_right_m: 20,
 row_width_m: 21, name: 'PRIVATE-NAME', note: 'PRIVATE-NOTE', sourceBatchId: 'PRIVATE-BATCH',
 geometry: { type: 'LineString', coordinates: [[101,7],[101.1,7.1]] }
};
test('read-only pavement CSV keeps chainage, zero and escaped cells; reveals no hidden or ROW fields',()=>{
 const csv = buildVisibleHighwaySegmentsCsv([row], 'pavement');
 assert.equal(csv, "\uFEFFroute_code,section_code,km_start,km_end,length_m,survey_year,lane,surface_type,width_m\r\n0042,0201,69+759,90+000,20241,2568,all,'=formula(),0\r\n");
});
test('read-only ROW CSV is limited to displayed widths and legal reference; legacy exporter stays unchanged',()=>{
 const csv = buildVisibleHighwaySegmentsCsv([row], 'row');
 assert.equal(csv, "\uFEFFroute_code,section_code,km_start,km_end,length_m,side,row_width_left_m,row_width_right_m,legal_reference,row_width_m\r\n0042,0201,69+759,90+000,20241,both,0,20,'@DOH-ref,21\r\n");
 assert.match(buildSegmentsCsv([row]),/section_id,route_code,section_code/);
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([row],'import'),/Unsupported/);
});

test('visible ROW CSV preserves total widths without expanding the private-field allowlist', () => {
 const route = {id:'private-route', route_code:'0042'};
 const section = {id:'private-section', route_id:route.id, section_code:'0201', km_start_m:0, km_end_m:1000};
 const base = {routeCode:'0042', sectionCode:'0201', kmStartM:0, kmEndM:1000, side:'both',
  id:'private-row', section_id:section.id, note:'private-note', geometry:{type:'LineString'}, original:{raw:'private-original'}};
 const widths = [{rowWidthM:40}, {row_width_m:0,row_width_left_m:0,row_width_right_m:0},
  {rowWidthLeftM:17.5,rowWidthRightM:22.5,legalReference:'กฎหมาย, เอกสาร'}, {}];
 const csv = buildVisibleHighwaySegmentsCsv(widths.map(width=>({...base,...width})), 'row');
 assert.doesNotMatch(csv,/private-|section_id|geometry|original/);
 const parsed = parseRowCsv(csv);
 assert.deepEqual(parsed.errors, []);
 assert.equal(parsed.headers.at(-1),'row_width_m');
 const results = parsed.records.map(row => {
  const {normalized:n, errors} = normalizeImportRow(row, {kind:'row', routes:[route], sections:[section]});
  assert.deepEqual(errors, []);
  return [n.row_width_m,n.row_width_left_m,n.row_width_right_m];
 });
 assert.deepEqual(results, [[40,null,null],[0,0,0],[null,17.5,22.5],[null,null,null]]);
 assert.equal(parsed.records[2].fields.legal_reference,'กฎหมาย, เอกสาร');
 assert.equal(parsed.records[0].fields.route_code,'0042');
 assert.equal(parsed.records[0].fields.section_code,'0201');
});

test('only pavement side-free export refuses legacy split rows',()=>{
 const split={...row,side:'right'};
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([split],'pavement'),/กรุณารวมข้อมูลซ้ายและขวา/);
 assert.match(buildVisibleHighwaySegmentsCsv([split],'row'),/,right,/);
});
