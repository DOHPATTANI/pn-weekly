import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,effectiveDays,normalizeState} from '../../app.js';

const fixture=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[{id:'QA-empty-synthetic',year:2569,funding:'DOH',title:'Synthetic SQL prerequisite',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:true,imported:true,entries:{},snapshots:{}}],contractors:[{id:'QA-contractor',name:'Synthetic contractor'}],
 supervisors:[{id:'QA-person',name:'Synthetic Person',position:'Synthetic Position',personRoles:['inspection']}],
 contractRegistry:[{id:'QA-child-contract',year:2569,funding:'DOH',contract:'QA-CHILD/2569',title:'Synthetic draft isolation',sourceId:'123456',contractorId:'QA-contractor',contractorRaw:'Synthetic contractor',
 start:'2026-01-01',originalEnd:'2026-12-31',end:'2026-12-31',duration:365,contractValue:100000,payment:'รอส่งมอบงาน',
 committeeIds:['QA-person'],personnelAssignments:[{group:'inspection',personId:'QA-person',name:'Synthetic Person',position:'Synthetic Position',duty:'ประธาน',ordinal:1}],
 extensions:[{id:'QA-ext',reference:'QA approval record',approved:false,sequence:1,type:'extend',days:7,previousEnd:'2026-12-31',end:'2026-12-31'}]}],settings:{}}));

import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
const liveOrigin='https://dohpattani.github.io';
const verified={'app.js':'d19ec76602119764b273a21ddde3c03b79eeebbf','styles.css':'90cc9869a226ccdd845ee1061a90153e13acaea6'};
const schema=new URL('../../supabase/schema.sql',import.meta.url);
const gitHash=buf=>createHash('sha1').update('blob '+buf.length+'\0').update(buf).digest('hex');
const allowed={
 pn2_load_screen:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_scope:b=>[b.requested_funding??null,b.requested_year??null,b.requested_report??null],
 pn2_load_branding:b=>[b.known_hash??''],
 pn2_load_active_workspace:()=>[],
 pn2_import_changes:b=>[b.changes,b.expected_revision,b.source],
 pn2_highway_list_registry:b=>[b.requested_province??null,b.requested_query??null,b.requested_include_inactive??false],
 pn2_patch_workspace:b=>[b.changes,b.expected_revision,b.action]
};
async function rpc(db,name,args){
 if(!Object.hasOwn(allowed,name))throw Error('Unexpected SQL RPC');
 const params=args.map(x=>typeof x==='object'&&x!==null?JSON.stringify(x):x);
 return db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.'+name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+') as result',params)).rows[0].result;});
}
async function snapshot(db){
 return (await db.query(`select revision::integer,(select count(*)::int from public.pn2_audit) audit,
 (select count(*)::int from public.pn2_supervisors where id='QA-person') "legacyPeople",
 (select count(*)::int from public.pn2_registry_personnel where registry_id='QA-child-contract') "normalizedLinks",
 jsonb_array_length(document->'contractRegistry') "registryCount",
 (select r from jsonb_array_elements(document->'contractRegistry') r where r->>'id'='QA-child-contract') record
 from public.pn2_workspaces where workspace_id='00000000-0000-0000-0000-000000000001'`)).rows[0];
}
async function isolate(){
 const db=new PGlite();
 try{await installPGliteSupabaseFixture(db);
 const bytes=await readFile(schema);
 if(gitHash(bytes)!=='c3cbe6af1fb271d05816657e84dc9f563097c9dd')throw Error('Wrong checked-in schema');
 await db.exec(bytes.toString());
 await db.exec("select set_config('pn2.importing','yes',false)");
 await db.query('select public.pn2_save_workspace($1::jsonb,0)',[JSON.stringify(fixture())]);
 await db.exec("select set_config('pn2.importing','',false)");
 const baseline=await snapshot(db);
 if(baseline.registryCount!==1||baseline.legacyPeople!==1||baseline.normalizedLinks!==1||baseline.record.extensions[0].approved)throw Error('Fixture isolation/preconditions failed');
 return db;
 }catch(e){await db.close();throw e;}
}

