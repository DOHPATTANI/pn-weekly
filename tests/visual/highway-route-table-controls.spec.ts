import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState, tokenizeCsv } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{pageSize:10,features:{longdoMap:false}}}
}));
const names=['มะลิ','ขนุน','ส้ม','กล้วย','มังคุด','ขมิ้น','ขิง','แก้ว','ฝรั่ง','ลูกแพร์','ลำไย','อ้อย','มะม่วง'];
const numbers=[2,3,8,10,17,42,43,60,91,409,1000,1375,9000];
const routes=numbers.map((no,i)=>({
 id:'qa-route-'+no, route_code:i===1?String(no):String(no).padStart(4,'0'),
 official_name:names[i]+' ชุดทดสอบ',is_active:i!==12
})).concat([{id:'qa-excluded',route_code:'9999',official_name:'ไม่ตรงตัวกรอง',is_active:true}]);
const sections=routes.flatMap((route,i)=>Array.from({length:i===0?12:i===1?2:1},(_,k)=>({
 id:route.id+'-cs-'+k,route_id:route.id,section_code:String(k+1).padStart(4,'0'),
 section_name:'ช่วงทดสอบ '+(k+1),km_start_m:k*1000,km_end_m:(k+1)*1000,is_active:true,
 depot_id:i===0?k%3===0?null:k%2?'qa-depot-k':'qa-depot-m':null
})));

test.use({serviceWorkers:'block'});

