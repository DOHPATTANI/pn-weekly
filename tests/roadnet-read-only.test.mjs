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
  'discardHighwayImportBatch', 'openHighwayImportBatch', 'exportHighwaySegments',
 ]) {
  const entry = src.slice(src.indexOf('function '+name+'(')).split('\n').slice(0, 2).join('\n');
  assert.match(entry, /if\(PN_ROADNET_READ_ONLY\)return toast/);
 }
 assert.match(src, /PN_ROADNET_READ_ONLY && hs.tab === 'import'/);
 assert.match(src, /highways: 'highways'/);
 assert.match(src, /data-jump-highways/);
});


test('read-only registry renders all safe tabs but not import or mutation controls', async t => {
 const workdir = await mkdtemp(join(tmpdir(), 'pn-roadnet-render-'));
 t.after(() => rm(workdir, { recursive: true, force: true }));
 const path = join(workdir, 'render.mjs');
 await writeFile(path, src.replace(marker, 'const PN_ROADNET_READ_ONLY = true;') +
  '\nexport const renderRoadnetForTest = PN_PAGES.highways;');
 const {renderRoadnetForTest} = await import(pathToFileURL(path));
 const header = (title, desc, actions) => title + desc + actions;
 const state = {};
 const highwayState = { registryData: { routes: [], sections: [], audit: [] } };
 const noWrites = /data-hw-(?:go-import|tab="import"|edit-|toggle-active|export=|action="add-)/;
 for (const tab of ['search', 'routes', 'sections', 'pavement', 'row', 'import']) {
  const html = renderRoadnetForTest({ state, highwayState: {...highwayState, tab}, header });
  assert.match(html, /ดูข้อมูลเท่านั้น/);
  assert.doesNotMatch(html, noWrites);
  assert.doesNotMatch(html, /data-hw-action="stage-import"/);
 }
 assert.match(src, /function ensureHighwayRegistrySeed\(forceSynthetic=false\)\{\n if\(PN_ROADNET_READ_ONLY\)/);
});

test('Roadnet binds without read-only import controls and preserves both normal buttons', () => {
 function verify(src,assert){
  const start=src.indexOf('function bindHighways(){'), end=src.indexOf('\nasync function p301DefaultsDialog(',start);
  assert.ok(start>=0&&end>start);
  const bind=new Function('view','highwayState','highwayMapHandle','destroyHighwayMap','ensureHighwayRegistrySeed','$','$$','PN_ROADNET_READ_ONLY','render',src.slice(start,end)+'\nbindHighways();');
  const run=(readOnly,buttons)=>{const s={loaded:true,tab:'search',auditDrawer:{open:false},importState:{}};bind('highways',s,null,()=>{},()=>{},()=>null,sel=>sel==='[data-hw-go-import]'?buttons:[],readOnly,()=>{});return s;};
  assert.equal(run(true,[]).tab,'search');
  const first={dataset:{hwGoImport:'registry_bundle'}},second={dataset:{hwGoImport:'pavement_xml'}};
  const state=run(false,[first,second]);first.onclick();assert.equal(state.tab,'import');assert.equal(state.importState.kind,'registry_bundle');second.onclick();assert.equal(state.importState.kind,'pavement_xml');
 }
 verify(src, assert);
});
