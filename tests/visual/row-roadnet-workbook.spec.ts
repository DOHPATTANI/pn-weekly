import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const depot='qa-depot',routes=[
 {id:'qa-ra',route_code:'0011',official_name:'QA Route A',is_active:true},
 {id:'qa-rb',route_code:'0022',official_name:'QA Route B',is_active:true}
],sections=[
 {id:'qa-sa',route_id:'qa-ra',section_code:'0100',section_name:'QA Alpha',km_start_m:0,km_end_m:800,is_active:true,depot_id:depot},
 {id:'qa-sb',route_id:'qa-rb',section_code:'0101',section_name:'QA Beta',km_start_m:0,km_end_m:600,is_active:true,depot_id:depot},
 {id:'qa-sc',route_id:'qa-rb',section_code:'0102',section_name:'QA Other',km_start_m:600,km_end_m:900,is_active:true,depot_id:'qa-outside'},
 {id:'qa-sd',route_id:'qa-rb',section_code:'0102',section_name:'QA Other',km_start_m:1200,km_end_m:1500,is_active:true,depot_id:'qa-outside'}
];
const rows=[...Array.from({length:11},(_,i)=>({
 id:'qa-a-'+i,section_id:'qa-sa',km_start_m:10+i*35+0.25,km_end_m:20+i*35+0.28,is_active:true,side:'both',
 row_width_m:i===0?12.375:27,row_width_left_m:i===0?0:12,row_width_right_m:i===0?null:15,
 legal_reference:i===0?'QA reference':null,source_status:i===0?'QA verified':null,note:i===0?'QA note':null
})),{id:'qa-b',section_id:'qa-sb',km_start_m:12,km_end_m:28,is_active:true,row_width_m:2,row_width_left_m:2,row_width_right_m:0},
 {id:'qa-c',section_id:'qa-sc',km_start_m:610,km_end_m:620,is_active:true,row_width_m:3,row_width_left_m:1,row_width_right_m:2},
 {id:'qa-d',section_id:'qa-sd',km_start_m:1210,km_end_m:1220,is_active:true,row_width_m:9,row_width_left_m:4,row_width_right_m:5}];
