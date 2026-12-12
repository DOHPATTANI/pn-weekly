import {expect, test} from '@playwright/test';
import {applyWorkCodeCatalog, normalizeState} from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[{id:"QA-report",year:2569,funding:"DOH",start:"2026-10-06",end:"2026-10-12",locked:false,entries:{}}]}));
const direct=['dashboard','weekly','projects','p301'];
const secondary=['highways','assetHistory','reports','catalog','audit','settings','quality'];
test.use({serviceWorkers:'block',hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
for(const mode of ['light','dark'])test(`mobile dock only highlights the current destination (${mode})`,async({page},info)=>{
 test.skip(info.project.name!=='mobile-390','Targets the mobile dock');
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 await page.route('**/*',req=>{
  const host=new URL(req.request().url());
  if(['127.0.0.1','localhost'].includes(host.hostname))return req.continue();
  if(host.pathname.endsWith('/pn2_load_screen'))return req.fulfill({json:workspace});
  if(host.pathname.endsWith('/pn2_highway_list_registry'))return req.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(host.pathname.endsWith('/pn2_highway_list_import_batch'))return req.fulfill({json:{batch:null,rows:[],batches:[]}});
  if(host.pathname.endsWith('/pn2_load_asset_history'))return req.fulfill({json:{assets:[],years:[2569],fundingSources:[]}});
  if(host.pathname.endsWith('/pn2_search_history')||host.pathname.endsWith('/pn2_load_history_page'))return req.fulfill({json:{rows:[],total:0}});
  if(host.pathname.endsWith('/pn2_load_branding'))return req.fulfill({json:{}});
  return req.abort();
 });
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const dock=page.locator('#mobile-bottom-nav');
 const state=()=>dock.evaluate(el=>{const css=getComputedStyle(el,'::after');return {visible:css.content!=='none'&&css.display!=='none'&&Number(css.opacity)>0,slot:css.getPropertyValue('--pn-dock-slot').trim()};});
 for(const [slot,key] of direct.entries()){
  const button=dock.locator(`[data-view="${key}"]`);
  await button.tap();
  await expect(page.locator('#app')).toHaveAttribute('data-screen',key);
  await expect(button).toHaveAttribute('aria-current','page');
  await expect.poll(state).toEqual({visible:true,slot:String(slot)});
 }
 const wrong=[];
 for(const key of secondary){
  await page.goto('/'+(key==='assetHistory'?'asset-history':key));
  const item=page.locator(`.sidebar [data-view="${key}"]`).first();
  await expect(page.locator('#app')).toHaveAttribute('data-screen',key);
  await expect(item).toHaveAttribute('aria-current','page');
  await expect(dock.locator('[aria-current="page"]')).toHaveCount(0);
  if((await state()).visible)wrong.push(key);
 }
 expect(wrong,'Secondary destinations must not highlight Overview').toEqual([]);
});
