import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, highwayLedgerKey, normalizeState } from '../../app.js';

const asset = { id: 'QA-ASSET-ROAD', routeNumber: '42', controlSection: '0201', sectionName: 'ช่วงทดสอบ' };
const route = { id: 'qa-road', route_code: '0042', official_name: 'สายทดสอบ', is_active: true };
const section = { id: 'qa-sec', route_id: route.id, section_code: '0201', section_name: 'ช่วงทดสอบ',
 km_start_m: 10000, km_end_m: 12000, is_active: true };
const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: { roadSections: [asset], surfaceLedgers: { [highwayLedgerKey(asset.routeNumber, asset.controlSection)]: [
  { startKm: 11.5, endKm: 12, leftLanes: 8, rightLanes: 8, surface: 'OLD-ASSET-EXACT' },
  { startKm: 11, endKm: 11.5, leftLanes: 9, rightLanes: 9, surface: 'OLD-ASSET-GAP' }
 ] } }
}));
const record = { section_id: section.id, survey_year: 2569, side: 'both', is_active: true };
const pavement = [
 { ...record, id: 'cur', km_start_m: 10000, km_end_m: 11000, surface_type: 'AC.', width_m: 11,
   lanes_left: 1, lanes_right: 3, lanes_total: 4, median_width_m: 0, median_type: 'ไม่มีเกาะกลาง',
   road_type: 'ทางหลัก', tambon: 'ตำบลทดสอบ', amphoe: 'อำเภอทดสอบ', province: 'จังหวัดทดสอบ' },
 { ...record, id: 'partial', km_start_m: 11500, km_end_m: 12000, surface_type: 'Conc.' },
 { ...record, id: 'old', section_id: 'other', km_start_m: 10000, km_end_m: 12000,
   lanes_left: 9, lanes_right: 9, surface_type: 'NOT-THIS-SECTION' },
];

test.use({ serviceWorkers: 'block' });

test('Asset diagram reads recorded lanes and widths and retains unknown fields', async ({ page }, info) => {
 const widths = { 'desktop-reference': 1440, 'tablet-768': 768, 'mobile-390': 375 };
 const width = widths[info.project.name];
 await page.setViewportSize({ width, height: 900 });
 const seen = [], unexpected = [], errors = [];
 page.on('pageerror', error => errors.push(error.message));
 const source = await readFile('app.js', 'utf8');
 const marker = 'const PN_ROADNET_READ_ONLY = false;';
 expect(source.split(marker)).toHaveLength(2);
 const readonly = source.replace(marker, 'const PN_ROADNET_READ_ONLY = true;');
 await page.route('**/*', async request => {
  const url = new URL(request.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
   if (url.pathname.endsWith('/app.js')) return request.fulfill({ contentType: 'text/javascript', body: readonly });
   return request.continue();
  }
  if (!url.hostname.endsWith('.supabase.co')) return request.abort();
  const rpc = url.pathname.split('/').at(-1);
  seen.push(rpc);
  if (rpc === 'pn2_load_screen') return request.fulfill({ json: workspace });
  if (rpc === 'pn2_load_asset_history') return request.fulfill({ json: {
   assets: [asset], asset, years: [2569], fundingSources: [{id:'DOH',name:'กรมทางหลวง'}], contractRegistry: [], unlinkedContracts: 0
  } });
  if (rpc === 'pn2_highway_list_registry') return request.fulfill({ json: { routes: [route], sections: [section], audit: [] } });
  if (rpc === 'pn2_highway_list_segments') return request.fulfill({ json: {
   segments: request.request().postDataJSON().requested_kind === 'pavement' ? pavement : []
  } });
  unexpected.push(rpc);
  return request.fulfill({ status: 403, json: { message: 'Only fixture reads are allowed' } });
 });
 await page.goto('/asset-history');
 const diagram = page.locator('.ah-diagram-card');
 await expect(page.locator('#roadnet-csv-trigger,#open-surface-ledger')).toHaveCount(0);
 await expect(diagram.getByText('สูงสุด 1 ช่อง', {exact:true})).toBeVisible();
 await expect(diagram.getByText('สูงสุด 3 ช่อง', {exact:true})).toBeVisible();
 const showRows = diagram.locator('#toggle-ah-segments');
 const details = diagram.locator('.ah-subtable-wrap');
 if (!(await details.isVisible())) await showRows.click();
 await expect(details.getByText('รวม 11 ม.', {exact:true})).toBeVisible();
 await expect(details.getByText('ไม่มีเกาะกลาง · 0 ม.', {exact:true})).toBeVisible();
 await expect(details.getByText('ตำบลทดสอบ / อำเภอทดสอบ / จังหวัดทดสอบ', {exact:true})).toBeVisible();
 await expect(details.getByText('ไม่ระบุ (–/–)', {exact:true})).toBeVisible();
 await expect(details.getByText('Conc.', {exact:true})).toBeVisible();
 await expect(details.getByText(/OLD-ASSET/)).toHaveCount(0);
 await expect(details.locator('tbody tr')).toHaveCount(2);
 await expect(details.getByText('NOT-THIS-SECTION', {exact:true})).toHaveCount(0);
 await expect(details.getByText('บัญชีผิวทาง', {exact:true})).toHaveCount(2);
 await page.evaluate(()=>document.fonts.ready);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 await diagram.locator('h2').scrollIntoViewIfNeeded();
 await info.attach('diagram-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await showRows.scrollIntoViewIfNeeded();
 await details.scrollIntoViewIfNeeded();
 await info.attach('pavement-rows-'+width,{body:await page.screenshot(),contentType:'image/png'});
 expect(seen).toContain('pn2_highway_list_segments');
 expect(unexpected).toEqual([]);
 expect(errors).toEqual([]);
});
