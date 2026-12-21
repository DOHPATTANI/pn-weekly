import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {createPGliteSupabaseFixture,installPGliteSupabaseFixture} from '../pglite-supabase-fixture.mjs';

test.use({serviceWorkers:'block'});
test('ROW exports a depot CSV, reviews exact rows and commits changed widths only',async({page})=>{
 const db=await createPGliteSupabaseFixture();
 const d1='10000000-0000-0000-0000-000000000001',d2='10000000-0000-0000-0000-000000000002';
 const one=async(sql:string,args:unknown[]=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
 let capable=false;
 const changes:any[]=[],unexpected:string[]=[];
 const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
 try{
  await installPGliteSupabaseFixture(db);
  for(const file of ['schema.sql','migrations/20261221170900_highway_row_csv_confirm_updates_v1.sql'])
   await db.exec(await readFile(new URL('../../supabase/'+file,import.meta.url),'utf8'));
  await db.exec(`
   insert into doh_highway_maintenance_depots(id,depot_code,depot_name) values ('${d1}','01','โคกโพธิ์'),('${d2}','02','หนองจิก');
   insert into doh_highway_routes(id,route_code,official_name) values ('route','0042','Synthetic route');
   insert into doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m,depot_id)
    values ('s1','route','0201','Synthetic section 1',10000,30000,'${d1}'),('s2','route','0202','Synthetic section 2',10000,30000,'${d2}');
   insert into doh_highway_row_segments(id,section_id,km_start_m,km_end_m,row_width_left_m,row_width_right_m)
    values ('qa-a','s1',10000.06,10200,2,7),('qa-b','s1',10200,10400,4,5),('qa-c','s2',10000.06,10200,4,5);
  `);
  await page.route('**/*',async req=>{
   const url=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return req.continue();
   if(!url.hostname.endsWith('.supabase.co'))return req.abort();
   const rpc=url.pathname.split('/').at(-1)??'';
   const args=req.request().postDataJSON()??{};
   if(/^pn2_load_(screen|scope)$/.test(rpc))return req.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return req.fulfill({json:{}});
   if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batches:[],rows:[]}});
   if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(rpc==='pn2_record_activity')return req.fulfill({json:null});
   if(rpc==='pn2_highway_list_registry')return req.fulfill({json:await one('select public.pn2_highway_list_registry($1,$2,$3)',[args.requested_province,args.requested_query,args.requested_include_inactive])});
   if(rpc==='pn2_highway_list_segments')return req.fulfill({json:await one('select public.pn2_highway_list_segments($1,$2,$3)',[args.requested_section_id,args.requested_kind,args.requested_survey_year])});
   if(rpc==='pn2_highway_row_csv_update_capability_v1')return capable
    ? req.fulfill({json:await one('select public.pn2_highway_row_csv_update_capability_v1()')})
    : req.fulfill({status:404,json:{code:'PGRST202',message:'Fixture old database'}});
   if(rpc==='pn2_highway_confirm_row_csv_updates_v1'){
    changes.push(args);
    const receipt=await db.transaction(async tx=>{
     await tx.exec('set local role anon');
     return (await tx.query('select public.pn2_highway_confirm_row_csv_updates_v1($1,$2) as data',[JSON.stringify(args.reviewed_rows),args.selected_depot_id])).rows[0].data;
    });
    return req.fulfill({json:receipt});
   }
   unexpected.push(rpc);return req.abort();
  });
  await page.goto('/highways');
  await page.locator('[data-hw-tab=row]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible()&&await table.getAttribute('aria-pressed')!=='true')await table.click();
  const depot=page.locator('#hw-row-depot');
  await depot.selectOption(d1,{force:true});
  const menu=page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  await menu.click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-hw-export=row-csv]').click()]);
  const exported=(await readFile((await download.path())!,'utf8')).trim().split(/\r?\n/);
  expect(exported).toHaveLength(3);
  expect(exported[0]).not.toContain('year');
  expect(exported.join('\n')).not.toContain('0202');
  const edited=exported[1].split(',');edited[6]='0';edited[7]='';
  const added=exported[1].split(',');added[2]='12+000';added[3]='12+200';added[4]='0.200';
  const foreign=exported[1].split(',');foreign[1]='0202';foreign[6]='9';
  const csv=[exported[0],edited.join(','),exported[2],added.join(','),foreign.join(',')].join('\r\n');
  await menu.click();await page.locator('[data-hw-go-import=row_csv]').click();
  const dialog=page.locator('[data-hw-import-dialog]');
  await dialog.locator('#hw-import-file').setInputFiles({name:'review.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  const check=dialog.locator('[data-hw-action=row-csv-preview]');
  await check.click();
  const review=dialog.locator('[data-hw-row-review-scroll]');
  await expect(review).toContainText('ซ้าย: 2 ม. → 0 ม.');
  await expect(review).toContainText('ไม่บันทึกซ้ำ');
  await expect(review).toContainText('ไม่นำเข้าเป็นรายการใหม่');
  await expect(review).toContainText('อยู่นอกหมวด');
  expect(await review.locator('tbody td').first().evaluate(e=>getComputedStyle(e).whiteSpace)).toBe('nowrap');
  await expect(dialog.locator('[data-hw-action=row-csv-confirm]')).toBeDisabled();
  await expect(dialog).toContainText('ตรวจดูข้อมูลได้แต่ยังบันทึกไม่ได้');
  expect(changes).toHaveLength(0);
  await dialog.locator('[data-hw-action=row-csv-cancel]').click();
  await expect(review).toHaveCount(0);
  expect(changes).toHaveLength(0);
  capable=true;
  await check.click();
  await dialog.locator('[data-hw-action=row-csv-confirm]').click();
  await expect(dialog).toContainText('บันทึกแล้ว 1 รายการ');
  expect(changes).toHaveLength(1);
  expect(changes[0].selected_depot_id).toBe(d1);
  expect(changes[0].reviewed_rows.map((r:any)=>r.normalized)).toEqual([{section_id:'s1',km_start_m:10000.06,km_end_m:10200,row_width_left_m:0}]);
  expect(await one("select jsonb_agg(jsonb_build_array(id,row_width_left_m,row_width_right_m) order by id) from doh_highway_row_segments")).toEqual([['qa-a',0,7],['qa-b',4,5],['qa-c',4,5]]);
  expect(unexpected).toEqual([]);
 }finally{await db.close();}
});
