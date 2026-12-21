import { expect, test, type Locator } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
import {buildPavementPublicExportCsv} from '../../src/highway-import.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const roads=[{id:'r1',route_code:'0042',official_name:'ทางหลวงทดสอบหนึ่ง'},{id:'r2',route_code:'0043',official_name:'ทางหลวงทดสอบสอง'}];
const depots=[{id:'d1',name:'หมวดทางหลวงทดสอบหนึ่ง'},{id:'d2',name:'หมวดทางหลวงทดสอบสอง'}];
const sections=[{id:'s1',route_id:'r1',section_code:'0201',section_name:'ตอนทดสอบหนึ่ง',depot_id:'d1',km_start_m:1000,km_end_m:3000},{id:'s2',route_id:'r2',section_code:'0301',section_name:'ตอนทดสอบสอง',depot_id:'d2',km_start_m:9000,km_end_m:11000}];
const updated_at='2026-11-01T00:00:00Z', revised='2026-11-01T01:00:00Z', nextVersion='2026-11-02T00:00:00Z';
const record=(i:number,id:string,km_start_m:number)=>({id,section_id:sections[i].id,route_code:roads[i].route_code,section_code:sections[i].section_code,km_start_m,km_end_m:km_start_m+500,lanes_left:1,lanes_right:1,side:'both',lane:'all',surface_type:'AC.',survey_year:2569,is_active:true,updated_at});
test.use({serviceWorkers:'block'});

test('CSV review auto-matches multiple sections; preserves no-ops and constrains depot on upload',async({page,hasTouch})=>{
 const press=(locator:Locator)=>hasTouch?locator.tap():locator.click();
 const segments=[record(0,'p1',1000),record(1,'p2',9000),record(1,'p3',9500)];
 const staged:any[]=[];const commits:any[]=[];const reads:any[]=[];const unexpected:string[]=[];
 await page.route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:roads,sections,depots,depot_assignment_v1:true,audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON();reads.push({kind,section_id});
   return req.fulfill({json:{kind,section_id:section_id??null,pavement_details_csv_v2:true,segments:kind==='pavement'?segments.filter(row=>!section_id||row.section_id===section_id):[]}});
  }
  if(rpc==='pn2_highway_stage_import'){staged.push(req.request().postDataJSON().payload);return req.fulfill({json:{batch:{id:'synthetic-batch'}}});}
  if(rpc==='pn2_highway_commit_import'){
   commits.push(req.request().postDataJSON());const writing=staged.at(-1).rows;
   for(const item of writing){
    const n=item.normalized, entry=segments.find(row=>row.id===n.pavement_expected_id&&row.section_id===n.section_id);
    if(!entry||entry.updated_at!==n.pavement_expected_updated_at)return req.fulfill({status:409,json:{message:'ข้อมูลเปลี่ยนระหว่างตรวจ'}});
    Object.assign(entry,n.pavement_details_v2,{updated_at:nextVersion});
   }
   return req.fulfill({json:{committed:writing.length,skipped:0}});
  }
  if(rpc==='pn2_record_activity')return req.fulfill({json:null});
  unexpected.push(rpc);return req.abort();
 });
 const tab=async()=>{
  await page.locator('[data-hw-tab="pavement"]').click();
  const mobileTable=page.locator('[data-hw-mobile-pane=table]');
  if(await mobileTable.isVisible()&&await mobileTable.getAttribute('aria-pressed')!=='true')await mobileTable.click();
 };
 const form=page.locator('#pn-csv-form');
 const open=async()=>{
  await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
  await page.locator('[data-hw-import-csv]').click();
 };
 const set=async(records:any[])=>{
  await form.locator('[name=file]').setInputFiles({name:'ตรวจสอบ.csv',mimeType:'text/csv',buffer:Buffer.from(buildPavementPublicExportCsv(records))});
  await form.locator('[data-csv-prepare]').click();
 };
 const confirm=form.locator('[data-hw-action="confirm-csv-review"]');
 const left=(r:any)=>({...r,lanes_left:2});
 await page.goto('/highways');await tab();await open();
 await expect(form.locator('[name=sectionId]')).toBeHidden();
 await set([left(segments[0]),left(segments[1]),segments[2],{...left(segments[2]),km_start_m:10000,km_end_m:10500}]);
 await expect(form.locator('[data-pavement-csv-scope]')).toContainText('จับคู่ 2 ตอน');
 await expect(form.locator('[data-pavement-csv-scope]')).toContainText(depots[1].name);
 const status=form.locator('.hw-import-card > p[role=status]').first();
 await expect(status).toContainText('เพิ่มใหม่ 0 · เปลี่ยน 2 · เหมือนเดิม (ข้าม) 1 · ขัดกัน 1');
 const cells=form.locator('.pn-csv-review-scroll tbody tr').first().locator('td');
 await expect(cells.first()).toContainText('0042/0201');
 await expect(cells.nth(2)).toHaveText('1');await expect(cells.nth(3)).toHaveText('2');await expect(cells.nth(3)).toHaveCSS('white-space','nowrap');
 await expect(confirm).toBeDisabled();
 expect(staged).toHaveLength(0); expect(commits).toHaveLength(0);
 if(page.viewportSize()!.width<450){
  expect(await form.locator('.pn-csv-review-scroll').evaluate(e=>e.scrollWidth>e.clientWidth)).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 segments[0].updated_at=revised; // The first confirm must not stage a stale revision.
 await form.locator('[data-csv-accept-partial]').check();await confirm.click();
 const refreshed=form.locator('[data-csv-refreshed]');
 await expect(refreshed).toBeVisible(); expect(staged).toHaveLength(0); expect(commits).toHaveLength(0);
 await refreshed.locator('[data-csv-accept-partial]').check();
 await refreshed.locator('[data-hw-action="confirm-csv-review"]').click();
 await expect(form).toBeHidden();
 expect(staged).toHaveLength(1);
 expect(staged[0].rows.map((r:any)=>r.normalized)).toEqual([
  expect.objectContaining({section_id:'s1',pavement_expected_id:'p1',pavement_expected_updated_at:revised,pavement_details_v2:{lanes_left:2}}),
  expect.objectContaining({section_id:'s2',pavement_expected_id:'p2',pavement_expected_updated_at:updated_at,pavement_details_v2:{lanes_left:2}})
 ]);
 expect(commits).toEqual([{requested_batch_id:'synthetic-batch'}]);
 await page.reload(); await tab();await open();await set(segments);
 await expect(status).toContainText('เปลี่ยน 0 · เหมือนเดิม (ข้าม) 3');await expect(confirm).toBeDisabled();
 expect(staged).toHaveLength(1);
 await form.locator('[data-close]').click();
 const filter=page.getByRole('region',{name:'ตัวกรองบัญชีผิวทาง'});
 const show=filter.getByRole('button',{name:'ตัวกรอง',exact:true});
 if(await show.count()&&await show.getAttribute('aria-expanded')!=='true')await show.click();
 await press(filter.locator('#hw-pav-depot-choice-trigger'));
 await press(filter.locator('#hw-pav-depot-choice-popup').getByRole('option',{name:depots[0].name}));
 await open();await set([{...segments[1],lanes_left:3}]);
 await expect(form.locator('.pn-csv-conflicts')).toContainText('แถวนี้อยู่นอกหมวดทางหลวงที่เลือก');
 await expect(confirm).toBeDisabled(); expect(staged).toHaveLength(1); expect(commits).toHaveLength(1);
 expect(reads.filter(r=>r.kind==='pavement').every(r=>r.section_id===null)).toBe(true);
 expect(unexpected).toEqual([]);
});