const pavement=sections.map((section,i)=>({
 id:'qa-pav-'+i,section_id:section.id,km_start_m:section.km_start_m,km_end_m:section.km_end_m,
 is_active:true,road_type:'ทางหลัก',survey_year:2569,lanes_left:1,lanes_right:1,
 reference_geom:{type:'LineString',coordinates:[[101+i/100,6.7],[101+i/100,6.71]]}
}));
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
test('ROW Roadnet XLSX follows visible page filters, not pagination, and General XLSX, print and PNG remain scoped and read-only',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-21T18:00Z'));
 const unexpected:string[]=[];let shape:'normal'|'outside'|'ambiguous'='normal',rowReads=0,pavementReads=0;const counts=new Map<string,number>();
 await page.route('**/*',r=>{
  const req=r.request(),u=new URL(req.url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  counts.set(rpc,(counts.get(rpc)||0)+1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections:shape==='ambiguous'?sections.map(s=>s.id==='qa-sd'?{...s,section_name:'ชื่อขัดแย้ง'}:s):sections,audit:[],depot_assignment_v1:true,depots:[{id:depot,name:'หมวดทางหลวงทดสอบ'},{id:'qa-outside',name:'หมวดทางหลวงนอกตัวกรอง'}]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.postDataJSON();if(kind==='row')rowReads++;if(kind==='pavement')pavementReads++;
   const source=kind==='row'?rows:kind==='pavement'?pavement:[];
   const bad=shape==='outside'&&source.length?[{...source.at(-2),id:'qa-gap',km_start_m:970,km_end_m:1050},
    {...source.at(-2),id:'qa-straddle',km_start_m:880,km_end_m:940}]:[];
   return r.fulfill({json:{kind,section_id:section_id??null,row_decimal_station_v1:true,row_ledger_columns_v2:true,segments:[...source,...bad]}});

  }
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(rpc);return r.abort();
 });
 await page.goto('/highways');await expect(page.locator('[data-hw-action=row-report]')).toHaveCount(0);
 const pending=page.locator('#modal[open]');
 for(const tab of ['search','routes','sections']){
  await page.locator('[data-hw-tab="'+tab+'"]').click();
  const action=page.locator('[data-hw-action=table-report]');
  if(!await action.isVisible()){
   const showTable=page.locator('[data-hw-mobile-pane=table]');
   if(await showTable.isVisible())await showTable.click();
  }
  await expect(action).toBeVisible();await expect(action.locator('svg')).toBeVisible();
  expect(await action.evaluate(el=>el.nextElementSibling?.matches('details.hw-transfer-menu'))).toBe(true);
  await action.click();
  await expect(pending.locator('#hw-row-report-template')).toHaveValue('general');
  await expect(pending.locator('#hw-row-report-status')).toContainText('ยังไม่มีเทมเพลตรายงาน');
  await pending.locator('#hw-row-report-template').selectOption('roadnet');
  for(const id of ['xlsx','print','image'])await expect(pending.locator('#hw-row-report-'+id)).toBeDisabled();
  await expect(pending.locator('#hw-row-report-preview')).toHaveCount(0);
  await pending.locator('[data-close]').first().click();
 }
 await page.locator('[data-hw-tab=row]').click();
 const button=page.locator('[data-hw-action=row-report]');
 const table=page.locator('[data-table-owner=highways-row]');
 await expect(button).toBeEnabled();
 await expect(button.locator('svg')).toBeVisible();
 const order=await button.evaluate(el=>el.nextElementSibling?.matches('details.hw-transfer-menu'));
 expect(order).toBe(true);
 const transfer=page.locator('.hw-ledger-csv-toolbar .hw-transfer-menu');
 await transfer.locator('summary').click();
 const bounds=await transfer.locator('.file-menu-items').evaluate(el=>{
  const panel=el.getBoundingClientRect(),buttons=[...el.querySelectorAll('button')].map(btn=>btn.getBoundingClientRect());
  return {gap:buttons[1].top-buttons[0].bottom,top:buttons[0].top-panel.top,bottom:panel.bottom-buttons[1].bottom,left:buttons[0].left-panel.left,right:panel.right-buttons[0].right};
 });
 expect(bounds.gap).toBeGreaterThanOrEqual(8);
 for(const edge of [bounds.top,bounds.bottom,bounds.left,bounds.right])expect(edge).toBeGreaterThanOrEqual(8);
 await transfer.locator('summary').click();
 const before=rowReads,beforePavement=pavementReads,bootstrap=[...counts],modal=page.locator('#modal[open]'),choice=modal.locator('#hw-row-report-template'),save=modal.locator('#hw-row-report-xlsx');
 const close=()=>modal.locator('[data-close]').first().click();
 async function output(filename:string){
  await button.click();await expect(choice).toHaveValue('general');
  await choice.selectOption('roadnet');await expect(save).toBeEnabled();
  const [d]=await Promise.all([page.waitForEvent('download',{timeout:6500}),save.click()]);
  expect(d.suggestedFilename()).toBe(filename);
  const parts=worksheets(await readFile((await d.path())!));await close();return parts;
 }
 await expect(table.locator('tbody tr[data-hw-select-row]')).toHaveCount(10);
 await page.locator('[data-hw-page="row:2"]').click();
 await expect(table.locator('tbody tr[data-hw-select-row]')).toHaveCount(4);
 await button.click();await expect(choice).toHaveValue('general');
 const reportFrame=modal.locator('#hw-row-report-preview');
 const print=modal.locator('#hw-row-report-print'),image=modal.locator('#hw-row-report-image');
 const [generalAll]=await Promise.all([page.waitForEvent('download'),save.click()]);
 expect(generalAll.suggestedFilename()).toBe('บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 const generalParts=worksheets(await readFile((await generalAll.path())!));
 expect(generalParts.get('xl/workbook.xml')).toMatch(/name="ทั้งหมด"/);
 expect(generalParts.get('xl/worksheets/sheet1.xml')).toMatch(/0\+010.25 - 0\+020.28.*r="E6"[^>]*><v>0<\/v>.*r="F6"[^>]*\/>/);
 expect(generalParts.get('xl/worksheets/sheet1.xml')).toContain('QA Other');
 expect(generalParts.get('xl/worksheets/sheet1.xml')?.match(/>0022 0102</g)).toHaveLength(1);
 expect(generalParts.get('xl/worksheets/sheet1.xml')).toContain('1+210 - 1+220');
 expect(generalParts.has('xl/worksheets/sheet2.xml')).toBe(false);
 await expect(print).toBeEnabled();
 const frame=page.frameLocator('#hw-row-report-preview');
 await expect(frame.locator('.row-general-paper')).toHaveCount(1);
 await expect(frame.locator('svg')).toContainText('อัพเดตเมื่อ 22/12/2569');
 await expect(frame.locator('svg')).toContainText('QA Beta');
 await frame.locator('body').evaluate(()=>{window.print=()=>{document.body.dataset.printCalled='yes';};});
 await print.click();await expect(frame.locator('body')).toHaveAttribute('data-print-called','yes');
 // Chromium real PDF output of the exact same source used by the print iframe.
 const preview=await page.context().newPage();
 try{
  const printUrl=new URL('/__qa_row_report_document',page.url()).href;
  const printHtml=(await reportFrame.getAttribute('srcdoc'))!;
  await preview.route('**/*',r=>{
   const url=r.request().url();
   if(url===printUrl)return r.fulfill({contentType:'text/html; charset=utf-8',body:printHtml});
   return new URL(url).origin===new URL(printUrl).origin?r.continue():r.abort();
  });
  await preview.goto(printUrl);
  const embeddedFaces=await preview.evaluate(async()=>await document.fonts.load('18px "TH SarabunPSK"','รายงานบัญชีเขตทาง').then(faces=>faces.map(f=>f.status)));
  expect(embeddedFaces).toContain('loaded');
  const pdf=await preview.pdf({preferCSSPageSize:true,printBackground:true});
  const bytes=pdf.toString('latin1');
  expect(bytes).toContain('%PDF-');
  expect(bytes.match(/\/Type\s*\/Page\b/g)?.length).toBe(1);
  const media=bytes.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
  expect(Number(media?.[1])).toBeCloseTo(210*72/25.4,0);
  expect(Number(media?.[2])).toBeCloseTo(297*72/25.4,0);
  expect(bytes.includes('THSarabunPSK')).toBe(true);
 }finally{await preview.close();}
 const [png]=await Promise.all([page.waitForEvent('download'),image.click()]);
 expect(png.suggestedFilename()).toBe('บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.png');
 const pngBytes=await readFile((await png.path())!);
 expect(pngBytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect([pngBytes.readUInt32BE(16),pngBytes.readUInt32BE(20)]).toEqual([1588,2246]);
 await modal.locator('#hw-row-report-settings').click();
 const width=modal.locator('[data-row-report-width="1"]');
 await expect(width).toHaveValue('100');
 await width.fill('130');
 await modal.locator('#hw-row-width-save').click();
 await expect(modal.locator('#hw-row-width-status')).toContainText('บันทึก');
 await expect(print).toBeEnabled();
 const [customGeneral]=await Promise.all([page.waitForEvent('download'),save.click()]);
 const customGeneralXML=worksheets(await readFile((await customGeneral.path())!)).get('xl/worksheets/sheet1.xml')!;
 const origGeneralXML=generalParts.get('xl/worksheets/sheet1.xml')!;
 const col2=(xml:string)=>Number(xml.match(/<col min="2" max="2" width="([^"]+)"/)?.[1]);
 expect(col2(customGeneralXML)).toBeCloseTo(col2(origGeneralXML)*1.3,6);
 await choice.selectOption('roadnet');await expect(width).toHaveValue('100');
 await width.fill('120');await modal.locator('#hw-row-width-save').click();
 const [customRoadnet]=await Promise.all([page.waitForEvent('download'),save.click()]);
 const customRoadnetXML=worksheets(await readFile((await customRoadnet.path())!)).get('xl/worksheets/sheet1.xml')!;
 expect(col2(customRoadnetXML)).toBeCloseTo(12.625*1.2,6);
 await expect(print).toBeEnabled();await expect(image).toBeEnabled();
 await expect(frame.locator('.row-general-paper')).toHaveCount(3);
 await expect(frame.locator('svg').first()).toContainText('QA reference');
 await frame.locator('body').evaluate(()=>{window.print=()=>{document.body.dataset.printCalled='yes';};});
 await print.click();await expect(frame.locator('body')).toHaveAttribute('data-print-called','yes');
 const [roadnetImages]=await Promise.all([page.waitForEvent('download'),image.click()]);
 expect(roadnetImages.suggestedFilename()).toMatch(/\.zip$/);
 expect(worksheets(await readFile((await roadnetImages.path())!)).size).toBe(3);
 await choice.selectOption('general');await expect(width).toHaveValue('130');
 await close();await button.click();await modal.locator('#hw-row-report-settings').click();
 await expect(width).toHaveValue('130');
 await modal.locator('#hw-row-width-reset').click();await modal.locator('#hw-row-width-save').click();
 await choice.selectOption('roadnet');await expect(width).toHaveValue('120');
 await modal.locator('#hw-row-width-reset').click();await modal.locator('#hw-row-width-save').click();
 await close();
 const all=await output('บัญชีเขตทาง  ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(all.get('xl/workbook.xml')).toMatch(/0011 0100.*0022 0101.*0022 0102/);
 expect(all.get('xl/worksheets/sheet1.xml')).toContain('ระหว่าง กม.0+000 - กม.0+800');
 expect(all.get('xl/worksheets/sheet1.xml')).toMatch(/r="C8"[^>]*><v>12\.375<\/v>.*r="D8"[^>]*><v>0<\/v>.*r="E8"[^>]*\/>.*QA reference.*QA verified.*QA note/);
 expect(all.get('xl/worksheets/sheet1.xml')).toContain('0+360.25');
 expect(all.get('xl/worksheets/sheet3.xml')).toContain('ระหว่าง กม.0+600 - กม.0+900 และ กม.1+200 - กม.1+500');
 expect(all.get('xl/worksheets/sheet3.xml')).toContain('1+210');
 expect(all.has('xl/worksheets/sheet4.xml')).toBe(false);
 const fold=page.locator('.hw-filter-bar [data-pn-fold-toggle]'),section=page.locator('#hw-row-section-choice-trigger');
 const chooseSection=async(name)=>{if(!await section.isVisible())await fold.click();await section.click();await page.locator('#hw-row-section-choice-list').getByRole('option',{name}).click();};
 await chooseSection(/QA Alpha/);
 await button.click();await expect(choice).toHaveValue('general');await expect(save).toBeEnabled();
 await expect(print).toBeEnabled();
 await expect(frame.locator('svg')).toContainText('QA Alpha');
 await expect(frame.locator('svg')).not.toContainText('QA Beta');
 const [nativeSingle]=await Promise.all([page.waitForEvent('download'),save.click()]);
 expect(nativeSingle.suggestedFilename()).toBe('บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 const nativeParts=worksheets(await readFile((await nativeSingle.path())!));
 expect(nativeParts.get('xl/workbook.xml')).toContain('0011 0100');
 expect(nativeParts.get('xl/worksheets/sheet1.xml')).not.toContain('QA Beta');
 expect(nativeParts.get('xl/worksheets/sheet1.xml')).toContain('horizontalCentered="1"');
 await close();
 const single=await output('บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(single.get('xl/workbook.xml')).toContain('0011 0100');expect(single.has('xl/worksheets/sheet2.xml')).toBe(false);
 await chooseSection(/ทั้งหมด/);
 await page.locator('#hw-row-depot-choice-trigger').click();
 await page.locator('#hw-row-depot-choice-list').getByRole('option',{name:'หมวดทางหลวงทดสอบ',exact:true}).click();
 const scoped=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(scoped.get('xl/workbook.xml')).toMatch(/0011 0100.*0022 0101/);expect(scoped.has('xl/worksheets/sheet3.xml')).toBe(false);
 await button.click();await expect(choice).toHaveValue('general');
 await expect(print).toBeEnabled();
 await expect(frame.locator('svg')).toContainText('หมวดทางหลวงทดสอบ');
 await expect(frame.locator('svg')).not.toContainText('QA Other');
 const [depotExcel]=await Promise.all([page.waitForEvent('download'),save.click()]);
 expect(depotExcel.suggestedFilename()).toBe('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 const depotParts=worksheets(await readFile((await depotExcel.path())!));
 expect(depotParts.get('xl/workbook.xml')).toContain('ทั้งหมด');
 expect(depotParts.get('xl/worksheets/sheet1.xml')).toContain('หมวดทางหลวงทดสอบ');
 expect(depotParts.get('xl/worksheets/sheet1.xml')).not.toContain('QA Other');
 const [depotPNG]=await Promise.all([page.waitForEvent('download'),image.click()]);
 expect(depotPNG.suggestedFilename()).toBe('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.png');
 await close();
 await chooseSection(/QA Alpha/);await button.click();await expect(choice).toHaveValue('general');
 const [intersection]=await Promise.all([page.waitForEvent('download'),save.click()]);
 expect(intersection.suggestedFilename()).toBe('บัญชีเขตทาง ทล.0011 0100 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 const intersectionParts=worksheets(await readFile((await intersection.path())!));
 expect(intersectionParts.get('xl/worksheets/sheet1.xml')).not.toMatch(/QA Beta|QA Other|หมวดทางหลวงทดสอบ/);
 await close();await chooseSection(/ทั้งหมด/);
 await page.locator('#hw-row-query').fill('QA Beta');
 const queried=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(queried.get('xl/workbook.xml')).toContain('0022 0101');expect(queried.has('xl/worksheets/sheet2.xml')).toBe(false);
 await page.locator('#hw-row-query').fill('');
 await button.click();await expect(print).toBeEnabled();
 await page.locator('#hw-row-width-min').evaluate((node:HTMLInputElement)=>{node.value='10';node.dispatchEvent(new Event('input',{bubbles:true}));});
 await save.click();await expect(save).toBeDisabled();await expect(modal.locator('#hw-row-report-status')).toContainText('ข้อมูลหรือตัวกรองเปลี่ยน');await expect(print).toBeDisabled();await expect(image).toBeDisabled();await close();
 const narrow=await output('บัญชีเขตทาง หมวดทางหลวงทดสอบ ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(narrow.get('xl/workbook.xml')).toContain('0011 0100');expect(narrow.has('xl/worksheets/sheet2.xml')).toBe(false);
 await page.locator('#hw-row-query').fill('no-match-qa');await expect(button).toBeDisabled();
 await page.locator('#hw-row-query').fill('');
 await page.locator('#hw-row-width-min').fill('');
 await page.locator('#hw-row-depot-choice-trigger').click();
 await page.locator('#hw-row-depot-choice-list').getByRole('option',{name:'หมวดทางหลวง (ทั้งหมด)'}).click();
 await chooseSection(/QA Other.*0\+600.*1\+200/);
 await expect(table.locator('tbody tr[data-hw-select-row]')).toHaveCount(2);
 const downloadFile=async(target:string)=>{
  const cmd=page.locator('[data-hw-export="'+target+'"]').first();
  const menu=cmd.locator('xpath=ancestor::details[1]').locator('summary');
  if(!await cmd.isVisible())await menu.click();
  const [file]=await Promise.all([page.waitForEvent('download'),cmd.click()]);
  return readFile((await file.path())!,'utf8');
 };
 const rowCsv=await downloadFile('row-csv');
 expect(rowCsv.trim().split(/\r?\n/)).toHaveLength(3);
 expect(rowCsv).toContain('0022,0102,0+610,0+620');
 expect(rowCsv).toContain('0022,0102,1+210,1+220');
 await button.click();await expect(print).toBeEnabled();
 await expect(frame.locator('svg')).toContainText('0+610 - 0+620');
 await expect(frame.locator('svg')).toContainText('1+210 - 1+220');
 await expect(frame.locator('svg')).not.toContainText('QA Beta');
 const [logicalGeneral]=await Promise.all([page.waitForEvent('download'),save.click()]);
 expect(logicalGeneral.suggestedFilename()).toBe('บัญชีเขตทาง ทล.0022 0102 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 await close();
 const logicalRoadnet=await output('บัญชีเขตทาง ทล.0022 0102 ข้อมูล ณ วันที่ 22-12-2569.xlsx');
 expect(logicalRoadnet.get('xl/workbook.xml')).toContain('0022 0102');
 expect(logicalRoadnet.has('xl/worksheets/sheet2.xml')).toBe(false);
 expect(logicalRoadnet.get('xl/worksheets/sheet1.xml')).toContain('ระหว่าง กม.0+600 - กม.0+900 และ กม.1+200 - กม.1+500');

 await page.locator('[data-hw-tab=pavement]').click();
 const pavementSection=page.locator('#hw-pav-section-choice-trigger');
 if(!await pavementSection.isVisible())await fold.click();
 await pavementSection.click();
 await page.locator('#hw-pav-section-choice-list').getByRole('option',{name:/QA Other.*0\+600.*1\+200/}).click();
 const pavementCsv=await downloadFile('pavement-csv');
 expect(pavementCsv.trim().split(/\r?\n/)).toHaveLength(3);
 expect(pavementCsv).toContain('0022,0102,0+600,0+900');
 expect(pavementCsv).toContain('0022,0102,1+200,1+500');
 const gis=JSON.parse(await downloadFile('pavement-geojson'));
 expect(gis.features.map(f=>f.geometry)).toEqual(pavement.slice(2).map(p=>p.reference_geom));
 if(!await pavementSection.isVisible())await fold.click();
 await pavementSection.click();
 await page.locator('#hw-pav-section-choice-list').getByRole('option',{name:/ทั้งหมด/}).click();
 await page.locator('#hw-pav-query').fill('0022 0102');
 expect(await downloadFile('pavement-csv')).toBe(pavementCsv);
 for(const [tab,input] of [['routes','#hw-routes-search'],['sections','#hw-sections-search']]){
  await page.locator('[data-hw-tab='+tab+']').click();
  const search=page.locator(input);
  if(!await search.isVisible())await fold.click();
  await search.fill('0022 0102');await search.press('Enter');
  const registryCsv=await downloadFile('registry-csv');
  expect(registryCsv.trim().split(/\r?\n/)).toHaveLength(3);
  expect(registryCsv).toContain('0+600');
  expect(registryCsv).toContain('1+200');
  expect(registryCsv).not.toContain('QA Beta');
 }
 const expectedCounts=new Map(bootstrap);expectedCounts.set('pn2_highway_list_segments',(expectedCounts.get('pn2_highway_list_segments')||0)+1);
 expect(rowReads).toBe(before);expect(pavementReads).toBe(beforePavement+1);expect([...counts]).toEqual([...expectedCounts]);
 shape='outside';
 await page.reload();await page.locator('[data-hw-tab=pavement]').click();
 await page.locator('#hw-pav-query').fill('0022 0102');
 await expect(page.locator('.notice').filter({hasText:'ไม่รวม 2 รายการที่อยู่นอกช่วง กม.'})).toBeVisible();
 expect(await downloadFile('pavement-csv')).toBe(pavementCsv);
 const safeGis=JSON.parse(await downloadFile('pavement-geojson'));
 expect(safeGis.features.map(f=>f.geometry)).toEqual(gis.features.map(f=>f.geometry));
 await page.locator('[data-hw-tab=row]').click();
 await chooseSection(/QA Other.*0\+600.*1\+200/);
 await expect(page.locator('.notice').filter({hasText:'ไม่รวม 2 รายการที่อยู่นอกช่วง กม.'})).toBeVisible();
 expect(await downloadFile('row-csv')).toBe(rowCsv);
 await button.click();
 await expect(modal.locator('#hw-row-report-status')).toContainText('ไม่รวม 2 รายการที่อยู่นอกช่วง กม.');
 await close();

 shape='ambiguous';
 await page.reload();
 for(const [tab,input,exportAction] of [['sections','#hw-sections-search','registry-csv'],['pavement','#hw-pav-query','pavement-csv'],['row','#hw-row-query','row-csv']]){
  await page.locator('[data-hw-tab='+tab+']').click();
  const search=page.locator(input);
  if(!await search.isVisible())await fold.click();
  await search.fill('0022 0102');await search.press('Enter');
  await expect(page.locator('.notice').filter({hasText:'ตอนควบคุมรหัสเดียวกันมีข้อมูลขัดแย้ง'})).toBeVisible();
  await expect(page.locator('[data-hw-export="'+exportAction+'"]').first()).toBeDisabled();
 }
 expect(unexpected).toEqual([]);
});
