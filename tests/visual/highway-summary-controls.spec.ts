import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const route = { id: 'qa-route', route_code: '0042', official_name: 'สายทดสอบ', is_active: true };
const section = { id: 'qa-section', route_id: route.id, section_code: '0201', section_name: 'ช่วงทดสอบ',
 km_start_m: 10000, km_end_m: 12000, is_active: true };
const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: {highwayConfig:{features:{longdoMap:false}}}
}));

test.use({ serviceWorkers: 'block' });

for (const mode of ['dark', 'light']) {
 test(`Highway views center actions and use distinct right-aligned summaries (${mode})`, async ({ page }, info) => {
  const widths: Record<string, number> = { 'desktop-reference': 1440, 'tablet-768': 768, 'mobile-390': 390 };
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
   if (rpc === 'pn2_highway_list_registry') return intercepted.fulfill({ json: { routes: [route], sections: [section], audit: [] } });
   if (rpc === 'pn2_highway_pavement_distance_v1') return intercepted.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if (rpc === 'pn2_load_branding') return intercepted.fulfill({json:{}});
   if (rpc === 'pn2_highway_list_segments') {
    const {requested_kind:kind,requested_section_id:id}=intercepted.request().postDataJSON();
    const row={ id:'qa-'+kind,section_id:section.id,km_start_m:10000,km_end_m:11000,side:'both',
     is_active:true,lanes_left:1,lanes_right:1,row_width_left_m:20,row_width_right_m:20 };
    return intercepted.fulfill({ json: { kind,section_id:id??null,segments:[row] } });
   }
   return intercepted.fulfill({ status: 403, json: { message: 'Only fixture reads are allowed' } });
  });
  await page.goto('/highways');
  const cards=page.locator('.hw-kpi-grid');
   {
    for (const tab of ['routes','sections','pavement','row']) {
     await page.locator(`[data-hw-tab="${tab}"]`).click();
     await expect(cards.locator('.v282-kpi').first()).toBeVisible();
     await expect(cards).not.toContainText('[start, end)');
     if(tab==='row'){
      await expect(cards).not.toContainText(/ช่วงในฐานข้อมูล|วัดจากแนวศูนย์กลาง/);
      await expect(cards.locator('.s')).toHaveCount(1);
     }
     const fills = await cards.locator('.v282-kpi').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
     expect(fills.length).toBeGreaterThan(1);
     expect(new Set(fills).size).toBe(fills.length);
     await expect(cards.locator('.kpi-label').first()).toHaveCSS('text-align','right');
     const controls = page.locator('.hw-mobile-view-toggle > button.btn:visible, .hw-list-toolbar .actions > button.btn:visible, .hw-filter-actions > button.btn:visible, .hw-export-group > button.btn:visible, .hw-export-group .hw-transfer-menu > summary.btn:visible');
     if (width < 900) await expect(page.locator('.hw-mobile-view-toggle > button.btn:visible')).toHaveCount(2);
     for (const control of await controls.all()) await expect(control).toHaveCSS('justify-content','center');
    }

   }
  await info.attach(`highways-${mode}-${width}`,{body:await cards.screenshot(),contentType:'image/png'});
 });
}
