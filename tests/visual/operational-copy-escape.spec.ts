import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version: 1, revision: 0, projects: [], contractors: [], years: [2569], reports: [], settings: {}
}));

test.use({ serviceWorkers: 'block' });

test('connection panel Escape returns focus; contract form keeps input and explains latest end date', async ({ page }, info) => {
 const sizes = { 'desktop-reference': 1440, 'tablet-768': 768, 'mobile-390': 375 };
 const width = sizes[info.project.name as keyof typeof sizes];
 await page.setViewportSize({ width, height: 900 });
 const errors: string[] = [];
 const writes: string[] = [];
 page.on('pageerror', err => errors.push(err.message));
 await page.route('**/*', route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return route.continue();
  if (!url.hostname.endsWith('.supabase.co')) return route.abort();
  const rpc = url.pathname.split('/').at(-1) ?? '';
  if (rpc === 'pn2_load_screen') return route.fulfill({ json: workspace });
  if (rpc === 'pn2_highway_list_registry') return route.fulfill({ json: { routes: [], sections: [], audit: [] } });
  if (rpc === 'pn2_highway_list_segments') return route.fulfill({ json: { segments: [] } });
  if (rpc === 'pn2_highway_list_import_batch') return route.fulfill({ json: { batches: [] } });
  if (rpc.startsWith('pn2_load_')) return route.fulfill({ json: [] });
  writes.push(rpc);
  return route.fulfill({ status: 403, json: { message: 'Read-only fixture' } });
 });

 await page.goto('/dashboard');
 const trigger = page.getByRole('button', { name: 'ข้อมูลการเชื่อมต่อและระบบ' });
 if (!(await trigger.isVisible())) await page.locator('#mobile-menu').click();
 await expect(trigger).toBeVisible();
 await trigger.focus();
 await trigger.press('Enter');
 const outbox = page.getByRole('dialog', { name: 'งานรอส่งฐานข้อมูล' });
 await expect(outbox).toBeVisible();
 await expect(outbox.getByRole('button', { name: 'ปิด', exact: true })).toBeFocused();
 await page.evaluate(() => document.fonts.ready);
 await info.attach(`outbox-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
 // Reuse the existing lock state; do not send a retry to any database.
 const retry = outbox.getByRole('button', { name: 'ลองส่งอีกครั้ง', exact: true });
 await retry.evaluate(node => node.setAttribute('aria-busy', 'true'));
 await page.keyboard.press('Escape');
 await expect(outbox).toBeVisible();
 await retry.evaluate(node => node.removeAttribute('aria-busy'));
 await page.keyboard.press('Escape');
 await expect(outbox).toBeHidden();
 await expect(trigger).toBeFocused();

 await page.goto('/projects');
 const add = page.locator('[data-action="new-project"]').filter({ visible: true }).first();
 await expect(add).toBeVisible();
 await add.click();
 const contract = page.getByRole('dialog', { name: 'เพิ่มสัญญาใหม่' });
 const latest = contract.getByRole('textbox', { name: 'วันสิ้นสุดสัญญาล่าสุด *', exact: true });
 await expect(latest).toBeVisible();
 await expect(contract.locator('input[name="end"]')).toHaveAttribute('required', '');
 await expect(contract.getByText(/ตรวจวันสิ้นสุดล่าสุดที่อนุมัติ/)).toBeVisible();
 const number = contract.getByLabel('เลขสัญญา *', { exact: true });
 await number.fill('QA-NO-SAVE');
 await page.keyboard.press('Escape');
 await expect(contract).toBeVisible();
 await expect(number).toHaveValue('QA-NO-SAVE');
 await latest.scrollIntoViewIfNeeded();
 await info.attach(`contract-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
 await contract.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
 await expect(contract).toBeHidden();
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});
