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
  const contextual=name.source.includes('บัญชีผิวทาง')?'pavement':name.source.includes('เขตทาง')?'row':'';
  await expect(page.locator('#app [data-pn-owner-csv]')).toHaveCount(1);
  await expect(page.locator('#app .operational-dock [data-pn-owner-csv]')).toHaveCount(contextual?0:1);
  if(contextual){
   const pair=page.locator('#app .hw-export-group').filter({has:page.locator(`[data-hw-export="${contextual}-csv"]`)});
   await expect(pair.getByRole('button',{name:'นำเข้า CSV',exact:true})).toBeVisible();
   await expect(pair.getByRole('button',{name:'ส่งออก CSV',exact:true})).toBeVisible();
   await expect(pair.getByRole('button',{name:'เพิ่มรายการ',exact:true})).toBeVisible();
   const table=page.locator(`[data-table-owner="highways-${contextual}"]`);
   await expect(table).toBeVisible();
   const toolbar=await pair.boundingBox({timeout:4000}),grid=await table.boundingBox({timeout:4000});
   expect(toolbar!.y+toolbar!.height).toBeLessThanOrEqual(grid!.y+1);
  }
  await expect(page.locator('[data-hw-owner-csv-slot]')).toHaveCount(0);
  const liveResize=info.project.name==='desktop-reference';
  const compactSearch=page.locator('#app .hw-filter-bar.pn-filter-host>.pn-filter-search');
  await expect(compactSearch).toBeVisible();
  const filterToggle=page.locator('#app .hw-filter-bar.pn-filter-host>.pn-filter-icon');
  if((await filterToggle.getAttribute('aria-expanded'))==='true')await filterToggle.click();
  const foldPanel=page.locator('#app .hw-filter-bar>[data-pn-fold-panel]');
  await expect(foldPanel).toBeHidden();
  await filterToggle.click();
  await expect(foldPanel).toBeVisible();
  for(const w of liveResize?[375,1280,1440,375]:widths[info.project.name]??[width]){
   await page.setViewportSize({width:w,height:900});
   if(contextual){
    const tops=await page.locator('.hw-ledger-csv-toolbar > button').evaluateAll(buttons=>buttons.map(b=>b.getBoundingClientRect().top));
    expect(tops).toHaveLength(3);
    expect(Math.max(...tops)-Math.min(...tops),`CSV and Add stay on one row at ${w}px`).toBeLessThanOrEqual(2);
   }
   const geometry=await page.evaluate(()=>{
    const search=document.querySelector('#app .hw-filter-bar.pn-filter-host>.pn-filter-search');
    const filter=document.querySelector('#app .hw-filter-bar');
    const summary=document.querySelector('#app .hw-kpi-grid');
    const tabs=document.querySelector('#app .hw-tabs');
    const owner=document.querySelector('#app [data-pn-owner-csv]');
    const toolbar=document.querySelector('#app :is(.hw-filter-grid,.hw-list-toolbar)');
    const controls=[...document.querySelectorAll('#app :is(.hw-filter-grid,.hw-filter-actions,.hw-list-toolbar) :is(input,select,button)')].filter(node=>node.getBoundingClientRect().height>0);
    const rect=filter?.getBoundingClientRect();
    const columns=toolbar ? getComputedStyle(toolbar).gridTemplateColumns.split(' ').length : 0;
    const minHeight=matchMedia('(pointer:coarse)').matches?43.5:34;
    return {columns,fit:!!rect&&controls.length>0&&controls.every(node=>{const r=node.getBoundingClientRect();return r.height>=minHeight&&r.left>=rect.left-1&&r.right<=rect.right+1;}),searchHeight:search?.getBoundingClientRect().height??0,ownerHeight:owner?.getBoundingClientRect().height??0,filterBeforeSummary:!!(filter&&summary&&(filter.compareDocumentPosition(summary)&Node.DOCUMENT_POSITION_FOLLOWING)),tabsBeforeFilter:!!(tabs&&filter&&(tabs.compareDocumentPosition(filter)&Node.DOCUMENT_POSITION_FOLLOWING)),over:document.documentElement.scrollWidth-document.documentElement.clientWidth};
   });
   expect(geometry.searchHeight,`search height ${w} ${name}`).toBeGreaterThan(0);
   expect(geometry.searchHeight,`search height ${w} ${name}`).toBeLessThanOrEqual(60);
   expect(geometry.filterBeforeSummary).toBeTruthy();
   expect(geometry.tabsBeforeFilter).toBeTruthy();
   expect(geometry.over).toBeLessThanOrEqual(1);
   expect(geometry.fit,`controls fit and keep touch targets ${w} ${name}`).toBeTruthy();
   expect(geometry.columns,'expanded options keep the approved two-column grid').toBe(2);
   expect(geometry.ownerHeight,`owner action stays single-line ${w} ${name}`).toBeLessThanOrEqual(60);
   if(w===840&&name.source.includes('เขตทาง'))await info.attach('highways-layout-annotated-840',{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
  }
  await filterToggle.click();
  await expect(foldPanel).toBeHidden();
  if(name.source.includes('เขตทาง'))await info.attach('highways-layout-'+info.project.name,{body:await page.screenshot({fullPage:true}),contentType:'image/png'});
 }
 await page.setViewportSize({width,height:900});
 await initial.click();
 await ownerBtn.click();
 const ownerForm=page.locator('#pn-owner-csv-form');
 await expect(ownerForm.getByLabel('ชุดข้อมูล').locator('option')).toHaveCount(2);
 await expect(ownerForm.getByRole('option',{name:'ทะเบียนสายทางและตอนควบคุม'})).toHaveCount(0);
 await ownerForm.getByRole('button',{name:'ปิด',exact:true}).click();
 await page.locator('[data-hw-tab="row"]').click();
 await page.locator('.hw-export-group').getByRole('button',{name:'นำเข้า CSV',exact:true}).click();
 await expect(ownerForm.getByLabel('ชุดข้อมูล')).toHaveValue('row');
 await expect(ownerForm.getByLabel('ชุดข้อมูล')).toBeDisabled();
 await ownerForm.getByRole('combobox',{name:'ทางหลวง',exact:true}).selectOption(route.id);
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

test('owner fills the same registered pavement and ROW segments, stale rechecks, explicit clear',async({page},info)=>{
 const sizes:Record<string,number>={'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width=sizes[info.project.name]??375;await page.setViewportSize({width,height:900});
 const secret='N'.repeat(43);
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;').replace('const PN_PAVEMENT_FORM_ENABLED = true;','const PN_PAVEMENT_FORM_ENABLED = false;');
 const seg={section_id:section.id,km_start_m:70000,km_end_m:70100,side:'both',is_active:true};
 const pSeg={...seg,id:'pn-p',survey_year:2569,lane:'all',surface_type:'AC',width_m:11.25};
 const rSeg={...seg,id:'pn-r',row_width_left_m:8,row_width_right_m:12};
 const pavement:Record<string,{label:string,kind:string,value:string|number|null}>={
  lanes_left:{label:'ช่องซ้าย',kind:'int',value:1},median_type:{label:'ชนิดเกาะกลาง',kind:'text',value:'ก่อนล้าง'},
  width_m:{label:'ความกว้างผิวทาง',kind:'positive',value:11.25},
 };
 const row:typeof pavement={source_status:{label:'สถานะต้นฉบับ',kind:'text',value:null}};
 let reviews=0,firstStale=true;const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 let plan:{token:string,kind:'pavement'|'row',patch:Record<string,string|null>}|null=null;
 await page.route('**/*',async rt=>{
  const u=new URL(rt.request().url()),cmd=u.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(u.hostname)){
   if(u.pathname.endsWith('/app.js'))return rt.fulfill({body:source,contentType:'text/javascript'});
   return rt.continue();
  }
  if(u.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return rt.abort();
  if(cmd==='pn2_load_screen')return rt.fulfill({json:state});
  if(cmd==='pn2_highway_list_registry')return rt.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(cmd==='pn2_highway_list_segments')return rt.fulfill({json:{segments:rt.request().postDataJSON().requested_kind==='row'?[rSeg]:[pSeg]}});
  if(!u.pathname.includes('/pn-owner-csv-intake/'))return rt.fulfill({status:404,json:{}});
  if(rt.request().method()==='OPTIONS')return rt.fulfill({status:204,headers:{
   'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'
  }});
  expect(rt.request().headers().authorization).toBe('Bearer '+secret);
  const req=rt.request().postDataJSON();
  if(cmd==='review'){
   expect(req.kind).toBe('manual');
   expect(req.sectionId).toBe(section.id);
   expect(req.segmentId).toBe(req.dataset==='row'?'pn-r':'pn-p');
   const fields=req.dataset==='row'?row:pavement;
   const manualRecord={segmentId:req.segmentId,kmStartM:70000,kmEndM:70100,side:'both',values:fields};
   if(req.action==='load')return rt.fulfill({json:{rows:[],reviewToken:null,manualRecord}});
   expect(req.patch).toEqual(req.dataset==='row'?{source_status:'ตัวอย่างใหม่'}:{lanes_left:'2',median_type:null});
   plan={token:'fixture-'+(++reviews),kind:req.dataset,patch:req.patch};
   const changes=Object.entries(plan.patch).map(([k,after])=>({label:fields[k].label,before:fields[k].value,after}));
   return rt.fulfill({json:{rows:[{status:'changed',label:'ช่วงทดสอบ',changes}],reviewToken:plan.token,manualRecord}});
  }
  expect(req).toEqual({reviewToken:plan?.token});
  if(plan?.kind==='pavement'&&firstStale){firstStale=false;pavement.lanes_left.value=3;return rt.fulfill({json:{status:'stale'}});}
  if(plan)for(const [k,v] of Object.entries(plan.patch))(plan.kind==='row'?row:pavement)[k].value=v;
  return rt.fulfill({json:{status:'saved',committed:1}});
 });
 await page.goto('/highways');
 await expect(page.getByRole('heading',{name:'ทะเบียนทางหลวง',exact:true})).toBeVisible();
 await expect(page.locator('[data-pn-owner-manual]')).toHaveCount(0);
 await page.locator('[data-hw-tab="pavement"]').click();
 await expect(page.locator('[data-pn-owner-edit-pavement]')).toHaveCount(0);
 await page.locator('[data-hw-tab="row"]').click();
 await expect(page.locator('[data-pn-owner-edit-row]')).toHaveCount(0);
 const ownerDock=page.locator('#app .operational-dock');
 const enterOwner=async()=>{
  await page.goto('about:blank');
  await page.goto('/highways#pn-import='+secret);
  await expect(ownerDock.getByRole('button',{name:'นำเข้า CSV',exact:true})).toBeVisible();
  await expect(ownerDock.getByRole('button',{name:'กรอกข้อมูลช่วงทาง',exact:true})).toBeVisible();
  await expect(page).toHaveURL(/\/highways\/?$/);
 };
 await enterOwner();
 await page.goto('about:blank');await page.goto('/highways');
 await expect(page.locator('[data-pn-owner-manual]')).toHaveCount(0);
 await expect(page.locator('[data-pn-owner-csv]')).toHaveCount(0);
 await enterOwner();
 await page.locator('[data-hw-tab="pavement"]').click();
 await page.locator('[data-pn-owner-edit-pavement="pn-p"]').click();
 const form=page.locator('#pn-owner-manual-form');
 await expect(form.getByRole('combobox',{name:'ตอนควบคุม',exact:true})).toHaveValue(section.id);
 await expect(form.getByRole('combobox',{name:'ช่วงทาง',exact:true})).toHaveValue('pn-p');
 await expect(form.getByLabel('ช่องซ้าย',{exact:true})).toHaveValue('1');
 await form.getByLabel('ช่องซ้าย',{exact:true}).fill('2');
 await form.getByRole('button',{name:'ล้างค่า ชนิดเกาะกลาง',exact:true}).click();
 await expect(form.getByLabel('ชนิดเกาะกลาง',{exact:true})).toBeDisabled();
 await form.getByRole('button',{name:'ตรวจค่าที่แก้',exact:true}).click();
 const approve=form.getByRole('button',{name:'ยืนยันและบันทึก',exact:true});
 await approve.click();
 await expect(form.getByRole('alert').filter({hasText:'ข้อมูลในทะเบียนเปลี่ยน'})).toBeVisible();
 await expect(form.getByRole('table',{name:'เปรียบเทียบค่าที่แก้'}).getByRole('cell',{name:/^(?:ค่าเดิม )?3$/})).toBeVisible();
 await info.attach('manual-reconfirm-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await approve.click();
 await expect(form.getByLabel('ช่องซ้าย',{exact:true})).toHaveValue('2');
 await expect(form.getByLabel('ชนิดเกาะกลาง',{exact:true})).toHaveValue('');
 await expect(form.getByLabel('ความกว้างผิวทาง',{exact:true})).toHaveValue('11.25');
 await expect(form.getByRole('status').filter({hasText:'บันทึกข้อมูลช่วงทางแล้ว'})).toBeVisible();
 await form.getByRole('button',{name:'ปิด',exact:true}).click();
 await page.locator('[data-hw-tab="row"]').click();
 await page.locator('[data-pn-owner-edit-row="pn-r"]').click();
 await expect(form.getByRole('combobox',{name:'ชุดข้อมูล',exact:true})).toHaveValue('row');
 await expect(form.getByRole('combobox',{name:'ตอนควบคุม',exact:true})).toHaveValue(section.id);
 await expect(form.getByRole('combobox',{name:'ช่วงทาง',exact:true})).toHaveValue('pn-r');
 await form.getByLabel('สถานะต้นฉบับ',{exact:true}).fill('ตัวอย่างใหม่');
 await form.getByRole('button',{name:'ตรวจค่าที่แก้',exact:true}).click();
 await approve.click();
 await expect(form.getByRole('status').filter({hasText:'บันทึกข้อมูลช่วงทางแล้ว'})).toBeVisible();
 await expect(form.getByLabel('สถานะต้นฉบับ',{exact:true})).toHaveValue('ตัวอย่างใหม่');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 await info.attach('manual-row-saved-'+width,{body:await page.screenshot(),contentType:'image/png'});
 expect(errors).toEqual([]);
});

test('pavement import previews only the explicitly selected route and control section', async ({page})=>{
 const otherRoute={...route,id:'other-route',route_code:'0043'};
 const otherSection={...section,id:'other-section',route_id:otherRoute.id};
 const secret='R'.repeat(43);
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;').replace('const PN_PAVEMENT_FORM_ENABLED = true;','const PN_PAVEMENT_FORM_ENABLED = false;');
 const reads=[]; let confirms=0;
 await page.route('**/*',async rt=>{
  const u=new URL(rt.request().url()), cmd=u.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(u.hostname)){
   if(u.pathname.endsWith('/app.js'))return rt.fulfill({body:source,contentType:'text/javascript'});
   return rt.continue();
  }
  if(u.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return rt.abort();
  if(cmd==='pn2_load_screen')return rt.fulfill({json:state});
  if(cmd==='pn2_highway_list_registry')return rt.fulfill({json:{routes:[route,otherRoute],sections:[section,otherSection],audit:[]}});
  if(cmd==='pn2_highway_list_segments')return rt.fulfill({json:{segments:[]}});
  if(!u.pathname.includes('/pn-owner-csv-intake/'))return rt.fulfill({status:404,json:{}});
  if(rt.request().method()==='OPTIONS')return rt.fulfill({status:204,headers:{
   'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'
  }});
  if(cmd==='confirm'){confirms++;return rt.fulfill({status:500,json:{message:'No confirm expected'}});}
  reads.push(rt.request().postDataJSON());
  return rt.fulfill({json:{rows:[],reviewToken:null}});
 });
 await page.goto('/highways#pn-import='+secret);
 await page.locator('[data-hw-tab="pavement"]').click();
 await page.locator('.hw-export-group').getByRole('button',{name:'นำเข้า CSV',exact:true}).click();
 const form=page.locator('#pn-owner-csv-form');
 const chooseRoute=form.getByRole('combobox',{name:'ทางหลวง',exact:true});
 const chooseSection=form.getByRole('combobox',{name:'ตอนควบคุม',exact:true});
 const preview=form.getByRole('button',{name:'ตรวจข้อมูลก่อนนำเข้า',exact:true});
 await expect(chooseSection).toBeDisabled();
 await expect(preview).toBeDisabled();
 await chooseRoute.selectOption(route.id);
 await expect(chooseSection.locator('option')).toHaveCount(2);
 await expect(chooseSection.locator('option[value="other-section"]')).toHaveCount(0);
 await chooseSection.selectOption(section.id);
 await expect(form.getByRole('status')).toContainText('ทล.0042');
 await form.locator('input[type=file]').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from('เริ่ม,สิ้นสุด,ผิว\n70+000,70+100,AC')});
 await preview.click();
 await expect.poll(()=>reads.length).toBe(1);
 expect(reads[0]).toMatchObject({kind:'pavement',sectionId:section.id,fileName:'test.csv'});
 expect(reads[0]).not.toHaveProperty('routeId');
 await chooseRoute.selectOption(otherRoute.id);
 await expect(chooseSection).toHaveValue('');
 await expect(preview).toBeDisabled();
 expect(confirms).toBe(0);
});

test('right-of-way add shares ledger action row and popup; existing records cannot be overwritten',async({page})=>{
 const secret='W'.repeat(43);
 const source=(await readFile('app.js','utf8')).replace('const PN_ROADNET_READ_ONLY = false;','const PN_ROADNET_READ_ONLY = true;');
 const old={id:'row-older',section_id:section.id,km_start_m:70000,km_end_m:70100,side:'both',row_width_left_m:8,row_width_right_m:11,is_active:true};
 const added={...old,id:'row-added',km_start_m:70125,km_end_m:70175,row_width_left_m:9};
 let duplicate=true,commits=0;
 await page.route('**/*',async rt=>{
  const u=new URL(rt.request().url()),cmd=u.pathname.split('/').at(-1);
  if(['127.0.0.1','localhost'].includes(u.hostname)){
   if(u.pathname.endsWith('/app.js'))return rt.fulfill({body:source,contentType:'text/javascript'});
   return rt.continue();
  }
  if(u.host!=='iiuearxdsbilcpsfzhyp.supabase.co')return rt.abort();
  if(cmd==='pn2_load_screen')return rt.fulfill({json:state});
  if(cmd==='pn2_highway_list_registry')return rt.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(cmd==='pn2_highway_list_segments')return rt.fulfill({json:{segments:rt.request().postDataJSON().requested_kind==='row'?(commits?[old,added]:[old]):[]}});
  if(!u.pathname.includes('/pn-owner-csv-intake/'))return rt.fulfill({status:404,json:{}});
  if(rt.request().method()==='OPTIONS')return rt.fulfill({status:204,headers:{
   'access-control-allow-origin':'*','access-control-allow-methods':'POST','access-control-allow-headers':'authorization,content-type'
  }});
  expect(rt.request().headers().authorization).toBe('Bearer '+secret);
  const req=rt.request().postDataJSON();
  if(cmd==='review'){
   expect(req).toMatchObject({kind:'row',sectionId:section.id});
   expect(req.csv).toContain('"0042","0201","70+125","70+175","both","9","11"');
   return rt.fulfill({json:{reviewToken:'one-row',rows:[{status:duplicate?'changed':'new',label:'ช่วงทดสอบ',summary:'70+125–70+175'}]}});
  }
  expect(req).toEqual({reviewToken:'one-row'});commits++;
  return rt.fulfill({json:{status:'saved',committed:1}});
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 await expect(page.locator('[data-hw-add-row-entry]')).toHaveCount(0);
 await page.goto('about:blank');await page.goto('/highways#pn-import='+secret);
 await page.locator('[data-hw-tab="row"]').click();
 const initialRow=page.locator('[data-hw-select-row="row-older"]');
 await initialRow.locator('.row-actions [data-row-details]').click();
 await expect(page.locator('#modal [data-row-detail-edit]')).toBeVisible();
 await expect(page.locator('#modal [data-row-detail-delete]')).toHaveCount(0);
 await expect(page.locator('#modal [data-hw-pending-control]').filter({hasText:/^ลบ$/})).toBeDisabled();
 await page.locator('#modal [data-hw-popup-add]').click();
 const form=page.locator('#pn-owner-csv-form');
 await expect(form.getByLabel('ตอนควบคุม')).toHaveValue(section.id);
 await form.getByLabel('กม. เริ่มต้น').fill('70+125');
 await form.getByLabel('กม. สิ้นสุด').fill('70+175');
 await form.getByLabel('เขตทางซ้าย (ม.)').fill('9');
 await form.getByLabel('เขตทางขวา (ม.)').fill('11');
 const review=form.getByRole('button',{name:'ตรวจรายการก่อนบันทึก'});
 await review.click();
 await expect(form.getByRole('alert')).toContainText('ช่วงเขตทางนี้มีอยู่แล้ว');
 await expect(form.getByRole('button',{name:'ยืนยันและบันทึก'})).toHaveCount(0);
 expect(commits).toBe(0);
 duplicate=false;await review.click();
 await form.getByRole('button',{name:'ยืนยันและบันทึก'}).click();
 await expect(form.getByRole('alert')).toContainText('บันทึกลงทะเบียนแล้ว 1 รายการ');
 await form.getByRole('button',{name:'ปิด',exact:true}).click();
 await expect(page.locator('[data-hw-select-row="row-added"]')).toBeVisible();
 await expect(initialRow).toBeVisible();expect(commits).toBe(1);
});