async function fixture(page:Page,withLedgers=false){
 const geometry={type:'LineString',coordinates:[[101.1,6.7],[101.2,6.8]]};
 const span=(i:number)=>({section_id:'qa-route-2-cs-'+i,km_start_m:i*1000,km_end_m:i*1000+700,is_active:true,side:'both',geometry});
 const pavement=Array.from({length:12},(_,i)=>({...span(i),id:'qa-pav-'+i,survey_year:2569,lane:'all',
  surface_type:'Aggregate that is not a lane signature',lanes_left:i===1?null:i===11?4:1,lanes_right:i===1?null:1,
  province_name:i===0?'':i===11?'ยะลา':'ปัตตานี',amphoe_name:i===0?'':i===11?'รามัน':'เมือง',
  lane_details:i===1?[]:[{lane:'L1',surface_type:i===11?'ZZZ':i===0?'AAA':'Conc.'}]
 }));
 const row=[
  {...span(0),id:'qa-row-zero',km_start_m:10.02,km_end_m:100.02,row_width_left_m:0,row_width_right_m:0},
  {...span(0),id:'qa-row-narrow',km_start_m:10.03,km_end_m:100.03,row_width_left_m:1,row_width_right_m:4},
  {...span(0),id:'qa-row-wide',km_start_m:10.04,km_end_m:100.04,row_width_left_m:15,row_width_right_m:20},
  {...span(0),id:'qa-row-unknown',km_start_m:10.05,km_end_m:100.05,row_width_left_m:1,row_width_right_m:null}
 ];
 const unexpected:string[]=[];
 const distances=sections.filter(s=>['qa-route-2-cs-0','qa-route-2-cs-1','qa-route-2-cs-2'].includes(s.id)).map((s,i)=>({
  id:'p-'+s.id,section_id:s.id,km_start_m:s.km_start_m,km_end_m:i===2?s.km_end_m-250:s.km_end_m,survey_year:2569,
  side:'both',is_active:true,lanes_left:i===2?3:1,lanes_right:i===0?0:1
 }));
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url()),rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[],depot_assignment_v1:true,depots:[{id:'qa-depot-m',name:'มะลิ'},{id:'qa-depot-k',name:'กล้วย'}]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.postDataJSON();
   const list=withLedgers?(kind==='pavement'?pavement:row):[];
   return r.fulfill({json:{kind,section_id:section_id??null,row_decimal_station_v1:true,row_ledger_columns_v2:true,
    segments:list.filter(row=>!section_id||row.section_id===section_id)}});
  }
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:distances}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(rpc);
  return r.abort();
 });
 return unexpected;
}
const routeTable=(page:Page)=>page.locator('table[data-table-owner="highways-routes"]');
const header=(table:Locator,key:string)=>table.locator('th[data-pn-sort-column="'+key+'"]');
const sorter=(table:Locator,key:string)=>table.locator('[data-pn-column-sort="'+key+'"]');
const resize=(table:Locator,key:string)=>table.locator('[data-pn-column-resize="'+key+'"]');
const codes=(table:Locator)=>table.locator('tbody tr td:first-child strong');
async function openRoutes(page:Page){
 await page.locator('[data-hw-tab="routes"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 await expect(codes(routeTable(page)).first()).toBeVisible();
}
async function width(column:Locator){return column.evaluate(el=>el.getBoundingClientRect().width);}

test('Route Registry sorts all filtered rows before pagination, with keyboard and announced direction',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);
 await page.goto('/highways');await openRoutes(page);
 const table=routeTable(page);
 const namedtable= table.getByRole('columnheader',{name:'รหัสสายทาง',exact:true});
 await expect(namedtable.getByRole('button',{name:'เรียงตามรหัสสายทาง',exact:true})).toHaveCount(1);
 const filter=page.locator('#hw-routes-search');
 await filter.fill('ชุดทดสอบ');await filter.press('Enter');
 await expect(codes(table)).toHaveCount(10);
 const routeCode=sorter(table,'routeCode');
 await routeCode.press('Enter');
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','ascending');
 await expect(codes(table)).toHaveText(routes.slice(0,10).map(r=>r.route_code));
 await page.locator('[data-hw-page="routes:2"]').click();
 await expect(codes(table)).toHaveText(['1000','1375']);
 await routeCode.click();
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','descending');
 await expect(codes(table)).toHaveText(routes.slice(0,12).reverse().slice(0,10).map(r=>r.route_code));
 await expect(filter).toHaveValue('ชุดทดสอบ');
 await expect(codes(table).filter({hasText:'9999'})).toHaveCount(0);

 await sorter(table,'sectionCount').click();
 await expect(header(table,'sectionCount')).toHaveAttribute('aria-sort','ascending');
 await expect(table.locator('tbody td:nth-child(3)')).toHaveText(Array(10).fill('1'));
 await sorter(table,'sectionCount').click();
 await expect(header(table,'sectionCount')).toHaveAttribute('aria-sort','descending');
 await expect(table.locator('tbody td:nth-child(3)').nth(0)).toHaveText('12');
 await expect(table.locator('tbody td:nth-child(3)').nth(1)).toHaveText('2');

 await sorter(table,'officialName').click();
 const thaiOrder=routes.slice(0,12).map(r=>r.official_name.normalize('NFKC')).sort(new Intl.Collator('th',{numeric:true}).compare);
 await expect(table.locator('tbody td:nth-child(2)')).toHaveText(thaiOrder.slice(0,10));
 await expect(header(table,'officialName')).toHaveAttribute('aria-sort','ascending');
 await expect(table.locator('thead th[aria-sort="ascending"],thead th[aria-sort="descending"]')).toHaveCount(1);

 await page.locator('#hw-routes-status').selectOption('all',{force:true});
 await sorter(table,'status').click();
 await expect(header(table,'status')).toHaveAttribute('aria-sort','ascending');
 const firstAscending=await table.locator('tbody tr').first().getByRole('switch').getAttribute('aria-checked');
 await sorter(table,'status').click();
 await expect(header(table,'status')).toHaveAttribute('aria-sort','descending');
 expect(await table.locator('tbody tr').first().getByRole('switch').getAttribute('aria-checked')).not.toBe(firstAscending);
 await expect(table.locator('thead th').last().locator('[data-pn-column-sort]')).toHaveCount(0);
 expect(unexpected).toEqual([]);
});