test.use({serviceWorkers:'block'});
test('deployed contract UI with exact isolated PostgreSQL patch and readback',async({page})=>{
 test.setTimeout(120000);
 if(process.env.PN262_LIVE_HASH_APPROVED!==verified['app.js'])throw Error('Deployment not confirmed by release coordinator; no browser navigation sent');
 const db=await isolate();
 try{
 let before=await snapshot(db),bootstrapOpen=true,bootstraps=0;
 const patches=[],unexpected=[],seen=new Set(),attempted=new Set();let reads=0,success=0;
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),name=url.pathname.split('/').at(-1)??'';
  if(url.origin===liveOrigin){
   if(req.method()!=='GET'||!url.pathname.startsWith('/pn-weekly/')||url.pathname.endsWith('/seed.json'))return route.abort();
   if(!Object.hasOwn(verified,name))return route.continue();
   const response=await route.fetch();
   const bytes=await response.body();
   if(!response.ok()||gitHash(bytes)!==verified[name]){unexpected.push('unexpected release asset '+name);return route.abort();}
   seen.add(name);return route.fulfill({response,body:bytes,headers:{...response.headers(),'cache-control':'no-store'}});
  }
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  attempted.add(name);
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info,prefer'}});
  if(req.method()!=='POST'||!Object.hasOwn(allowed,name)){unexpected.push(name);return route.abort();}
  try{
   const b=req.postDataJSON();
   if(name==='pn2_import_changes'&&b.source?.fileName==='เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'){
    if(!bootstrapOpen||bootstraps)throw Error('Unexpected repeat of fixture bootstrap');
    bootstraps++;
    const result=await rpc(db,name,allowed[name](b));
    return route.fulfill({json:result,headers:{'access-control-allow-origin':'*'}});
   }
   if((name==='pn2_import_changes'||name==='pn2_patch_workspace')){
    if(patches.length)throw Error('Second parent save attempt');
    const current=await snapshot(db);
    if(current.revision!==before.revision||current.audit!==before.audit)throw Error('Unexpected early database change');
    patches.push(b);
   }
   const result=await rpc(db,name,allowed[name](b));
   if((name==='pn2_import_changes'||name==='pn2_patch_workspace'))success++;
   if(name==='pn2_load_screen')reads++;
   return route.fulfill({json:result,headers:{'access-control-allow-origin':'*'}});
  }catch(e){unexpected.push(name+': '+e.message);return route.fulfill({status:400,json:{message:e.message}});}
 });
 await page.addInitScript(()=>{if(location.pathname==='/pn-weekly/')sessionStorage.setItem('pn-spa-redirect','/pn-weekly/projects');});
 const openProjects=()=>page.goto(liveOrigin+'/pn-weekly/',{waitUntil:'domcontentloaded',timeout:30000});
 const bootstrap=page.waitForResponse(response=>response.url().endsWith('/pn2_import_changes')&&response.request().postDataJSON()?.source?.fileName==='เชื่อมโยงทะเบียนสัญญาอัตโนมัติ');
 await openProjects();
 const bootResult=await bootstrap;
 expect(bootResult.ok(),'fixture startup normalization: '+(bootResult.ok()?'':await bootResult.text())).toBe(true);
 bootstrapOpen=false;expect(bootstraps).toBe(1);before=await snapshot(db);
 const mainManage=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 const editContract=async()=>{const button=page.locator('[data-registry-edit]').first();if(!await button.isVisible())await mainManage.click();await button.click();await expect(page.locator('#contract-form')).toBeVisible();};
 await editContract();
 const parent=page.locator('#modal'),popup=page.locator('[data-contract-child-popup]'),confirm=page.locator('[data-confirm-action-popup]');
 const ext=parent.locator('[data-contract-child-table=extensions]'),people=parent.locator('[data-contract-child-table=inspection]');
 const manage=async(section:any)=>{const button=section.locator('[data-selection-mode]');if(await button.getAttribute('aria-expanded')==='false')await button.click();};
 async function attemptSave(commit:boolean){
  await popup.locator('[data-contract-child-save]').click();await expect(confirm).toHaveCount(1);
  await confirm.locator(commit?'[data-action-confirm-submit]':'[data-action-confirm-cancel]').click();
  await expect(confirm).toHaveCount(0);
 }
 await manage(ext);
 await ext.locator('[data-contract-child-detail]').first().click();
 await expect(popup).toBeVisible();await page.keyboard.press('Escape');await expect(popup).toHaveCount(0);
 await expect(ext.locator('[data-contract-child-detail]').first()).toBeFocused();
 await ext.locator('[data-contract-child-edit]').first().click();
 await expect(popup.locator('[name=previousEnd]')).toHaveAttribute('readonly','');
 await expect(popup.locator('[name=end]')).toHaveAttribute('readonly','');
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toBeVisible();
 await expect(popup.locator('[name=end] + .thai-date-text')).toBeVisible();
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toHaveText('31 ธันวาคม 2569');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('7 มกราคม 2570');
 await popup.locator('[name=days]').fill('9');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('9 มกราคม 2570');
 await page.keyboard.press('Escape');await expect(popup).toBeVisible();
 await page.mouse.click(1,1);await expect(popup).toBeVisible();await expect(parent).toBeVisible();
 await attemptSave(false);await expect(popup.locator('[name=days]')).toHaveValue('9');
 await expect(ext.locator('tbody')).toContainText('7');
 await attemptSave(true);await expect(popup).toHaveCount(0);await expect(ext.locator('tbody')).toContainText('9');
 await ext.locator('[data-contract-child-add]').click();await popup.locator('[name=type]').selectOption('reduce');
 await popup.locator('[name=days]').fill('2');await expect(popup.locator('[name=end]')).toHaveValue('2027-01-07');
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toHaveText('9 มกราคม 2570');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('7 มกราคม 2570');
 await attemptSave(true);await expect(ext.locator('tbody tr')).toHaveCount(2);
 await ext.locator('[data-contract-child-delete]').last().click();await confirm.locator('[data-action-confirm-cancel]').click();
 await expect(ext.locator('tbody tr')).toHaveCount(2);
 await ext.locator('[data-contract-child-edit]').last().click();await popup.locator('[data-contract-child-remove]').click();
 await confirm.locator('[data-action-confirm-submit]').click();await expect(ext.locator('tbody tr')).toHaveCount(1);
 expect(patches).toEqual([]);
 await parent.locator('[data-cancel-contract]').click();await expect(parent).not.toBeVisible();
 await editContract();await expect(ext.locator('tbody tr')).toHaveCount(1);
 await expect(ext.locator('tbody')).toContainText('7');
 await manage(ext);
 await ext.locator('[data-contract-child-edit]').first().click();
 await expect(popup.getByText('ระบบจะนับรายการที่รออนุมัตินี้',{exact:false})).toBeVisible();
 await expect(popup.locator('[name=end]')).toHaveValue('2027-01-07');
 await attemptSave(true);
 await manage(people);
 await people.locator('[data-contract-child-delete]').first().click();await confirm.locator('[data-action-confirm-submit]').click();
 await expect(people.locator('tbody')).toContainText('ยังไม่มีรายการ');
 await ext.locator('[data-contract-child-add]').click();await popup.locator('[name=type]').selectOption('reduce');
 await popup.locator('[name=days]').fill('2');
 await attemptSave(true);
 expect(patches).toEqual([]);
 await parent.getByRole('button',{name:'บันทึกสัญญา',exact:true}).click();
 await expect(confirm).toHaveCount(1);
 expect(patches).toEqual([]);
 await confirm.locator('[data-action-confirm-submit]').click();
 try{await expect.poll(()=>patches.length, {message: 'approved parent save should send exactly one synthetic update',timeout:12000}).toBe(1);}catch(error){console.log(JSON.stringify({rpcNames:[...attempted],unexpected,formError:await page.locator('#contract-form .form-error').textContent({timeout:1000}).catch(()=>null),formStatus:await page.locator('#contract-form .form-status').textContent({timeout:1000}).catch(()=>null)}));throw error;}
 const record=patches[0].changes.collections.contractRegistry.upsert[0];
 expect(record.end).toBe('2027-01-05');
 expect(record.originalEnd).toBe('2026-12-31');
 expect(record.extensions.map(x=>[x.type,x.days,x.approved])).toEqual([['extend',7,true],['reduce',2,true]]);
 expect(record.extensions.map(x=>x.reference)).toEqual(['QA approval record','']);
 expect(effectiveDays(record)).toBe(370);
 expect(record.personnelAssignments.filter(x=>x.group==='inspection')).toEqual([]);
 expect(patches[0].changes.collections.supervisors?.remove??[]).toEqual([]);
 expect(unexpected).toEqual([]);
 await expect.poll(()=>success).toBe(1);
 await expect(parent).not.toBeVisible();
 const after=await snapshot(db), reread=await rpc(db,'pn2_load_screen',['DOH',2569,null]);
 expect(after.revision).toBe(before.revision+1);
 expect(after.audit).toBe(before.audit+1);
 expect(after.legacyPeople).toBe(1);
 expect(after.registryCount).toBe(before.registryCount);
 expect(before.normalizedLinks).toBe(1);
 expect(after.normalizedLinks).toBe(0);
 expect(after.record.end).toBe('2027-01-05');
 expect(after.record.extensions.map(x=>[x.type,x.days,x.approved])).toEqual([['extend',7,true],['reduce',2,true]]);
 expect(after.record.personnelAssignments.filter(x=>x.group==='inspection')).toHaveLength(0);
 expect(reread.contractRegistry.find(x=>x.id==='QA-child-contract').end).toBe(after.record.end);
 expect(success).toBe(1);
 expect(reads).toBeGreaterThan(0);
 expect(seen.has('app.js')).toBe(true);
 expect(seen.has('styles.css')).toBe(true);
 await openProjects();
 await editContract();
 await expect(ext.locator('tbody tr')).toHaveCount(2);
 await expect(people.locator('tbody')).toContainText('ยังไม่มีรายการ');
 expect(success).toBe(1);
 console.log(JSON.stringify({verifiedAssetCount:seen.size,requestsForwardedToProductionSupabase:0,parentWrites:success,realScreenReads:reads+1,fixtureStartupNormalizations:bootstraps,revisionDelta:after.revision-before.revision,auditDelta:after.audit-before.audit,peopleRetained:after.legacyPeople}));
 } finally {await page.unrouteAll({behavior:'wait'});await db.close();console.log('Disposable in-memory PostgreSQL closed; no persisted database or production records.');}
});
