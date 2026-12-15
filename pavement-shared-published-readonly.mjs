import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium, webkit } from 'playwright';

const scope = 'https://dohpattani.github.io/pn-weekly';
const api = 'iiuearxdsbilcpsfzhyp.supabase.co';
const reads = new Set([
  'pn2_load_branding', 'pn2_load_report_detail', 'pn2_load_screen', 'pn2_load_scope', 'pn2_load_active_workspace',
  'pn2_load_workspace', 'pn2_load_asset_history', 'pn2_highway_list_registry',
  'pn2_highway_list_segments', 'pn2_highway_list_import_batch', 'pn2_highway_pavement_distance_v1'
]);
const expected = 'optimized';
const pins = JSON.parse(process.env.PN306_PINS ?? '{}');
for (const name of ['app.js','asset-history-page.js','highway-page.js','roadnet.js','styles.css','highway-controller.js']) assert.match(pins[name] ?? '', /^[a-f0-9]{40}$/, 'missing/invalid pin: '+name);
const gitSHA = bytes => createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
async function waitForExactPages(){
 let last;
 for(let count=0; count<120; count++){
  try {
   const indexURL = scope+'/?pn306_gate='+Date.now();
   const index = await fetch(indexURL,{cache:'no-store',signal:AbortSignal.timeout(12000)});
   assert(index.ok);
   const html = await index.text();
   const script = /src="([^"]*app\.js\?v=[^"]+)"/.exec(html)?.[1];
   const stylesheet = /href="([^"]*styles\.css\?v=[^"]+)"/.exec(html)?.[1];
   assert(script && stylesheet, 'Versioned app and CSS required');
   await Promise.all(Object.entries(pins).map(async ([name,want])=>{
    const url = name==='app.js'?new URL(script,scope+'/'):name==='styles.css'?new URL(stylesheet,scope+'/'):new URL(name,scope+'/');
    const res = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    assert(res.ok,String(url));
    assert.equal(gitSHA(Buffer.from(await res.arrayBuffer())),want,name);
   }));
   return;
  }catch(error){last=error;}
  await pause(5000);
 }
 throw Error('Exact Pages files never became available', {cause:last});
}
await waitForExactPages();
const summary = 'pn2_highway_pavement_distance_v1';

