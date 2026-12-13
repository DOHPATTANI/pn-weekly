import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';
const root=new URL('../dist/',import.meta.url);
const initial=JSON.parse((await readFile(new URL('../src/application-shell.js',import.meta.url),'utf8')).match(/^const BOOTSTRAP=(\{.*\});/m)[1]);
const {normalizeState,applyWorkCodeCatalog}=await import('../app.js');
const normalize=x=>applyWorkCodeCatalog(normalizeState(x));
const raw=normalize({...initial,revision:7,years:[2569],projects:[],contractors:[],reports:[{id:'current',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',year:2569,funding:'DOH',title:'Weekly',entries:{},snapshots:{},locked:false}],loadedScope:{funding:'DOH',year:2569,reportId:'current',previousEntries:{}}});
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  const homepage=u.pathname==='/'||u.pathname==='/weekly';
  const f=homepage?'index.html':u.pathname.slice(1);
  const b=await readFile(new URL(f,root));
  const mime=Object.entries({js:'text/javascript',css:'text/css',html:'text/html',json:'application/json'}).find(([k])=>f.endsWith('.'+k))?.[1]||'application/octet-stream';
  res.setHeader('Content-Type',mime);
  if(!homepage)return res.end(b);
  let html=b.toString().replace(/<meta name="pn-weekly-(?:paid-carry|revalidate)" content="[^"]*">/g,'');
  if(u.searchParams.has('opt'))html=html.replace('</head>','<meta name="pn-weekly-revalidate" content="weekly-revalidate-v1"></head>');
  return res.end(html);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/weekly';
const browser=await chromium.launch(chromiumLaunchOptions(chromium));
try{
 const c=await browser.newContext({serviceWorkers:'allow'});let current=structuredClone(raw),seen=[],writes=[];
 await c.route('https://**/*',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type,apikey,x-client-info','access-control-allow-methods':'POST,OPTIONS'}});
  const name=new URL(route.request().url()).pathname.split('/').pop();
  if(!route.request().url().includes('/rest/v1/rpc/'))return route.abort();
  if(name==='pn2_load_branding')return route.fulfill({json:{hash:'fixture',logo:''}});
  if(name==='pn2_load_screen'&&route.request().headers()['x-client-info']==='pn-weekly/paid-saved-v2')return route.fulfill({json:null});
  if(name!=='pn2_load_screen'){writes.push(name);return route.abort();}
  const marker=route.request().headers()['x-client-info'];
  const tag=createHash('sha256').update(JSON.stringify(current)).digest('hex');
  const json=!marker?current:marker.endsWith(';'+tag)?{version:'weekly-revalidate-v1',status:'notModified',tag,revision:current.revision,scope:['DOH',2569,'current']}:{version:'weekly-revalidate-v1',status:'full',tag,data:current};
  seen.push({marker,status:json.status??'ordinary',bytes:Buffer.byteLength(JSON.stringify(json))});
  await route.fulfill({json});
 });
 const p=await c.newPage();p.on('pageerror',e=>console.log('PAGE_ERROR',e.message));
 const edit=p.locator('[data-action="edit-week"]');
 await p.goto(url);await edit.waitFor();assert.equal(seen.at(-1).status,'ordinary');assert.equal(seen.length,1);
 await p.goto(url+'?opt');await edit.waitFor();assert.equal(seen.at(-1).status,'full');assert.equal(seen.length,2);
 await p.reload();await edit.waitFor();assert.equal(seen.at(-1).status,'notModified');assert.equal(seen.length,3);
 await edit.focus();await p.keyboard.press('Enter');await p.locator('#modal[open]').waitFor();assert.equal(seen.length,3,'no broad refetch before opening the ordinary editor with full cache');
 current.revision=8;
 await p.reload();await edit.waitFor();assert.equal(seen.at(-1).status,'full');assert.equal(seen.length,4);

 await p.waitForFunction(()=>navigator.serviceWorker.controller);
 await c.setOffline(true);await p.reload();await edit.waitFor();assert.equal(seen.length,4,'existing offline cache works with zero new RPCs');
 assert.deepEqual(writes,[]);
 console.log(JSON.stringify({requests:seen,offline:true,reopenedEditable:true,noMutations:true}));
}finally{await browser.close();server.close();}
