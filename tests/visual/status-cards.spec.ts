import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const asset = { id: 'QA-STATUS-ASSET', routeNumber: '42', controlSection: '0201', sectionName: 'ช่วงทดสอบ' };
const route = { id: 'qa-route', route_code: '0042', official_name: 'สายทดสอบ', is_active: true };
const section = { id: 'qa-section', route_id: route.id, section_code: '0201', section_name: 'ช่วงทดสอบ',
 km_start_m: 10000, km_end_m: 12000, is_active: true };
const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: { roadSections: [asset] }
}));

test.use({ serviceWorkers: 'block' });

for (const mode of ['dark', 'light']) {
 test(`status cards remain readable on all three affected pages (${mode})`, async ({ page }, info) => {
  const widths: Record<string, number> = { 'desktop-reference': 1440, 'tablet-768': 768, 'mobile-390': 375 };
  const width = widths[info.project.name];
  await page.setViewportSize({ width, height: 950 });
  await page.addInitScript(theme => localStorage.setItem('pn-weekly-ui-theme-v1', JSON.stringify({
   theme: 'emerald', mode: theme, fontSize: 16, motion: false
  })), mode);
  await page.route('**/*', async intercepted => {
   const url = new URL(intercepted.request().url());
   if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return intercepted.continue();
   if (!url.hostname.endsWith('.supabase.co')) return intercepted.abort();
   const rpc = url.pathname.split('/').at(-1);
   if (rpc === 'pn2_load_screen') return intercepted.fulfill({ json: workspace });
   if (rpc === 'pn2_load_asset_history') return intercepted.fulfill({ json: {
    assets: [{...asset,contractCount:1}], asset, years: [2569], fundingSources: [{id:'DOH',name:'กรมทางหลวง'}], contractRegistry: [], unlinkedContracts: 5
   } });
   if (rpc === 'pn2_highway_list_registry') return intercepted.fulfill({ json: { routes: [route], sections: [section], audit: [] } });
   if (rpc === 'pn2_highway_list_segments') return intercepted.fulfill({ json: { segments: [] } });
   return intercepted.fulfill({ status: 403, json: { message: 'Only fixture reads are allowed' } });
  });
  const screens = [
   { path: '/dashboard', grid: '.dash-kpis.v282-kpi-grid' },
   { path: '/highways', grid: '.hw-kpi-grid' },
   { path: '/asset-history', grid: '.ah-kpi-grid' }
  ];
  for (const { path, grid } of screens) {
   await page.goto(path);
   const cards = page.locator(grid);
   await expect(cards).toBeVisible();
   if (path === '/highways') await expect(cards.getByText('สายทางในขอบเขต', {exact: true})).toBeVisible();
   if (path === '/asset-history') await expect(cards.getByText(/10\+000.*12\+000/)).toBeVisible();
   if (path === '/dashboard') {
    await expect(cards.locator('button .v282-ring')).toHaveCount(0);
    await expect(cards.locator('button .dash-exec-icon svg')).toHaveCount(4);
    await expect(cards.locator('button[data-view=weekly]')).toHaveAccessibleName(/ความคืบหน้าสะสม/);
    await expect(cards.locator('button[data-go-pending]')).toContainText('ไม่มีรายการที่ต้องติดตาม');
    const measures=await cards.locator('button').evaluateAll(nodes=>nodes.map(el=>({
     top:Math.round(el.getBoundingClientRect().top), height:Math.round(el.getBoundingClientRect().height)
    })));
    expect(new Set(measures.map(x=>x.height)).size).toBe(1);
    await expect(cards.locator('.dash-kpi-spark')).toHaveCount(1);
   }
   await page.evaluate(() => document.fonts.ready);
   await info.attach(`${path.slice(1)}-${mode}-${width}`, {
    body: await cards.screenshot({ animations: 'disabled' }), contentType: 'image/png'
   });
   if(path==='/asset-history'){
    await expect(cards.locator('.ah-kpi-sub')).toHaveCount(0);
    await expect(cards.locator('.ah-kpi-label').first()).toHaveCSS('text-align','end');
    await expect(page.locator('.ah-filter-hint')).toContainText('5');
    const filterCard=page.locator('.ah-filter-card'),search=filterCard.locator('#history-search');
    await expect(page.locator('#history-search')).toHaveCount(1);
    await expect(search).toBeVisible();
    for(const field of ['historyFunding','historyYear','historyAsset','historySide'])await expect(filterCard.locator('#history-choice-'+field+'-trigger')).toBeVisible();
    await expect(cards.locator('.ah-kpi-heading > svg[aria-hidden=true]')).toHaveCount(4);
    await search.fill('QA-only');await expect(search).toBeFocused();await expect(search).toHaveValue('QA-only');await search.fill('');
   }
   if(path!=='/highways'){
    const fills=await cards.evaluate(el=>[...el.children].map(card=>getComputedStyle(card).backgroundColor));
    expect(new Set(fills).size).toBe(fills.length);
    await expect(cards.locator('.v, .ah-kpi-val').first()).toHaveCSS('text-align','end');
   }
   const layout = await cards.evaluate(gridNode => Array.from(gridNode.children).map(card => {
    const label = card.querySelector('h3, .kpi-label, .ah-kpi-label')!;
    const value = card.querySelector('.v, .ah-kpi-val')!;
    const detail = card.querySelector('.s, .ah-kpi-sub')!;
    const b = card.getBoundingClientRect(), l = label.getBoundingClientRect(), v = value.getBoundingClientRect();
    const ring = card.querySelector('.v282-ring')?.getBoundingClientRect();
    return {
     x:b.x, y:b.y, right:b.right,
     ordered: l.top < v.top && (!detail || v.top < detail.getBoundingClientRect().top),
     align: getComputedStyle(label).textAlign,
     clipping: [label, value, detail].some(n => n && n.scrollWidth > n.clientWidth + 1),
     ringTrailing: !ring || ring.x >= l.x,
    };
   }));
   expect(new Set(layout.map(card => Math.round(card.x))).size).toBe(width === 1440 ? 4 : 2);
   for (const card of layout) {
    expect(card).toMatchObject({ ordered: true, align: path === '/highways' ? 'right' : path === '/asset-history' ? 'end' : 'start', clipping: false, ringTrailing: true });
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.right).toBeLessThanOrEqual(width + 1);
   }
  }
 });
}
