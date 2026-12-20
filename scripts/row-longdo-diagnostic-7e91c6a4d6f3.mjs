import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const origin='https://dohpattani.github.io';
const root=origin+'/pn-weekly/qa-row-map-7e91c6a4d6f3/';
const release=origin+'/pn-weekly/roadnet.js';
const branch='refs/heads/qa/row-longdo-diagnostic-7e91c6a4d6f3';
const vendor='https://api.longdo.com';
const files=new Map([
 [root,{name:'index',kind:'document',sha:'1305f75ca8cdb06e241cc8268e2b62418a1a4e24838ad2959f112b94a3784906'}],
 [root+'proof.mjs',{name:'proof',kind:'script',sha:'b1fb996d629d587cff93d581f40bff872f39057121c04a9863013ed09b550084'}],
 [root+'renderer.mjs',{name:'renderer',kind:'script',sha:'7344959c8ca83a3eeac517bc4468d7eadc24877d2666410d79370f4c2c034a2e'}],
 [release,{name:'publishedRoadnet',kind:'script',sha:'79010e8c2e6d1d5ff9bbf766b40e6e3d1bab6ab87ea14ed04a0d585a9e733fe8'}]
]);
// Primary docs establish only the SDK URL (Longdo API3 developer guide and the
// exact renderer). No known standard NORMAL tile path is approved by this run.
// Do not use GISTDA/custom layers or forward undocumented vendor requests.
function newGuard(){
 const used=new Set();let sdkSent=false;
 return ({url,method,type,top,from,started})=>{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password||method!=='GET'||!top)return 'deny';
  const pin=files.get(url);
  if(pin&&pin.kind===type&&!used.has(url)&&
     (type==='document'||from===root)&&(pin.name!=='publishedRoadnet'||started)){
   used.add(url);return pin;
  }
  if(u.origin===vendor&&u.pathname==='/map3/'&&started&&!sdkSent&&type==='script'&&from===root&&
     !u.hash&&[...u.searchParams].length===1&&/^[a-f0-9]{32}$/i.test(u.searchParams.get('key')??'')){
   sdkSent=true;return 'sdk';
  }
  return 'deny';
 };
}
// Collect bounded sanitized category presence only; never retain raw URLs.
function sanitizedLongdoCategory(value){
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||!u.hostname.endsWith('.longdo.com'))return null;
  const host=['api.longdo.com','map.longdo.com','ms.longdo.com'].includes(u.hostname)?u.hostname:'other-longdo-subdomain';
  const tail=u.pathname.toLowerCase();
  const pathClass=tail==='/'?'origin-or-root':tail==='/map3/'?'sdk-bootstrap':
   /\.(?:m?js)$/.test(tail)?'js-asset':/\.css$/.test(tail)?'css-asset':
   /\.(?:woff2?|ttf|otf)$/.test(tail)?'font-asset':/\.(?:png|jpe?g|webp|svg|gif)$/.test(tail)?'image-asset':
   /\.(?:pbf|mvt)$/.test(tail)?'vector-extension':/\.json$/.test(tail)?'json-asset':'opaque-path';
  return {host,pathClass};
 }catch{return null;}
}
const browserTypes=['document','stylesheet','image','media','font','script','texttrack','xhr','fetch','eventsource','websocket','manifest','other'];
const verbs=['GET','HEAD','OPTIONS','POST','PUT','PATCH','DELETE'];
const recordRoute=(values,u,method,type)=>{
 const safe=sanitizedLongdoCategory(u);
 if(!safe||values.size>=12)return;
 const value={...safe,method:verbs.includes(method)?method:'OTHER',type:browserTypes.includes(type)?type:'other'};
 values.set(JSON.stringify(value),value);
};

