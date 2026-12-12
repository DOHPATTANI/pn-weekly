import {test, expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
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
 await page.locator('.sidebar [data-view=highways]').first().click();
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible();
 expect(requests).toHaveLength(1);
 await page.locator('.sidebar [data-view=dashboard]').first().click();
 await page.locator('.sidebar [data-view=highways]').first().click();
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible();
 expect(requests).toHaveLength(1);
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:15000}).toBe(true);
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible({timeout:20000});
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
 await context.setOffline(true);
 await page.locator('.sidebar [data-view=highways]').first().click();
 await expect(page.locator('[data-hw-tab=sections]')).toBeVisible({timeout:15000});
});
