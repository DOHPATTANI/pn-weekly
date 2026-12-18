import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {chromium,webkit} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from './pglite-supabase-fixture.mjs';
import * as A from '../app.js';

const fixtures=(locked,rawPaidNote=false)=>{
 const projects=['PAID','OTHER'].map((id,i)=>({id:'QA-'+id,contract:'QA-'+(i+1)+'/2569',title:'Synthetic '+id,year:2569,funding:'DOH',category:'QA',
  start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,extensions:[],contractor:'Fixture firm',supervisor:'Fixture staff',extras:{}}));
 const seed=A.applyWorkCodeCatalog(A.normalizeState({version:1,years:[2569],projects,categories:[{id:'QA',name:'QA'}],
  settings:{title:'รายงานสมมุติ',organization:'Fixture'},reports:[],audit:[],importHistory:[]}));
 const paid={plan:100,weekly:100,actual:100,payment:'เบิกจ่ายแล้ว',deliveryDate:'2026-10-06',acceptanceDate:'2026-10-07',paymentDate:'2026-10-09',confirmed:true,note:'ทดสอบเดิม'};
 paid.note=rawPaidNote?'Imported paid note preserved as-is':A.paymentNote(paid);
 const other={plan:80,weekly:70,actual:70,payment:'รอส่งมอบงาน',note:'คงไว้',confirmed:locked};
 seed.reports.push({id:'QA-REPORT',year:2569,funding:'DOH',title:'สัปดาห์ที่ 41',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',
  locked,imported:locked,entries:{'QA-PAID':paid,'QA-OTHER':other},
  snapshots:locked?Object.fromEntries(projects.map(x=>[x.id,A.clone(x)])):{},settingsSnapshot:locked?A.clone(seed.settings):{}});
 return seed;
};

