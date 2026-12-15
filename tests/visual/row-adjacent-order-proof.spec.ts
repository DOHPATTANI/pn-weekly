import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: {
  highwayConfig: { features: { longdoMap: false } }
 }
}));
const route = { id: 'qa-road', route_code: '0042', official_name: 'สายทดสอบ', province_name: 'ปัตตานี', is_active: true };
const section = {
 id: 'qa-sec', route_id: route.id, section_code: '0201', section_name: 'ตอนทดสอบ',
 km_start_m: 1000, km_end_m: 14000, is_active: true
};
const record = { id:'qa-seg', section_id:section.id, km_start_m:10000, km_end_m:12000, side:'both', is_active:true, note:'PRIVATE-QA' };

test.use({serviceWorkers:'block'});
const before={...record,id:'qa-before',km_start_m:1000,km_end_m:10000};
const added={...record,id:'qa-new',km_start_m:10000,km_end_m:11000};
const after1={...record,id:'qa-after1',km_start_m:12000,km_end_m:13000};
const after2={...record,id:'qa-after2',km_start_m:13000,km_end_m:14000};

test('new abutting ROW segment appears in numeric KM order on the table and Excel-compatible CSV',async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const denied:string[]=[];
 const rows=[before,after2,after1];
 await page.route('**/*',async intercepted=>{
  const req=intercepted.request(),url=new URL(req.url());
  if(url.origin===origin&&url.pathname.startsWith('/pn-weekly/')&&(req.method()==='GET'||req.method()==='HEAD'))return intercepted.continue();
  if(!url.hostname.endsWith('.supabase.co'))return intercepted.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return intercepted.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const kind=req.postDataJSON().requested_kind;
   return intercepted.fulfill({json:{kind,section_id:null,segments:kind==='row'?rows:[]}});
  }
  if(rpc==='pn2_highway_list_import_batch')return intercepted.fulfill({json:{batches:[]}});
  if(rpc?.startsWith('pn2_load_'))return intercepted.fulfill({json:null});
  denied.push(String(rpc));return intercepted.abort();
 });
 async function openRow(expected:string[]){
  await page.locator('[data-hw-tab="row"]').click();
  const tab=page.locator('[data-hw-mobile-pane="table"]');
  if(await tab.isVisible())await tab.click();
  const rendered=page.locator('[data-table-owner="highways-row"] tbody tr[data-hw-select-row]');
  await expect(rendered).toHaveCount(expected.length);
  expect(await rendered.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-hw-select-row')))).toEqual(expected);
 }
 await page.goto('/pn-weekly/highways');
 await openRow([before.id,after1.id,after2.id]);
 // Simulate the server returning a newly added record as its last row.
 rows.push(added);
 await page.reload();
 await openRow([before.id,added.id,after1.id,after2.id]);
 await page.locator('.hw-ledger-csv-toolbar summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
 const waiting=page.waitForEvent('download');
 await page.locator('[data-hw-export="row-csv"]').click();
 const download=await waiting;
 expect(download.suggestedFilename()).toMatch(/\.csv$/);
 const csv=await readFile((await download.path())!,'utf8');
 expect(csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(',').slice(2,4))).toEqual([
  ['1+000','10+000'],['10+000','11+000'],['12+000','13+000'],['13+000','14+000']
 ]);
 expect(denied).toEqual([]);
});
