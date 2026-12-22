import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Fixture',km_start_m:10000,km_end_m:12000,
 km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.018,6.8]]},is_active:true};
const row={id:'qa-row',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
 row_width_left_m:20,row_width_right_m:20,legal_reference:'QA fixture',is_active:true};

test('ROW section search is read-only and restore focus after a committed filter',async({page,hasTouch},info)=>{
 page.setDefaultTimeout(10000);
 const otherSection={...section,id:'qa-sec-2',section_code:'0202',section_name:'Fixture second section'};
 const otherRow={...row,id:'qa-row-2',section_id:otherSection.id,side:'right'};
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
  if(rpc==='pn2_highway_list_segments'&&request.postDataJSON().requested_kind==='row')return route.fulfill({json:{kind:'row',section_id:null,segments:[row,otherRow]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  unexpected.push(rpc);return route.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const filter=page.getByRole('region',{name:'ตัวกรองเขตทาง'});
 const sectionTrigger=filter.locator('#hw-row-section-choice-trigger'), search=filter.locator('#hw-row-section-choice-search');
 const press=async(control:typeof sectionTrigger)=>{if(hasTouch)await control.tap();else await control.click();};
 const phone=page.viewportSize()!.width<=600;
 await filter.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
 await expect(sectionTrigger).toBeVisible();
 const primary=page.locator('[data-hw-select-row="qa-row"]'),secondary=page.locator('[data-hw-select-row="qa-row-2"]');
 await expect(primary).toBeVisible();await expect(secondary).toBeVisible();
 await page.evaluate(()=>{
  document.addEventListener('change',e=>{if((e.target as Element).matches('#hw-row-section'))document.documentElement.dataset.rowChanges=String(Number(document.documentElement.dataset.rowChanges||0)+1);},true);
 });
 const nativeSection=page.locator('#hw-row-section');
 await expect(nativeSection).toBeHidden();await expect(filter.locator('#hw-row-side,#hw-row-side-choice-trigger')).toHaveCount(0);
 await press(sectionTrigger);
 const popup=filter.locator('#hw-row-section-choice-popup');
 if(phone){await expect(popup).toBeFocused();await expect(search).not.toBeFocused();await search.tap();}
 await expect(search).toBeFocused();
 await search.fill('0202');
 await expect(nativeSection).toHaveValue('');await expect(primary).toBeVisible();await expect(secondary).toBeVisible();
 await press(popup.getByRole('button',{name:'ล้างคำค้น'}));
 await expect(search).toHaveValue('');await expect(search).toBeFocused();
 await search.press('Escape');await expect(sectionTrigger).toBeFocused();
 await expect(page.locator('html')).not.toHaveAttribute('data-row-changes');
 const commit=async(query:string,trigger:typeof sectionTrigger,prefix:string,option:RegExp)=>{
  await press(trigger);
  await filter.locator('#hw-row-'+prefix+'-choice-search').fill(query);
  await press(filter.locator('#hw-row-'+prefix+'-choice-list').getByRole('option',{name:option}));
  await expect(trigger).toBeFocused();
  await expect(page.locator('#hw-row-width-min')).not.toBeFocused();
 };
 await commit('0202',sectionTrigger,'section',/0202/);
 await expect(nativeSection).toHaveValue(otherSection.id);
 await expect(nativeSection.locator('option:checked')).toHaveText(/0202/);
 await expect(secondary).toBeVisible();await expect(primary).toHaveCount(0);
 await commit('ทั้งหมด',sectionTrigger,'section',/^ตอนควบคุม \(ทั้งหมด\)$/);
 await expect(nativeSection).toHaveValue('');
 await expect(primary).toBeVisible();await expect(secondary).toBeVisible();
 if(info.project.name==='mobile-390'){
  const identity=primary.locator('td[data-label="สายทาง / ตอน"]'),width=primary.locator('td[data-label="ความกว้างเขตทางทั้งหมด"]');
  await expect(identity).toHaveCount(1);await expect(width).toHaveCount(1);await expect(width).toBeVisible();
  await expect(width).toContainText(/40(?:\.0+)?/);
  expect(await width.evaluate(el=>el.previousElementSibling?.getAttribute('data-label'))).toBe('สายทาง / ตอน');
 }else{
  await expect(page.getByRole('columnheader',{name:'ความกว้างเขตทางทั้งหมด'})).toHaveCount(1);
 }
 await expect(primary).toContainText(/ซ้าย.*ขวา/);
 await expect(page.locator('html')).toHaveAttribute('data-row-changes','2');
 expect(unexpected).toEqual([]);
});
