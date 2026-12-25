import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const SAVE_QA_SHOTS = process.env.PAV_QA_SCREENSHOTS === '1';
const SHOT_DIR = path.resolve('work/pavement-report-qa');

const DEPOT_KP = 'qa-depot-kp';
const DEPOT_NJ = 'qa-depot-nj';

const depots = [
  { id: DEPOT_KP, name: 'หมวดทางหลวงโคกโพธิ์' },
  { id: DEPOT_NJ, name: 'หมวดทางหลวงหนองจิก' }
];

const routes = [
  { id: 'qa-r-42', route_code: '0042', official_name: 'ปัตตานี - โคกโพธิ์', is_active: true },
  { id: 'qa-r-43', route_code: '0043', official_name: 'หาดใหญ่ - ปัตตานี', is_active: true }
];

const sections = [
  {
    id: 'qa-s-42-201',
    route_id: 'qa-r-42',
    section_code: '0201',
    section_name: 'นาจวก - ดอนยาง',
    km_start_m: 69759,
    km_end_m: 75000,
    is_active: true,
    depot_id: DEPOT_KP
  },
  {
    id: 'qa-s-43-301',
    route_id: 'qa-r-43',
    section_code: '0301',
    section_name: 'ปาแด - มะพร้าวต้นเดียว',
    km_start_m: 74000,
    km_end_m: 78000,
    is_active: true,
    depot_id: DEPOT_KP
  },
  {
    id: 'qa-s-43-302',
    route_id: 'qa-r-43',
    section_code: '0302',
    section_name: 'มะพร้าวต้นเดียว - ปูยุดบารู',
    km_start_m: 94000,
    km_end_m: 97000,
    is_active: true,
    depot_id: DEPOT_NJ
  }
];

const pavementRows = [
  {
    id: 'qa-pav-1',
    section_id: 'qa-s-42-201',
    km_start_m: 69759,
    km_end_m: 72000,
    is_active: true,
    lanes_total: 2,
    lanes_left: 1,
    lanes_right: 1,
    median_type: 'ไม่มีเกาะกลาง',
    median_width_m: null,
    eq: '',
    mission: 'ทางบำรุง',
    road_type: 'ทางหลัก',
    road_form: 'ทางหลัก',
    surface_type: 'AC.',
    tambon_name: 'โคกโพธิ์',
    amphoe_name: 'โคกโพธิ์',
    province_name: 'ปัตตานี',
    note: '',
    reference_geom: { type: 'LineString', coordinates: [[101.10, 6.72], [101.11, 6.73]] }
  },
  {
    id: 'qa-pav-2',
    section_id: 'qa-s-42-201',
    km_start_m: 72000,
    km_end_m: 73500,
    is_active: true,
    lanes_total: 4,
    lanes_left: 2,
    lanes_right: 2,
    median_type: 'เกาะกลางแบบดินถมยกขึ้น',
    median_width_m: 1.4,
    eq: 'ไม่มี',
    mission: 'ทางบำรุง',
    road_type: 'ทางหลัก',
    road_form: 'ทางขนาน',
    surface_type: 'AC.',
    lane_details: [
      { lane: 'L1', surface_type: 'Conc.' },
      { lane: 'L2', surface_type: 'AC.' },
      { lane: 'R1', surface_type: 'AC.' },
      { lane: 'R2', surface_type: 'Conc.' }
    ],
    tambon_name: 'โคกโพธิ์',
    amphoe_name: 'โคกโพธิ์',
    province_name: 'ปัตตานี',
    note: 'ทางขนาน (ซ้ายทาง)',
    reference_geom: { type: 'LineString', coordinates: [[101.11, 6.73], [101.12, 6.74]] }
  },
  {
    id: 'qa-pav-3',
    section_id: 'qa-s-43-301',
    km_start_m: 74000,
    km_end_m: 76500,
    is_active: true,
    lanes_total: 4,
    lanes_left: 2,
    lanes_right: 2,
    median_type: 'แบบกดเป็นร่อง',
    median_width_m: 3.0,
    eq: 'ไม่มี',
    mission: 'ทางบำรุง',
    road_type: 'ทางหลัก',
    road_form: 'ทางหลัก',
    surface_type: 'Mod. AC.',
    tambon_name: 'มะกรูด',
    amphoe_name: 'โคกโพธิ์',
    province_name: 'ปัตตานี',
    note: '',
    reference_geom: { type: 'LineString', coordinates: [[101.15, 6.75], [101.16, 6.76]] }
  },
  {
    id: 'qa-pav-4',
    section_id: 'qa-s-43-302',
    km_start_m: 94000,
    km_end_m: 97000,
    is_active: true,
    lanes_total: 2,
    lanes_left: 1,
    lanes_right: 1,
    median_type: 'ไม่มีเกาะกลาง',
    median_width_m: null,
    eq: '',
    mission: 'ทางบำรุง',
    road_type: 'ทางหลัก',
    road_form: 'ทางหลัก',
    surface_type: 'Conc.',
    tambon_name: 'บ่อทอง',
    amphoe_name: 'หนองจิก',
    province_name: 'ปัตตานี',
    note: '',
    reference_geom: { type: 'LineString', coordinates: [[101.20, 6.80], [101.22, 6.81]] }
  }
];

