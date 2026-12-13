import assert from 'node:assert/strict';
import test from 'node:test';
import { selectAssetDiagramPavement } from '../src/data-rules.js';
import { selectAssetPavementTwoLaneTotal } from '../src/pavement-roadnet-form.js';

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

test('picks latest exact range only, rejects inconsistent lanes, preserves station fractions', () => {
 const [item] = project([{ ...row, survey_year: 2568, lanes_left: 1, lanes_right: 1 }, { ...row, lanes_total: 3, lanes_left: 1, lanes_right: 1 }]);
 assert.equal(item.withLaneCounts, false);
 assert.equal(project([{ ...row, km_start_m: 69759.25 }])[0].startStr, '69+759.25');
});

test('history uses the latest canonical lane counts, or a reliable stored value only when a count is missing', () => {
 const complete = { ...row, km_end_m: 90000, lanes_left: 1, lanes_right: 0, two_lane_distance_km: 88 };
 const summary = rows => selectAssetPavementTwoLaneTotal(project(rows), context.section);
 assert.deepEqual(summary([complete, {...complete, survey_year: 2568, lanes_left: 4}]), {km:10.121,complete:true,overlap:false});
 assert.deepEqual(summary([{...complete, lanes_right:null, two_lane_distance_km:'5.123'}]), {km:5.123,complete:true,overlap:false});
 assert.equal(summary([{...complete, lanes_left:0, lanes_right:0}]).km,null);
 assert.equal(summary([{...complete, lanes_total:3}]).km,null);
 assert.equal(summary([complete,{...complete,lanes_total:3},{...complete,lanes_total:2}]).km,null);
 assert.equal(summary([{...complete,lanes_right:null},{...complete,lanes_right:null,two_lane_distance_km:77}]).km,null);
});

test('history does not count overlaps twice or label gaps and unknown values complete', () => {
 const details={lanes_left:2,lanes_right:2};
 const summary = rows => selectAssetPavementTwoLaneTotal(project(rows), context.section);
 const first={...row,...details}, next={...row,...details,km_start_m:77300,km_end_m:90000};
 assert.deepEqual(summary([next,first]),{km:40.482,complete:true,overlap:false});
 assert.deepEqual(summary([first,{...next,km_start_m:78000}]),{km:39.082,complete:false,overlap:false});
 assert.deepEqual(summary([first,{...next,lanes_left:null}]),{km:15.082,complete:false,overlap:false});
 assert.deepEqual(summary([first,{...next,km_start_m:77000}]),{km:null,complete:false,overlap:true});
 assert.deepEqual(summary([{...first,section_id:'different'}]),{km:null,complete:false,overlap:false});
});