test('Route Registry saves the dragged width, leaves sort alone, resets locally, and does not apply widths on mobile',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);
 await page.goto('/highways');await openRoutes(page);
 const table=routeTable(page), column=header(table,'officialName'), handle=resize(table,'officialName');
 await sorter(table,'routeCode').click();
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','ascending');
 await expect(handle).toHaveAttribute('role','separator');
 const renderedWidth=async()=>String(Math.round(await width(column)));
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 const ordered=await codes(table).allTextContents();
 const initial=await width(column);
 const cell=await handle.boundingBox();
 expect(cell).not.toBeNull();
 const {x,y,width:w,height:h}=cell!;
 await page.mouse.move(x+w/2,y+h/2);
 await page.mouse.down();
 await page.mouse.move(x+w/2+64,y+h/2,{steps:8});
 await page.mouse.up();
 await expect.poll(()=>width(column)).toBeGreaterThan(initial+24);
 const chosen=await width(column);
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 await expect(codes(table)).toHaveText(ordered);
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','ascending');

 await page.reload();await openRoutes(page);
 await expect.poll(()=>width(column)).toBeCloseTo(chosen,0);
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 await page.setViewportSize({width:390,height:844});
 await expect(handle).toBeHidden();
 await expect(page.locator('[data-pn-column-menu]')).toBeHidden();
 const mobileColumn=table.locator('thead th').nth(1);
 const mobile=await width(mobileColumn);
 expect(mobile).not.toBeCloseTo(chosen,0);

 await page.setViewportSize({width:2048,height:1143});
 await expect(handle).toBeVisible();
 await expect.poll(()=>width(column)).toBeCloseTo(chosen,0);
 const menu=page.locator('[data-pn-column-menu]');
 const manage=page.getByRole('button',{name:'จัดการ',exact:true}).filter({visible:true}).first();
 expect(await menu.evaluate((node,button)=>Boolean(node.compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING),await manage.elementHandle())).toBe(true);
 await menu.getByLabel('ตั้งค่าความกว้างคอลัมน์',{exact:true}).click();
 await menu.locator('[data-pn-column-reset]').click();
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 await expect(menu.locator('[data-pn-column-reset]')).toBeDisabled();
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 await handle.press('ArrowRight');
 await expect.poll(()=>width(column)).toBeCloseTo(initial+8,0);
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 await handle.press('ArrowLeft');
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 await expect(handle).toHaveAttribute('aria-valuenow',await renderedWidth());
 await page.reload();await openRoutes(page);
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 expect(unexpected).toEqual([]);
});

