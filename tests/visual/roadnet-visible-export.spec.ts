import { readFile } from 'node:fs/promises';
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
 km_start_m: 10000, km_end_m: 12000, is_active: true
};
const record = { id:'qa-seg', section_id:section.id, km_start_m:10000, km_end_m:12000, side:'both', is_active:true, note:'PRIVATE-QA' };
const ledgers = {
 pavement: [{...record, survey_year:2569, surface_type:'AC', width_m:7, pavement_csv_note:'CSV-ALLOWED', lanes_left:1,lane_details:[{lane:'L1',surface_type:'AC',shoulder_type:'Conc'}]}],
 row: [{...record, row_width_m:40, row_width_left_m:17.5, row_width_right_m:22.5, legal_reference:'DOH-QA'}]
};
const distanceFixture={kind:'pavement-distance-v1',segments:ledgers.pavement.map(({id,section_id,survey_year,side,is_active,km_start_m,km_end_m,lanes_left})=>({id,section_id,survey_year,side,is_active,km_start_m,km_end_m,lanes_left}))};
function segmentFixture(request, data=ledgers) {
 const {requested_kind:kind,requested_section_id:section_id}=request;
 return {kind,section_id:section_id??null,segments:(data[kind]??[]).filter(row=>!section_id||row.section_id===section_id)};
}

