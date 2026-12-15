import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const scope = 'https://dohpattani.github.io/pn-weekly';
const api = 'iiuearxdsbilcpsfzhyp.supabase.co';
const reads = new Set([
  'pn2_load_branding', 'pn2_load_report_detail', 'pn2_load_screen', 'pn2_load_scope', 'pn2_load_active_workspace',
  'pn2_load_workspace', 'pn2_load_asset_history', 'pn2_highway_list_registry',
  'pn2_highway_list_segments', 'pn2_highway_list_import_batch', 'pn2_highway_pavement_distance_v1'
]);
const expected = process.env.PN_PAVEMENT_EXPECTED ?? 'baseline';
const summary = 'pn2_highway_pavement_distance_v1';

for (const [name, engine, viewport] of [
  ['chromium', chromium, {width:1440,height:900}], ['webkit', webkit,{width:390,height:844}]
]) {
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport, serviceWorkers:'block', locale:'th-TH'});
  const blocked=[];
  await context.route('**/*',r=>{
    const req=r.request(),url=new URL(req.url()),method=req.method(),rpc=url.pathname.split('/').at(-1);
    if(method==='GET'||method==='HEAD'||method==='OPTIONS')return r.continue();
    if(method==='POST'&&url.hostname===api&&url.pathname.startsWith('/rest/v1/rpc/')&&reads.has(rpc))return r.continue();
    if(url.hostname===api)blocked.push(rpc);
    return r.abort();
  });
  const page=await context.newPage();
  const metrics=[], diagnostics=[];
  page.on('requestfailed', req=>{const url=new URL(req.url()); if(url.hostname===api)diagnostics.push([url.pathname.split('/').at(-1),req.failure()?.errorText]);});
  let phase='before-tab';
  const onResponse=async res=>{
    const url=new URL(res.url()),rpc=url.pathname.split('/').at(-1),req=res.request();
    if(url.hostname!==api||req.method()!=='POST')return;
    diagnostics.push([rpc,res.status()]);
    const args=req.postDataJSON();
    if(rpc!==summary&&(rpc!=='pn2_highway_list_segments'||args?.requested_kind!=='pavement'))return;
    const point={phase, kind:rpc===summary?'summary':args?.requested_section_id?'section':'full',http:res.status()};
    metrics.push(point);
    try{point.decoded=(await res.body()).length;point.transferredBody=(await req.sizes()).responseBodySize;}catch{}
  };
  page.on('response',onResponse);
  const until=async predicate=>{
   for(let i=0;i<140;i++){if(predicate())return;await new Promise(r=>setTimeout(r,250));}
   const version=await page.locator('script[src*="app.js?v="]').getAttribute('src',{timeout:2000}).catch(()=>null);
   throw Error(JSON.stringify({expected,name,version,metrics,diagnostics,blocked}));
  };
  await page.goto(scope+'/highways');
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
  assert.deepEqual(blocked,[]);
  console.log(JSON.stringify({expected,browser:name,tabMetrics:metrics}));
  phase='asset-history';
  await page.goto(scope+'/asset-history');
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
  assert.equal(await page.locator('#ah-pavement-table').getByRole('button',{name:/ดูรายละเอียด/}).count(),0);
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
   assert.equal(shown[i][0],start+' – '+end,'ช่วง กม. แถว '+(i+1));
   assert.equal(shown[i][2],lanes,'จำนวนช่องแถว '+(i+1));
   assert.equal(shown[i][6],tambon+' / '+amphoe+' / ปัตตานี','พื้นที่แถว '+(i+1));
   assert.equal(shown[i][7],'บัญชีผิวทาง');
  });
  console.log('0042/0201: all 10 ranges, lane totals/directions and administrative areas match the read-only canonical sample.');
  for(const idx of [1,2]){assert(shown[idx][5].includes('L1:AC.')&&shown[idx][5].includes('R3:AC.'));assert(!/L4:|R4:/.test(shown[idx][5]),'table must not invent surfaces for absent lane records');}
  console.log('Live Asset table preserves recorded L1-R3 surfaces and 4/4 counts with no invented L4/R4 surface.');
  const version=await page.locator('script[src*="app.js?v="]').getAttribute('src');
  assert.deepEqual(blocked,[]);
  console.log(JSON.stringify({expected,browser:name,version,metrics,kpi,assetRows:await page.locator('#ah-pavement-table tbody tr').count()}));
 }finally{await browser.close();}
}
