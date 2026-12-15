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

test.use({serviceWorkers:'block'});
test('ROW CSV excludes non-visible identifiers and private notes', async ({page,baseURL}, info) => {
 const origin=new URL(baseURL!).origin;
 const widths = {'desktop-reference':1440,'tablet-768':768,'mobile-390':375};
 const width = widths[info.project.name] ?? page.viewportSize()!.width;
 await page.setViewportSize({width,height:900});
 const errors = [], unexpected = [], nonFixtureRPCs = [];
 let summaryReads=0;
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/*', async intercepted => {
  const request=intercepted.request(),url=new URL(request.url());
  if(url.origin!==origin){
   if(url.pathname.startsWith('/rest/v1/rpc/'))nonFixtureRPCs.push(url.hostname);
   return intercepted.abort();
  }
  if(url.pathname.endsWith('/app.js')){
   const response=await intercepted.fetch();
   const contents=await response.text();
   const config=/const DEFAULT_CONFIG=\{[^\n]+?\};/;
   expect(contents.match(config)).not.toBeNull();
   const body=contents.replace(config,'const DEFAULT_CONFIG='+JSON.stringify({url:origin,key:'pn-row-synthetic-only'})+';');
   return intercepted.fulfill({response,body});
  }
  if(!url.pathname.startsWith('/rest/v1/rpc/'))return intercepted.continue();
  expect(request.method()).toBe('POST');
  expect(request.headers().apikey==='pn-row-synthetic-only','Only the synthetic RPC credential may be used').toBe(true);
  const rpc = url.pathname.split('/').at(-1);
  if (rpc==='pn2_load_screen') return intercepted.fulfill({json:workspace});
  if (rpc==='pn2_highway_list_registry') return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if (rpc==='pn2_highway_pavement_distance_v1') {
   summaryReads++;
   const {id,section_id,side,km_start_m,km_end_m,is_active,survey_year}=ledgers.pavement[0];
   return intercepted.fulfill({json:{kind:'pavement-distance-v1',segments:[{id,section_id,side,km_start_m,km_end_m,is_active,survey_year}]}});
  }
  if (rpc==='pn2_highway_list_segments') {
   const kind = intercepted.request().postDataJSON().requested_kind;
   return intercepted.fulfill({json:{kind,section_id:null,segments:ledgers[kind]||[]}});
  }
  if(rpc==='pn2_highway_list_import_batch') return intercepted.fulfill({json:{batches:[]}});
  unexpected.push(rpc);
  return intercepted.fulfill({status:403,json:{message:'Only fixture reads are allowed'}});
 });
 await page.goto('/highways');
 for (const [kind,name] of [['row','เขตทาง.csv']]) {
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/}).click();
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
  expect(suggested.slice(prefix.length).replace(/^_ทางหลวงหมายเลข_(\d+)_ตอนควบคุม_(\d+)_/, ' ทางหลวงหมายเลข $1 ตอนควบคุม $2_')).toMatch(/^ ทางหลวงหมายเลข 42 ตอนควบคุม 0201_[0-9]{8}-[0-9]{6}\.csv$/);
  let csv='';
  try{csv=await readFile(await download.path(),'utf8');}
  finally{await download.delete();}
  const dataLines=csv.trim().split(/\r?\n/).slice(1);
  expect(dataLines.length,'Download must contain exactly one synthetic CSV row').toBe(1);
  expect(dataLines[0]?.startsWith('0042,0201,10+000,12+000,2000,both,20,20,DOH-QA,'),'Download must match the synthetic visible values').toBe(true);
  expect(!/PRIVATE-QA|section_id|qa-sec|qa-seg|original|geometry/.test(csv),'CSV must omit private and technical fields').toBe(true);
 }
 expect(errors).toEqual([]);
 expect(unexpected.length,'Unexpected synthetic RPC received').toBe(0);
 expect(nonFixtureRPCs.length,'No request may reach an external RPC').toBe(0);
 expect(summaryReads).toBe(1);
});
