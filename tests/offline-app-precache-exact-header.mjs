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
const rawA=await readFile('app.js'),oldLazy=await readFile('highway-page.js');
const instrument=process.env.PN_SW_IDENTITY!=='0', htmlCache=process.env.PN_SW_HTML_CACHE||'no-cache';
assert.ok(['no-cache','max-age=600'].includes(htmlCache));
const witness=String.raw`if(typeof ServiceWorkerGlobalScope!=='undefined'&&self instanceof ServiceWorkerGlobalScope)self.addEventListener('message',event=>{if(event.data==='pn-qa-build-id'&&event.ports[0])event.ports[0].postMessage(PN_OFFLINE_ID);});`;
const A=instrument?Buffer.concat([rawA,Buffer.from('\n'+witness)]):rawA;
const B_laz=Buffer.concat([oldLazy,Buffer.from('\nif(typeof document!=="undefined")globalThis.__pnLazyFixtureRevision="B";')]);
const id=a=>a.toString().match(/const PN_OFFLINE_ID="([a-f0-9]{16})";/)?.[1];
const aId=id(A),bId='bcde873ccad79942',token=a=>'?v='+sum(a).slice(0,16);
assert.ok(aId);const B=Buffer.from(A.toString().replace('const PN_OFFLINE_ID="'+aId+'"','const PN_OFFLINE_ID="'+bId+'"').replace(sum(oldLazy),()=>sum(B_laz))+'\n// Fixture B\n');
assert.equal(id(B),bId);
const cacheName=n=>'pn-weekly-shell-build-'+n;
const faultBuild=problem=>problem?Buffer.from(B.toString().replace(bId,sum(problem).slice(0,16)).replace('await storage.delete(cacheName);throw e;', ()=>"await storage.delete(cacheName);await fetch(new URL('sw-test-failure?cause='+encodeURIComponent(e.message),scope)).catch(()=>{});throw e;")+'\n// interrupted fixture '+problem):B;
const pageHTML=await readFile('dist/index.html','utf8');
const notFound=await readFile('dist/404.html');
let variant='baseline',fault='',seen=[],modernFixture=false;
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/sw-test-observer'){res.setHeader('Content-Type','text/html');return res.end('<main>Observer outside worker scope</main>');}
 if(!u.pathname.startsWith('/pn-weekly/')){res.statusCode=404;return res.end();}
 const pathname=u.pathname.slice('/pn-weekly'.length),name=pathname.split('/').at(-1);
 if(name==='sw-test-failure'){seen.push({name,cause:u.searchParams.get('cause')});res.statusCode=204;return res.end();}
 let raw;
 try{
  const active=variant==='baseline'?oldApp:variant==='A'?A:faultBuild(fault);
  if((pathname==='/'||name==='index.html')){
   raw=Buffer.from(pageHTML.replace(/app\.js\?v=[0-9a-f]{16}/,()=> 'app.js'+token(fault==='old-index'&&name==='index.html'?A:active)));
   res.setHeader('Content-Type','text/html');
  }else if(name==='app.js'){
   raw=variant==='B'&&fault==='old-app'&&u.search===token(active)?A:active;
   res.setHeader('Content-Type','text/javascript');
  }else if(name==='highway-page.js'){
   raw=variant==='B'&&fault!=='old-lazy'?B_laz:oldLazy;
   res.setHeader('Content-Type','text/javascript');
  }else if(fault==='503'&&name==='icon-192.png'){
   seen.push({name,status:503});res.statusCode=503;return res.end();
  }else if(name&&!name.includes('.')){
   raw=notFound;res.statusCode=404;res.setHeader('Content-Type','text/html');
  }else{
   if(!/^(?:[a-z0-9-]+\.js|styles\.css|THSarabun\.ttf|manifest\.webmanifest|icons\/[a-z-0-9]+\.png)$/.test(pathname.slice(1)))throw Error('unexpected asset');
   raw=await readFile('dist/'+pathname.slice(1));
   res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'application/octet-stream');
  }
  if(res.statusCode!==404)res.setHeader('Cache-Control',name==='app.js'&&u.search===token(active)?'max-age=600':modernFixture&&res.getHeader('Content-Type')==='text/html'?htmlCache:'no-cache');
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
const ordering=process.env.PN_SW_PAGE_ORDER||'stock';
assert.ok(['stock','reordered'].includes(ordering));
let blockedOutbound=0;
const denyProxy=createServer((req,res)=>{blockedOutbound++;res.writeHead(403);res.end();});
denyProxy.on('connect',(_req,socket)=>{blockedOutbound++;socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');});
await new Promise(r=>denyProxy.listen(0,'127.0.0.1',r));
const proxy={server:'http://127.0.0.1:'+denyProxy.address().port,bypass:'localhost,127.0.0.1'};
const closeFixture=async()=>{
 server.closeAllConnections();denyProxy.closeAllConnections();
 await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>denyProxy.close(r))]);
};
const browser=await (engine==='webkit'?webkit.launch({proxy}):chromium.launch({...chromiumLaunchOptions(chromium),proxy})).catch(async e=>{await closeFixture();throw e;});
console.log(JSON.stringify({engine,ordering,tokenA:token(A),tokenB:token(B),fixture:'loopback-only proxy',instrument,htmlCache,shaA:sum(A),shaB:sum(B)}));
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects:[],reports:[],contractors:[]}));
const ctx=async()=>{
 const c=await browser.newContext();
 await c.addInitScript(seed=>{
  const saved=window.fetch;window.proofCalls=[];window.qaControllerEvents=[];
  navigator.serviceWorker?.addEventListener('controllerchange',()=>window.qaControllerEvents.push(performance.now()));
  window.fetch=function(input,init){
   const u=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
   if(u.hostname.endsWith('.supabase.co')){
    const key=u.pathname.split('/').pop();window.proofCalls.push(key);
    if(!['pn2_load_screen','pn2_load_branding','pn2_load_report_detail'].includes(key))return Promise.reject(Error('Fixture blocked '+key));
    return Promise.resolve(new Response(JSON.stringify(key==='pn2_load_screen'?seed:{}),{headers:{'Content-Type':'application/json'}}));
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
  console.log('OBSERVER',JSON.stringify(await identity(monitor,id)));
 }finally{await monitor.close();}
}
const identity=(page,expected)=>page.evaluate(async ({scope,expected,instrument})=>{
  const reg=await navigator.serviceWorker.getRegistration(scope);
  const who=worker=>worker&&({state:worker.state,script:new URL(worker.scriptURL).search});
  const identify=worker=>!instrument||!worker?null:new Promise(resolve=>{
    const ch=new MessageChannel(),done=id=>{clearTimeout(timeout);ch.port1.close();resolve(id);};
    const timeout=setTimeout(()=>done('no-reply'),350);
    ch.port1.onmessage=e=>done(e.data);
    worker.postMessage('pn-qa-build-id',[ch.port2]);
  });
  const controller=navigator.serviceWorker.controller,active=reg?.active,waiting=reg?.waiting,installing=reg?.installing;
  const [controllerId,activeId,waitingId,installingId]=await Promise.all([controller,active,waiting,installing].map(identify));
  return {expected,controller:who(controller),active:who(active),waiting:who(waiting),installing:who(installing),controllerId,activeId,waitingId,installingId,controlEvents:window.qaControllerEvents||[],app:[...document.scripts].filter(r=>r.src&&new URL(r.src).pathname.endsWith('/app.js')).map(r=>new URL(r.src).search)};
},{scope:base+'/',expected,instrument});
const navWitness=page=>{
 const events=[];
 page.on('response',r=>{const u=new URL(r.url());if(u.origin===origin&&r.request().isNavigationRequest())events.push([u.pathname,r.status(),r.fromServiceWorker(),r.headers()['cache-control']??null]);});
 return events;
};
const proofState=p=>p.evaluate(async()=>({worker:!!navigator.serviceWorker.controller,cache:(await caches.keys()).filter(x=>x.startsWith('pn-weekly-shell-')),app:[...document.querySelectorAll('script[src]')].filter(r=>new URL(r.src).pathname.endsWith('/app.js')).map(r=>new URL(r.src).search),blocked:window.proofCalls.filter(k=>/(save|patch|amend|import)/.test(k))}));
async function show(page,route='/'){
 page.on('pageerror',e=>console.log('page error',e.message));
 const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
 assert.ok(response);
 await page.locator('#app[data-screen]').first().waitFor({timeout:12000});
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:12000});
 await page.waitForTimeout(200);
}
async function observeMiss(page,first,wanted,id,navEvents,direction){
 if(first.app[0]!==wanted||instrument&&first.controllerId!==id){
  const samples=[];
  for(let i=0;i<12;i++){
   await page.waitForTimeout(250);
   const sample=await identity(page,id);samples.push(sample);
   if(sample.app[0]===wanted&&(!instrument||sample.controllerId===id))break;
  }
  console.log('RECOVERY_NO_RELOAD',JSON.stringify({direction,samples,navEvents}));
  await page.reload();await page.locator('#app[data-screen]').first().waitFor();
  console.log('EXPLICIT_RELOAD',JSON.stringify({direction,state:await identity(page,id),navEvents}));
 }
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
 modernFixture=true;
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
 const update=()=>a.evaluate(()=>navigator.serviceWorker.getRegistration().then(x=>x.update())).catch(()=>{});
 const waitFail=problem=>waitForAsyncBoolean(a,async id=>{const reg=await navigator.serviceWorker.getRegistration();const k=(await caches.keys()).includes(id)?await caches.open(id):null;return !reg?.installing&&!reg?.waiting&&!(await k?.match('/pn-weekly/__pn_weekly_shell_complete__'));},cacheName(id(faultBuild(problem))),{timeout:12000});
 variant='B';
 const testedFault=process.env.PN_SW_FAULT||'503';
 assert.ok(['old-index','old-app','old-lazy','503'].includes(testedFault));
 for(const problem of [testedFault]){
  fault=problem;seen=[];
  await update();
  for(let i=0;i<35&&!seen.some(x=>x.name==='index.html');i++)await new Promise(r=>setTimeout(r,100));
  assert.ok(seen.some(x=>x.name==='index.html'),'challenged install reached index: '+testedFault);
  const observed=()=>seen.some(r=>problem==='503'?r.name==='icon-192.png'&&r.status===503:r.name==='sw-test-failure');
  for(let i=0;i<60&&!observed();i++)await new Promise(r=>setTimeout(r,150));
  assert.ok(observed(),JSON.stringify(seen.map(r=>[r.name,r.status??r.cause])));
  await waitFail(problem);
  const st=await proofState(a);assert.ok(st.cache.includes(cacheName(aId)));assert.equal(st.app[0],token(A));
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
 await update();await waitForAsyncBoolean(a,async expected=>{
  const reg=await navigator.serviceWorker.getRegistration(), has=(await caches.keys()).includes(expected);
  return !!reg?.waiting&&has&&Boolean(await (await caches.open(expected)).match('/pn-weekly/__pn_weekly_shell_complete__'));
 },cacheName(bId),{timeout:15000});
 assert.deepEqual((await proofState(a)).cache.sort(),[cacheName(aId),cacheName(bId)].sort());
 await a.reload();await a.locator('#app[data-screen]').first().waitFor();
 assert.equal((await proofState(a)).app[0],token(A),'idle old tab remains pinned');
 const updateNotice=a.locator('#pwa-update-status').filter({hasText:/เว็บรุ่นใหม่พร้อมแล้ว.*บันทึกงานก่อน.*ปิดแท็บและหน้าต่าง PN Weekly ทั้งหมด.*เปิดใหม่/});
 await updateNotice.waitFor({state:'visible',timeout:10000});
 assert.equal(await updateNotice.getAttribute('role'),'status');
 assert.equal(await a.locator('#operation-feedback[data-phase="success"]:visible').count(),0);
 assert.equal(await a.locator('#toast:visible').count(),0);
 await a.waitForTimeout(5200);assert.ok(await updateNotice.isVisible());
 assert.equal(await readDraft(a),'qa-draft');
 await candidate.setOffline(true);
 assert.equal(await a.evaluate(async()=>{await import('/pn-weekly/highway-page.js');return window.__pnLazyFixtureRevision||'A';}),'A');
 await candidate.setOffline(false);
 const idle=await candidate.newPage();await show(idle);assert.equal((await proofState(idle)).app[0],token(A));
 let fresh=ordering==='stock'?await candidate.newPage():null;await a.close();
 assert.ok(await idle.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)));
 await idle.close();await waitActivated(candidate,bId);fresh??=await candidate.newPage();const freshEvents=navWitness(fresh);await show(fresh,'/weekly');
 const freshIdentity=await identity(fresh,bId);console.log('FORWARD_TRACE',JSON.stringify({freshEvents,freshIdentity}));
 await observeMiss(fresh,freshIdentity,token(B),bId,freshEvents,'forward');
 assert.ok(!instrument||freshIdentity.controllerId===bId,'first forward controller identity');
 assert.equal((await proofState(fresh)).app[0],token(B));assert.deepEqual((await proofState(fresh)).cache,[cacheName(bId)]);assert.equal(await readDraft(fresh),'qa-draft');await assertNoUpdateNotice(fresh);
 await candidate.setOffline(true);assert.equal(await readDraft(fresh),'qa-draft');assert.equal(await fresh.evaluate(async()=>{await import('/pn-weekly/highway-page.js');return window.__pnLazyFixtureRevision;}),'B');await candidate.setOffline(false);
 variant='A';await fresh.evaluate(()=>navigator.serviceWorker.getRegistration().then(x=>x.update()));
 await waitForAsyncBoolean(fresh,async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting),null,{timeout:12000});
 assert.deepEqual((await proofState(fresh)).cache.sort(),[cacheName(aId),cacheName(bId)].sort());
 let rollback=ordering==='stock'?await candidate.newPage():null;await fresh.close();await waitActivated(candidate,aId);rollback??=await candidate.newPage();
 const rollbackRequestStart=seen.length;const navEvents=navWitness(rollback);
 await show(rollback,'/weekly');
 const rollbackState=await proofState(rollback);const firstIdentity=await identity(rollback,aId);
 const navigation=await rollback.evaluate(async()=>{
  const nav=performance.getEntriesByType('navigation')[0];
  const reg=await navigator.serviceWorker.getRegistration();
  const markers=await Promise.all((await caches.keys()).filter(key=>key.startsWith('pn-weekly-shell-')).map(async key=>{
   const response=await (await caches.open(key)).match('/pn-weekly/__pn_weekly_shell_complete__');
   return [key,response?new URL(await response.text()).search:null];
  }));
  return {workerStart:nav?.workerStart,redirectCount:nav?.redirectCount,active:reg?.active?.state,waiting:reg?.waiting?.state??null,markers};
 });
 console.log('ROLLBACK_TRACE',JSON.stringify({engine,ordering,expected:token(A),alternate:token(B),state:rollbackState,firstIdentity,navEvents,navigation,requests:seen.slice(rollbackRequestStart).map(x=>[x.name,x.query,x.status,x.dest]),blockedOutbound}));
 await observeMiss(rollback,firstIdentity,token(A),aId,navEvents,'rollback');
 assert.equal(rollbackState.app[0],token(A));assert.ok(!instrument||firstIdentity.controllerId===aId,'first target page controller identity');assert.deepEqual(rollbackState.cache,[cacheName(aId)]);
 assert.deepEqual((await proofState(rollback)).blocked,[]);
 console.log(JSON.stringify({offlineDeepLink:true,interruption:testedFault,engine,quota,oldIdle:true,legacyMigration:true,multipleTabWaiting:true,latestOnCloseReopen:true,rollbackManaged:true,persistentThaiUpdateHint:true,noFalseSaveSuccess:true,indexedDbDraftPreserved:true,noWrites:true}));
 await candidate.close();
}finally{await browser.close();await closeFixture();}