for (const [name, engine, viewport] of [
  ['chromium', chromium, {width:1440,height:900}], ['webkit', webkit,{width:390,height:844}]
]) {
 if (process.env.PN306_ENGINE && process.env.PN306_ENGINE!==name) continue;
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport, serviceWorkers:'block', locale:'th-TH'});
  const blocked=[], loaded=new Map();
  await context.route('**/*',r=>{
    const req=r.request(),url=new URL(req.url()),method=req.method(),rpc=url.pathname.split('/').at(-1);
    if(method==='GET'||method==='HEAD'||method==='OPTIONS')return r.continue();
    if(method==='POST'&&url.hostname===api&&url.pathname.startsWith('/rest/v1/rpc/')&&reads.has(rpc))return r.continue();
    if(url.hostname===api)blocked.push(rpc);
    return r.abort();
  });
  const page=await context.newPage();
  page.on('response',res=>{
   const url = new URL(res.url()), file=url.pathname.split('/').at(-1);
   if(url.origin===new URL(scope).origin && Object.hasOwn(pins,file)) loaded.set(file,res.body());
  });
  const assertLoaded=async (...files)=>{
   for (const file of files) {
    for(let i=0;i<80&&!loaded.has(file);i++) await pause(250);
    assert(loaded.has(file),'missing browser response for '+file);
    assert.equal(gitSHA(await loaded.get(file)),pins[file], 'browser bytes '+file);
   }
  };
  const metrics=[], diagnostics=[];
  let scopedReceipt;
  page.on('requestfailed', req=>{const url=new URL(req.url()); if(url.hostname===api)diagnostics.push([url.pathname.split('/').at(-1),req.failure()?.errorText]);});
  let phase='before-tab';
  const onResponse=async res=>{
    const url=new URL(res.url()),rpc=url.pathname.split('/').at(-1),req=res.request();
    if(url.hostname!==api||req.method()!=='POST')return;
    diagnostics.push([rpc,res.status()]);
    const args=req.postDataJSON();
    if(rpc!==summary&&(rpc!=='pn2_highway_list_segments'||args?.requested_kind!=='pavement'))return;
    const point={phase, kind:rpc===summary?'summary':args?.requested_section_id?'section':'full',http:res.status(),sectionId:args?.requested_section_id};
    metrics.push(point);
    try{
      const body=await res.body();
      if(point.phase==='asset-history' && point.kind==='section' && point.http===200) scopedReceipt=JSON.parse(body);
      point.decoded=body.length;
      point.transferredBody=(await req.sizes()).responseBodySize;
    }catch{}
  };
  page.on('response',onResponse);
  const until=async predicate=>{
   for(let i=0;i<140;i++){if(predicate())return;await new Promise(r=>setTimeout(r,250));}
   const version=await page.locator('script[src*="app.js?v="]').getAttribute('src',{timeout:2000}).catch(()=>null);
   throw Error(JSON.stringify({expected,name,version,metrics,diagnostics,blocked}));
  };
  await page.goto(scope+'/highways');
  await assertLoaded('app.js','styles.css');
  const tab=page.locator('[data-hw-tab="pavement"]');
  await tab.waitFor({timeout:20000});
  await until(()=>metrics.some(m=>m.phase==='before-tab'&&m.kind===(expected==='baseline'?'full':'summary')&&m.http===200&&m.decoded>0));
  phase='first-tab';
  await tab.click();
  await page.locator('[data-hw-pavement-layout]').waitFor({timeout:20000});
  const mobileTable=page.locator('[data-hw-mobile-pane="table"]').filter({visible:true});
  if (await mobileTable.count())await mobileTable.first().click();
  await page.locator('[data-hw-pavement-layout] tbody tr').filter({hasText:/69\+759/}).first().waitFor({timeout:20000});
  if(expected==='optimized')await until(()=>metrics.some(m=>m.phase==='first-tab'&&m.kind==='full'&&m.http===200&&m.decoded>0));
  phase='reopen-tab';
  await page.locator('[data-hw-tab="search"]').click();
  await tab.click();
  await page.locator('[data-hw-pavement-layout]').waitFor({timeout:20000});
  assert.deepEqual(metrics.filter(m=>m.phase==='before-tab').map(m=>m.kind),[expected==='baseline'?'full':'summary']);
  assert.deepEqual(metrics.filter(m=>m.phase==='first-tab').map(m=>m.kind),expected==='baseline'?[]:['full']);
  assert.equal(metrics.filter(m=>m.phase==='reopen-tab').length,0);
  await assertLoaded('highway-page.js','highway-controller.js','roadnet.js');
  const registryHeaders=await page.locator('[data-hw-pavement-layout] [data-pavement-table] thead th').allTextContents();
  assert(registryHeaders.length>=4);
  assert.deepEqual(blocked,[]);
  console.log(JSON.stringify({expected,browser:name,tabMetrics:metrics}));
  phase='asset-history';
  loaded.clear();
  await page.goto(scope+'/asset-history');
  await assertLoaded('app.js','styles.css','asset-history-page.js');
  const select=page.locator('select[name="historyAsset"]');
  const value=await select.locator('option').filter({hasText:/0042.*0201.*นาจวก/}).first().getAttribute('value',{timeout:20000});
  assert(value);
  if(await select.inputValue()!==value)await select.selectOption(value,{force:true});
  const diagram=page.locator('#roadViewport');
  await diagram.waitFor({timeout:20000});
  assert((await diagram.locator('title').filter({hasText:/77\+300.*77\+811.*L4:ไม่ระบุ.*R4:ไม่ระบุ/}).count())>0);
  await page.locator('[data-section-two-lane-distance]').first().waitFor({timeout:10000});
  const kpi=await page.locator('[data-section-two-lane-distance]').allTextContents();
  const toggle=page.locator('#toggle-ah-segments');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
  const matches=page.locator('#ah-pavement-table tbody tr').filter({hasText:/77\+300.*77\+811/});
  await matches.first().waitFor({timeout:15000});
  assert((await matches.first().innerText()).includes('โคกโพธิ์'));
  const table=page.locator('#ah-pavement-table table[data-pavement-table]');
  const headers=await table.locator('thead th').allTextContents();
  assert.deepEqual(headers,['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','พื้นที่']);
  assert.deepEqual(headers,registryHeaders.slice(0,4));
  assert.equal(await table.locator('button,a,[role="button"],[data-row-action],[data-toggle-manage]').count(),0);
  await until(()=>metrics.some(m=>m.phase==='asset-history'&&m.kind==='section'&&m.http===200&&m.decoded>0));
  assert(scopedReceipt && Array.isArray(scopedReceipt.segments));
  const scoped=metrics.filter(m=>m.phase==='asset-history'&&m.kind!=='summary');
  assert.equal(scoped.length,1);
  assert.deepEqual([scoped[0].kind,scoped[0].sectionId],['section',scopedReceipt.section_id]);
  assert.equal(scopedReceipt.segments.length,10);
  assert(scopedReceipt.segments.every(row=>row.route_code==='0042'&&row.section_code==='0201'));
  const sample=scopedReceipt.segments.find(row=>row.km_start_m===77300&&row.km_end_m===77811);
  assert(sample);
  const recorded=sample.lane_details.filter(item=>item.lane&&(item.surface_type||item.surfaceType));
  assert(recorded.length>0);
  const rendered=await matches.first().locator('.hw-pav-surface').innerText();
  for (const item of recorded) assert(rendered.includes(item.lane+':'+(item.surface_type||item.surfaceType)), 'recorded lane missing');
  assert(!recorded.some(item=>/^[LR]4$/.test(item.lane)));
  assert.doesNotMatch(rendered, /[LR]4:/);
  const expectedLedger=[
   ['69+759','77+300','2 (1/1)','โคกโพธิ์','โคกโพธิ์'],
   ['77+300','77+811','8 (4/4)','โคกโพธิ์','โคกโพธิ์'],
   ['77+811','78+700','8 (4/4)','โคกโพธิ์','โคกโพธิ์'],
   ['78+700','79+610','2 (1/1)','มะกรูด','โคกโพธิ์'],
   ['79+610','81+870','4 (2/2)','มะกรูด','โคกโพธิ์'],
   ['81+870','83+605','2 (1/1)','มะกรูด','โคกโพธิ์'],
   ['83+605','87+600','4 (2/2)','นาเกตุ','โคกโพธิ์'],
   ['87+600','88+280','4 (2/2)','บ่อทอง','หนองจิก'],
   ['88+280','89+919','4 (2/2)','บ่อทอง','หนองจิก'],
   ['89+919','90+000','4 (2/2)','บางเขา','หนองจิก']
  ];
  const shown=await page.locator('#ah-pavement-table tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(c=>c.textContent.trim())));
  assert.equal(shown.length,expectedLedger.length);
  expectedLedger.forEach(([start,end,lanes,tambon,amphoe],i)=>{
   assert.equal(shown[i].length,4,'number of cells '+(i+1));
   assert.match(shown[i][0],/ทล\. 0042 · 0201/,'สายทางและตอน แถว '+(i+1));
   assert(shown[i][1].startsWith(start+' – '+end+'ระยะทาง '),'ช่วง กม. แถว '+(i+1));
   const [,total,left,right] = /^(\d+) \((\d+)\/(\d+)\)$/.exec(lanes);
   assert(shown[i][2].includes(total+' ช่อง · ซ้าย '+left+' / ขวา '+right),'จำนวนช่องแถว '+(i+1));
   assert.equal(shown[i][3],'ต.'+tambon+' · อ.'+amphoe+' · จ.ปัตตานี','พื้นที่แถว '+(i+1));
  });
  console.log('0042/0201: all 10 ranges, lane totals/directions and administrative areas match the read-only canonical sample.');
  const version=await page.locator('script[src*="app.js?v="]').getAttribute('src');
  assert.deepEqual(blocked,[]);
  console.log(JSON.stringify({expected,browser:name,version,metrics,kpi,assetRows:await page.locator('#ah-pavement-table tbody tr').count()}));
 }finally{await browser.close();}
}
