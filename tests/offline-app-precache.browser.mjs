import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {chromium,webkit} from 'playwright';
import {expect} from '@playwright/test';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';
import {applyWorkCodeCatalog,normalizeState} from '../app.js';
const sum=b=>createHash('sha256').update(b).digest('hex');
const oldApp=execFileSync('git',['show','73c9a47:app.js'],{maxBuffer:3_000_000});
const A=await readFile('app.js'),oldLazy=await readFile('highway-page.js'),oldCSS=await readFile('styles.css'),oldStatic=await readFile('report-output.js');
const weeklyModule='weekly-revalidation.js',oldWeekly=await readFile(weeklyModule);
const newWeekly=Buffer.concat([oldWeekly,Buffer.from('\n// QA weekly static B')]);
const newStatic=Buffer.concat([oldStatic,Buffer.from('\nglobalThis.__pnQAStaticRelease="B";')]);
const newCSS=Buffer.concat([oldCSS,Buffer.from('\n:root{--pn-qa-release:B}')]);
const B_laz=Buffer.concat([oldLazy,Buffer.from('\nif(typeof document!=="undefined")globalThis.__pnLazyFixtureRevision="B";')]);
const id=a=>a.toString().match(/const PN_OFFLINE_ID="([a-f0-9]{16})";/)?.[1];
const aId=id(A),bId='bcde873ccad79942',token=a=>'?v='+sum(a).slice(0,16);
assert.ok(aId);const B=Buffer.from(A.toString().replace('const PN_OFFLINE_ID="'+aId+'"','const PN_OFFLINE_ID="'+bId+'"').replace(sum(oldLazy),()=>sum(B_laz)).replace(sum(oldCSS),()=>sum(newCSS)).replace(sum(oldStatic),()=>sum(newStatic)).replace(sum(oldWeekly),()=>sum(newWeekly)).replace('export function registrySystemRows(s,records){','export function registrySystemRows(s,records){records=records.map(row=>({...row,title:row.title+" QA-"+(globalThis.__pnQAStaticRelease||"mixed")}));')+'\n// Fixture B\n');
assert.equal(id(B),bId);
const cacheName=n=>'pn-weekly-shell-build-'+n;
const faultBuild=problem=>problem?Buffer.from(B.toString().replace(bId,sum(problem).slice(0,16)).replace('await storage.delete(cacheName);throw e;', ()=>"await storage.delete(cacheName);await fetch(new URL('sw-test-failure?cause='+encodeURIComponent(e.message),scope)).catch(()=>{});throw e;")+'\n// interrupted fixture '+problem):B;
const pageHTML=await readFile('dist/index.html','utf8');
const notFound=await readFile('dist/404.html');
let variant='baseline',fault='',seen=[],labelOnly=false,staleCanonical=false,faultGate=null;
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/sw-test-observer'){res.setHeader('Content-Type','text/html');return res.end('<main>Observer outside worker scope</main>');}
 if(!u.pathname.startsWith('/pn-weekly/')){res.statusCode=404;return res.end();}
 if(u.pathname==='/pn-weekly/qa-non-shell.json'){seen.push({name:'qa-non-shell.json'});res.setHeader('Content-Type','application/json');return res.end('{"ok":true}');}
 const pathname=u.pathname.slice('/pn-weekly'.length),name=pathname.split('/').at(-1);
 if(name==='sw-test-failure'){seen.push({name,cause:u.searchParams.get('cause')});res.statusCode=204;return res.end();}
 let raw;
 try{
  const active=variant==='baseline'?oldApp:variant==='A'?A:faultBuild(fault);
  if((pathname==='/'||name==='index.html')){
   if(fault==='same-id-worker'&&name==='index.html'){seen.push({name,status:503});res.statusCode=503;return res.end();}
   const b=variant==='B'&&!(fault==='old-index'&&name==='index.html')
    &&!(staleCanonical&&name==='index.html'&&!u.searchParams.has('__pn_release_probe'));
   raw=Buffer.from(pageHTML.replace(/app\.js\?v=[0-9a-f]{16}/,()=> 'app.js'+token(b?active:variant==='baseline'?oldApp:A)).replace(/styles\.css\?v=[0-9a-f]{16}/,()=> 'styles.css'+token(b?newCSS:oldCSS)).replace(/Version \d+\.\d+(?:\.\d+)?/, b?'Version QA-B':labelOnly?'Version QA-HTML':'Version QA-A'));
   res.setHeader('Content-Type','text/html');
  }else if(name==='app.js'){
   raw=fault==='same-id-worker'&&u.search==='?v=27.3.5'?Buffer.concat([A,Buffer.from('\n// Same build ID, changed worker graph\n')]):variant==='B'&&fault==='old-app'&&u.search===token(active)?A:active;
   res.setHeader('Content-Type','text/javascript');
  }else if(name==='report-output.js'){
   raw=variant==='B'||fault==='same-id-worker'?newStatic:oldStatic;
   res.setHeader('Content-Type','text/javascript');
  }else if(name===weeklyModule){
   raw=variant==='B'?newWeekly:oldWeekly;
   res.setHeader('Content-Type','text/javascript');
  }else if(name==='styles.css'){
   raw=variant==='B'&&fault!=='old-css'?newCSS:oldCSS;
   res.setHeader('Content-Type','text/css');
  }else if(name==='highway-page.js'){
   raw=variant==='B'&&fault!=='old-lazy'?B_laz:oldLazy;
   res.setHeader('Content-Type','text/javascript');
  }else if(fault==='503'&&name==='icon-192.png'){
   seen.push({name,status:503});if(faultGate)await faultGate;res.statusCode=503;return res.end();
  }else if(name&&!name.includes('.')){
   raw=notFound;res.statusCode=404;res.setHeader('Content-Type','text/html');
  }else{
   if(!/^(?:[a-z0-9-]+\.js|styles\.css|row-leaflet\.css|THSarabun\.ttf|manifest\.webmanifest|icons\/[a-z-0-9]+\.png)$/.test(pathname.slice(1)))throw Error('unexpected asset');
   raw=await readFile('dist/'+pathname.slice(1));
   res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'application/octet-stream');
  }
  res.setHeader('Cache-Control',name==='app.js'&&u.search===token(active)?'max-age=600':'no-cache');
  const body=req.headers['accept-encoding']?.includes('gzip')?gzipSync(raw):raw;
  if(body!==raw)res.setHeader('Content-Encoding','gzip');
  res.setHeader('Content-Length',body.length);
  seen.push({name,query:u.search,len:body.length,status:res.statusCode,dest:req.headers['sec-fetch-dest']||'',worker:req.headers['service-worker']||''});
  return res.end(body);
 }catch{res.statusCode=404;return res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,base=origin+'/pn-weekly';
const engine=process.env.PN_SW_ENGINE||'chromium';
const browser=engine==='webkit'?await webkit.launch():await chromium.launch(chromiumLaunchOptions(chromium));
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects:[],reports:[{id:'QA-REPORT',year:2569,funding:'DOH',title:'รายงานสมมุติ',start:'2026-11-17',end:'2026-11-23',reference:'2026-11-23',entries:{},locked:false}],contractors:[]}));
const ctx=async()=>{
 const c=await browser.newContext();
 await c.addInitScript(seed=>{
  const saved=window.fetch;window.proofCalls=[];
  window.fetch=function(input,init){
   const u=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
   if(u.hostname.endsWith('.supabase.co')){
    const key=u.pathname.split('/').pop();window.proofCalls.push(key);
    if(!['pn2_load_screen','pn2_load_scope','pn2_load_branding','pn2_load_report_detail'].includes(key))return Promise.reject(Error('Fixture blocked '+key));
    return Promise.resolve(new Response(JSON.stringify(['pn2_load_screen','pn2_load_scope'].includes(key)?seed:{}),{headers:{'Content-Type':'application/json'}}));
   }
   return saved.call(this,input,init);
  };
 },workspace);return c;
};
// Playwright's waitForFunction checks predicate truthiness before awaiting the result.
const waitForAsyncBoolean=(page,predicate,arg,{timeout})=>
 expect.poll(()=>page.evaluate(predicate,arg),{timeout}).toBe(true);
