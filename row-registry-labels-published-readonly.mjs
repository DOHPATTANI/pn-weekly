import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium, webkit } from 'playwright';

const site='https://dohpattani.github.io/pn-weekly';
const api='iiuearxdsbilcpsfzhyp.supabase.co';
const registryRPC='pn2_highway_list_registry', segmentsRPC='pn2_highway_list_segments';
const allowedReads=new Set([
 'pn2_load_branding','pn2_load_report_detail','pn2_load_screen','pn2_load_scope','pn2_load_active_workspace','pn2_load_workspace',
 registryRPC,segmentsRPC,'pn2_highway_list_import_batch','pn2_highway_pavement_distance_v1'
]);
const pins=JSON.parse(process.env.PN316_PINS??'{}');
for(const name of ['app.js','styles.css','roadnet.js','highway-controller.js','highway-page.js'])
 assert.match(pins[name]??'',/^[a-f0-9]{40}$/,'Missing pinned build hash: '+name);
const gitSHA=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const origins=new Map();
async function waitForExactPages(){
 let last;
 for(let i=0;i<120;i++){
  try{
   const resp=await fetch(site+'/?pn316_gate='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(12000)});
   assert(resp.ok,'Versioned page must load');
   const html=await resp.text();
   origins.set('app.js',/src="([^"]*app\.js\?v=[^"]+)"/.exec(html)?.[1]);
   origins.set('styles.css',/href="([^"]*styles\.css\?v=[^"]+)"/.exec(html)?.[1]);
   assert(origins.get('app.js')&&origins.get('styles.css'),'Versioned asset references required');
   await Promise.all(Object.entries(pins).map(async([name,pin])=>{
    const url=new URL(origins.get(name)??name,site+'/');
    assert.equal(url.origin,new URL(site).origin);
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    assert(response.ok,'Pinned asset must load: '+name);
    assert(gitSHA(Buffer.from(await response.arrayBuffer()))===pin,'Pages does not yet match '+name);
   }));
   return;
  }catch(error){last=error;}
  await pause(5000);
 }
 throw Error('Exact published Pages files never became available',{cause:last});
}
await waitForExactPages();

