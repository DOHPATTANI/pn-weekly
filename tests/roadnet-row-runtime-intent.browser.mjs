import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';

const server=createServer(async(req,res)=>{
 const name=req.url.split('?')[0];
 if(name==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<dialog id="modal"></dialog>');
 if(!['/src/highway-controller.js','/src/highway-rules.js','/src/ledger-review.js'].includes(name))return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(new URL('..'+name,import.meta.url)));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch(chromiumLaunchOptions(chromium));
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(origin);
 await page.evaluate(async()=>{
  const {createHighwayController}=await import('/src/highway-controller.js');
  const {makeLedgerSaveSession}=await import('/src/ledger-review.js');
  const {formatKmPlusFromMetres,parseKmMetresStrict}=await import('/src/highway-rules.js');
  const $=value=>document.querySelector(value);
  const routes=[{id:'r',route_code:'0042',official_name:'Synthetic route'}];
  const sections=[{id:'s',route_id:'r',section_code:'0201',km_start_m:0,km_end_m:5000}];
  const rows=[{id:'fixture-row',section_id:'s',km_start_m:1000,km_end_m:1200,side:'left',row_width_left_m:8,row_width_right_m:9}];
  window.fixture={calls:[],writes:0,fail:false,connection:{id:'fixture-A'}};
  const opts={view:'highways',cloudMode:true,online:true,render:()=>{},year:2569,$,esc:String,
   DEFAULT_HIGHWAY_CONFIG:{defaultProvince:'ปัตตานี'},PN_PAVEMENT_FORM_FIELDS:[],formatControlSectionOption:()=> 'Synthetic section',
   formatKmPlusFromMetres,parseKmMetresStrict,makeLedgerSaveSession,
   filterRoadnetSampleSegments:rows=>rows??[],
   filterRoadnetSampleRegistry:registry=>({registry,excluded:new Set()}),
   modal:(title,html)=>{const node=$('#modal');if(node.open)node.close();node.innerHTML=html;node.showModal();},
   withButtonLock:async(button,work,onError)=>{try{await work();}catch(e){onError(e);}},
   renderCsvReviewPanel:({rows})=>'<output data-proof-review>'+rows.map(item=>item.status+':'+item.label).join(',')+'</output>',
   cloud:{config:()=>window.fixture.connection,loadHighwayRegistryCloud:async()=>({routes,sections,audit:[]}),
    loadHighwaySegmentsCloud:async({kind})=>{
     window.fixture.calls.push(kind);
     return kind==='row'&&window.fixture.fail?{}:{kind,section_id:null,segments:kind==='row'?rows:[]};},
    upsertHighwayRowCloud:async()=>{window.fixture.writes++;throw Error('must not write');},
    commitHighwayImportCloud:async()=>{window.fixture.writes++;throw Error('must not write');}
  }};
  window.fixture.active=createHighwayController(opts,{fixtureRowReads:true});
  window.fixture.legacy=createHighwayController(opts);
 });
 await page.evaluate(()=>window.fixture.active.loadHighwayRegistry({silent:true}));
 assert.deepEqual(await page.evaluate(()=>window.fixture.calls),['pavement']);
 assert.equal(await page.evaluate(()=>window.fixture.active.rowStatus()),'idle');
 await page.evaluate(()=>window.fixture.active.openPnPublicManualDialog());
 await page.locator('#pn-manual-form [name=dataset]').selectOption('row');
 await page.locator('#pn-manual-form [name=sectionId]').selectOption('s');
 await page.locator('#pn-manual-form [name=segmentId] option[value=fixture-row]').waitFor({state:'attached'});
 await page.locator('#pn-manual-form [name=segmentId]').selectOption('fixture-row');
 const width=page.locator('[data-manual-field=row_width_left_m]');
 await width.waitFor();
 assert.equal(await width.inputValue(),'8');
 assert.deepEqual(await page.evaluate(()=>window.fixture.calls),['pavement','row']);
 await page.locator('#pn-manual-form [data-close]').click();

 await page.evaluate(()=>window.fixture.active.openPnPublicCsvDialog({rowEntry:true,sectionId:'s'}));
 await page.locator('[name=kmStart]').fill('0+200');
 await page.locator('[name=kmEnd]').fill('0+350');
 await page.locator('[data-csv-prepare]').click();
 await page.locator('[data-proof-review]').waitFor();
 assert.match(await page.locator('[data-proof-review]').textContent(),/^new:/);
 assert.deepEqual(await page.evaluate(()=>window.fixture.calls),['pavement','row','row']);
 await page.locator('#pn-csv-form [data-close]').click();

 await page.evaluate(()=>{window.fixture.connection={id:'fixture-B'};window.fixture.fail=true;
  window.fixture.active.openPnPublicCsvDialog({rowEntry:true,sectionId:'s'});});
 await page.locator('[name=kmStart]').fill('0+200');
 await page.locator('[name=kmEnd]').fill('0+350');
 await page.locator('[data-csv-prepare]').click();
 await page.waitForFunction(()=>document.querySelector('[data-csv-message]').textContent.includes('ยังไม่สามารถตรวจบัญชีเขตทาง'));
 assert.equal(await page.locator('[data-proof-review]').count(),0);
 assert.equal(await page.evaluate(()=>window.fixture.active.rowStatus()),'idle');
 await page.evaluate(()=>{window.fixture.fail=false;window.fixture.calls=[];});
 await page.evaluate(()=>window.fixture.legacy.loadHighwayRegistry({silent:true}));
 assert.deepEqual(await page.evaluate(()=>window.fixture.calls),['pavement','row']);
 assert.equal(await page.evaluate(()=>window.fixture.legacy.rowStatus()),null);
 assert.equal(await page.evaluate(()=>window.fixture.writes),0);
 assert.deepEqual(errors,[]);
 console.log('Chromium mobile fixture: generic ROW form loaded first, warm CSV preview refreshed, uncertain preview suppressed, legacy stayed eager, zero writes.');
}finally{
 await browser?.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}
