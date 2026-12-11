import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const src = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const marker = 'const PN_ROADNET_READ_ONLY = false;';
const writes = [
 ['upsertHighwayRouteCloud', 'pn2_highway_upsert_route', {}],
 ['upsertHighwaySectionCloud', 'pn2_highway_upsert_control_section', {}],
 ['toggleHighwayActiveCloud', 'pn2_highway_toggle_active', 'route', 'synthetic-route', false],
 ['stageHighwayImportCloud', 'pn2_highway_stage_import', {}],
 ['commitHighwayImportCloud', 'pn2_highway_commit_import', 'synthetic-batch'],
 ['discardHighwayImportCloud', 'pn2_highway_discard_import', 'synthetic-batch'],
];

test('open Roadnet artifact allows all Roadnet writes and reads without login', async t => {
 assert.equal(src.split(marker).length, 2);
 const reqs = [];
 t.mock.method(globalThis, 'fetch', async url => {
  reqs.push(String(url).split('/').at(-1));
  return Response.json({});
 });
 const { cloud } = await import('../app.js');
 await cloud.loadHighwayRegistryCloud();
 await cloud.loadHighwaySegmentsCloud({kind: 'pavement'});
 await cloud.loadHighwaySegmentsCloud({kind: 'row'});
 for (const [method, , ...args] of writes) await cloud[method](...args);
 assert.deepEqual(reqs, [
  'pn2_highway_list_registry', 'pn2_highway_list_segments', 'pn2_highway_list_segments',
  ...writes.map(([, rpc]) => rpc)
 ]);
});

test('highways page renders open import and edit controls without requiring device pairing', async () => {
 assert.match(src, /function pnCurrentOwnerToken\(\)\{return pnDeviceToken\(\)\|\|pnOwnerCsvSecret\|\|'PUBLIC_OPEN_ACCESS';\}/);
 assert.match(src, /canOwnerEditHighwaySegments:true,canOwnerManageRegistry:true/);
});

test('Roadnet pavement vocabulary and Pattani names are available without existing roadway entries', async () => {
 const {pnPavementChoices:choices,pnPavementEqInputs:fields,pnPavementEqValue:value}=await import('../src/pavement-roadnet-dialog.js');
 assert.equal(choices([],'surface_type').length,14);
 assert.deepEqual(choices([],'lane_surface'),choices([],'surface_type'));
 assert.ok(choices([],'lane_surface').includes('Un P.M. Road'));
 assert.equal(choices([],'median_type').length,6);
 assert.deepEqual(choices([],'mission'),['ทางบำรุง','ทางก่อสร้าง','ทางรักษาสภาพ']);
 assert.deepEqual(choices([],'road_type'),['ทางหลัก','ทางขนาน']);
 assert.equal(choices([],'province_name').length,77);
 const province_name='ปัตตานี', districts=choices([],'amphoe_name',{province_name});
 assert.equal(districts.length,12);
 const subdistricts=amphoe_name=>choices([],'tambon_name',{province_name,amphoe_name});
 assert.equal(districts.flatMap(subdistricts).length,115);
 assert.ok(subdistricts('หนองจิก').includes('บางเขา'));
 assert.ok(!subdistricts('โคกโพธิ์').includes('บางเขา'));
 assert.deepEqual(choices([{province_name:'ยะลา',amphoe_name:'เมืองยะลา',tambon_name:'สะเตง'}],'tambon_name',{province_name:'ยะลา',amphoe_name:'เมืองยะลา'}),['สะเตง']);
 assert.deepEqual(fields('0 / 2'),{first:'0',second:'2',legacy:''});
 assert.deepEqual(fields('ไม่มี'),{first:'',second:'',legacy:'ไม่มี'});
 assert.equal(value('ไม่มี','','',false),'ไม่มี');
 assert.equal(value('ไม่มี','0','2',true),'0 / 2');
 assert.throws(()=>value('','0','',true),/ทั้งสองช่อง/);
});
