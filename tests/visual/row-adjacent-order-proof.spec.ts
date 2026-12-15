import { readFile } from 'node:fs/promises';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: {
  highwayConfig: { features: { longdoMap: false } }
 }
}));
const route = { id: 'qa-road', route_code: '0042', official_name: 'สายทดสอบ', province_name: 'ปัตตานี', is_active: true };
const section = {
 id: 'qa-sec', route_id: route.id, section_code: '0201', section_name: 'ตอนทดสอบ',
 km_start_m: 1000, km_end_m: 14000, is_active: true
};
const record = { id:'qa-seg', section_id:section.id, km_start_m:10000, km_end_m:12000, side:'both', is_active:true, note:'PRIVATE-QA' };

test.use({serviceWorkers:'block'});
const before={...record,id:'qa-before',km_start_m:1000,km_end_m:10000};
const after1={...record,id:'qa-after1',km_start_m:12000,km_end_m:13000};
const after2={...record,id:'qa-after2',km_start_m:13000,km_end_m:14000};


test('published ROW add commits only after confirmation and returns in table/CSV order',async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const db=await createPGliteSupabaseFixture();
 const one=async(sql:string,parameters:unknown[]=[])=>Object.values((await db.query(sql,parameters)).rows[0])[0] as any;
 try {
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile('supabase/schema.sql','utf8'));
  await db.query('insert into doh_highway_routes(id,route_code,official_name) values($1,$2,$3)',[route.id,route.route_code,route.official_name]);
  await db.query('insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values($1,$2,$3,$4,$5,$6)',[section.id,route.id,section.section_code,section.section_name,section.km_start_m,section.km_end_m]);
  for(const r of [before,after2,after1])await db.query('insert into doh_highway_row_segments(id,section_id,side,km_start_m,km_end_m,row_width_left_m,row_width_right_m) values($1,$2,$3,$4,$5,$6,$7)',[r.id,r.section_id,r.side,r.km_start_m,r.km_end_m,20,20]);
  const oldRows=async()=>one("select jsonb_agg(to_jsonb(r) order by r.id) from doh_highway_row_segments r where id in ('qa-before','qa-after1','qa-after2')");
  const old=await oldRows();
  let stageCount=0,commitCount=0;
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async intercepted=>{
   const req=intercepted.request(),url=new URL(req.url());
   if(url.origin===origin&&url.pathname.startsWith('/pn-weekly/')&&(req.method()==='GET'||req.method()==='HEAD'))return intercepted.continue();
   if(!url.hostname.endsWith('.supabase.co'))return intercepted.abort();
   const rpc=url.pathname.split('/').at(-1);
   try{
    if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return intercepted.fulfill({json:workspace});
    if(rpc==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
    if(rpc==='pn2_highway_list_segments'){
     const kind=req.postDataJSON().requested_kind;
     const segments=kind==='row'?(await db.query("select * from doh_highway_row_segments order by (id not like 'qa-%'),id desc")).rows:[];
     return intercepted.fulfill({json:{kind,section_id:null,segments}});
    }
    if(rpc==='pn2_highway_list_import_batch')return intercepted.fulfill({json:{batches:[]}});
    if(rpc==='pn2_highway_stage_import'){
     stageCount++;
     const payload=req.postDataJSON().payload;
     expect(payload.rows).toHaveLength(1);
     expect(payload.rows[0].normalized).toMatchObject({section_id:section.id,side:'both',km_start_m:10000,km_end_m:11000});
     return intercepted.fulfill({json:await one('select public.pn2_highway_stage_import($1::jsonb)',[JSON.stringify(payload)])});
    }
    if(rpc==='pn2_highway_commit_import'){
     commitCount++;
     return intercepted.fulfill({json:await one('select public.pn2_highway_commit_import($1)',[req.postDataJSON().requested_batch_id])});
    }
    if(rpc?.startsWith('pn2_load_'))return intercepted.fulfill({json:null});
    errors.push('Unexpected '+rpc);return intercepted.abort();
   }catch(e){errors.push(String(e));return intercepted.fulfill({status:400,json:{message:String(e)}});}
  });
  await page.goto('/pn-weekly/highways');
  await page.locator('[data-hw-tab="row"]').click();
  const mobileTable=page.locator('[data-hw-mobile-pane="table"]');
  if(await mobileTable.isVisible())await mobileTable.click();
  const rendered=page.locator('[data-table-owner="highways-row"] tbody tr[data-hw-select-row]');
  await expect(rendered).toHaveCount(3);
  await page.locator('[data-hw-add-row-entry]').click();
  const form=page.locator('#pn-csv-form');
  await form.locator('[name=routeId]').selectOption(route.id);
  await form.locator('[name=sectionId]').selectOption(section.id);
  await form.locator('[name=kmStart]').fill('10+000');
  await form.locator('[name=kmEnd]').fill('11+000');
  await form.locator('[name=leftWidth]').fill('20');
  await form.locator('[name=rightWidth]').fill('20');
  await form.locator('[data-csv-prepare]').click();
  const confirm=form.locator('[data-hw-action="confirm-csv-review"]');
  await expect(confirm).toBeEnabled();
  expect([stageCount,commitCount]).toEqual([0,0]);
  expect(await one('select count(*)::int from doh_highway_row_segments')).toBe(3);
  await confirm.click();
  await expect(form).toBeHidden();
  await expect(rendered).toHaveCount(4);
  const saved=await one("select to_jsonb(r) from doh_highway_row_segments r where km_start_m=10000 and km_end_m=11000");
  expect(saved).toMatchObject({section_id:section.id,side:'both',distance_km:1});
  expect(await rendered.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-hw-select-row')))).toEqual([before.id,saved.id,after1.id,after2.id]);
  await page.locator('.hw-ledger-csv-toolbar summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
  const waiting=page.waitForEvent('download');
  await page.locator('[data-hw-export="row-csv"]').click();
  const csv=await readFile((await (await waiting).path())!,'utf8');
  expect(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',').slice(2,4))).toEqual([['1+000','10+000'],['10+000','11+000'],['12+000','13+000'],['13+000','14+000']]);
  expect([stageCount,commitCount]).toEqual([1,1]);
  await db.query('delete from doh_highway_row_segments where id=$1',[saved.id]);
  expect(await one('select count(*)::int from doh_highway_row_segments')).toBe(3);
  expect(await oldRows()).toEqual(old);
  expect(errors).toEqual([]);
 }finally{await db.close();}
});
