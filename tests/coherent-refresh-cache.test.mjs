import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bindCoherentRefreshNotice,createReleaseRouter} from '../offline-release-pins.js';
import {offlineAppURL} from '../app.js';

function fixture(){
 const scope=new URL('https://test.invalid/pn-weekly/'),url=name=>new URL(name,scope);
 const hash=bytes=>createHash('sha256').update(typeof bytes==='string'?bytes:Buffer.from(bytes)).digest('hex');
 const caches=new Map(),live=new Set(),requests=[];
 let opts={failPin:false,broken:'',staleIndex:null},current;
 const build=(label,body=label)=>{
  const css='/* CSS '+body+' */',js='/* lazy '+body+' */',app='const PN_OFFLINE_DIGESTS='+JSON.stringify({'styles.css':hash(css),'highway-page.js':hash(js),...Object.fromEntries(['THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'].map(name=>[name,hash('fixture')]))})+';';
  const entry=url('app.js?v='+hash(app).slice(0,16));
  return {entry,app,css,js,html:'<script src="app.js'+entry.search+'"></script><link href="styles.css?v='+hash(css).slice(0,16)+'"><b>'+label+'</b>'};
 };
 const initial=build('A'),cacheName='pn-weekly-shell-build-a';
 const storage={
  async keys(){return [...caches.keys()]},
  async delete(name){return caches.delete(name)},
  async open(name){
   if(caches.has(name))return caches.get(name);
   const records=new Map();
   const cache={
    async match(u){return records.get(u.url||String(u))?.clone()},
    async put(u,r){if(opts.failPin&&String(u).includes('/client/'))throw Error('Quota');records.set(String(u),r.clone());},
    async delete(u){return records.delete(u.url||String(u))},
    async keys(){return [...records.keys()].map(url=>({url}))}
   };
   caches.set(name,cache);return cache;
  }
 };
 const indexRequests=[];
 const request=async (u,options)=>{
  const name=u.pathname.replace(scope.pathname,'');requests.push(name);
  if(opts.broken==='offline')throw Error('offline');
  if(opts.broken===name)return new Response('mixed');
  if(name==='index.html'){
   indexRequests.push({query:u.search,cache:options?.cache});
   if(opts.staleIndex&&(!u.searchParams.get('__pn_release_probe')||options?.cache!=='no-store'))return new Response(opts.staleIndex);
  }
  const {app,html,css,js}=current;
  return new Response(({ 'app.js':app,'index.html':html,'styles.css':css,'highway-page.js':js })[name]||'fixture');
 };
 const worker={navigator:{onLine:true},clients:{matchAll:async()=>[...live].map(id=>({id}))},addEventListener(){}};
 const indexUrl=url('index.html'),marker=url('__pn_weekly_shell_complete__');
 const expectedMembers=['styles.css','highway-page.js','THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
 const start=async()=>{
  const c=await storage.open(cacheName);await c.put(indexUrl,new Response(initial.html));await c.put(marker,new Response(initial.entry.href));await c.put(initial.entry,new Response(initial.app));for(const name of expectedMembers)await c.put(url(name),new Response(name==='highway-page.js'?initial.js:'fixture'));current=initial;
 };
 const router=()=>createReleaseRouter(worker,storage,request,scope,{cacheName,marker,indexUrl,hash,appURL:offlineAppURL,buildId:'a',nativeMembers:expectedMembers});
 const stage=async(r,identity)=>{
  live.add(identity);return (await r.navigate({resultingClientId:identity})).text();
 };
 return {url,router,stage,start,storage,live,options:opts,build,requests,indexRequests,worker,deploy:release=>{current=release}};
}

test('concurrent clients share one completed build; fresh worker process reads persisted client pins and never mixes a missing resource',async()=>{
 const f=fixture();await f.start();const a=f.router(),B=f.build('B');f.deploy(B);
 const states=await Promise.all([f.stage(a,'b1'),f.stage(a,'b2')]);
 assert.ok(states.every(html=>html.endsWith('<b>B</b>')));
 const builds=(await f.storage.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-'));
 assert.equal(builds.length,1);assert.equal(f.requests.filter(name=>name==='highway-page.js').length,1);
 const afterRestart=f.router();
 assert.equal(await (await afterRestart.pinnedAsset({clientId:'b1'},f.url('highway-page.js'),'highway-page.js')).text(),B.js);
 const cache=await f.storage.open(builds[0]);await cache.delete(f.url('highway-page.js'));
 assert.equal((await afterRestart.pinnedAsset({clientId:'b2'},f.url('highway-page.js'),'highway-page.js')).status,503);
});

test('SHA mismatch, pin quota and HTML-only follow-up keep the appropriate complete release',async()=>{
 const f=fixture();await f.start();const r=f.router(),B=f.build('B');
 f.deploy(B);f.options.broken='styles.css';
 assert.match(await f.stage(r,'mixed'),/<b>A<\/b>/);
 assert.ok(!(await f.storage.keys()).some(name=>name.startsWith('pn-weekly-refresh-build-')));
 f.options.broken='manifest.webmanifest';assert.match(await f.stage(r,'bad-manifest'),/<b>A<\/b>/);
 f.options.broken='';f.options.failPin=true;assert.match(await f.stage(r,'quota'),/<b>A<\/b>/);
 f.options.failPin=false;assert.match(await f.stage(r,'now-a'),/<b>B<\/b>/);
 const labelOnly=f.build('B.1','B');assert.equal(B.entry.href,labelOnly.entry.href);
 f.deploy(labelOnly);assert.match(await f.stage(r,'label'),/<b>B\.1<\/b>/);
});

test('release cap does not evict pinned live clients; an expired closed pin eventually frees a slot',async()=>{
 const f=fixture();await f.start();const r=f.router();
 for(const label of ['B','C','D']){f.deploy(f.build(label));assert.match(await f.stage(r,label),new RegExp('<b>'+label+'</b>'));}
 f.deploy(f.build('E'));assert.match(await f.stage(r,'E'),/<b>D<\/b>/);
 const old=(await f.storage.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-'));assert.equal(old.length,3);
 const meta=await f.storage.open('pn-weekly-refresh-state-/pn-weekly/'), key=f.url('__pn_refresh__/client/B'),pin=await (await meta.match(key)).json();
 assert.equal((await r.pinnedAsset({clientId:'B'},f.url('highway-page.js'),'highway-page.js')).status,200);
 f.live.delete('B');await meta.put(key,new Response(JSON.stringify({...pin,until:0})));
 assert.match(await f.stage(r,'E-retry'),/<b>E<\/b>/);
 assert.equal((await f.storage.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-')).length,3);
});

test('dedicated module worker binds from exact app entry before receiving unversioned members',async()=>{
 const f=fixture();await f.start();const r=f.router(),B=f.build('B');
 f.deploy(B);await f.stage(r,'window-B');
 const worker={clientId:'child-B',request:{destination:'worker'}},unbound={clientId:'unbound',request:{destination:'worker'}};
 assert.equal((await r.pinnedAsset(unbound,f.url('highway-page.js'),'highway-page.js')).status,503);
 assert.equal((await r.pinnedAsset(unbound,f.url('app.js?v=0000000000000000'),'app.js')).status,503);
 assert.equal(await (await r.pinnedAsset(worker,B.entry,'app.js')).text(), B.app);
 assert.equal(await (await f.router().pinnedAsset(worker,f.url('highway-page.js'),'highway-page.js')).text(),B.js);
});

test('srcdoc stylesheet carries both app root and CSS hash and binds frame fonts before returning',async()=>{
 const f=fixture();await f.start();const r=f.router(),B=f.build('B');
 f.deploy(B);const html=await f.stage(r,'window-B'),style=html.match(/v=([a-f0-9]{16})"><b>/)[1];
 const exact=f.url('styles.css?v='+style+'&pn_release='+B.entry.searchParams.get('v'));
 const frame={clientId:'frame-B',request:{destination:'style'}};
 assert.equal(await (await r.pinnedAsset(frame,exact,'styles.css')).text(),B.css);
 assert.equal(await (await f.router().pinnedAsset(frame,f.url('THSarabun.ttf'),'THSarabun.ttf')).text(),'fixture');
 const wrong=f.url('styles.css?v=0000000000000000&pn_release='+B.entry.searchParams.get('v'));
 assert.equal((await r.pinnedAsset({clientId:'frame-x',request:{destination:'style'}},wrong,'styles.css')).status,503);
});


test('refresh repairs a damaged native or staged cache without redirecting existing pins or using loose network bytes',async()=>{
 const f=fixture();await f.start();const r=f.router();
 const native=await f.storage.open('pn-weekly-shell-build-a');
 assert.match(await f.stage(r,'native-old'),/<b>A<\/b>/);
 await native.delete(f.url('highway-page.js'));
 assert.match(await f.stage(r,'native-repair'),/<b>A<\/b>/);
 assert.equal(await native.match(f.url('highway-page.js')),undefined);
 const names=async()=> (await f.storage.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-'));
 const [first]=await names(),cache=await f.storage.open(first);
 assert.equal((await r.pinnedAsset({clientId:'native-repair'},f.url('highway-page.js'),'highway-page.js')).status,200);
 await cache.delete(f.url('highway-page.js'));
 f.options.broken='offline';
 const priorReads=f.requests.length;
 const unavailable=await r.navigate({resultingClientId:'offline-no-complete-copy'});
 assert.equal(unavailable.status,503);
 assert.deepEqual(f.requests.slice(priorReads),['index.html'],'no loose network request for evicted member while offline');
 f.options.broken='';
 assert.match(await f.stage(r,'stage-repair'),/<b>A<\/b>/);
 assert.ok((await names()).some(name=>name.endsWith('-r1')));
 assert.equal((await r.pinnedAsset({clientId:'native-repair'},f.url('highway-page.js'),'highway-page.js')).status,503);
 assert.equal(await (await r.pinnedAsset({clientId:'stage-repair'},f.url('highway-page.js'),'highway-page.js')).text(),'/* lazy A */');
 const freshWorker={clientId:'new-worker-after-repair',request:{destination:'worker'}},a=f.build('A');
 assert.equal((await r.pinnedAsset(freshWorker,a.entry,'app.js')).status,200);
 assert.equal(await (await r.pinnedAsset(freshWorker,f.url('highway-page.js'),'highway-page.js')).text(),'/* lazy A */');
 f.worker.navigator.onLine=false;
 const before=f.requests.length;
 assert.match(await f.stage(r,'offline-repaired'),/<b>A<\/b>/);
 assert.deepEqual(f.requests.slice(before),[],'reported offline skips the network entirely');
});

test('obsolete close-all message stays hidden but real refresh and incomplete-release notices remain',async()=>{
 const answer=data=>({postMessage:(_message,[port])=>port.postMessage(data)});
 const waiting=answer({ready:true,buildId:'new'}),reg={waiting};
 const worker={controller:answer(null),addEventListener(){}};
 const el={hidden:false,textContent:'stale'};
 const show=bindCoherentRefreshNotice(reg,worker,el,'old');
 await show();assert.deepEqual(el,{hidden:true,textContent:''});
 worker.controller=answer({ready:true,buildId:'old'});
 await show();assert.equal(el.hidden,false);assert.match(el.textContent,/รีเฟรชแท็บนี้/);
 worker.controller=answer({ready:true,previous:true});
 await show();assert.equal(el.hidden,false);assert.match(el.textContent,/กำลังใช้รุ่นที่ตรวจสอบแล้ว/);
});

test('online launch bypasses stale index intermediaries without dropping a verified build or an existing tab',async()=>{
 const f=fixture();await f.start();const r=f.router();
 const A=f.build('Version 28.37','A'),B=f.build('Version 28.37','B');
 f.deploy(A);assert.match(await f.stage(r,'existing'),/<b>Version 28.37<\/b>/);
 const releases=async()=> (await f.storage.keys()).filter(name=>name.startsWith('pn-weekly-refresh-build-')).sort();
 const old=await releases();
 f.options.staleIndex=A.html;f.deploy(B);
 assert.equal(await f.stage(r,'fresh'),B.html,'a new build must not get stuck on the old same-label CDN index');
 const after=await releases();assert.equal(after.length,old.length+1);assert.ok(old.every(name=>after.includes(name)));
 assert.equal(await f.stage(r,'unchanged'),B.html);
 assert.deepEqual(await releases(),after,'same-build launch neither stages nor deletes a release');
 assert.equal(await (await r.pinnedAsset({clientId:'existing'},f.url('highway-page.js'),'highway-page.js')).text(),A.js);
 f.deploy(f.build('Version 28.37','C'));f.options.broken='highway-page.js';
 assert.equal(await f.stage(r,'partial'),B.html);
 assert.deepEqual(await releases(),after,'partial deployment is discarded; verified caches remain');
 f.worker.navigator.onLine=false;
 assert.equal(await f.stage(r,'offline'),B.html);
 assert.ok(f.indexRequests.every(x=>x.cache==='no-store'&&x.query.startsWith('?__pn_release_probe=')));
 assert.equal(new Set(f.indexRequests.map(x=>x.query)).size,f.indexRequests.length,'never reuse an intermediary index cache key');
});
