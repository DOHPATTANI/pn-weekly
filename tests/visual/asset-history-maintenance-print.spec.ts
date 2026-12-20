import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
import {maintenancePrintHeadings} from '../../asset-history-page.js';
const asset={id:'qa-section',routeNumber:'0042',controlSection:'0201',sectionName:'ชื่อจากบัญชีเดิม'};
const geo={routes:[{id:'qa-road',route_code:'0042',official_name:'สายจากทะเบียน',is_active:true}],sections:[{id:'qa-section',route_id:'qa-road',section_code:'0201',section_name:'ตอนตามทะเบียนปัจจุบัน',km_start_m:10000,km_end_m:12000,is_active:true}],audit:[]};
const second={id:'qa-section-2',routeNumber:'0042',controlSection:'0202',sectionName:'ตอนที่สอง',contractCount:2};
geo.sections.push({...geo.sections[0],id:second.id,section_code:'0202',section_name:second.sectionName,km_start_m:12000,km_end_m:14000},{...geo.sections[0],id:'qa-empty',section_code:'0203',section_name:'ตอนว่าง',km_start_m:14000,km_end_m:16000});
const span={routeNumber:'0042',controlSection:'0201',sectionName:'ชื่อจากบัญชีเดิม',kmStart:'10+100',kmEnd:'10+500',direction:'LT',highwaySectionId:'qa-section'};
const fixture=(i:number,year:number)=>({id:'row-'+i,contract:'QA-PRINT-'+i,title:'งานบำรุงรักษาผิวจราจร '+i,funding:'DOH',year,workCode:i===51?'11400':'31510',signedAt:'2026-03-04',deliveryDate:'2026-08-11',acceptanceDate:'2026-08-19',actualCost:210000+i,contractValue:777777,quantity:100,unit:'ตร.ม.',note:'หมายเหตุสัญญา '+i,segments:[span]});
const older=Array.from({length:26},(_,i)=>fixture(i,2568));
const newest={...fixture(51,2570),contractorRaw:'STARTSEAL '+('ชื่อกิจการสมมุติภาษาไทย ข้อความยาวสำหรับตรวจการแบ่งหน้า '.repeat(55))+' ENDSEAL',note:'PRIVATE-NOTE-OMITTED',segments:[span,{...span,routeNumber:'0042',controlSection:'0202',highwaySectionId:'qa-section-2',kmStart:'12+100',kmEnd:'12+500'}]};
const missing={...fixture(52,2570),actualCost:'',signedAt:'2026-09-03',deliveryDate:'',acceptanceDate:'',quantity:''};
const excluded={...fixture(99,2570),segments:[{...span,direction:'RT'}]};
const rows=[...older,newest,missing,excluded];
const secondAlias={...second,routeNumber:'42',controlSection:'202'};
const secondRows=[newest,{...fixture(77,2568),segments:[{...span,routeNumber:'42',controlSection:'202',highwaySectionId:second.id,kmStart:'12+100',kmEnd:'12+500'}]},{...fixture(88,2568),segments:[{...span,routeNumber:'0042',controlSection:'0202',highwaySectionId:''}]}];
const matchedAsset={...asset,contractCount:rows.length};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2568,2570],projects:[],reports:[],contractors:[],settings:{highwayConfig:{features:{longdoMap:false}},p301:{historyLayouts:{all:{widths:[52,104,485,130,271]}}}}}));
test.use({serviceWorkers:'block'});

