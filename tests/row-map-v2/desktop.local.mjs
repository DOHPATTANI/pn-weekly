import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { applyWorkCodeCatalog, normalizeState } from '../../dist/app.js';
import { chromiumLaunchOptions } from '../../tools/test-runtime.mjs';
import { createPGliteSupabaseFixture, installPGliteSupabaseFixture } from '../pglite-supabase-fixture.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = path.join(ROOT, 'dist');
const UID = '00000000-0000-0000-0000-000000000001';
const SECTION_ID = 'qa-row-v2-section';
const ROUTE_ID = 'qa-row-v2-route';
const EXISTING_ROW_ID = 'qa-row-v2-existing';
const PROOF_DIR = process.env.PN_PROOF_DIR || '';

// Valid 1x1 light slate (#e8eef2) PNG for offline OSM tile fulfillment.
const TILE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN48e4TAAWKAskksmNxAAAAAElFTkSuQmCC',
  'base64'
);

// Minimal offline Longdo Map v3 test double for verifying confirmed placement readback on /highways.
const LONGDO_TEST_SDK = `
class Overlay {
  constructor(value, options) { this.value = value; this.options = options || {}; }
  location() { return this.value; }
}
window.__qaLongdoOverlays = [];
window.longdo = {
  Layers: { NORMAL: { name: 'normal' } },
  LineStyle: { Solid: 'solid' },
  EventName: { OverlayClick: 'overlayClick', Zoom: 'zoom', Location: 'location', Drop: 'drop', Resize: 'resize', Rotate: 'rotate', Pitch: 'pitch' },
  Polyline: Overlay,
  Marker: Overlay,
  Map: class {
    constructor({ placeholder }) {
      this.events = {};
      this.overlays = [];
      this.wrap = document.createElement('div');
      this.wrap.dataset.qaLongdo = 'ready';
      this.wrap.style.cssText = 'position:absolute;inset:0;background:#e6eff3';
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      this.badge = document.createElement('span');
      this.badge.textContent = 'Longdo Readback View (QA Offline)';
      this.badge.style.cssText = 'position:absolute;bottom:8px;left:8px;padding:3px 8px;background:#fff;color:#123a32;font-size:12px;border:1px solid #94aea3;border-radius:4px';
      this.wrap.append(this.canvas, this.badge);
      placeholder.append(this.wrap);
      const draw = () => {
        const w = Math.max(this.wrap.clientWidth, 320), h = Math.max(this.wrap.clientHeight, 220);
        this.canvas.width = w; this.canvas.height = h;
        const ctx = this.canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        const lines = this.overlays.filter(o => Array.isArray(o.value));
        const pts = lines.flatMap(o => o.value);
        if (!pts.length) return;
        const xs = pts.map(p => p.lon), ys = pts.map(p => p.lat);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
        const scale = Math.min((w - 64) / Math.max(maxX - minX, 1e-6), (h - 64) / Math.max(maxY - minY, 1e-6));
        for (const o of lines) {
          ctx.strokeStyle = o.options.lineColor || '#0f766e';
          ctx.lineWidth = o.options.lineWidth || 4;
          ctx.beginPath();
          o.value.forEach((p, idx) => ctx[idx ? 'lineTo' : 'moveTo'](w / 2 + (p.lon - midX) * scale, h / 2 - (p.lat - midY) * scale));
          ctx.stroke();
        }
      };
      this.Event = {
        bind: (name, fn) => {
          if (name === 'ready') queueMicrotask(fn);
          else this.events[name] = fn;
        },
        unbind: name => { delete this.events[name]; }
      };
      this.Overlays = {
        add: o => { this.overlays.push(o); window.__qaLongdoOverlays.push(o); draw(); },
        remove: o => {
          this.overlays = this.overlays.filter(item => item !== o);
          window.__qaLongdoOverlays = window.__qaLongdoOverlays.filter(item => item !== o);
          draw();
        }
      };
      this.zoomRange = () => {};
      this.location = () => ({ lon: 101.205, lat: 6.86 });
      this.zoom = () => 15;
      this.bound = () => {};
      this.resize = draw;
      this.Renderer = { remove: () => this.wrap.remove() };
    }
  }
};
`;

const ROW_V2_MIGRATIONS = [
  '20261221015308_pavement_lane_total.sql',
  '20261221015320_highway_maintenance_depot_registry.sql',
  '20261221020735_pavement_side_compatibility.sql',
  '20261221020909_pavement_drop_side.sql',
  '20261221021118_row_retire_side_legal_reference.sql',
  '20261221021222_row_map_scoped_read_save_v2.sql',
  '20261221021234_row_ordinary_edit_map_cas_v1.sql'
];

