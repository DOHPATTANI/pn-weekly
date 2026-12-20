import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const origin='https://dohpattani.github.io';
const root=origin+'/pn-weekly/qa-row-map-7e91c6a4d6f3/';
const release=origin+'/pn-weekly/roadnet.js';
const branch='refs/heads/qa/row-longdo-smoke-7e91c6a4d6f3';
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
const mode=process.argv[2];
if(mode!=='--self-check'&&(mode!=='--controlled-live'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!==branch||process.env.GITHUB_EVENT_NAME!=='push')){
 console.error('Blocked: exact hosted QA push required.');process.exit(2);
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
const proxy=createServer((_req,res)=>{seen.proxyDenials++;res.writeHead(403).end();});
proxy.on('connect',(_req,socket)=>{seen.proxyDenials++;socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});
await new Promise(done=>proxy.listen(0,'127.0.0.1',done));
const inert='<!doctype html><html><body><p>Guard local smoke.</p></body></html>';
let browser, page, started=false,stage='browser';
try{
 browser=await chromium.launch({
  ...(mode==='--self-check'&&process.env.LOCAL_CHROMIUM?{executablePath:process.env.LOCAL_CHROMIUM}:{}),
  args:['--no-sandbox','--disable-background-networking','--disable-quic','--proxy-server=http://127.0.0.1:'+proxy.address().port,'--proxy-bypass-list=<-loopback>']
 });
 const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false,viewport:{width:1363,height:900}});
 await context.routeWebSocket('**/*',socket=>{seen.denied++;socket.close();});
 await context.route('**/*',async r=>{
  try{
   const req=r.request(), url=req.url(), u=new URL(url), frame=req.frame();
   const decision=routeGuard({url,method:req.method(),type:req.resourceType(),top:frame===page?.mainFrame(),from:frame.url(),started});
   if(decision==='deny'){
    seen.denied++;if(u.hostname.endsWith('.supabase.co'))seen.deniedDb++;
    else if(u.hostname.endsWith('.longdo.com'))seen.deniedSupply++;else seen.deniedOther++;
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
 if(mode==='--self-check'){
  stage='local-only';
  await assert.rejects(page.goto(origin+'/pn-weekly/app.js',{timeout:4000}));
  assert.equal(seen.denied,1);
  await page.close();page=await context.newPage();
  await page.goto(root,{waitUntil:'domcontentloaded'});
  assert.match(await page.locator('body').innerText(),/Guard local smoke/);
  console.log(JSON.stringify({result:'PASS',mode,denied:seen.denied,liveRequests:0}));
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
  console.log(JSON.stringify({result:'PARTIAL',scope:'SDK + synthetic overlay/drag only; basemap not verified',...seen}));
 }
 await context.close();
}catch{
 console.error(JSON.stringify({result:'BLOCKED',stage,...seen}));
 process.exitCode=1;
}finally{await browser?.close();await new Promise(done=>proxy.close(done));}
