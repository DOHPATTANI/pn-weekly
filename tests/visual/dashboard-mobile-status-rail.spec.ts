import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({ serviceWorkers: 'block' });
test('only the mobile project-status rail swipes and keeps its selected filter visible', async ({ page, context }, info) => {
 const mobile = info.project.name==='mobile-390';
 const widths = mobile ? [320, 375, 430] : [info.project.name==='tablet-768' ? 768 : 1440];
 const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{}}));
 await page.route('**/*', async r=>{
  const url=new URL(r.request().url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return r.fulfill({json:workspace});
  return r.abort();
 });
 await page.setViewportSize({width:widths[0],height:870});
 await page.goto('/dashboard');
 const rail=page.locator('.dash-v25-card.tcard.table-card > .chips');
 const chips=rail.locator('.chip');
 await expect(chips).toHaveCount(5);
 for(const width of widths){
  await page.setViewportSize({width,height:870});
  const state=await rail.evaluate(el=>({
   wraps:getComputedStyle(el).flexWrap,
   overflow:getComputedStyle(el).overflowX,
   extra:el.scrollWidth-el.clientWidth,
   height:Math.min(...Array.from(el.children,x=>x.getBoundingClientRect().height)),
   tops:new Set(Array.from(el.children,x=>Math.round(x.getBoundingClientRect().top))).size,
   pageExtra:document.documentElement.scrollWidth-document.documentElement.clientWidth
  }));
  expect(state.pageExtra).toBeLessThanOrEqual(1);
  if(mobile){
   expect(state.wraps).toBe('nowrap');
   expect(state.overflow).toBe('auto');
   expect(state.extra).toBeGreaterThan(0);
   expect(state.height).toBeGreaterThanOrEqual(44);
   expect(state.tops).toBe(1);
  }else{
   expect(state.wraps).toBe('wrap');
   expect(state.overflow).not.toBe('auto');
  }
 }
 if(mobile){
  await page.setViewportSize({width:375,height:870});
  await rail.scrollIntoViewIfNeeded();
  const {x,y,width,height}=await rail.boundingBox()!;
  const touch=await context.newCDPSession(page);
  const mid=y+height/2;
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width-25,y:mid}]});
  for(const delta of [50,100,150,200,250]){
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.max(x+12,x+width-25-delta),y:mid}]});
  }
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>rail.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  const paid=rail.locator('[data-dashboard-status="paid"]');
  await paid.tap();
  await expect(paid).toHaveClass(/\bon\b/);
  await expect.poll(()=>rail.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  await expect(rail.locator('.chip.on')).toHaveCount(1);
  expect(await rail.evaluate(el=>{
   const a=el.getBoundingClientRect(), b=el.querySelector('.chip.on')!.getBoundingClientRect();
   return b.left>=a.left-1&&b.right<=a.right+1;
  })).toBeTruthy();
  await info.attach('mobile-project-status-rail',{body:await rail.screenshot(),contentType:'image/png'});
 }
});
