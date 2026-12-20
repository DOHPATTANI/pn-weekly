import {makeRowEndpointDB,sectionBasis,sectionGeometry} from './fixture.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:sectionBasis.route_code,official_name:'สายสมมุติสำหรับเทสต์',is_active:true};
const section={...sectionBasis,route_id:road.id,section_name:'ช่วงสมมุติสำหรับเทสต์',reference_geom:sectionGeometry,is_active:true};
const seeds=[{id:'qa-row-1',section_id:section.id,km_start_m:69759,km_end_m:69837,side:'both',row_width_left_m:17,row_width_right_m:19},{id:'qa-row-2',section_id:section.id,km_start_m:69837,km_end_m:74900,side:'both',row_width_left_m:27,row_width_right_m:26}].map(row=>({...row,legal_reference:'Synthetic QA only',is_active:true}));
const asset=new Set(['index.html','app.js','report-output.js','dashboard-page.js','roadnet.js','highway-controller.js','highway-page.js','weekly-page.js','projects-page.js','asset-history-page.js','p301-page.js','reports-page.js','style.css','styles.css','pavement-ledger.js','THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png']);
const manifest=JSON.parse(await readFile('src/manifest.json','utf8'));
for(const file of Object.keys(manifest))asset.add(file);
const contentTypes={js:'text/javascript',css:'text/css',ttf:'font/ttf',html:'text/html',png:'image/png',webmanifest:'application/manifest+json'};
const server=createServer(async (req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const name=pathname.endsWith('/highways')||pathname==='/'?'index.html':pathname.slice(1).replace(/^pn-weekly\//,'');
 if(!asset.has(name)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',contentTypes[name.split('.').at(-1)]??'application/octet-stream');
 res.end(await readFile(name));
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const local='http://127.0.0.1:'+server.address().port;
let browser,db;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 for(const width of [1280,390]){
  if(db)await db.close();db=await makeRowEndpointDB();let supportedDraft=false,draftReads=0,draftWrites=0;
 const page=await browser.newPage({viewport:{width,height:920},serviceWorkers:'block'}),unexpected=[],remote=[],errors=[],called=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  let supported=true;
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===local)return route.continue();
   if(!url.hostname.endsWith('.supabase.co')){remote.push(url.hostname);return route.abort();}
   const rpc=url.pathname.split('/').at(-1);called.push(rpc);
   if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
   if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[road],sections:[supported?section:{...section,geometry_revision:2}],audit:[]}});
   if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
   if(rpc==='pn2_highway_read_row_endpoint_draft_v1'||rpc==='pn2_highway_save_row_endpoint_draft_v1'){
    if(!supportedDraft)return route.fulfill({status:404,json:{code:'PGRST202',message:'no capability'}});
    const {target_segment_id,expected,proposed_coordinates}=route.request().postDataJSON();
    const id={'qa-row-1':'selected','qa-row-2':'next'}[target_segment_id];
    try{
     const [sql,params]=rpc.includes('_read_')?
      ['select public.pn2_highway_read_row_endpoint_draft_v1($1) as result',[id]] :
      ['select public.pn2_highway_save_row_endpoint_draft_v1($1,$2::jsonb,$3::jsonb) as result',[id,JSON.stringify(expected),JSON.stringify(proposed_coordinates)]];
     if(rpc.includes('_read_'))draftReads++;else draftWrites++;
     const data=await db.query(sql,params);return route.fulfill({json:data.rows[0].result});
    }catch(e){return route.fulfill({status:409,json:{code:e.code,message:e.message}});}
   }
   if(rpc==='pn2_highway_list_segments'){const kind=route.request().postDataJSON().requested_kind||'pavement';return route.fulfill({json:{kind,section_id:null,segments:kind==='row'?seeds:[]}});}
   unexpected.push(rpc);return route.abort();
  });
  const enter=async()=>{await page.goto(local+'/highways');await page.locator('[data-hw-tab="row"]').click();
   const btn=page.locator('[data-hw-mobile-pane=table]');if(await btn.isVisible())await btn.click();
   try{await page.locator('[data-hw-select-row=qa-row-1]').waitFor();}catch(e){console.error(JSON.stringify({width,called,errors,unexpected,remote,body:(await page.locator('#app').innerText()).slice(0,2600)}));throw e;}
  };
  await enter();
  const btn=id=>page.locator('[data-row-area-preview='+id+']'),dialog=page.getByRole('dialog');
  const open=async id=>{if(!await btn(id).isVisible()){const manage=page.locator('[data-highway-table-manage]'); if(await manage.count()===1)await manage.click();}try{await btn(id).click();await dialog.waitFor();}catch(e){console.error(JSON.stringify({width,errors,unexpected,box:await btn(id).evaluate(el=>[el,...(function*(x){while(x.parentElement){x=x.parentElement;yield x;}})(el)].slice(0,12).map(x=>[x.tagName,x.className,x.dataset.tableOwner,getComputedStyle(x).display])),actions:await page.locator('[data-highway-table-manage]').count()}));throw e;}};
  const preview=()=>dialog.getByRole('button',{name:'ดูตัวอย่าง'}).click();
  const save=()=>dialog.getByRole('button',{name:'ยังไม่เปิดบันทึกร่าง',exact:true});
  await open('qa-row-1');
  assert.match(await dialog.textContent(),/กม. 69\+759 – 69\+837/);
  assert.match(await dialog.textContent(),/จุด A\/B วางตามสัดส่วน/);
  assert.match(await dialog.textContent(),/ไม่ใช่ตำแหน่งหลัก กม. ที่รังวัด/);
  assert.equal(await save().isDisabled(),true);
  const figure=dialog.locator('svg');
  assert.ok((await figure.locator('polyline').getAttribute('points')).split(' ').length>=2);
  await preview();
  assert.match(await dialog.textContent(),/ประมาณ [1-9][0-9,.]* ตร.ม./);
  assert.equal(await save().isDisabled(),true);
  const field=dialog.getByRole('textbox',{name:'พิกัดจุด B'});
  const old=await field.inputValue();
  const [lat,lon]=old.split(',').map(Number);
  await field.fill([lat+0.00005,lon].join(', '));
  await preview();
  assert.match(await dialog.textContent(),/พิกัดร่างยังไม่ยืนยัน ไม่คำนวณพื้นที่/);
  assert.match(await dialog.textContent(),/จุดร่วมเกี่ยวข้อง 1 รายการ/);
  assert.equal(await save().isDisabled(),true);
  await dialog.getByRole('button',{name:'ยกเลิก'}).click();
  await open('qa-row-1');
  assert.equal(await field.inputValue(),old);
  await dialog.getByRole('button',{name:'ยกเลิก'}).click();
  supported=false;await enter();
  assert.equal(await page.locator('[data-row-area-preview]').count(),0);
  // Return to the exact axis; now allow the additive SQL RPCs against disposable PostgreSQL only.
  supported=true;supportedDraft=true;await enter();await open('qa-row-1');
  const draftSave=dialog.getByRole('button',{name:'บันทึกร่าง',exact:true});
  await draftSave.waitFor();assert.equal(await draftSave.isDisabled(),true);assert.equal(draftWrites,0);
  const [aa,bb]=(await field.inputValue()).split(',').map(Number);
  await field.fill([aa+.00005,bb].join(', '));await preview();assert.equal(draftWrites,0);
  assert.equal(await draftSave.isEnabled(),true);await draftSave.click();
  await dialog.getByText('บันทึกร่างและตรวจยืนยันแล้ว ไม่ได้แก้ทะเบียนหรือพื้นที่จริง',{exact:true}).waitFor();
  assert.equal(draftWrites,1);assert.ok(draftReads>=2);
  await dialog.getByRole('button',{name:'ยกเลิก'}).click();await open('qa-row-1');
  await dialog.getByText('เปิดร่างพิกัดที่บันทึกไว้ ไม่ใช่ผลรังวัด',{exact:true}).waitFor();
  assert.ok(Math.abs(Number((await field.inputValue()).split(',')[0])-(aa+.00005))<1e-8);
  const [others]=(await db.query("select count(*)::int as count from public.doh_highway_row_endpoint_drafts_v1 where segment_id<>'selected'")).rows;
  assert.equal(others.count,0);
  await db.exec("update public.doh_highway_row_segments set updated_at='2026-12-20T18:00Z',row_width_left_m=25 where id='selected'");
  await field.fill([aa+.00007,bb].join(', '));await preview();await draftSave.click();
  await dialog.getByText(/ยังยืนยันการบันทึกร่างไม่ได้/).waitFor();
  assert.equal(draftWrites,2);assert.equal(await dialog.getByRole('button',{name:'เปิดร่างใหม่ก่อนบันทึก'}).isDisabled(),true);
  const [last]=(await db.query("select revision from public.doh_highway_row_endpoint_drafts_v1 where segment_id='selected'")).rows;
  assert.equal(last.revision,1);
  await dialog.getByRole('button',{name:'ยกเลิก'}).click();
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('Chromium '+width+' PASS (synthetic single-line axis, official labels intact, proportional markers disclosed, estimated m² only, edited draft no area/no write, unsupported capability preview-only, SQL-backed draft save, readback/reopen, stale-row rejection, no nonfixture writes, unexpected RPC count=0; external asset hosts blocked='+[...new Set(remote)].join(',')+')');
  await page.close();
 }
}finally{await db?.close();await browser?.close();await new Promise(resolve=>server.close(resolve));}
