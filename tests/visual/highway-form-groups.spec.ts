import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'สายทางทดสอบ',network_owner_code:'QA-LEGACY-OWNER',highway_class:'ประเภทเดิมทดสอบ',valid_from:'2020-02-01',valid_to:'2021-02-01',aliases:['ชื่อเดิมทดสอบ'],is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนควบคุมทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};

test.use({serviceWorkers:'block'});
for (const theme of ['light','dark']) {
 test(`route and section form groups preserve fields in ${theme} theme`, async ({page})=>{
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),theme);
  const unexpectedRpc:string[]=[];
  await page.route('**/*',request=>{
   const url=new URL(request.request().url()),rpc=url.pathname.split('/').at(-1)||'';
   if(['localhost','127.0.0.1'].includes(url.hostname))return request.continue();
   if(!url.hostname.endsWith('.supabase.co'))return request.abort();
   if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(rpc))return request.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return request.fulfill({json:{}});
   if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section],audit:[]}});
   if(rpc==='pn2_highway_list_segments'){
    const {requested_kind:kind,requested_section_id:section_id}=request.request().postDataJSON();
    return request.fulfill({json:{kind,section_id:section_id??null,segments:[]}});
   }
   if(rpc==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(rpc==='pn2_highway_list_audit')return request.fulfill({json:{audit:[]}});
   if(rpc==='pn2_highway_list_import_batch')return request.fulfill({json:{batch:null,rows:[]}});
   unexpectedRpc.push(rpc);
   return request.abort();
  });
  await page.goto('/highways');
  await expect(page.locator('html')).toHaveAttribute('data-ui-mode',theme);
  for (const entity of [
   {tab:'routes',kind:'route',legends:['เลขและชื่อสายทาง','ชื่อเรียกอื่น'],fields:[['routeCode','officialName'],['aliases']],required:['routeCode','officialName'],editName:'routeCode',editValue:'0042'},
   {tab:'sections',kind:'section',legends:['ข้อมูลอ้างอิง','ช่วง กม. และทิศทาง','แนวเส้น'],fields:[['routeId','sectionCode','sectionName','originName','destinationName'],['kmStartText','kmEndText','kmDirectionStatus'],['referenceGeomText']],required:['sectionCode','sectionName','kmStartText','kmEndText'],editName:'sectionCode',editValue:'0201'}
  ]) {
   await page.locator(`[data-hw-tab="${entity.tab}"]`).click();
   const pane=page.locator('[data-hw-mobile-pane="table"]').filter({visible:true});
   if(await pane.count())await pane.click();
   const table=page.locator(`[data-table-owner="highways-${entity.tab}"]`);
   const form=page.locator(`#hw-${entity.kind}-form`);
   for(const edit of [false,true]){
    if(edit){
     await table.locator('tbody tr').first().press('Enter');
     await page.locator('#modal [data-row-detail-edit]').click();
    }else{
     await page.locator(`[data-hw-action="add-${entity.kind}"]`).filter({visible:true}).first().click();
    }
    await expect(form).toBeVisible();
    await expect(form.locator('fieldset > legend')).toHaveText(entity.legends);
    for(const [i,legend] of entity.legends.entries()){
     const group=form.getByRole('group',{name:legend,exact:true});
     await expect(group).toBeVisible();
     await expect(group).toHaveCSS('border-top-style','solid');
     expect(await group.locator('[name]').evaluateAll(fields=>fields.map(it=>it.getAttribute('name')))).toEqual(entity.fields[i]);
    }
    expect(await form.locator('[required]').evaluateAll(fields=>fields.map(it=>it.getAttribute('name')))).toEqual(entity.required);
    if(edit)await expect(form.locator(`[name="${entity.editName}"]`)).toHaveValue(entity.editValue);
    const first=form.locator(`[name="${entity.fields[0][0]}"]`);
    await (entity.kind==='section'?form.locator('#hw-section-form-route-trigger'):first).focus();
    await page.keyboard.press('Tab');
    await expect(form.locator(`[name="${entity.fields[0][1]}"]`)).toBeFocused();
    expect(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.locator('#modal [data-close]').filter({visible:true}).first().click();
    await expect(form).toBeHidden();
   }
  }
  const closeForm=()=>page.locator('#modal [data-close]').filter({visible:true}).first().click();
  const sectionForm=page.locator('#hw-section-form');
  const expectSectionGroups=async (sectionCode:string)=>{
   await expect(sectionForm.locator('fieldset > legend')).toHaveText(['ข้อมูลอ้างอิง','ช่วง กม. และทิศทาง','แนวเส้น']);
   await expect(sectionForm.locator('[name="sectionCode"]')).toHaveValue(sectionCode);
   const routeTrigger=sectionForm.locator('#hw-section-form-route-trigger');
   await expect(routeTrigger).toBeVisible();
   await routeTrigger.click();
   await sectionForm.locator('#hw-section-form-route-search').fill('0042');
   const routeOption=sectionForm.getByRole('option').filter({hasText:'0042'});
   await expect(routeOption).toHaveCount(1);
   await routeOption.click();
   await expect(sectionForm.locator('select[name=routeId]')).toHaveValue(route.id);
   await closeForm();
  };
  //   // Search exposes editing; add is on the dedicated registry tabs and road manager.
  await page.locator('[data-hw-tab="search"]').click();
const tablePane=page.locator('[data-hw-mobile-pane="table"]').filter({visible:true});
  if(await tablePane.count())await tablePane.click();
  await page.locator('[data-hw-manage-search]').click();
  await page.locator('[data-hw-edit-section="qa-sec"]').click();
  await expectSectionGroups('0201');
  const mapPane=page.locator('[data-hw-mobile-pane="map"]').filter({visible:true});
  if(await mapPane.count())await mapPane.click();
  for(const action of ['add','edit']){
   await page.locator('[data-hw-open-road-manager]').click();
   const manager=page.locator('#hw-road-manager');
   if(action==='edit'){
    await manager.locator('#hw-manager-section-choice-trigger').click();
    await manager.locator('#hw-manager-section-choice-search').fill('0201');
    await manager.getByRole('option').filter({hasText:'0201'}).click();
    await expect(manager.locator('#hw-manager-section')).toHaveValue(section.id);
   }
   await manager.locator(`[data-hw-manager-existing="${action}"]`).click();
   await expectSectionGroups(action==='edit'?'0201':'');
  }
  await page.goto('/catalog');
  await page.locator('[data-catalog-tab="roadSections"]').click();
  const catalog=page.locator('[data-table-owner="catalog"]');
  await expect(catalog.locator('tbody')).toContainText('ตอนควบคุมทดสอบ');
  await page.locator('[data-catalog-add]').click();
  await expectSectionGroups('');
  await catalog.locator('tbody tr').first().press('Enter');
  await page.locator('#modal [data-row-detail-edit]').click();
  await expectSectionGroups('0201');
  expect(unexpectedRpc).toEqual([]);
 });
}
