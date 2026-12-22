import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const depot='qa-depot',routes=[
 {id:'qa-ra',route_code:'0011',official_name:'QA Route A',is_active:true},
 {id:'qa-rb',route_code:'0022',official_name:'QA Route B',is_active:true}
],sections=[
 {id:'qa-sa',route_id:'qa-ra',section_code:'0100',section_name:'QA Alpha',km_start_m:0,km_end_m:800,is_active:true,depot_id:depot},
 {id:'qa-sb',route_id:'qa-rb',section_code:'0101',section_name:'QA Beta',km_start_m:0,km_end_m:600,is_active:true,depot_id:depot},
 {id:'qa-sc',route_id:'qa-rb',section_code:'0102',section_name:'QA Other',km_start_m:600,km_end_m:900,is_active:true,depot_id:'qa-outside'}
];
const rows=[...Array.from({length:11},(_,i)=>({
 id:'qa-a-'+i,section_id:'qa-sa',km_start_m:10+i*35+0.25,km_end_m:20+i*35+0.28,is_active:true,side:'both',
 row_width_m:i===0?12.375:27,row_width_left_m:i===0?0:12,row_width_right_m:i===0?null:15,
 legal_reference:i===0?'QA reference':null,source_status:i===0?'QA verified':null,note:i===0?'QA note':null
})),{id:'qa-b',section_id:'qa-sb',km_start_m:12,km_end_m:28,is_active:true,row_width_m:2,row_width_left_m:2,row_width_right_m:0},
 {id:'qa-c',section_id:'qa-sc',km_start_m:610,km_end_m:620,is_active:true,row_width_m:3,row_width_left_m:1,row_width_right_m:2}];
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],settings:{highwayConfig:{pageSize:10,features:{longdoMap:false}}}}));
test.use({serviceWorkers:'block'});
function worksheets(b:Buffer){
 let p=0;const parts=new Map<string,string>();
 while(b.readUInt32LE(p)===0x04034b50){
  const length=b.readUInt16LE(p+26),extra=b.readUInt16LE(p+28),len=b.readUInt32LE(p+18),start=p+30+length+extra;
  parts.set(b.toString('utf8',p+30,p+30+length),b.toString('utf8',start,start+len));p=start+len;
 }
 expect(b.readUInt32LE(p)).toBe(0x02014b50);
 return parts;
}
test('ROW Roadnet XLSX follows visible page filters, not pagination, without exporting General',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-21T18:00Z'));
 const unexpected:string[]=[];let rowReads=0;const counts=new Map<string,number>();
 await page.route('**/*',r=>{
  const req=r.request(),u=new URL(req.url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  counts.set(rpc,(counts.get(rpc)||0)+1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[],depot_assignment_v1:true,depots:[{id:depot,name:'หมวดทางหลวงทดสอบ'},{id:'qa-outside',name:'หมวดทางหลวงนอกตัวกรอง'}]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.postDataJSON();if(kind==='row')rowReads++;
   return r.fulfill({json:{kind,section_id:section_id??null,row_decimal_station_v1:true,row_ledger_columns_v2:true,segments:kind==='row'?rows:[]}});
  }
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(rpc);return r.abort();
 });
 await page.goto('/highways');await expect(page.locator('[data-hw-action=row-report]')).toHaveCount(0);
 await page.locator('[data-hw-tab=row]').click();
 const button=page.locator('[data-hw-action=row-report]');
 const table=page.locator('[data-table-owner=highways-row]');
 await expect(button).toBeEnabled();
 await expect(button.locator('svg')).toBeVisible();
 const order=await button.evaluate(el=>el.nextElementSibling?.matches('details.hw-transfer-menu'));
 expect(order).toBe(true);
 const before=rowReads,bootstrap=[...counts],modal=page.locator('#modal[open]'),choice=modal.locator('#hw-row-report-template'),save=modal.locator('#hw-row-report-xlsx');
 const close=()=>modal.locator('[data-close]').first().click();
 async function output(filename:string){
  await button.click();await expect(choice).toHaveValue('general');await expect(save).toBeDisabled();
  await expect(modal.locator('#hw-row-report-status')).toContainText('ยังไม่ได้กำหนดแบบรายงานทั่วไป');
  await choice.selectOption('roadnet');await expect(save).toBeEnabled();
  const [d]=await Promise.all([page.waitForEvent('download',{timeout:6500}),save.click()]);
  expect(d.suggestedFilename()).toBe(filename);
  const parts=worksheets(await readFile((await d.path())!));await close();return parts;
 }
 await expect(table.locator('tbody tr[data-hw-select-row]')).toHaveCount(10);
 await page.locator('[data-hw-page="row:2"]').click();
 await expect(table.locator('tbody tr[data-hw-select-row]')).toHaveCount(3);
 const all=await output('บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(all.get('xl/workbook.xml')).toMatch(/0011 0100.*0022 0101.*0022 0102/);
 expect(all.get('xl/worksheets/sheet1.xml')).toContain('ระหว่าง กม.0+000 - กม.0+800');
 expect(all.get('xl/worksheets/sheet1.xml')).toMatch(/r="C8"[^>]*><v>12\.375<\/v>.*r="D8"[^>]*><v>0<\/v>.*r="E8"[^>]*\/>.*QA reference.*QA verified.*QA note/);
 expect(all.get('xl/worksheets/sheet1.xml')).toContain('0+360.25');
 const fold=page.locator('.hw-filter-bar [data-pn-fold-toggle]'),section=page.locator('#hw-row-section-choice-trigger');
 const chooseSection=async(name)=>{if(!await section.isVisible())await fold.click();await section.click();await page.locator('#hw-row-section-choice-list').getByRole('option',{name}).click();};
 await chooseSection(/QA Alpha/);
 const single=await output('บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(single.get('xl/workbook.xml')).toContain('0011 0100');expect(single.has('xl/worksheets/sheet2.xml')).toBe(false);
 await chooseSection(/ทั้งหมด/);
 await page.locator('#hw-row-depot-choice-trigger').click();
 await page.locator('#hw-row-depot-choice-list').getByRole('option',{name:'หมวดทางหลวงทดสอบ',exact:true}).click();
 const scoped=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(scoped.get('xl/workbook.xml')).toMatch(/0011 0100.*0022 0101/);expect(scoped.has('xl/worksheets/sheet3.xml')).toBe(false);
 await page.locator('#hw-row-query').fill('QA Beta');
 const queried=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(queried.get('xl/workbook.xml')).toContain('0022 0101');expect(queried.has('xl/worksheets/sheet2.xml')).toBe(false);
 await page.locator('#hw-row-query').fill('');
 await button.click();await choice.selectOption('roadnet');
 await page.locator('#hw-row-width-min').evaluate((node:HTMLInputElement)=>{node.value='10';node.dispatchEvent(new Event('input',{bubbles:true}));});
 await save.click();await expect(save).toBeDisabled();await expect(modal.locator('#hw-row-report-status')).toContainText('ข้อมูลหรือตัวกรองเปลี่ยน');await close();
 const narrow=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(narrow.get('xl/workbook.xml')).toContain('0011 0100');expect(narrow.has('xl/worksheets/sheet2.xml')).toBe(false);
 await page.locator('#hw-row-query').fill('no-match-qa');await expect(button).toBeDisabled();
 expect(rowReads).toBe(before);expect([...counts]).toEqual(bootstrap);expect(unexpected).toEqual([]);
});
