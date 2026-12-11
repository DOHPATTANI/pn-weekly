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
 pavement: [{...record, survey_year:2569, surface_type:'AC', width_m:7}],
 row: [{...record, row_width_left_m:20, row_width_right_m:20, legal_reference:'DOH-QA'}]
};

test('visible CSV buttons and downloads for both read-only ledgers', async ({page}, info) => {
 const widths = {'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width = widths[info.project.name];
 await page.setViewportSize({width,height:900});
 const errors = [], unexpected = [];
 page.on('pageerror', error => errors.push(error.message));
 const src = await readFile('app.js','utf8');
 const original = 'const PN_ROADNET_READ_ONLY = false;';
 expect(src.split(original)).toHaveLength(2);
 const readonly = src.replace(original,'const PN_ROADNET_READ_ONLY = true;');
 await page.route('**/*', async intercepted => {
  const url = new URL(intercepted.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
   if (url.pathname.endsWith('/app.js')) return intercepted.fulfill({contentType:'text/javascript',body:readonly});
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
  unexpected.push(rpc);
  return intercepted.fulfill({status:403,json:{message:'Only fixture reads are allowed'}});
 });
 await page.goto('/highways');
 for (const [kind,label] of [['pavement','ชุดข้อมูลบัญชีผิวทาง'],['row','ชุดข้อมูลเขตทาง']]) {
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const button = page.locator('[data-hw-export="'+kind+'-csv"]');
  await expect(button).toBeEnabled();
  await expect(page.locator('[data-hw-export]')).toHaveCount(1);
  await expect(page.locator('[data-hw-tab="import"],[data-hw-go-import],[data-hw-edit-section]')).toHaveCount(0);
  const pending=page.locator('[data-hw-pending-control]');
  for(const label of ['นำเข้า CSV','เพิ่มรายการ','แก้ไข','ลบ']){
   const preview=pending.filter({hasText:new RegExp('^'+label+'$')});
   await expect(preview).toBeVisible();
   await expect(preview).toBeDisabled();
  }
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
  const suggested = download.suggestedFilename(), prefix = label+' ทางหลวงหมายเลข 42 ตอนควบคุม 0201';
  expect(suggested.startsWith(prefix)).toBe(true);
  expect(suggested.slice(prefix.length)).toMatch(/^_[0-9]{8}-[0-9]{6}\.csv$/);
  const csv = await readFile(await download.path(),'utf8');
  expect(csv).toContain('0042,0201,10+000,12+000,2000,both');
  expect(csv).not.toMatch(/PRIVATE-QA|section_id|qa-sec|qa-seg|original|geometry/);
 }
 expect(errors).toEqual([]);
 expect(unexpected).toEqual([]);
});