test('visible CSV buttons and downloads for both open-access ledgers', async ({page}, info) => {
 const widths = {'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width = widths[info.project.name];
 await page.setViewportSize({width,height:900});
 const errors = [], unexpected = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.context().route('**/*', async intercepted => {
  const url = new URL(intercepted.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
   return intercepted.continue();
  }
  if (!url.hostname.endsWith('.supabase.co')) return intercepted.abort();
  const rpc = url.pathname.split('/').at(-1);
  if (rpc==='pn2_load_screen') return intercepted.fulfill({json:workspace});
  if (rpc==='pn2_highway_list_registry') return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1') return intercepted.fulfill({json:distanceFixture});
  if(rpc==='pn2_highway_list_segments') return intercepted.fulfill({json:segmentFixture(intercepted.request().postDataJSON())});
  if(rpc==='pn2_highway_list_import_batch') return intercepted.fulfill({json:{batches:[]}});
  unexpected.push(rpc);
  return intercepted.fulfill({status:403,json:{message:'Only fixture reads are allowed'}});
 });
 await page.goto('/highways');
 await expect(page.locator('[data-hw-tab="import"]')).toHaveCount(0);
 for(const [kind,add] of [['search',null],['routes','add-route'],['sections','add-section']]){
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const bar=page.locator('.hw-ledger-csv-toolbar');
  const importMenu=bar.locator('summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  const csv=bar.locator('[data-hw-go-import="registry_bundle"]').first();
  await expect(csv).toBeHidden();
  await importMenu.click();
  await expect(csv).toHaveText('นำเข้า CSV');
  await expect(bar.locator('[data-hw-export="registry-csv"]')).toBeEnabled();
  if(add){await expect(page.locator('[data-hw-action="'+add+'"]')).toHaveCount(1);await expect(bar.locator('[data-hw-action="'+add+'"]')).toBeVisible();}
  await csv.click();
  const review=page.locator('[data-hw-import-dialog][open]');
  await expect(review).toBeVisible();
  await expect(page.locator('[data-hw-tab='+kind+']')).toHaveAttribute('aria-selected','true');
  await review.locator('[data-hw-close-import-dialog]').click();
  await expect(review).toBeHidden();
  await expect(importMenu).toBeFocused();
 }
 for (const [kind,name] of [['pavement','บัญชีผิวทาง.csv'],['row','เขตทาง.csv']]) {
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const bar=page.locator('.hw-ledger-csv-toolbar');
  const importBtn=bar.locator(kind==='pavement'?'[data-hw-import-csv]':'[data-hw-go-import="row_csv"]');
  await expect(importBtn).toHaveText('นำเข้า CSV');
  await expect(bar.locator(kind==='pavement'?'[data-hw-add-pavement-entry]':'[data-hw-add-row-entry]')).toBeVisible();
  const transfer=bar.locator('summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  const add=bar.locator('[data-hw-add-row-entry]');
  if(kind==='row'){
   await expect(bar.locator('summary')).toHaveCount(1);
   await expect(importBtn).toBeHidden();
   await transfer.focus();await add.scrollIntoViewIfNeeded();
   const relativeAdd=()=>add.evaluate(el=>{const b=el.getBoundingClientRect(),t=el.parentElement!.getBoundingClientRect();return {x:b.x-t.x,y:b.y-t.y,width:b.width,height:b.height};});
   const before=await relativeAdd();
   await transfer.press('Enter');
   await expect(importBtn).toBeVisible();
   const after=await relativeAdd();
   expect(after).not.toBeNull();
   for(const key of ['x','y','width','height'] as const)expect(Math.abs(before![key]-after![key])).toBeLessThan(1);
   await add.click({trial:true});
   // The export panel must not clip inside the table header on touch widths.
   await bar.locator('[data-hw-export="row-csv"]').click({trial:true});
   const panel=await bar.locator('.file-menu-items').boundingBox();
   expect(panel!.x).toBeGreaterThanOrEqual(0);
   expect(panel!.x+panel!.width).toBeLessThanOrEqual(width+1);
   await transfer.press('Escape');await expect(importBtn).toBeHidden();await expect(transfer).toBeFocused();
   await transfer.click();
   await page.locator('#crumb').click();await expect(importBtn).toBeHidden();
  }
  await transfer.click();
  const button = page.locator('[data-hw-export="'+kind+'-csv"]');
  await expect(button).toBeEnabled();
  if(kind==='row')await expect(page.locator('[data-hw-export="row-geojson"]')).toHaveCount(0);
  else await expect(page.locator('[data-hw-export="pavement-geojson"]')).toBeEnabled();
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  const bounds = await button.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
  await info.attach(kind+'-'+width,{body:await page.screenshot(),contentType:'image/png'});
  const waiting = page.waitForEvent('download');
  await button.click();
  const download = await waiting;
  const suggested = download.suggestedFilename(), prefix = 'ชุดข้อมูล'+name.slice(0,-4);
  expect(suggested.startsWith(prefix)).toBe(true);
  expect(suggested.slice(prefix.length)).toMatch(/^ ทางหลวงหมายเลข 42 ตอนควบคุม 0201_[0-9]{8}-[0-9]{6}\.csv$/);
  if(kind==='pavement') await expect(button).toHaveText('ส่งออก CSV (เพื่อดูข้อมูล)');
  const csv = await readFile(await download.path(),'utf8');
  const [header, ...records]=csv.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
  const headers=header.split(',');
  expect(records).toHaveLength(1);
  const values=records[0].split(',');
  expect(values).toHaveLength(headers.length);
  if(kind==='pavement') {
   expect(headers.slice(0,6)).toEqual(['route_code','section_code','km_start','km_end','distance_km','two_lane_distance_km']);
   expect(values.slice(0,6)).toEqual(['0042','0201','10+000','12+000','2.000','']);
   expect(headers.slice(6,9)).toEqual(['lanes_total','lanes_left','lanes_right']);
   expect(headers.slice(15,19)).toEqual(['tambon_name','amphoe_name','province_name','note']);
   for(const field of ['side','length_m','survey_year']) expect(headers).not.toContain(field);
   const row=Object.fromEntries(headers.map((key,index)=>[key,values[index]]));
   expect(row).toMatchObject({lanes_total:'',lanes_left:'1',lanes_right:'',note:'CSV-ALLOWED',l1_surface_type:'AC',l1_shoulder_type:'Conc',r1_surface_type:'',r1_shoulder_type:''});
  } else {
   expect(headers).toEqual(['route_code','section_code','km_start','km_end','distance_km','row_width_m','row_width_left_m','row_width_right_m']);
   expect(values).toEqual(['0042','0201','10+000','12+000','2.000','40','17.5','22.5']);
  }
  expect(csv).not.toMatch(/PRIVATE-QA|section_id|qa-sec|qa-seg|original|geometry/);
 }
 expect(errors).toEqual([]);
 expect(unexpected).toEqual([]);
});

test.use({serviceWorkers:'block'});

test('modern pavement CSV requires server support and preview before any staging', async ({page}) => {
 page.setDefaultTimeout(7000);
 let v2=false, stages=0, commits=0, normalized;
 const scopedCapabilities:boolean[]=[];
 const old={...record,survey_year:2557,surface_type:'Preserve',width_m:7,updated_at:'2026-01-01T00:00:00+00:00'};
 await page.context().route('**/*',async intercepted=>{
  const url=new URL(intercepted.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return intercepted.continue();
  if(!url.hostname.endsWith('.supabase.co'))return intercepted.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return intercepted.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1') return intercepted.fulfill({json:distanceFixture});
  if(rpc==='pn2_highway_list_segments'){
   return intercepted.fulfill({json:{...segmentFixture(intercepted.request().postDataJSON(),{pavement:[old],row:[]}),pavement_details_csv_v2:v2}});
  }
  if(rpc==='pn2_highway_list_import_batch')return intercepted.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_stage_import'){
   stages++;normalized=intercepted.request().postDataJSON().payload.rows[0].normalized;
   return intercepted.fulfill({json:{batch:{id:'fixture-modern-csv'}}});
  }
  if(rpc==='pn2_highway_commit_import'){commits++;return intercepted.fulfill({json:{committed:1,skipped:0}});}
  return intercepted.fulfill({status:403,json:{message:'Fixture only'}});
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
 await page.locator('[data-hw-import-csv]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('select[name=routeId]').selectOption(route.id);
 await form.locator('select[name=sectionId]').selectOption(section.id);
 await expect(form.locator('[name=surveyYear]')).toHaveCount(0);
 const csv='route_code,section_code,km_start,km_end,lanes_left,province_name,l1_surface_type,l1_shoulder_type\r\n0042,0201,10+000,12+000,1,ปัตตานี,AC,Conc\r\n';
 await form.locator('input[type=file]').setInputFiles({name:'pavement-v2.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 const prepare=form.locator('[data-csv-prepare]');
 await prepare.click();
 await expect(form.locator('[data-csv-message]')).toContainText('ฐานข้อมูลยังไม่รองรับ');
 expect(stages).toBe(0);
 v2=true;
 await prepare.click();
 const confirm=form.getByRole('button',{name:'ยืนยันและบันทึก'});
 await expect(confirm).toBeVisible();
 expect(stages).toBe(0);
 old.updated_at='2026-01-02T00:00:00+00:00';
 await confirm.click();
 await expect(form.locator('[data-csv-message]')).toContainText('ข้อมูลเปลี่ยนหลังตรวจไฟล์');
 expect(stages).toBe(0);
 await prepare.click();
 await expect(confirm).toBeEnabled();
 await confirm.click();
 await expect.poll(()=>commits).toBe(1);
 expect(stages).toBe(1);
 expect(normalized).not.toHaveProperty('survey_year');
 expect(normalized).toMatchObject({pavement_expected_id:record.id,pavement_expected_updated_at:old.updated_at,
  surface_type:'Preserve',width_m:7,
  pavement_details_v2:{lanes_left:1,province_name:'ปัตตานี',lane_details:[{lane:'L1',surface_type:'AC',shoulder_type:'Conc'}]}});
});

test('five highway tabs use one combined dataset file menu and no standalone import review tab',async({page})=>{
 const unexpected:string[]=[];
 await page.context().route('**/*',intercepted=>{
  const url=new URL(intercepted.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return intercepted.continue();
  if(!url.hostname.endsWith('.supabase.co'))return intercepted.abort();
  const name=url.pathname.split('/').at(-1);
  if(name==='pn2_load_screen')return intercepted.fulfill({json:workspace});
  if(name==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(name==='pn2_highway_pavement_distance_v1') return intercepted.fulfill({json:distanceFixture});
  if(name==='pn2_highway_list_segments') return intercepted.fulfill({json:segmentFixture(intercepted.request().postDataJSON())});
  if(name==='pn2_highway_list_import_batch')return intercepted.fulfill({json:{batches:[]}});
  unexpected.push(name??'unknown');return intercepted.abort();
 });
 await page.goto('/highways');
 await expect(page.locator('[data-hw-tab]')).toHaveCount(5);
 await expect(page.locator('[data-hw-tab="import"]')).toHaveCount(0);
 for(const tab of ['search','routes','sections','pavement','row']){
  await page.locator('[data-hw-tab="'+tab+'"]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible())await table.click();
  const filter=page.locator('.hw-filter-bar');await expect(filter).toHaveClass(/pn-shared-contract-filter/);await expect(filter.locator('#dashboard-tools-toggle')).toBeVisible();
  const groups=page.locator('.hw-transfer-menu:visible');
  if(tab==='row'){
   await expect(groups).toHaveCount(1);
   const use=groups.locator('summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
   const csv=groups.getByRole('button',{name:'นำเข้า CSV',exact:true});
   const add=page.getByRole('button',{name:'เพิ่มบัญชีเขตทาง',exact:true});
   await expect(add).toBeVisible();
   await expect(csv).toBeHidden();
   // Clicking the summary may scroll the page on mobile; compare within the toolbar.
   const relativeAddBox=()=>add.evaluate(button=>{
    const b=button.getBoundingClientRect(), parent=button.parentElement!.getBoundingClientRect();
    return {x:b.left-parent.left,y:b.top-parent.top,width:b.width,height:b.height};
   });
   const before=await relativeAddBox();
   await use.click();
   await expect(csv).toBeVisible();
   await expect(groups.getByRole('button',{name:'ส่งออก CSV',exact:true})).toBeVisible();
   await expect(groups.getByRole('button',{name:'ส่งออก GeoJSON',exact:true})).toHaveCount(0);
   expect(await relativeAddBox()).toEqual(before);
   await add.click({trial:true});
   if((page.viewportSize()?.width??0)<=640)expect((await csv.boundingBox())!.height).toBeGreaterThanOrEqual(44);
   await csv.click();
   const dialog=page.locator('[data-hw-import-dialog]');
   await expect(dialog).toBeVisible();
   await page.keyboard.press('Escape');
   await expect(dialog).toBeHidden();
   await expect(use).toBeFocused();
   continue;
  }
  await expect(groups).toHaveCount(1);
  const use=groups.locator('summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
  const csv=groups.getByRole('button',{name:'นำเข้า CSV',exact:true});
  await expect(csv).toBeHidden();
  await use.click();
  await expect(csv).toBeVisible();
  await expect(groups.getByRole('button',{name:/^ส่งออก CSV/})).toBeVisible();
  if(tab==='pavement'){
   await expect(groups.getByRole('button',{name:'นำเข้า XML/GML',exact:true})).toBeVisible();
   await expect(groups.getByRole('button',{name:'ส่งออก GeoJSON',exact:true})).toBeVisible();
  }else await expect(groups.getByRole('button',{name:'นำเข้า Shapefile (.zip)',exact:true})).toBeVisible();
  const geometry=await groups.locator('.file-menu-items').evaluate(el=>{
   const box=el.getBoundingClientRect(),buttons=[...el.querySelectorAll('button')].map(x=>x.getBoundingClientRect());
   return {gap:Math.min(...buttons.slice(1).map((b,i)=>b.top-buttons[i].bottom)),inside:box.left>=0&&box.right<=innerWidth+1};
  });
  expect(geometry.gap).toBeGreaterThanOrEqual(8);expect(geometry.inside).toBeTruthy();
  if((page.viewportSize()?.width??0)<=640)expect((await csv.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await use.press('Escape');await expect(csv).toBeHidden();
  await expect(use).toBeFocused();
 }
 expect(unexpected).toEqual([]);
});

test('depot filter and CSV respect assignments and highway then station order', async ({page}) => {
 const depot={id:'qa-depot',name:'หมวดสมมุติ'};
 const routes=['0409','0043','0042','0499'].map(code=>({...route,id:'route-'+code,route_code:code}));
 const sections=routes.map((r,i)=>({...section,id:'section-'+r.route_code,route_id:r.id,
  section_code:i===0?'0100':i===1?'0301':i===2?'0201':'0999',depot_id:i===3?null:depot.id,
  km_start_m:i===0?0:10000,km_end_m:i===0?2000:12000}));
 const sampleSegments=sections.flatMap(s=>[1,0].map(n=>({...record,
  id:s.id+'-'+n,section_id:s.id,km_start_m:s.km_start_m+n*1000,km_end_m:s.km_start_m+(n+1)*1000,
  survey_year:2569,surface_type:'AC',road_type:'ทางหลัก',row_width_left_m:15,row_width_right_m:25})));
 const unexpected:string[]=[];
 await page.route('**/*', intercepted=>{
  const req=intercepted.request(),url=new URL(req.url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return intercepted.continue();
  if(!url.hostname.endsWith('.supabase.co'))return intercepted.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return intercepted.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return intercepted.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes,sections,audit:[],depot_assignment_v1:true,depots:[depot]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return intercepted.fulfill({json:distanceFixture});
  if(rpc==='pn2_highway_list_segments')return intercepted.fulfill({json:segmentFixture(req.postDataJSON(),{pavement:sampleSegments,row:sampleSegments})});
  if(rpc==='pn2_highway_list_import_batch')return intercepted.fulfill({json:{batches:[]}});
  unexpected.push(rpc||'');return intercepted.abort();
 });
 await page.goto('/highways');
 const pick=async(prefix:string,label:string)=>{
  const trigger=page.locator('#hw-'+prefix+'-depot-choice-trigger');
  if(!await trigger.isVisible())await page.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
  await trigger.click();
  if(label===depot.name){
   const query=page.getByRole('combobox',{name:'ค้นหาหมวดทางหลวง'});
   await query.fill('สมมุติ');
   await expect(page.getByRole('listbox',{name:'หมวดทางหลวง'}).getByRole('option')).toHaveText([depot.name]);
   await page.getByRole('button',{name:'ล้างคำค้น'}).click();
   await expect(query).toHaveValue('');
   await expect(page.getByRole('option',{name:'ยังไม่ระบุหมวด'})).toBeVisible();
  }
  await page.getByRole('option',{name:label,exact:true}).click({timeout:5000});
 };
 for(const [tab,prefix,target] of [['sections','sections','registry'],['pavement','pav','pavement'],['row','row','row']]){
  await page.locator('[data-hw-tab="'+tab+'"]').click();
  const body=page.locator('[data-table-owner="highways-'+tab+'"] tbody');
  await expect(body).toContainText('0999');
  await pick(prefix,depot.name);
  await expect(body).toContainText('0201');
  await expect(body).not.toContainText('0999');
  const button=page.locator('[data-hw-export="'+target+'-csv"]');
  await button.locator('xpath=ancestor::details').locator('summary').click();
  await expect(button).toHaveText('ส่งออก CSV ตามตัวกรอง');
  expect(await button.evaluate(el=>{
   const range=document.createRange();
   range.selectNodeContents(el);
   const boxes=[...range.getClientRects()].filter(rect=>rect.width>0);
   const buttonRect=el.getBoundingClientRect();
   return boxes.length===1&&boxes[0].left>=buttonRect.left&&boxes[0].right<=buttonRect.right;
  })).toBe(true);

  const scope=page.locator('[data-hw-export-scope]');
  if(tab==='sections')await expect(scope).toHaveText('หมวดสมมุติ · 3 ตอนตามตัวกรอง');
  else await expect(scope).toHaveCount(0);

  const [download]=await Promise.all([page.waitForEvent('download'),button.click()]);
  const lines=(await readFile(await download.path(),'utf8')).trim().split(/\r?\n/).slice(1);
  expect(lines.map(line=>line.split(',')[0].replace(/"/g,''))).toEqual(
   tab==='sections'?['0042','0043','0409']:['0042','0042','0043','0043','0409','0409']);
  if(tab!=='sections')expect(lines.slice(0,2).map(line=>line.split(',')[2].replace(/"/g,''))).toEqual(['10+000','11+000']);
  await pick(prefix,'ยังไม่ระบุหมวด');
  await expect(body).toContainText('0999');
  await expect(body).not.toContainText('0201');
  await pick(prefix,'หมวดทางหลวง (ทั้งหมด)');
  await expect(body).toContainText('0201');
  await expect(body).toContainText('0999');
 }
 expect(unexpected).toEqual([]);
});