const sectionTable=(page:Page)=>page.locator('table[data-table-owner="highways-sections"]');
const sectionCodes=(table:Locator)=>table.locator('tbody tr td:nth-child(2) strong');
async function openSections(page:Page) {
 await page.locator('[data-hw-tab="sections"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 await expect(sectionCodes(sectionTable(page)).first()).toBeVisible();
}
async function dragColumn(page:Page,handle:Locator,delta:number){
 const cell=await handle.boundingBox();
 expect(cell).not.toBeNull();
 const {x,y,width:w,height:h}=cell!;
 await page.mouse.move(x+w/2,y+h/2);
 await page.mouse.down();
 await page.mouse.move(x+w/2+delta,y+h/2,{steps:8});
 await page.mouse.up();
}
test('Control Sections sorts all filtered pages, keeps missing values last and preserves CSV order',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);await page.goto('/highways');await openSections(page);
 const table=sectionTable(page);
 const namedtable= table.getByRole('columnheader',{name:'ทางหลวงหมายเลข',exact:true});
 await expect(namedtable.getByRole('button',{name:'เรียงตามทางหลวงหมายเลข',exact:true})).toHaveCount(1);
 const filters=page.getByRole('region',{name:'ตัวกรองทะเบียนตอนควบคุม'});
 const toggle=filters.getByRole('button',{name:'ตัวกรอง',exact:true});
 if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 const trigger=filters.locator('#hw-sections-route-choice-trigger');
 await trigger.click({timeout:6000});
 const popup=page.locator('#hw-sections-route-choice-popup');
 await popup.getByRole('option',{name:/0002/}).click({timeout:6000});
 await expect(sectionCodes(table)).toHaveText(Array.from({length:10},(_,i)=>String(i+1).padStart(4,'0')));
 await page.locator('[data-hw-page="sections:2"]').click();
 await expect(sectionCodes(table)).toHaveText(['0011','0012']);
 await sorter(table,'kmStartM').press('Enter');
 await expect(header(table,'kmStartM')).toHaveAttribute('aria-sort','ascending');
 await expect(sorter(table,'kmStartM')).toBeFocused();
 await expect(sectionCodes(table).first()).toHaveText('0001');
 await sorter(table,'kmStartM').press('Enter');
 await expect(sectionCodes(table).first()).toHaveText('0012');
 await expect(table.locator('th[aria-sort=descending]')).toHaveCount(1);
 const lane=sorter(table,'twoLaneKm');
 await lane.click();
 await expect(sectionCodes(table).first()).toHaveText('0002');
 await expect(sectionCodes(table).nth(2)).toHaveText('0001'); // Single-lane-only is unreported, not zero.
 await expect(table.locator('tbody tr td:nth-child(6)').last()).toContainText('ไม่ระบุ');
 await lane.click();
 await expect(sectionCodes(table).first()).toHaveText('0003');
 await expect(table.locator('[data-section-two-lane-distance] strong').first()).toHaveText('1.500');
 await expect(table.locator('tbody tr td:nth-child(6)').first()).toContainText('ข้อมูลไม่ครบ');
 await expect(sectionCodes(table).nth(2)).toHaveText('0001');
 await expect(table.locator('tbody tr td:nth-child(6)').last()).toContainText('ไม่ระบุ');
 await sorter(table,'depotName').click();
 await expect(table.locator('tbody tr td:nth-child(7)').first()).toHaveText('กล้วย');
 await expect(table.locator('tbody tr td:nth-child(7)').last()).toHaveText('ยังไม่ระบุ');
 await sorter(table,'depotName').click();
 await expect(table.locator('tbody tr td:nth-child(7)').first()).toHaveText('มะลิ');
 await expect(table.locator('tbody tr td:nth-child(7)').last()).toHaveText('ยังไม่ระบุ');
 await expect(sorter(table,'actions')).toHaveCount(0);
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^ส่งออก$/}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-hw-export=registry-csv]').click()]);
 const csv=await readFile((await download.path())!,'utf8');
 const data=tokenizeCsv(csv).rows.slice(1);
 expect(data.map(row=>row.slice(0,2))).toEqual(Array.from({length:12},(_,i)=>['0002',String(i+1).padStart(4,'0')]));
 expect(unexpected).toEqual([]);
});
test('Control Sections persists and resets desktop widths independently from Route Registry',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page);await page.goto('/highways');await openRoutes(page);
 const routeCol=header(routeTable(page),'routeCode');
 await dragColumn(page,resize(routeTable(page),'routeCode'),50);
 const routeWidth=await width(routeCol);
 await openSections(page);
 const table=sectionTable(page),column=header(table,'routeCode'),handle=resize(table,'routeCode');
 const initial=await width(column);
 await sorter(table,'routeCode').click();
 const ordered=await sectionCodes(table).allTextContents();
 await dragColumn(page,handle,63);
 await expect.poll(()=>width(column)).toBeGreaterThan(initial+20);
 const changed=await width(column);
 await expect(header(table,'routeCode')).toHaveAttribute('aria-sort','ascending');
 await expect(sectionCodes(table)).toHaveText(ordered);
 await page.reload();await openSections(page);
 await expect.poll(()=>width(column)).toBeCloseTo(changed,0);
 await expect.poll(async()=>Number(await handle.getAttribute('aria-valuenow'))).toBe(Math.round(changed));
 await page.setViewportSize({width:390,height:844});
 await expect(handle).toBeHidden();
 await expect(page.locator('[data-pn-column-menu]')).toBeHidden();
 await page.setViewportSize({width:2048,height:1143});
 await expect(handle).toBeVisible();
 await expect.poll(()=>width(column)).toBeCloseTo(changed,0);
 const menu=page.locator('[data-pn-column-menu]');
 const manage=page.getByRole('button',{name:'จัดการ',exact:true}).filter({visible:true}).first();
 expect(await menu.evaluate((node,button)=>Boolean(node.compareDocumentPosition(button)&Node.DOCUMENT_POSITION_FOLLOWING),await manage.elementHandle())).toBe(true);
 await menu.getByLabel('ตั้งค่าความกว้างคอลัมน์',{exact:true}).click();
 await menu.locator('[data-pn-column-reset]').click();
 await expect.poll(()=>width(column)).toBeCloseTo(initial,0);
 await openRoutes(page);
 await expect.poll(()=>width(routeCol)).toBeCloseTo(routeWidth,0);
 expect(unexpected).toEqual([]);
});