async function createRowV2Database() {
  const db = await createPGliteSupabaseFixture();
  try {
    await installPGliteSupabaseFixture(db);
  const schema = (await readFile(path.join(ROOT, 'supabase', 'schema.sql'), 'utf8')).replace(/\r\n/g, '\n');
  await db.exec(schema);
  const hasV2 = (await db.query("select to_regprocedure('public.pn2_highway_read_row_map_editor_v2(text,text)') as fn")).rows[0].fn !== null;
  if (!hasV2) {
    for (const file of ROW_V2_MIGRATIONS) {
      let sql;
      try {
        sql = await readFile(path.join(ROOT, 'supabase', 'migrations', file), 'utf8');
      } catch {
        sql = execFileSync('git', ['show', `origin/main:supabase/migrations/${file}`], {
          cwd: ROOT,
          encoding: 'utf8',
          maxBuffer: 10_000_000
        });
      }
      await db.exec(sql.replace(/\r\n/g, '\n'));
    }
  }
  const refGeometry = {
    type: 'LineString',
    coordinates: [
      [101.200, 6.860],
      [101.2025, 6.860],
      [101.205, 6.860],
      [101.2075, 6.860],
      [101.210, 6.860]
    ]
  };
  await db.query(
    `insert into public.doh_highway_routes(id, workspace_id, route_code, official_name, source_system, is_active)
     values ($1, $2, '0042', 'ทล.0042 (ข้อมูลทดสอบ)', 'doh_roadnet', true)`,
    [ROUTE_ID, UID]
  );
  await db.query(
    `insert into public.doh_highway_control_sections(
       id, workspace_id, route_id, section_code, section_name, km_start_m, km_end_m,
       source_system, km_direction_status, geometry_revision, reference_geom, is_active
     ) values ($1, $2, $3, '0201', 'ตอนควบคุมทดสอบเขตทาง', 10000, 12000, 'doh_roadnet', 'ascending', 1, $4::jsonb, true)`,
    [SECTION_ID, UID, ROUTE_ID, JSON.stringify(refGeometry)]
  );
  const basisRes = await db.query(
    `select encode(sha256(convert_to((public.pn2_row_map_section_source_v2($1)->'basis')::text, 'UTF8')), 'hex') as basis`,
    [SECTION_ID]
  );
  const basisIdentity = basisRes.rows[0].basis;
  await db.query(
    `insert into public.doh_highway_row_map_scope_v2(
       workspace_id, section_id, section_basis_identity, read_enabled, allow_create, allow_existing_rows
     ) values ($1, $2, $3, true, true, true)`,
    [UID, SECTION_ID, basisIdentity]
  );
  await db.query(
    `insert into public.doh_highway_row_map_width_evidence_v2(
       id, workspace_id, section_id, km_start_m, km_end_m, left_width_m, right_width_m,
       section_basis_identity, artifact_sha256, source_record_key, active
     ) values ($1, $2, $3, 10000, 11000, 20, 20, $4, $5, 'QA-EVIDENCE-1', true)`,
    ['qa-ev-1', UID, SECTION_ID, basisIdentity, 'a'.repeat(64)]
  );
  await db.query(
    `insert into public.doh_highway_row_segments(
       id, workspace_id, section_id, km_start_m, km_end_m, row_width_left_m, row_width_right_m, is_active
     ) values ($1, $2, $3, 11000, 12000, 15, 15, true)`,
    [EXISTING_ROW_ID, UID, SECTION_ID]
  );
  const road = { id: ROUTE_ID, route_code: '0042', official_name: 'ทล.0042 (ข้อมูลทดสอบ)', source_system: 'doh_roadnet', is_active: true };
  const section = {
    id: SECTION_ID,
    route_id: ROUTE_ID,
    section_code: '0201',
    section_name: 'ตอนควบคุมทดสอบเขตทาง',
    km_start_m: 10000,
    km_end_m: 12000,
    source_system: 'doh_roadnet',
    km_direction_status: 'ascending',
    geometry_revision: 1,
    reference_geom: refGeometry,
    is_active: true
  };
  return { db, road, section, refGeometry };
  } catch (err) {
    await db.close();
    throw err;
  }
}

async function startDistServer() {
  const manifest = JSON.parse(await readFile(path.join(ROOT, 'src', 'manifest.json'), 'utf8'));
  const allowed = new Set([
    'index.html',
    '404.html',
    'manifest.webmanifest',
    'styles.css',
    'row-leaflet.css',
    'THSarabun.ttf',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/apple-touch-icon.png',
    ...Object.keys(manifest)
  ]);
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.ttf': 'font/ttf',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json; charset=utf-8'
  };
  const server = createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const trimmed = pathname.replace(/^\/pn-weekly(?=\/|$)/, '').replace(/^\/+/, '');
    const target = !trimmed || !path.extname(trimmed) ? 'index.html' : trimmed;
    if (!allowed.has(target)) {
      res.writeHead(404).end('Not found');
      return;
    }
    const body = await readFile(path.join(DIST, target));
    res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

