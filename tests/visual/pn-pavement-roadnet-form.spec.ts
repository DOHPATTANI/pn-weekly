import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'rr',route_code:'0042',official_name:'ทางหลวงตัวอย่าง',is_active:true};
const section={id:'ss',route_id:'rr',section_code:'0201',section_name:'นาจวก–ดอนยาง',km_start_m:69000,km_end_m:90000,is_active:true};
const row={id:'pav',section_id:'ss',route_code:'0042',section_code:'0201',section_name:'นาจวก–ดอนยาง',side:'both',lane:'all',km_start_m:89919,km_end_m:90000,survey_year:2569,
 surface_type:'AC.',lanes_left:2,lanes_right:2,width_m:7,median_type:'ไม่มีเกาะกลาง',median_width_m:0,road_type:'ทางหลัก',road_form:'ทางหลัก',tambon_name:'บางเขา',amphoe_name:'หนองจิก',province_name:'ปัตตานี',
 distance_km:.081,two_lane_distance_km:.162,lane_details:[{lane:'L1',surface_type:'AC.',shoulder_type:'ลาดยาง'},{lane:'R1',surface_type:'Conc.'}]};
test('pavement details are read-only and the owner can review native add/edit with exactly two calculated outputs', async ({page})=>{
 const preview:any[]=[],commits:any[]=[], errors:string[]=[];
 const key='T'.repeat(43);
 page.on('pageerror',e=>errors.push(e.message));
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;');
 await page.route('**/*',async rt=>{
  const url=new URL(rt.request().url()), cmd=url.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(url.hostname)){
   if(url.pathname.endsWith('/app.js'))return rt.fulfill({body:source,contentType:'text/javascript'});
   return rt.continue();
  }
  if(url.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return rt.abort();
  if(cmd==='pn2_load_screen')return rt.fulfill({json:workspace});
  if(cmd==='pn2_highway_list_registry')return rt.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(cmd==='pn2_highway_list_segments')return rt.fulfill({json:{segments:rt.request().postDataJSON()?.requested_kind==='pavement'?[row]:[]}});
  if(!url.pathname.includes('/pn-owner-csv-intake/'))return rt.fulfill({status:404,json:{}});
  if(rt.request().method()==='OPTIONS')return rt.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'}});
  expect(rt.request().headers().authorization).toBe('Bearer '+key);
  const req=rt.request().postDataJSON();
  const manualRecord={segmentId:req.segmentId,sectionId:'ss',expected:req.segmentId?{updated_at:'fixture-v1',geometry_revision:1}:null,fields:req.segmentId?{...row,note:'หมายเหตุเจ้าของ'}:{lane_details:[]},bounds:{km_start_m:69000,km_end_m:90000}};
  if(cmd==='review'){
   if(req.action==='form-load')return rt.fulfill({json:{rows:[],manualRecord}});
   if(req.action==='form-remove'){
    expect(req.patch).toEqual({expected:{updated_at:'fixture-v1',geometry_revision:1}});
    return rt.fulfill({json:{reviewToken:'fixture-archive',rows:[{status:'changed',label:'นำออกจากบัญชีผิวทาง',changes:[{label:'การแสดงรายการ',before:'ใช้งาน',after:'เก็บประวัติ'}]}]}});
   }
   preview.push(req);
   return rt.fulfill({json:{reviewToken:'fixture-review',manualRecord,rows:[{status:req.segmentId?'changed':'new',label:'ช่วงผิวทางทดสอบ',changes:[{label:'ชนิดผิวทาง',before:'AC.',after:'Conc.'}]}]}});
  }
  commits.push(req);
  return rt.fulfill({json:{status:'saved',committed:1}});
 });
 const tab=page.getByRole('tab',{name:/^บัญชีผิวทาง 1$/});
 await page.goto('/highways'); await tab.click();
 await expect(page.locator('[data-pn-owner-edit-pavement]')).toHaveCount(0);
 await page.getByRole('button',{name:'ดูรายละเอียด',exact:true}).click({timeout:8000});
 await expect(page.getByRole('dialog').getByRole('heading',{name:/0042 0201 ตอน นาจวก–ดอนยาง$/})).toBeVisible();
 const detail=page.locator('#pn-pavement-detail');
 await expect(detail.locator('[data-pav-location]')).toHaveText('ต.บางเขา · อ.หนองจิก · จ.ปัตตานี');
 await expect(detail.getByRole('region',{name:'พื้นที่'}).locator('svg[aria-hidden="true"]')).toBeVisible();
 await expect(detail.getByText('0.162 กม.',{exact:true})).toBeVisible();
 await expect(detail.getByText('ไหล่ ลาดยาง',{exact:false})).toBeVisible();
 await expect(detail.locator('[aria-label="ช่อง L1: AC."]')).toHaveClass(/is-ac/);
 await expect(detail.locator('[aria-label="ช่อง R1: CONC."]')).toHaveClass(/is-conc/);
 await expect(detail.locator('[aria-label="ช่อง L2: ไม่ระบุ"]')).toHaveClass(/is-unknown/);
 await expect(detail.getByText('หมายเหตุเจ้าของ')).toHaveCount(0);
 await detail.getByRole('button',{name:'แก้ไข',exact:true}).click();
 await expect(detail.locator('[data-pav-access-status]')).toContainText('ยังไม่มีสิทธิ์');
 await detail.getByRole('button',{name:'ลบ',exact:true}).click();
 await expect(detail.locator('[data-pav-access-status]')).toContainText('ข้อมูลยังไม่ถูกเปลี่ยน');
 await expect(detail.locator('[data-hw-action="confirm-csv-review"]')).toHaveCount(0);
 expect(preview).toHaveLength(0);expect(commits).toHaveLength(0);

 await page.goto('about:blank');await page.goto('/highways#pn-import='+key);await tab.click();
 await page.getByRole('button',{name:'เพิ่มช่วงผิวทาง',exact:true}).click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await form.getByLabel('ตอนควบคุม').selectOption('ss');
 await form.getByLabel('กม. เริ่มต้น').fill('70+100');
 await form.getByLabel('กม. สิ้นสุด').fill('70+181');
 await form.getByLabel('ปีสำรวจ').fill('2569');
 await form.getByLabel('ช่องซ้าย',{exact:true}).selectOption({label:'1'});
 await form.getByLabel('ช่องขวา',{exact:true}).selectOption({label:'0'});
 await form.getByLabel('ชนิดผิวทางรวม',{exact:true}).selectOption({label:'CONC.'});
 await expect(form.locator('output')).toHaveText(['0.081','0.041']);
 await form.getByLabel('ประเภททาง',{exact:true}).selectOption({label:'ทางหลัก'});
 await form.getByLabel('ลักษณะทาง',{exact:true}).selectOption({label:'ทางหลัก'});
 await form.getByLabel('ประเภทฉนวนกั้นกลาง',{exact:true}).selectOption({label:'ไม่มีเกาะกลาง'});
 await expect(form.getByLabel('ตำบล',{exact:true}).locator('option',{hasText:'บางเขา'})).toHaveCount(0);
 await form.getByLabel('จังหวัด',{exact:true}).selectOption({label:'ปัตตานี'});
 await form.getByLabel('อำเภอ',{exact:true}).selectOption({label:'หนองจิก'});
 await form.getByLabel('ตำบล',{exact:true}).selectOption({label:'บางเขา'});
 await form.getByLabel('จังหวัด',{exact:true}).selectOption({label:'อื่น ๆ (ระบุเอง)'});
 await expect(form.getByLabel('จังหวัด (ระบุเอง)',{exact:true})).toBeVisible();
 await expect(form.getByLabel('ตำบล',{exact:true})).toHaveValue('');
 await form.getByLabel('จังหวัด',{exact:true}).selectOption({label:'ปัตตานี'});
 await form.getByLabel('อำเภอ',{exact:true}).selectOption({label:'หนองจิก'});
 await form.getByLabel('ตำบล',{exact:true}).selectOption({label:'บางเขา'});
 await form.getByText('รายละเอียดผิวทางและไหล่ทางรายช่อง',{exact:true}).click();
 await form.getByLabel('ผิวทาง L1',{exact:true}).selectOption({label:'CONC.'});
 await expect(form.getByLabel('ไหล่ทาง L1',{exact:true})).toBeVisible();
 await form.getByRole('button',{name:'ตรวจข้อมูลก่อนบันทึก'}).click();
 await expect(form.locator('[data-hw-action="confirm-csv-review"]')).toBeVisible();
 expect(commits).toHaveLength(0);
 expect(preview[0].patch.values).not.toHaveProperty('distance_km');
 expect(preview[0].patch.values).toMatchObject({road_type:'ทางหลัก',road_form:'ทางหลัก',median_type:'ไม่มีเกาะกลาง',province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'บางเขา',lane_details:[{lane:'L1',surface_type:'CONC.'}]});
 await form.locator('[data-hw-action="confirm-csv-review"]').click();
 await expect(form).toBeHidden();expect(commits).toEqual([{reviewToken:'fixture-review'}]);
 await page.locator('[data-pn-owner-edit-pavement]').click();
 await expect(form.getByLabel('กม. เริ่มต้น')).toHaveValue('89+919');
 await expect(form.getByLabel('หมายเหตุ')).toHaveValue('หมายเหตุเจ้าของ');
 await expect(form.locator('output')).toHaveText(['0.081','0.162']);
 const width=await form.evaluate(el=>({inner:el.clientWidth,scroll:el.scrollWidth}));
 expect(width.scroll-width.inner).toBeLessThanOrEqual(2);
 await form.getByRole('button',{name:'ปิด',exact:true}).click();
 await page.getByRole('button',{name:'ดูรายละเอียด',exact:true}).click();
 await expect(detail.getByRole('button',{name:'แก้ไข',exact:true})).toBeVisible();
 await detail.getByRole('button',{name:'ลบ',exact:true}).click();
 await expect(detail.getByRole('group',{name:'ตรวจรายการก่อนลบ'})).toContainText('89+919 – 90+000');
 await expect(detail.getByRole('group',{name:'ตรวจรายการก่อนลบ'})).toContainText('เก็บข้อมูลและประวัติเดิม');
 expect(commits).toEqual([{reviewToken:'fixture-review'}]);
 await detail.getByRole('button',{name:'ยกเลิกการลบ',exact:true}).click();
 await expect(detail.getByRole('button',{name:'ยืนยันลบออกจากบัญชี',exact:true})).toHaveCount(0);
 await detail.getByRole('button',{name:'ลบ',exact:true}).click();
 await detail.getByRole('button',{name:'ยืนยันลบออกจากบัญชี',exact:true}).click();
 await expect(detail).toBeHidden();
 expect(commits).toEqual([{reviewToken:'fixture-review'},{reviewToken:'fixture-archive'}]);

 expect(errors).toEqual([]);
});
