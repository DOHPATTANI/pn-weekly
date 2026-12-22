import assert from 'node:assert/strict';
import test from 'node:test';
import { selectAssetDiagramPavement } from '../src/data-rules.js';
import { selectAssetPavementTableRows } from '../src/pages/asset-history.js';
import { selectPavementViewModel } from '../roadnet.js';

const context = { matched: true, sectionId: 'SEC-0201', section: { kmStartM: 69759, kmEndM: 90000 } };
const row = { section_id: 'SEC-0201', km_start_m: 69759, km_end_m: 77300, side: 'both', survey_year: 2569, surface_type: 'AC.', width_m: 11 };
const project = (rows, manual, ctx = context, extra = {}) =>
 selectAssetDiagramPavement(ctx, { pavementSegments: rows, ...extra }, manual);

test('binds exact section and stations; official missing counts are not 2+2', () => {
 const [item] = project([row, { ...row, section_id: 'WRONG' }, { ...row, km_start_m: 69756 }, { ...row, km_end_m: 90001 }]);
 assert.deepEqual([item.startStr, item.endStr, item.surface, item.widthM], ['69+759', '77+300', 'AC.', 11]);
 assert.equal(project([row, { ...row, section_id: 'WRONG' }, { ...row, km_start_m: 69756 }, { ...row, km_end_m: 90001 }]).length, 1);
 assert.deepEqual([item.leftLanes, item.rightLanes, item.medianWidth, item.province, item.withLaneCounts], [null, null, null, '', false]);
 assert.deepEqual(item.leftLaneSurfaces, []);
 assert.deepEqual(project([row], [], { matched: false, sectionId: context.sectionId }), []);
 assert.deepEqual(project([row], [], context, { isSyntheticFallback: true }), []);
 assert.deepEqual(project([{ ...row, source_system: 'synthetic_phase2_sample' }]), []);
});

test('used recorded asymmetric counts, median zero, widths and locality, not an aggregate lane surface', () => {
 const [item] = project([{ ...row, lanes_left: 1, lanes_right: 3, lanes_total: 4, median_type: 'ไม่มีเกาะกลาง', median_width_m: 0,
  road_type: 'ทางหลัก', road_form: 'ลักษณะทาง', tambon: 'ตำบลจริง', amphoe: 'อำเภอจริง', province: 'จังหวัดจริง' }]);
 assert.deepEqual([item.leftLanes, item.rightLanes, item.lanes, item.medianType, item.medianWidth, item.withLaneCounts], [1, 3, 4, 'ไม่มีเกาะกลาง', 0, true]);
 assert.deepEqual([item.roadClass, item.roadFeature, item.tambon, item.amphoe, item.province], ['ทางหลัก', 'ลักษณะทาง', 'ตำบลจริง', 'อำเภอจริง', 'จังหวัดจริง']);
 assert.deepEqual([item.leftLaneSurfaces, item.rightLaneSurfaces], [[], []]);
 const [sides] = project([{ ...row, side: 'left', width_m: 4 }, { ...row, side: 'right', width_m: 6 }]);
 assert.deepEqual([sides.widthLeftM, sides.widthRightM, sides.widthM, sides.withLaneCounts], [4, 6, null, false]);
});

test('preserves exact old Asset input, never stretches it to an overlapping official span', () => {
 const manual = { startKm: 69.759, endKm: 77.3, leftLanes: 1, rightLanes: 1, medianType: 'ไม่มีเกาะกลาง', medianWidth: 0,
  surface: 'Conc.', leftLaneSurfaces: ['Conc.'], rightLaneSurfaces: ['Conc.'], province: 'ปัตตานี' };
 const [item] = project([row], [manual]);
 assert.deepEqual([item.source, item.surface, item.withLaneCounts, item.leftLanes, item.medianWidth], ['registry+asset', 'AC.', true, 1, 0]);
 assert.equal(manual.surface, 'Conc.');
 assert.equal(project([row], [{ ...manual, endKm: 77.5 }])[0].withLaneCounts, false);
 assert.equal(project([], [manual])[0].source, 'asset');
});

