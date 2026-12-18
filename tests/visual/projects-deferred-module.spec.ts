import {test, expect, type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-W',contract:'QA-REG-187',title:'Contract registry isolated fixture',year:2569,funding:'DOH',category:'CAT',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[]};
const draft={id:'QA-WEEK',year:2569,funding:'DOH',locked:false,title:'ทดสอบ',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',entries:{[p.id]:{plan:50,actual:25,weekly:5,payment:'รอส่งมอบงาน',confirmed:false}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],reports:[draft],settings:{}}));
async function go(page:Page,view:string){
 const dock=page.getByRole('navigation',{name:'เมนูหลักบนมือถือ'});
 const label=view==='projects'?'สัญญา':'ภาพรวม';
 if(await dock.isVisible()){await dock.getByRole('button',{name:label,exact:true}).click();return;}
 const item=page.locator('.sidebar [data-view='+view+']').first();
 const menu=page.locator('#mobile-menu');
 if(await menu.isVisible() && await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await item.click();
}
async function useFixture(context){
 await context.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(/\/pn2_load_(?:screen|scope)$/.test(u.pathname))return route.fulfill({json:workspace});
  if(u.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  return route.abort();
 });
}
test.describe('contract registry module load on navigation',()=>{
 test.use({serviceWorkers:'block'});
 test('a blocked registration that returns no worker keeps navigation working',async({page,context})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   if(navigator.serviceWorker)navigator.serviceWorker.register=async ()=>{
    document.documentElement.dataset.qaBlockedWorker='true';
    return undefined as unknown as ServiceWorkerRegistration;
   };
  });
  await useFixture(context);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-qa-blocked-worker','true');
  await go(page,'projects');
  await expect(page.locator('.registry-table')).toContainText('QA-REG-187');
  expect(errors).toEqual([]);
 });
 test('dashboard does not fetch it, registry loads it once',async({page,context})=>{
  const reads:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/projects-page.js'))reads.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await useFixture(context);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  expect(reads).toHaveLength(0);
  await go(page,'projects');
  await expect(page.locator('.registry-table')).toContainText('QA-REG-187');
  await expect(page.locator('.registry-bento-summary')).toBeVisible();
  expect(reads).toHaveLength(1);
  await page.goBack();
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  await page.goForward();
  await expect(page.locator('.registry-table')).toContainText('QA-REG-187');
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
 });
});
test.describe('contract registry module stays available offline',()=>{
 test.use({serviceWorkers:'allow'});
 test('open unvisited registry page offline from a cached shell',async({page,context})=>{
  await useFixture(context);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true);
  await context.setOffline(true);
  await go(page,'projects');
  await expect(page.locator('.registry-table')).toContainText('QA-REG-187');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.registry-table')).toContainText('QA-REG-187',{timeout:20000});
 });
});
