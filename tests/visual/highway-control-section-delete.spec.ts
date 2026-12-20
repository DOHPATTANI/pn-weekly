import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'qa-route',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'Fixture',km_start_m:69759,km_end_m:90000,is_active:true};
const links={contracts:0,pavement:0,row:0,provisionalDrafts:0,imports:0,legacyContracts:0,assetHistory:0};
const expected={sectionId:section.id,revision:'a'.repeat(64)};
for(const variant of ['linked','ready-cancel','ready-confirm','uncertain'] as const)test('section delete exact capability: '+variant,async({page})=>{
 let deleted=false;const preview:any[]=[],writes:any[]=[],unexpected:string[]=[];
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:deleted?[]:[section],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return r.fulfill({json:{kind:req.postDataJSON().requested_kind,section_id:null,segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_read_control_section_delete_v1'){
   preview.push(req.postDataJSON());
   return r.fulfill({json:{supportsControlSectionDeleteV1:true,schemaSupported:true,status:variant==='linked'?'blocked':'ready',
    section:{id:section.id},links:variant==='linked'?{...links,contracts:2,pavement:1}:links,expected:variant==='linked'?null:expected}});
  }
  if(rpc==='pn2_highway_delete_control_section_v1'){
   writes.push(req.postDataJSON());
   if(variant==='uncertain')return r.fulfill({json:{status:'deleted',sectionId:'somebody-else'}});
   deleted=true;
   return r.fulfill({json:{supportsControlSectionDeleteV1:true,status:'deleted',sectionId:section.id,revision:expected.revision}});
  }
  unexpected.push(rpc);return r.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab=sections]').click();
 await page.locator('#app [data-highway-table-manage]').filter({visible:true}).first().click();
 const opener=page.locator('[data-hw-section-delete-preview=qa-sec]');
 await opener.click();
 const modal=page.locator('#modal');
 const confirm=modal.getByRole('button',{name:'ยืนยันลบตอนควบคุม'});
 const close=modal.locator('[data-modal-cancel]');
 await expect(modal).toContainText('ทางหลวงหมายเลข 0042 ตอนควบคุม 0201');
 expect(preview).toEqual([{target_section_id:section.id}]);expect(writes).toEqual([]);
 if(variant==='linked'){
  await expect(modal).toContainText('ยังลบไม่ได้ เพราะตอนควบคุมนี้มีข้อมูลอ้างอิง');
  await expect(modal.locator('dt').getByText('สัญญาที่เชื่อมแล้ว')).toBeVisible();
  await expect(modal.locator('dd').first()).toHaveText('2');
  await expect(confirm).toHaveCount(0);
  await close.click(); await expect(opener).toBeFocused();
 }else if(variant==='ready-cancel'){
  await expect(confirm).toBeVisible();
  await close.click(); await expect(opener).toBeFocused();
 }else{
  await confirm.click();
  expect(writes).toEqual([{target_section_id:section.id,expected}]);
  if(variant==='ready-confirm'){
   await expect(modal).toBeHidden();await expect(opener).toHaveCount(0);
  }else{
   await expect(modal).toContainText('ยังยืนยันผลการลบไม่ได้');
   await expect(confirm).toHaveCount(0);
   await close.click();await expect(opener).toBeVisible();
  }
 }
 expect(unexpected).toEqual([]);
 if(variant==='linked'||variant==='ready-cancel')expect(writes).toEqual([]);
});