test('does not resolve same-side conflicts by legacy survey year, or infer inconsistent lane counts', () => {
 const valid={...row,lanes_left:1,lanes_right:1,lanes_total:2};
 const overlap={...valid,survey_year:2568};
 for(const ordered of [[valid,overlap],[overlap,valid]]){
  const [item]=project(ordered);
  assert.deepEqual([item.withLaneCounts,item.lanes,item.leftLanes,item.rightLanes],[false,null,null,null]);
 }
 assert.equal(project([{...valid,lanes_total:3}])[0].withLaneCounts,false);
 assert.equal(project([{ ...row, km_start_m: 69759.25 }])[0].startStr, '69+759.25');
});

test('projects current ledger locality and partial lane records without fabricating widths or a fourth surface', () => {
 const base={...row,km_start_m:77300,km_end_m:77811,width_m:null,lanes_left:4,lanes_right:4,median_type:'เกาะกลางแบบดินถมยกขึ้น',median_width_m:1.4,
  road_type:'ทางหลัก',tambon_name:'โคกโพธิ์',amphoe_name:'โคกโพธิ์',province_name:'ปัตตานี',
  lane_details:['L1','L2','L3','R1','R2','R3'].map(lane=>({lane,surface_type:'AC.'}))};
 const [a,b]=project([base,{...base,km_start_m:77811,km_end_m:78700,laneDetails:[
  {lane:'L1',surfaceType:'Conc.'},{lane:'L2',surfaceType:'AC.'},{lane:'L2',surfaceType:'DST.'},{lane:'R3',surfaceType:'AC.'},
 ]}]);
 assert.deepEqual([a.startStr,a.endStr,b.startStr,b.endStr],['77+300','77+811','77+811','78+700']);
 assert.deepEqual([a.tambon,a.amphoe,a.province,a.medianWidth,a.widthM],['โคกโพธิ์','โคกโพธิ์','ปัตตานี',1.4,null]);
 assert.deepEqual([a.leftLanes,a.rightLanes,a.lanes],[4,4,8]);
 assert.deepEqual([a.leftLaneSurfaces,a.rightLaneSurfaces],[['AC.','AC.','AC.',null],['AC.','AC.','AC.',null]]);
 assert.deepEqual([b.leftLaneSurfaces,b.rightLaneSurfaces],[['Conc.',null,null,null],[null,null,'AC.',null]]);
});

test('Asset pavement table keeps matching active ledger rows and exact ledger sort, independently of diagram grouping', () => {
 const fixture = [
  { ...row, id: 'main', road_type: 'ทางหลัก', road_form: 'ทางตรง', median_width_m: 0, lanes_left: 1, lanes_right: 3, lanes_total: 4 },
  { ...row, id: 'frontage', road_type: 'ทางขนาน', side: 'left', width_m: 5,
   lanes_left: 1, lanes_right: 0, lane_details: [{ lane: 'L1', surface_type: 'Conc.' }] },
  { ...row, id: 'prior', side: 'right', road_type: 'ทางขนาน' },
  { ...row, id: 'before-bounds', km_start_m: 69758 },
  { ...row, id: 'archived', is_active: false },
  { ...row, id: 'other', section_id: 'SEC-0202' },
  { ...row, id: 'sample', isReadOnlySample: true }
 ];
 const pavementSegments = fixture.slice(0, -1);
 const ledger = selectPavementViewModel({ pavementSegments, filters: { sectionId: context.sectionId } }).filteredSegments;
 const history = selectAssetPavementTableRows(context, { pavementSegments: fixture }, selectPavementViewModel);
 assert.deepEqual(history, ledger);
 assert.deepEqual(history.map(r => r.id), ['before-bounds', 'frontage', 'main', 'prior']);
 const [diagram]=project(fixture);
 assert.deepEqual([diagram.startStr,diagram.leftLanes,diagram.rightLanes,diagram.roadClass,diagram.surface],['69+759',1,3,'ทางหลัก','AC.']);
 assert.equal(project([fixture[1]]).length,0);
 assert.deepEqual(selectAssetPavementTableRows({ ...context, matched: false }, { pavementSegments }, selectPavementViewModel), []);
});
