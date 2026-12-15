import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'สายทางทดสอบ',network_owner_code:'QA-LEGACY-OWNER',highway_class:'ประเภทเดิมทดสอบ',valid_from:'2020-02-01',valid_to:'2021-02-01',aliases:['ชื่อเดิมทดสอบ'],is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนควบคุมทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};

const origin='https://dohpattani.github.io';
const expectedAssets={
 'app.js':'716d845614fc758553ca7a2f25f4ee9c982a658f',
 'highway-controller.js':'ccc78d2f553ffd1bf4498060472de2a75c4f597a',
 'highway-page.js':'2d976e465a222feff67da4dee75c7e93b326353f',
};
test.use({serviceWorkers:'block'});
test('route list and CSV preview omit retired route columns without writes',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const writes:string[]=[];
 const expectedResponses:Promise<void>[]=[];
 const seen=new Set<string>();
 page.on('response',res=>{
  const url=new URL(res.url()),key=url.pathname.split('/').at(-1)||'';
  if(url.origin!==origin||!url.pathname.startsWith('/pn-weekly/')||!Object.hasOwn(expectedAssets,key))return;
  expectedResponses.push((async()=>{
   expect(res.ok()).toBe(true);
   const bytes=await res.body();
   const hash=createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
   expect(hash).toBe(expectedAssets[key as keyof typeof expectedAssets]);
   seen.add(key);
  })());
 });
 await page.route('**/*',request=>{
  const browserRequest=request.request(),url=new URL(browserRequest.url()),rpc=url.pathname.split('/').at(-1)||'';
  if(url.origin===origin&&url.pathname.startsWith('/pn-weekly/')&&browserRequest.method()==='GET')return request.continue();
  if(!url.hostname.endsWith('.supabase.co'))return request.abort();
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return request.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return request.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return request.fulfill({json:{batch:null,rows:[]}});
  if(rpc.startsWith('pn2_'))writes.push(rpc);
  return request.abort();
 });
 await page.goto(origin+'/pn-weekly/highways');
 await page.locator('[data-hw-tab="routes"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 const list=page.locator('[data-table-owner="highways-routes"]');
 await expect(list.locator('thead th')).toHaveText(['รหัสสายทาง','ชื่อสายทางทางการ','จำนวนตอนควบคุม','สถานะ','จัดการ']);
 await expect(list.locator('tbody')).toContainText('สายทางทดสอบ');
 await expect(list.locator('tbody')).not.toContainText(/QA-LEGACY-OWNER|ประเภทเดิมทดสอบ/);
 await page.locator('[data-hw-action="add-route"]').filter({visible:true}).first().click();
 const addForm=page.locator('#hw-route-form');
 await expect(addForm.locator('[name="aliases"]')).toHaveValue('');
 await expect(addForm.locator('[name="validFrom"],[name="validTo"],[name="networkOwnerCode"],[name="highwayClass"]')).toHaveCount(0);
 await page.locator('#modal [data-close]').filter({visible:true}).first().click();
 await list.locator('tbody tr').first().press('Enter',{timeout:7000});
 await page.locator('#modal [data-row-detail-edit]').click({timeout:7000});
 const form=page.locator('#hw-route-form');
 await expect(form.locator('[name="aliases"]')).toHaveValue('ชื่อเดิมทดสอบ');
 await expect(form.locator('[name="validFrom"],[name="validTo"],[name="networkOwnerCode"],[name="highwayClass"]')).toHaveCount(0);
 await page.locator('#modal [data-close]').filter({visible:true}).first().click();
 await page.locator('.hw-ledger-csv-toolbar .hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).filter({visible:true}).click();
 await page.locator('[data-hw-go-import="registry_bundle"]').filter({hasText:'นำเข้า CSV',visible:true}).click();
 await page.locator('#hw-imp-bundle-csv').setInputFiles({
  name:'synthetic-route.csv',mimeType:'text/csv',
  buffer:Buffer.from('Road No.,CS No.,Description,Start,End,Length\n0042,0201,ตอนควบคุมทดสอบ,10+000,12+000,2.000')
 });
 const preview=page.locator('[data-table-owner="highways-bundle-routes"]');
 await expect(preview.locator('thead th')).toHaveText(['รหัสสายทาง','ชื่อสายทางทางการ','แหล่งที่มา']);
 await expect(preview.locator('tbody')).toContainText('0042');
 await expect(preview.locator('tbody')).toContainText('doh_roadnet');
 await Promise.all(expectedResponses);
 expect([...seen].sort()).toEqual(Object.keys(expectedAssets).sort());
 expect(writes).toEqual([]);
});