const staticAssets=Object.keys(JSON.parse(await readFile('src/manifest.json','utf8'))).filter(n=>/^[a-z0-9-]+\.(js|css)$/.test(n));
const allowed=new Set(['index.html',...staticAssets,'THSarabun.ttf','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png']);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.ttf':'font/ttf','.png':'image/png','.webmanifest':'application/manifest+json'};
let enableFixtureReceipt=false;
const server=createServer(async(req,res)=>{try{
  const name=new URL(req.url,'http://localhost').pathname.replace(/^\/+/,'')||'index.html';
  const key=name==='weekly'?'index.html':name;
  if(!allowed.has(key)){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',mime[extname(key)]||'application/octet-stream');const raw=await readFile(key);
  if(key!=='index.html')return res.end(raw);
  let html=raw.toString('utf8').replace(/<meta name="pn-weekly-(?:paid-carry|revalidate)" content="[^"]*">/g,'');
  if(enableFixtureReceipt)html=html.replace('</head>','<meta name="pn-weekly-paid-carry" content="enabled"></head>');
  return res.end(html);
 }catch{res.statusCode=500;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const engine=process.env.PN_PAID_BROWSER==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,...(engine===chromium?chromiumLaunchOptions(chromium):{})});
const schema=await readFile('supabase/schema.sql','utf8');
try{
 for(const [locked,width,gate,oldDrafts] of [[false,375,false,false],[false,375,true,false],[true,1440,true,false],[false,375,false,true]]){
  enableFixtureReceipt=gate;
  const db=await createPGliteSupabaseFixture();
  try{
   await installPGliteSupabaseFixture(db);
   await db.exec(schema);
   await db.exec("select set_config('pn2.importing','yes',false)");
   const seed=fixtures(locked,oldDrafts);
   await db.query('select public.pn2_save_workspace($1,0)',[JSON.stringify(seed)]);
   await db.exec("select set_config('pn2.importing','',false)");
   const query=async(name,params)=> (await db.query("select public."+name+"("+params.map((_,i)=>"$"+(i+1)).join(",")+") d",
    params.map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v))).rows[0].d;
   const initial=await query('pn2_load_report_detail',['QA-REPORT']);
   if(oldDrafts)assert.equal(initial.report.entries['QA-PAID'].note,'Imported paid note preserved as-is');
   const c=await browser.newContext({viewport:{width,height:900},hasTouch:width<640,isMobile:width<640,serviceWorkers:'block',reducedMotion:'reduce'});
   const saves=[],unexpected=[],errors=[],probeRevisions=[];
   const pendingKey='pn-weekly-pending-edits';
   if(oldDrafts)await c.addInitScript(({key})=>localStorage.setItem(key,JSON.stringify([
    ['QA-REPORT|QA-PAID|note',{reportId:'QA-REPORT',id:'QA-PAID',k:'note',value:'Old saved draft on paid item'}],
    ['QA-REPORT|QA-OTHER|note',{reportId:'QA-REPORT',id:'QA-OTHER',k:'note',value:'Unrelated draft stays'}]
   ])),{key:pendingKey});
   await c.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin===origin)return r.continue();
    if(!u.hostname.endsWith('.supabase.co'))return r.abort();
    const name=u.pathname.split('/').at(-1),body=req.postDataJSON();
    if(name==='pn2_load_screen'&&req.headers()['x-client-info']==='pn-weekly/paid-saved-v2'){
     if(!gate||locked){unexpected.push('unexpected-paid-receipt');return r.abort();}
     // Stub only the read-only capability receipt on this disposable browser, never production.
     const current=await query('pn2_load_report_detail',['QA-REPORT']);
     probeRevisions.push(current.revision);
     return r.fulfill({json:{paidCarryVerification:{reportId:'QA-REPORT',funding:'DOH',year:2569,revision:current.revision,ids:['QA-PAID']}}});
    }
    const params={pn2_load_screen:[body.requested_funding,body.requested_year,body.requested_report],
     pn2_load_report_detail:[body.requested_report],pn2_load_branding:[body.known_hash],
     pn2_amend_report_delta:[body.report_id,body.entries_patch,body.expected_revision],
     pn2_save_entry:[body.report_id,body.contract_id,body.entry,body.changes,body.expected_revision,body.action],
     pn2_record_activity:[body.event]}[name];
    if(['pn2_save_entry','pn2_amend_report_delta'].includes(name))saves.push({name,...body});
    if(!params){unexpected.push(name);return r.fulfill({status:403,json:{message:'No external write or unreviewed RPC in fixture'}});}
    try{return r.fulfill({json:await query(name,params)});}
    catch(error){return r.fulfill({status:400,json:{message:error.message}});}
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
   await p.goto(origin+'/weekly',{waitUntil:'domcontentloaded'});
   const paidRow=p.locator('.weekly-table tr[data-id="QA-PAID"]');
   if(gate&&!locked){
    const show=p.locator('[data-paid-saved-show-all]');await show.waitFor();
    assert.equal(await paidRow.count(),0);
    await show.click();await paidRow.waitFor({state:'attached'});
    assert.equal(await paidRow.locator('[data-entry],[data-inline-name]').count(),0);
   }else await paidRow.waitFor({state:'attached'});
   await p.locator('.weekly-table-panel [data-selection-mode]').click();
   const modal=p.locator('#modal[open]');
   const close=async()=>{await modal.locator('[data-close]').first().click();await modal.waitFor({state:'hidden'});};
   const form=modal.locator('#amend-form');
   const launch=async()=>{
    if(!locked)await paidRow.locator('[data-amend-entry]').click();
    else{await paidRow.locator('.management-column [data-row-details]').click();await modal.locator('[data-row-detail-edit]').click();}
    await form.waitFor();
   };
   if(locked){
    await paidRow.locator('[data-contract-dates]').click();
    const dateReview=modal.locator('[data-paid-edit-review]');
    assert.equal(await dateReview.isVisible(),false);
    await modal.locator('[name=paymentDate]').evaluate(input=>{
     if(input._flatpickr)input._flatpickr.setDate('2026-10-10',true,'Y-m-d');
     else{input.value='2026-10-10';input.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    await modal.locator('button[type=submit]').click();await dateReview.waitFor();
    assert.equal(saves.length,0);await close();assert.equal(saves.length,0);
   }
   await launch();
   if(!locked)assert.equal(await form.locator('[name=contractId] option').count(),1);
   const review=form.locator('[data-paid-edit-review]'),save=form.locator('button[type=submit]');
   assert.equal(await review.isVisible(),false);
   assert.equal(await form.locator('[name=payment]').count(),locked?1:0);
   assert.equal(saves.length,0);
   if(oldDrafts){
    assert.equal(await form.locator('[name=note]').inputValue(),'Old saved draft on paid item');
    await form.locator('[name=note]').fill(initial.report.entries['QA-PAID'].note);
   }
   await save.click();await form.locator('.form-error').filter({hasText:/\S/}).waitFor({state:'visible'});
   assert.match(await form.locator('.form-error').innerText(),/ยังไม่มีข้อมูลเปลี่ยนแปลง/);
   assert.equal(await review.isVisible(),false);assert.equal(saves.length,0);
   await close();
   await launch();
   await form.locator('[name=plan]').fill('98');
   await save.click();await review.waitFor();
   assert.match(await review.innerText(),/QA-1\/2569/);
   assert.match(await review.innerText(),/100 → 98/);
   assert.equal(saves.length,0);
   await close();assert.equal(saves.length,0);
   await launch();
   await form.locator('[name=plan]').fill('98');
   await save.click();await review.waitFor();
   await form.locator('[name=plan]').fill('97');
   await review.waitFor({state:'hidden'});
   if(oldDrafts)await form.locator('[name=note]').fill(initial.report.entries['QA-PAID'].note);
   else if(!locked)await form.locator('[name=note]').fill('บันทึกทดสอบผ่านการยืนยันเฉพาะรายการ');
   else assert.equal(await form.locator('[name=note]').getAttribute('readonly'),'');
   if(!oldDrafts)await form.locator('[name=paymentDate]').evaluate(input=>{
    if(input._flatpickr)input._flatpickr.setDate('2026-10-10',true,'Y-m-d');
    else{input.value='2026-10-10';input.dispatchEvent(new Event('change',{bubbles:true}));}
   });
   await save.click();await review.waitFor();
   assert.equal(saves.length,0);
   await save.click();await modal.waitFor({state:'hidden'});
   assert.equal(saves.length,1);
   assert.equal(saves[0].name,locked?'pn2_amend_report_delta':'pn2_save_entry');
   if(locked)assert.deepEqual(Object.keys(saves[0].entries_patch),['QA-PAID']);
   else assert.equal(saves[0].contract_id,'QA-PAID');
   assert.equal(saves[0].expected_revision,initial.revision);
   const stored=await query('pn2_load_report_detail',['QA-REPORT']);
   assert.equal(stored.report.entries['QA-PAID'].plan,97);
   assert.equal(stored.report.entries['QA-PAID'].paymentDate,oldDrafts?initial.report.entries['QA-PAID'].paymentDate:'2026-10-10');
   if(oldDrafts)assert.equal(stored.report.entries['QA-PAID'].note,initial.report.entries['QA-PAID'].note);
   else if(!locked)assert.match(stored.report.entries['QA-PAID'].note,/บันทึกทดสอบผ่านการยืนยันเฉพาะรายการ/);
   else assert.match(stored.report.entries['QA-PAID'].note,/10 ตุลาคม 2569/);
   assert.equal(stored.report.entries['QA-PAID'].payment,'เบิกจ่ายแล้ว');
   assert.equal(stored.report.entries['QA-PAID'].actual,100);
   assert.equal(stored.report.entries['QA-PAID'].confirmed,initial.report.entries['QA-PAID'].confirmed);
   assert.deepEqual(stored.report.entries['QA-OTHER'],initial.report.entries['QA-OTHER']);
   assert.equal(stored.report.locked,locked);assert.equal(stored.revision,initial.revision+1);
   if(oldDrafts){
    const local=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),pendingKey);
    assert.deepEqual(local.map(([key])=>key),['QA-REPORT|QA-OTHER|note']);
   }
   if(gate&&!locked){
    for(let i=0;i<60&&!probeRevisions.includes(stored.revision);i++)await new Promise(r=>setTimeout(r,35));
    assert.ok(probeRevisions.includes(initial.revision)&&probeRevisions.includes(stored.revision));
   }else assert.deepEqual(probeRevisions,[]);
   assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
   console.log(JSON.stringify({engine:engine.name(),width,locked,noOpenPrompt:true,noOpNoPrompt:true,cancelNoWrite:true,editsInvalidatePrompt:true,sameItemCalls:saves.length,readBack:true,otherItemUnchanged:true,gate,probeRevisions,oldDrafts,noRemoteWrites:true}));
   await c.close();
  }finally{await db.close();}
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
