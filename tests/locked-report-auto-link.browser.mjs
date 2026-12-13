import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
import {chromiumLaunchOptions} from '../tools/test-runtime.mjs';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from '../tests/pglite-supabase-fixture.mjs';
import * as A from '../app.js';

const allowed=new Set(['index.html','manifest.webmanifest','THSarabun.ttf',...Object.keys(JSON.parse(await readFile('src/manifest.json','utf8')))]);
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname.slice(1);
 const name=path.includes('.')?path:'index.html';
 if(!allowed.has(name)){res.statusCode=404;return res.end();}
 const type=name.split('.').at(-1);res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'text/javascript',ttf:'font/ttf',webmanifest:'application/manifest+json'})[type]||'application/octet-stream');
 res.end(await readFile(name));
}catch{res.statusCode=500;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const engine=process.env.PN_CRUD_ENGINE==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,...(engine===chromium?chromiumLaunchOptions(chromium):{})});
try{for(const [width,mode,locked] of process.env.PN_LOCKED_ONLY?[[1440,'light',true]]:[[1440,'light',true],[375,'dark',false]]){
 const db=new PGlite(), context=await browser.newContext({viewport:{width,height:900},isMobile:width<640,hasTouch:width<640,serviceWorkers:'block'});
 try{
  await installPGliteSupabaseFixture(db);await db.exec(await readFile('supabase/schema.sql','utf8'));
  const existing={id:'QA-EXISTING',contract:'QA-KEEP/2569',title:'QA Job',year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,extensions:[],contractor:'Fixture firm',supervisor:'Fixture staff',extras:{}};
  const seed=A.applyWorkCodeCatalog(A.normalizeState({version:1,years:[2569],projects:[existing],categories:[{id:'QA',name:'QA'}],settings:{},reports:[],audit:[],importHistory:[]}));
  seed.reports.push({id:'QA-CRUD-REPORT',year:2569,funding:'DOH',title:'Fixture report',start:'2026-10-06',end:'2026-10-12',reference:'2026-10-12',locked,imported:locked,entries:{'QA-EXISTING':{plan:10,actual:2,weekly:2,confirmed:locked,payment:'รอส่งมอบงาน',note:'',paymentDate:'',deliveryDate:'',acceptanceDate:''}},snapshots:locked?{'QA-EXISTING':A.clone(seed.projects[0])}:{},settingsSnapshot:locked?A.reportSettingsSnapshot(seed.settings):{}});
  await db.exec("select set_config('pn2.importing','yes',false)");
  await db.query('select public.pn2_save_workspace($1,0)',[JSON.stringify(seed)]); await db.exec("select set_config('pn2.importing','',false)");
  const query=async(name,params)=> (await db.query("select public."+name+"("+params.map((_,i)=>"$"+(i+1)).join(",")+") d",params.map(v=>v!==null&&typeof v==='object'?JSON.stringify(v):v))).rows[0].d;
  const writes=[],errors=[],unexpectedMutations=[],links=[];
  await context.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   if(!url.hostname.endsWith('.supabase.co'))return route.abort();
   const name=url.pathname.split('/').at(-1),b=req.postDataJSON();
   const args={pn2_load_screen:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_scope:[b.requested_funding,b.requested_year,b.requested_report],pn2_load_report_detail:[b.requested_report],pn2_load_branding:[b.known_hash],pn2_import_changes:[b.changes,b.expected_revision,b.source],pn2_patch_workspace:[b.changes,b.expected_revision,b.action],pn2_record_activity:[b.event]}[name];
   if(!args&&/save|apply|patch|import|delete|amend/i.test(name))unexpectedMutations.push(name); if(!args)return route.fulfill({status:403,json:{message:'Unreviewed RPC blocked by the fixture'}});
   if(name==='pn2_patch_workspace')writes.push(b);
   if(name==='pn2_import_changes'){assert(b.changes.collections.reports?.upsert?.length===1);assert(b.changes.collections.reports.upsert[0].id==='QA-CRUD-REPORT');links.push(b);}
   try{return route.fulfill({json:await query(name,args)});}catch(e){console.log('fixture RPC error',name,e.message);return route.fulfill({status:400,json:{message:e.message}});}
  });
  const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  const full=()=>query('pn2_load_workspace',[]), initial=await full();
  const modal=p.locator('#modal[open]'),form=modal.locator('#contract-form');
  const navigate=async()=>{await p.goto(origin+'/projects',{waitUntil:'domcontentloaded'});await p.locator('[data-registry-row]').first().waitFor({state:'attached'});await p.waitForTimeout(300);};
  const key='QA-CRUD/2569';
  const target=() => p.locator('tr[data-registry-row]').filter({hasText:key});
  const inspect=async(value,tag)=>{const doc=await full(),record=doc.contractRegistry.find(r=>r.contract===key);assert.equal(record?.note,value,tag);return record;};
  const expectWrite=async(button,number)=>{
   let response;
   try{[response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/pn2_patch_workspace')),button.click({timeout:5000})]);}
   catch(e){console.log('diagnostic number',number,'issues',await modal.locator('.form-error').allTextContents(),'toast',await p.locator('#toast').textContent(),'sync',await p.locator('#sync-status').textContent(),'errors',errors);throw e;}
   assert(response.ok(),await response.text());await modal.waitFor({state:'hidden'});assert.equal(writes.length,number);
  };
  await navigate();
  await p.locator('[data-action="new-project"]').filter({visible:true}).first().click();
  await form.locator('[name=contract]').fill(key);
  await form.locator('[name=title]').fill('QA Job');
  await form.locator('[name=contractorName]').fill('Fixture firm');
  await form.locator('[name=note]').fill('Draft A');
  await expectWrite(modal.locator('[type=submit][form=contract-form]'),1);
  const created=await inspect('Draft A','creation read-back');
  assert(created.id&&!created.deletedAt);assert.equal(writes[0].expected_revision,initial.revision);
  const opening=p.waitForResponse(r=>r.url().endsWith(locked?'/pn2_load_screen':'/pn2_import_changes'));
  await navigate();
  const response=await opening;assert(response.ok(),await response.text());
  if(locked){
   await p.waitForLoadState('networkidle');
   const archived=await full();
   assert.equal(links.length,0,'Opening registry must not auto-write to locked report');
   assert.deepEqual(archived.reports,initial.reports);
   assert.equal(archived.revision,initial.revision+1);
   await p.goto(origin+'/weekly',{waitUntil:'domcontentloaded'});
   await p.locator('#app[data-screen=weekly][data-report-locked=true]').waitFor();
   const more=p.locator('.operational-more');
   if(await more.isVisible()&&!await more.evaluate(el=>el.open))await more.locator('summary').click();
   await p.locator('[data-action=preview]').filter({visible:true}).click();
   await modal.locator('.report-scope-note').waitFor();
   assert.match(await modal.locator('.report-scope-note').innerText(),/^\s*1\s/);
   assert(!((await modal.locator('.report-preview').innerText()).includes(key)));
   assert.equal(links.length,0,'Preview must not auto-write to locked report');
   assert.equal((await full()).revision,initial.revision+1);
  }else{
   const linked=await full(),record=linked.contractRegistry.find(r=>r.id===created.id),current=linked.reports[0];
   assert.equal(links.length,1);assert(record.projectId&&current.entries[record.projectId]);
   assert.equal(current.locked,false);assert.equal(current.entries[record.projectId].confirmed,false);
   assert.equal(linked.revision,initial.revision+2);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(unexpectedMutations,[]);
  console.log('report link only when editable:',engine.name(),{width,mode,locked,automaticWrites:links.length});
 }finally{await context.close();await db.close();}
}}finally{await browser.close();await new Promise(r=>server.close(r));}