const ROADNET_HEADERS = [
  'เริ่ม', 'สิ้นสุด', 'ระยะทาง (กม.)', 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
  'ช่อง', 'ช่องซ้าย', 'ช่องขวา', 'ประเภทฉนวนกั้นกลาง', 'ความกว้างฉนวนกั้นกลาง',
  'Eq', 'ภารกิจ', 'ประเภททาง', 'ลักษณะทาง', 'ผิว',
  'ตำบล', 'อำเภอ', 'จังหวัด', 'หมายเหตุ'
];

const GENERAL_HEADER_TOKENS = [
  'ทางหลวงหมายเลข', 'หมายเลขควบคุม', 'ตอน', 'ระหว่าง', 'กม.', 'ระยะทางจริง  (กม.)', 'จำนวนช่องจราจร',
  'ชนิดผิวทางต่อ  2  ช่องจราจร', 'Conc.', 'AC.', 'Mod.  AC.', 'Cold  Mix', 'Micro  Seal', 'Slurry  Seal',
  'Cape  Seal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std.', 'รวมผิวลาดยาง', 'S.A.',
  'รวมระยะทางต่อ  2  ช่องจราจร', 'หมายเหตุ'
];

const workspace = applyWorkCodeCatalog(
  normalizeState({
    version: 1,
    revision: 0,
    years: [2569],
    projects: [],
    reports: [],
    settings: { highwayConfig: { pageSize: 10, features: { longdoMap: false } } }
  })
);

test.use({ serviceWorkers: 'block' });

function parseZipEntries(b: Buffer): Map<string, string> {
  let p = 0;
  const parts = new Map<string, string>();
  while (p + 4 <= b.length && b.readUInt32LE(p) === 0x04034b50) {
    const length = b.readUInt16LE(p + 26);
    const extra = b.readUInt16LE(p + 28);
    const len = b.readUInt32LE(p + 18);
    const start = p + 30 + length + extra;
    parts.set(b.toString('utf8', p + 30, p + 30 + length), b.toString('utf8', start, start + len));
    p = start + len;
  }
  expect(b.readUInt32LE(p)).toBe(0x02014b50);
  return parts;
}

async function setUiMode(page: Page, mode: 'light' | 'dark') {
  await page.evaluate(m => {
    const key = 'pn-weekly-ui-theme-v1';
    let cur = { theme: 'emerald', mode: m, fontSize: 16, motion: true };
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}');
      cur = { ...cur, ...parsed, mode: m };
    } catch {}
    localStorage.setItem(key, JSON.stringify(cur));
    const root = document.documentElement;
    root.dataset.uiTheme = cur.theme;
    root.dataset.uiMode = m;
    root.dataset.uiEffectiveMode = m;
    root.style.colorScheme = m;
  }, mode);
  await page.waitForTimeout(80);
}

async function capture(page: Page, name: string) {
  if (!SAVE_QA_SHOTS) return;
  await mkdir(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: false });
}

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => ({
    docScroll: document.documentElement.scrollWidth,
    docClient: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
    bodyClient: document.body.clientWidth
  }));
  expect(overflow.docScroll).toBeLessThanOrEqual(overflow.docClient + 1);
  expect(overflow.bodyScroll).toBeLessThanOrEqual(overflow.bodyClient + 1);
}

