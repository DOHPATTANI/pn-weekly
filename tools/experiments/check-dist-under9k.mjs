import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { chromiumLaunchOptions } from '../test-runtime.mjs';

// One representative smoke after npm run build; no external network requests are allowed.
const app = await readFile('dist/app.js', 'utf8'), roadnet = await readFile('dist/roadnet.js', 'utf8'), highwayPage = await readFile('dist/highway-page.js', 'utf8'), reports = await readFile('dist/report-output.js', 'utf8');
const countLines = text => text.split('\n').length - Number(text.endsWith('\n'));
assert(countLines(app) <= 9_000);
const base = await import(pathToFileURL('dist/app.js'));
const workspace = base.normalizeState({ version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: {} });
const shell = new Map([
 ['index.html', 'text/html'], ['styles.css', 'text/css'], ['THSarabun.ttf', 'font/ttf'],
 ['manifest.webmanifest', 'application/manifest+json'], ...['icon-192', 'icon-512', 'apple-touch-icon'].map(x => ['icons/' + x + '.png', 'image/png'])
]);
const server = createServer(async (req, response) => {
 const path = new URL(req.url, 'http://localhost').pathname;
 if (!path.startsWith('/pn-weekly/')) { response.writeHead(404).end(); return; }
 const rel = path.slice('/pn-weekly/'.length);
 const filename = rel && rel.includes('.') ? rel : 'index.html';
 if (filename === 'app.js' || filename === 'roadnet.js' || filename === 'highway-page.js' || filename === 'report-output.js') {
  response.writeHead(200, { 'content-type': 'text/javascript' }).end({ 'app.js': app, 'roadnet.js': roadnet, 'highway-page.js': highwayPage, 'report-output.js': reports }[filename]);
 } else if (shell.has(filename)) {
  response.writeHead(200, { 'content-type': shell.get(filename) }).end(await readFile(filename));
 } else response.writeHead(404).end();
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch(chromiumLaunchOptions(chromium));
try {
 const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
 await context.route('**/*', route => {
  const target = new URL(route.request().url());
  if (target.hostname === '127.0.0.1') return route.continue();
  if (target.pathname.endsWith('/pn2_load_screen')) return route.fulfill({ json: workspace });
  if (target.pathname.endsWith('/pn2_highway_list_registry')) return route.fulfill({json:{
   routes:[{id:'test-route',route_code:'0042',official_name:'ทะเบียนทดสอบ',is_active:true}],sections:[],audit:[]
  }});
  if (target.pathname.endsWith('/pn2_highway_list_segments')) return route.fulfill({json:{segments:[]}});
  if (target.pathname.endsWith('/pn2_highway_list_import_batch')) return route.fulfill({json:{batches:[]}});
  return route.abort();
 });
 const page = await context.newPage();
 const errors=[];page.on('pageerror', error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:' + server.address().port + '/pn-weekly/highways');
 await page.waitForFunction(() => !!navigator.serviceWorker.controller && !!document.querySelector('#app')?.textContent.trim());
 await page.locator('[data-hw-tab=routes]').click();
 await page.getByText('ทะเบียนทดสอบ',{exact:true}).first().waitFor();
 assert(await page.evaluate(async () => (await Promise.all(['./roadnet.js','./highway-page.js','./report-output.js'].map(path=>caches.match(path)))).every(Boolean)), 'Offline cache is missing a highway module');
 await context.setOffline(true);
 await page.reload();
 await page.waitForFunction(() => !!document.querySelector('#app')?.textContent.trim());
 assert.deepEqual(await page.evaluate(async () => typeof (await import('./roadnet.js')).parseRegistryCsv), 'function');
 assert.deepEqual(errors, []);
 console.log({ appLines: countLines(app), roadnetLines: countLines(roadnet),
  highwayPageLines: countLines(highwayPage), appBytes: Buffer.byteLength(app), roadnetBytes: Buffer.byteLength(roadnet), highwayPageBytes: Buffer.byteLength(highwayPage), offlineShell: true });
} finally {
 await browser.close();
 await new Promise(resolve => server.close(resolve));
}
