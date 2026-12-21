import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block'});
test('Control Section CSV roundtrip: real export, cancel, atomic name-only update and readback',async({page,hasTouch})=>{
 const db=await createPGliteSupabaseFixture();
 const depot='00000000-0000-0000-0000-000000000021';
 const prior='ชื่อเดิมตรวจ CSV';const next='ชื่อใหม่หลังตรวจ CSV';
 const call=async(sql:string,args:unknown[]=[])=>db.transaction(async(tx:any)=>{
  await tx.exec('set local role anon');return (await tx.query(sql,args)).rows[0].value;
 });
 const querySection=async()=> (await db.query("select to_jsonb(s) as value from public.doh_highway_control_sections s where id='qa-sec'")).rows[0].value;
 let capable=false;
 const writes:any[]=[];
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile(new URL('../../supabase/schema.sql',import.meta.url),'utf8'));
  await db.query("insert into public.doh_highway_maintenance_depots(id,depot_code,depot_name) values ($1,'qa','หมวดทางหลวงสังเคราะห์')",[depot]);
  await db.exec("insert into public.doh_highway_routes(id,route_code,official_name) values ('qa-route','0042','สายทางเดิม')");
  await db.query("insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,origin_name,destination_name,km_start_m,km_end_m,depot_id,updated_at) values ('qa-sec','qa-route','0201',$1,'ต้นทางเดิม','ปลายทางเดิม',1000,2000,$2,'2026-12-21T10:00:00.001002Z'),('qa-same','qa-route','0202','แถวไม่เปลี่ยน','อีกต้นทาง','อีกปลายทาง',2000,3000,$2,'2026-12-21T10:00:00.001002Z')",[prior,depot]);
  const before=await querySection();
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   if(!url.hostname.endsWith('.supabase.co'))return route.abort();
   const rpc=url.pathname.split('/').pop(),body=route.request().postDataJSON();
   if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
   if(rpc==='pn2_highway_list_registry')return route.fulfill({json:await call('select public.pn2_highway_list_registry($1,$2,$3) as value',[body.requested_province,body.requested_query,body.requested_include_inactive])});
   if(rpc==='pn2_highway_control_section_csv_capability_v1')return capable
    ? route.fulfill({json:await call('select public.pn2_highway_control_section_csv_capability_v1() as value')})
    : route.fulfill({status:404,json:{code:'PGRST202',message:'Fixture old database'}});
   if(rpc==='pn2_highway_commit_control_section_csv_review_v1'){
    writes.push(body);return route.fulfill({json:await call('select public.pn2_highway_commit_control_section_csv_review_v1($1::jsonb,$2) as value',[JSON.stringify(body.rows),body.confirmed])});
   }
   if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{kind:body.requested_kind,section_id:body.requested_section_id??null,segments:[]}});
   if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
   if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(rpc==='pn2_record_activity')return route.fulfill({json:null});
   return route.abort();
  });
  await page.goto('/highways');
  await page.locator('[data-hw-tab=routes]').click();
  await expect(page.locator('[data-hw-control-csv-review]')).toHaveCount(0);
  await expect(page.locator('[data-hw-go-import=registry_bundle]').filter({hasText:'นำเข้า CSV'})).toHaveCount(1);
  await page.locator('[data-hw-tab=sections]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible()&&await table.getAttribute('aria-pressed')!=='true')await table.click();
  const showFilter=page.getByRole('button',{name:'ตัวกรอง',exact:true});
  if(await showFilter.isVisible()&&await showFilter.getAttribute('aria-expanded')!=='true')await showFilter.click();
  const pick=page.locator('[id$="-depot-choice-trigger"]');
  if(hasTouch)await pick.tap();else await pick.click();
  const depotOption=page.getByRole('option',{name:'หมวดทางหลวงสังเคราะห์'});
  if(hasTouch)await depotOption.tap();else await depotOption.click();
  await page.locator('.hw-transfer-menu summary').filter({hasText:'ส่งออก'}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-hw-export=registry-csv]').click()]);
  const original=await readFile((await download.path())!,'utf8');
  expect(original).toContain(prior);expect(original).toContain('แถวไม่เปลี่ยน');
  const changed=original.replace(prior,next);
  const form=page.locator('#pn-control-csv-form');
  const open=async(data:string)=>{
   await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
   await page.locator('[data-hw-control-csv-review]').click();
   await expect(form).toContainText('ขอบเขต: หมวดทางหลวงสังเคราะห์');
   await form.locator('[name=file]').setInputFiles({name:'แก้จากไฟล์ส่งออก.csv',mimeType:'text/csv',buffer:Buffer.from(data)});
   await form.locator('[data-control-csv-prepare]').click();
  };
  await open(changed);
  const review=form.locator('.pn-csv-review-scroll');
  await expect(review).toContainText(prior);await expect(review).toContainText(next);
  await expect(form).toContainText('เปลี่ยน 1 · เหมือนเดิม (ข้าม) 1');
  await expect(review.locator('tbody td').last()).toHaveCSS('white-space','nowrap');
  await expect(form.locator('[data-hw-action=confirm-csv-review]')).toBeDisabled();
  await expect(form).toContainText('ตรวจดูข้อมูลได้แต่ยังบันทึกไม่ได้');
  expect(writes).toHaveLength(0); expect(await querySection()).toEqual(before);
  await form.locator('[data-modal-cancel]').click();
  await expect(form).toBeHidden(); expect(writes).toHaveLength(0);
  capable=true;
  await open(changed);
  await form.locator('[data-hw-action=confirm-csv-review]').click();
  await expect(form).toBeHidden();
  expect(writes).toHaveLength(1);expect(writes[0].confirmed).toBe(true);
  expect(writes[0].rows).toHaveLength(1);
  expect(writes[0].rows[0]).toMatchObject({expected:{section_id:'qa-sec',depot_id:depot},patch:{section_name:next}});
  const after=await querySection();
  expect(after.section_name).toBe(next);expect(after.updated_at).not.toBe(before.updated_at);
  expect({...after,updated_at:before.updated_at,section_name:before.section_name}).toEqual(before);
  await expect(page.getByRole('row').filter({hasText:next})).toBeVisible();
  await open(changed);
  await expect(form).toContainText('เปลี่ยน 0 · เหมือนเดิม (ข้าม) 2');
  await expect(form.locator('[data-hw-action=confirm-csv-review]')).toBeDisabled();
  expect(writes).toHaveLength(1);
 }finally{await db.close();}
});
