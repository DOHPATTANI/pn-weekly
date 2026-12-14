import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
import {applyWorkCodeCatalog,createReport,normalizeState} from '../../app.js';

const local=process.env.PN_REVIEW_TEST_ORIGIN??'http://127.0.0.1:4184';
const root=local.startsWith('https://')?'/pn-weekly/':'/';
const assetHashes=JSON.parse(process.env.PN_REVIEW_ASSETS??'{}');
const ids=Array.from({length:47},(_,i)=>i<42?'QA-PAID-'+i:'QA-UNPAID-'+i);
const projects=ids.map(id=>({id,contract:id,title:'Synthetic '+id,year:2569,funding:'DOH',category:'QA',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],contractor:'QA',supervisor:'QA'}));
const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects,reports:[],categories:[{id:'QA',name:'Synthetic'}],settings:{},audit:[]}));
const report=createReport(state,{start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19'},2569,'DOH');
for(const id of ids)Object.assign(report.entries[id],id.startsWith('QA-PAID-')?{actual:100,plan:100,weekly:100,confirmed:false,payment:'เบิกจ่ายแล้ว',deliveryDate:'2026-10-13',acceptanceDate:'2026-10-15',paymentDate:'2026-10-16'}:{actual:15,plan:50,weekly:15,confirmed:false,payment:'รอส่งมอบงาน'});
state.reports=[report];
const readArgs={
 pn2_load_screen:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_scope:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_active_workspace:()=>[],
};
test.use({serviceWorkers:'block'});
test('actual weekly UI only confirms five unpaid rows and archives all 47 in isolated SQL',async({page})=>{
 test.setTimeout(90000);
 const allowedReads=new Set(Object.keys(readArgs));
 const db=new PGlite(),writes:string[]=[],attempted:string[]=[],failures:string[]=[],seen=new Set<string>();
 let bootstraps=0,stage='boot';
 const sql=(name,args)=>db.transaction(async tx=>{
   await tx.exec('set local role anon');
   const p=args.map(x=>typeof x==='object'&&x!==null?JSON.stringify(x):x);
   return (await tx.query('select public.'+name+'('+p.map((_,i)=>'$'+(i+1)).join(',')+') as result',p)).rows[0].result;
 });
 const stateRows=async()=>(await db.query('select contract_id,payment_status,confirmed from public.pn2_entries where report_id=$1 order by contract_id',[report.id])).rows;
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../../supabase/schema.sql',import.meta.url),'utf8'));
  await sql('pn2_save_workspace',[state,0]);
  if(root==='/pn-weekly/')await page.addInitScript(()=>{if(location.pathname==='/pn-weekly/')sessionStorage.setItem('pn-spa-redirect','/pn-weekly/weekly');});
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),name=u.pathname.split('/').at(-1)??'';
   if(u.origin===local){
    if(req.method()!=='GET'||!u.pathname.startsWith(root)||u.pathname.endsWith('/seed.json'))return route.abort();
    if(!Object.hasOwn(assetHashes,name))return route.continue();
    const response=await route.fetch(),body=await response.body();
    expect(createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex')).toBe(assetHashes[name]);
    seen.add(name);
    return route.fulfill({response,body});
   }
   if(!u.hostname.endsWith('.supabase.co'))return route.abort();
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
   if(req.method()!=='POST')return route.abort();
   attempted.push(name);
   const respond=json=>route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
   try{
    const b=req.postDataJSON();
    if(name==='pn2_load_branding')return respond({});
    if(allowedReads.has(name))return respond(await sql(name,readArgs[name](b)));
    if(name==='pn2_import_changes'&&stage==='boot'&&b.source?.fileName==='เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'){
      if(bootstraps++)throw Error('Repeat bootstrap');
      return respond(await sql(name,[b.changes,b.expected_revision,b.source]));
    }
    if(name==='pn2_patch_workspace'){
      const reports=b.changes?.collections?.reports?.upsert??[];
      if(!['confirm','archive'].includes(stage)||writes.includes(stage)||reports.length!==1||reports[0].id!==report.id||Boolean(reports[0].locked)!==(stage==='archive'))throw Error('Unexpected mutation scope: '+stage);
      writes.push(stage);
      return respond(await sql(name,[b.changes,b.expected_revision,b.action]));
    }
    return route.abort();
   }catch(error){failures.push(name+': '+error.message);return route.fulfill({status:400,json:{message:error.message},headers:{'access-control-allow-origin':'*'}});}
  });
  await page.goto(local+(root==='/pn-weekly/'?root:'/weekly'));
  const banner=page.locator('.weekly-archive-status'),modal=page.locator('#modal[open]');
  await expect(banner).toContainText('0 / 5 รายการ');
  await expect(page.locator('.weekly-table tr[data-id^=QA-PAID]').first()).toBeVisible();
  await banner.locator('[data-action=lock]').click();
  await expect(modal.locator('.archive-issues .notice')).toHaveCount(5);
  await expect(modal.locator('.archive-issues')).not.toContainText('QA-PAID-');
  expect(writes).toEqual([]);
  stage='confirm';
  await modal.locator('[data-archive-confirm]').click();
  await expect(modal.locator('[data-confirmed-archive]')).toBeVisible();
  const confirmed=await stateRows();
  expect(confirmed.filter(r=>r.confirmed)).toHaveLength(5);
  await modal.locator('[data-confirmed-archive]').click();
  await expect(modal.locator('#archive-weekly-form')).toBeVisible();
  expect(writes).toEqual(['confirm']);
  stage='archive';
  await modal.locator('#archive-weekly-form button[type=submit]').click();
  await expect(modal).not.toBeVisible();
  const archived=(await db.query("select (r->>'locked')::boolean as locked from public.pn2_workspaces cross join lateral jsonb_array_elements(document->'reports') r where r->>'id'=$1",[report.id])).rows[0];
  expect(archived.locked).toBe(true);
  expect(await stateRows()).toEqual(confirmed);
  expect(writes).toEqual(['confirm','archive']);
  expect(failures).toEqual([]);
  expect([...seen].sort()).toEqual(Object.keys(assetHashes).sort());
  console.log(JSON.stringify({pendingBefore:5,unchangedPaid:42,archived:47,confirmedWrites:writes.length,forwardedProductionWrites:0,isolatedOnly:true}));
 }catch(error){console.log(JSON.stringify({failures,attempted,stage,writes}));throw error;}
 finally{await page.unrouteAll({behavior:'wait'});await db.close();}
});