test('ROW map v2 desktop Chromium end-to-end with PGlite and built dist', async () => {
  let db, server, browser;
  const workspace = applyWorkCodeCatalog(normalizeState({
    version: 1,
    revision: 0,
    projects: [],
    contractors: [],
    years: [2569],
    reports: [],
    settings: { highwayConfig: { features: { longdoMap: true }, longdoApiKey: 'qa-longdo-key' } }
  }));

  let readCalls = 0;
  let saveAttempts = 0;
  let saveSuccesses = 0;
  const unexpectedHosts = [];
  const unexpectedRpcs = [];
  const pageErrors = [];

  try {
    const dbSetup = await createRowV2Database();
    db = dbSetup.db;
    const { road, section } = dbSetup;
    const srv = await startDistServer();
    server = srv.server;
    const origin = srv.origin;
    const launch = process.env.CHROMIUM_PATH && !process.env.PN_CHROMIUM
      ? { executablePath: process.env.CHROMIUM_PATH }
      : chromiumLaunchOptions(chromium);
    browser = await chromium.launch({ headless: true, ...launch, args: ['--no-sandbox'] });
    const context = await browser.newContext({ viewport: { width: 1280, height: 920 }, colorScheme: 'light', serviceWorkers: 'block' });
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === 'tile.openstreetmap.org') {
        return route.fulfill({ status: 200, contentType: 'image/png', body: TILE_PNG });
      }
      if (url.hostname === 'api.longdo.com') {
        return route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: LONGDO_TEST_SDK });
      }
      if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
        return route.abort();
      }
      if (!url.hostname.endsWith('.supabase.co')) {
        unexpectedHosts.push(url.hostname);
        return route.abort();
      }
      const rpc = url.pathname.split('/').at(-1);
      const body = req.postDataJSON() || {};
      if (rpc === 'pn2_load_screen' || rpc === 'pn2_load_scope') return route.fulfill({ json: workspace });
      if (rpc === 'pn2_load_branding') return route.fulfill({ json: {} });
      if (rpc === 'pn2_highway_pavement_distance_v1') return route.fulfill({ json: { kind: 'pavement-distance-v1', segments: [] } });
      if (rpc === 'pn2_highway_list_import_batch') return route.fulfill({ json: { batch: null, rows: [] } });
      if (rpc === 'pn2_highway_list_registry') return route.fulfill({ json: { routes: [road], sections: [section], audit: [] } });
      if (rpc === 'pn2_highway_list_segments') {
        await db.exec('set role anon');
        try {
          const res = await db.query('select public.pn2_highway_list_segments($1, $2, $3) as v', [
            body.requested_section_id ?? null,
            body.requested_kind || 'pavement',
            body.requested_survey_year ?? null
          ]);
          return route.fulfill({ json: res.rows[0].v });
        } finally {
          await db.exec('reset role');
        }
      }
      if (rpc === 'pn2_highway_read_row_map_editor_v2') {
        readCalls++;
        await db.exec('set role anon');
        try {
          const res = await db.query('select public.pn2_highway_read_row_map_editor_v2($1, $2) as v', [
            body.target_section_id,
            body.target_segment_id ?? null
          ]);
          return route.fulfill({ json: res.rows[0].v });
        } finally {
          await db.exec('reset role');
        }
      }
      if (rpc === 'pn2_highway_save_row_map_editor_v2') {
        saveAttempts++;
        await db.exec('set role anon');
        try {
          const res = await db.query('select public.pn2_highway_save_row_map_editor_v2($1, $2, $3::jsonb, $4::jsonb) as v', [
            body.target_section_id,
            body.target_segment_id ?? null,
            JSON.stringify(body.expected),
            JSON.stringify(body.payload)
          ]);
          saveSuccesses++;
          return route.fulfill({ json: res.rows[0].v });
        } catch (err) {
          return route.fulfill({ status: 409, json: { code: err.code || '40001', message: err.message } });
        } finally {
          await db.exec('reset role');
        }
      }
      unexpectedRpcs.push(rpc);
      return route.abort();
    });

    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', err => pageErrors.push(err.message));

    // (1) Open /highways -> ROW tab -> Add ROW -> Manage on map
    await page.goto(`${origin}/highways`);
    await page.locator('[data-hw-tab="row"]').click();
    await page.locator(`[data-hw-select-row="${EXISTING_ROW_ID}"]`).waitFor();
    await page.locator('[data-hw-add-row-entry]').click();
    const csvForm = page.locator('#pn-csv-form');
    await csvForm.waitFor();
    const chooseAddChoice = async (key, label) => {
      await csvForm.locator(`#hw-row-add-${key}-trigger`).click();
      const pop = csvForm.locator(`#hw-row-add-${key}-popup`);
      await pop.getByRole('option', { name: label }).click();
      await pop.waitFor({ state: 'hidden' });
    };
    await chooseAddChoice('route', /0042/);
    await chooseAddChoice('section', /0201/);
    await csvForm.locator('[data-row-map-add]').click();

    const dialog = page.locator('dialog[aria-labelledby="row-area-title"]');
    await dialog.waitFor();
    const mapStatus = dialog.locator('[data-row-map-status]');
    await page.waitForFunction(() => document.querySelector('[data-row-map-status]')?.textContent.includes('แผนที่ OpenStreetMap พร้อมใช้งาน'));

    const stationText = await dialog.locator('[data-station]').textContent();
    assert.match(stationText, /ทล\. 0042 ตอน 0201/);
    assert.match(stationText, /10\+000 – 12\+000/);

    const toolbar = dialog.locator('[data-row-map-toolbar]');
    const basemap = dialog.locator('[data-row-basemap]');
    const toolbarBox = await toolbar.boundingBox();
    const basemapBox = await basemap.boundingBox();
    assert.ok(toolbarBox && basemapBox);
    assert.ok(toolbarBox.x + toolbarBox.width <= basemapBox.x, 'Tool rail is left of the map');
    assert.ok(basemapBox.width > toolbarBox.width * 1.5 && basemapBox.height >= 330, 'Map is the dominant panel');
    assert.doesNotMatch(await dialog.textContent(), /ร่าง|ตัวอย่าง/, 'No draft or sample wording in UI');

    const startBtn = dialog.locator('[data-row-start]');
    assert.equal(await startBtn.textContent(), 'สร้างแนวใหม่');
    const moveBtn = toolbar.getByRole('button', { name: 'ย้ายจุด', exact: true });
    const addBtn = toolbar.getByRole('button', { name: 'เพิ่มจุด', exact: true });
    const removeBtn = toolbar.getByRole('button', { name: 'ลบจุด', exact: true });
    const cutBtn = toolbar.getByRole('button', { name: 'ตัดเส้น', exact: true });
    const undoBtn = toolbar.getByRole('button', { name: 'ย้อนกลับ', exact: true });
    const redoBtn = toolbar.getByRole('button', { name: 'ทำซ้ำ', exact: true });
    for (const btn of [moveBtn, addBtn, removeBtn, cutBtn, undoBtn, redoBtn]) {
      assert.equal(await btn.isVisible(), true);
      assert.equal(await btn.isDisabled(), true);
      assert.match(await btn.getAttribute('title'), /สร้างแนวใหม่|แก้ไขแนวเดิม/);
    }
    const reasonText = await dialog.locator('[data-row-toolbar-reason]').textContent();
    assert.match(reasonText, /สร้างแนวใหม่/);
    assert.match(await mapStatus.textContent(), /ไม่ได้ใช้ OSRM นำทาง/);
    assert.match(await mapStatus.textContent(), /Longdo/);
    assert.equal(await basemap.locator('[data-row-leaflet-handle="mid"]').count(), 0, 'No forced + handles in view mode');

    // Fill target ROW span (10+000 - 11+000, widths 17 / 19 matching seeded width evidence)
    await dialog.locator('[data-row-form="start"]').fill('10+000');
    await dialog.locator('[data-row-form="end"]').fill('11+000');
    await dialog.locator('[data-row-form="left"]').fill('17');
    await dialog.locator('[data-row-form="right"]').fill('19');
    await dialog.locator('[data-row-apply-stations]').click();

    await basemap.locator('path.pn-row-area-left').waitFor();
    await basemap.locator('path.pn-row-area-right').waitFor();
    const rightLayer = dialog.locator('[data-row-layer="right"]');
    await rightLayer.click();
    await basemap.locator('path.pn-row-area-right').waitFor({ state: 'detached' });
    assert.equal(await rightLayer.getAttribute('aria-pressed'), 'false');
    assert.equal(await basemap.locator('path.pn-row-area-left').count(), 1);
    await rightLayer.click();
    await basemap.locator('path.pn-row-area-right').waitFor();
    await dialog.locator('[data-row-review="width"]').click();
    assert.match(await dialog.locator('[data-row-review-result]').textContent(), /ซ้าย 17.*ขวา 19.*รวม 36/);
    await dialog.locator('[data-row-review="junction"]').click();
    assert.match(await dialog.locator('[data-row-review-result]').textContent(), /รอยต่อ/);

    // (2) Click "สร้างแนวใหม่" -> tools enable -> drag A/B updates numeric coords during drag without panning map or changing KM
    await startBtn.click();
    assert.equal(await dialog.locator('[name="row-mode"][value="free"]').isChecked(), true);
    for (const btn of [moveBtn, addBtn, removeBtn, cutBtn]) {
      assert.equal(await btn.isDisabled(), false);
    }
    assert.equal(await undoBtn.isDisabled(), true);
    assert.match(await undoBtn.getAttribute('title'), /ยังไม่มีประวัติ/);
    assert.equal(await redoBtn.isDisabled(), true);
    assert.match(await redoBtn.getAttribute('title'), /ยังไม่มีรายการ/);

    const coordA = dialog.locator('[data-coordinate="0"]');
    const coordB = dialog.locator('[data-coordinate="1"]');
    const kmStartInput = dialog.locator('[data-row-form="start"]');
    const kmEndInput = dialog.locator('[data-row-form="end"]');
    const paneTransform = () => basemap.locator('.leaflet-map-pane').evaluate(el => getComputedStyle(el).transform);

    const initialB = await coordB.inputValue();
    await toolbar.getByRole('button', { name: 'ต่อเส้น', exact: true }).click();
    await basemap.click({ position: { x: 100, y: 100 } });
    assert.notEqual(await coordB.inputValue(), initialB);
    assert.equal(await kmEndInput.inputValue(), '11+000');
    await undoBtn.click();
    assert.equal(await coordB.inputValue(), initialB);
    await redoBtn.click();
    assert.notEqual(await coordB.inputValue(), initialB);
    await dialog.locator('[data-row-reset]').click();
    assert.equal(await coordB.inputValue(), initialB);
    await moveBtn.click();
    await page.waitForFunction(() => document.querySelector('[data-row-map-status]')?.textContent.includes('แผนที่ OpenStreetMap พร้อมใช้งาน'));

    const handleBBox = await basemap.locator('[data-row-leaflet-handle="b"]').boundingBox();
    assert.ok(handleBBox);
    const coordBBefore = await coordB.inputValue();
    const mapPaneBefore = await paneTransform();
    await page.mouse.move(handleBBox.x + handleBBox.width / 2, handleBBox.y + handleBBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBBox.x + handleBBox.width / 2 + 24, handleBBox.y + handleBBox.height / 2 - 28, { steps: 6 });
    const coordBDuringDrag = await coordB.inputValue();
    const mapPaneDuringDrag = await paneTransform();
    assert.notEqual(coordBDuringDrag, coordBBefore, 'Endpoint B coordinate input must update live during drag');
    assert.equal(mapPaneDuringDrag, mapPaneBefore, 'Basemap must not pan while dragging marker B');
    await page.mouse.up();
    assert.equal(await kmStartInput.inputValue(), '10+000');
    assert.equal(await kmEndInput.inputValue(), '11+000');
    assert.equal(await undoBtn.isDisabled(), false);

    // Undo endpoint B drag back to defaults, then test dragging endpoint A too
    await undoBtn.click();
    assert.equal(await coordB.inputValue(), coordBBefore);
    const handleABBox = await basemap.locator('[data-row-leaflet-handle="a"]').boundingBox();
    assert.ok(handleABBox);
    const coordABefore = await coordA.inputValue();
    await page.mouse.move(handleABBox.x + handleABBox.width / 2, handleABBox.y + handleABBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleABBox.x + handleABBox.width / 2 - 18, handleABBox.y + handleABBox.height / 2 - 24, { steps: 6 });
    const coordADuringDrag = await coordA.inputValue();
    assert.notEqual(coordADuringDrag, coordABefore, 'Endpoint A coordinate input must update live during drag');
    assert.equal(await paneTransform(), mapPaneBefore, 'Basemap must not pan while dragging marker A');
    await page.mouse.up();
    assert.equal(await kmStartInput.inputValue(), '10+000');
    assert.equal(await kmEndInput.inputValue(), '11+000');
    await undoBtn.click();
    assert.equal(await coordA.inputValue(), coordABefore);

    // Test Add tool by clicking directly on the map (~5m north of segment 0, inside 17m left-width envelope)
    await toolbar.getByRole('button', { name: 'ซูมช่วง A–B', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('[data-row-map-status]')?.textContent.includes('แผนที่ OpenStreetMap พร้อมใช้งาน'));
    await addBtn.click();
    assert.equal(await addBtn.getAttribute('aria-pressed'), 'true');
    assert.ok((await basemap.locator('[data-row-leaflet-handle="mid"]').count()) >= 1);
    const verticesBeforeAdd = await basemap.locator('[data-row-leaflet-handle="vertex"]').count();
    const aNow = await basemap.locator('[data-row-leaflet-handle="a"]').boundingBox();
    const v1Now = await basemap.locator('[data-row-leaflet-handle="vertex"]').first().boundingBox();
    assert.ok(aNow && v1Now);
    const clickX = (aNow.x + aNow.width / 2 + v1Now.x + v1Now.width / 2) / 2;
    const clickY = aNow.y + aNow.height / 2 - 4;
    await page.mouse.click(clickX, clickY);
    await page.waitForFunction(n => document.querySelectorAll('[data-row-leaflet-handle="vertex"]').length === n, verticesBeforeAdd + 1);

    if (PROOF_DIR) {
      await mkdir(PROOF_DIR, { recursive: true });
      await dialog.evaluate(el => { el.scrollTop = 0; });
      await page.screenshot({ path: path.join(PROOF_DIR, 'ws5-proof-1.png') });
    }

    // Test Cut tool on the newly inserted vertex (2-click cut on vertex, then undo -> redo -> undo so valid offset remains)
    await cutBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="mid"]').count(), 0, 'Cut tool must hide + handles');
    const addedVertex = basemap.locator('[data-row-leaflet-handle="vertex"][data-vertex-index="1"]');
    await addedVertex.waitFor();
    await addedVertex.scrollIntoViewIfNeeded();
    await addedVertex.click();
    await page.waitForFunction(() => document.querySelector('[data-row-toolbar-reason]')?.textContent.includes('เลือกจุดเริ่มตัด'));
    await addedVertex.click();
    await page.waitForFunction(n => document.querySelectorAll('[data-row-leaflet-handle="vertex"]').length === n, verticesBeforeAdd);
    await undoBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd + 1);
    await redoBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd);
    await undoBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd + 1);

    // Test Remove tool on map + undo
    await removeBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="mid"]').count(), 0, 'Remove tool must hide + handles');
    const removeTarget = basemap.locator('[data-row-leaflet-handle="vertex"][data-vertex-index="1"]');
    await removeTarget.scrollIntoViewIfNeeded();
    await removeTarget.click();
    await page.waitForFunction(n => document.querySelectorAll('[data-row-leaflet-handle="vertex"]').length === n, verticesBeforeAdd);
    await undoBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd + 1);

    // Test numeric input data-row-vertex / data-row-bend / data-row-cut-end + data-row-edit compatibility
    await dialog.locator('[data-row-vertex]').fill('2');
    await dialog.locator('[data-row-bend]').fill('6.86005, 101.20125');
    await dialog.locator('[data-row-edit="move"]').click();
    await undoBtn.click();
    await dialog.locator('[data-row-vertex]').fill('2');
    await dialog.locator('[data-row-cut-end]').fill('2');
    await dialog.locator('[data-row-edit="cut"]').click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd);
    await undoBtn.click();
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd + 1);

    // (3) Preview (0 DB writes) -> Save -> Confirm (1 DB write) -> Close & Reopen -> Verify Longdo & PGlite
    const writesBeforePreview = saveAttempts;
    await dialog.getByRole('button', { name: 'ตรวจพื้นที่', exact: true }).click();
    const saveBtn = dialog.locator('[data-save]');
    await page.waitForFunction(() => !document.querySelector('[data-save]')?.disabled);
    assert.equal(saveAttempts, writesBeforePreview, 'Preview must perform 0 DB writes');
    assert.equal(await saveBtn.textContent(), 'บันทึกบัญชีเขตทาง');

    await saveBtn.click();
    assert.equal(saveAttempts, writesBeforePreview, 'Save step 1 must not write before confirm');
    const confirmBtn = dialog.locator('[data-confirm-save]');
    await confirmBtn.waitFor({ state: 'visible' });
    await confirmBtn.click();
    await page.waitForFunction(() => {
      const dlg = document.querySelector('dialog[aria-labelledby="row-area-title"]');
      const s = dlg?.querySelector('p[role="status"]:not([data-row-map-status])')?.textContent || '';
      const a = dlg?.querySelector('[role="alert"]')?.textContent || '';
      if (a) throw Error('Save alert: ' + a);
      return s.includes('บันทึกบัญชีเขตทางแล้วและเปิดอ่านกลับได้');
    });
    assert.equal(saveAttempts, 1);
    assert.equal(saveSuccesses, 1);
    assert.equal(await startBtn.textContent(), 'แก้ไขแนวเดิม');

    const dbRows = (await db.query("select id, km_start_m, km_end_m, row_width_left_m::float8 as l, row_width_right_m::float8 as r from public.doh_highway_row_segments where section_id=$1 and km_start_m=10000 and is_active", [SECTION_ID])).rows;
    assert.equal(dbRows.length, 1);
    const savedRowId = dbRows[0].id;
    const dbPlacement = (await db.query("select revision::int as revision, placement_method, width_evidence_id, geometry from public.doh_highway_row_map_placements_v2 where row_id=$1", [savedRowId])).rows;
    assert.equal(dbPlacement.length, 1);
    assert.equal(dbPlacement[0].revision, 1);
    assert.equal(dbPlacement[0].placement_method, 'manual-within-row-width-approximate');
    assert.equal(dbPlacement[0].width_evidence_id, 'qa-ev-1');
    assert.equal(dbPlacement[0].geometry.coordinates.length, verticesBeforeAdd + 3);

    // Close editor -> verify ROW table & Longdo confirmed readback
    await dialog.locator('[data-cancel]').click();
    await dialog.waitFor({ state: 'detached' });
    await page.locator(`[data-hw-select-row="${savedRowId}"]`).waitFor();
    await page.locator('[data-row-map-placement-status="confirmed-approximate"]').waitFor();
    const longdoLineCount = await page.evaluate(() => window.__qaLongdoOverlays?.filter(o => Array.isArray(o.value)).length || 0);
    assert.ok(longdoLineCount >= 1, 'Longdo map must display confirmed saved ROW placement');

    if (PROOF_DIR) {
      await page.locator('#hw-row-map-pane').scrollIntoViewIfNeeded();
      await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(PROOF_DIR, 'ws5-proof-2.png') });
    }

    // Reopen saved row in Tab 1 -> confirm readback from PGlite & "แก้ไขแนวเดิม" button
    const openRowEditor = async (targetPage, rowId) => {
      const btn = targetPage.locator(`[data-row-map-edit="${rowId}"]`);
      assert.equal(await btn.textContent(), "แนวเส้น");
      assert.equal(await btn.evaluate(node=>{
        const next=node.nextElementSibling;
        const map=next?.hasAttribute('data-hw-gis-export')?next.nextElementSibling:next;
        return map?.hasAttribute('data-hw-map-row');
      }),true);
      if (!(await btn.isVisible())) {
        const manage = targetPage.locator('[data-highway-table-manage]');
        if ((await manage.count()) === 1) await manage.click();
      }
      await btn.click();
    };
    await openRowEditor(page, savedRowId);
    await dialog.waitFor();
    await page.waitForFunction(() => document.querySelector('[data-row-start]')?.textContent === 'แก้ไขแนวเดิม');
    assert.equal(await kmStartInput.inputValue(), '10+000');
    assert.equal(await kmEndInput.inputValue(), '11+000');
    assert.equal(await basemap.locator('[data-row-leaflet-handle="vertex"]').count(), verticesBeforeAdd + 1);
    await basemap.locator('path.pn-row-area-old-right').waitFor();
    const oldLayer = dialog.locator('[data-row-layer="previous"]');
    await oldLayer.click();
    await basemap.locator('path.pn-row-area-old-right').waitFor({ state: 'detached' });
    await dialog.locator('[data-row-review="compare"]').click();
    await basemap.locator('path.pn-row-area-old-right').waitFor();
    assert.equal(await oldLayer.getAttribute('aria-pressed'), 'true');

    // Round-trip the selected saved ROW placement through all four file formats without writing.
    const gisInput=dialog.locator('[data-row-gis-import]'),gisExport=dialog.locator('[data-row-gis-export]');
    const uploadGis=(name,buffer)=>gisInput.setInputFiles({name,mimeType:'application/octet-stream',buffer});
    const oldAttempts=saveAttempts;
    let exportedGeoJson;
    for(const [format,extension] of [['geojson','geojson'],['kml','kml'],['kmz','kmz'],['shapefile','zip']]){
      await dialog.locator('[data-row-gis-format]').selectOption(format);
      const [download]=await Promise.all([page.waitForEvent('download'),gisExport.click()]);
      assert.match(download.suggestedFilename(),new RegExp('^บัญชีเขตทาง_0042-0201-10\\+000-11\\+000_\\d{4}-\\d{2}-\\d{2}_\\d{6}\\.'+extension+'$'));
      const bytes=await readFile(await download.path());
      if(format==='geojson')exportedGeoJson=JSON.parse(bytes.toString('utf8'));
      await uploadGis('roundtrip.'+extension,bytes);
      await page.waitForFunction(()=>document.querySelector('[data-row-gis-status]')?.textContent.includes('แนวจากไฟล์ตรงกับแนวเดิม'));
      await dialog.getByRole('button',{name:'ตรวจพื้นที่',exact:true}).click();
      assert.equal(await dialog.locator('[data-save]').isDisabled(),true);
      assert.equal(saveAttempts,oldAttempts);
    }
    assert.deepEqual(exportedGeoJson.features[0].geometry,dbPlacement[0].geometry);
    const wrong=structuredClone(exportedGeoJson);
    wrong.features[0].properties.km_end_m++;
    await uploadGis('wrong.geojson',Buffer.from(JSON.stringify(wrong)));
    await page.waitForFunction(()=>document.querySelector('dialog.hw-row-map-dialog [role="alert"]')?.textContent.includes('ช่วง กม.'));
    assert.equal(saveAttempts,oldAttempts);
    const changed=structuredClone(exportedGeoJson);
    changed.features[0].geometry.coordinates[1][1]=+(changed.features[0].geometry.coordinates[1][1]+.000001).toFixed(8);
    const editBytes=Buffer.from(JSON.stringify(changed));
    await uploadGis('edited.geojson',editBytes);
    // Horizontal SVG paths have zero bounding box height; assert the rendered dashed stroke.
    const originalStroke=basemap.locator('path.pn-row-area-gis-previous');
    await originalStroke.waitFor({state:'attached'});
    assert.equal(await originalStroke.getAttribute('stroke-dasharray'),'6 5');
    await dialog.locator('[data-cancel]').click();
    await dialog.waitFor({state:'detached'});
    assert.equal(saveAttempts,oldAttempts,'Cancelling a staged file must not write');
    await openRowEditor(page,savedRowId);
    await dialog.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-row-gis-import]')?.disabled===false);
    await uploadGis('edited.geojson',editBytes);
    await page.waitForFunction(()=>document.querySelector('[data-row-gis-status]')?.textContent.includes('เส้นม่วง'));
    await dialog.getByRole('button',{name:'ตรวจพื้นที่',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('[data-save]')?.disabled);
    await dialog.locator('[data-save]').click();
    assert.equal(saveAttempts,oldAttempts);
    await dialog.locator('[data-confirm-save]').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog.hw-row-map-dialog [role=status]')].some(el=>el.textContent.includes('บันทึกบัญชีเขตทางแล้วและเปิดอ่านกลับได้')));
    assert.equal(saveAttempts,oldAttempts+1);
    const roundTripRows=(await db.query('select revision::int as revision,placement_method,geometry from public.doh_highway_row_map_placements_v2 where row_id=$1 order by revision',[savedRowId])).rows;
    assert.deepEqual(roundTripRows,[dbPlacement[0],{revision:2,placement_method:'manual-within-row-width-approximate',geometry:changed.features[0].geometry}]
      .map(({revision,placement_method,geometry})=>({revision,placement_method,geometry})));
    // Continue existing multi-tab stale test with a fresh opened editor and DB revision.
    await dialog.locator('[data-cancel]').click();
    await dialog.waitFor({state:'detached'});
    await openRowEditor(page,savedRowId);
    await dialog.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-row-gis-import]')?.disabled===false);

    // (4) Stale CAS from second tab must be rejected without overwriting
    const tab2 = await context.newPage();
    tab2.setDefaultTimeout(10000);
    tab2.on('pageerror', err => pageErrors.push(err.message));
    await tab2.goto(`${origin}/highways`);
    await tab2.locator('[data-hw-tab="row"]').click();
    await openRowEditor(tab2, savedRowId);
    const dialog2 = tab2.locator('dialog[aria-labelledby="row-area-title"]');
    await dialog2.waitFor();
    await tab2.waitForFunction(() => document.querySelector('[data-row-map-status]')?.textContent.includes('แผนที่ OpenStreetMap พร้อมใช้งาน'));
    await dialog2.locator('[data-row-form="left"]').fill('18');
    await dialog2.getByRole('button', { name: 'ตรวจพื้นที่', exact: true }).click();
    await tab2.waitForFunction(() => !document.querySelector('[data-save]')?.disabled);
    await dialog2.locator('[data-save]').click();
    await dialog2.locator('[data-confirm-save]').click();
    await tab2.waitForFunction(() => {
      const dlg = document.querySelector('dialog[aria-labelledby="row-area-title"]');
      const s = dlg?.querySelector('p[role="status"]:not([data-row-map-status])')?.textContent || '';
      const a = dlg?.querySelector('[role="alert"]')?.textContent || '';
      if (a) throw Error('Tab2 save alert: ' + a);
      return s.includes('บันทึกบัญชีเขตทางแล้วและเปิดอ่านกลับได้');
    });
    await tab2.close();

    // Now Tab 1 tries to save with its stale expected proof
    await dialog.locator('[data-row-form="left"]').fill('16');
    await dialog.getByRole('button', { name: 'ตรวจพื้นที่', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('[data-save]')?.disabled);
    await dialog.locator('[data-save]').click();
    await dialog.locator('[data-confirm-save]').click();
    await page.waitForFunction(() => {
      const alertText = document.querySelector('dialog[aria-labelledby="row-area-title"] [role="alert"]')?.textContent || '';
      return /ข้อมูลหรือหลักฐานอ้างอิงเปลี่ยน|ยังยืนยันการบันทึกไม่ได้/.test(alertText);
    });
    assert.equal(saveSuccesses, oldAttempts+2, 'Stale CAS write from Tab 1 must be rejected');
    const finalDbRow = (await db.query('select row_width_left_m::float8 as l from public.doh_highway_row_segments where id=$1', [savedRowId])).rows[0];
    assert.equal(finalDbRow.l, 18, 'Tab 2 value must remain intact without stale overwrite');

    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpectedHosts, []);
    assert.deepEqual(unexpectedRpcs, []);
    assert.ok(readCalls >= 4);
  } finally {
    await browser?.close();
    if (server) await new Promise(resolve => server.close(resolve));
    await db?.close();
  }
});
