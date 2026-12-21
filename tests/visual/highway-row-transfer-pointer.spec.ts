import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Fixture',km_start_m:10000,km_end_m:12000,
 km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.018,6.8]]},is_active:true};
const row={id:'qa-row',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
 row_width_left_m:20,row_width_right_m:20,legal_reference:'QA fixture',geometry:{type:'LineString',coordinates:[[101.14,6.8],[101.145,6.801]]},is_active:true};

for(const narrow of [false,true])test('ROW transfer panel has full pointer targets'+(narrow?' at 320px':''),async({page,hasTouch,browserName})=>{
 test.skip(narrow&&page.viewportSize()!.width!==390,'320px runs only in the phone project');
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
 const before=await layout();
 await act(summary);
 expect(await layout()).toEqual(before);
 const items=menu.locator('.file-menu-items > button:not(:disabled)');
 await expect(items).toHaveCount(3);
 const facts=async()=>items.evaluateAll(elements=>elements.map(e=>{
  const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {kind:e.getAttribute('data-hw-go-import')??e.getAttribute('data-hw-export')??e.getAttribute('data-hw-gis-export'),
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
  expect.objectContaining({kind:'row-csv',ownHit:true}),
  expect.objectContaining({kind:'row',ownHit:true})
 ]);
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
 await act(summary);await reveal();
 await expect.poll(async()=> (await facts()).find(x=>x.kind==='row-csv')?.ownHit).toBe(true);
 const [csv]=await Promise.all([page.waitForEvent('download'),act(menu.locator('[data-hw-export=row-csv]'))]);
 expect(csv.suggestedFilename()).toMatch(/\.csv$/i);
 await csv.delete();
 await expect(menu).not.toHaveAttribute('open','');
 await act(summary);await reveal();
 await expect.poll(async()=> (await facts()).find(x=>x.kind==='row')?.ownHit).toBe(true);
 await act(menu.locator('[data-hw-gis-export=row]'));
 const gis=page.locator('[data-hw-gis-preview]');
 await expect(gis).toBeVisible();
 await expect(gis.locator('[data-hw-gis-format]')).toHaveValue('geojson');
 const [geojson]=await Promise.all([page.waitForEvent('download'),act(gis.locator('[data-hw-gis-download]'))]);
 expect(geojson.suggestedFilename()).toMatch(/\.geojson$/i);
 await geojson.delete();
 await act(gis.locator('[data-modal-cancel]'));
 await expect(menu).not.toHaveAttribute('open','');
 await summary.press('Enter');
 await menu.locator('[data-hw-go-import=row_csv]').press('Enter');
 await expect(dialog.locator('#hw-import-file')).toBeVisible();
 await dialog.locator('[data-hw-close-import-dialog]').press('Enter');
 expect(unexpected).toEqual([]);
});