type Ledger='pavement'|'row';
const ledgerTable=(page:Page,owner:Ledger)=>page.locator('table[data-table-owner="highways-'+owner+'"]');
async function openLedger(page:Page,owner:Ledger) {
 await page.locator('[data-hw-tab="'+owner+'"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 await expect(ledgerTable(page,owner).locator('tbody [data-hw-select-'+owner+']').first()).toBeVisible();
}
const ledgerIds=(table:Locator,owner:Ledger)=>table.locator('[data-hw-select-'+owner+']').evaluateAll((rows,name)=>rows.map(r=>r.getAttribute('data-hw-select-'+name)),owner);
async function ledgerDownload(page:Page,owner:Ledger,format:'csv'|'geojson'){
 const menu=page.locator('.hw-transfer-menu').filter({has:page.locator('[data-hw-export="'+owner+'-'+format+'"]')});
 await menu.locator('summary').click();
 const [d]=await Promise.all([page.waitForEvent('download'),menu.locator('[data-hw-export="'+owner+'-'+format+'"]').click()]);
 return readFile((await d.path())!,'utf8');
}
test('Ledger sort preserves CSV, Pavement GeoJSON and ROW map-only GIS',async({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 const unexpected=await fixture(page,true);await page.goto('/highways');await openLedger(page,'pavement');
 const pav=ledgerTable(page,'pavement');
 const namedpav= pav.getByRole('columnheader',{name:'ช่องจราจร',exact:true});
 await expect(namedpav.getByRole('button',{name:'เรียงตามช่องจราจร',exact:true})).toHaveCount(1);
 await expect(pav.locator('thead [data-pn-sort-column]')).toHaveCount(5);
 expect((await ledgerIds(pav,'pavement'))[0]).toBe('qa-pav-0');
 const originalPav=await ledgerDownload(page,'pavement','csv'), originalPavGeo=await ledgerDownload(page,'pavement','geojson');
 const pavCsv=tokenizeCsv(originalPav).rows;
 expect(pavCsv).toHaveLength(13);
 expect(JSON.parse(originalPavGeo).features).toHaveLength(12);
 await page.locator('[data-hw-page="pavement:2"]').click();
 expect(await ledgerIds(pav,'pavement')).toHaveLength(2);
 await sorter(pav,'laneTotal').press('Enter');
 await expect(sorter(pav,'laneTotal')).toBeFocused();expect(await ledgerIds(pav,'pavement')).toHaveLength(10);
 await sorter(pav,'laneTotal').press('Enter');
 expect((await ledgerIds(pav,'pavement'))[0]).toBe('qa-pav-11');
 await sorter(pav,'laneSurfaces').click();expect((await ledgerIds(pav,'pavement'))[0]).toBe('qa-pav-0');
 await sorter(pav,'laneSurfaces').click();expect((await ledgerIds(pav,'pavement'))[0]).toBe('qa-pav-11');
 await sorter(pav,'area').click();expect((await ledgerIds(pav,'pavement'))[0]).toBe('qa-pav-1');
 expect(await ledgerDownload(page,'pavement','csv')).toBe(originalPav);
 expect(await ledgerDownload(page,'pavement','geojson')).toBe(originalPavGeo);
 await openLedger(page,'row');
 const row=ledgerTable(page,'row');
 const namedrow= row.getByRole('columnheader',{name:'ความกว้างเขตทางทั้งหมด',exact:true});
 await expect(namedrow.getByRole('button',{name:'เรียงตามความกว้างเขตทางทั้งหมด',exact:true})).toHaveCount(1);
 await expect(row.locator('thead [data-pn-sort-column]')).toHaveCount(3);
 const originalRow=await ledgerDownload(page,'row','csv');
 expect(tokenizeCsv(originalRow).rows).toHaveLength(5);
 await expect(page.locator('[data-hw-export="row-geojson"]')).toHaveCount(0);
 await sorter(row,'totalRowWidthM').press('Enter');
 expect(await ledgerIds(row,'row')).toEqual(['qa-row-zero','qa-row-narrow','qa-row-wide','qa-row-unknown']);
 await sorter(row,'totalRowWidthM').press('Enter');
 expect(await ledgerIds(row,'row')).toEqual(['qa-row-wide','qa-row-narrow','qa-row-zero','qa-row-unknown']);
 await sorter(row,'kmStartM').click();
 expect(await ledgerIds(row,'row')).toEqual(['qa-row-zero','qa-row-narrow','qa-row-wide','qa-row-unknown']);
 await sorter(row,'kmStartM').click();
 expect(await ledgerIds(row,'row')).toEqual(['qa-row-unknown','qa-row-wide','qa-row-narrow','qa-row-zero']);
 expect(await ledgerDownload(page,'row','csv')).toBe(originalRow);
 await expect(page.locator('[data-hw-export="row-geojson"]')).toHaveCount(0);
 expect(unexpected).toEqual([]);
});
test('All four Highway table widths stay independent and keep Manage usable',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const unexpected=await fixture(page,true);await page.goto('/highways');
 const owners=[
  {name:'routes',open:openRoutes,table:routeTable,key:'routeCode'},
  {name:'sections',open:openSections,table:sectionTable,key:'routeCode'},
  {name:'pavement',open:(page:Page)=>openLedger(page,'pavement'),table:(page:Page)=>ledgerTable(page,'pavement'),key:'routeSection'},
  {name:'row',open:(page:Page)=>openLedger(page,'row'),table:(page:Page)=>ledgerTable(page,'row'),key:'routeSection'}
 ];
 if(info.project.name==='mobile-390'){
  for(const owner of owners){
   await owner.open(page);
   const table=owner.table(page);
   await expect(resize(table,owner.key)).toBeHidden();
   await expect(page.locator('[data-pn-column-menu]')).toBeHidden();
  }
  expect(unexpected).toEqual([]);
  return;
 }
 const initial=new Map<string,number>(),saved=new Map<string,number>();
 for(const owner of owners){
  await owner.open(page);
  const table=owner.table(page),column=header(table,owner.key);
  const before=await width(column);initial.set(owner.name,before);
  await dragColumn(page,resize(table,owner.key),55);
  await expect.poll(()=>width(column)).toBeGreaterThan(before+18);
  saved.set(owner.name,await width(column));
  const menu=page.locator('[data-pn-column-menu]'),manage=page.getByRole('button',{name:'จัดการ',exact:true}).filter({visible:true}).first();
  expect(await menu.evaluate((node,button)=>node.nextElementSibling===button,await manage.elementHandle())).toBe(true);
  const columns=menu.getByLabel('ตั้งค่าความกว้างคอลัมน์',{exact:true});
  await expect(columns).toBeVisible();await expect(columns).toHaveText('');
  await expect(columns).toHaveAttribute('title','ตั้งค่าความกว้างคอลัมน์');
  await expect(columns.locator('svg[aria-hidden=true]')).toHaveCount(1);
  await manage.click();
  await expect(table.locator('tbody .row-actions').first()).toBeVisible();
  await expect.poll(()=>width(column)).toBeCloseTo(saved.get(owner.name)!,0);
  await manage.click();
 }
 await page.reload();
 for(const owner of owners){
  await owner.open(page);
  const table=owner.table(page);
  await expect.poll(()=>width(header(table,owner.key))).toBeCloseTo(saved.get(owner.name)!,0);
  const menu=page.locator('[data-pn-column-menu]'),handle=resize(table,owner.key);
  if(owner.name==='pavement'||owner.name==='row'){
   await page.setViewportSize({width:390,height:844});await expect(handle).toBeHidden();await expect(menu).toBeHidden();
   await page.setViewportSize({width:2048,height:1143});await expect(handle).toBeVisible();
  }
  await menu.getByLabel('ตั้งค่าความกว้างคอลัมน์',{exact:true}).click();
  await menu.locator('[data-pn-column-reset]').click();
  await expect.poll(()=>width(header(table,owner.key))).toBeCloseTo(initial.get(owner.name)!,0);
 }
 const preferences=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('pn-weekly-column-widths-v1:highways-')));
 expect(preferences).toEqual([]);
 expect(unexpected).toEqual([]);
});

