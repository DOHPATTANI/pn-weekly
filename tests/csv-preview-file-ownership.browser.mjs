import { createPGliteSupabaseFixture, installPGliteSupabaseFixture } from './pglite-supabase-fixture.mjs';
import fs from 'node:fs/promises';import path from 'node:path';const root=process.cwd();
import { chromiumLaunchOptions } from '../tools/test-runtime.mjs';
 const {chromium,webkit}=await import('playwright'),{default:assert}=await import('node:assert/strict'),A=await import('../app.js');
 const schema=await fs.readFile(path.join(root,'supabase/schema.sql'),'utf8');

 const projects=Array.from({length:1},(_,i)=>({id:'P-QA-'+i,contract:(i+1)+'/2569',year:2569,funding:i<42?'DOH':'PROVINCE',title:'งานทดสอบหน้าจอ ติดตั้งอุปกรณ์อำนวยความปลอดภัย ทางหลวงหมายเลข '+[42,43,409,410,418,4092,4157][i%7],category:'CAT-QA',start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,extensions:[],contractor:'ผู้รับจ้างทดสอบ '+(i%25+1),supervisor:'ผู้ควบคุมทดสอบ '+(i%16+1),extras:{}}));
 const seed=A.normalizeState({version:1,years:[2569],projects,categories:[{id:'CAT-QA',name:'ทดสอบ'}],settings:{organization:'แขวงทางหลวงปัตตานี · ข้อมูลทดสอบ',title:'รายงานทดสอบ'},reports:[],audit:[],importHistory:[]});
 seed.budgetAccounts=[{id:'B1',name:'สผ.'},{id:'B2',name:'สร.'},{id:'B3',name:'สป.'}];
 seed.workCodes.push({id:'WC-QA',name:'31510',code:'WC999999'});seed.workNames.push({id:'WN-QA',name:'งานราวกันอันตราย',codeIds:['WC-QA'],code:'WN999999'});
 for(const [i,r]of seed.contractRegistry.entries()){Object.assign(r,{workCodeId:'WC-QA',workNameId:'WN-QA',p301:{assetCategory:'สินทรัพย์โครงสร้างพื้นฐานอื่น',usefulLifeYears:10,depreciationRate:10,dayCountMethod:'actual'},actualCost:1000000+i*50000,contractValue:1200000+i*50000,budgetAccount:['สผ.','สร.','สป.'][i%3],budgetAccountId:['B1','B2','B3'][i%3],acceptanceDate:'',deliveryDate:'',segments:[{routeNumber:String([42,43,409,410,418,4092,4157][i%7]),controlSection:'0'+String(i%9+1).padStart(3,'0'),kmStart:'14+220',kmEnd:'18+252',direction:'LT+RT'}]});}
 for(const funding of ['DOH'])for(let i=0;i<2;i++){const end=A.addDays('2026-10-12',-7*i),ps=projects.filter(p=>p.funding===funding),entries=Object.fromEntries(ps.map((p,j)=>{const actual=i===0?99:90;return [p.id,{plan:95,weekly:i===0?9:90,actual,note:i===0?'หมายเหตุเดิมปัจจุบัน':'หมายเหตุเดิมรายงานปิด',payment:'รอส่งมอบงาน',paymentDate:'',deliveryDate:'',acceptanceDate:'',confirmed:j%2===0}];}));seed.reports.push({id:'QA-'+funding+'-'+i,year:2569,funding,title:'สัปดาห์ '+(44-i),start:A.addDays(end,-6),end,reference:end,locked:i>0,imported:true,...(i>0?{modifiedAt:'2026-10-06T12:00:00Z',amendedVersion:1}:{}),entries,snapshots:Object.fromEntries(ps.map(p=>[p.id,A.clone(p)])),settingsSnapshot:A.clone(seed.settings)});}
 Object.assign(seed,A.applyWorkCodeCatalog(seed));
 const bundleAssets=Object.keys(JSON.parse(await fs.readFile(path.join(root,'src/manifest.json'),'utf8'))).filter(name=>/^[a-z0-9-]+\.(js|css)$/.test(name));
 const {default:http}=await import('node:http'),auditMime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png'},server=http.createServer(async(req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name.startsWith('/pn-weekly/'))name=name.slice('/pn-weekly'.length);name=name.replace(/^\/+/,'');const allowed=['index.html','404.html',...bundleAssets,'THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];const target=(!name||!path.extname(name))?'index.html':name;if(!allowed.includes(target)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',auditMime[path.extname(target)]||'application/octet-stream');res.end(await fs.readFile(path.join(root,target)));}catch{res.writeHead(500);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port,engine=process.env.PN_FOCUS_ENGINE||'chromium',browser=engine==='webkit'?await webkit.launch({headless:true}):await chromium.launch({headless:true,...chromiumLaunchOptions(chromium)});
 try{for(const width of(process.env.PN_QA_WIDTHS||'1500,375').split(',').map(Number)){
 const db=await createPGliteSupabaseFixture();
 try{
 await installPGliteSupabaseFixture(db);
 await db.exec(schema);
 await db.exec("select set_config('pn2.importing','yes',false)");await db.query('select pn2_save_workspace($1,0)',[JSON.stringify(seed)]);await db.exec("select set_config('pn2.importing','',false)");const full=async()=>(await db.query('select pn2_load_workspace() d')).rows[0].d;assert.equal((await full()).reports.length,seed.reports.length);
 await db.query("insert into public.pn2_import_runs(workspace_id,id,ordinal,payload) values('00000000-0000-0000-0000-000000000001','QA-HISTORY',-1,$1)",[JSON.stringify({id:'QA-HISTORY',at:'2026-10-24T00:00:00Z',fileName:'QA history',format:'JSON',changes:[{path:'contractRegistry / test / title',kind:'updated',before:'เดิม',after:'ใหม่'},{path:'contractRegistry / test2',kind:'added',after:{title:'ใหม่'}}]})]);
 const ctx=await browser.newContext({viewport:{width,height:Number(process.env.PN_QA_HEIGHT||1000)},reducedMotion:width===375?'reduce':'no-preference',hasTouch:width<=640,isMobile:width<=640}),errors=[],calls=[];let failNext=false,scopeDelay=0,delaySave=false;const blocked=[],blockedPayload=[];await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===base)return route.continue();if(!u.hostname.endsWith('.supabase.co'))return route.fulfill({contentType:'text/css',body:''});const b=route.request().postDataJSON(),rpc=u.pathname.split('/').at(-1),params={pn2_load_asset_history:[b.requested_route,b.requested_control,b.requested_year,b.requested_funding],pn2_record_activity:[b.event],pn2_load_workspace:[],pn2_load_active_workspace:[],pn2_search_history:[b.requested_page,b.requested_query,b.requested_kind],pn2_load_history_page:[b.requested_page],pn2_load_history_change:[b.requested_run,b.requested_index],pn2_load_import_history:[],pn2_load_branding:[b.known_hash],pn2_load_screen:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_scope:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_report_detail:[b.requested_report],pn2_import_changes:[b.changes,b.expected_revision,b.source],pn2_patch_workspace:[b.changes,b.expected_revision,b.action],pn2_save_entry:[b.report_id,b.contract_id,b.entry,b.changes,b.expected_revision,b.action],pn2_amend_report_delta:[b.report_id,b.entries_patch,b.expected_revision]}[rpc];calls.push(rpc);if(!/^pn2_(?:load_[a-z0-9_]+|search_history)$/.test(rpc)){blocked.push(rpc);if(rpc==='pn2_import_changes')blockedPayload.push(b);return route.fulfill({status:403,json:{message:'read-only local browser audit: write blocked'}});}if(delaySave&&rpc==='pn2_patch_workspace')await new Promise(resolve=>setTimeout(resolve,800));try{if(rpc==='pn2_search_history'||rpc==='pn2_load_history_page'){const change={path:'contractRegistry / test / title',kind:'updated',before:'ก่อน',after:'หลัง'};return route.fulfill({json:{rows:[{run:{id:'QA-HISTORY',at:'2026-10-24T00:00:00Z',fileName:'QA history',format:'JSON',changes:[change]},change,changeIndex:0}],page:1,pages:1,total:1,audit:[]}});}if(!params)throw Error('Unexpected RPC '+rpc);if(scopeDelay&&rpc==='pn2_load_scope')await new Promise(resolve=>setTimeout(resolve,scopeDelay));if(failNext&&rpc==='pn2_import_changes'){failNext=false;return route.fulfill({status:503,json:{message:'QA จำลองบันทึกไม่สำเร็จ'}});}const v=params.map(x=>typeof x==='object'&&x!==null?JSON.stringify(x):x),d=(await db.query(`select ${rpc}(${v.map((_,i)=>'$'+(i+1)).join(',')}) d`,v)).rows[0].d;return route.fulfill({json:d});}catch(e){return route.fulfill({status:400,json:{message:e.message}});}});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   const base=File.prototype.text;
   File.prototype.text=function(){
     if(!this.name.startsWith('slow-'))return base.call(this);
     window.__fixtureReading=this.name;
     return new Promise(resolve=>setTimeout(resolve,750)).then(()=>base.call(this));
   };
 });
 const appRoute=async view=>{await p.goto(base+'/'+view);await p.locator('#app[data-screen="'+view+'"]').waitFor({state:'attached'});await p.waitForLoadState('networkidle',{timeout:6000}).catch(()=>{});};
 const openMenu=async (view,first=true)=>{
  if(first)await appRoute(view);
  const m=p.locator('#app .file-menu>summary').filter({visible:true}).first();if(!await m.evaluate(e=>e.parentElement.open))await m.click({timeout:5000});
  if(view==='projects'){const sub=p.locator('#app .file-submenu>summary').filter({hasText:'รูปแบบระบบ',visible:true}).first();if(!await sub.evaluate(e=>e.parentElement.open))await sub.click();}
  await p.locator(view==='projects'?'[data-action="import-registry-csv"]':'[data-master-csv-import]').filter({visible:true}).first().click();
  await p.locator('#modal[open]').waitFor({state:'visible'});
 };
 const q=(v)=>'"'+String(v).replaceAll('"','""')+'"';
 const reg=(rows)=>['contract,title,start,end,duration',...rows.map(r=>[...r,'2026-10-06','2026-12-31','87'].map(q).join(','))].join('\r\n');
 const cat=(rows)=>[['ชื่อผู้รับจ้าง','ที่อยู่'],...rows].map(r=>r.map(q).join(',')).join('\r\n');
 const fakeFile=(csv,name)=>({name,mimeType:'text/csv',buffer:Buffer.from('\ufeff'+csv)});
 const scenarios=[
  {view:'projects',input:'#registry-file',read:'#load-registry-file',preview:'#registry-import-preview',commit:'#commit-registry-import',make:reg,initial:[['QA-CSV-01','ค่าทดสอบ ONE'],['QA-CSV-01','ค่าทดสอบ DUP'],['QA-CSV-03','ค่าทดสอบ THREE']],slow:[['QA-CSV-44','OLD-REGISTRY-SHOULD-NOT-RETURN']],fast:[['QA-CSV-77','NEW-REGISTRY-SELECTED']]},
  {view:'catalog',input:'#master-file',read:'#master-read',preview:'#master-preview',commit:'#master-commit',make:cat,initial:[['ผู้รับจ้างสมมุติ ONE','ที่อยู่ A'],['ผู้รับจ้างสมมุติ ONE','ที่อยู่ B'],['ผู้รับจ้างสมมุติ THREE','ที่อยู่ C']],slow:[['OLD-CATALOG-SHOULD-NOT-RETURN','ที่อยู่สมมุติ 1']],fast:[['NEW-CATALOG-SELECTED','ที่อยู่สมมุติ 2']]}
 ];
 for(const spec of scenarios){
   await openMenu(spec.view);
   const inp=p.locator(spec.input),read=p.locator(spec.read),box=p.locator(spec.preview);
   await inp.setInputFiles(fakeFile(spec.make(spec.initial),'normal-fixture.csv'));await read.focus();await read.press('Enter');
   await box.locator('table tbody tr').first().waitFor({state:'attached'});
   const summary=await box.locator('.notice').innerText();
   const rows=await box.locator('table tbody tr').count();
   assert.equal(rows,3);
   assert.match(summary,/ซ้ำ [12]/);
   const geometry=await box.locator('table').evaluate(e=>{const s=e.closest('.table-scroll'),r=s.getBoundingClientRect(),m=e.closest('dialog').getBoundingClientRect();return {nextRows:e.tBodies[0].rows.length,wrapperWidth:s.clientWidth,tableWidth:e.scrollWidth,overflow:getComputedStyle(s).overflowX,left:Math.round(r.left),right:Math.round(r.right),dialog:[Math.round(m.left),Math.round(m.right)],viewport:innerWidth};});

   await p.locator(spec.commit).evaluate(e=>window.__staleFixtureCommit=e);
   await inp.setInputFiles(fakeFile(spec.make(spec.slow),'slow-first-fixture.csv'));
   assert.equal(await box.locator('table').count(),0);
   const getQueue=()=>p.evaluate(()=>new Promise(resolve=>{const x=indexedDB.open('pn-weekly',1);x.onupgradeneeded=()=>x.result.createObjectStore('data');x.onerror=()=>resolve([]);x.onsuccess=()=>{const db=x.result,q=db.transaction('data').objectStore('data').get('outbox');q.onerror=()=>{db.close();resolve([]);};q.onsuccess=()=>{db.close();resolve((q.result||[]).filter(j=>j.source));};};}));
   const before=blockedPayload.length,queueBefore=(await getQueue()).length;
   await p.evaluate(()=>window.__staleFixtureCommit.click());
   assert.equal(blockedPayload.length,before);
   await read.focus();await read.press('Enter');await p.waitForFunction(()=>window.__fixtureReading==='slow-first-fixture.csv');
   await inp.setInputFiles(fakeFile(spec.make(spec.fast),'replacement-fixture.csv'));
   assert.equal(await box.locator('table').count(),0);
   assert.equal(await p.locator(spec.commit).count(),0);
   await read.focus();await read.press('Enter');
   await p.waitForFunction(sel=>/NEW-(REGISTRY|CATALOG)-SELECTED/.test(document.querySelector(sel)?.textContent||''),spec.preview,{timeout:5000});
   await p.waitForTimeout(850);
   assert.match(await box.innerText(),/NEW-(REGISTRY|CATALOG)-SELECTED/);
   assert.doesNotMatch(await box.innerText(),/OLD-(REGISTRY|CATALOG)-SHOULD-NOT-RETURN/);

   await inp.setInputFiles(fakeFile(spec.make(spec.slow),'slow-before-close.csv'));
   await read.focus();await read.press('Enter');await p.waitForFunction(()=>window.__fixtureReading==='slow-before-close.csv');
   await p.locator('#modal [data-close]').focus();await p.locator('#modal [data-close]').press('Enter');
   await openMenu(spec.view,false);
   const reopened=[[spec.view==='projects'?'QA-CSV-88':'NEW-CATALOG-REOPENED',spec.view==='projects'?'NEW-REGISTRY-REOPENED':'ข้อมูลทดสอบ']];
   await p.locator(spec.input).setInputFiles(fakeFile(spec.make(reopened),'reopened-fixture.csv'));
   await p.locator(spec.read).focus();await p.locator(spec.read).press('Enter');
   await p.waitForFunction(sel=>/NEW-(REGISTRY|CATALOG)-REOPENED/.test(document.querySelector(sel)?.textContent||''),spec.preview,{timeout:5000});
   await p.waitForTimeout(850);
   assert.doesNotMatch(await p.locator(spec.preview).innerText(),/OLD-(REGISTRY|CATALOG)-SHOULD-NOT-RETURN/);
   assert.equal(blockedPayload.length,before);
   assert.equal(await p.locator(spec.input).evaluate(e=>e.files[0]?.name),'reopened-fixture.csv');

   // Local WebKit's fixture uses a local/demo commit path; proof of the intercepted request is in Chromium.
   if(engine==='webkit'){
    assert.equal((await getQueue()).length,queueBefore);
    await p.locator('#modal [data-close]').press('Enter');
    assert.equal(await p.locator('#modal[open]').count(),0);
    console.log(JSON.stringify({width,engine,view:spec.view,rows,geometry,beforeReplacementGuard:true,fastAfterSlow:true,closeReopen:true,externalWriteAttempt:false,guardedCommit:'covered by Chromium fixture'}));
    continue;
   }
   // Start a clean UI instance for the valid request test, after proving same-dialog and reopen guards.
   await p.locator('#modal [data-close]').press('Enter');
   await openMenu(spec.view,true);
   const unique=String(Date.now());
   const finalRows=spec.view==='projects'?[[unique+'/2569','FINAL-REGISTRY-CURRENT '+unique]]:[['FINAL-CATALOG-CURRENT '+unique,'ที่อยู่ทดสอบ']];
   await p.locator(spec.input).setInputFiles(fakeFile(spec.make(finalRows),'valid-candidate.csv'));
   await p.locator(spec.read).press('Enter');
   await p.waitForFunction(sel=>/FINAL-(REGISTRY|CATALOG)-CURRENT/.test(document.querySelector(sel)?.textContent||''),spec.preview,{timeout:5000});
   const selectionMode=p.locator(spec.preview+' [data-selection-mode]').first();
   const checkbox=p.locator(spec.preview+' tbody [data-row-selector]').first();
   if(await checkbox.count()&&!await checkbox.isChecked()){
    if(!await checkbox.isVisible())await selectionMode.click();
    await checkbox.check();
   }
   await p.locator(spec.commit).focus();await p.locator(spec.commit).press('Enter');
   let queued=[];
   for(let spins=0;spins<24&&blockedPayload.length===before;spins++){queued=await getQueue();if(queued.length>queueBefore)break;await p.waitForTimeout(120);}
   const viaNetwork=blockedPayload.length===before+1;
   if(!viaNetwork)assert.equal(queued.length,queueBefore+1,JSON.stringify({engine,view:spec.view,onLine:await p.evaluate(()=>navigator.onLine),blocked,errors,calls}));
   assert.equal(viaNetwork?queued.length:blockedPayload.length,viaNetwork?queueBefore:before);
   const sent=JSON.stringify(viaNetwork?blockedPayload.at(-1):queued.at(-1));
   assert.match(sent,/FINAL-(REGISTRY|CATALOG)-CURRENT/);
   assert.doesNotMatch(sent,/OLD-(REGISTRY|CATALOG)-SHOULD-NOT-RETURN/);
   await p.locator('#modal form').evaluate(e=>{if(e.getAttribute('aria-busy')==='true')return new Promise(resolve=>{const o=new MutationObserver(()=>{if(e.getAttribute('aria-busy')!=='true'){o.disconnect();resolve();}});o.observe(e,{attributes:true});});});
   if(await p.locator('#modal[open]').count())await p.locator('#modal [data-close]').focus();await p.locator('#modal [data-close]').press('Enter');assert.equal(await p.locator('#modal[open]').count(),0);
   console.log(JSON.stringify({width,engine,view:spec.view,rows,geometry,beforeReplacementGuard:true,fastAfterSlow:true,closeReopen:true,currentSelectionOnly:true,write:viaNetwork?'intercepted locally before DB':'isolated browser outbox only'}));
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({width,engine,blocked,productionAccess:false,submittedToRealService:false}));
 await ctx.close();
 }finally{await db.close();}
 }
 }finally{await browser.close();server.closeAllConnections?.();await new Promise(r=>server.close(r));}
