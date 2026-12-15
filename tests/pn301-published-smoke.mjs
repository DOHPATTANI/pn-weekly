import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {applyWorkCodeCatalog,normalizeState} from '../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],reports:[],contractors:[],years:[2569]}));
const base=new URL('https://dohpattani.github.io/pn-weekly/');
const expected=await readFile('dist/index.html');
const scripts=[...String(expected).matchAll(/<script\b[^>]*\bsrc="(app\.js\?v=([a-f0-9]{16}))"/g)];
assert.equal(scripts.length,1);
const [,appPath,version]=scripts[0];
const manifest=await readFile('dist/app.js');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(hash(manifest).slice(0,16),version);
const timeout=Date.now()+9*60_000;
const read=async path=>{
 const r=await fetch(new URL(path,base),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(8000)});
 return r.ok?hash(Buffer.from(await r.arrayBuffer())):null;
};
let hashes;
for(;;){
 try{hashes=await Promise.all(['index.html','',appPath].map(read));if(hashes[0]===hash(expected)&&hashes[1]===hash(expected)&&hashes[2]===hash(manifest))break;}
 catch{}
 if(Date.now()>=timeout)throw Error('Exact published artifact match not reached: '+JSON.stringify(hashes));
 await new Promise(r=>setTimeout(r,5000));
}
console.log(JSON.stringify({version,publishedIndexSha256:hashes[0],publishedAppSha256:hashes[2]}));

for(const [name,engine,viewport] of [['chromium',chromium,{width:1440,height:900}],['webkit',webkit,{width:390,height:844}]]){
 const browser=await engine.launch();
 try{
  const context=await browser.newContext({viewport,serviceWorkers:'block',locale:'th-TH'});
  const mutationAttempts=[];
  await context.route('**/*',route=>{
   const r=route.request(),url=new URL(r.url());
   if(url.origin===base.origin&&r.method()==='GET')return route.continue();
   if(url.hostname.endsWith('.supabase.co')&&r.method()==='POST'&&url.pathname==='/rest/v1/rpc/pn2_load_branding')return route.fulfill({json:{}});
   if(url.hostname.endsWith('.supabase.co')&&r.method()==='POST'&&url.pathname==='/rest/v1/rpc/pn2_load_screen')return route.fulfill({json:workspace});
   if(url.hostname.endsWith('.supabase.co')&&r.method()==='POST'&&/^\/rest\/v1\/rpc\/pn2_(?!load_|highway_list_)/.test(url.pathname))mutationAttempts.push(url.pathname.split('/').at(-1));
   return route.abort();
  });
  const page=await context.newPage();
  const appResponse=page.waitForResponse(response=>response.url()===new URL(appPath,base).href&&response.ok());
  await page.goto(base.href);
  assert.equal(hash(await (await appResponse).body()),hash(manifest));
  await page.locator('#app[data-screen]').waitFor({timeout:12000});
  const state=page.locator('#pwa-update-status');
  assert.equal(await state.count(),1);
  assert.equal(await state.getAttribute('role'),'status');
  assert.equal(await state.isVisible(),false);
  assert.equal(await state.textContent(),'');
  assert.equal(await page.getByText(/เว็บรุ่นใหม่พร้อมแล้ว/).filter({visible:true}).count(),0);
  const startupFeedback=await page.locator('#operation-feedback[data-phase="success"]:visible').evaluateAll(nodes=>nodes.map(node=>({
   title:node.querySelector('h2')?.textContent,
   detail:node.querySelector('p')?.textContent,
   toast:document.querySelector('#toast')?.textContent
  })));
  console.log(JSON.stringify({browser:name,startupFeedback}));
  assert.deepEqual(startupFeedback,[]);
  assert.deepEqual(mutationAttempts,[]);
  console.log(JSON.stringify({browser:name,version,hiddenStatusWithoutWaiting:true,noFalseSave:true,productionRpcCalls:0}));
 }finally{await browser.close();}
}
