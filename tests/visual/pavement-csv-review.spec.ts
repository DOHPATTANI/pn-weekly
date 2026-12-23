import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
import {buildPavementExchangeCsv} from '../../src/highway-import.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'Synthetic road',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Synthetic section',km_start_m:10000,km_end_m:30000,is_active:true};
const initial={id:'qa-keep',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2560,width_m:7,surface_type:'AC.',side:'both',is_active:true,province_name:'เดิม',updated_at:'2026-11-01T00:00:00Z'};
const base={route_code:'0042',section_code:'0201',side:'both',km_start_m:10000,km_end_m:11000,lanes_left:2};
const rows=[base,...Array.from({length:20},(_,i)=>({...base,km_start_m:11100+i*100,km_end_m:11200+i*100,...(i===0?{lanes_left:0,lanes_right:1}:{})})),{...base,route_code:'0043'},{...base,km_start_m:25000,km_end_m:25100},{...base,km_start_m:25000,km_end_m:25100,lanes_left:3}];
test.use({serviceWorkers:'block'});
for(const testCase of ['long','eight-edits','save-fails','same-km-types'] as const){
 const sameTypeRange=testCase==='same-km-types';
 const source=sameTypeRange?[{...base,road_type:'ทางหลัก'},{...base,road_type:'ทางขนาน'}]:testCase==='long'?rows:[...Array.from({length:9},(_,i)=>({...base,km_start_m:10000+i*1000,km_end_m:11000+i*1000})),{...base,route_code:'0043'}];
 const existing=sameTypeRange?[{...initial,road_type:'ทางหลัก'}]:testCase==='long'?[initial]:Array.from({length:9},(_,i)=>({...initial,id:i?'qa-keep-'+i:initial.id,km_start_m:10000+i*1000,km_end_m:11000+i*1000,lanes_left:i===8?2:1}));
 const count=sameTypeRange?1:testCase==='long'?21:8, conflicts=testCase==='long'?3:1;
 for(const mode of (sameTypeRange?['light']:testCase==='long'?['light','dark']:['dark']) as ('light'|'dark')[])test('pavement CSV '+testCase+' explicitly skips conflicts and commits the exact preview in '+mode,async({page})=>{
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),mode);
 const staged: Record<string,unknown>[]=[];const commits:Record<string,unknown>[]=[];const unexpected:string[]=[];let refreshed=0;
 await page.route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON(),pv=kind==='pavement';if(pv&&commits.length)refreshed++;return req.fulfill({json:{kind,section_id:section_id??null,pavement_details_csv_v2:true,segments:pv?existing.filter(row=>!section_id||row.section_id===section_id):[]}});}
  if(rpc==='pn2_highway_stage_import'){staged.push(req.request().postDataJSON().payload);return req.fulfill({json:{batch:{id:'synthetic-batch'}}});}
  if(rpc==='pn2_highway_commit_import'){commits.push(req.request().postDataJSON());return testCase==='save-fails'?req.fulfill({status:409,json:{message:'ข้อมูลเปลี่ยนระหว่างตรวจ'}}):req.fulfill({json:{committed:count,skipped:0}});}
  if(rpc==='pn2_record_activity')return req.fulfill({json:null});
  unexpected.push(rpc);return req.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const mobileTable=page.locator('[data-hw-mobile-pane=table]');
 if(await mobileTable.isVisible())await mobileTable.click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
 await page.locator('[data-hw-import-csv]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('[name=routeId]').selectOption(road.id);
 await form.locator('[name=sectionId]').selectOption(section.id);
 await form.locator('[name=file]').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(buildPavementExchangeCsv(source))});
 const controls=form.locator('.pn-csv-form-actions');
 await expect(controls).toBeVisible();
 const rightAligned=await controls.evaluate(e=>{
  const a=e.getBoundingClientRect(),b=e.querySelector('[data-csv-prepare]')!.getBoundingClientRect();
  const pad=parseFloat(getComputedStyle(e).paddingInlineEnd)||0;
  return Math.abs(a.right-pad-b.right)<=2&&b.height>=44;
 });
 expect(rightAligned).toBe(true);
 await form.locator('[data-csv-prepare]').click();
 const scroll=form.locator('.pn-csv-review-scroll'),submit=form.locator('[data-hw-action="confirm-csv-review"]');
 await expect(scroll).toBeVisible();
 await expect(scroll.locator('thead th').first()).toHaveCSS('text-align','center');
 const compared=scroll.locator('tbody tr');
 await expect(compared.first().locator('td:last-child button[data-row-details]')).toHaveAccessibleName(/^ดูรายละเอียด /);
 await expect(compared.locator('td:not(:last-child) [data-row-details]')).toHaveCount(0);
 expect(await compared.locator('td:last-child [data-row-details]').count()).toBe(await compared.count());
 await expect(form.locator('.pn-csv-conflicts summary')).toContainText(conflicts+' แถว');
 await expect(submit).toBeDisabled();
 if(testCase==='long')expect(await scroll.evaluate(e=>e.scrollHeight>e.clientHeight)).toBe(true);
 if(testCase==='eight-edits')await expect(form.locator('.hw-import-card > p[role=status]').first()).toContainText('เพิ่มใหม่ 0 · เปลี่ยน 8 · เหมือนเดิม (ข้าม) 1 · ขัดกัน 1');
 expect(await scroll.evaluate(e=>!!e.closest('section')?.querySelector('.pn-csv-confirm-actions')&&!e.querySelector('[data-hw-action="confirm-csv-review"]'))).toBe(true);
 expect(staged).toEqual([]);expect(commits).toEqual([]);
 if(sameTypeRange){
  await expect(form.locator('.hw-import-card > p[role=status]').first()).toContainText('เพิ่มใหม่ 0 · เปลี่ยน 1 · เหมือนเดิม (ข้าม) 0 · ขัดกัน 1');
  await form.locator('.pn-csv-conflicts summary').click();
  await expect(form.locator('.pn-csv-conflicts')).toContainText('ไม่เขียนทับแถวประเภทอื่น');
  await expect(form.locator('.pn-csv-conflicts')).toContainText('แถว 3');
  expect(unexpected).toEqual([]);
  return;
 }
 await form.locator('[data-csv-accept-partial]').check();
 await expect(submit).toBeEnabled();
 await submit.click();
 if(testCase==='save-fails'){
  await expect(form).toBeVisible();
  await expect(form.locator('[data-csv-message]')).toContainText('กดตรวจข้อมูลอีกครั้ง');
  await expect(submit).toBeDisabled();
  await expect(page.locator('#operation-feedback[data-phase=success]')).toBeHidden();
  expect(commits).toHaveLength(1);expect(refreshed).toBe(0);expect(unexpected).toEqual([]);
  return;
 }
 await expect(form).toBeHidden();
 await expect(page.locator('#operation-feedback')).toContainText('บันทึกลงทะเบียนแล้ว '+count+' รายการ');
 await expect(page.locator('#operation-feedback')).toContainText('ไม่บันทึก '+conflicts+' รายการ');
 await expect.poll(()=>refreshed).toBeGreaterThan(0);
 expect(staged).toHaveLength(1);expect(commits).toEqual([{requested_batch_id:'synthetic-batch'}]);
 const sent=staged[0].rows as {row_no:number,normalized:Record<string,unknown>}[];
 expect(sent.map(r=>r.row_no)).toEqual(Array.from({length:count},(_,i)=>i+2));
 expect(sent[0].normalized).toMatchObject({pavement_expected_id:initial.id,pavement_details_v2:{lanes_left:2}});
 expect(sent.every(({normalized})=>!Object.hasOwn(normalized,'survey_year'))).toBe(true);
 if(testCase==='long')expect(sent[1].normalized).toMatchObject({pavement_details_v2:{lanes_left:0,lanes_right:1}});
 expect(unexpected).toEqual([]);
});
}
