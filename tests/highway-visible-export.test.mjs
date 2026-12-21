import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSegmentsCsv, buildVisibleHighwaySegmentsCsv, parseRowCsv, normalizeImportBatch, normalizeImportRow } from '../src/highway-import.js';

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
test('read-only ROW CSV is limited to displayed widths and omits legal reference; legacy exporter stays unchanged',()=>{
 const csv = buildVisibleHighwaySegmentsCsv([row], 'row');
 assert.equal(csv, "\uFEFFroute_code,section_code,km_start,km_end,distance_km,row_width_m,row_width_left_m,row_width_right_m\r\n0042,0201,69+759,90+000,20.241,20,0,20\r\n");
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
 assert.equal(parsed.headers.at(-1),'row_width_right_m');
 const results = parsed.records.map(row => {
  const {normalized:n, errors} = normalizeImportRow(row, {kind:'row', routes:[route], sections:[section]});
  assert.deepEqual(errors, []);
  return [n.row_width_m,n.row_width_left_m,n.row_width_right_m];
 });
 assert.deepEqual(results, [[40,null,null],[0,0,0],[40,17.5,22.5],[null,null,null]]);
 assert.equal(parsed.records[2].fields.legal_reference,undefined);
 assert.equal(parsed.records[0].fields.route_code,'0042');
 assert.equal(parsed.records[0].fields.section_code,'0201');
});

test('both pavement and ROW side-free export refuses legacy split rows',()=>{
 const split={...row,side:'right'};
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([split],'pavement'),/กรุณารวมข้อมูลซ้ายและขวา/);
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([split],'row'),/แยกฝั่ง/);
});
test('ROW CSV aggregate reads exact A–H plus unambiguous legacy, and rejects stale derived claims',()=>{
 const context={rowCsvAggregate:true,routes:[{id:'r',route_code:'0042'}],sections:[{id:'s',route_id:'r',section_code:'0201',km_start_m:0,km_end_m:2000}]};
 const input=(extra,value)=>normalizeImportBatch(parseRowCsv('route_code,section_code,km_start,km_end,row_width_left_m,row_width_right_m'+extra+'\n0042,0201,0+100,0+400,0,8'+value),context)[0];
 for(const [extra,value] of [['',''],[',side,length_m',',both,300'],[',side,distance_km,row_width_m',',,0.300,8']]){
  const result=input(extra,value);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.normalized.row_width_left_m,0);
  assert.equal(result.normalized.row_width_right_m,8);
  assert.equal(result.normalized.length_m,300);
  for(const field of ['side','direction','legal_reference','row_width_m','distance_km','geometry'])assert.ok(!(field in result.normalized));
 }
 for(const [extra,value,error] of [
  [',side',',left','row_csv_split_side'],[',side,direction',',both,right','row_csv_split_side'],
  [',legal_reference',',historic','row_csv_legacy_legal'],[',length_m',',0.300','row_csv_distance_conflict'],
  [',distance_km',',300','row_csv_distance_conflict'],[',row_width_m',',17','row_csv_total_conflict']
 ]){
  const result=input(extra,value);
  assert.equal(result.normalized,null);
  assert.ok(result.errors.includes(error));
 }
 assert.throws(()=>buildVisibleHighwaySegmentsCsv([{...row,side:'left'}],'row'),/แยกฝั่ง/);
});

test('ROW fractional chainage preserves centimetres through its checked CSV and export only',async()=>{
 const {pnRowChainage,selectRowViewModel,parseKmMetresStrict,buildSegmentsGeoJson}=await import('../roadnet.js');
 const route={id:'decimal-route',route_code:'0042'};
 const section={id:'decimal-section',route_id:route.id,section_code:'0201',km_start_m:69000,km_end_m:71000};
 const context={rowCsvAggregate:true,routes:[route],sections:[section]};
 const header='route_code,section_code,km_start,km_end,distance_km,row_width_left_m,row_width_right_m';
 const source=header+'\n0042,0201,69+999.99,70+000.02,0.00003,8,9';
 const n=normalizeImportBatch(parseRowCsv(source),context)[0];
 assert.deepEqual(n.errors,[]);
 assert.deepEqual([n.normalized.km_start_m,n.normalized.km_end_m,n.normalized.length_m],[69999.99,70000.02,.03]);
 const exported=buildVisibleHighwaySegmentsCsv([n.normalized],'row');
 assert.match(exported,/69\+999\.99,70\+000\.02,0\.00003,17,8,9/);
 assert.deepEqual(normalizeImportBatch(parseRowCsv(exported),context)[0].normalized,n.normalized);
 const {properties}=buildSegmentsGeoJson([n.normalized],{rowDecimal:true}).features[0];
 assert.equal(properties.km_start,'69+999.99');assert.equal(properties.length_m,.03);
 const vm=selectRowViewModel({registryData:{routes:[route],sections:[section]},rowSegments:[{...n.normalized,id:'dec-row'}]});
 assert.deepEqual([vm.filteredSegments[0].kmStartLabel,vm.filteredSegments[0].kmEndLabel,vm.filteredSegments[0].lengthKm],['69+999.99','70+000.02',.00003]);
 assert.equal(pnRowChainage.parse('69+999.999'),null);
 assert.equal(pnRowChainage.parse('69+1000.00'),null);
 assert.equal(pnRowChainage.parse('71e3'),null);
 assert.equal(parseKmMetresStrict('69+999.99'),null);
 assert.ok(normalizeImportBatch(parseRowCsv(source),{...context,rowCsvAggregate:false})[0].errors.includes('km_start_invalid'));
 assert.ok(normalizeImportBatch(parseRowCsv(source.replace('0.00003','0.00004')),context)[0].errors.includes('row_csv_distance_conflict'));
});