const text=value=>String(value??'').replace(/\s+/g,' ').trim();
const fmtKm=metres=>Math.floor(metres/1000)+'+'+String(metres%1000).padStart(3,'0');
for(const [name,engine,viewport] of [['chromium',chromium,{width:1440,height:900}],['webkit',webkit,{width:390,height:844}]]){
 if(process.env.PN316_ENGINE&&process.env.PN316_ENGINE!==name)continue;
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({locale:'th-TH',viewport,serviceWorkers:'block'});
  const blocked=[], rowReads=[], loaded=new Map();
  let registry=null, phase='before-row';
  await context.route('**/*',r=>{
   const req=r.request(),url=new URL(req.url()),method=req.method(),rpc=url.pathname.split('/').at(-1);
   if(method==='GET'||method==='HEAD'||method==='OPTIONS')return r.continue();
   if(method==='POST'&&url.hostname===api&&url.pathname.startsWith('/rest/v1/rpc/')&&allowedReads.has(rpc))return r.continue();
   blocked.push(rpc);return r.abort();
  });
  const page=await context.newPage();
  page.on('response',res=>{
   const req=res.request(),url=new URL(res.url()),file=url.pathname.split('/').at(-1);
   if(url.origin===new URL(site).origin&&Object.hasOwn(pins,file))loaded.set(file,res.body());
   if(url.hostname!==api||req.method()!=='POST')return;
   if(file===registryRPC&&res.ok())void res.json().then(x=>registry=x).catch(()=>{});
   if(file===segmentsRPC&&req.postDataJSON()?.requested_kind==='row'){
    const receipt={phase,http:res.status(),payload:null};
    rowReads.push(receipt);
    if(res.ok())void res.json().then(x=>receipt.payload=x).catch(()=>{});
   }
  });
  const until=async predicate=>{
   for(let i=0;i<140;i++){if(predicate())return;await pause(250);}
   throw Error('Expected read-only result did not arrive in '+phase);
  };
  await page.goto(site+'/highways');
  const rowTab=page.locator('[data-hw-tab=row]');
  await rowTab.waitFor({timeout:20000});
  await until(()=>registry&&['app.js','styles.css','roadnet.js','highway-controller.js','highway-page.js'].every(n=>loaded.has(n)));
  for(const [file,bytes] of loaded)assert(gitSHA(await bytes)===pins[file],'Browser loaded a different build: '+file);
  assert.equal(rowReads.length,0,'ROW must stay deferred before opening its tab');
  phase='first-row';await rowTab.click();
  const mobile=page.locator('[data-hw-mobile-pane=table]').filter({visible:true});
  if(await mobile.count())await mobile.first().click();
  const table=page.locator('table[data-table-owner=highways-row]');
  await table.waitFor({timeout:20000});
  await until(()=>rowReads.some(r=>Array.isArray(r.payload?.segments)));
  const receipt=rowReads[0];
  assert(rowReads.length===1&&receipt.phase==='first-row'&&receipt.http===200&&receipt.payload?.kind==='row'&&receipt.payload?.section_id===null);
  const byRoute=new Map(registry.routes.map(item=>[String(item.id),item]));
  const bySection=new Map(registry.sections.map(item=>[String(item.id),item]));
  const byRow=new Map(receipt.payload.segments.map(item=>[String(item.id),item]));
  if(byRow.size>10)await page.locator('select[data-table-size=highways-row]').selectOption('100');
  const rows=await table.locator('tbody tr[data-hw-select-row]').evaluateAll(items=>items.map(row=>({
   id:row.getAttribute('data-hw-select-row'),
   route:row.cells[0].querySelector('strong')?.textContent,
   sectionCell:row.cells[0].textContent,
   sectionName:row.cells[0].querySelector('.sub')?.textContent,
   widths:row.cells[2].querySelector('strong')?.textContent,
   km:row.cells[3].querySelector('strong')?.textContent,
   legal:(row.cells[4].querySelector('.mobile-cell-value')??row.cells[4]).firstChild?.textContent,
  })));
  assert(rows.length>0&&rows.length===byRow.size,'Expected the complete current ROW ledger within one page');
  for(const shown of rows){
   const recorded=byRow.get(shown.id), current=bySection.get(String(recorded?.section_id));
   const owner=byRoute.get(String(current?.route_id));
   assert(recorded&&current&&owner,'Visible ROW must link to a current section and its road');
   assert(text(shown.route)==='ทล. '+owner.route_code,'Current highway code differs');
   assert(text(shown.sectionCell).includes('· '+current.section_code),'Current section code differs');
   assert(text(shown.sectionName)===text(current.section_name||'–'),'Current section name differs');
   assert(!text(shown.sectionCell).includes(String(current.id))&&!text(shown.sectionCell).includes(String(owner.id)),'A technical ID is visible');
   assert(text(shown.widths)===String(recorded.row_width_left_m??'–')+' / '+String(recorded.row_width_right_m??'–'),'ROW widths differ from read receipt');
   assert(text(shown.km)===fmtKm(recorded.km_start_m)+' – '+fmtKm(recorded.km_end_m),'ROW chainage differs from read receipt');
   assert(text(shown.legal)===text(recorded.legal_reference||'–'),'ROW legal reference differs from read receipt');
  }
  phase='reopen';await page.locator('[data-hw-tab=search]').click();await rowTab.click();await table.waitFor({timeout:20000});
  assert.equal(rowReads.length,1,'Reopening ROW must reuse the current ledger');
  assert.equal(blocked.length,0,'An RPC outside the read-only allowlist was attempted');
  console.log(JSON.stringify({browser:name,app:origins.get('app.js'),rowCount:rows.length,rowBeforeTab:0,rowFirstTab:1,rowOnReopen:0,blocked:0}));
 }finally{await browser.close();}
}
