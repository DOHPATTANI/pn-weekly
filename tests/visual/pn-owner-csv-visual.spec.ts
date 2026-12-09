import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const state=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'fixture-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'fixture-section',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบ',km_start_m:69000,km_end_m:90000,is_active:true};
test('owner CSV is absent publicly; private review and latest-value confirmation work without login',async({page},info)=>{
 test.setTimeout(90000);
 const sizes:Record<string,number>={'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width=sizes[info.project.name]??375;await page.setViewportSize({width,height:900});
 const secret='T'.repeat(43);
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;');
 const calls:string[]=[],errors:string[]=[];page.on('pageerror',err=>errors.push(err.message));
 let revision=0;
 await page.route('**/*',async rt=>{
  const u=new URL(rt.request().url()),cmd=u.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(u.hostname)){
   if(u.pathname.endsWith('/app.js'))return rt.fulfill({body:source,contentType:'text/javascript'});
   return rt.continue();
  }
  if(u.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return rt.abort();
  if(cmd==='pn2_load_screen')return rt.fulfill({json:state});
  if(cmd==='pn2_highway_list_registry')return rt.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(cmd==='pn2_highway_list_segments')return rt.fulfill({json:{segments:[]}});
  if(!u.pathname.includes('/pn-owner-csv-intake/'))return rt.fulfill({status:404,json:{}});
  if(rt.request().method()==='OPTIONS')return rt.fulfill({status:204,headers:{
   'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'
  }});
  expect(rt.request().headers().authorization).toBe('Bearer '+secret);
  calls.push(cmd??'');
  if(cmd==='review'){expect(rt.request().postDataJSON()).toMatchObject({kind:'row',sectionId:section.id});return rt.fulfill({json:{reviewToken:revision?'updated':'first',
    omittedColumns:[{header:'สถานะ',rowNumbers:[1],availability:'ยังไม่มีช่องกรอกในทะเบียน'}],rows:[
   {status:'changed',label:'ทล. 0042 กม. 70+000',changes:[{label:'ค่าจากบัญชีเขตทาง',before:revision?'ค่าล่าสุด':'ค่าเดิม',after:'จาก CSV'}]}
  ]}});}
  if(!revision++){expect(rt.request().postDataJSON()).toEqual({reviewToken:'first'});return rt.fulfill({json:{status:'stale'}});}
  expect(rt.request().postDataJSON()).toEqual({reviewToken:'updated'});
  return rt.fulfill({json:{status:'saved',committed:1}});
 });
 await page.goto('/highways');
 await expect(page.getByRole('heading',{name:'ทะเบียนทางหลวง',exact:true})).toBeVisible();
 await expect(page.locator('[data-pn-owner-csv]')).toHaveCount(0);
 await expect(page.locator('[data-hw-readonly-notice]')).toContainText('เปิดให้ดูข้อมูลเท่านั้น');
 await expect(page.locator('#app .operational-dock [data-hw-action="add-route"]')).toHaveCount(0);
 await page.goto('about:blank');
 await page.goto('/highways#pn-import='+secret);
 const ownerBtn=page.locator('[data-pn-owner-csv]');
 await expect(ownerBtn).toBeVisible();
 expect(new URL(page.url()).hash).toBe('');
 const initial=page.getByRole('tab',{name:'ค้นหาและสรุป',exact:true});
 const widths:Record<string,number[]>={'desktop-reference':[1280,1440],'tablet-768':[640,768,840,1024],'mobile-390':[320,375,390,430]};
 const names=[/^ค้นหาและสรุป$/,/^ทะเบียนสายทาง(?: |$)/,/^ตอนควบคุม(?: |$)/,/^บัญชีผิวทาง(?: |$)/,/^เขตทาง(?: |$)/];
 for(const name of names){
  const tab=page.getByRole('tab',{name});await tab.click();await expect(tab).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#app .operational-dock [data-pn-owner-csv]')).toHaveCount(1);
  await expect(page.locator('[data-hw-owner-csv-slot]')).toHaveCount(0);
  for(const w of widths[info.project.name]??[width]){
   await page.setViewportSize({width:w,height:900});
   const geometry=await page.evaluate(()=>{
    const search=document.querySelector('#app :is(.hw-filter-grid,.hw-list-toolbar) .field > .search-field');
    const filter=document.querySelector('#app .hw-filter-bar');
    const summary=document.querySelector('#app .hw-kpi-grid');
    const tabs=document.querySelector('#app .hw-tabs');
    const owner=document.querySelector('#app .operational-dock [data-pn-owner-csv]');
    return {searchHeight:search?.getBoundingClientRect().height??0,ownerHeight:owner?.getBoundingClientRect().height??0,filterBeforeSummary:!!(filter&&summary&&(filter.compareDocumentPosition(summary)&Node.DOCUMENT_POSITION_FOLLOWING)),tabsBeforeFilter:!!(tabs&&filter&&(tabs.compareDocumentPosition(filter)&Node.DOCUMENT_POSITION_FOLLOWING)),over:document.documentElement.scrollWidth-document.documentElement.clientWidth};
   });
   expect(geometry.searchHeight,`search height ${w} ${name}`).toBeGreaterThan(0);
   expect(geometry.searchHeight,`search height ${w} ${name}`).toBeLessThanOrEqual(60);
   expect(geometry.filterBeforeSummary).toBeTruthy();
   expect(geometry.tabsBeforeFilter).toBeTruthy();
   expect(geometry.over).toBeLessThanOrEqual(1);
   expect(geometry.ownerHeight,`owner action stays single-line ${w} ${name}`).toBeLessThanOrEqual(60);
   if(w===840&&name.source.includes('เขตทาง'))await info.attach('highways-layout-annotated-840',{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
  }
  if(name.source.includes('เขตทาง'))await info.attach('highways-layout-'+info.project.name,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
 }
 await page.setViewportSize({width,height:900});
 await initial.click();
 await ownerBtn.click();
 const ownerForm=page.locator('#pn-owner-csv-form');
 await expect(ownerForm.getByLabel('ชุดข้อมูล').locator('option')).toHaveCount(2);
 await expect(ownerForm.getByRole('option',{name:'ทะเบียนสายทางและตอนควบคุม'})).toHaveCount(0);
 await ownerForm.getByLabel('ชุดข้อมูล').selectOption('row');
 await ownerForm.getByLabel('ตอนควบคุม').selectOption(section.id);
 await page.locator('#pn-owner-csv-form input[type=file]').setInputFiles({
  name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('เริ่ม,สิ้นสุด,เขตทางซ้าย,เขตทางขวา,สถานะ\n70+000,70+100,8,12,ตัวอย่าง')
 });
 await page.getByRole('button',{name:'ตรวจข้อมูลก่อนนำเข้า',exact:true}).click();
 // Mobile responsive tables prepend each cell's localized column label.
 const reviewTable=page.getByRole('table',{name:'รายการข้อมูลเดิมและข้อมูลจาก CSV',exact:true});
 await expect(reviewTable.getByRole('cell',{name:/^ค่าเดิม(?: ค่าเดิม)?$/})).toBeVisible();
 await expect(page.getByRole('note').getByText('คอลัมน์จากไฟล์ที่รอบนี้ไม่บันทึก',{exact:true})).toBeVisible();
 await expect(page.getByRole('note').getByText('สถานะ',{exact:true})).toBeVisible();
 expect(calls).toEqual(['review']);
 await expect(page.getByRole('region',{name:'ตรวจข้อมูลก่อนนำเข้า CSV'})).toHaveCSS('background-color',await page.locator('#modal').evaluate(el=>getComputedStyle(el).backgroundColor));
 await expect(page.getByRole('region',{name:'ตรวจข้อมูลก่อนนำเข้า CSV'})).toHaveCSS('color',await page.locator('#modal').evaluate(el=>getComputedStyle(el).color));
 await info.attach('csv-review-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await page.getByRole('button',{name:'ยืนยันและบันทึก',exact:true}).click();
 const popup=page.getByRole('dialog',{name:'ข้อมูลอัปเดตก่อนบันทึก'});
 await expect(popup.getByText('ค่าล่าสุด',{exact:true})).toBeVisible();
 expect(calls).toEqual(['review','confirm','review']);
 await info.attach('csv-reconfirm-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await popup.getByRole('button',{name:'ยืนยันและบันทึก',exact:true}).click();
 await expect(page.getByText('บันทึกลงทะเบียนแล้ว 1 รายการ',{exact:true})).toBeVisible();
 expect(calls).toEqual(['review','confirm','review','confirm']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 expect(errors).toEqual([]);
});
