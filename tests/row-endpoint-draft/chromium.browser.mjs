import {sectionBasis,sectionGeometry} from './fixture.mjs';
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
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 for(const width of [1280,390]){
  // Keep the formerly eligible 0042/0201 source to guard against reopening the retired UI.
 const page=await browser.newPage({viewport:{width,height:920},serviceWorkers:'block'}),unexpected=[],remote=[],errors=[],called=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin===local)return route.continue();
   if(!url.hostname.endsWith('.supabase.co')){remote.push(url.hostname);return route.abort();}
   const rpc=url.pathname.split('/').at(-1);called.push(rpc);
   if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
   if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[road],sections:[section],audit:[]}});
   if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
   if(rpc==='pn2_highway_list_segments'){const kind=route.request().postDataJSON().requested_kind||'pavement';return route.fulfill({json:{kind,section_id:null,segments:kind==='row'?seeds:[]}});}
   unexpected.push(rpc);return route.abort();
  });
  const enter=async()=>{await page.goto(local+'/highways');await page.locator('[data-hw-tab="row"]').click();
   const btn=page.locator('[data-hw-mobile-pane=table]');if(await btn.isVisible())await btn.click();
   try{await page.locator('[data-hw-select-row=qa-row-1]').waitFor();}catch(e){console.error(JSON.stringify({width,called,errors,unexpected,remote,body:(await page.locator('#app').innerText()).slice(0,2600)}));throw e;}
  };
  await enter();
  const manage=page.locator('[data-highway-table-manage]');
  if(await manage.isVisible())await manage.click();
  assert.equal(await page.locator('[data-row-area-preview]').count(),0);
  assert.equal(await page.getByText('ดูร่างพื้นที่เขตทาง',{exact:true}).count(),0);
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.ok(!asset.has('row-area-preview.js'),'Retired UI must not be bundled');
  if(width===1280){
   const btn=page.locator('[data-row-map-edit="qa-row-1"]');
   assert.equal(await btn.textContent(),'แนวเส้น');
   assert.equal(await btn.evaluate(el=>el.nextElementSibling?.hasAttribute('data-hw-map-row')),true);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  console.log('Chromium '+width+' PASS (retired ROW window and capability removed)');
  await page.close();
 }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