test('maintenance print uses exact 13 columns, fiscal order, long continuation and canonical scope',async({page,browser,browserName},info)=>{
 const unexpected:string[]=[],historyRequests:string[]=[];
 let holdRead:Promise<void>|null=null,releaseHeldRead:()=>void=()=>{};
 let heldSeen=false;

 const downloads:string[]=[];page.on('download',d=>downloads.push(d.suggestedFilename()));
 const appSource=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const config=appSource.match(/const DEFAULT_CONFIG=\{[^\n]+?\};/)?.[0];
 if(!config)throw Error('Expected loopback app binding for the synthetic fixture');
 await page.context().route('**/*',async route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1);
  if(!['localhost','127.0.0.1'].includes(u.hostname))return route.abort();
  if(u.pathname.endsWith('/app.js'))return route.fulfill({contentType:'text/javascript; charset=utf-8',body:appSource.replace(config,()=> 'const DEFAULT_CONFIG='+JSON.stringify({url:u.origin,key:'pn-fixture-only'})+';')});
  if(!u.pathname.startsWith('/rest/v1/rpc/'))return route.continue();
  if(route.request().headers().apikey!=='pn-fixture-only')throw Error('Synthetic cloud key not in use');
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_load_asset_history'){
   const {requested_route:road,requested_control:control,requested_year:requestedYear}=route.request().postDataJSON();
   historyRequests.push([road,control].join('/'));
   if(holdRead&&!road&&!control){heldSeen=true;await holdRead;}
   if(control==='0203'||control==='0202'||(control==='202'&&road!=='42'))throw Error('Query must use known raw RPC tuple; empty official section must not be requested');
   return route.fulfill({json:{revision:123,assets:[matchedAsset,secondAlias],asset:control==='202'?secondAlias:matchedAsset,years:[2568,2570],contractRegistry:(control==='202'?secondRows:rows).filter(r=>requestedYear==null||r.year===requestedYear),unlinkedContracts:0}});
  }
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:geo});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=route.request().postDataJSON();return route.fulfill({json:{kind,section_id:section_id??null,segments:[]}});
  }
  if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  unexpected.push(rpc??'unknown RPC');return route.abort();
 });
 await page.goto('/asset-history');
 const table=page.locator('.asset-history-table');
 await expect(table).toBeVisible();
 const yearScope=page.locator('#history-choice-historyYear-trigger');
 if(!(await yearScope.isVisible()))await page.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
 await page.locator('#history-choice-historyFunding-trigger').click();
 await page.locator('#history-choice-historyFunding-list').getByRole('option',{name:'ทุกกลุ่มงบ',exact:true}).click();
 await expect(table).toBeVisible();
 const initialAliasReads=historyRequests.filter(x=>x==='42/202').length;
 await yearScope.click();
 await page.locator('#history-choice-historyYear-list').getByRole('option',{name:'ทุกปีงบประมาณ',exact:true}).click();
 await expect(table).toContainText('QA-PRINT-51');
 await expect(table.locator('th').filter({hasText:'วันที่หมดประกัน'})).toHaveCount(1);
 const recent=table.locator('tr[data-select-id="row-51"]');
 await expect(recent.locator('[data-history-warranty]')).toContainText('ค่าประมาณ');
 await recent.locator('[data-history-contract]').click();
 const details=page.locator('#modal[open]');
 await expect(details).toContainText('11/08/2571');
 await expect(details).not.toContainText('ค่าประมาณ');
 await expect(details.getByRole('button',{name:'แก้วันหมดประกัน'})).toBeVisible();
 await details.locator('[data-history-detail-close]').click();
 const side=page.locator('#history-choice-historySide-trigger');
 if(!(await side.isVisible()))await page.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
 await side.click();
 await page.locator('#history-choice-historySide-list').getByRole('option',{name:'ซ้ายทาง',exact:true}).click();
 const launcher=page.locator('#history-preview');
 await expect(launcher).toBeEnabled();await launcher.click();
 const dialog=page.locator('#modal[open]'),frame=dialog.frameLocator('iframe'),pages=frame.locator('.maintenance-page');
 const print=dialog.locator('#history-print');
 await expect(print).toBeEnabled();
 await expect(pages.first().locator('h1')).toHaveText('ประวัติบำรุงรักษาทางหลวง');
 await expect(pages.first().locator('header p')).toContainText('ทล.0042');
 await expect(pages.first().locator('header p')).toContainText('ตอนตามทะเบียนปัจจุบัน');
 await expect(pages.first().locator('header p')).toContainText(/10\+000.*12\+000/);
 const count=await pages.count();expect(count).toBeGreaterThanOrEqual(3);
 for(let i=0;i<count;i++){
  const sheet=pages.nth(i);
  await expect(sheet.locator('h1')).toHaveText(i?'ประวัติบำรุงรักษาทางหลวง (ต่อ)':'ประวัติบำรุงรักษาทางหลวง');
  await expect(sheet.locator('thead th')).toHaveText(maintenancePrintHeadings);
  await expect(sheet.locator('tbody tr').first().locator('td').first()).toHaveText(/2568|2570/);
 }
 const fiscal=await frame.locator('tbody tr').evaluateAll(tr=>tr.map(row=>Number((row as HTMLElement).dataset.fiscalYear)));
 expect(fiscal).toEqual([...fiscal].sort((a,b)=>b-a));
 const newestRow=frame.locator('tbody tr').filter({hasText:'QA-PRINT-51'}).first();
 await expect(newestRow.locator('td').nth(0)).toHaveText('2570');
 await expect(pages.first().locator('th').first().locator('span')).toHaveText(['ปีงบประมาณ']);
 await expect(newestRow.locator('td').nth(7).locator('span')).toHaveText(['04/03/2569']);
 await expect(newestRow.locator('td').nth(9).locator('span')).toHaveText(['11/08/2569']);
 await expect(newestRow.locator('td').nth(10).locator('span')).toHaveText(['19/08/2569']);
 const stations=await newestRow.locator('td').nth(4).locator('span').allTextContents();
 expect(stations.some(line=>line.includes('10+500'))).toBe(true);
 expect(stations.some(line=>/\d+\+$/.test(line))).toBe(false);
 const continued=pages.locator('tbody tr[data-record-continuation]:first-child');
 expect(await continued.count()).toBeGreaterThan(0);
 for(const row of await continued.all()){
  await expect(row.locator('td').nth(0)).toHaveText((await row.getAttribute('data-fiscal-year'))!);
  await expect(row.locator('td').nth(1)).toHaveText((await row.getAttribute('data-order'))!);
 }
 expect((await newestRow.locator('td').nth(7).textContent())?.replace(/\s+/g,'')).toBe('04/03/2569');
 expect((await newestRow.locator('td').nth(8).textContent())?.replace(/\s+/g,'')).toBe('210,051.00*');
 expect((await newestRow.locator('td').nth(9).textContent())?.replace(/\s+/g,'')).toBe('11/08/2569');
 expect((await newestRow.locator('td').nth(10).textContent())?.replace(/\s+/g,'')).toBe('19/08/2569');
 await expect(newestRow.locator('td').nth(11)).toHaveText('11/08/2571');
 await expect(frame.locator('.maintenance-register')).not.toContainText('ค่าประมาณ');
 await expect(newestRow.locator('td').nth(5)).toBeEmpty();
 await expect(frame.locator('.maintenance-register')).toContainText('STARTSEAL');
 await expect(frame.locator('.maintenance-register')).toContainText('ENDSEAL');
 await expect(frame.locator('.maintenance-footnote').first()).toContainText('ยอดรวมทั้งสัญญา');
 await expect(frame.locator('.maintenance-register')).not.toContainText(/777,777|QA-PRINT-99|ชื่อจากบัญชีเดิม|PRIVATE-NOTE-OMITTED/);
 const unknown=frame.locator('tbody tr').filter({hasText:'QA-PRINT-52'});
 for(const index of [5,8,9,10,11])await expect(unknown.locator('td').nth(index)).toBeEmpty();
 await expect(frame.locator('tr[data-fiscal-year="2568"]:not([data-record-continuation])').first().locator('td').nth(1)).toHaveText('1');
 const fontAndFit=await pages.evaluateAll(async sheets=>{
  const docs=sheets[0].ownerDocument;await docs.fonts.ready;
  const tables=sheets.map(sheet=>{
   const page=sheet.getBoundingClientRect(),table=sheet.querySelector('table')!.getBoundingClientRect();
   const overflow=[...sheet.querySelectorAll('td')].filter(c=>c.scrollWidth-c.clientWidth>1||c.scrollHeight-c.clientHeight>1);
   return {h:(sheet.querySelector('.maintenance-footnote:last-child')?.getBoundingClientRect().bottom??table.bottom)-page.bottom,w:table.right-page.right,overflow:overflow.map(c=>({col:c.cellIndex,text:c.textContent?.slice(0,50),w:c.clientWidth,sw:c.scrollWidth,h:c.clientHeight,sh:c.scrollHeight,font:getComputedStyle(c).fontFamily}))};
  });
  return {font:docs.fonts.check('18px "TH SarabunPSK"'),tables};
 });
 expect(fontAndFit.font).toBe(true);
 for(const fit of fontAndFit.tables){expect(fit.h).toBeLessThanOrEqual(-5);expect(fit.w).toBeLessThanOrEqual(-5);expect(fit.overflow).toEqual([]);}
 await dialog.locator('iframe').evaluate((el:HTMLIFrameElement)=>{el.contentWindow!.print=()=>{el.dataset.printCalled='true';};});
 await print.click();await expect(dialog.locator('iframe')).toHaveAttribute('data-print-called','true');

  await dialog.locator('#history-excel-scope-trigger').click();
  await dialog.locator('#history-excel-scope-list').getByRole('option',{name:'ทุกตอนควบคุม',exact:true}).click();
  await page.evaluate(()=>{
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){
    if(this.download.endsWith('.xlsx'))document.documentElement.dataset.workbookRequestName=this.download;
    return click.call(this);
   };
  });
  const [district]=await Promise.all([page.waitForEvent('download'),dialog.locator('#history-excel').click()]);
  expect(historyRequests.filter(x=>x==='42/202')).toHaveLength(initialAliasReads+1);
  const requestedName=await page.locator('html').getAttribute('data-workbook-request-name');
  expect(requestedName).toMatch(/^ประวัติบำรุงรักษาทางหลวง ขท\.ปัตตานี_\d{8}_\d{6}\.xlsx$/u);
  // Headless WPE normalizes spaces in its chosen path; the app still requests the exact name.
  if(browserName==='webkit')expect([requestedName,requestedName!.replaceAll(' ','_')]).toContain(district.suggestedFilename());
  else expect(district.suggestedFilename()).toBe(requestedName);
  const districtPath=info.outputPath('asset-history-district.xlsx');
  await district.saveAs(districtPath);
  const all=spawnSync('python3',['-c',`
import sys
from openpyxl import load_workbook
w=load_workbook(sys.argv[1]); assert w.sheetnames==['0042 0201','0042 0202','0042 0203']
a,b,c=[list(x.values) for x in w]
assert all(r[6]!='QA-PRINT-77' for r in a)
assert all(r[6] not in ['QA-PRINT-88','QA-PRINT-0','QA-PRINT-99'] for r in b)
assert next(r for r in b if r[6]=='QA-PRINT-77')[0:2]==(2568,1)
assert all(next(r for r in sheet if r[6]=='QA-PRINT-51')[8] in ('',None) for sheet in [a,b])
assert next(r for r in a if r[6]=='QA-PRINT-51')[11].strftime('%Y-%m-%d')=='2028-08-11'
assert any('ไม่พบรายการตามขอบเขตที่เลือก'==r[0] for r in c)
assert all(any(r[0]=='ปีงบประมาณ' and len(r)==13 for r in sheet) for sheet in [a,b,c])
`,districtPath],{encoding:'utf8'});
  if(!all.error&&!all.stderr.includes("No module named 'openpyxl'"))expect(all.status,all.stderr).toBe(0);
  await dialog.locator('#history-excel-scope-trigger').click();
  await dialog.locator('#history-excel-scope-list').getByRole('option',{name:'ตอนควบคุมที่เลือก',exact:true}).click();
 if(browserName==='chromium'&&info.project.name==='desktop-reference'){
  const [excel]=await Promise.all([page.waitForEvent('download'),dialog.locator('#history-excel').click()]);
  const excelPath=info.outputPath('asset-history-maintenance.xlsx');
  await excel.saveAs(excelPath);
  expect(excel.suggestedFilename()).toMatch(/ประวัติบำรุงรักษาทางหลวง.*_\d{8}_\d{6}\.xlsx$/u);
  const [images]=await Promise.all([page.waitForEvent('download'),dialog.locator('#history-image').click()]);
  const imagesPath=info.outputPath('asset-history-maintenance-png.zip');
  await images.saveAs(imagesPath);
  expect(images.suggestedFilename()).toMatch(/ประวัติบำรุงรักษาทางหลวง.*_\d{8}_\d{6}\.zip$/u);
  const check=spawnSync('python3',['-c',`
import json,struct,sys,zipfile,xml.etree.ElementTree as ET
from openpyxl import load_workbook
w=load_workbook(sys.argv[1]); sheet=w.active
rows=list(sheet.values)
assert w.sheetnames==['0042 0201']
assert sum(r[0]=='ปีงบประมาณ' for r in rows)==int(sys.argv[3])
assert len(sheet.row_breaks.brk)==int(sys.argv[3])-1
assert len(sheet.merged_cells.ranges)>0
assert next(r for r in rows if r[6]=='QA-PRINT-51')[8]==210051
assert next(r for r in rows if r[6]=='QA-PRINT-52')[8] in ('',None)
r=next(r for r in rows if r[6]=='QA-PRINT-51')
assert [x.strftime('%Y-%m-%d') for x in [r[7], r[9], r[10]]]==['2026-03-04','2026-08-11','2026-08-19']
assert r[11].strftime('%Y-%m-%d')=='2028-08-11'
assert any(x[6].value=='QA-PRINT-51' and '†' not in x[11].number_format for x in sheet.iter_rows())
assert sum('ENDSEAL' in str(r[12]) for r in rows)==1
assert all('PRIVATE-NOTE-OMITTED' not in str(r) for r in rows)
z=zipfile.ZipFile(sys.argv[2]); files=z.namelist(); assert len(files)==int(sys.argv[3])
for n in files:
 b=z.read(n); assert b[:8]==bytes.fromhex('89504e470d0a1a0a'); assert struct.unpack('>II',b[16:24])==(2246,1588)
print(json.dumps({'xlsxPages':int(sys.argv[3]),'pngPages':len(files),'amount':r[8]},ensure_ascii=False))
`,excelPath,imagesPath,String(count)],{encoding:'utf8'});
  if(!check.error&&!check.stderr.includes("No module named 'openpyxl'"))expect(check.status,check.stderr).toBe(0);

  const html=await dialog.locator('iframe').evaluate((el:HTMLIFrameElement)=>el.contentDocument!.documentElement.outerHTML);
  const pdfPage=await browser.newPage();
  try{
   const proof=new URL('/__pn_maintenance_pdf_fixture',page.url()).href;
   await pdfPage.route('**/*',route=>{
    const url=route.request().url();
    if(url===proof)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html>'+html});
    return ['127.0.0.1','localhost'].includes(new URL(url).hostname)?route.continue():route.abort();
   });
   await pdfPage.emulateMedia({media:'print'});
   await pdfPage.goto(proof,{waitUntil:'load'});
   await pdfPage.evaluate(()=>document.fonts.ready);
   const physical=await pdfPage.evaluate(()=>({
    font:[...document.fonts].some(f=>f.family.includes('TH SarabunPSK')&&f.status==='loaded'),
    overflow:[...document.querySelectorAll('.maintenance-page :is(td,th)')].filter(c=>c.scrollWidth-c.clientWidth>1||c.scrollHeight-c.clientHeight>1).map(c=>c.textContent?.slice(0,35))
   }));
   expect(physical).toEqual({font:true,overflow:[]});
   const pdf=await pdfPage.pdf({preferCSSPageSize:true,printBackground:true,path:info.outputPath('asset-history-maintenance.pdf')});
   expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(count);
   const text=spawnSync('pdftotext',['-layout','-enc','UTF-8','-','-'],{input:pdf,encoding:'utf8'});
   if(!text.error){expect(text.status).toBe(0);expect(text.stdout).toContain('ENDSEAL');expect(text.stdout).not.toContain('QA-PRINT-99');}
  }finally{await pdfPage.close();}
 }
 await dialog.locator('#history-layout').click();
 const layout=dialog.locator('#history-layout-form');
 await expect(layout.locator('[name^=historyWidth]')).toHaveCount(13);
 await expect(layout).toContainText('ค่ารูปแบบเดิมเก็บไว้จนกดบันทึก');
 await layout.locator('[name=historyWidth3]').fill('149');
 await layout.getByRole('button',{name:'แสดงตัวอย่าง'}).click();
 await expect(dialog.frameLocator('iframe').locator('.maintenance-page').first().locator('thead th')).toHaveCount(13);
 await dialog.locator('[data-close]').first().click();
 await expect(dialog).toHaveCount(0);
 // Closing deliberately leaves the original preview iframe in the DOM.
 const beforeCancellation=downloads.length;
 await launcher.click();
 await expect(dialog.locator('#history-print')).toBeEnabled();
 await dialog.locator('#history-excel-scope-trigger').click();
  await dialog.locator('#history-excel-scope-list').getByRole('option',{name:'ทุกตอนควบคุม',exact:true}).click();
 holdRead=new Promise(resolve=>{releaseHeldRead=resolve;});
 const started=historyRequests.length;
 await dialog.locator('#history-excel').click();
 try{
  await expect.poll(()=>heldSeen).toBe(true);
  await dialog.locator('[data-close]').first().click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#modal iframe.p301-preview')).toHaveCount(1);
 }finally{releaseHeldRead();holdRead=null;}
 await expect(page.locator('#operation-feedback').getByText(/ขอบเขตรายงานเปลี่ยนหรือปิดแล้ว จึงไม่ได้ส่งออก Excel/)).toBeVisible();
 expect(historyRequests.length).toBe(started+1);
 expect(downloads).toHaveLength(beforeCancellation);
 expect(unexpected).toEqual([]);
 if(browserName!=='chromium'||info.project.name!=='desktop-reference')expect(downloads).toEqual([district.suggestedFilename()]);
});