async function mockHighwayBackend(page: Page) {
  const unexpected: string[] = [];
  await page.route('**/*', r => {
    const req = r.request();
    const u = new URL(req.url());
    const rpc = u.pathname.split('/').at(-1) || '';
    if (['localhost', '127.0.0.1'].includes(u.hostname)) return r.continue();
    if (!u.hostname.endsWith('.supabase.co')) return r.abort();
    if (['pn2_load_screen', 'pn2_load_scope'].includes(rpc)) return r.fulfill({ json: workspace });
    if (rpc === 'pn2_load_branding') return r.fulfill({ json: {} });
    if (rpc === 'pn2_highway_list_registry') {
      return r.fulfill({
        json: { routes, sections, audit: [], depot_assignment_v1: true, depots }
      });
    }
    if (rpc === 'pn2_highway_list_segments') {
      const { requested_kind: kind, requested_section_id: section_id } = req.postDataJSON();
      return r.fulfill({
        json: {
          kind,
          section_id: section_id ?? null,
          row_decimal_station_v1: true,
          row_ledger_columns_v2: true,
          segments: kind === 'pavement' ? pavementRows : []
        }
      });
    }
    if (rpc === 'pn2_highway_pavement_distance_v1') {
      return r.fulfill({ json: { kind: 'pavement-distance-v1', segments: [] } });
    }
    if (rpc === 'pn2_highway_list_import_batch') {
      return r.fulfill({ json: { batch: null, rows: [] } });
    }
    unexpected.push(rpc);
    return r.abort();
  });
  return unexpected;
}

async function openPavementTab(page: Page) {
  await page.goto('/highways');
  await page.locator('[data-hw-tab="pavement"]').click();
  const reportBtn = page.locator('[data-hw-action="table-report"]');
  if (!await reportBtn.isVisible()) {
    const showTable = page.locator('[data-hw-mobile-pane="table"]');
    if (await showTable.isVisible()) await showTable.click();
  }
  await expect(reportBtn).toBeVisible();
  await expect(reportBtn).toBeEnabled();
  return reportBtn;
}

async function waitForPreviewReady(page: Page) {
  const frame = page.frameLocator('#hw-row-report-preview');
  await expect(page.locator('#hw-row-report-preview')).toBeVisible();
  await expect(frame.locator('.pavement-report-paper').first()).toBeVisible();
  await expect(page.locator('#hw-row-report-print')).toBeEnabled();
  await expect(page.locator('#hw-row-report-image')).toBeEnabled();
  return frame;
}

