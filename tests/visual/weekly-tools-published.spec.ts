import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const p = {
 id: 'QA-WEEKLY-PROJECT', year: 2569, funding: 'DOH', contract: 'ทดสอบ 01/2569', title: 'ปรับปรุงผิวทางทดสอบ',
 start: '2026-01-01', end: '2026-12-31', amount: 1000000, duration: 365, category: 'UNCATEGORIZED', extensions: [], contractor: 'ผู้รับจ้างทดสอบ', supervisor:'ผู้ควบคุมงานทดสอบ',
};
const entries = {
 [p.id]: { plan: 97.78, actual: 93.43, weekly: 0.31, confirmed: false, payment: 'รอส่งมอบงาน', note: '' }
};
const locked = {
 id: 'qa-archived', title: 'สัปดาห์ที่ 51', start: '2026-11-24', end: '2026-11-30', reference: '2026-11-30',
 year: 2569, funding: 'DOH', locked: true, lockedAt: '2026-11-30T03:00:00Z', entries,
 snapshots: { [p.id]: p },
};
const draft = {
 ...locked, id: 'qa-draft', title: 'สัปดาห์ที่ 52', start: '2026-12-01', end: '2026-12-07', reference: '2026-12-07',
 locked: false, lockedAt: null,
};
const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, years: [2569], reports: [draft, locked], projects: [p], contractors: [], settings: {},
}));

test.use({ serviceWorkers: 'block' });

for (const mode of ['light','dark']) test(`published weekly mobile faces and commands (${mode})`, async ({page})=>{
 await page.addInitScript(theme=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:theme,fontSize:16,motion:false})),mode);
 const unexpectedWrites:string[]=[];
 await page.route('**/*',route=>{
  const request=route.request(), url=new URL(request.url());
  if(url.origin==='https://dohpattani.github.io'&&url.pathname.startsWith('/pn-weekly/')&&request.method()==='GET')return route.continue();
  if(url.hostname.endsWith('.supabase.co')){
   if(url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
   if(/(?:save|commit|delete|upsert|amend|update|insert)/i.test(url.pathname))unexpectedWrites.push(url.pathname);
   return route.fulfill({status:403,json:{message:'Read-only test fixture'}});
  }
  return route.abort();
 });
 await page.goto('https://dohpattani.github.io/pn-weekly/weekly');
 await expect(page.locator('script[src*="app.js?v=027fb5669ceb6fcc"]')).toHaveCount(1);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const week=page.locator('#report-select');
 await week.selectOption('qa-draft');
 const dock=page.locator('.operational-dock'),update=dock.locator('#save-weekly-drafts');
 const tools=dock.locator('.operational-more > summary');
 const create=dock.getByRole('button',{name:'สร้างสัปดาห์ถัดไป'});
 const density=page.locator('.weekly-table-panel>.table-density');
 const count=density.locator('select[data-table-size="weekly"]');
 const manage=density.getByRole('button',{name:'จัดการ',exact:true});
 await expect(dock.locator('#weekly-batch-toggle')).toHaveCount(0);
 await expect(create).toHaveClass(/\bprimary\b/);
 await expect(tools).toHaveAccessibleName('เครื่องมือเพิ่มเติม');
 await expect(tools.locator('svg[aria-hidden="true"]')).toBeVisible();
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await expect(count).toBeVisible();
  const [t,u,n,m,c]=(await Promise.all([tools,update,count,manage,create].map(e=>e.boundingBox()))).map(x=>x!);
  const [toolPaint,numPaint,managePaint]=await Promise.all([
   tools.evaluate(el=>parseFloat(getComputedStyle(el,'::before').height)),
   count.evaluate(el=>parseFloat(getComputedStyle(el.parentElement!,'::before').height)),
   manage.evaluate(el=>parseFloat(getComputedStyle(el,'::before').height))
  ]);
  expect(Math.abs(t.height-u.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(toolPaint-u.height)).toBeLessThanOrEqual(2);
  expect(numPaint).toBe(managePaint);
  expect(Math.abs(n.y+n.height/2-m.y-m.height/2)).toBeLessThanOrEqual(1);
  expect(Math.min(n.height,m.height)).toBeGreaterThanOrEqual(44);
  expect(c.width).toBeGreaterThan(t.width+u.width-1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  console.log(JSON.stringify({width,mode,toolPaint,updateHeight:u.height,numPaint,managePaint,numberTouch:n.height,manageTouch:m.height}));
 }
 await update.click();
 await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
 await update.click();
 await expect(update).toHaveText('อัปเดตข้อมูล');
 await tools.press('Enter');
 await expect(tools.locator('..')).toHaveAttribute('open','');
 await tools.press('Escape');
 await expect(tools.locator('..')).not.toHaveAttribute('open','');
 await count.selectOption('25');
 await expect(count).toHaveValue('25');
 expect(unexpectedWrites).toEqual([]);
});
