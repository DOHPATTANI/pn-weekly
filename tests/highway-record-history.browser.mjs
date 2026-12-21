import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createPGliteSupabaseFixture,installPGliteSupabaseFixture } from './pglite-supabase-fixture.mjs';
import { chromium } from 'playwright';
import { applyWorkCodeCatalog,normalizeState } from '../app.js';
import { chromiumLaunchOptions } from '../tools/test-runtime.mjs';
const root=new URL('../',import.meta.url);
const file=name=>readFile(new URL(name,root));
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const db=await createPGliteSupabaseFixture();
const anon=async(sql,params=[])=>db.transaction(async tx=>{await tx.exec('set local role anon');return Object.values((await tx.query(sql,params)).rows[0])[0];});
const hist=(kind,id,offset=0,cutoff=null)=>anon('select public.pn2_highway_record_history_v1($1,$2,$3,$4)',[kind,id,offset,cutoff]);
const geometry={type:'LineString',coordinates:[[101.1,6.72],[101.2,6.8]]};
const route={id:'QA-R01',route_code:'7777',official_name:'ถนนทดสอบใหม่',is_active:true};
const section={id:'QA-S01',route_id:route.id,section_code:'0100',section_name:'ตอนทดสอบใหม่',km_start_m:0,km_end_m:1000,km_direction_status:'ascending',geometry_revision:1,source_system:'manual',reference_geom:geometry,is_active:true};
const pavement={id:'QA-P01',section_id:section.id,survey_year:2569,km_start_m:0,km_end_m:250,surface_type:'AC',side:'both',lane:'all',is_active:true};
const row={id:'QA-W01',section_id:section.id,km_start_m:250,km_end_m:500,row_width_left_m:23,row_width_right_m:19,side:'both',is_active:true};
const html=await file('index.html');
const assets=new Set(Object.keys(JSON.parse(await file('src/manifest.json'))));
const types={js:'text/javascript',css:'text/css',png:'image/png',ttf:'font/ttf',webmanifest:'application/manifest+json'};
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname.replace(/^\/pn-weekly(?=\/|$)/,'');
 if(['/','/highways'].includes(pathname))return res.writeHead(200,{'content-type':'text/html'}).end(html);
 const n=pathname.slice(1),ext=n.split('.').at(-1);
 if(!assets.has(n)&&!['styles.css','style.css','THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'].includes(n))return res.writeHead(404).end();
 try{res.writeHead(200,{'content-type':types[ext]??'application/octet-stream'}).end(await file(n));}catch{res.end();}
});
let browser;
try{
 await installPGliteSupabaseFixture(db);
 await db.exec((await file('supabase/schema.sql')).toString().replace(/\r\n/g,'\n'));
 const migration=(await file('supabase/migrations/20261221080000_highway_record_history_v1.sql')).toString();
 await db.exec(migration);
 await db.query('insert into public.doh_highway_routes(id,route_code,official_name) values($1,$2,$3)',[route.id,route.route_code,route.official_name]);
 await db.query('insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,reference_geom,km_direction_status) values($1,$2,$3,$4,0,1000,$5,$6)',[section.id,route.id,section.section_code,section.section_name,geometry,'ascending']);
 const audit=async(kind,id,action,before,after)=>db.query('insert into public.doh_highway_audit_log(entity_kind,entity_id,action,before_doc,after_doc) values($1,$2,$3,$4,$5)',[kind,id,action,before,after]);
 await audit('route',route.id,'update',{official_name:'ถนนทดสอบเดิม'},{official_name:route.official_name});
 await audit('section',section.id,'update',{section_name:'ตอนทดสอบเดิม'},{section_name:section.section_name});
 await audit('section',section.id,'pavement_update',{id:pavement.id,details:{lanes_left:1,lane_details:[{lane:'L1',surface_type:'DBST'}]},note:'ไม่ควรเผยแพร่'},{id:pavement.id,details:{lanes_left:2,lane_details:[{lane:'L1',surface_type:'AC'}]}});
 await audit('section',section.id,'pavement_update',{id:'OTHER-PAVE',surface_type:'OTHER_SENTINEL'},{id:'OTHER-PAVE',surface_type:'AC'});
 await audit('section',section.id,'row_update',{id:row.id,row_width_left_m:20},{id:row.id,row_width_left_m:23});
 await audit('section',section.id,'import_batch_commit',{id:'BATCH-SENTINEL'},{id:'BATCH-SENTINEL'});
 for(let i=0;i<41;i++)await audit('section',section.id,'import_row_update',{id:'QA-PAGE',row_width_left_m:i},{id:'QA-PAGE',row_width_left_m:i+1});
 const first=await hist('row','QA-PAGE'),second=await hist('row','QA-PAGE',40,first.snapshotAt);
 assert.equal(first.entries.length,40);assert.equal(first.nextOffset,40);assert.equal(second.entries.length,1);
 assert.equal(new Set([...first.entries,...second.entries].map(x=>x.id)).size,41);
 assert.equal((await hist('pavement',pavement.id)).entries.length,1);
 assert.equal((await hist('section',section.id)).entries.length,1);
 assert.match(JSON.stringify((await hist('pavement',pavement.id)).entries),/DBST/);
 assert.doesNotMatch(JSON.stringify(await hist('pavement',pavement.id)),/OTHER_SENTINEL|ไม่ควรเผยแพร่/);
 assert.equal((await hist('pavement','missing')).entries.length,0);
 await assert.rejects(hist('unknown',row.id),/ระบุรายการประวัติไม่ถูกต้อง/);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({...chromiumLaunchOptions(chromium),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1363,height:920},serviceWorkers:'block'});
 let writes=0,failOnce=true;
 const unexpected=[],errors=[];
 page.setDefaultTimeout(7500);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async call=>{
  const u=new URL(call.request().url());
  if(u.origin===origin)return call.continue();
  if(!u.hostname.endsWith('.supabase.co'))return call.abort();
  const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'};
  if(call.request().method()==='OPTIONS')return call.fulfill({status:204,headers});
  const done=(value,status=200)=>call.fulfill({status,headers,json:value}),k=u.pathname.split('/').at(-1),p=call.request().postDataJSON()??{};
  if(['pn2_load_scope','pn2_load_screen','pn2_load_active_workspace','pn2_load_workspace'].includes(k))return done(workspace);
  if(k==='pn2_load_branding')return done({});
  if(k==='pn2_highway_list_registry')return done({routes:[route],sections:[section],audit:[]});
  if(k==='pn2_highway_pavement_distance_v1')return done({kind:'pavement-distance-v1',segments:[]});
  if(k==='pn2_highway_list_import_batch')return done({batch:null,rows:[]});
  if(k==='pn2_highway_list_segments')return done({kind:p.requested_kind,section_id:p.requested_section_id??null,segments:p.requested_kind==='pavement'?[pavement]:[row]});
  if(k==='pn2_highway_record_history_v1'){
   if(p.record_kind==='row'&&failOnce){failOnce=false;return done({message:'fixture fail'},500);}
   return done(await hist(p.record_kind,p.record_id,p.page_offset,p.snapshot_at));
  }
  if(k==='pn2_highway_toggle_active'){
   writes++;const r=await anon('select public.pn2_highway_toggle_active($1,$2,$3)',[p.entity_kind,p.target_id,p.next_active]);route.is_active=p.next_active;return done(r);
  }
  unexpected.push(k);return call.abort();
 });
 await page.goto(origin+'/highways');
 const drawer=page.locator('.hw-audit-drawer');
 const open=async(tab,kind,id)=>{
  await page.locator('[data-hw-tab="'+tab+'"]').click();
  const icon=page.locator('[data-hw-audit-entity="'+kind+':'+id+'"]'),manage=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
  await icon.waitFor({state:'attached'});
  if(await manage.isVisible()&&await manage.getAttribute('aria-pressed')==='false')await manage.click();
  assert.equal(await icon.getAttribute('aria-label'),'ดูประวัติ');
  await icon.click();await drawer.waitFor();return icon;
 };
 for(const [tab,kind,id,label,oldValue,newValue] of [
  ['routes','route',route.id,'ชื่อสายทาง','ถนนทดสอบเดิม','ถนนทดสอบใหม่'],
  ['sections','section',section.id,'ชื่อตอน','ตอนทดสอบเดิม','ตอนทดสอบใหม่'],
  ['pavement','pavement',pavement.id,'จำนวนเลนซ้าย','เดิม: 1','ใหม่: 2'],
  ['row','row',row.id,'ความกว้างซ้าย (ม.)','เดิม: 20','ใหม่: 23']
 ]){
  const icon=await open(tab,kind,id);
  if(kind==='row'){
   await drawer.getByRole('alert').waitFor();
   assert.doesNotMatch(await drawer.textContent(),/ไม่พบประวัติ/);
   await drawer.getByRole('button',{name:'ลองใหม่'}).click();
  }
  await drawer.getByText(label,{exact:true}).waitFor();
  const content=await drawer.textContent();assert.ok(content.includes(oldValue));assert.ok(content.includes(newValue));assert.ok(!content.includes('OTHER_SENTINEL'));
  await page.keyboard.press('Escape');await drawer.waitFor({state:'detached'});
  await icon.evaluate(el=>{if(document.activeElement!==el)throw Error('History focus not restored');});
 }
 assert.equal(writes,0);
 await page.locator('[data-hw-tab="routes"]').click();
 const toggle=page.getByRole('switch',{name:'สถานะสายทาง 7777'});
 assert.equal(await toggle.getAttribute('aria-checked'),'true');
 assert.equal(await toggle.locator('xpath=ancestor::tr').locator('.row-actions [role="switch"]').count(),0);
 await toggle.click();await page.locator('#modal[open]').getByRole('button',{name:'ยกเลิก',exact:true}).click();
 assert.equal(writes,0);assert.equal(await toggle.getAttribute('aria-checked'),'true');
 await toggle.click();await page.locator('#modal[open]').getByRole('button',{name:'ยืนยัน',exact:true}).click();
 await page.locator('#modal[open]').waitFor({state:'detached'});
 assert.equal(writes,1);assert.equal((await hist('route',route.id)).entries[0].afterDoc.is_active,false);
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('PASS: four per-row histories, Thai labels, recovery, focus, no cross-row records, page boundaries, and actual route switch confirmation');
}finally{await browser?.close();await db.close();if(server.listening)await new Promise(resolve=>server.close(resolve));}
