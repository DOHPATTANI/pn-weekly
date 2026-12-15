import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',network_owner_code:'DOH',highway_class:'ทางหลวงพิเศษ',valid_from:'2020-01-01',valid_to:'2030-01-01',is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'นาจวก - ดอนยาง',province_name:'ปัตตานี',km_start_m:69759,km_end_m:90000,valid_from:'2021-01-01',valid_to:'2029-01-01',is_active:true};
test.use({serviceWorkers:'block'});

test('add and edit route and section use only current fields and compatible write payloads',async({page})=>{
 const writes:{rpc:string,payload:any}[]=[];
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  const rpc=url.pathname.split('/').at(-1)||'';
  if(rpc==='pn2_load_screen')return r.fulfill({json:workspace});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return r.fulfill({json:{kind:r.request().postDataJSON().requested_kind,section_id:null,segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_upsert_route'||rpc==='pn2_highway_upsert_control_section'){
   writes.push({rpc,payload:r.request().postDataJSON().payload});
   return r.fulfill({json:{ok:true,id:'fixture-save'}});
  }
  return r.abort();
 });
 await page.goto('/highways');
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
 const d=page.locator('#modal[open]');
 const routeRetired=['networkOwnerCode','highwayClass','validFrom','validTo'];
 const sectionRetired=['bureauCode','districtCode','subdistrictCode','provinceName','amphoeName','tambonName'];
 for(const [kind,tab,edit,fixture,removed] of [
  ['route','routes','[data-hw-edit-route=qa-route]',route,routeRetired],
  ['section','sections','[data-hw-edit-section=qa-sec]',section,sectionRetired]
 ] as const){
  await page.locator('[data-hw-tab='+tab+']').click();
  for(const mode of ['add','edit'] as const){
   if(mode==='add')await page.locator('[data-hw-action=add-'+kind+']:visible').first().click();
   else{
    const toggle=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
    if(await toggle.getAttribute('aria-pressed')!=='true')await toggle.click();
    await page.locator(edit+':visible').first().click();
   }
   const form=d.locator('#hw-'+kind+'-form');
   await expect(form).toBeVisible();
   for(const key of removed)await expect(form.locator('[name='+key+']')).toHaveCount(0);
   const lengthBefore=writes.length;
   if(kind==='route'){
    if(mode==='add')await form.locator('[name=routeCode]').fill('0044');
    await form.locator('[name=officialName]').fill('สายทาง fixture');
   }else{
    const options=await form.locator('[name=routeId] option').allTextContents();
    expect(options.join(' ')).not.toContain('DOH');
    if(mode==='add'){
     await form.locator('[name=sectionCode]').fill('0202');
     await form.locator('[name=kmStartText]').fill('91+000');
     await form.locator('[name=kmEndText]').fill('92+000');
    }
    await form.locator('[name=sectionName]').fill('ตอน fixture');
   }
   expect(writes).toHaveLength(lengthBefore);
   await form.locator('button[type=submit]').click();
   await expect.poll(()=>writes.length).toBe(lengthBefore+1);
   const p=writes.at(-1)!.payload;
   if(kind==='route'){
    expect(p).toMatchObject({routeCode:mode==='add'?'0044':'0042',officialName:'สายทาง fixture',networkOwnerCode:'DOH',highwayClass:mode==='add'?'ทางหลวงแผ่นดิน':'ทางหลวงพิเศษ',validFrom:mode==='add'?null:'2020-01-01',validTo:mode==='add'?null:'2030-01-01'});
   }else{
    expect(p).toMatchObject({routeId:route.id,sectionName:'ตอน fixture'});
    for(const key of sectionRetired)expect(p).not.toHaveProperty(key);
    if(mode==='edit')expect(p).toMatchObject({validFrom:'2021-01-01',validTo:'2029-01-01'});
   }
   if(mode==='edit')expect(p.id).toBe(fixture.id);
   await expect(form).toBeHidden();
  }
 }
 expect(writes.map(x=>x.rpc)).toEqual(['pn2_highway_upsert_route','pn2_highway_upsert_route','pn2_highway_upsert_control_section','pn2_highway_upsert_control_section']);
});
