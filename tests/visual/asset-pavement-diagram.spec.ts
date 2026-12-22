import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, highwayLedgerKey, normalizeState } from '../../app.js';

const asset = { id: 'QA-ASSET-ROAD', routeNumber: '42', controlSection: '0201', sectionName: 'ช่วงทะเบียนปัจจุบัน ตอน 2' };
const route = { id: 'qa-road', route_code: '0042', official_name: 'สายทดสอบ', is_active: true };
const section = { id: 'qa-sec', route_id: route.id, section_code: '0201', section_name: 'ช่วงทะเบียนปัจจุบัน',
 km_start_m: 10000, km_end_m: 12000, is_active: true };
const contract = { id:'QA-HISTORY-01', contract:'QA-120/2569', title:'งานติดตั้งไฟฟ้าแสงสว่าง (ข้อมูลทดสอบ)', acceptanceDate:'2026-04-12',
 year:2569, funding:'DOH', workCode:'QA-290', actualCost:12345, note:'หมายเหตุทดสอบ',
 segments:[{ routeNumber:'42', controlSection:'0201', kmStart:'10+000', kmEnd:'11+000', direction:'LT' },{routeNumber:'42',controlSection:'0201',kmStart:'10+000',kmEnd:'12+000',direction:'LT+RT',workExtent:'coverage'}] };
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
   road_type: 'ทางหลัก', tambon: 'ตำบลเหนือ', amphoe: 'อำเภอเมืองทดสอบ', province: 'จังหวัดสมมุติ' },
 { ...record, id: 'same-km-parallel', survey_year: 2568, side: 'left', km_start_m: 10000, km_end_m: 11000,
   road_type: 'ทางขนาน', road_form: 'ทางเชื่อมทดสอบ', lanes_left: 1, lanes_right: 0, width_m: 5,
   surface_type: 'Conc.', lane_details: [{ lane: 'L1', surface_type: 'Conc.' }] },
 { ...record, id: 'archived', is_active: false, km_start_m: 10000, km_end_m: 11000, surface_type: 'ARCHIVED-ROW' },
 { ...record, id: 'partial', km_start_m: 11500, km_end_m: 12000, surface_type: 'Conc.' },
 { ...record, id: 'old', section_id: 'other', km_start_m: 10000, km_end_m: 12000,
   lanes_left: 9, lanes_right: 9, surface_type: 'NOT-THIS-SECTION' },
];

test.use({ serviceWorkers: 'block' });

