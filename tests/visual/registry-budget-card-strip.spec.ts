import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const groups=['งบฉุกเฉิน','บก.กส.','สป.','สผ.','สร.'];
const registry=groups.map((budgetAccount,i)=>({
 id:'QA-BUDGET-'+i,sourceId:'QA-'+i,year:2569,funding:'DOH',contract:'QA-B'+i,title:'งานตัวอย่าง '+i,
 budgetAccount,contractValue:12345678.91+i,actualCost:7654321.09+i,start:'2026-01-01',end:'2026-12-31',duration:365,extensions:[],
}));
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],
 projects:[],contractRegistry:registry,contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});

for(const mode of ['light','dark'])test('budget filters retain responsive tracks, distinct gradients, and right-aligned metrics ('+mode+')',async({page},info)=>{
 const desktop=info.project.name==='desktop-reference';
 const tablet=info.project.name==='tablet-768';
 await page.setViewportSize({width:desktop?1600:tablet?768:390,height:900});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'ocean',mode,fontSize:16,motion:false})),mode);
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
  if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_branding'))return route.fulfill({json:{}});
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const strip=page.locator('.budget-summary-grid'),cards=strip.locator('.budget-summary-card');
 const all=strip.locator('[data-budget-filter=""]'),one=strip.locator('[data-budget-filter="สร."]');
 await expect(cards).toHaveCount(6);
 await expect(all).toHaveAttribute('aria-pressed','true');
 await expect(all).toContainText('5 สัญญา');
 const money=(v:number)=>v.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
 await expect(all).toContainText('วงเงิน '+money(registry.reduce((sum,r)=>sum+r.contractValue,0))+' บาท');
 await expect(all).toContainText('เบิกจ่ายจริง '+money(registry.reduce((sum,r)=>sum+r.actualCost,0)));
 for(const record of registry){
  const card=strip.locator('[data-budget-filter='+JSON.stringify(record.budgetAccount)+']');
  await expect(card).toContainText('1 สัญญา');
  await expect(card).toContainText('วงเงิน '+money(record.contractValue)+' บาท');
  await expect(card).toContainText('เบิกจ่ายจริง '+money(record.actualCost));
 }
 const layout=await cards.evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect(),s=getComputedStyle(n);return {
  x:b.x,y:b.y,h:b.height,w:b.width,gradient:s.backgroundImage,
  caption:getComputedStyle(n.querySelector('.pn-metric-caption')!).textAlign,
  value:getComputedStyle(n.querySelector('.pn-metric-value')!).textAlign,
  labelInk:getComputedStyle(n.querySelector('.budget-card-label')!).color,
  valueInk:getComputedStyle(n.querySelector('.pn-metric-value strong')!).color,
 };}));
 expect(new Set(layout.map(x=>x.y)).size).toBe(desktop?1:tablet?3:6);
 expect(new Set(layout.map(x=>x.x)).size).toBe(desktop?6:tablet?2:1);
 expect(new Set(layout.map(x=>x.h)).size).toBe(1);
 expect(new Set(layout.map(x=>x.gradient)).size).toBe(6);
 expect(layout.every(x=>x.gradient.includes('linear-gradient')&&x.caption==='right'&&x.value==='right'&&x.labelInk==='rgb(255, 255, 255)'&&x.valueInk==='rgb(255, 255, 255)'&&x.h>=44&&x.w>=44)).toBeTruthy();
 expect(await strip.evaluate(n=>n.scrollWidth>n.clientWidth+2)).toBe(desktop);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await one.scrollIntoViewIfNeeded();
 await one.focus();
 const previous=await strip.evaluate(n=>n.scrollLeft);
 await one.press('Enter');
 await expect(one).toHaveAttribute('aria-pressed','true');
 await expect(one).toBeFocused();
 await expect(strip.locator('[aria-pressed="true"]')).toHaveCount(1);
 await expect(page.locator('.registry-table tbody tr')).toHaveCount(1);
 await expect(page.locator('.registry-table tbody tr')).toContainText('QA-B4');
 expect(await strip.evaluate(n=>n.scrollLeft)).toBe(previous);
 await all.click();
 await expect(all).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.registry-table tbody tr')).toHaveCount(5);
});
