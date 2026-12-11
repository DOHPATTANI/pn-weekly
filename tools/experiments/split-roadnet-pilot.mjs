import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { chromiumLaunchOptions } from '../test-runtime.mjs';

// Experiment only. Run from the repo root after source generation.
const dir = 'work/roadnet-split-pilot';
const manifest = JSON.parse(await readFile('src/manifest.json'));
const selected = new Set(['src/highway-rules.js', 'src/highway-import.js', 'src/highway-selectors.js']);
const parts = await Promise.all(manifest['app.js'].map(async name => [name, await readFile(name, 'utf8')]));
const original = await readFile('app.js', 'utf8');
assert.equal(parts.map(([, content]) => content).join(''), original, 'Rebuild app.js before the experiment');
const picked = parts.filter(([name]) => selected.has(name));
assert.equal(picked.length, selected.size);
const roadnetSource = picked.map(([, content]) => content).join('');
// These existing lexical bindings were called by UI code in the concatenated bundle.
const bridge = ['highwayStylePreviewForRegistry', 'visibleHighwayLineStyles', 'highwayRouteDisplayStyles',
 'highwaySectionDisplayColors', 'highwayPavementAdmin', 'highwayPavementDisplayColors', 'parseHighwayLineStyle'];
const roadnet = roadnetSource + 'export { ' + bridge.join(', ') + ' };\n';
const symbols = Array.from(roadnetSource.matchAll(/^export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)/gm), m => m[1]);
assert(symbols.length && new Set(symbols).size === symbols.length);
const lines = symbols.join(', ');
let app = "import { " + [...symbols, ...bridge].join(', ') + " } from './roadnet.js';\nexport { " + lines + " };\n"
 + parts.filter(([name]) => !selected.has(name)).map(([, content]) => content).join('');
const cacheEntry = "'app.js?v=27.3.5','styles.css'";
const cacheVersion = "pn-weekly-shell-v27-4-0";
assert.equal(app.split(cacheEntry).length, 2, 'Review the worker asset list before running the experiment');
assert.equal(app.split(cacheVersion).length, 2, 'Review the worker cache version before running the experiment');
app = app.replace(cacheEntry, "'app.js?v=27.3.5','roadnet.js','styles.css'")
 .replace(cacheVersion, 'pn-weekly-shell-v27-4-roadnet-split-pilot');

const countLines = source => source.split('\n').length - Number(source.endsWith('\n'));
assert(countLines(app) < 10_000);
await mkdir(dir, { recursive: true });
await Promise.all([writeFile(dir + '/app.js', app), writeFile(dir + '/roadnet.js', roadnet)]);
const [base, split] = await Promise.all(['app.js', dir + '/app.js'].map(path => import(pathToFileURL(path))));
assert.deepEqual(Object.keys(split), Object.keys(base), 'Public JS exports must remain unchanged');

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
 if (filename === 'app.js' || filename === 'roadnet.js') {
  response.writeHead(200, { 'content-type': 'text/javascript' }).end(filename === 'app.js' ? app : roadnet);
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
 assert(await page.evaluate(async () => !!await caches.match('./roadnet.js')), 'Offline cache is missing roadnet.js');
 await context.setOffline(true);
 await page.reload();
 await page.waitForFunction(() => !!document.querySelector('#app')?.textContent.trim());
 assert.deepEqual(await page.evaluate(async () => typeof (await import('./roadnet.js')).parseRegistryCsv), 'function');
 assert.deepEqual(errors, []);
 console.log({ appLinesBefore: countLines(original), appLinesAfter: countLines(app), roadnetLines: countLines(roadnet),
  originalBytes: Buffer.byteLength(original), appBytes: Buffer.byteLength(app), roadnetBytes: Buffer.byteLength(roadnet),
  exportsPreserved: true, offlineShell: true });
} finally {
 await browser.close();
 await new Promise(resolve => server.close(resolve));
}
