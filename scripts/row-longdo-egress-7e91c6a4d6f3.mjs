import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {fileURLToPath} from 'node:url';

const pages='https://dohpattani.github.io/pn-weekly/';
const docs='https://api.longdo.com/map/doc/demo/basic/04-overlay.en.php';
const allowed=new Map([[pages,'pages'],[docs,'longdo-public-docs']]);
const exactBranch='refs/heads/qa/row-longdo-egress-7e91c6a4d6f3';
const invoked=fileURLToPath(import.meta.url)===process.argv[1];
function permit(url,method,type,top){
 return method==='GET'&&type==='document'&&top===true&&new URL(url).protocol==='https:'&&allowed.has(url);
}
if(invoked){
 const mode=process.argv[2];
 if(mode!=='--self-check'&&(mode!=='--controlled-live'||process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!==exactBranch||process.env.GITHUB_EVENT_NAME!=='push')){
  console.error('Blocked: only offline self-check or exact hosted QA push is permitted.');
  process.exit(2);
 }
 const cases=[
  [pages,'GET','document',true,true],[docs,'GET','document',true,true],
  [pages+'app.js','GET','script',true,false],[docs+'?ignored=1','GET','document',true,false],
  [docs,'POST','document',true,false],[docs,'GET','document',false,false],[docs,'GET','script',true,false],
  [docs.replace('https:','http:'),'GET','document',true,false],
  ['https://unknown.invalid/','GET','document',true,false],
  ['https://not-pn-weekly.supabase.co/rest/v1/rpc/pn2_load_workspace','GET','document',true,false]
 ];
 for(const [u,m,t,top,expect] of cases)assert.equal(permit(u,m,t,top),expect);
 const {chromium}=process.env.LOCAL_PLAYWRIGHT_MODULE&&mode==='--self-check'
  ?await import(pathToFileURL(process.env.LOCAL_PLAYWRIGHT_MODULE).href):await import('playwright');
 const counts={denied:0,fallbackProxy:0,forwarded:0};
 const proxy=createServer((_req,res)=>{counts.fallbackProxy++;res.writeHead(403).end();});
 proxy.on('connect',(_req,socket)=>{counts.fallbackProxy++;socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});
 await new Promise(done=>proxy.listen(0,'127.0.0.1',done));
 let browser;const checked={};let stage='browser-start';
 try{
  browser=await chromium.launch({
    ...(mode==='--self-check'&&process.env.LOCAL_CHROMIUM?{executablePath:process.env.LOCAL_CHROMIUM}:{}),
    args:['--no-sandbox','--disable-background-networking','--disable-quic','--proxy-server=http://127.0.0.1:'+proxy.address().port,'--proxy-bypass-list=<-loopback>']
  });
  const context=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block',acceptDownloads:false});
  await context.routeWebSocket('**/*',socket=>socket.close());
  let page;
  const once=new Set();
  // Install before any navigation; unsupported or unknown requests never continue.
  await context.route('**/*',async route=>{
   try{
    const r=route.request(),url=r.url();
    if(!permit(url,r.method(),r.resourceType(),r.isNavigationRequest()&&r.frame()===page?.mainFrame())||once.has(url)){
     counts.denied++;return await route.abort('blockedbyclient');
    }
    once.add(url);
    const label=allowed.get(url);
    if(mode==='--controlled-live'){
     // Forward the document GET only, never feed remote HTML or scripts to Chromium.
     counts.forwarded++;
     const document=await route.fetch({maxRedirects:0,maxRetries:0,timeout:6000});
     const contentType=document.headers()['content-type']??'';
     if(document.status()!==200||document.url()!==url||!contentType.toLowerCase().startsWith('text/html')){
      checked[label]={status:document.status(),exactDocument:false};
      return await route.abort('blockedbyclient');
     }
    }
    checked[label]=mode==='--controlled-live'?{status:200,exactDocument:true}:{offlineFixture:true};
    return await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><p>Isolated check complete.</p>'});
   }catch{await route.abort('blockedbyclient').catch(()=>{});}
  });
  page=await context.newPage();
  stage='negative-guard';await assert.rejects(page.goto('https://unknown.invalid/',{timeout:4500}));
  assert.equal(counts.denied,1);assert.equal(counts.forwarded,0);
  await page.close();page=await context.newPage();
  for(const [url,label] of allowed){
   stage=label;await page.goto(url,{timeout:7500,waitUntil:'domcontentloaded'});
   assert.match(await page.locator('body').innerText(),/Isolated check complete/);
  }
  assert.equal(counts.forwarded,mode==='--controlled-live'?2:0);
  console.log(JSON.stringify({result:'PASS',mode,checked,counts}));
  await context.close();
 }catch{
  console.error(JSON.stringify({result:'BLOCKED',mode,stage,checked,counts}));
  process.exitCode=1;
 }finally{await browser?.close();await new Promise(done=>proxy.close(done));}
}
