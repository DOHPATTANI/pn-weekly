import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegmentsCsv, buildVisibleHighwaySegmentsCsv } from '../src/highway-import.js';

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
 assert.equal(csv, "\uFEFFroute_code,section_code,km_start,km_end,length_m,side,survey_year,lane,surface_type,width_m\r\n0042,0201,69+759,90+000,20241,both,2568,all,'=formula(),0\r\n");
});
test('read-only ROW CSV is limited to displayed widths and legal reference; legacy exporter stays unchanged',()=>{
 const csv = buildVisibleHighwaySegmentsCsv([row], 'row');
 assert.equal(csv, "\uFEFFroute_code,section_code,km_start,km_end,length_m,side,row_width_left_m,row_width_right_m,legal_reference\r\n0042,0201,69+759,90+000,20241,both,0,20,'@DOH-ref\r\n");
 assert.match(buildSegmentsCsv([row]),/section_id,route_code,section_code/);
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([row],'import'),/Unsupported/);
});