test('Pavement report dialog, A4 landscape preview, settings, XLSX/XML, image export, and responsive Light/Dark layout', async ({ page }, testInfo) => {
  const pageErrors: string[] = [];
  page.on('pageerror', err => pageErrors.push(err.message));

  await page.clock.setFixedTime(new Date('2026-12-21T18:00Z')); // 22-12-2569 in Asia/Bangkok
  const unexpected = await mockHighwayBackend(page);

  const reportBtn = await openPavementTab(page);
  await setUiMode(page, 'light');

  // Desktop toolbar keeps settings button separate and report button directly before transfer menu.
  if (testInfo.project.name === 'desktop-reference') {
    const settingsDesktop = page.locator('[data-hw-action="pavement-form-settings"]');
    await expect(settingsDesktop).toBeVisible();
    expect(await reportBtn.evaluate(el => el.nextElementSibling?.matches('details.hw-transfer-menu'))).toBe(true);
    await settingsDesktop.click();
    const standaloneModal = page.locator('#modal[open]');
    await expect(standaloneModal.locator('#hw-row-settings-template')).toHaveValue('general');
    await expect(standaloneModal.locator('#hw-row-settings-panel')).toBeVisible();
    await standaloneModal.locator('[data-close]').first().click();
  }

  // Open pavement report modal (defaults to 'general' / มาตรฐาน).
  await reportBtn.click();
  const modal = page.locator('#modal[open]');
  const choice = modal.locator('#hw-row-report-template');
  const save = modal.locator('#hw-row-report-xlsx');
  const print = modal.locator('#hw-row-report-print');
  const image = modal.locator('#hw-row-report-image');
  const settingsBtn = modal.locator('#hw-row-report-settings');
  const status = modal.locator('#hw-row-report-status');

  await expect(choice).toHaveValue('general');
  await expect(status).toContainText('ใช้ทุกรายการตามตัวกรองปัจจุบัน 4 รายการ · 3 ตอนควบคุม');
  const frame = await waitForPreviewReady(page);
  await expect(frame.locator('.pavement-report-paper')).toHaveCount(2); // 2 depots
  await expect(frame.locator('svg').first()).toContainText('ทางขนาน (ซ้ายทาง)');
  await expect(frame.locator('svg').first()).toContainText('22/12/2569');

  // Verify layout per project viewport.
  await assertNoHorizontalOverflow(page);
  if (testInfo.project.name === 'desktop-reference') {
    const metrics = await modal.evaluate(el => {
      const m = el.getBoundingClientRect();
      const btns = ['#hw-row-report-xlsx', '#hw-row-report-print', '#hw-row-report-image']
        .map(s => el.querySelector(s)!.getBoundingClientRect());
      return {
        modalWidth: m.width,
        vw: window.innerWidth,
        ys: btns.map(b => Math.round(b.top + b.height / 2)),
        gaps: [btns[1].left - btns[0].right, btns[2].left - btns[1].right]
      };
    });
    expect(metrics.modalWidth).toBeGreaterThan(700);
    expect(Math.max(...metrics.ys) - Math.min(...metrics.ys)).toBeLessThanOrEqual(2);
    expect(metrics.gaps[0]).toBeGreaterThanOrEqual(6);
    expect(metrics.gaps[1]).toBeGreaterThanOrEqual(6);

    await capture(page, 'desktop-light-general.png');

    // Settings panel toggle, 80-150% validation, separate localStorage key, and preview refresh.
    await settingsBtn.click();
    const panel = modal.locator('#hw-row-settings-panel');
    await expect(panel).toBeVisible();
    const width0 = modal.locator('[data-row-report-width="0"]');
    await expect(width0).toHaveValue('100');
    await width0.fill('160');
    await modal.locator('#hw-row-width-save').click();
    await expect(modal.locator('#hw-row-width-status')).toContainText('80–150%');
    await width0.fill('125');
    await capture(page, 'desktop-light-settings.png');
    await modal.locator('#hw-row-width-save').click();
    await expect(modal.locator('#hw-row-width-status')).toContainText('บันทึกค่ารูปแบบนี้แล้ว');
    await waitForPreviewReady(page);
    const stored = await page.evaluate(() => ({
      pav: JSON.parse(localStorage.getItem('pn-weekly:pavement-report-widths:v1') || 'null'),
      row: localStorage.getItem('pn-weekly:row-report-widths:v1')
    }));
    expect(stored.pav?.general?.[0]).toBe(125);
    expect(stored.pav?.general).toHaveLength(9);
    expect(stored.row).toBeNull();

    // Download ALL general XLSX and verify scaled col 1 vs reset col 1.
    const [allGenScaled] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(allGenScaled.suggestedFilename()).toBe('บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const allGenScaledParts = parseZipEntries(await readFile((await allGenScaled.path())!));
    const col1Scaled = Number(allGenScaledParts.get('xl/worksheets/sheet1.xml')?.match(/<col min="1" max="1" width="([^"]+)"/)?.[1]);

    // Reset width back to 100%.
    await modal.locator('#hw-row-width-reset').click();
    await modal.locator('#hw-row-width-save').click();
    await waitForPreviewReady(page);
    await settingsBtn.click();
    await expect(panel).toBeHidden();

    const [allGen] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(allGen.suggestedFilename()).toBe('บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const allGenParts = parseZipEntries(await readFile((await allGen.path())!));
    const genWb = allGenParts.get('xl/workbook.xml')!;
    const genS1 = allGenParts.get('xl/worksheets/sheet1.xml')!;
    const col1Orig = Number(genS1.match(/<col min="1" max="1" width="([^"]+)"/)?.[1]);
    expect(col1Scaled).toBeCloseTo(col1Orig * 1.25, 4);
    expect(genWb).toContain('หมวดทางหลวงโคกโพธิ์');
    expect(genWb).toContain('หมวดทางหลวงหนองจิก');
    expect(allGenParts.has('xl/worksheets/sheet3.xml')).toBe(false);
    for (const token of GENERAL_HEADER_TOKENS) expect(genS1).toContain(token);
    expect(genS1).toContain('ทางขนาน (ซ้ายทาง)');
    expect(genS1).toContain('ROUND(');
    expect(genS1).toContain('SUBSTITUTE(');
    expect(genS1).toContain('SUM(');
    // Mixed Conc.+AC. row allocates 2/2 = 1 lane share each in H and I.
    expect(genS1).toMatch(/ROUND\(F\d+\*2\/2,3\)/);
    expect(genS1).toContain('รวมทางบำรุง');
    expect(genS1).toContain('รวมระยะทางควบคุมทั้งสิ้น');

    // Switch to Roadnet in Dark mode and verify landscape preview + XLSX + multi-page ZIP image download.
    await setUiMode(page, 'dark');
    await choice.selectOption('roadnet');
    await waitForPreviewReady(page);
    await expect(frame.locator('.pavement-report-paper')).toHaveCount(3); // 3 sections
    await expect(frame.locator('svg').first()).toContainText('ทางขนาน (ซ้ายทาง)');
    await capture(page, 'desktop-dark-roadnet.png');

    // Verify preview print iframe uses A4 landscape @page rule and .pavement-report-paper.
    const srcdoc = (await modal.locator('#hw-row-report-preview').getAttribute('srcdoc'))!;
    expect(srcdoc).toContain('size:A4 landscape');
    expect(srcdoc).toContain('.pavement-report-paper');

    const [allRn] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(allRn.suggestedFilename()).toBe('บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const allRnParts = parseZipEntries(await readFile((await allRn.path())!));
    const rnWb = allRnParts.get('xl/workbook.xml')!;
    const rnS1 = allRnParts.get('xl/worksheets/sheet1.xml')!;
    expect(rnWb).toContain('0042 0201');
    expect(rnWb).toContain('0043 0301');
    expect(rnWb).toContain('0043 0302');
    for (const h of ROADNET_HEADERS) expect(rnS1).toContain(h);
    expect(rnS1).toContain('ทางขนาน (ซ้ายทาง)');
    expect(rnS1).toContain('ROUND(');
    expect(rnS1).toContain('SUBSTITUTE(');
    expect(rnS1).toContain('SUM(');

    // Download multi-page images (.zip)
    const [rnZip] = await Promise.all([page.waitForEvent('download'), image.click()]);
    expect(rnZip.suggestedFilename()).toBe('บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_22-12-2569.zip');
    expect(parseZipEntries(await readFile((await rnZip.path())!)).size).toBe(3);

    await modal.locator('[data-close]').first().click();

    // Depot filter (หมวดทางหลวงโคกโพธิ์): verify General & Roadnet exact filenames + sheet counts.
    await setUiMode(page, 'light');
    const fold = page.locator('.hw-filter-bar [data-pn-fold-toggle]');
    const ensureFilterOpen = async (trigger: ReturnType<Page['locator']>) => {
      if (!await trigger.isVisible()) await fold.click();
      await trigger.click();
    };
    await ensureFilterOpen(page.locator('#hw-pav-depot-choice-trigger'));
    await page.locator('#hw-pav-depot-choice-list').getByRole('option', { name: 'หมวดทางหลวงโคกโพธิ์', exact: true }).click();
    await reportBtn.click();
    await expect(choice).toHaveValue('general');
    await choice.selectOption('roadnet');
    await waitForPreviewReady(page);
    await expect(frame.locator('.pavement-report-paper')).toHaveCount(2);

    const [depotRn] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(depotRn.suggestedFilename()).toBe('บัญชีลักษณะผิวทาง__หมวดทางหลวงโคกโพธิ์_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const depotRnParts = parseZipEntries(await readFile((await depotRn.path())!));
    expect(depotRnParts.get('xl/workbook.xml')).toContain('0042 0201');
    expect(depotRnParts.get('xl/workbook.xml')).toContain('0043 0301');
    expect(depotRnParts.has('xl/worksheets/sheet3.xml')).toBe(false);

    await choice.selectOption('general');
    await waitForPreviewReady(page);
    await expect(frame.locator('.pavement-report-paper')).toHaveCount(1);
    const [depotGen] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(depotGen.suggestedFilename()).toBe('บัญชีรายละเอียดลักษณะผิวทาง_หมวดทางหลวงโคกโพธิ์_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const depotGenParts = parseZipEntries(await readFile((await depotGen.path())!));
    expect(depotGenParts.get('xl/workbook.xml')).toContain('หมวดทางหลวงโคกโพธิ์');
    expect(depotGenParts.has('xl/worksheets/sheet2.xml')).toBe(false);

    // Single-page PNG image download.
    const [depotPng] = await Promise.all([page.waitForEvent('download'), image.click()]);
    expect(depotPng.suggestedFilename()).toBe('บัญชีรายละเอียดลักษณะผิวทาง_หมวดทางหลวงโคกโพธิ์_ข้อมูล_ณ_วันที่_22-12-2569.png');
    const pngBytes = await readFile((await depotPng.path())!);
    expect(pngBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');

    await modal.locator('[data-close]').first().click();

    // Clear depot filter, select single control section (0042 0201): verify exact filenames for both formats.
    await ensureFilterOpen(page.locator('#hw-pav-depot-choice-trigger'));
    await page.locator('#hw-pav-depot-choice-list').getByRole('option', { name: 'หมวดทางหลวง (ทั้งหมด)' }).click();
    await ensureFilterOpen(page.locator('#hw-pav-section-choice-trigger'));
    await page.locator('#hw-pav-section-choice-list').getByRole('option', { name: /นาจวก - ดอนยาง/ }).click();
    await reportBtn.click();
    await expect(choice).toHaveValue('general');
    await waitForPreviewReady(page);
    const [secGen] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(secGen.suggestedFilename()).toBe('บัญชีรายละเอียดลักษณะผิวทาง_ทล.0042_0201_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const secGenParts = parseZipEntries(await readFile((await secGen.path())!));
    expect(secGenParts.get('xl/workbook.xml')).toContain('0042 0201');
    expect(secGenParts.has('xl/worksheets/sheet2.xml')).toBe(false);

    await choice.selectOption('roadnet');
    await waitForPreviewReady(page);
    const [secRn] = await Promise.all([page.waitForEvent('download'), save.click()]);
    expect(secRn.suggestedFilename()).toBe('บัญชีลักษณะผิวทาง_ทล.0042_0201_ข้อมูล_ณ_วันที่_22-12-2569.xlsx');
    const secRnParts = parseZipEntries(await readFile((await secRn.path())!));
    expect(secRnParts.get('xl/workbook.xml')).toContain('0042 0201');
    expect(secRnParts.has('xl/worksheets/sheet2.xml')).toBe(false);
    await modal.locator('[data-close]').first().click();
  }

  if (testInfo.project.name === 'tablet-768') {
    await capture(page, 'tablet-light-general.png');
    await setUiMode(page, 'dark');
    await choice.selectOption('roadnet');
    await waitForPreviewReady(page);
    await assertNoHorizontalOverflow(page);
    await capture(page, 'tablet-dark-roadnet.png');
    await modal.locator('[data-close]').first().click();
  }

  if (testInfo.project.name === 'mobile-390') {
    const assertMobileButtons = async () => {
      const boxes = await modal.evaluate(el => {
        return ['#hw-row-report-xlsx', '#hw-row-report-print', '#hw-row-report-image']
          .map(s => {
            const btn = el.querySelector(s) as HTMLElement;
            const r = btn.getBoundingClientRect();
            return { id: s, width: r.width, height: r.height, top: r.top, shortLabel: btn.dataset.shortLabel };
          });
      });
      expect(boxes.map(b => b.shortLabel)).toEqual(['Excel', 'PDF', 'ภาพ']);
      for (const b of boxes) {
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
      expect(Math.max(...boxes.map(b => b.width)) - Math.min(...boxes.map(b => b.width))).toBeLessThanOrEqual(2);
      expect(Math.max(...boxes.map(b => b.top)) - Math.min(...boxes.map(b => b.top))).toBeLessThanOrEqual(2);
    };

    await assertMobileButtons();
    await capture(page, 'mobile-390-light.png');

    await setUiMode(page, 'dark');
    await waitForPreviewReady(page);
    await assertNoHorizontalOverflow(page);
    await assertMobileButtons();
    await capture(page, 'mobile-390-dark.png');

    // Narrow 320px check.
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(100);
    await setUiMode(page, 'light');
    await assertNoHorizontalOverflow(page);
    await assertMobileButtons();
    await capture(page, 'mobile-320-light.png');

    await modal.locator('[data-close]').first().click();
  }

  expect(unexpected).toEqual([]);
  expect(pageErrors).toEqual([]);
});