// Values crossing out of the page are untrusted even when our own listener
// captured them. Never serialize page-evaluated objects into the receipt.
const nodeCspHosts=new Set(['api.longdo.com','map.longdo.com','ms.longdo.com','other-longdo-subdomain']);
const nodeCspClasses=new Set(['origin-or-root','sdk-bootstrap','js-asset','css-asset','font-asset','image-asset','vector-extension','json-asset','opaque-path']);
const nodeCspDirectives=new Set(['default-src','script-src','script-src-elem','connect-src','img-src','style-src','style-src-elem','font-src','worker-src','frame-src','media-src','other']);
function trustedCspSummary(value){
 const result=new Map();
 if(!Array.isArray(value))return [];
 // Cap inspected rows as well as output, and deduplicate normalized tuples.
 for(let i=0;i<Math.min(value.length,12);i++){
  const row=value[i];
  if(row===null||typeof row!=='object'||Array.isArray(row))continue;
  const own=k=>Object.getOwnPropertyDescriptor(row,k)?.value;
  const host=own('host'),pathClass=own('pathClass'),directive=own('directive');
  if(!nodeCspHosts.has(host)||!nodeCspClasses.has(pathClass)||!nodeCspDirectives.has(directive))continue;
  result.set(host+'|'+pathClass+'|'+directive,{host,pathClass,directive});
 }
 return [...result.values()];
}
async function safeReadCsp(page){
 if(!page||page.isClosed())return [];
 try{
  // Browser-side cap is defense in depth, Node validates every value again.
  const sample=await page.evaluate(()=>{
   const values=window.__pnLongdoGuardCspCategories?.();
   return Array.isArray(values)?values.slice(0,12):[];
  });
  return trustedCspSummary(sample);
 }catch{return [];}
}

const mode=process.argv[2];
if(mode!=='--self-check'&&(mode!=='--controlled-live'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!==branch||process.env.GITHUB_EVENT_NAME!=='push'||process.env.GITHUB_RUN_ATTEMPT!=='1')){
 console.error('Blocked: exact hosted diagnostic push required.');process.exit(2);
}
const guard=newGuard();
const probe=(url,extra={})=>guard({url,method:'GET',type:'script',top:true,from:root,started:true,...extra});
const sample=vendor+'/map3/?key='+'0'.repeat(32);
assert.equal(probe(root,{type:'document'}).name,'index');
assert.equal(probe(root+'proof.mjs',{started:false}).name,'proof');
assert.equal(probe(release,{started:false}),'deny');
assert.equal(probe(release).name,'publishedRoadnet');
assert.equal(probe(sample,{started:false}),'deny');
assert.equal(probe(sample,{method:'POST'}),'deny');
assert.equal(probe(sample,{from:origin+'/pn-weekly/'}),'deny');
assert.equal(probe(sample+'&other=x'),'deny');
assert.equal(probe(sample),'sdk');
for(const u of [sample,vendor+'/map3/map.js','https://ms.longdo.com/mmmap/tile.php?mode=unexpected',
 'https://synthetic.supabase.co/rest/v1/rpc/pn2_load_workspace',origin+'/pn-weekly/app.js',
 root+'renderer.mjs?v=unexpected',vendor+'/RouteService/json/route/guide',root+'renderer.mjs#bad'])assert.equal(probe(u),'deny');
const {chromium}=mode==='--self-check'&&process.env.LOCAL_PLAYWRIGHT_MODULE
 ?await import(pathToFileURL(process.env.LOCAL_PLAYWRIGHT_MODULE).href):await import('playwright');
const seen={files:{},sdkStatus:null,sdkScript:false,ready:false,renderedControl:false,
 overlayReceipt:null,dragA:false,dragB:false,cleaned:false,tiles:'not-verified-no-approved-NORMAL-endpoints',
 denied:0,deniedSupply:0,deniedDb:0,deniedOther:0,proxyDenials:0};
