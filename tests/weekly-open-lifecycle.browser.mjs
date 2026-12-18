import { createPGliteSupabaseFixture, installPGliteSupabaseFixture } from './pglite-supabase-fixture.mjs';
import fs from 'node:fs/promises';import path from 'node:path';const root=process.cwd();
import { chromiumLaunchOptions } from '../tools/test-runtime.mjs';
 const {chromium}=await import('playwright'),{default:assert}=await import('node:assert/strict'),A=await import('../app.js');
 await fs.mkdir('work/v26',{recursive:true});const schema=await fs.readFile(path.join(root,'supabase/schema.sql'),'utf8');

 const projects=Array.from({length:1},(_,i)=>({id:'P-QA-'+i,contract:(i+1)+'/2569',year:2569,funding:i<42?'DOH':'PROVINCE',title:'งานทดสอบหน้าจอ ติดตั้งอุปกรณ์อำนวยความปลอดภัย ทางหลวงหมายเลข '+[42,43,409,410,418,4092,4157][i%7],category:'CAT-QA',start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,extensions:[],contractor:'ผู้รับจ้างทดสอบ '+(i%25+1),supervisor:'ผู้ควบคุมทดสอบ '+(i%16+1),extras:{}}));
 const seed=A.normalizeState({version:1,years:[2569],projects,categories:[{id:'CAT-QA',name:'ทดสอบ'}],settings:{organization:'แขวงทางหลวงปัตตานี · ข้อมูลทดสอบ',title:'รายงานทดสอบ'},reports:[],audit:[],importHistory:[]});
 seed.budgetAccounts=[{id:'B1',name:'สผ.'},{id:'B2',name:'สร.'},{id:'B3',name:'สป.'}];
 seed.workCodes.push({id:'WC-QA',name:'31510',code:'WC999999'});seed.workNames.push({id:'WN-QA',name:'งานราวกันอันตราย',codeIds:['WC-QA'],code:'WN999999'});
 for(const [i,r]of seed.contractRegistry.entries()){Object.assign(r,{workCodeId:'WC-QA',workNameId:'WN-QA',p301:{assetCategory:'สินทรัพย์โครงสร้างพื้นฐานอื่น',usefulLifeYears:10,depreciationRate:10,dayCountMethod:'actual'},actualCost:1000000+i*50000,contractValue:1200000+i*50000,budgetAccount:['สผ.','สร.','สป.'][i%3],budgetAccountId:['B1','B2','B3'][i%3],acceptanceDate:'',deliveryDate:'',segments:[{routeNumber:String([42,43,409,410,418,4092,4157][i%7]),controlSection:'0'+String(i%9+1).padStart(3,'0'),kmStart:'14+220',kmEnd:'18+252',direction:'LT+RT'}]});}
 for(const funding of ['DOH'])for(let i=0;i<2;i++){const end=A.addDays('2026-10-12',-7*i),ps=projects.filter(p=>p.funding===funding),entries=Object.fromEntries(ps.map((p,j)=>{const actual=i===0?99:90;return [p.id,{plan:95,weekly:i===0?9:90,actual,note:i===0?'หมายเหตุเดิมปัจจุบัน':'หมายเหตุเดิมรายงานปิด',payment:'รอส่งมอบงาน',paymentDate:'',deliveryDate:'',acceptanceDate:'',confirmed:j%2===0}];}));seed.reports.push({id:'QA-'+funding+'-'+i,year:2569,funding,title:'สัปดาห์ '+(44-i),start:A.addDays(end,-6),end,reference:end,locked:i>0,imported:true,entries,snapshots:Object.fromEntries(ps.map(p=>[p.id,A.clone(p)])),settingsSnapshot:A.clone(seed.settings)});}
 Object.assign(seed,A.applyWorkCodeCatalog(seed));
 const bundleAssets=Object.keys(JSON.parse(await fs.readFile(path.join(root,'src/manifest.json'),'utf8'))).filter(name=>/^[a-z0-9-]+\.(js|css)$/.test(name));
 const {default:http}=await import('node:http'),auditMime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png'},server=http.createServer(async(req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(name.startsWith('/pn-weekly/'))name=name.slice('/pn-weekly'.length);name=name.replace(/^\/+/,'');const allowed=['index.html','404.html',...bundleAssets,'THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];const target=(!name||!path.extname(name))?'index.html':name;if(!allowed.includes(target)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',auditMime[path.extname(target)]||'application/octet-stream');res.end(await fs.readFile(path.join(root,target)));}catch{res.writeHead(500);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,...chromiumLaunchOptions(chromium)}),results=[];
 try{for(const width of(process.env.PN_QA_WIDTHS||'1500,375').split(',').map(Number)){
 const db=await createPGliteSupabaseFixture();
 try{
 await installPGliteSupabaseFixture(db);
 await db.exec(schema);
 await db.exec("select set_config('pn2.importing','yes',false)");await db.query('select pn2_save_workspace($1,0)',[JSON.stringify(seed)]);await db.exec("select set_config('pn2.importing','',false)");const full=async()=>(await db.query('select pn2_load_workspace() d')).rows[0].d;assert.deepEqual((await full()).reports,seed.reports);
 await db.query("insert into public.pn2_import_runs(workspace_id,id,ordinal,payload) values('00000000-0000-0000-0000-000000000001','QA-HISTORY',-1,$1)",[JSON.stringify({id:'QA-HISTORY',at:'2026-10-24T00:00:00Z',fileName:'QA history',format:'JSON',changes:[{path:'contractRegistry / test / title',kind:'updated',before:'เดิม',after:'ใหม่'},{path:'contractRegistry / test2',kind:'added',after:{title:'ใหม่'}}]})]);
 const ctx=await browser.newContext({viewport:{width,height:Number(process.env.PN_QA_HEIGHT||1000)},reducedMotion:width===375?'reduce':'no-preference',hasTouch:width<=640,isMobile:width<=640}),errors=[],calls=[];let failNext=false,scopeDelay=0,delaySave=false;await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===base)return route.continue();if(!u.hostname.endsWith('.supabase.co'))return route.fulfill({contentType:'text/css',body:''});const b=route.request().postDataJSON(),rpc=u.pathname.split('/').at(-1),params={pn2_load_asset_history:[b.requested_route,b.requested_control,b.requested_year,b.requested_funding],pn2_record_activity:[b.event],pn2_load_workspace:[],pn2_load_active_workspace:[],pn2_search_history:[b.requested_page,b.requested_query,b.requested_kind],pn2_load_history_page:[b.requested_page],pn2_load_history_change:[b.requested_run,b.requested_index],pn2_load_import_history:[],pn2_load_branding:[b.known_hash],pn2_load_screen:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_scope:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_report_detail:[b.requested_report],pn2_import_changes:[b.changes,b.expected_revision,b.source],pn2_patch_workspace:[b.changes,b.expected_revision,b.action],pn2_save_entry:[b.report_id,b.contract_id,b.entry,b.changes,b.expected_revision,b.action],pn2_amend_report_delta:[b.report_id,b.entries_patch,b.expected_revision]}[rpc];calls.push(rpc);if(delaySave&&rpc==='pn2_patch_workspace')await new Promise(resolve=>setTimeout(resolve,800));try{if(!params)throw Error('Unexpected RPC '+rpc);if(scopeDelay&&rpc==='pn2_load_scope')await new Promise(resolve=>setTimeout(resolve,scopeDelay));if(failNext&&rpc==='pn2_import_changes'){failNext=false;return route.fulfill({status:503,json:{message:'QA จำลองบันทึกไม่สำเร็จ'}});}const v=params.map(x=>typeof x==='object'&&x!==null?JSON.stringify(x):x),d=(await db.query(`select ${rpc}(${v.map((_,i)=>'$'+(i+1)).join(',')}) d`,v)).rows[0].d;return route.fulfill({json:d});}catch(e){return route.fulfill({status:400,json:{message:e.message}});}});


 const p=await ctx.newPage();
 const assertVisible=async(selector)=>p.locator(selector).waitFor({state:'visible',timeout:9000});
 const pid=projects[0].id;
 const entryId='QA-DOH-0';
 const previousId='QA-DOH-1';
 const snapshot=async id=>(await db.query('select (public.pn2_load_report_detail($1))->\'report\' d',[id])).rows[0].d.entries[pid];
 const previous=await snapshot(previousId);
 const waitStored=async(predicate)=>{
  for(let n=0;n<35;n++){const row=await snapshot(entryId);if(predicate(row))return row;await new Promise(r=>setTimeout(r,200));}
  throw Error('not persisted: '+JSON.stringify(await snapshot(entryId)));
 };
 await p.goto(base+'/weekly');
 await assertVisible('.weekly-table');
 const row=p.locator('.weekly-table tr[data-id]').first(), action=row.locator('[data-contract-dates]'), badge=row.locator('.pn-weekly-lifecycle');
 assert.equal(await action.count(),0);
 assert.equal(await row.locator('[data-entry="payment"]').count(),0);
 const batch=p.getByRole('button',{name:'อัปเดตข้อมูล',exact:true});
 if(await batch.count())await batch.click();
 await row.locator('[data-entry="actual"]').fill('100');
 await p.locator('#save-weekly-drafts').click();
 const completed=await waitStored(x=>x.actual===100);
 assert.equal(completed.note,'งานแล้วเสร็จ รอส่งมอบงาน');
 await p.locator('.weekly-table-panel [data-selection-mode]').click();
 await action.waitFor({state:'visible',timeout:7000});
 assert.equal((await badge.textContent()).trim(),'รอส่งมอบงาน');
 assert.match(await action.innerText(),/บันทึกส่งมอบ/);
 const fillDay=async(name,value)=>{
  await p.locator('#modal input[name="'+name+'"]').evaluate((el,v)=>{
   if(el._flatpickr)el._flatpickr.setDate(v,true,'Y-m-d');
   else{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));}
  },value);
 };
 await action.click();
 await assertVisible('#modal form');
 assert.equal(await p.locator('#modal [name="paymentDate"]').count(),0);
 await fillDay('deliveryDate','2026-10-09');
 await fillDay('acceptanceDate','2026-10-10');
 await p.locator('#modal form button[type="submit"]').click();
 const handover=await waitStored(x=>x.payment==='รอเบิกจ่าย');
 assert.deepEqual([handover.deliveryDate,handover.acceptanceDate,handover.note],['2026-10-09','2026-10-10','รอเบิกจ่าย']);
 await p.locator('#modal').waitFor({state:'hidden',timeout:7000});
 assert.match(await action.innerText(),/บันทึกวันเบิกจ่าย/);
 await action.click();
 await assertVisible('#modal form');
 assert.equal(await p.locator('#modal [name="deliveryDate"]').count(),0);
 await fillDay('paymentDate','2026-10-11');
 await p.locator('#modal form button[type="submit"]').click();
 const paid=await waitStored(x=>x.payment==='เบิกจ่ายแล้ว');
 assert.equal(paid.note,'เบิกจ่ายแล้ว วันที่ 11 ตุลาคม 2569');
 assert.deepEqual(await snapshot(previousId),previous);
 await p.reload();await assertVisible('.weekly-table');
 assert.equal((await badge.textContent()).trim(),'เบิกจ่ายแล้ว');
 assert.equal(await action.count(),0);
 assert.equal(await row.locator('[data-entry="note"]').inputValue(),paid.note);
 console.log('real isolated SQL + browser lifecycle PASS',width,calls.filter(x=>/save|patch/.test(x)));
 await p.screenshot({path:'work/v26/weekly-lifecycle-'+width+'.png',animations:'disabled'});
 await ctx.close();
 }finally{await db.close();}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}

