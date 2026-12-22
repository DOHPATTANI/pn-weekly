import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'สายทางทดสอบ',network_owner_code:'QA-LEGACY-OWNER',highway_class:'ประเภทเดิมทดสอบ',valid_from:'2020-02-01',valid_to:'2021-02-01',aliases:['ชื่อเดิมทดสอบ'],is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนควบคุมทดสอบ',km_start_m:10000,km_end_m:12000,bureau_code:'QA-OLD-BUREAU',district_code:'QA-OLD-DISTRICT',subdistrict_code:'QA-OLD-DEPOT',province_name:'QA-OLD-PROVINCE',amphoe_name:'QA-OLD-AMPHOE',tambon_name:'QA-OLD-TAMBON',is_active:true};

test.use({serviceWorkers:'block'});
test('registry, Basic Data and legacy CSV preview omit retired metadata without writes',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const writes:string[]=[];
 await page.route('**/*',request=>{
  const url=new URL(request.request().url()),rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return request.continue();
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
 await page.goto('/highways');
 const retiredText=/QA-(?:LEGACY-OWNER|OLD-(?:BUREAU|DISTRICT|DEPOT|PROVINCE|AMPHOE|TAMBON))|ประเภทเดิมทดสอบ|สังกัด \/ จังหวัด/;
 const openTable=async()=>{const pane=page.locator('[data-hw-mobile-pane="table"]');if(await pane.isVisible())await pane.click();};
 const body=page.locator('[data-table-owner="highways-search"]');
 await openTable();
 await expect(body.locator('thead th:has(input[type=checkbox])')).toHaveCount(1);
 await expect(body.locator('thead th:not(:has(input))')).toHaveText(['สายทาง','ตอนควบคุม / ชื่อตอน','ช่วง กม. (ระยะทาง)','จัดการ']);
 await expect(body.locator('tbody')).toContainText('ตอนควบคุมทดสอบ');
 await expect(body).not.toContainText(retiredText);
 await expect(page.locator('#hw-filter-province,#hw-filter-bureau')).toHaveCount(0);
 const search=page.locator('#hw-search-query');
 await search.fill('QA-OLD-PROVINCE');await search.press('Enter');
 await expect(body.locator('tbody')).toContainText('ไม่พบตอนควบคุมตามเงื่อนไข');
 await expect(body.locator('tbody .empty')).toHaveAttribute('colspan','4');
 await search.fill('0042');await search.press('Enter');await expect(body.locator('tbody')).toContainText('ตอนควบคุมทดสอบ');
 await page.locator('[data-hw-tab="sections"]').click();await openTable();
 const sections=page.locator('[data-table-owner="highways-sections"]');
 await expect(sections.locator('thead th:has(input[type=checkbox])')).toHaveCount(1);
 await expect(sections.locator('thead th:not(:has(input))')).toHaveText(['ทางหลวงหมายเลข','ตอนควบคุม','ชื่อตอน','ช่วง กม.','ระยะทางรวม (กม.)','ระยะทางต่อ 2 ช่องจราจร (กม.)','หมวดทางหลวงที่รับผิดชอบ','จัดการ']);
 await expect(sections.locator('tbody')).toContainText('ตอนควบคุมทดสอบ');
 await expect(sections).not.toContainText(retiredText);
 await expect(page.locator('#hw-sections-route')).not.toContainText('QA-LEGACY-OWNER');
 await expect(page.locator('#hw-sections-search')).not.toHaveAttribute('placeholder',/อำเภอ/);
 await page.locator('#hw-sections-search').fill('');
 await page.locator('[data-hw-tab="routes"]').click();
 const pane=page.locator('[data-hw-mobile-pane="table"]');
 if(await pane.isVisible())await pane.click();
 const list=page.locator('[data-table-owner="highways-routes"]');
 await expect(list.locator('thead th:has(input[type=checkbox])')).toHaveCount(1);
 await expect(list.locator('thead th:not(:has(input))')).toHaveText(['รหัสสายทาง','ชื่อสายทางทางการ','จำนวนตอนควบคุม','สถานะ','จัดการ']);
 await expect(list.locator('tbody')).toContainText('สายทางทดสอบ');
 await expect(list.locator('tbody')).not.toContainText(/QA-LEGACY-OWNER|ประเภทเดิมทดสอบ/);
 await list.locator('tbody tr').first().press('Enter',{timeout:7000});
 await page.locator('#modal [data-row-detail-edit]').click({timeout:7000});
 const form=page.locator('#hw-route-form');
 await expect(form.locator('[name="aliases"]')).toHaveValue('ชื่อเดิมทดสอบ');
 await expect(form.locator('[name="validFrom"],[name="validTo"],[name="networkOwnerCode"],[name="highwayClass"]')).toHaveCount(0);
 await page.locator('#modal [data-close]').filter({visible:true}).first().click();
 await page.locator('.hw-ledger-csv-toolbar .hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).filter({visible:true}).click();
 await page.locator('[data-hw-go-import="registry_bundle"]').filter({hasText:'นำเข้า CSV',visible:true}).click();
 await page.locator('#hw-imp-bundle-csv').setInputFiles({
  name:'synthetic-route.csv',mimeType:'text/csv',
  buffer:Buffer.from('Road No.,CS No.,Description,Start,End,Length,District Code,District Name,Depot Code,Depot Name\n0042,0201,ตอนควบคุมทดสอบ,10+000,12+000,2.000,QA-OLD-DISTRICT,QA-OLD-DISTRICT,QA-OLD-DEPOT,QA-OLD-DEPOT')
 });
 const preview=page.locator('[data-table-owner="highways-bundle-routes"]');
 await expect(preview.locator('thead th')).toHaveText(['รหัสสายทาง','ชื่อสายทางทางการ','แหล่งที่มา']);
 await expect(preview.locator('tbody')).toContainText('0042');
 await expect(preview.locator('tbody')).toContainText('doh_roadnet');
 const importSections=page.locator('[data-table-owner="highways-bundle-sections"]');
 await expect(importSections.locator('thead th')).toHaveText(['สายทาง','รหัสตอน','ชื่อตอนควบคุม','ช่วง กม. (ระยะทาง)','แนวเส้น GeoJSON']);
 await expect(importSections.locator('tbody')).toContainText('0201');
 await expect(importSections).not.toContainText(retiredText);
 await expect(page.locator('[data-hw-action="commit-bundle"]')).toBeEnabled();
 await page.goto('/catalog');
 await page.locator('[data-catalog-tab="roadSections"]').click();
 const catalog=page.locator('[data-table-owner="catalog"]');
 await expect(catalog.locator('tbody')).toContainText('ตอนควบคุมทดสอบ');
 await catalog.locator('tbody tr').first().press('Enter');
 const detail=page.locator('#modal');
 await expect(detail).not.toContainText(/เจ้าของโครงข่าย|รหัสแขวง|จังหวัด|QA-OLD/);
 await expect(detail).toContainText('ช่วง กม.');
 expect(writes).toEqual([]);
});
