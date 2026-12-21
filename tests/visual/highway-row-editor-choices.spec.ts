import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-road',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'Fixture',km_start_m:10000,km_end_m:12000,
 km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[[101,6.8],[101.018,6.8]]},is_active:true};
const row={id:'qa-row',section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
 row_width_left_m:20,row_width_right_m:20,legal_reference:'QA fixture',is_active:true};


for(const variant of ['add','edit'] as const)test('ROW '+variant+' keeps canonical draft and invalidates only an actual edit',async({page,hasTouch})=>{
 page.setDefaultTimeout(10000);
 const otherRoad={...road,id:'qa-road-2',route_code:'0043'};
 const otherSection={...section,id:'qa-sec-2',route_id:otherRoad.id,section_code:'0202',section_name:'Second fixture'};
 const unexpected:string[]=[];
 const writes:Record<string,unknown>[]=[];
 let insertOnlyReady=false;
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(rpc))return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[road,otherRoad],sections:[section,otherSection],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_list_segments'&&req.postDataJSON().requested_kind==='row')return route.fulfill({json:{kind:'row',section_id:null,row_ledger_columns_v2:true,row_ledger_insert_only_v1:insertOnlyReady,row_decimal_station_v1:insertOnlyReady,segments:[{...row,row_width_m:40}]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_upsert_row_segment'){
   writes.push(req.postDataJSON().payload);
   const {section_id,km_start_m,km_end_m}=req.postDataJSON().payload;
   return route.fulfill({json:{segment:{id:'new-row',section_id,km_start_m,km_end_m},updated:false}});
  }
  unexpected.push(rpc);return route.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const record=page.locator('[data-hw-select-row="qa-row"]');
 await expect(record).toBeVisible();
 const form=page.locator(variant==='add'?'#pn-csv-form':'#pn-manual-form');
 const modal=page.locator('#modal[open]');
 const press=async(locator:ReturnType<typeof page.locator>)=>{if(hasTouch)await locator.tap();else await locator.click();};
 const popup=(key:string)=>form.locator('#hw-row-'+variant+'-'+key+'-popup');
 const trigger=(key:string)=>form.locator('#hw-row-'+variant+'-'+key+'-trigger');
 const choose=async(key:string,label:RegExp)=>{
  await press(trigger(key));
  const pop=popup(key);
  if(page.viewportSize()!.width<=600){
   await expect(pop).toBeFocused();
   await expect(pop.getByRole('combobox')).not.toBeFocused();
  }
  await press(pop.getByRole('option',{name:label}));
  await expect(trigger(key)).toBeFocused();
  await expect(pop).toBeHidden();
 };
 await page.evaluate(()=>document.addEventListener('change',e=>{
  const owner=e.target as Element;
  if(owner.matches('#pn-manual-form select[data-manual-field=side],#pn-csv-form select[name=side]'))document.documentElement.dataset.rowSideChanges=String(Number(document.documentElement.dataset.rowSideChanges||0)+1);
 },true));
 if(variant==='add'){
  await press(page.locator('[data-hw-add-row-entry]').filter({visible:true}).first());
  await expect(form.locator('[name=kind]')).toBeDisabled();
  await expect(form.locator('[name=kind]')).toHaveValue('row');
  await expect(form.locator('[name=kind]')).toBeHidden();
  await expect(form.locator('fieldset legend')).toHaveText(['ตอนควบคุมและช่วง กม.','ความกว้างเขตทาง']);
  await expect(form.locator('[data-ledger-edit-remove], input[type=file]')).toHaveCount(0);
  const widthGroup=form.getByRole('group',{name:'ความกว้างเขตทาง'});
  const total=widthGroup.getByLabel('ความกว้างเขตทางทั้งหมด (ม.)');
  await expect(total).not.toBeEditable();
  await expect(total).toHaveValue('');
  await widthGroup.getByLabel('เขตทางซ้าย (ม.)').fill('0');
  await expect(total).toHaveValue('');
  await widthGroup.getByLabel('เขตทางขวา (ม.)').fill('20.5');
  await expect(total).toHaveValue('20.5');
  await widthGroup.getByLabel('เขตทางซ้าย (ม.)').clear();
  await expect(total).toHaveValue('');
  await expect(trigger('section')).toBeDisabled();
  await choose('route',/0042/);
  await expect(trigger('section')).toBeEnabled();
  const sectionNative=form.locator('[name=sectionId]');
  await expect(sectionNative).toHaveValue('');
  await choose('section',/0201/);
  await expect(sectionNative).toHaveValue('qa-sec');
  await choose('route',/0043/);
  await expect(sectionNative).toHaveValue('');
  await expect(form.locator('[name=sectionId] option[value="qa-sec"]')).toHaveCount(0);
  await choose('section',/0202/);
  await expect(sectionNative).toHaveValue('qa-sec-2');
  await expect(form.locator('[name=side],[name=legalReference]')).toHaveCount(0);
  await form.locator('[name=kmStart]').fill('10+000.25');await form.locator('[name=kmEnd]').fill('10+100.75');
  await form.locator('[name=leftWidth]').fill('0');await form.locator('[name=rightWidth]').fill('20');
  await press(form.locator('[data-csv-prepare]'));
  const preview=form.locator('[data-hw-action="confirm-csv-review"]');
  await expect(preview).toBeVisible();
  expect(writes).toEqual([]);
  await press(trigger('section'));const pop=popup('section'),query=pop.getByRole('combobox');
  if(page.viewportSize()!.width<=600)await press(query);
  await query.fill('0202');await query.press('Escape');
  await expect(preview).toBeVisible();
  await press(preview);
  await expect(form.getByRole('alert').filter({hasText:'ฐานข้อมูลบัญชีเขตทางยังไม่รองรับรุ่นนี้'})).toBeVisible();
  expect(writes).toEqual([]);
  insertOnlyReady=true;
  await press(form.locator('[data-csv-prepare]'));await expect(preview).toBeVisible();
  await press(preview);
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0]).toEqual({insert_only:true,section_id:otherSection.id,km_start_m:10000.25,km_end_m:10100.75,row_width_left_m:0,row_width_right_m:20});
  await expect(modal).toBeHidden();
  expect(unexpected).toEqual([]);
  return;
 }else{
  const manage=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
  await press(manage);await press(record.locator('[data-hw-edit-row]'));
  const sectionNative=form.locator('select[name=sectionId]');
  await expect(sectionNative).toHaveValue('qa-sec');
  await expect(sectionNative).toBeDisabled();
  await expect(sectionNative).toBeVisible();
  await expect(form.locator('fieldset legend')).toHaveText(['ตอนควบคุมและช่วง กม.','ความกว้างเขตทาง']);
  await expect(form.getByRole('group',{name:'ความกว้างเขตทาง'}).getByLabel('ความกว้างเขตทางทั้งหมด (ม.)')).toHaveValue('40');
  await expect(form.locator('[data-ledger-edit-remove]')).toBeVisible();
  await expect(form.locator('[name=segmentId]')).toHaveValue('qa-row');
  await expect(form.locator('[name=segmentId]')).toBeHidden();
  await expect(form.locator('[data-manual-field=side],[data-manual-field=legal_reference]')).toHaveCount(0);
  await expect(form.locator('.pn-smart-choice')).toHaveCount(0);
  await form.locator('[data-manual-field=km_end_m]').fill('11+001.25');
  const preview=form.locator('[data-hw-action="confirm-csv-review"]');
  await press(form.locator('[data-manual-prepare]'));
  await expect(preview).toBeVisible();
  await form.locator('[data-manual-field=km_end_m]').fill('11+002.50');
  await expect(preview).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-row-side-changes');
 }
 expect(unexpected).toEqual([]);
 await press(form.locator('[data-close]'));
 await expect(modal).toBeHidden();
 await expect(record).toBeVisible();
 expect(unexpected).toEqual([]);
});