async function waitActivated(ctx,id){
 const monitor=await ctx.newPage();
 try{
  await monitor.goto(origin+'/sw-test-observer');
  assert.equal(await monitor.evaluate(()=>navigator.serviceWorker.controller),null);
  // The worker deletes prior cache keys before awaiting clients.claim(); wait for the activation event to finish too.
  await waitForAsyncBoolean(monitor,async ({scope,expected})=>{
   const registration=await navigator.serviceWorker.getRegistration(scope);
   const keys=(await caches.keys()).filter(k=>k.startsWith('pn-weekly-shell-'));
   return registration?.active?.state==='activated'&&!registration.waiting&&!registration.installing&&keys.join('')===expected;
  },{scope:base+'/',expected:cacheName(id)},{timeout:12000});
 }finally{await monitor.close();}
}
const proofState=p=>p.evaluate(async()=>({worker:!!navigator.serviceWorker.controller,cache:(await caches.keys()).filter(x=>x.startsWith('pn-weekly-shell-')),app:[...document.querySelectorAll('script[src]')].filter(r=>new URL(r.src).pathname.endsWith('/app.js')).map(r=>new URL(r.src).search),blocked:window.proofCalls.filter(k=>/(save|patch|amend|import)/.test(k))}));
async function show(page,route='/'){
 page.on('pageerror',e=>console.log('page error',e.message));
 const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
 assert.ok(response);
 await page.locator('#app[data-screen]').first().waitFor({timeout:12000});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:12000});
 await page.waitForTimeout(200);
}
async function assertNoUpdateNotice(page){
 const notice=page.locator('#pwa-update-status');
 assert.equal(await notice.count(),1);
 assert.equal(await notice.getAttribute('role'),'status');
 assert.equal(await notice.isVisible(),false);
 assert.equal(await notice.textContent(),'');
}
const readDraft=page=>page.evaluate(()=>new Promise((resolve,reject)=>{
 const open=indexedDB.open('pn-weekly-test-only-draft',1);
 open.onsuccess=()=>{const db=open.result;const read=db.transaction('draft').objectStore('draft').get('pending');read.onsuccess=()=>{db.close();resolve(read.result)};read.onerror=()=>reject(read.error);};
 open.onerror=()=>reject(open.error);
}));
try{
 const original=await ctx();const p0=await original.newPage();seen=[];await show(p0);const baseline=seen.filter(x=>x.name==='app.js');
 variant='A';await p0.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
 await waitForAsyncBoolean(p0,async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting),null,{timeout:12000});
 const migrationKeys=(await proofState(p0)).cache;assert.ok(migrationKeys.some(k=>k===cacheName(aId))&&migrationKeys.some(k=>k==='pn-weekly-shell-v27-4-5'));
 await waitForAsyncBoolean(p0,async minimum=>(window.pnPollProbe=(window.pnPollProbe||0)+1)>=minimum,2,{timeout:12000});
 const probeCalls=await p0.evaluate(()=>window.pnPollProbe);
 assert.ok(probeCalls>=2,'an asynchronously resolved false must not pass the poll');
 await original.setOffline(true);await p0.reload();await p0.locator('#app[data-screen]').first().waitFor();
 assert.equal((await proofState(p0)).app[0],token(oldApp));
 await original.setOffline(false);const migrated=await original.newPage();await p0.close();await waitActivated(original,aId);await show(migrated,'/weekly');
 assert.equal((await proofState(migrated)).app[0],token(A));await original.close();
 const candidate=await ctx();const a=await candidate.newPage();variant='A';seen=[];await show(a);const candidateWire=seen.filter(x=>x.name==='app.js');
 await a.evaluate(()=>new Promise((resolve,reject)=>{
  const open=indexedDB.open('pn-weekly-test-only-draft',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft');
  open.onsuccess=()=>{const db=open.result;const tx=db.transaction('draft','readwrite');tx.objectStore('draft').put('qa-draft','pending');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error);};
  open.onerror=()=>reject(open.error);
 }));
 await assertNoUpdateNotice(a);
 const first=await proofState(a);assert.deepEqual(first.cache,[cacheName(aId)]);assert.deepEqual(first.app,[token(A)]);
 const cachedApp=await a.evaluate(async()=>{const [key]=await caches.keys();return (await (await caches.open(key)).keys()).filter(r=>new URL(r.url).pathname.endsWith('/app.js')).map(r=>new URL(r.url).search);});
 assert.deepEqual(cachedApp,[token(A)]);
 console.log(JSON.stringify({baselineWire:baseline,candidateWire,baselineBodyGzip:baseline.reduce((n,r)=>n+r.len,0),candidateBodyGzip:candidateWire.reduce((n,r)=>n+r.len,0),oneExactCacheCopy:true}));
 const resource=()=>a.evaluate(()=>{const app=[...document.querySelectorAll('script[src]')].find(r=>new URL(r.src).pathname.endsWith('/app.js'));return performance.getEntriesByName(app.src).map(r=>r.transferSize);});
 await candidate.setOffline(true);await show(a,'/weekly');assert.deepEqual(await resource(),[0]);assert.equal((await proofState(a)).app[0],token(A));await candidate.setOffline(false);
 const idle=await candidate.newPage();await show(idle,'/projects');assert.equal((await proofState(idle)).app[0],token(A));
 const update=()=>a.evaluate(()=>navigator.serviceWorker.getRegistration().then(x=>x.update())).catch(()=>{});
 // A failed install deletes its cache. Inspect without open(), which can recreate it.
 const waitFail=problem=>waitForAsyncBoolean(a,async id=>{const reg=await navigator.serviceWorker.getRegistration();return !reg?.installing&&!reg?.waiting&&!(await caches.keys()).includes(id);},cacheName(id(faultBuild(problem))),{timeout:12000});
 variant='B';
 const nativeSnapshot=page=>page.evaluate(async name=>{
  const cache=await caches.open(name);
  const entries=await Promise.all((await cache.keys()).map(async req=>{
   const bytes=await (await cache.match(req)).arrayBuffer();
   return [req.url,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))];
  }));return entries.sort(([a],[b])=>a.localeCompare(b));
 },cacheName(aId));
 const beforeSameId=await nativeSnapshot(a);
 variant='A';fault='same-id-worker';seen=[];
 await update();
 await waitForAsyncBoolean(a,async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated'&&!r.installing&&!r.waiting;},null,{timeout:12000});
 assert.ok(seen.some(row=>row.name==='app.js'&&row.query==='?v=27.3.5'),'same-ID worker update requested');
 assert.equal(seen.filter(row=>row.name==='index.html').length,0,'same-ID worker must not start install over a sealed cache');
 const sameId=await a.evaluate(async name=>{const cache=await caches.open(name);return !!await cache.match('/pn-weekly/__pn_weekly_shell_complete__')&&await (await fetch('/pn-weekly/highway-page.js')).text();},cacheName(aId));
 assert.equal(sameId,oldLazy.toString(),'rejected same-ID install leaves sealed native assets intact');
 assert.deepEqual(await nativeSnapshot(a),beforeSameId,'same-ID install must not alter any sealed cache bytes or completion marker');
 console.log('same-ID worker install leaves active native cache intact',engine);
 variant='B';
 const testedFault=process.env.PN_SW_FAULT||'503';
 assert.ok(['old-index','old-app','old-lazy','old-css','503'].includes(testedFault));
 for(const problem of [testedFault]){
  fault=problem;seen=[];
  let unblock; if(problem==='503')faultGate=new Promise(resolve=>{unblock=resolve;});
  try{
   await update();
   for(let i=0;i<35&&!seen.some(x=>x.name==='index.html');i++)await new Promise(r=>setTimeout(r,100));
   assert.ok(seen.some(x=>x.name==='index.html'),'challenged install reached index: '+testedFault);
   const observed=()=>seen.some(r=>problem==='503'?r.name==='icon-192.png'&&r.status===503:r.name==='sw-test-failure');
   for(let i=0;i<60&&!observed();i++)await new Promise(r=>setTimeout(r,150));
   assert.ok(observed(),JSON.stringify(seen.map(r=>[r.name,r.status??r.cause])));
   if(problem==='503')assert.equal((await proofState(a)).cache.includes(cacheName(id(faultBuild(problem)))),false,'unverified dependency must not create a native candidate cache');
  }finally{unblock?.();faultGate=null;}
  await waitFail(problem);
  const st=await proofState(a);assert.ok(st.cache.includes(cacheName(aId)));assert.equal(st.app[0],token(A));
  await a.reload();await a.locator('#app[data-screen]').first().waitFor();assert.equal((await proofState(a)).app[0],token(A),'normal refresh rejects incomplete candidate');
  assert.equal((await proofState(a)).cache.includes(cacheName(id(faultBuild(problem)))),false,'refresh while fault persists cannot create an unverified native cache');
  await waitFail(problem);
   console.log('preserved old cache on mixed upgrade',problem,seen.length);
 }
 fault='';let quota=false;
 if(engine==='chromium'&&process.env.PN_SW_QUOTA==='1'){
  const devtools=await candidate.newCDPSession(a),estimate=await a.evaluate(()=>navigator.storage.estimate());
  await devtools.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:(estimate.usage||0)+1024});
  fault='quota';seen=[];await update();for(let i=0;i<35&&!seen.some(x=>x.name==='index.html');i++)await new Promise(r=>setTimeout(r,100));
  for(let i=0;i<60&&!seen.some(x=>x.name==='sw-test-failure');i++)await new Promise(r=>setTimeout(r,150));
  await waitFail('quota');fault='';quota=seen.some(x=>x.name==='sw-test-failure');assert.ok(quota);
  await devtools.send('Storage.overrideQuotaForOrigin',{origin});
 }
 await candidate.setOffline(true);
 await a.waitForFunction(()=>!navigator.onLine);
 await candidate.setOffline(false);
 // A tab already in use must check on reconnect, without navigation or a test-triggered update().
 await waitForAsyncBoolean(a,async expected=>{
  const reg=await navigator.serviceWorker.getRegistration(), has=(await caches.keys()).includes(expected);
  return !!reg?.waiting&&has&&Boolean(await (await caches.open(expected)).match('/pn-weekly/__pn_weekly_shell_complete__'));
 },cacheName(bId),{timeout:15000});
 assert.deepEqual((await proofState(a)).cache.sort(),[cacheName(aId),cacheName(bId)].sort());
 // If a previous failed refresh intentionally left a warning, keep it until next refresh.
 assert.equal((await proofState(a)).app[0],token(A),'old document stays until explicit refresh');
 assert.equal(await a.locator('#operation-feedback[data-phase="success"]:visible').count(),0);
 assert.equal(await readDraft(a),'qa-draft');
 const concurrent=await candidate.newPage();
 staleCanonical=true;seen=[];
 await Promise.all([a.reload(),show(concurrent,'/projects')]);
 staleCanonical=false;
 assert.ok(seen.some(request=>request.name==='index.html'&&request.query?.startsWith('?__pn_release_probe=')), 'online launch must bypass the stale canonical CDN cache key');
 await a.locator('#app[data-screen]').first().waitFor();
 assert.equal(new URL(concurrent.url()).pathname,'/pn-weekly/projects');
 assert.equal((await proofState(concurrent)).app[0],token(B),'concurrent deep navigation selects complete B');
 const staged=await a.evaluate(async()=> (await caches.keys()).filter(key=>key.startsWith('pn-weekly-refresh-build-')));
 assert.equal(staged.length,1,'parallel navigations reuse one whole release cache');
 await concurrent.close();
 assert.equal((await proofState(a)).app[0],token(B),'normal refresh selects complete B');
 assert.equal((await proofState(idle)).app[0],token(A),'other tab is not reloaded');
 assert.equal(await a.locator('.version-label').textContent(),'Version QA-B');
 assert.equal(await idle.locator('.version-label').textContent(),'Version QA-A');
 const cssMarker=page=>page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--pn-qa-release').trim());
 assert.equal(await cssMarker(a),'B');assert.equal(await cssMarker(idle),'');

 await assertNoUpdateNotice(a);
 const workbook=page=>page.evaluate(async(fixture)=>{
  const link=document.querySelector('script[src^="app.js?v="]');
  const api=await import(link.src);
  const NativeWorker=Worker;let started=0,received=0;
  globalThis.Worker=class extends NativeWorker{constructor(...args){super(...args);started++;this.addEventListener('message',()=>received++);}};
  try{
   const rows=Array.from({length:205},(_,i)=>({title:'QA',id:'QA-'+i,sourceId:String(i+1).padStart(6,'0'),contract:'QA-'+i,year:2569,funding:'DOH',start:'2026-01-01',end:'2026-02-01',duration:31}));
   const blob=await api.registryWorkbook({...fixture,contractRegistry:rows},rows,'system',2569);
   const parsed=(await api.readG3Workbook(await blob.arrayBuffer(),'system')).records;
   return {started,received,rows:parsed.length,ids:[parsed[0]?.sourceId,parsed.at(-1)?.sourceId],titles:[parsed[0]?.title,parsed.at(-1)?.title]};
  }finally{globalThis.Worker=NativeWorker;}
 },workspace);
 const aExport=await workbook(idle),bExport=await workbook(a);
 for(const result of [aExport,bExport]){assert.equal(result.started,1);assert.equal(result.rows,205);assert.deepEqual(result.ids,['000001','000205']);}
 assert.deepEqual(aExport.titles,['QA','QA']);
 assert.deepEqual(bExport.titles,['QA QA-B','QA QA-B'],'B writer must import its B static dependency, not A');
 console.log('release-bound synthetic XLSX exports',engine,{aWorker:!!aExport.received,bWorker:!!bExport.received});
 const actualPrints=async(page,expected,version)=>{
  await page.locator('[data-view="weekly"]:visible').first().click();
  const openAction=async selector=>{
   const button=page.locator(selector);await button.waitFor({state:'attached',timeout:12000});
   if(!await button.isVisible()){
    const summary=button.locator('xpath=ancestor::details[not(@open)]/summary').first();
    if(await summary.isVisible())await summary.click();
    else {const more=page.locator('.operational-more > summary:visible, .weekly-secondary > summary:visible').first();if(await more.isVisible())await more.click();}
   }
   await button.click({timeout:12000});
  };
  await openAction('#weekly-form-settings');
  try{await page.locator('#layout-preview').click({timeout:12000});}catch(e){console.error('Weekly preview setup',version,await page.locator('#modal-content,#operation-feedback,#toast,#crumb').allTextContents(),await page.evaluate(()=>window.proofCalls));throw e;}
  const weeklyFrame=page.frameLocator('.layout-print-frame');
  const cssCheck=async frame=>{
   const style=frame.locator('link[rel=stylesheet]');
   await expect(style).toHaveAttribute('href',new RegExp('pn_release='+version.slice(3)));
   await expect.poll(()=>frame.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--pn-qa-release').trim())).toBe(expected);
   assert.ok(await frame.locator('html').evaluate(async el=>{await el.ownerDocument.fonts.load('18px "TH SarabunPSK"');return [...el.ownerDocument.fonts].some(font=>font.status==='loaded');}));
  };
  await cssCheck(weeklyFrame);
  await page.locator('#modal [data-close]').first().click();
  await page.locator('[data-view="p301"]:visible').first().click();
  await openAction('#p301-defaults');
  await page.locator('#p301-layout-preview').click();
  await cssCheck(page.frameLocator('.p301-preview'));
  await page.locator('#modal [data-close]').first().click();
 };
 await actualPrints(idle,'',token(A));await actualPrints(a,'B',token(B));
 console.log('release-bound actual Weekly PDF and P.3-01 frames, including Thai font',engine);
 await candidate.setOffline(true);
 const lazy=page=>page.evaluate(async()=>{await import('/pn-weekly/highway-page.js');return window.__pnLazyFixtureRevision||'A';});
 assert.equal(await lazy(a),'B');assert.equal(await lazy(idle),'A');
 const weeklyBytes=page=>page.evaluate(async name=>{
  const res=await fetch(new URL(name,location.href));
  if(!res.ok)throw Error('Missing pinned Weekly module');
  return res.text();
 },weeklyModule);
 assert.equal(await weeklyBytes(a),newWeekly.toString(),'new offline tab gets exact Weekly B module');
 assert.equal(await weeklyBytes(idle),oldWeekly.toString(),'old offline tab stays pinned to exact Weekly A module');
 assert.equal(await readDraft(a),'qa-draft');
 await a.reload();await a.locator('#app[data-screen]').first().waitFor();
 assert.equal((await proofState(a)).app[0],token(B),'offline refresh uses newest complete bundle');
 await a.locator('#pwa-update-status').filter({hasText:/กำลังใช้รุ่นที่ตรวจสอบแล้ว/}).waitFor({state:'visible'});
 await candidate.setOffline(false);
 const fresh=await candidate.newPage();await a.close();
 assert.ok(await idle.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)));
 await idle.close();await waitActivated(candidate,bId);await show(fresh,'/weekly');
 assert.equal((await proofState(fresh)).app[0],token(B));assert.deepEqual((await proofState(fresh)).cache,[cacheName(bId)]);assert.equal(await readDraft(fresh),'qa-draft');await assertNoUpdateNotice(fresh);
 await candidate.setOffline(true);assert.equal(await readDraft(fresh),'qa-draft');assert.equal(await fresh.evaluate(async()=>{await import('/pn-weekly/highway-page.js');return window.__pnLazyFixtureRevision;}),'B');await candidate.setOffline(false);
 const oldNative=await candidate.newPage();await show(oldNative,'/weekly');
 const untouched=await oldNative.evaluate(()=>window.__pnOldNativeQA='untouched');
 await fresh.evaluate(async()=>{for(const key of await caches.keys())if(key.startsWith('pn-weekly-refresh-build-'))await caches.delete(key);});
 const startWire=seen.length;
 const evicted=await fresh.evaluate(async id=>{
  const cache=await caches.open('pn-weekly-shell-build-'+id),href=new URL('highway-page.js',location.href);
  const original=await cache.match(href);if(!original||!await cache.delete(href))throw Error('Missing eviction fixture');
  const missing=await fetch(href),unrecognized=await fetch(new URL('app.js?v=0000000000000000',location.href));
  const ordinary=await (await fetch(new URL('qa-non-shell.json',location.href))).json();
  return {status:missing.status,body:await missing.text(),unknown:unrecognized.status,ordinary};
 },bId);
 assert.equal(evicted.status,503);assert.match(evicted.body,/กรุณารีเฟรช/);assert.equal(evicted.unknown,503);assert.deepEqual(evicted.ordinary,{ok:true});
 assert.deepEqual(seen.slice(startWire).filter(x=>x.name==='highway-page.js'||x.name==='qa-non-shell.json'||x.name==='app.js'&&x.query==='?v=0000000000000000').map(x=>x.name),['qa-non-shell.json'],'known missing shell requests must not reach network');
 console.log('controlled native cache eviction returns coherent failure; unrelated request reaches network',engine);
 await fresh.reload();await expect(fresh.locator('.version-label')).toHaveText('Version QA-B');
 const healed=page=>page.evaluate(async()=>{
  const raw=await fetch('/pn-weekly/highway-page.js');
  return {status:raw.status,latest:(await raw.text()).includes('__pnLazyFixtureRevision')};
 });
 assert.deepEqual(await healed(fresh),{status:200,latest:true});
 assert.equal(await oldNative.evaluate(()=>window.__pnOldNativeQA),untouched,'healing does not refresh another tab');
 assert.deepEqual(await healed(oldNative),{status:503,latest:false},'the old client is not redirected to a different snapshot');
 const cachedRepair=await fresh.evaluate(async()=> (await caches.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-')));
 assert.equal(cachedRepair.length,1);
 await fresh.evaluate(async name=>{const cache=await caches.open(name);if(!await cache.delete('/pn-weekly/highway-page.js'))throw Error('Not exercising staged eviction');},cachedRepair[0]);
 await fresh.reload();await expect(fresh.locator('.version-label')).toHaveText('Version QA-B');
 assert.deepEqual(await healed(fresh),{status:200,latest:true});
 const repairKey=await fresh.evaluate(async()=> (await caches.keys()).find(name=>name.endsWith('-r1')));
 assert.ok(repairKey,'repair does not overwrite an existing staged cache key');
 await candidate.setOffline(true);await fresh.waitForFunction(()=>!navigator.onLine);const beforeOffline=seen.length;
 await fresh.reload();await expect(fresh.locator('.version-label')).toHaveText('Version QA-B');
 assert.deepEqual(await healed(fresh),{status:200,latest:true});
 const offlineWire=seen.slice(beforeOffline);
 assert.deepEqual(offlineWire.filter(row=>row.name==='highway-page.js'&&row.dest!=='serviceworker'),[],'offline fallback must not fetch the evicted lazy member over HTTP');
 if(offlineWire.length)console.log('background browser worker-update wire during emulated offline',engine,offlineWire.map(row=>[row.name,row.dest]));
 await candidate.setOffline(false);await oldNative.close();
 console.log('same deployment recovered after native and staged eviction; prior tab and offline remain coherent',engine);
 variant='A';
 await fresh.reload();await fresh.locator('#app[data-screen]').first().waitFor();assert.equal((await proofState(fresh)).app[0],token(A),'online rollback refresh selects the newly deployed verified prior release without a forced worker update');
 assert.deepEqual((await proofState(fresh)).blocked,[]);
 // Emulate the retention window elapsing after closed-tab pins. GC still
 // checks live clients and retains their snapshots regardless of this deadline.
 await fresh.evaluate(async()=>{
  const meta=await caches.open('pn-weekly-refresh-state-/pn-weekly/');
  for(const key of await meta.keys())if(new URL(key.url).pathname.includes('/__pn_refresh__/client/')){
   const pin=await (await meta.match(key)).json();
   await meta.put(key,new Response(JSON.stringify({...pin,until:0})));
  }
 });
 labelOnly=true;await fresh.reload();
 await expect(fresh.locator('.version-label')).toHaveText('Version QA-HTML');
 assert.equal((await proofState(fresh)).app[0],token(A),'HTML-only release keeps identical application bytes');
 console.log(JSON.stringify({offlineDeepLink:true,interruption:testedFault,engine,quota,oldIdle:true,legacyMigration:true,multipleTabWaiting:true,latestOnCloseReopen:true,rollbackManaged:true,coherentNormalRefresh:true,otherTabPinned:true,actualPrintFrames:true,offlineReconnectUpdateHint:true,noFalseSaveSuccess:true,indexedDbDraftPreserved:true,noWrites:true}));
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
