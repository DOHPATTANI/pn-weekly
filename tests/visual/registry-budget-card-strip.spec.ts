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

for(const mode of ['light','dark'])test('budget filters are one row, distinct, and right-aligned ('+mode+')',async({page},info)=>{
 const desktop=info.project.name==='desktop-reference';
 await page.setViewportSize({width:desktop?1600:390,height:900});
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
 await expect(one).toContainText('วงเงิน');
 await expect(one).toContainText('เบิกจ่ายจริง');
 const layout=await cards.evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect(),s=getComputedStyle(n),label=n.querySelector('.budget-card-label')!;return {
  y:b.y,h:b.height,w:b.width,align:s.textAlign,tone:s.borderInlineStartColor,fill:s.backgroundColor,
  labelRight:getComputedStyle(label).justifyContent,
  rightGap:Math.abs(b.right-label.getBoundingClientRect().right-parseFloat(s.paddingInlineEnd)-parseFloat(s.borderInlineEndWidth)),
 };}));
 expect(new Set(layout.map(x=>x.y)).size).toBe(1);
 expect(new Set(layout.map(x=>x.h)).size).toBe(1);
 expect(new Set(layout.map(x=>x.tone)).size).toBe(6);
 expect(new Set(layout.map(x=>x.fill)).size).toBe(6);
 expect(layout.every(x=>x.align==='end'&&['flex-end','flow-end'].includes(x.labelRight)&&x.rightGap<=1&&x.h>=44)).toBeTruthy();
 expect(await strip.evaluate(n=>n.scrollWidth>n.clientWidth+2)).toBe(!desktop);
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
