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
 km_start_m: 10000, km_end_m: 12000, is_active: true
};
const record = { id:'qa-seg', section_id:section.id, km_start_m:10000, km_end_m:12000, side:'both', is_active:true, note:'PRIVATE-QA' };
const ledgers = {
 pavement: [{...record, survey_year:2569, surface_type:'AC', width_m:7, pavement_csv_note:'CSV-ALLOWED', lanes_left:1,lane_details:[{lane:'L1',surface_type:'AC',shoulder_type:'Conc'}]}],
 row: [{...record, row_width_m:40, row_width_left_m:17.5, row_width_right_m:22.5, legal_reference:'DOH-QA'}]
};

test('visible CSV buttons and downloads for both open-access ledgers', async ({page}, info) => {
 const widths = {'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width = widths[info.project.name];
 await page.setViewportSize({width,height:900});
 const errors = [], unexpected = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/*', async intercepted => {
  const url = new URL(intercepted.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
   return intercepted.continue();
  }
  if (!url.hostname.endsWith('.supabase.co')) return intercepted.abort();
  const rpc = url.pathname.split('/').at(-1);
  if (rpc==='pn2_load_screen') return intercepted.fulfill({json:workspace});
  if (rpc==='pn2_highway_list_registry') return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if (rpc==='pn2_highway_list_segments') {
   const kind = intercepted.request().postDataJSON().requested_kind;
   return intercepted.fulfill({json:{segments:ledgers[kind]||[]}});
  }
  if(rpc==='pn2_highway_list_import_batch') return intercepted.fulfill({json:{batches:[]}});
  unexpected.push(rpc);
  return intercepted.fulfill({status:403,json:{message:'Only fixture reads are allowed'}});
 });
 await page.goto('/highways');
 for (const [kind,name] of [['pavement','บัญชีผิวทาง.csv'],['row','เขตทาง.csv']]) {
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const button = page.locator('[data-hw-export="'+kind+'-csv"]');
  await expect(button).toBeEnabled();
  await expect(page.locator('[data-hw-export="'+kind+'-geojson"]')).toBeEnabled();
  await button.scrollIntoViewIfNeeded();
  await page.evaluate(()=>document.fonts.ready);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  const bounds = await button.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
  await info.attach(kind+'-'+width,{body:await page.screenshot(),contentType:'image/png'});
  const waiting = page.waitForEvent('download');
  await button.click();
  const download = await waiting;
  const suggested = download.suggestedFilename(), prefix = 'ชุดข้อมูล'+name.slice(0,-4);
  expect(suggested.startsWith(prefix)).toBe(true);
  expect(suggested.slice(prefix.length)).toMatch(/^ ทางหลวงหมายเลข 42 ตอนควบคุม 0201_[0-9]{8}-[0-9]{6}\.csv$/);
  if(kind==='pavement') await expect(button).toHaveText('ส่งออก CSV (เพื่อดูข้อมูล)');
  const csv = await readFile(await download.path(),'utf8');
  expect(csv).toContain(kind==='pavement'?'0042,0201,10+000,12+000,both,2000':'0042,0201,10+000,12+000,2000,both');
  if(kind==='pavement') {
   expect(csv.split(/\r?\n/)[0]).toContain('l1_surface_type,l1_shoulder_type');
   expect(csv).toContain('CSV-ALLOWED,AC,Conc');
   expect(csv.split(/\r?\n/)[0].split(',')).not.toContain('survey_year');
  } else {
   expect(csv.split(/\r?\n/)[0]).toMatch(/row_width_left_m,row_width_right_m,legal_reference,row_width_m$/);
   expect(csv).toContain('17.5,22.5,DOH-QA,40');
  }
  expect(csv).not.toMatch(/PRIVATE-QA|section_id|qa-sec|qa-seg|original|geometry/);
 }
 expect(errors).toEqual([]);
 expect(unexpected).toEqual([]);
});
