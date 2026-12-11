import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const src = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const marker = 'const PN_ROADNET_READ_ONLY = false;';
const workspace = await mkdtemp(join(tmpdir(), 'pn-roadnet-ui-'));
const writes = [
 ['upsertHighwayRouteCloud', 'pn2_highway_upsert_route', {}],
 ['upsertHighwaySectionCloud', 'pn2_highway_upsert_control_section', {}],
 ['toggleHighwayActiveCloud', 'pn2_highway_toggle_active', 'route', 'synthetic-route', false],
 ['stageHighwayImportCloud', 'pn2_highway_stage_import', {}],
 ['commitHighwayImportCloud', 'pn2_highway_commit_import', 'synthetic-batch'],
 ['discardHighwayImportCloud', 'pn2_highway_discard_import', 'synthetic-batch'],
];

test('read-only artifact refuses all Roadnet writes without network and keeps canonical read paths', async t => {
 t.after(() => rm(workspace, { recursive: true, force: true }));
 assert.equal(src.split(marker).length, 2);
 const reqs = [];
 t.mock.method(globalThis, 'fetch', async url => {
  reqs.push(String(url).split('/').at(-1));
  return Response.json({});
 });
 async function cloud(name, content) {
  const path = join(workspace, name + '.mjs');
  await writeFile(path, content);
  return (await import(pathToFileURL(path))).cloud;
 }
 const ro = await cloud('read-only', src.replace(marker, 'const PN_ROADNET_READ_ONLY = true;'));
 for (const [method, , ...args] of writes) await assert.rejects(ro[method](...args), /ดูข้อมูลเท่านั้น/);
 assert.deepEqual(reqs, []);
 await ro.loadHighwayRegistryCloud();
 await ro.loadHighwaySegmentsCloud({kind: 'pavement'});
 await ro.loadHighwaySegmentsCloud({kind: 'row'});
 assert.deepEqual(reqs, ['pn2_highway_list_registry','pn2_highway_list_segments','pn2_highway_list_segments']);

 const normal = await cloud('normal', src);
 reqs.length = 0;
 for (const [method, , ...args] of writes) await normal[method](...args);
 assert.deepEqual(reqs, writes.map(([, rpc]) => rpc));
});

test('direct handler entry and alternative import tab route are disabled in read-only; canonical deep link stays', () => {
 for (const name of [
  'openHighwayRouteDialog', 'openHighwaySectionDialog', 'toggleHighwayActiveRecord',
  'stageCurrentHighwayImport', 'commitRegistryBundleImport', 'commitHighwayImportBatch',
  'discardHighwayImportBatch', 'openHighwayImportBatch',
 ]) {
  const entry = src.slice(src.indexOf('function '+name+'(')).split('\n').slice(0, 2).join('\n');
  const pairedRegistry=new Set(['openHighwayRouteDialog','openHighwaySectionDialog','toggleHighwayActiveRecord']);
  assert.match(entry,pairedRegistry.has(name)?/if\(PN_ROADNET_READ_ONLY&&!pnDeviceToken\(\)\)return toast/:/if\(PN_ROADNET_READ_ONLY\)return toast/);
 }
 assert.match(src, /PN_ROADNET_READ_ONLY && hs.tab === 'import'/);
 assert.match(src, /highways: 'highways'/);
 assert.match(src, /data-jump-highways/);
});


