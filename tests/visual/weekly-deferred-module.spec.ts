import {test, expect, type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-W',contract:'QA-187',title:'Weekly isolated fixture',year:2569,funding:'DOH',category:'CAT',start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[]};
const draft={id:'QA-WEEK',year:2569,funding:'DOH',locked:false,title:'ทดสอบ',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',entries:{[p.id]:{plan:50,actual:25,weekly:5,payment:'รอส่งมอบงาน',confirmed:false}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],reports:[draft],settings:{}}));
async function go(page:Page,view:string){
 const dock=page.getByRole('navigation',{name:'เมนูหลักบนมือถือ'});
 const label=view==='weekly'?'รายสัปดาห์':view==='projects'?'สัญญา':'ภาพรวม';
 if(await dock.isVisible()){await dock.getByRole('button',{name:label,exact:true}).click();return;}
 const item=page.locator('.sidebar [data-view='+view+']').first();
 const menu=page.locator('#mobile-menu');
 if(await menu.isVisible() && await menu.getAttribute('aria-expanded')!=='true')await menu.click();
 await item.click();
}
async function useFixture(context,beforeRead?:()=>Promise<void>){
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(/\/pn2_load_(?:screen|scope)$/.test(u.pathname)){await beforeRead?.();return route.fulfill({json:workspace});}
  if(u.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  return route.abort();
 });
}
test.describe('weekly module load on navigation',()=>{
 test.use({serviceWorkers:'block'});
 test('a click during the first delayed read opens weekly without a second click',async({page,context})=>{
  let start!:()=>void,release!:()=>void;
  const started=new Promise<void>(resolve=>{start=resolve;});
  const pending=new Promise<void>(resolve=>{release=resolve;});
  const writes:string[]=[],errors:string[]=[],modules:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(new URL(request.url()).pathname.endsWith('/weekly-page.js'))modules.push(request.url());});
  await context.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url()),rpc=u.pathname.split('/').at(-1);
   if(['localhost','127.0.0.1'].includes(u.hostname)&&['GET','HEAD'].includes(request.method()))return route.continue();
   if(rpc==='pn2_load_screen'){start();await pending;return route.fulfill({json:workspace});}
   if(rpc==='pn2_load_scope')return route.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
   if(!['GET','HEAD','OPTIONS'].includes(request.method()))writes.push(u.pathname);
   return route.abort();
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await started;
  try {
   await go(page,'weekly');
   expect(new URL(page.url()).pathname).not.toMatch(/\/weekly$/);
   expect(modules).toHaveLength(0);
  } finally {release();}
  await expect(page).toHaveURL(/\/weekly$/);
  await expect(page.locator('.weekly-table')).toContainText('QA-187');
  await expect(page.locator('[data-view=weekly][aria-current=page]').first()).toBeAttached();
  expect(modules).toHaveLength(1);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
 });
 test('browser Back during the first read wins over a queued sidebar click',async({page,context})=>{
  let start!:()=>void,release!:()=>void;
  const started=new Promise<void>(resolve=>{start=resolve;});
  const pending=new Promise<void>(resolve=>{release=resolve;});
  await useFixture(context,async()=>{start();await pending;});
  await page.addInitScript(()=>{
   history.replaceState({view:'weekly'},'','/weekly');
   history.pushState({view:'dashboard'},'','/dashboard');
  });
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await started;
  try {
   await go(page,'projects');
   await page.evaluate(()=>history.back());
   await expect(page).toHaveURL(/\/weekly$/);
  } finally {release();}
  await expect(page.locator('.weekly-table')).toContainText('QA-187');
  await expect(page).toHaveURL(/\/weekly$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
 });
 test('dashboard does not fetch it, weekly loads it once',async({page,context})=>{
  const reads:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/weekly-page.js'))reads.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await useFixture(context);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  expect(reads).toHaveLength(0);
  await go(page,'weekly');
  await expect(page.locator('.weekly-table')).toContainText('QA-187');
  await expect(page.locator('.weekly-summary')).toBeVisible();
  expect(reads).toHaveLength(1);
  await page.goBack();
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  await page.goForward();
  await expect(page.locator('.weekly-table')).toContainText('QA-187');
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
 });
});
test.describe('weekly module stays available offline',()=>{
 test.use({serviceWorkers:'allow'});
 test('open unvisited weekly page offline from a cached shell',async({page,context})=>{
  await useFixture(context);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true);
  await context.setOffline(true);
  await go(page,'weekly');
  await expect(page.locator('.weekly-table')).toContainText('QA-187');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.weekly-table')).toContainText('QA-187',{timeout:20000});
 });
});
