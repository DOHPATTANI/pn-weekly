import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',network_owner_code:'DOH',is_active:true};
const section={id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนควบคุมทดสอบ',origin_name:'จุดเริ่มต้นทดสอบ',destination_name:'ปลายทางทดสอบ',km_start_m:10000,km_end_m:12000,is_active:true};

test.use({serviceWorkers:'block',hasTouch:true});
test('highway browse tables expose usable overflow and retain the map toggle', async ({page},info) => {
 test.skip(info.project.name!=='desktop-reference','Exercises both sides of two layout boundaries in one session.');
 await page.route('**/*', async intercepted => {
  const u=new URL(intercepted.request().url());
  if(['localhost','127.0.0.1'].includes(u.hostname))return intercepted.continue();
  if(!u.hostname.endsWith('.supabase.co'))return intercepted.abort();
  if(u.pathname.endsWith('/pn2_load_screen'))return intercepted.fulfill({json:workspace});
  if(u.pathname.endsWith('/pn2_highway_list_registry'))return intercepted.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  return intercepted.abort();
 });
 await page.setViewportSize({width:640,height:920});
 await page.goto('/highways');
 await page.locator('[data-hw-tab="sections"]').click();
 const layout=page.locator('[data-hw-browse-layout]');
 const scroll=layout.locator('.table-scroll');
 const guide=layout.locator('#highway-browse-table-scroll-guide');
 const controls=layout.locator('button[data-hw-map-collapse][aria-controls=hw-browse-map-pane]');
 await expect(layout.getByText('0201',{exact:true})).toBeVisible();
 await expect(guide).toBeHidden();
 await expect(scroll).not.toHaveAttribute('tabindex','0');
 for(const width of [641,768,1440]){
  await page.setViewportSize({width,height:920});
  await expect(guide).toBeVisible();
  await expect(scroll).toHaveAccessibleName('ตารางตอนควบคุม');
  await expect(scroll).toHaveAccessibleDescription(/ปุ่มลูกศร/);
  await expect(scroll).toHaveAttribute('tabindex','0');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
 const narrow=await scroll.evaluate(el=>el.clientWidth);
 await scroll.focus();
 await page.keyboard.press('ArrowRight');
 await expect.poll(()=>scroll.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 await expect(controls).toHaveAccessibleName('ซ่อนแผนที่');
 await controls.click();
 await expect(controls).toHaveAccessibleName('แสดงแผนที่');
 await expect(controls).toHaveAttribute('aria-expanded','false');
 await expect(layout.locator('#hw-browse-map-pane')).toBeHidden();
 await expect.poll(()=>scroll.evaluate(el=>el.clientWidth)).toBeGreaterThan(narrow);
 await controls.click();
 await expect(controls).toHaveAttribute('aria-expanded','true');
 await expect(layout.locator('#hw-browse-map-pane')).toBeVisible();
 await expect(layout.getByText('0201',{exact:true})).toBeVisible();
 await page.setViewportSize({width:641,height:920});
 await scroll.evaluate(el=>el.scrollLeft=0);
 await scroll.scrollIntoViewIfNeeded();
 const box=await scroll.boundingBox();
 expect(box).not.toBeNull();
 const cdp=await page.context().newCDPSession(page);
 const point={x:Math.round(box!.x+box!.width*0.75),y:Math.round(box!.y+42)};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 for(const dx of [25,55,95,145,200]) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x-dx,y:point.y}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect.poll(()=>scroll.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 await page.setViewportSize({width:640,height:920});
 await expect(guide).toBeHidden();
 await expect(scroll).not.toHaveAttribute('tabindex','0');
 await page.locator('[data-hw-tab="routes"]').click();
 await expect(layout.getByText('สายทดสอบ',{exact:true})).toBeVisible();
 await expect(guide).toBeHidden();
 await page.setViewportSize({width:1440,height:920});
 await expect.poll(()=>scroll.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 await expect(guide).toBeHidden();
 await expect(scroll).not.toHaveAttribute('tabindex','0');
});
