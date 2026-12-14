import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[]}));
async function mock(page:import('@playwright/test').Page){
 await page.context().route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  const rpc=u.pathname.split('/').at(-1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc??''))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  return r.abort();
 });
}
test.describe('p301 module stays off the initial route',()=>{
 test.use({serviceWorkers:'block'});
 test('dashboard does not load it but direct P.3-01 route does',async({page})=>{
  const reads:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/p301-page.js'))reads.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await mock(page);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  expect(reads).toHaveLength(0);
  await page.goto('/p301');
  await expect(page.getByRole('heading',{name:'ทะเบียนคุมทรัพย์สิน',exact:true})).toBeVisible();
  await expect(page.locator('#p301-search')).toBeVisible();
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
 });
});
test('direct P.3-01 route opens from precache while offline',async({page,context})=>{
 await mock(page);
 await page.goto('/');
 await expect(page.locator('.dash-kpis').first()).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true);
 await context.setOffline(true);
 await page.goto('/p301',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'ทะเบียนคุมทรัพย์สิน',exact:true})).toBeVisible({timeout:20000});
});
