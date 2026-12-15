import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';

const appOrigin='https://dohpattani.github.io';
const section={id:'qa-sec',route_id:'qa-route',section_code:'0201',section_name:'QA only',km_start_m:1000,km_end_m:14000,is_active:true};
const route={id:'qa-route',route_code:'0042',official_name:'QA only',is_active:true};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[{id:'qa-weekly'}],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const source='route_code,section_code,km_start,km_end,side,row_width_left_m,row_width_right_m\n0042,0201,10+000,11+000,both,20,20\n';

test.use({serviceWorkers:'block'});
for(const stale of [false,true])test('published ROW CSV '+(stale?'rejects stale state':'adds one reviewed span'),async({page})=>{
 const db=await createPGliteSupabaseFixture();
 const one=async(s:string,params:unknown[]=[])=>Object.values((await db.query(s,params)).rows[0])[0] as any;
 const calls:string[]=[],errors:string[]=[];
 try{
  await installPGliteSupabaseFixture(db);
  await db.exec(await readFile('supabase/schema.sql','utf8'));
  await db.exec("insert into doh_highway_routes(id,route_code,official_name) values ('qa-route','0042','QA only'); insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m) values ('qa-sec','qa-route','0201','QA only',1000,14000); insert into doh_highway_row_segments(id,section_id,side,km_start_m,km_end_m,row_width_left_m,row_width_right_m) values ('qa-before','qa-sec','both',1000,10000,20,20),('qa-after','qa-sec','both',12000,13000,20,20);");
  const count=()=>one('select count(*)::integer from public.doh_highway_row_segments');
  const originals=()=>one("select jsonb_agg(to_jsonb(r) order by r.id) from doh_highway_row_segments r where r.id in ('qa-before','qa-after')");
  const before=await originals();
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async x=>{
   const req=x.request(),url=new URL(req.url());
   if(url.origin===appOrigin&&url.pathname.startsWith('/pn-weekly/')&&(req.method()==='GET'||req.method()==='HEAD'))return x.continue();
   if(!url.hostname.endsWith('.supabase.co'))return x.abort();
   const rpc=url.pathname.split('/').at(-1);
   const body=req.method()==='POST'?req.postDataJSON():{};
   try{
    if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return x.fulfill({json:workspace});
    if(rpc==='pn2_highway_list_registry')return x.fulfill({json:{routes:[route],sections:[section],audit:[]}});
    if(rpc==='pn2_highway_list_segments')return x.fulfill({json:await one('select public.pn2_highway_list_segments($1,$2,$3)',[body.requested_section_id,body.requested_kind,body.requested_survey_year])});
    if(rpc==='pn2_highway_list_import_batch')return x.fulfill({json:await one('select public.pn2_highway_list_import_batch($1)',[body.requested_batch_id])});
    if(rpc==='pn2_highway_stage_row_csv_v1'){
     calls.push('stage');
     return x.fulfill({json:await one('select public.pn2_highway_stage_row_csv_v1($1::jsonb)',[JSON.stringify(body.payload)])});
    }
    if(rpc==='pn2_highway_commit_row_csv_v1'){
     calls.push('commit');
     return x.fulfill({json:await one('select public.pn2_highway_commit_row_csv_v1($1)',[body.requested_batch_id])});
    }
    if(rpc?.startsWith('pn2_load_'))return x.fulfill({json:null});
    errors.push('Unexpected RPC: '+rpc);return x.abort();
   }catch(e:any){
    if(e.code!=='40001')errors.push(e.message);
    return x.fulfill({status:409,json:{code:e.code,message:e.message}});
   }
  });
  await page.goto(appOrigin+'/pn-weekly/highways');
  await page.locator('[data-hw-tab="row"]').click();
  const tableButton=page.locator('[data-hw-mobile-pane="table"]');
  if(await tableButton.isVisible())await tableButton.click();
  const rows=page.locator('[data-table-owner="highways-row"] tbody tr[data-hw-select-row]');
  await expect(rows).toHaveCount(2);
  const menu=page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  await menu.click();
  await page.locator('[data-hw-go-import="row_csv"]').click();
  const dialog=page.locator('[data-hw-import-dialog]');
  await dialog.locator('#hw-import-file').setInputFiles({name:'QA-ROW-proof.csv',mimeType:'text/csv',buffer:Buffer.from(source)});
  const compare=dialog.locator('[data-table-owner="highways-import-preview"]');
  await expect(compare).toContainText(/10\+000.*11\+000/);
  expect(calls).toEqual([]);
  await dialog.locator('[data-hw-action="stage-import"]').click();
  const confirm=dialog.locator('[data-hw-action="commit-import"]');
  await expect(confirm).toBeEnabled();
  expect(await count()).toBe(2);
  if(stale)await db.exec("update doh_highway_row_segments set legal_reference='different version' where id='qa-before';");
  const expected=await originals();
  await confirm.click();
  if(stale){
   await expect(dialog.getByRole('alert')).toContainText('ข้อมูลเขตทางเปลี่ยนหลังตรวจไฟล์');
   await expect(confirm).toBeDisabled();
   await expect(compare).toContainText(/10\+000.*11\+000/);
   expect(await count()).toBe(2);
   await dialog.locator('[data-hw-close-import-dialog]').click();
   await expect(dialog).toBeHidden();
   await menu.click();
   await page.locator('[data-hw-go-import="row_csv"]').click();
   await expect(dialog).toBeVisible();
  }else{
   await expect(rows).toHaveCount(3);
   const added=await one("select to_jsonb(r) from doh_highway_row_segments r where km_start_m=10000 and km_end_m=11000");
   assert.equal(added.geometry,null);
   assert.equal(added.distance_km,1);
   expect(await rows.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-hw-select-row')))).toEqual(['qa-before',added.id,'qa-after']);
   await db.query('delete from doh_highway_row_segments where id=$1',[added.id]);
   await db.query('delete from doh_highway_import_rows where batch_id=$1',[added.source_batch_id]);
   await db.query('delete from doh_highway_import_batches where id=$1',[added.source_batch_id]);
   assert.deepEqual(expected,before);
  }
  assert.deepEqual(await originals(),expected);
  assert.equal(await count(),2);
  assert.deepEqual(calls,['stage','commit']);
  assert.deepEqual(errors,[]);
 } finally{await db.close();}
});
