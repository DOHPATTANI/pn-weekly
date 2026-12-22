import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'นาจวก - ดอนยาง',km_start_m:10000,km_end_m:12000,
 km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.018,6.8]]},is_active:true};
const row={id:'qa-row',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
 row_width_left_m:20,row_width_right_m:20,legal_reference:'QA fixture',is_active:true};

for(const narrow of [false,true])for(const mode of ['light','dark'])test('ROW transfer panel has full pointer targets in '+mode+(narrow?' at 320px':''),async({page,hasTouch,browserName})=>{
 test.skip(narrow&&page.viewportSize()!.width!==390,'320px runs only in the phone project');
 await page.addInitScript(value=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:value,motion:false})),mode);
 const otherSection={...section,id:'qa-sec-2',section_code:'0202'};
 const unexpected:string[]=[];
 await page.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[road],sections:[section,otherSection],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments'&&request.postDataJSON().requested_kind==='row')return route.fulfill({json:{kind:'row',section_id:null,segments:Array.from({length:50},(_,i)=>({...row,id:'qa-row-'+i}))}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  unexpected.push(rpc);return route.abort();
 });
 if(!hasTouch)await page.setViewportSize({width:1353,height:900});
 if(narrow)await page.setViewportSize({width:320,height:844});
 // Tablet still taps, but the compact visual layout is a <=640px breakpoint.
 const phoneLayout=page.viewportSize()!.width<=640;
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const menu=page.locator('.hw-transfer-menu--anchored');
 const summary=menu.locator('summary');
 const act=(e:typeof summary)=>hasTouch?e.tap():e.click();
 const layout=()=>page.evaluate(()=>({
  viewport:document.documentElement.clientWidth,
  scrollWidth:document.documentElement.scrollWidth,
  relative:['.hw-filter-bar[aria-label="ตัวกรองเขตทาง"]','.hw-table-management-toolbar','#hw-row-map-pane','[data-hw-add-row-entry]'].map(selector=>{
   const e=document.querySelector(selector),r=e?.getBoundingClientRect(),b=document.querySelector('[data-hw-row-layout]')?.getBoundingClientRect();
   return r&&b&&(r.width||r.height)?[r.x-b.x,r.y-b.y,r.width,r.height]:null;
  })
 }));
 await expect(summary).toBeVisible();
 await expect(page.locator('[data-hw-add-row-entry]')).toBeVisible();
 await page.evaluate(()=>document.fonts.ready);
 const report=page.locator('[data-hw-action=row-report]');
 const add=page.locator('[data-hw-add-row-entry]');
 const firstRow=page.locator('[data-hw-select-row]').first();
 const firstTitle=firstRow.locator('td:has(.hw-row-route-key)');
 await expect(firstTitle.locator('.hw-row-route-key')).toHaveText('ทล. 0042 0201');
 const manage=page.locator('.selection-toolbar[data-selection-for="highway:row"] [data-selection-mode]');
 await manage.click();
 const checkbox=firstRow.locator('input[data-row-selector]');
 await expect(checkbox).toBeVisible();
 const focusBefore=await firstRow.getAttribute('aria-selected');
 await checkbox.check();await expect(checkbox).toBeChecked();
 await expect(firstRow).toHaveAttribute('aria-selected',focusBefore!);
 await expect(menu).not.toHaveAttribute('open','');
 await checkbox.uncheck();await manage.click();
 const coverage=page.locator('.hw-kpi-grid .v282-kpi').filter({hasText:'แนวเส้นแผนที่เขตทาง'});
 await expect(coverage.locator('.v')).toContainText('/');
 await expect(coverage.locator('.s')).toHaveCount(0);
 if(phoneLayout){
  await expect(firstTitle.locator('.hw-row-route-key')).toHaveCSS('white-space','nowrap');
  await expect(firstTitle.locator('.hw-row-route-phone')).toHaveText('ตอน นาจวก-ดอนยาง');
  await expect(firstTitle.locator('.hw-row-route-phone')).toBeVisible();
  await expect(firstTitle.locator('.hw-row-route-desktop')).toBeHidden();
  await expect(page.locator('.hw-table-management-toolbar')).toHaveCSS('padding-left','8px');
  const row=[await report.boundingBox(),await summary.boundingBox(),await add.boundingBox()];
  for(const target of row){
   expect(Math.abs(target!.y-row[0]!.y)).toBeLessThanOrEqual(1);
   expect(Math.abs(target!.width-row[0]!.width)).toBeLessThanOrEqual(1);
   expect(target!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(report).toHaveAttribute('aria-label','พิมพ์ / รายงาน');
  await expect(add).toHaveAttribute('aria-label','เพิ่มบัญชีเขตทาง');
 }else{
  await expect(firstTitle.locator('.hw-row-route-desktop')).toHaveText('นาจวก - ดอนยาง');
  await expect(firstTitle.locator('.hw-row-route-desktop')).toBeVisible();
  await expect(firstTitle.locator('.hw-row-route-key')).toBeVisible();
  await expect(firstTitle.locator('.hw-row-route-phone')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 }
 const before=await layout();
 await act(summary);
 expect(await layout()).toEqual(before);
 const items=menu.locator('.file-menu-items > button:not(:disabled)');
 await expect(items).toHaveCount(2);
 const facts=async()=>items.evaluateAll(elements=>elements.map(e=>{
  const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {kind:e.getAttribute('data-hw-go-import')??e.getAttribute('data-hw-export'),
   ownHit:p===e||e.contains(p),hit:p?.className};
 }));
 const panel=menu.locator('.file-menu-items');
 // Native page scrolling may be needed to expose the lowest choice above the fixed phone dock.
 // Move outside the menu so this cannot scroll away any internal horizontal clipping.
 const reveal=async()=>{
  if((await facts()).every(x=>x.ownHit))return;
  if(browserName==='webkit'&&hasTouch){
   // Playwright mobile WebKit cannot inject a mouse wheel; use native ArrowDown scrolling.
   await summary.focus();
   for(let i=0;i<5;i++)await page.keyboard.press('ArrowDown');
  }else{
   const {width,height}=page.viewportSize()!;
   await page.mouse.move(width-6,Math.floor(height/2));
   await page.mouse.wheel(0,180);
  }
 };
 await reveal();
 await expect.poll(facts).toEqual([
  expect.objectContaining({kind:'row_csv',ownHit:true}),
  expect.objectContaining({kind:'row-csv',ownHit:true})
 ]);
 expect(await add.evaluate(e=>{
  const r=e.getBoundingClientRect(), p=document.querySelector('.hw-transfer-menu--anchored > .file-menu-items')!.getBoundingClientRect();
  return p.bottom<=r.top||p.top>=r.bottom||p.right<=r.left||p.left>=r.right;
 })).toBe(true);
 const bounds=await panel.evaluate(x=>{
  const b=x.getBoundingClientRect();
  return {left:b.left,right:b.right,viewport:document.documentElement.clientWidth,overflow:x.scrollWidth-x.clientWidth,scrollX:x.scrollLeft,contained:[...x.querySelectorAll('button')].every(e=>{
   const r=e.getBoundingClientRect();return r.left>=b.left&&r.right<=b.right;
  })};
 });
 expect(bounds.left).toBeGreaterThanOrEqual(0);
 expect(bounds.right).toBeLessThanOrEqual(bounds.viewport);
 expect(bounds.overflow).toBeLessThanOrEqual(1);
 expect(bounds.scrollX).toBe(0);
 expect(bounds.contained).toBe(true);
 await act(menu.locator('[data-hw-go-import=row_csv]'));
 const dialog=page.locator('[data-hw-import-dialog][open]');
 await expect(dialog.locator('#hw-import-file')).toBeVisible();
 await act(dialog.locator('[data-hw-close-import-dialog]'));
 for(const [kind,extension] of [['row-csv',/\.csv$/i]] as const){
  await act(summary);await reveal();
  await expect.poll(async()=> (await facts()).find(x=>x.kind===kind)?.ownHit).toBe(true);
  const [download]=await Promise.all([page.waitForEvent('download'),act(menu.locator('[data-hw-export='+kind+']'))]);
  expect(download.suggestedFilename()).toMatch(extension);
  await download.delete();
  await expect(menu).not.toHaveAttribute('open','');
 }
 await summary.press('Enter');
 await menu.locator('[data-hw-go-import=row_csv]').press('Enter');
 await expect(dialog.locator('#hw-import-file')).toBeVisible();
 await dialog.locator('[data-hw-close-import-dialog]').press('Enter');
 await act(report);
 const modal=page.locator('#modal[open]');
 await expect(modal.locator('#hw-row-report-template option[value=general]')).toHaveText('มาตรฐาน');
 const shortcuts=modal.locator('.hw-report-actions button');
 await expect(shortcuts).toHaveCount(3);
 if(phoneLayout){
  const actions=await shortcuts.evaluateAll(items=>items.map(e=>{
   const r=e.getBoundingClientRect();
   return {y:r.y,width:r.width,height:r.height,short:getComputedStyle(e,'::after').content};
  }));
  expect(actions.map(e=>e.short)).toEqual(['"Excel"','"PDF"','"ภาพ"']);
  for(const a of actions){
   expect(Math.abs(a.y-actions[0].y)).toBeLessThanOrEqual(1);
   expect(Math.abs(a.width-actions[0].width)).toBeLessThanOrEqual(1);
   expect(Math.abs(a.height-actions[0].height)).toBeLessThanOrEqual(1);
   expect(a.height).toBeGreaterThanOrEqual(44);
  }
 }else{
  const labels=shortcuts.locator('[data-action-label]');
  await expect(labels).toHaveText(['ดาวน์โหลด Excel','พิมพ์ / บันทึก PDF','ดาวน์โหลดภาพ']);
  for(const label of await labels.all())await expect(label).toBeVisible();
 }
 await modal.locator('#hw-row-report-template').selectOption('roadnet');
 await expect(modal.locator('#hw-row-report-print')).toBeEnabled();
 await expect(modal.locator('#hw-row-report-image')).toBeEnabled();
 await expect(modal.locator('#hw-row-report-xlsx')).toBeEnabled();
 expect(unexpected).toEqual([]);
});
