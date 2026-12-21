import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile,readdir} from 'node:fs/promises';
import {dirname,extname,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
import {chromiumLaunchOptions} from '../../tools/test-runtime.mjs';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {chromium} from 'playwright';

const PNG_1X1=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+IQ9sAAAAASUVORK5CYII=','base64');
const lf=text=>String(text).replace(/\r\n/g,'\n');

async function resolveDirectionSql(root,explicit){
 if(explicit)return explicit;
 try{
  const migrations=resolve(root,'supabase/migrations');
  const files=(await readdir(migrations)).filter(name=>/highway_direction_lines_scoped_v2\.sql$/.test(name)).sort();
  if(files.length)return resolve(migrations,files.at(-1));
 }catch{}
 throw Error('Set PN_DIRECTION_SQL to the 20261221022405_highway_direction_lines_scoped_v2.sql migration file');
}

test('desktop actual PN routes: HDMS directional editor, OSRM honesty, CAS readback, pavement section-and-side isolation', async()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
 const sqlPath=await resolveDirectionSql(root,process.env.PN_DIRECTION_SQL);
 const launchOpts=process.env.CHROMIUM_PATH&&!process.env.PN_CHROMIUM
  ?{executablePath:process.env.CHROMIUM_PATH}
  :chromiumLaunchOptions(chromium);
 const db=await createPGliteSupabaseFixture();
 const one=async(q,p)=>db.transaction(async tx=>{await tx.exec('set local role anon');return Object.values((await tx.query(q,p)).rows[0])[0];});
 const shape=(x,y,n=80)=>({type:'LineString',coordinates:Array.from({length:n},(_,i)=>[+(x+.006*i/(n-1)).toFixed(8),+(y+.004*i/(n-1)).toFixed(8)])});
 const left=shape(101.10,6.70),right={type:'LineString',coordinates:shape(101.110,6.710).coordinates.reverse()},other=shape(101.20,6.80),legacy=shape(101.15,6.75);
 const routes=[['r1','7777'],['r2','8888']].map(([id,route_code])=>({id,route_code,official_name:'สายทดสอบ '+route_code,is_active:true}));
 const sections=[['s1','r1','0100'],['s2','r2','0301']].map(([id,route_id,section_code])=>({id,route_id,section_code,section_name:'ตอนทดสอบ '+section_code,km_start_m:0,km_end_m:5000,is_active:true,reference_geom:legacy,province_name:'ปัตตานี'}));
 const pavement={id:'p1',section_id:'s1',km_start_m:10,km_end_m:20,lane:'L1',side:'both',surface_type:'AC',survey_year:2569,road_type:'ทางหลัก',is_active:true};
 const work=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:true},longdoApiKey:'fixture-not-real'}}}));
 const mockLongdo=`class Overlay {constructor(value,options){this.value=value;this.options=options;}location(){return this.value;}};window.longdo={Layers:{NORMAL:{}},Polyline:Overlay,Marker:Overlay,Map:class {constructor({placeholder}){const out=document.createElement('i');out.dataset.qaLongdo='true';placeholder.append(out);let lines=[];this.Overlays={add:o=>{if(Array.isArray(o.value)){lines.push(o.value);out.dataset.lines=JSON.stringify(lines);}},remove(){}};this.Event={bind(n,f){if(n==='ready')queueMicrotask(f)},unbind(){}};this.bound=()=>{};this.Renderer={remove:()=>out.remove()};}}};`;
 const file=async p=>readFile(resolve(root,p));
 const html=await file('index.html'),app=(await file('app.js')).toString();
 const apiOrigin=app.match(/const DEFAULT_CONFIG=\{[^\n]*?(https:\/\/[a-z0-9]+\.supabase\.co)/)?.[1];
 assert.ok(apiOrigin);
 const types={'.js':'application/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.ttf':'font/ttf'};
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost'),part=u.pathname.replace(/^\/pn-weekly(?=\/|$)/,'')||'/';
  if(req.method!=='GET')return res.writeHead(405).end();
  if(['/','/dashboard','/highways'].includes(part))return res.writeHead(200,{'Content-Type':types['.html']}).end(html);
  try{const p=resolve(root,'.'+part);if(!p.startsWith(root+sep))return res.writeHead(404).end();const bytes=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]??'application/octet-stream'}).end(bytes);}catch{res.writeHead(404).end();}
 });
 let browser;
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(lf((await file('supabase/schema.sql')).toString()));
  for(const r of routes)await db.query('insert into public.doh_highway_routes(id,route_code,official_name) values($1,$2,$3)',[r.id,r.route_code,r.official_name]);
  for(const s of sections)await db.query('insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom) values($1,$2,$3,$4,0,5000,$5)',[s.id,s.route_id,s.section_code,s.section_name,legacy]);
  await db.exec("update public.doh_highway_control_sections set km_direction_status='ascending' where id in ('s1','s2')");
  await db.exec("insert into public.doh_highway_pavement_segments(id,section_id,km_start_m,km_end_m,lane,surface_type,survey_year) values('p1','s1',10,20,'L1','AC',2569),('p2','s1',20,30,'L1','AC',2569)");
  await db.exec(`update public.doh_highway_pavement_segments set width_m=8,details='{"lanes_left":2,"lanes_right":2}' where id in ('p1','p2')`);
  await db.exec(lf(await readFile(sqlPath,'utf8')));
  const pavSql=lf(await readFile(resolve(root,'supabase/migrations/20261221074400_pavement_direction_segments_v1.sql'),'utf8'));
  await db.exec(pavSql);
  await db.exec(pavSql);
  for(const [s,r,side,g] of [['s1','r1','left',left],['s1','r1','right',right],['s2','r2','left',other]]){
   await db.query("insert into public.doh_highway_direction_scope_v2(section_id,workspace_id,route_id,side,km_start_m,km_end_m,km_direction_status,west,south,east,north,source_id,source_file_sha256,source_geometry) values($1,'00000000-0000-0000-0000-000000000001',$2,$3,0,5000,'ascending',101.05,6.55,101.25,6.9,$4,$5,$6)",[s,r,side,s+' '+side,'a'.repeat(64),g]);
  }
  await db.exec("update public.doh_highway_direction_scope_v2 set read_enabled=true,write_enabled=true");
  const rline=(type,id,s,side)=>one('select public.pn2_highway_read_direction_line_v2($1,$2,$3,$4)',[type,id,s,side]);
  const readPav=(id,side)=>one('select public.pn2_highway_read_pavement_direction_v1($1,$2,$3)',[id,'s1',side]);
  const savePav=(a)=>one('select public.pn2_highway_save_pavement_direction_v1($1,$2,$3,$4)',[a.scope,a.expected_revision,a.geometry,a.confirmed]);
  const savedPav=[];
  const saved=[]; const reads=[],errors=[],unexpected=[],vendor=[],osrmCalls=[];
  let blockOsmTiles=false;
  const beforeRight=await rline('control','s1','s1','right'),beforeOther=await rline('control','s2','s2','left');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({...launchOpts,args:['--no-sandbox']});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1363,height:900}});
  await ctx.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),method=req.method();
   if(u.origin===origin&&method==='GET')return r.continue();
   if(u.hostname==='tile.openstreetmap.org'){
    vendor.push('osm');
    if(blockOsmTiles)return r.abort();
    return r.fulfill({status:200,contentType:'image/png',headers:{'cache-control':'no-store'},body:PNG_1X1});
   }
   if(u.hostname==='router.project-osrm.org'){
    osrmCalls.push(u.href);
    return r.abort();
   }
   if(u.hostname==='api.longdo.com'&&u.pathname==='/map3/'){vendor.push('longdo-sdk-stub');return r.fulfill({contentType:'text/javascript',body:mockLongdo});}
   if(u.origin!==apiOrigin||!u.pathname.startsWith('/rest/v1/rpc/'))return r.abort();
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS'};
   const done=(value,status=200)=>r.fulfill({status,headers,json:value});
   if(method==='OPTIONS')return r.fulfill({status:204,headers});
   const name=u.pathname.split('/').at(-1),a=req.postDataJSON()??{};
   if(['pn2_load_scope','pn2_load_screen','pn2_load_active_workspace','pn2_load_workspace'].includes(name))return done(work);
   if(name==='pn2_load_branding')return done({});
   if(name==='pn2_highway_list_registry')return done({routes,sections,audit:[]});
   if(name==='pn2_highway_list_import_batch')return done({batch:null,rows:[]});
   if(name==='pn2_highway_pavement_distance_v1')return done({kind:'pavement-distance-v1',segments:[]});
   if(name==='pn2_highway_list_segments')return done({kind:a.requested_kind,section_id:a.requested_section_id??null,segments:a.requested_kind==='pavement'?[pavement]:[]});
   if(name==='pn2_highway_read_pavement_direction_v1')return done(await readPav(a.pavement_id,a.side));
   if(name==='pn2_highway_save_pavement_direction_v1'){
    savedPav.push(a);
    try{return done(await savePav(a));}catch(e){return done({message:e.message,code:e.code},400);}
   }
   if(name==='pn2_highway_read_direction_line_v2'){reads.push(a);return done(await rline(a.owner_type,a.owner_id,a.section_id,a.side));}
   if(name==='pn2_highway_save_direction_line_v2'){
    saved.push(a);
    try{return done(await one('select public.pn2_highway_save_direction_line_v2($1,$2,$3,$4)',[a.scope,a.expected_revision,a.geometry,a.confirmed]));}
    catch(e){return done({message:e.message},400);}
   }
   unexpected.push(name);return done({message:'blocked fixture'},403);
  });
  const p=await ctx.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  const open=async(tab,owner,id,expectedState='ready')=>{
   await p.locator('[data-hw-tab='+tab+']').click();
   const attr={control:'section',registry:'route',pavement:'pavement'}[owner];
   const edit=p.locator('[data-hw-edit-'+attr+'="'+id+'"]');
   const button=edit.locator('..').locator('[data-hw-direction-owner="'+owner+'"]');
   assert.equal(await button.textContent(),'แนวเส้น');
   assert.equal(await button.evaluate((node,kind)=>{
    const actions=[...node.parentElement.children];
    const i=actions.indexOf(node);
    const map=actions.findIndex(el=>el.hasAttribute(kind==='control'?'data-hw-show-section-map':'data-hw-map-pavement'));
    const history=actions.findIndex(el=>el.hasAttribute('data-hw-audit-entity'));
    const edit=actions.findIndex(el=>el.hasAttribute('data-hw-edit-'+({control:'section',registry:'route',pavement:'pavement'})[kind]));
    return i>=0&&history>=0&&i<edit&&history<edit&&(map<0||i<map);
   },owner),true);
   await button.waitFor({state:'attached'});
   const toggle=p.locator('.hw-table-management-toolbar [data-highway-table-manage]');
   if(await toggle.isVisible()&&await toggle.getAttribute('aria-pressed')==='false')await toggle.click();
   await button.click();
   await p.locator('[data-direction-side]').waitFor();
   await p.locator('[data-direction-side]').selectOption('left');
   try{await p.locator(`[data-direction-map][data-state="${expectedState}"]`).waitFor();}catch(e){console.error({owner,id,expectedState,reads,errors,status:await p.locator('dialog[open] [role=status]').textContent()});throw e;}
  };

  await p.addInitScript(()=>{
   window.__qaDirectionalDashCount=0;
   const original=CanvasRenderingContext2D.prototype.setLineDash;
   CanvasRenderingContext2D.prototype.setLineDash=function(values){
    if(values.length===2&&values[0]===6&&values[1]===5)window.__qaDirectionalDashCount++;
    return original.call(this,values);
   };
  });
  await p.goto(origin+'/pn-weekly/dashboard');
  await p.locator('[data-view=highways]:visible').first().click();

  // 1. Registry tab opens cleanly
  await open('routes','registry','r1');
  await p.locator('[data-direction-close]').click();

  // 2. Honest osm-unavailable state when OSM tiles fail
  blockOsmTiles=true;
  await open('sections','control','s1','osm-unavailable');
  assert.equal(await p.locator('[data-direction-start]').isDisabled(),true);
  assert.match((await p.locator('[data-direction-start]').getAttribute('title'))||'',/OpenStreetMap/);
  await p.locator('[data-direction-close]').click();
  blockOsmTiles=false;

  // 3. Control section s1 left (revision 1): view mode -> start -> edit -> preview -> confirm
  await open('sections','control','s1','ready');
  assert.match(await p.locator('[data-direction-route-section]').textContent(),/7777.*0100/);
  assert.match(await p.locator('[data-direction-selected-side]').textContent(),/ซ้าย/);
  const stationText=await p.locator('[data-direction-station]').textContent();
  assert.equal(stationText,'กม. ทางการ (อ่านอย่างเดียว): 0+000 ถึง 5+000');

  // The approved desktop layout places tools to the left of the map.
  const toolbarBox=await p.locator('[data-direction-toolbar]').boundingBox();
  const mapBox=await p.locator('[data-direction-map]').boundingBox();
  assert.ok(toolbarBox&&mapBox&&toolbarBox.x+toolbarBox.width<=mapBox.x+1,'Toolbar must be to the left of the map');
  assert.equal(await p.locator('.pn-direction-head h2').textContent(),'จัดการแนวเส้น');
  assert.equal(await p.locator('[data-direction-tool="move"]').textContent(),'ลากจุด');
  assert.equal(await p.locator('[data-direction-confirm]').textContent(),'บันทึก');
  assert.equal(await p.locator('[data-direction-close]').textContent(),'ยกเลิก');

  // View mode before pressing สร้างแนวใหม่: disabled tools must explain reason
  assert.equal(await p.locator('[data-direction-start]').textContent(),'สร้างแนวใหม่');
  for(const selector of ['[data-direction-tool="move"]','[data-direction-tool="add"]','[data-direction-tool="remove"]','[data-direction-tool="cut"]','[data-direction-undo]','[data-direction-redo]']){
   assert.equal(await p.locator(selector).isDisabled(),true);
   assert.match((await p.locator(selector).getAttribute('title'))||'',/สร้างแนวใหม่/);
  }
  assert.match(await p.locator('[data-direction-mode-hint]').textContent(),/สร้างแนวใหม่/);
  assert.equal(await p.locator('[data-direction-fit="draft"]').isEnabled(),true);
  assert.equal(await p.locator('[data-direction-fit="full"]').isEnabled(),true);

  // Start new alignment from selected reference A/B only
  await p.locator('[data-direction-start]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),0);
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="mid"]').count(),1);
  assert.equal(await p.locator('[data-direction-tool="remove"]').isDisabled(),true);
  assert.match((await p.locator('[data-direction-tool="remove"]').getAttribute('title'))||'',/จุดด้านใน/);

  // Drag marker A: numeric coordinate updates immediately during drag, map does NOT pan, KM stays fixed
  const coordA=p.locator('[data-direction-coordinate-a]'),coordB=p.locator('[data-direction-coordinate-b]');
  const coordABefore=await coordA.inputValue();
  const mapPaneTransform=()=>p.locator('[data-direction-map] .leaflet-map-pane').evaluate(el=>el.style.transform);
  const paneBefore=await mapPaneTransform();
  const markerA=p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="a"]').first(),boxA=await markerA.boundingBox();
  assert.ok(boxA);
  const ax=boxA.x+boxA.width/2,ay=boxA.y+boxA.height/2;
  await p.mouse.move(ax,ay);
  await p.mouse.down();
  await p.mouse.move(ax+16,ay-14,{steps:6});
  const coordADuring=await coordA.inputValue();
  assert.notEqual(coordADuring,coordABefore,'Coordinate A must update immediately while dragging');
  await p.mouse.up();
  assert.equal(await mapPaneTransform(),paneBefore,'Map must not pan while dragging marker A');
  assert.equal(await p.locator('[data-direction-station]').textContent(),stationText,'Official KM must stay unchanged');

  // Drag marker B as well
  const coordBBefore=await coordB.inputValue();
  const markerB=p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="b"]').first(),boxB=await markerB.boundingBox();
  assert.ok(boxB);
  const bx=boxB.x+boxB.width/2,by=boxB.y+boxB.height/2;
  await p.mouse.move(bx,by);
  await p.mouse.down();
  await p.mouse.move(bx-14,by+12,{steps:6});
  const coordBDuring=await coordB.inputValue();
  assert.notEqual(coordBDuring,coordBBefore,'Coordinate B must update immediately while dragging');
  await p.mouse.up();
  assert.equal(await p.locator('[data-direction-station]').textContent(),stationText);

  // Google Maps paste to A
  await p.locator('[data-direction-paste]').fill('https://www.google.com/maps/@6.70500000,101.10200000,16z');
  await p.locator('[data-direction-a]').click();
  assert.equal(await coordA.inputValue(),'6.70500000, 101.10200000');
  assert.equal(await p.locator('[data-direction-station]').textContent(),stationText);

  // Add 2 interior points using '+' mid-handles + 1 point via direct map click, then test cut/remove/undo/redo
  await p.locator('[data-direction-tool="add"]').click();
  assert.equal(await p.locator('[data-direction-tool="add"]').getAttribute('aria-pressed'),'true');
  await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="mid"]').first().click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),1);
  await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="mid"]').first().click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);
  await p.locator('[data-direction-map]').click({position:{x:140,y:120}});
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),3);

  // Direct vertex click in remove mode (and undo back to 3), plus cut via range & undo/redo
  await p.locator('[data-direction-tool="remove"]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="mid"]').count(),0);
  await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').first().click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);
  await p.locator('[data-direction-undo]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),3);

  // Cut tool hides '+' mid-handles; test vertex-click cut + range cut + undo/redo
  await p.locator('[data-direction-tool="cut"]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="mid"]').count(),0);
  await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').first().click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"][data-selected="true"]').count(),1);
  await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').first().click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);
  await p.locator('[data-direction-undo]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),3);
  await p.locator('[data-direction-cut-a]').fill('2');
  await p.locator('[data-direction-cut-b]').fill('2');
  await p.locator('[data-direction-cut]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);
  await p.locator('[data-direction-undo]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),3);
  await p.locator('[data-direction-redo]').click();
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);

  // Fit buttons work cleanly
  await p.locator('[data-direction-fit="full"]').click();
  await p.locator('[data-direction-fit="draft"]').click();

  // OSRM offline error check: never fabricates fake route, preserves geometry, records telemetry
  assert.equal(osrmCalls.length,0,'OSRM must not be called before user requests it');
  const coordABeforeOsrm=await coordA.inputValue(),coordBBeforeOsrm=await coordB.inputValue();
  await p.locator('[data-direction-mode="osrm"]').check();
  await p.locator('[data-direction-osrm]').click();
  const expectedOsrmMsg='ชุดออฟไลน์/เครือข่ายยังเรียก OSRM ไม่ได้ ยังไม่ได้ตรวจ/คำนวณตามแนวถนน กรุณาใช้โหมดวาด/แก้ไขอิสระ';
  await p.locator('[data-direction-osrm-status]').filter({hasText:expectedOsrmMsg}).waitFor();
  assert.equal(osrmCalls.length,1);
  assert.equal(await p.locator('dialog[open]').getAttribute('data-osrm-state'),'failed');
  assert.equal(await coordA.inputValue(),coordABeforeOsrm,'Failed OSRM must not fabricate geometry');
  assert.equal(await coordB.inputValue(),coordBBeforeOsrm);
  assert.equal(await p.locator('[data-direction-map] [data-pn-direction-leaflet-handle="vertex"]').count(),2);
  if(process.env.PN_DIRECTION_PROOF_PNG){
   await p.locator('.pn-direction-body').evaluate(el=>{el.scrollTop=0;});
   await mkdir(dirname(process.env.PN_DIRECTION_PROOF_PNG),{recursive:true});
   await p.screenshot({path:process.env.PN_DIRECTION_PROOF_PNG});
  }
  await p.locator('[data-direction-mode="free"]').check();

  // Preview (0 writes) -> Confirm (1 write)
  await p.locator('[data-direction-preview]:enabled').click();
  assert.equal(saved.length,0);
  await p.locator('[data-direction-confirm]:enabled').click();
  await p.getByText('บันทึกและตรวจแนวจากฐานแล้ว').waitFor();
  assert.equal(saved.length,1);
  const receipt=await rline('control','s1','s1','left');
  assert.deepEqual(receipt.geometry,saved[0].geometry);
  assert.notDeepEqual(receipt.geometry,left);
  assert.equal(receipt.revision,2);
  assert.equal(receipt.geometry.coordinates.length,4);
  assert.deepEqual(await rline('control','s1','s1','right'),beforeRight);
  assert.deepEqual(await rline('control','s2','s2','left'),beforeOther);
  await p.locator('[data-direction-close]').click();

  // Longdo main map updated via readback
  await p.waitForFunction(expected=>[...document.querySelectorAll('#hw-longdo-map [data-qa-longdo]')].some(el=>(JSON.parse(el.dataset.lines||'[]')).some(line=>JSON.stringify(line.map(x=>[x.lon,x.lat]))===JSON.stringify(expected))),receipt.geometry.coordinates);

  // Reopen s1 left -> shows แก้ไขแนวเดิม (revision 2) & matches saved endpoints, plus reject stale tab
  await open('sections','control','s1','ready');
  assert.equal(await p.locator('[data-direction-start]').textContent(),'แก้ไขแนวเดิม');
  assert.equal(await p.locator('[data-direction-coordinate-a]').inputValue(),receipt.geometry.coordinates[0].slice().reverse().map(n=>Number(n).toFixed(8)).join(', '));

  // Advance DB behind the stale dialog from revision 2 -> 3
  const newerGeometry={type:'LineString',coordinates:[[101.101,6.701],...receipt.geometry.coordinates.slice(1)]};
  await one('select public.pn2_highway_save_direction_line_v2($1,$2,$3,$4)',[receipt.scope,2,newerGeometry,true]);

  await p.locator('[data-direction-start]').click();
  await p.locator('[data-direction-paste]').fill('6.70600000, 101.10300000');
  await p.locator('[data-direction-a]').click();
  await p.locator('[data-direction-preview]:enabled').click();
  await p.locator('[data-direction-confirm]:enabled').click();
  await p.getByText(/แนวเส้นเปลี่ยน กรุณาเปิดและตรวจข้อมูลล่าสุด/).waitFor();
  const afterStale=await rline('control','s1','s1','left');
  assert.equal(afterStale.revision,3);
  assert.deepEqual(afterStale.geometry,newerGeometry);
  await p.locator('[data-direction-close]').click();

  // Other section s2 remains untouched
  await open('sections','control','s2','ready');
  await p.locator('[data-direction-close]').click();

  // Pavement editor only receives the clipped row, with reverse traversal for the right source.
  const pavLeft=await readPav('p1','left'),pavRight=await readPav('p1','right'),adjacent=await readPav('p2','left');
  assert.equal(pavLeft.canWrite,true);
  assert.equal(pavLeft.hasStoredGeometry,false);
  assert.equal(pavLeft.geometry.coordinates.length,2);
  assert.ok(pavRight.geometry.coordinates[0][0]>pavRight.geometry.coordinates.at(-1)[0]);
  await open('pavement','pavement','p1','ready');
  assert.equal(await p.locator('[data-hw-edit-pavement="p1"]').locator('..').locator('[data-hw-direction-owner="pavement"]').textContent(),'แนวเส้น');
  assert.match(await p.locator('[data-direction-pavement-note]').textContent(),/0\+010.*0\+020.*L1/);
  assert.equal(await p.locator('[data-direction-confirm]').isDisabled(),true);
  await p.locator('[data-direction-start]').click();
  const [lon,lat]=pavLeft.geometry.coordinates[0];
  await p.locator('[data-direction-paste]').fill(`${(lat+0.000001).toFixed(8)}, ${lon.toFixed(8)}`);
  await p.locator('[data-direction-a]').click();
  await p.locator('[data-direction-preview]:enabled').click();
  assert.equal(savedPav.length,0);
  await p.locator('[data-direction-confirm]:enabled').click();
  await p.getByText('บันทึกและตรวจแนวจากฐานแล้ว').waitFor();
  assert.equal(savedPav.length,1);
  const newPav=await readPav('p1','left');
  assert.equal(newPav.revision,2);
  assert.equal(newPav.hasStoredGeometry,true);
  assert.deepEqual(newPav.geometry,savedPav[0].geometry);
  assert.deepEqual(await readPav('p1','right'),pavRight);
  assert.deepEqual(await readPav('p2','left'),adjacent);
  assert.deepEqual(await rline('control','s1','s1','left'),afterStale);
  assert.deepEqual(await rline('control','s1','s1','right'),beforeRight);
  await assert.rejects(savePav({...savedPav[0],scope:{...newPav.scope,ownerId:'p2'},expected_revision:1}),/ช่วง ฝั่ง หรือแนวอ้างอิงเปลี่ยน/);
  await assert.rejects(savePav({...savedPav[0],expected_revision:2,geometry:left}),/ออกนอกกรอบ/);
  await assert.rejects(savePav({...savedPav[0],expected_revision:2,confirmed:false}),/ยืนยันก่อนบันทึก/);
  await assert.rejects(savePav(savedPav[0]),/แนวอ้างอิงเปลี่ยน/);
  await p.locator('[data-direction-close]').click();
  await open('pavement','pavement','p1','ready');
  assert.equal(await p.locator('[data-direction-start]').textContent(),'แก้ไขแนวเดิม');
  assert.match(await p.locator('[data-direction-coordinate-a]').inputValue(),new RegExp((lat+0.000001).toFixed(8)));
  const gisInput=p.locator('[data-direction-gis-input]');
  const waitGis=text=>p.waitForFunction(value=>document.querySelector('dialog[open] [data-direction-gis-status]')?.textContent.includes(value),text,{timeout:5000});
  const downloadGis=async format=>{
   await p.locator('[data-direction-gis-format]').selectOption(format);
   const [download]=await Promise.all([p.waitForEvent('download'),p.locator('[data-direction-gis-export]').click()]);
   assert.match(download.suggestedFilename(),/\d{4}-\d{2}-\d{2}_\d{6}\./);
   return {name:download.suggestedFilename(),mimeType:'application/octet-stream',buffer:await readFile(await download.path())};
  };
  for(const format of ['geojson','kml','kmz','shapefile']){
   await gisInput.setInputFiles(await downloadGis(format));
   await waitGis('ตรงกับแนวเดิม');
   assert.equal(await p.locator('[data-direction-confirm]').isDisabled(),true);
  }
  const fileData=JSON.parse((await downloadGis('geojson')).buffer);
  assert.deepEqual(fileData.features[0].geometry,newPav.geometry);
  assert.equal(fileData.features[0].properties.survey_year,2569);
  assert.equal(fileData.features[0].properties.lane,'L1');
  const importJson=body=>gisInput.setInputFiles({name:'edited.geojson',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(body))});
  const wrongSide=structuredClone(fileData);wrongSide.features[0].properties.side='right';
  await importJson(wrongSide);
  await waitGis('ตรงกับรายการที่เลือก');
  assert.equal(savedPav.length,1);
  const edited=structuredClone(fileData);edited.features[0].geometry.coordinates[0][1]=+(lat+0.000002).toFixed(8);
  await importJson(edited);
  await waitGis('เส้นประสีเข้ม');
  await p.waitForFunction(()=>window.__qaDirectionalDashCount>0);
  await p.locator('[data-direction-close]').click();
  assert.equal(savedPav.length,1);
  await open('pavement','pavement','p1','ready');
  await importJson(edited);
  await waitGis('เส้นประสีเข้ม');
  assert.equal(await p.locator('[data-direction-confirm]').isDisabled(),true);
  await p.locator('[data-direction-preview]:enabled').click();
  assert.equal(savedPav.length,1);
  await p.locator('[data-direction-confirm]:enabled').click();
  await p.getByText('บันทึกและตรวจแนวจากฐานแล้ว').waitFor();
  assert.equal(savedPav.length,2);
  const gisUpdated=await readPav('p1','left');
  assert.equal(gisUpdated.revision,newPav.revision+1);
  assert.deepEqual(gisUpdated.geometry,edited.features[0].geometry);
  assert.deepEqual(await readPav('p1','right'),pavRight);
  assert.deepEqual(await readPav('p2','left'),adjacent);
  assert.deepEqual(await rline('control','s1','s1','left'),afterStale);
  await p.locator('[data-direction-close]').click();
  await db.exec("update public.doh_highway_pavement_segments set km_end_m=19,updated_at=clock_timestamp() where id='p1'");
  const afterLedgerChange=await readPav('p1','left');
  assert.equal(afterLedgerChange.canWrite,true);
  assert.equal(afterLedgerChange.hasStoredGeometry,false);
  assert.notDeepEqual(afterLedgerChange.scope,newPav.scope);
  assert.notDeepEqual(afterLedgerChange.geometry,newPav.geometry,'Never reuse prior geometry from another mileage span');
  await assert.rejects(savePav({...savedPav[0],scope:newPav.scope,expected_revision:2}),/แนวอ้างอิงเปลี่ยน/);
  await open('routes','registry','r1','ready');
  const routeFile=JSON.parse((await downloadGis('geojson')).buffer);
  assert.equal(routeFile.features[0].properties.dataset,'routes');
  assert.equal(routeFile.features[0].properties.section_code,'0100');
  const bulk=structuredClone(routeFile);bulk.features.push(structuredClone(bulk.features[0]));
  await importJson(bulk);
  await waitGis('ไฟล์ต้องมีแนวเดียว');
  assert.equal(await p.locator('[data-direction-confirm]').isDisabled(),true);
  await p.locator('[data-direction-close]').click();
  await open('sections','control','s1','ready');
  const controlFile=JSON.parse((await downloadGis('geojson')).buffer);
  assert.equal(controlFile.features[0].properties.dataset,'sections');
  controlFile.features[0].geometry.coordinates[0][1]=6.701001;
  await importJson(controlFile);
  await waitGis('เส้นประสีเข้ม');
  const savesBeforeControl=saved.length;
  await p.locator('[data-direction-preview]:enabled').click();
  assert.equal(saved.length,savesBeforeControl);
  await p.locator('[data-direction-confirm]:enabled').click();
  await p.getByText('บันทึกและตรวจแนวจากฐานแล้ว').waitFor();
  assert.equal(saved.length,savesBeforeControl+1);
  assert.deepEqual((await rline('control','s1','s1','left')).geometry,controlFile.features[0].geometry);
  assert.deepEqual(await rline('control','s1','s1','right'),beforeRight);
  assert.deepEqual(await rline('control','s2','s2','left'),beforeOther);
  assert.ok(reads.filter(r=>r.owner_type==='control'&&r.section_id==='s1').length>=3);
  assert.ok(vendor.includes('osm')&&vendor.includes('longdo-sdk-stub'));
  assert.deepEqual(unexpected,[]);
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await db.close();if(server.listening)await new Promise(r=>server.close(r));}
});