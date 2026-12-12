import { expect, test, type BrowserContext } from '@playwright/test';

const rendererPath = '/weekly-image-renderer.js';

/** Boot the real modules without mounting the workspace UI or reading Supabase. */
async function openExportHarness(context: BrowserContext) {
 const page = await context.newPage();
 const parsed: string[] = [];
 const cdp = await context.newCDPSession(page);
 cdp.on('Debugger.scriptParsed', e => {
  if (e.url.endsWith(rendererPath)) parsed.push(e.url);
 });
 await cdp.send('Debugger.enable');
 await page.route('**/__weekly-jpg-test.html', route => route.fulfill({
  contentType: 'text/html',
  body: '<!doctype html><style>@font-face{font-family:"TH SarabunPSK";src:url("./THSarabun.ttf")}</style>',
 }));
 await page.goto('/__weekly-jpg-test.html');
 return { page, parsed };
}

/** Measure real JPEGs with only synthetic records, in a fixed Thai reporting week. */
async function measureImages(page: Awaited<ReturnType<typeof openExportHarness>>['page'], count: number) {
 return page.evaluate(async count => {
  const app = await import(new URL('./app.js', location.href).href);
  const year = 2569, funding = 'DOH';
  const projects = Array.from({length: count}, (_, i) => ({
   id: 'jpeg-' + i, contract: (i + 1) + '/2569', title: 'งานทดสอบภาษาไทย',
   year, funding, start: '2026-12-01', end: '2027-01-20', duration: 51,
  }));
  const entries = Object.fromEntries(projects.map((p, i) => [p.id, {
   plan: 95, actual: i % 4 < 3 ? 100 : 85, weekly: 5,
   payment: ['เบิกจ่ายแล้ว', 'รอเบิกจ่าย', 'รอส่งมอบงาน', 'รอส่งมอบงาน'][i % 4], note: 'ข้อความจำลอง',
  }]));
  const report = { id: 'jpeg-week', year, funding, start: '2026-12-07', end: '2026-12-13',
   reference: '2026-12-13', entries, locked: count > 1 };
  const state = app.normalizeState({version: 1, projects, contractors: [], years: [year],
   reports: [report], activeFunding: funding, settings: {organization: 'หน่วยงานสมมติ'}});
  const images = await app.exportImages(state, report, year, {collect: true});
  return Promise.all(images.map(async (blob: Blob, index: number) => {
   const bitmap = await createImageBitmap(blob);
   const {width, height} = bitmap;
   bitmap.close();
   const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
   return {
    type: blob.type, width, height, name: app.weeklyImageFilename(report, index + 1, images.length),
    digest: Array.from(digest, n => n.toString(16).padStart(2, '0')).join(''),
   };
  }));
 }, count);
}

test('weekly JPG renderer loads only on demand; nonempty archived report keeps numbered pages', async ({browser, viewport}) => {
 const context = await browser.newContext({serviceWorkers: 'block', viewport});
 try {
  const { page, parsed } = await openExportHarness(context);
  const requests: string[] = [];
  page.on('request', r => { if (new URL(r.url()).pathname.endsWith(rendererPath)) requests.push(r.url()); });
  await page.evaluate(async () => {
   const app = await import(new URL('./app.js', location.href).href);
   const canvas = document.createElement('canvas').getContext('2d')!;
   if (app.wrapped(canvas, 'do not lazy-load this helper', 800).length !== 1) throw Error('Unexpected wrapped API');
  });
  expect(parsed).toHaveLength(0);
  expect(requests).toHaveLength(0);
  const pages = await measureImages(page, 43);
  expect(pages.length).toBeGreaterThan(1);
  for (const [i, page] of pages.entries()) {
   expect(page).toMatchObject({type: 'image/jpeg', width: 2923, height: 2067});
   expect(page.name).toContain('หน้า ' + (i + 1) + '.jpg');
  }
  expect(await measureImages(page, 43)).toEqual(pages);
  expect(parsed).toHaveLength(1);
  expect(requests).toHaveLength(1);
 } finally { await context.close(); }
});

test('a fresh offline shell can make its first weekly JPG without a network request at export time', async ({browser, viewport}) => {
 const online = await browser.newContext({serviceWorkers: 'block', viewport});
 const offline = await browser.newContext({viewport});
 try {
  const reference = await openExportHarness(online);
  const expected = await measureImages(reference.page, 1);
  const { page, parsed } = await openExportHarness(offline);
  await page.evaluate(async () => {
   await navigator.serviceWorker.register('./app.js?v=27.3.5', {type: 'module', scope: './'});
   await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(async () =>
   !!navigator.serviceWorker.controller && !!await caches.match(new URL('./weekly-image-renderer.js', location.href).href));
  expect(parsed).toHaveLength(0);
  await offline.setOffline(true);
  expect(await measureImages(page, 1)).toEqual(expected);
  expect(parsed).toHaveLength(1);
 } finally { await offline.close(); await online.close(); }
});