test('Highway saved narrow widths keep every action within its matching header and cell',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const unexpected=await fixture(page,true);
 await page.goto('/highways');
 const owners=[
  {name:'routes',open:openRoutes,table:routeTable,key:'routeCode'},
  {name:'sections',open:openSections,table:sectionTable,key:'routeCode'},
  {name:'pavement',open:(p:Page)=>openLedger(p,'pavement'),table:(p:Page)=>ledgerTable(p,'pavement'),key:'routeSection'},
  {name:'row',open:(p:Page)=>openLedger(p,'row'),table:(p:Page)=>ledgerTable(p,'row'),key:'routeSection'}
 ];
 for(const owner of owners){
  await owner.open(page);
  const t=owner.table(page);
  await expect(t.locator('tbody tr').first()).toBeVisible();
  const handle=resize(t,owner.key);
  if(info.project.name==='mobile-390'){await expect(handle).toBeHidden();continue;}
  await t.evaluate(t=>{
   const widths=Object.fromEntries([...t.querySelectorAll<HTMLElement>('thead th[data-pn-sort-column]')].map(h=>[h.dataset.pnSortColumn,h.classList.contains('num')?132:h.dataset.pnSortColumn==='status'?124:96]));
   localStorage.setItem('pn-weekly-column-widths-v1:'+(t as HTMLTableElement).dataset.tableOwner,JSON.stringify(widths));
  });
 }
 if(info.project.name==='mobile-390'){expect(unexpected).toEqual([]);return;}
 await page.reload();
 const evidence=[];
 const check=async (owner:typeof owners[number],phase:string)=>{
  await owner.open(page);const t=owner.table(page);
  await expect(t).toHaveAttribute('data-pn-width-locked','');
  const manage=page.getByRole('button',{name:'จัดการ',exact:true}).filter({visible:true}).first();
  await manage.click();
  const th=t.locator('thead th.management-column'),td=t.locator('tbody td.management-column').first();
  await expect(th).toBeVisible();await expect(td.locator('.row-actions > button').first()).toBeVisible();await page.evaluate(()=>document.fonts.ready);
  const dims=await t.evaluate(t=>{
   const head=t.querySelector('thead th.management-column')!.getBoundingClientRect(),cell=t.querySelector('tbody td.management-column')!,body=cell.getBoundingClientRect();
   const children=[...cell.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect());
   return {headLeft:head.left,headRight:head.right,cellLeft:body.left,cellRight:body.right,buttonsRight:Math.max(...children.map(b=>b.right)),buttonsLeft:Math.min(...children.map(b=>b.left)),spreadY:Math.max(...children.map(b=>b.top+b.height/2))-Math.min(...children.map(b=>b.top+b.height/2)),buttonsTop:Math.min(...children.map(b=>b.top)),buttonsBottom:Math.max(...children.map(b=>b.bottom)),cellTop:body.top,cellBottom:body.bottom,count:children.length};
  });
  evidence.push({name:owner.name,phase,...dims});
  if(phase==='saved')await dragColumn(page,resize(t,owner.key),54);
  else await manage.click();
 };
 for(const owner of owners)await check(owner,'saved');
 await page.reload();
 for(const owner of owners)await check(owner,'reopened');
 console.log('WIDTH-EVIDENCE '+JSON.stringify(evidence));
 for(const g of evidence){
  const message=g.name+' '+g.phase;
  expect(Math.abs(g.headLeft-g.cellLeft),message).toBeLessThanOrEqual(1);
  expect(Math.abs(g.headRight-g.cellRight),message).toBeLessThanOrEqual(1);
  expect(g.buttonsRight,message).toBeLessThanOrEqual(g.cellRight+1);
  expect(g.buttonsLeft,message).toBeGreaterThanOrEqual(g.cellLeft-1);
  expect(g.buttonsTop,message).toBeGreaterThanOrEqual(g.cellTop-1);
  expect(g.buttonsBottom,message).toBeLessThanOrEqual(g.cellBottom+1);
  expect(g.spreadY,message).toBeLessThanOrEqual(1);
  expect(g.count,message).toBe(({routes:4,sections:6,pavement:5,row:6})[g.name]);
 }
 expect(unexpected).toEqual([]);
});
