import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,webkit} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';

import {applyWorkCodeCatalog,normalizeState} from '../app.js';
const scope='/pn-weekly/';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects:[],reports:[],contractors:[]}));
const modules=['highway-controller.js','pavement-ledger.js'];
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css',
  '.webmanifest':'application/manifest+json','.png':'image/png','.ttf':'font/ttf'};

export async function verifySourceOnlyOffline(standard,regenerated,hashes,engine){
 assert.ok(['chromium','webkit'].includes(engine));
 const snapshots=[];
 for(const [folder,digests] of [[standard,hashes.standard],[regenerated,hashes.regenerated]]){
  const files=Object.fromEntries(await Promise.all(Object.keys(digests).map(async name=>[name,await readFile(path.join(folder,name))])));
  const id=files['app.js'].toString().match(/const PN_OFFLINE_ID="([a-f0-9]{16})";/)?.[1];
  assert.ok(id);
  snapshots.push({files,digests,key:'pn-weekly-shell-build-'+id});
 }
 const [a,b]=snapshots;
 assert.notEqual(a.key,b.key);
 for(const name of modules) assert.notEqual(a.digests[name],b.digests[name]);
 let release=a, mixed=false, staleServes=0;
 const server=createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(pathname==='/observer') return res.writeHead(200,{'Content-Type':'text/html'}).end('<main>Outside the worker scope</main>');
  if(!pathname.startsWith(scope))return res.writeHead(404).end();
  const key=pathname.slice(scope.length)||'index.html';
  const stale=mixed&&key===modules[0];
  if(stale)staleServes++;
  const data=(stale?a:release).files[key];
  if(!Buffer.isBuffer(data))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(key)],'Cache-Control':'no-store','Content-Security-Policy':"connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:"}).end(data);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=engine==='webkit'?await webkit.launch():await chromium.launch(chromiumLaunchOptions(chromium));
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const externalWrites=[];
  const errors=[];
  // Mock only in-page reads; WPE can stall a controlled navigation while
  // a context-level route is fulfilling its separate workspace request.
  await context.exposeBinding('recordQaBlockedWrite',(_,name)=>externalWrites.push(name));
  await context.addInitScript(seed=>{
   const native=window.fetch;
   window.fetch=async function(input,init){
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
    if(!url.hostname.endsWith('.supabase.co'))return native.call(this,input,init);
    const rpc=url.pathname.split('/').at(-1);
    const reads={pn2_load_screen:seed,pn2_load_scope:seed,pn2_load_branding:{},pn2_load_report_detail:{},pn2_highway_list_registry:{routes:[],sections:[],audit:[]},pn2_highway_list_segments:{segments:[]},pn2_highway_list_import_batch:{batch:null,rows:[]},pn2_highway_pavement_distance_v1:{kind:'pavement-distance-v1',segments:[]}};
    if(!Object.hasOwn(reads,rpc)){await window.recordQaBlockedWrite(rpc);throw Error('Blocked test mutation');}
    return new Response(JSON.stringify(reads[rpc]),{headers:{'Content-Type':'application/json'}});
   };
  },workspace);
  context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
  const visible=async(page)=>{try{await page.locator('.dash-kpis').first().waitFor({state:'visible',timeout:15000});}catch(error){console.error('dashboard startup',engine,page.url(),errors,await page.locator('body').innerText().then(s=>s.slice(0,450)));throw error;}};
  const update=page=>page.evaluate(()=>{void navigator.serviceWorker.getRegistration().then(r=>r.update()).catch(()=>{});});
  const pathVersion=(build)=>build.digests['app.js'].slice(0,16);
  async function hashesAt(page,build){
   const result=await page.evaluate(async({scope,key,modules,version})=>{
    const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    const cache=await caches.open(key);
    const paths=['app.js?v='+version,...modules];
    return Promise.all(paths.map(async file=>{
     const r=await cache.match(new URL(scope+file,location.origin).href);
     return r?digest(await r.arrayBuffer()):null;
    }));
   },{scope,key:build.key,modules,version:pathVersion(build)});
   assert.deepEqual(result,['app.js',...modules].map(name=>build.digests[name]));
  }
  async function pinned(page,build){
   assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('script[src]')]
    .map(item=>new URL(item.src)).filter(url=>url.pathname.endsWith('/app.js')).map(url=>url.searchParams.get('v'))),[pathVersion(build)]);
  }
  // Playwright's waitForFunction poller does not await the predicate before
  // testing truthiness, so a Promise that resolves false can pass too early.
  async function until(operation,message){
   const end=Date.now()+15000;
   do{
    if(await operation())return;
    await delay(100);
   }while(Date.now()<end);
   assert.fail(message);
  }
  async function active(observer,build){
   await until(()=>observer.evaluate(async expected=>(await caches.keys())
    .filter(key=>key.startsWith('pn-weekly-shell-')).join('')===expected,build.key),'Expected sole active shell: '+build.key);
  }
  async function waiting(page,build){
   await until(()=>page.evaluate(async({key,scope})=>{
    const reg=await navigator.serviceWorker.getRegistration();
    return reg?.waiting&&await caches.has(key)&&!!await (await caches.open(key)).match(scope+'__pn_weekly_shell_complete__');
   },{key:build.key,scope}),'Expected complete waiting shell: '+build.key);
  }
  async function dashboard(page,build){
   await page.goto(origin+scope,{waitUntil:'domcontentloaded'});
   await visible(page);
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:15000});
   await pinned(page,build);
  }
  async function offlineHighway(page,build){
   await context.setOffline(true);
   try{
    const more=page.locator('#mobile-dock-more');
    if(await more.isVisible())await more.click();
    await page.locator('.sidebar [data-view=highways]').first().click({timeout:10000});
    await page.locator('[data-hw-tab=sections]').waitFor({state:'visible',timeout:15000});
    await pinned(page,build);
    await hashesAt(page,build);
   }finally{await context.setOffline(false);}
  }
  console.log(engine, 'booting fixture');
  const observer=await context.newPage();
  await observer.goto(origin+'/observer');
  assert.equal(await observer.evaluate(()=>navigator.serviceWorker.controller),null);
  const old=await context.newPage();
  await dashboard(old,a);
  await active(observer,a);
  await hashesAt(old,a);
  const second=await context.newPage();await dashboard(second,a);
  console.log(engine, 'A active');
  release=b;
  mixed=true;
  await update(old);
  for(let i=0;i<60&&staleServes<2;i++)await new Promise(resolve=>setTimeout(resolve,100));
  assert.ok(staleServes>=2,'mixed install must fetch and retry stale bytes');
  await until(()=>old.evaluate(async key=>{
   const reg=await navigator.serviceWorker.getRegistration();
   return !reg?.installing&&!reg?.waiting&&!await caches.has(key);
  },b.key),'Mixed candidate must clear its incomplete shell');
  await active(observer,a);
  await offlineHighway(old,a);
  console.log(engine, 'stale bytes rejected');
  mixed=false;
  await update(old);
  await waiting(old,b);
  await hashesAt(old,b);
  await old.reload();await old.locator('#app[data-screen=highways]').waitFor({state:'attached',timeout:15000});await old.locator('[data-hw-tab=sections]').waitFor({state:'visible',timeout:15000});await pinned(old,b);
  await pinned(second,a);
  await old.close();
  await waiting(second,b);
  await second.close();
  await active(observer,b);
  const next=await context.newPage();await dashboard(next,b);
  await offlineHighway(next,b);
  console.log(engine, 'B active and offline');
  release=a;
  await update(next);
  await waiting(next,a);
  await pinned(next,b);
  await next.close();
  await active(observer,a);
  const restored=await context.newPage();await dashboard(restored,a);
  await offlineHighway(restored,a);
  assert.deepEqual(externalWrites,[]);
  assert.deepEqual(errors,[]);
  console.log(engine+' mobile 390x844: mixed stale module rejected; explicit navigation switched only one tab; clean source-only activation, offline highway, exact-cache-byte checks and whole-artifact rollback passed.');
 }finally{
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
 }
}