test('read-only registry shows unavailable controls without binding any write actions', async t => {
 const workdir = await mkdtemp(join(tmpdir(), 'pn-roadnet-render-'));
 t.after(() => rm(workdir, { recursive: true, force: true }));
 const path = join(workdir, 'render.mjs');
 await writeFile(path, src.replace(marker, 'const PN_ROADNET_READ_ONLY = true;') +
  '\nexport const renderRoadnetForTest = PN_PAGES.highways;');
 const {renderRoadnetForTest} = await import(pathToFileURL(path));
 const header = (title, desc, actions) => title + desc + actions;
 const state = {};
 const highwayState = { registryData: { routes: [], sections: [], audit: [] } };
 const noWrites = /data-hw-(?:go-import|tab="import"|edit-|toggle-active|action="add-)/;
 for (const tab of ['search', 'routes', 'sections', 'pavement', 'row', 'import']) {
  const html = renderRoadnetForTest({ state, highwayState: {...highwayState, tab}, header });
  assert.match(html, /ดูข้อมูลเท่านั้น/);
  assert.doesNotMatch(html, noWrites);
  const pending=[...html.matchAll(/<button[^>]+data-hw-pending-control[^>]+disabled[^>]+>([^<]+)<\/button>/g)].map(match=>match[1]);
  assert.deepEqual(pending, {
   search:[], routes:['นำเข้า CSV','＋ เพิ่มสายทาง'], sections:['＋ เพิ่มตอนควบคุม'],
   pavement:['นำเข้า CSV','เพิ่มรายการ'], row:['นำเข้า CSV','เพิ่มรายการ'], import:[],
  }[tab]);
  const exportTargets = [...html.matchAll(/data-hw-export="([^"]+)"/g)].map(([, kind]) => kind);
  assert.deepEqual(exportTargets, tab === 'routes' ? ['registry-csv'] : tab === 'pavement' ? ['pavement-csv'] : tab === 'row' ? ['row-csv'] : []);
  assert.doesNotMatch(html, /data-hw-action="stage-import"/);
 }
 // Verify the seed by behavior; the old source regex expected the removed fallback flag.
 const start=src.indexOf('function ensureHighwayRegistrySeed()');
 const end=src.indexOf('async function loadHighwayPhase2Cloud()',start);
 assert.ok(start>=0&&end>start);
 const sanitize=new Function('highwayState',src.slice(start,end)+'\nensureHighwayRegistrySeed();');
 const synthetic={registryData:{routes:[{id:'fixture-only'}],sections:[]},
  pavementSegments:[{id:'fixture-only'}],rowSegments:[{id:'fixture-only'}],isSyntheticFallback:true};
 sanitize(synthetic);
 assert.deepEqual(synthetic,{registryData:{routes:[],sections:[],audit:[]},
  pavementSegments:[],rowSegments:[],isSyntheticFallback:false});
 const canonical={registryData:{routes:[{id:'canonical'}],sections:[]},
  pavementSegments:[{id:'canonical-pavement'}],rowSegments:[{id:'canonical-row'}],isSyntheticFallback:false};
 const snapshot=structuredClone(canonical);
 sanitize(canonical);
 assert.deepEqual(canonical,snapshot);
});

test('Roadnet binds without read-only import controls and preserves both normal buttons', () => {
 function verify(src,assert){
  const start=src.indexOf('function bindHighwayRoadManager(){'), end=src.indexOf('\nasync function p301DefaultsDialog(',start);
  assert.ok(start>=0&&end>start);
  const bind=new Function('view','highwayState','highwayMapHandle','destroyHighwayMap','ensureHighwayRegistrySeed','$','$$','PN_ROADNET_READ_ONLY','render','PN_OWNER_DEVICE_ENABLED',src.slice(start,end)+'\nbindHighways();');
  const run=(readOnly,buttons)=>{const s={loaded:true,tab:'search',auditDrawer:{open:false},importState:{}};bind('highways',s,null,()=>{},()=>{},()=>null,sel=>sel==='[data-hw-go-import]'?buttons:[],readOnly,()=>{},false);return s;};
  assert.equal(run(true,[]).tab,'search');
  const first={dataset:{hwGoImport:'registry_bundle'}},second={dataset:{hwGoImport:'pavement_xml'}};
  const state=run(false,[first,second]);first.onclick();assert.equal(state.tab,'import');assert.equal(state.importState.kind,'registry_bundle');second.onclick();assert.equal(state.importState.kind,'pavement_xml');
 }
 verify(src, assert);
});

test('read-only download uses canonical filtered rows for the three CSVs; all other targets stay blocked', async () => {
 const start = src.indexOf('function exportHighwaySegments('), end = src.indexOf('\nfunction bindHighways(', start);
 assert.ok(start >= 0 && end > start);
 const downloads = [], notices = [];
 const {datasetExportStem} = await import('../app.js');
 const {buildVisibleHighwaySegmentsCsv,buildVisibleHighwayRegistryCsv,parseRegistryCsv} = await import('../src/highway-import.js');
 const live = {
  routeCode:'0042', sectionCode:'0201', kmStartM:69759, kmEndM:90000, lengthM:20241, side:'both',
  id:'private-id', sectionId:'private-section', direction:'private-direction', note:'private-note',
  name:'private-name', sourceBatchId:'private-batch', originalPayload:'private-original',
  geometry:{type:'LineString',coordinates:[[101,7],[101.1,7.1]]}
 };
 const model = () => ({filteredSegments:[live,{routeCode:'sample-code',isReadOnlySample:true}]});
 const fail = () => assert.fail('an import, GeoJSON, or unrestricted exporter ran');
 const exportFromReadOnly = new Function(
  'PN_ROADNET_READ_ONLY','PN_ROADNET_READ_ONLY_NOTICE','hwPavementViewModel','hwRowViewModel',
  'highwayState','buildSegmentsCsv','buildVisibleHighwaySegmentsCsv','buildSegmentsGeoJson','download','toast','hwViewModel','buildVisibleHighwayRegistryCsv','datasetExportStem',
  src.slice(start,end)+'\nreturn exportHighwaySegments;'
 )(true,'blocked',model,model,{get importState(){return fail();}},fail,buildVisibleHighwaySegmentsCsv,fail,
   (...args)=>downloads.push(args),(...args)=>notices.push(args),
   ()=>({filteredRoutes:[{id:'r',route_code:'0042'},{id:'synthetic',route_code:'9999',source_system:'synthetic_phase1_sample'}],
    filteredSections:[{route_id:'r',section_code:'0201',section_name:'นาจวก - ดอนยาง',km_start_m:69759,km_end_m:90000,note:'private-note'}, {route_id:'synthetic',section_code:'9999'}]}),
   buildVisibleHighwayRegistryCsv,datasetExportStem);
 for (const k of ['registry-csv','pavement-csv','row-csv','import-csv','import-geojson','pavement-geojson','row-geojson','unexpected-csv']) exportFromReadOnly(k);
 assert.deepEqual(downloads.map(([,name])=>name),['ฐานข้อมูลทางหลวง.csv','ชุดข้อมูลบัญชีผิวทาง ทางหลวงหมายเลข 42 ตอนควบคุม 0201.csv','ชุดข้อมูลเขตทาง ทางหลวงหมายเลข 42 ตอนควบคุม 0201.csv']);
 const csv=downloads[0][0];
 assert.ok(csv.startsWith('\uFEFF'));
 assert.doesNotMatch(csv,/private-|9999/);
 const parsed=parseRegistryCsv(csv.trimEnd()+'\r\n0042,0202,ตัวอย่างเพิ่ม,90+000,90+125,0.125\r\n');
 assert.deepEqual(parsed.errors,[]);
 assert.deepEqual(parsed.records.map(row=>[row.section_code,row.km_start_m,row.km_end_m,row.errors]),[['0201',69759,90000,[]],['0202',90000,90125,[]]]);
 for (const [csv] of downloads.slice(1)) {
  assert.match(csv,/0042,0201,69\+759,90\+000,20241,both/);
  assert.doesNotMatch(csv,/private-|sample-code|geometry|section_id|direction|note|original|source_batch/);
 }
 assert.equal(notices.filter(([message, isError]) => message === 'blocked' && isError).length,5);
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

function registryBundleUiFixture({state, importApi, parseRegistryCsv, mergeRegistrySources}) {
 const read = src.slice(src.indexOf('function hwRecomputeRegistryBundle(){'), src.indexOf('function hwReparseCurrentImport(){'));
 const commit = src.slice(src.indexOf('async function commitRegistryBundleImport(){'), src.indexOf('async function commitHighwayImportBatch('));
 return new Function(
  'highwayState', 'cloud', 'parseRegistryCsv', 'mergeRegistrySources',
  `const render=()=>{},toast=()=>{},PN_ROADNET_READ_ONLY=false,cloudMode=true,navigator={onLine:true},
   ensureHighwayRegistrySeed=()=>{},loadHighwayRegistry=async()=>{},DEFAULT_HIGHWAY_CONFIG={defaultProvince:'ปัตตานี'},isSameNetworkRoute=()=>false;
   ${read}\n${commit}
   return {read:hwReadRegistryImportFile,clear:hwClearCurrentImport,commit:commitRegistryBundleImport};`
 )(state,importApi,parseRegistryCsv,mergeRegistrySources);
}

const registryCsvFixture = (route, section) =>
 'Road No.,CS No.,Description,Start,End,Length\n'+route+','+section+',ตอนทดสอบ,69+759,70+000,0.241\n';

test('clearing an in-flight registry CSV prevents an obsolete file from recreating the preview', async () => {
 const {parseRegistryCsv,mergeRegistrySources}=await import('../src/highway-import.js');
 const state={importState:{kind:'registry_bundle'},registryData:{routes:[],sections:[]}};
 const ui=registryBundleUiFixture({state,parseRegistryCsv,mergeRegistrySources});
 let resolveFile;
 const pending=ui.read('csv',{name:'A.csv',text:()=>new Promise(resolve=>{resolveFile=resolve;})});
 assert.equal(state.importState.bundleReading,true);
 ui.clear();
 resolveFile(registryCsvFixture('0042','0201'));
 await pending;
 assert.equal(state.importState.bundleReading,false);
 assert.equal(state.importState.bundleCsvFileName,'');
 assert.equal(state.importState.bundleMerged,null);
 await ui.read('csv',{name:'B.csv',text:async()=>registryCsvFixture('0043','0301')});
 assert.equal(state.importState.bundleMerged.sections[0].section_code,'0301');
});

test('registry CSV confirmation pins the reviewed file and dataset version while a route call is pending', async () => {
 const {parseRegistryCsv,mergeRegistrySources}=await import('../src/highway-import.js');
 const state={importState:{kind:'registry_bundle',sourceDatasetVersion:'reviewed-A'},registryData:{routes:[],sections:[]}};
 const sent=[];
 let resolveRoute;
 const ui=registryBundleUiFixture({state,parseRegistryCsv,mergeRegistrySources,importApi:{
  upsertHighwayRouteCloud(p){sent.push(['route',p.route_code,p.source_dataset_version]);return new Promise(resolve=>{resolveRoute=resolve;});},
  async upsertHighwaySectionCloud(p){sent.push(['section',p.section_code,p.source_dataset_version]);}
 }});
 await ui.read('csv',{name:'A.csv',text:async()=>registryCsvFixture('0042','0201')});
 const pending=ui.commit();
 assert.equal(state.importState.busy,true);
 // Even direct mutation cannot change the request already confirmed.
 state.importState.sourceDatasetVersion='late-unreviewed';
 ui.clear();
 await ui.read('csv',{name:'B.csv',text:async()=>assert.fail('busy import should not read a new file')});
 assert.equal(state.importState.bundleCsvFileName,'A.csv');
 resolveRoute({route:{id:'synthetic-route'}});
 await pending;
 assert.deepEqual(sent,[['route','0042','reviewed-A'],['section','0201','reviewed-A']]);
 assert.equal(state.importState.busy,false);
});
