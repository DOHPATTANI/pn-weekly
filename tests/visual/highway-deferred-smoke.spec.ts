import {test, expect, type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
async function openSidebarView(page:Page,view:string){
 const item=page.locator('.sidebar [data-view='+view+']').first();
 const more=page.locator('#mobile-dock-more');
 if(await more.isVisible())await more.click();
 await item.click();
}
const ws=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[]}));
test('highway module is deferred, reuses one import, and opens offline',async({page,context})=>{
 const requests:string[]=[];
 page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/highway-page.js'))requests.push(r.url());});
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:ws});
  if(url.pathname.endsWith('/pn2_highway_list_registry'))return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('.dash-kpis').first()).toBeVisible();
 expect(requests).toHaveLength(0);
 await openSidebarView(page,'highways');
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible();
 expect(requests).toHaveLength(1);
 await openSidebarView(page,'dashboard');
 await openSidebarView(page,'highways');
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible();
 expect(requests).toHaveLength(1);
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:15000}).toBe(true);
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible({timeout:20000});
 await expect(page.getByRole('alert').filter({hasText:/ยังไม่มีข้อมูลที่โหลดไว้/})).toBeVisible();
 await expect(page.getByText('แสดงข้อมูลตัวอย่างสำรอง',{exact:false})).toHaveCount(0);
});
test.use({serviceWorkers:'allow'});
test('opens an unvisited highway menu offline after the shell is cached',async({page,context})=>{
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:ws});
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('.dash-kpis').first()).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:15000}).toBe(true);
 const cachedModules=await page.evaluate(async()=>{
  const names=(await caches.keys()).filter(name=>name.startsWith('pn-weekly-shell-build-'));
  const keys=await Promise.all(names.map(async name=>(await (await caches.open(name)).keys()).map(req=>new URL(req.url).pathname.split('/').at(-1))));
  return keys.flat();
 });
 expect(cachedModules).toEqual(expect.arrayContaining(['highway-controller.js','pavement-ledger.js']));
 await context.setOffline(true);
 await openSidebarView(page,'highways');
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible({timeout:15000});
 await expect(page.getByRole('alert').filter({hasText:/ยังไม่มีข้อมูลที่โหลดไว้/})).toBeVisible();
});