const routeGuard=newGuard();
const routeCategories=new Map();
let cspCategories=[];
const proxy=createServer((_req,res)=>{seen.proxyDenials++;res.writeHead(403).end();});
proxy.on('connect',(_req,socket)=>{seen.proxyDenials++;socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});
await new Promise(done=>proxy.listen(0,'127.0.0.1',done));
const inert=`<!doctype html><html><meta http-equiv="Content-Security-Policy" content="img-src 'none'"><body><p>Guard local smoke.</p><img src="https://api.longdo.com/synthetic-private-opaque-example.png?key=dummy-not-a-key#dummy"></body></html>`;
let browser, page, started=false,stage='browser';
try{
 browser=await chromium.launch({
  ...(mode==='--self-check'&&process.env.LOCAL_CHROMIUM?{executablePath:process.env.LOCAL_CHROMIUM}:{}),
  args:['--no-sandbox','--disable-background-networking','--disable-quic','--dns-prefetch-disable',
   '--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--proxy-server=http://127.0.0.1:'+proxy.address().port,'--proxy-bypass-list=<-loopback>']
 });
 const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false,viewport:{width:1363,height:900}});
 await context.routeWebSocket('**/*',socket=>{seen.denied++;socket.close();});
 function installCspCapture(capture){
  const values=new Map();
  const known=['default-src','script-src','script-src-elem','connect-src','img-src','style-src','style-src-elem','font-src','worker-src','frame-src','media-src'];
  addEventListener('securitypolicyviolation',event=>{
   if(values.size>=12||event.disposition!=='enforce')return;
   const category=capture(event.blockedURI);
   if(!category)return;
   const value={...category,directive:known.includes(event.effectiveDirective)?event.effectiveDirective:'other'};
   values.set(JSON.stringify(value),value);
  });
  Object.defineProperty(window,'__pnLongdoGuardCspCategories',{value:()=>[...values.values()],configurable:false,writable:false});
 }
 await context.addInitScript({content:'('+installCspCapture.toString()+')('+sanitizedLongdoCategory.toString()+');'});
 await context.route('**/*',async r=>{
  try{
   const req=r.request(), url=req.url(), u=new URL(url), frame=req.frame();
   const decision=routeGuard({url,method:req.method(),type:req.resourceType(),top:frame===page?.mainFrame(),from:frame.url(),started});
   if(decision==='deny'){
    seen.denied++;if(u.hostname.endsWith('.supabase.co'))seen.deniedDb++;
    else if(u.hostname.endsWith('.longdo.com')){seen.deniedSupply++;recordRoute(routeCategories,url,req.method(),req.resourceType());}else seen.deniedOther++;
    return await r.abort('blockedbyclient');
   }
   if(mode==='--self-check')return await r.fulfill({status:200,contentType:'text/html',body:inert});
   // Exact genuine deployed assets; no substituted content or credential extraction.
   const response=await r.fetch({maxRedirects:0,maxRetries:0,timeout:6500});
   if(decision==='sdk')seen.sdkStatus=response.status();
   if(response.status()!==200||response.url()!==url)return await r.abort('blockedbyclient');
   if(decision==='sdk'){
    if(!/(?:java|ecma)script/i.test(response.headers()['content-type']??''))return await r.abort('blockedbyclient');
    seen.sdkScript=true;
   }else{
    const actual=createHash('sha256').update(await response.body()).digest('hex');
    seen.files[decision.name]=actual===decision.sha;
    if(!seen.files[decision.name])return await r.abort('blockedbyclient');
   }
   return await r.fulfill({response});
  }catch{await r.abort('blockedbyclient').catch(()=>{});}
 });
 page=await context.newPage();page.setDefaultTimeout(8000);
 const captureCsp=()=>safeReadCsp(page);
 if(mode==='--self-check'){
  stage='local-only';
  await assert.rejects(page.goto(origin+'/pn-weekly/app.js',{timeout:4000}));
  assert.equal(seen.denied,1);
  await page.close();page=await context.newPage();
  await page.goto(root,{waitUntil:'domcontentloaded'});
  assert.match(await page.locator('body').innerText(),/Guard local smoke/);
  await page.waitForFunction(()=>window.__pnLongdoGuardCspCategories?.().length===1);
  cspCategories=await captureCsp();
  assert.equal(routeCategories.size,0);
  const good={host:'api.longdo.com',pathClass:'image-asset',directive:'img-src'};
  const hostile={...good,pathClass:'may-contain-raw-url-or-key'};
  const unsafeGetter=Object.defineProperty({...good},'directive',{get(){throw Error('must never read raw getter');}});
  assert.deepEqual(trustedCspSummary([hostile,unsafeGetter,{...good,unsafe:'never log this'},good]),[good]);
  assert.deepEqual(trustedCspSummary([...Array(12).fill(hostile),good]),[]);
  assert.deepEqual(trustedCspSummary([{...good,host:'new.invalid'},{...good,directive:'arbitrary'}]),[]);
  assert.equal(cspCategories[0].host,'api.longdo.com');
  assert.equal(cspCategories[0].directive,'img-src');
  assert.ok(['origin-or-root','image-asset'].includes(cspCategories[0].pathClass));
  const syntheticCategories=new Map();
  recordRoute(syntheticCategories,'https://ms.longdo.com/private/example.pbf?key=synthetic-secret#secret','GET','fetch');
  recordRoute(syntheticCategories,'https://ms.longdo.com/different/example.pbf?key=synthetic-secret','GET','fetch');
  assert.deepEqual([...syntheticCategories.values()],[{host:'ms.longdo.com',pathClass:'vector-extension',method:'GET',type:'fetch'}]);
  assert.equal(sanitizedLongdoCategory('https://unknown.invalid/private/file.js'),null);
  console.log(JSON.stringify({result:'PASS',mode,liveRequests:0,cspCategories,syntheticRouteCategories:[...syntheticCategories.values()]}));
 }else{
  stage='exact-genuine-qa-fixture';
  await page.goto(root,{waitUntil:'domcontentloaded',timeout:12000});
  const status=page.locator('#status');
  await page.locator('#start:enabled').waitFor({state:'visible'});
  assert.match(await status.innerText(),/ยังไม่ได้ติดต่อ Longdo/);
  assert.deepEqual(seen.files,{index:true,proof:true,renderer:true});
  assert.equal(seen.sdkStatus,null);
  stage='real-sdk-start-and-ready';
  started=true;await page.locator('#start').click();
  await page.waitForFunction(()=>/ตัวแสดง Longdo พร้อม|แผนที่ไม่พร้อม|ไม่สามารถเปิดตัวทดสอบ/.test(document.querySelector('#status')?.textContent??''),null,{timeout:18000});
  seen.ready=/ตัวแสดง Longdo พร้อม/.test(await status.innerText());
  assert.ok(seen.ready&&seen.sdkScript&&seen.files.publishedRoadnet);
  // Pinned source invokes ready only after adding the full synthetic line.
  // This is exact constructor input, not independent vendor-rendered vertex count.
  seen.overlayReceipt='ready-after-adding-1508-source-points';
  seen.renderedControl=await page.locator('#map').locator('canvas, svg').count()>0;
  const pins=['A','B'].map(label=>page.locator('#map').getByText(label,{exact:true}).first());
  const measure=locator=>locator.boundingBox({timeout:2000});
  for(const [i,label] of ['A','B'].entries()){
   stage='marker-'+label+'-drag';
   const own=await measure(pins[i]),other=await measure(pins[1-i]);
   assert.ok(own&&other&&own.width&&own.height);
   const x=own.x+own.width/2,y=own.y+own.height/2;
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+18,y-11,{steps:8});await page.mouse.up();
   assert.match(await status.innerText(),/ย้ายจุดสมมุติบนแผนที่ได้แล้ว/);
   const moved=await measure(pins[i]),unchanged=await measure(pins[1-i]);
   assert.ok(moved&&unchanged&&Math.hypot(moved.x-own.x,moved.y-own.y)>5&&Math.hypot(unchanged.x-other.x,unchanged.y-other.y)<4);
   seen['drag'+label]=true;
  }
  stage='isolated-map-cleanup';
  await page.locator('#stop:enabled').click();
  assert.match(await status.innerText(),/ปิดแผนที่ทดสอบแล้ว/);
  assert.equal(await page.locator('#map').locator('canvas, svg').count(),0);
  seen.cleaned=true;
  cspCategories=await captureCsp();
  console.log(JSON.stringify({result:'PARTIAL',scope:'SDK + synthetic overlay/drag only; basemap not verified',...seen,routeCategories:[...routeCategories.values()],cspCategories}));
 }
 await context.close();
}catch{
 cspCategories=await safeReadCsp(page);
 console.error(JSON.stringify({result:'BLOCKED',stage,...seen,routeCategories:[...routeCategories.values()],cspCategories}));
 process.exitCode=1;
}finally{await browser?.close();await new Promise(done=>proxy.close(done));}