test('Asset diagram reads recorded lanes and widths and retains unknown fields', async ({ page }, info) => {
 const widths = { 'desktop-reference': 1440, 'tablet-768': 768, 'mobile-390': 375 };
 const width = process.env.PN_ASSET_TEST_WIDTH ? Number(process.env.PN_ASSET_TEST_WIDTH) : widths[info.project.name];
 await page.setViewportSize({ width, height: 900 });
 const seen = [], unexpected = [], errors = [], pavementReads: (string|null)[] = [];
 page.on('pageerror', error => errors.push(error.message));
 await page.route('**/*', async request => {
  const url = new URL(request.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
   return request.continue();
  }
  if (!url.hostname.endsWith('.supabase.co')) return request.abort();
  const rpc = url.pathname.split('/').at(-1);
  seen.push(rpc);
  if (rpc === 'pn2_load_screen') return request.fulfill({ json: workspace });
  if (rpc === 'pn2_load_asset_history') {
   const {requested_route}=request.request().postDataJSON();
   const found=requested_route!=='0042';
   return request.fulfill({ json: {
   assets: [{...asset,contractCount:1}], asset:found?asset:null, years: [2569], fundingSources: [{id:'DOH',name:'กรมทางหลวง'}], contractRegistry: found?[contract]:[], unlinkedContracts: 0
  } });
  }
  if (rpc === 'pn2_highway_list_registry') return request.fulfill({ json: { routes: [route], sections: [section], audit: [] } });
  if (rpc === 'pn2_highway_pavement_distance_v1') return request.fulfill({json:{kind:'pavement-distance-v1',segments:pavement.map(({id,section_id,side,km_start_m,km_end_m,survey_year,is_active,road_type,lanes_left,lanes_right,lanes_total})=>({id,section_id,side,km_start_m,km_end_m,survey_year,is_active,road_type,lanes_left,lanes_right,lanes_total}))}});
  if (rpc === 'pn2_highway_list_segments') {
   const {requested_kind:kind,requested_section_id:section_id}=request.request().postDataJSON();
   if(kind==='pavement')pavementReads.push(section_id??null);
   return request.fulfill({json:{kind,section_id:section_id??null,segments:kind==='pavement'?pavement.filter(row=>!section_id||row.section_id===section_id):[]}});
  }
  // Startup also lists import metadata. This is a read-only RPC; disallow every other unexpected request.
  if (rpc === 'pn2_highway_list_import_batch') return request.fulfill({ json: { batch: null, rows: [], batches: [] } });
  unexpected.push(rpc);
  return request.fulfill({ status: 403, json: { message: 'Only fixture reads are allowed' } });
 });
 const mode=process.env.PN_ASSET_TEST_THEME === 'dark' ? 'dark' : 'light';
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),mode);
 await page.goto('/asset-history');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const select = page.locator('[name=historyAsset]');
 await expect(select.locator('option')).toHaveCount(1);
 await expect(select.locator('option')).toContainText('0042');
 await expect(select.locator('option').evaluate(o=>o.textContent?.replace(/\u00a0/g,' '))).resolves.toBe('ทล.0042  0201 ตอน ช่วงทะเบียนปัจจุบัน ระหว่าง กม.10+000 - กม.12+000');
 await expect(page.locator('.ah-contract-overlay')).toHaveCount(3);
 await expect(page.locator('.ah-contract-bar[data-coverage-only]')).toHaveCount(2);
 await expect(page.locator('.ah-contract-bar[data-coverage-only]').first()).toHaveAttribute('fill','none');
 await expect(page.locator('.ah-contract-overlay[aria-label*=ช่วงครอบคลุม]')).toHaveCount(2);
 const metric=page.locator('[data-section-two-lane-distance]');
 await expect(metric).toContainText('2.000');
 await expect(metric.locator('..')).toContainText('ยังไม่ครบตอนควบคุม');
 const diagram = page.locator('.ah-diagram-card');
 await expect(page.locator('#roadnet-csv-trigger,#open-surface-ledger')).toHaveCount(0);
 await expect(diagram.getByText('สูงสุด 1 ช่อง', {exact:true})).toBeVisible();
 await expect(page.locator('.ah-filter-card')).not.toContainText('ทะเบียน HDMS');
 await expect(page.locator('.ah-filter-card .hw-link-pill,.ah-hdms-context-strip')).toHaveCount(0);
 const registryJump=page.getByRole('button',{name:'เปิดในทะเบียนทางหลวง',exact:true});
 await expect(registryJump).toHaveAttribute('data-jump-highways',section.id);
 await expect(registryJump).toHaveAttribute('data-jump-route',/^0*42$/);
 await expect(registryJump).toHaveAttribute('data-jump-section','0201');
 if(width<=640){const box=await registryJump.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.height).toBeGreaterThanOrEqual(44);}
 await expect(diagram.getByText('สูงสุด 3 ช่อง', {exact:true})).toBeVisible();
 const showRows = diagram.locator('#toggle-ah-segments');
 const details = diagram.locator('.ah-subtable-wrap');
 const group=diagram.getByRole('group',{name:'รายละเอียดใต้แผนภาพสายทาง'});
 const disclosures=group.getByRole('button');
 await expect(disclosures).toHaveCount(2);
 for(const btn of await disclosures.all())await expect(btn).toHaveCSS('font-size','14px');
 const geometry=await group.evaluate(el=>Array.from(el.children,x=>({height:x.getBoundingClientRect().height,top:x.getBoundingClientRect().top,width:x.getBoundingClientRect().width,overflow:x.scrollWidth-x.clientWidth})));
 expect(geometry.every(x=>x.height>=44&&x.width>0&&x.overflow<=1)).toBeTruthy();
 expect(geometry[0].top===geometry[1].top).toBe(width>640);
 await expect(showRows).toHaveAttribute('aria-controls','ah-pavement-table');
 await expect(showRows).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#ah-pavement-table')).toBeHidden();
 await showRows.focus();
 await showRows.press('Enter');
 await expect(showRows).toBeFocused();
 await expect(showRows).toHaveAttribute('aria-expanded','true');
 await expect(details).toHaveAttribute('tabindex','0');
 const headings=details.locator('thead th');
 const headingsText=await headings.allTextContents();
 expect(headingsText).toEqual(['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','ช่องจราจร','พื้นที่']);
 await expect(details.getByText('ผิวทาง รวม 11 ม. · ไม่มีเกาะกลาง · 0 ม.',{exact:true})).toBeVisible();
 await expect(details.getByText('จ.สมมุติ · อ.เมืองทดสอบ · ต.เหนือ',{exact:true})).toBeVisible();
 await expect(details.locator('.hw-pav-total').filter({hasText:/^–$/})).toHaveCount(1);
 await expect(details.locator('.hw-surface-pill')).toHaveCount(0);
 await expect(details.locator('button,[data-row-details],[data-row-selector]')).toHaveCount(0);
 expect(pavementReads).toEqual([section.id]);
 await expect(details.getByText(/OLD-ASSET/)).toHaveCount(0);
 const ledgerRows = details.locator('tbody tr');
 await expect(ledgerRows).toHaveCount(3);
 await expect(ledgerRows.nth(0)).toContainText('ทางหลัก');
 await expect(ledgerRows.nth(1)).toContainText('10+000 – 11+000');
 await expect(ledgerRows.nth(1)).toContainText('ทางขนาน · ทางเชื่อมทดสอบ');
 await expect(ledgerRows.nth(1)).toContainText('ซ้าย 5 ม.');
 await expect(ledgerRows.nth(1).locator('.hw-pav-lane-count')).toHaveText('จำนวนช่องจราจร');
 await expect(ledgerRows.nth(1).getByRole('list',{name:'ซ้ายทาง'}).getByRole('listitem')).toHaveText(['L1Conc.']);
 await expect(ledgerRows.nth(1).getByRole('list',{name:'ขวาทาง'})).toHaveCount(0);
 await expect(ledgerRows.nth(2)).toContainText('11+500 – 12+000');
 await expect(details).not.toContainText('ARCHIVED-ROW');
 await expect(details.getByText('NOT-THIS-SECTION', {exact:true})).toHaveCount(0);
 const shownIds=await ledgerRows.evaluateAll(rows=>rows.map(row=>row.getAttribute('data-asset-pavement-segment')));
 expect(shownIds).toEqual(['cur','same-km-parallel','partial']);
 const sampleCells=['.hw-pav-route','.hw-pav-chain'];
 const assetCells=await Promise.all(sampleCells.map(c=>ledgerRows.first().locator(c).innerText()));
 const locality=async(row:typeof ledgerRows)=>(await row.locator('.hw-pav-location').innerText()).split('·').map(x=>x.trim()).sort();
 const assetLocality=await locality(ledgerRows.first());
 const laneSignature=async(row:typeof ledgerRows)=>row.evaluate(el=>({summary:el.querySelector('.hw-pav-lane-summary')?.textContent,chips:[...el.querySelectorAll('.hw-pav-lane-chip')].map(child=>child.textContent)}));
 const assetOneSide=await laneSignature(ledgerRows.nth(1));
 const assetMain=await laneSignature(ledgerRows.first());
 const layout=await ledgerRows.first().evaluate(row=>[...row.cells].map(cell=>cell.getBoundingClientRect().top));
 expect(width<=640?layout.every((top,i)=>i===0||top>layout[i-1]):layout.every(top=>top===layout[0])).toBe(true);
 const accent=ledgerRows.first().locator('.hw-pav-route');
 if(width<=640)await expect(ledgerRows.first()).toHaveCSS('border-inline-start-width','4px');
 else await expect(accent).toHaveCSS('box-shadow',/4px 0px/);
 await page.evaluate(()=>document.fonts.ready);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 await diagram.locator('h2').scrollIntoViewIfNeeded();
 await info.attach('diagram-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await showRows.scrollIntoViewIfNeeded();
 await details.scrollIntoViewIfNeeded();
 await info.attach('pavement-rows-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await details.focus();
 await expect(details).toBeFocused();
 await showRows.focus();
 await showRows.press('Space');
 await expect(showRows).toBeFocused();
 await expect(showRows).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#ah-pavement-table')).toBeHidden();
 const showKm=diagram.locator('#toggle-ah-all-km');
 await expect(showKm).toHaveAttribute('aria-controls','ah-readable-km');
 await showKm.focus();
 await showKm.press('Enter');
 await expect(showKm).toBeFocused();
 await expect(showKm).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('#ah-readable-km')).toBeVisible();
 await showKm.press('Space');
 await expect(showKm).toBeFocused();
 await expect(showKm).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('#ah-readable-km')).toBeHidden();
 const row=page.locator('.asset-history-table tbody tr').filter({hasText:contract.contract});
 const detail=row.locator('button[data-history-contract]');
 const identity=row.locator('.ah-history-identity');
 await expect(identity.locator('strong')).toHaveText(contract.title);
 await expect(identity).toContainText('10+000');
 await expect(identity).toContainText('ทั้งสองฝั่ง');
 await expect(identity).toContainText('1 กม.');
 await expect(page.locator('.asset-history-table .ah-year-group')).toContainText('2569');
 await expect(row).toContainText('12,345');
 await expect(detail).toHaveCount(1);
 await expect(detail).toBeVisible();
 await expect(detail.locator('svg')).toHaveCount(1);
 await expect(detail).toContainText('ดูรายละเอียด');
 if(width<=640){
  const manage=page.locator('.selection-toolbar[data-selection-for^="assetHistory:"] [data-selection-mode]');
  await manage.click();
  await expect(row.locator('[data-row-selector]')).toBeVisible();
  const [i,d]= (await Promise.all([identity.boundingBox(),detail.boundingBox()])).map(box=>box!);
  expect(d.y).toBeGreaterThanOrEqual(i.y+i.height-1);
 }
 await detail.click();
 await expect(page.locator('#modal[open]')).toBeVisible();
 await expect(page.locator('#modal[open]')).toContainText(contract.note);
 await page.locator('#modal [data-close]').click();
 await page.getByRole('button',{name:/เปิดในทะเบียนทางหลวง/}).click();
 await expect(page.locator('#app')).toHaveAttribute('data-screen','highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const mobileTable=page.locator('[data-hw-mobile-pane="table"]');
 if(await mobileTable.isVisible())await mobileTable.click();
 const registry=page.locator('table[data-table-owner="highways-pavement"]');
 await expect(registry).toBeVisible();
 // The operational registry has its own management selection and split lane/surface columns.
 await expect(registry.locator('thead th:has(input[type="checkbox"])')).toHaveCount(1);
 expect(await registry.locator('thead th:not(:has(input))').allTextContents()).toEqual(['สายทาง / ตอนควบคุม','ช่วง กม.','ช่องจราจร','ชนิดผิวทาง','พื้นที่','จัดการ']);
 const registryRow=registry.locator('[data-hw-select-pavement="cur"]');
 expect(await Promise.all(sampleCells.map(c=>registryRow.locator(c).innerText()))).toEqual(assetCells);
 expect(await locality(registryRow)).toEqual(assetLocality);
 expect(await laneSignature(registryRow)).toEqual(assetMain);
 await expect(registryRow.locator('.hw-pav-lane-count')).toHaveText('4 ช่องจราจร');
 const parallelRegistry=registry.locator('[data-hw-select-pavement="same-km-parallel"]');
 expect(await laneSignature(parallelRegistry)).toEqual(assetOneSide);
 await expect(parallelRegistry.locator('.hw-pav-lane-count')).toHaveText('1 ช่องจราจร');
 await expect(parallelRegistry.getByRole('list',{name:'ซ้ายทาง'}).getByRole('listitem')).toHaveText(['L1Conc.']);
 await expect(parallelRegistry.getByRole('list',{name:'ขวาทาง'})).toHaveCount(0);
 await expect(registry.locator('[data-hw-select-pavement="partial"] .hw-pav-lane-count')).toHaveText('ไม่ระบุจำนวนช่องจราจร');
 await expect(registry.locator('[data-hw-select-pavement="archived"]')).toHaveCount(0);
 await expect(registry.locator('.hw-surface-pill')).toHaveCount(0);
 expect(pavementReads).toEqual([section.id,null]);
 expect(seen).toContain('pn2_highway_list_segments');
 expect(unexpected).toEqual([]);
 expect(errors).toEqual([]);
});
