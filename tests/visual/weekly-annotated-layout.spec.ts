import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const p = {
 id: 'QA-WEEKLY-PROJECT', year: 2569, funding: 'DOH', contract: 'ทดสอบ 01/2569', title: 'ปรับปรุงผิวทางทดสอบ',
 start: '2026-01-01', end: '2026-12-31', amount: 1000000, duration: 365, category: 'UNCATEGORIZED', extensions: [], contractor: 'ผู้รับจ้างทดสอบ',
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

for (const mode of ['light', 'dark']) {
 test(`weekly annotation layout and locked-report safety (${mode})`, async ({ page }, info) => {
  const exact = process.env.PN_WEEKLY_ANNOTATION_VIEWPORTS === '1';
  const widths: Record<string, number> = { 'desktop-reference': exact ? 1090 : 1440, 'tablet-768': 768, 'mobile-390': exact ? 556 : 375 };
  await page.setViewportSize({ width: widths[info.project.name], height: 814 });
  await page.addInitScript(theme => localStorage.setItem('pn-weekly-ui-theme-v1', JSON.stringify({
   theme: 'emerald', mode: theme, fontSize: 16, motion: false
  })), mode);
  const otherRpcs: string[] = [];
  const amendments: Array<{report_id:string;entries_patch:Record<string,{note:string}>}> = [];
  await page.route('**/*', async intercepted => {
   const url = new URL(intercepted.request().url());
   if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return intercepted.continue();
   if (!(url.hostname.endsWith('.supabase.co'))) return intercepted.abort();
   const rpc = url.pathname.split('/').at(-1) ?? '';
   if (rpc === 'pn2_load_screen') return intercepted.fulfill({ json: workspace });
   if (rpc === 'pn2_amend_report_delta') {
    const body = intercepted.request().postDataJSON();
    amendments.push(body);
    const document = structuredClone(workspace);
    const target = document.reports.find(r => r.id === body.report_id);
    for (const [id, patch] of Object.entries(body.entries_patch)) Object.assign(target.entries[id], patch);
    document.revision += 1;
    return intercepted.fulfill({json:{document}});
   }
   otherRpcs.push(rpc);
   return intercepted.fulfill({ status: 403, json: { message: 'Fixture reads only' } });
  });
  await page.goto('/weekly');
  const scope = page.locator('#institutional-scope .period-control');
  const week = scope.locator('#report-select');
  await expect(week.locator('option[value="qa-draft"]')).toHaveCount(1);
  await week.selectOption('qa-draft');
  await expect(week).toHaveValue('qa-draft');
  await expect(page.getByText('บันทึกไม่สำเร็จ', { exact:true })).toHaveCount(0);
  expect(await scope.locator('select').evaluateAll(nodes => nodes.map(node => node.id))).toEqual(['year','funding-select','report-select']);
  await expect(week).toHaveAccessibleName('สัปดาห์รายงาน');
  if (widths[info.project.name] >= 1090) {
   const positions = await scope.locator('select').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
   expect(Math.abs(positions[1] - positions[2])).toBeLessThan(6);
  }
  await expect(page.locator('#report-select')).toHaveCount(1);
  const metrics = page.locator('[data-reference-metrics="weekly"]');
  await expect(metrics.locator('.reference-metric')).toHaveCount(4);
  const desktop = widths[info.project.name] >= 1024;
  if (desktop) await expect(metrics).toBeHidden();
  else await expect(metrics).toBeVisible();
  await expect(metrics.locator('.v282-ring')).toHaveCount(0);
  await expect(metrics.locator('.reference-metric').first()).toContainText('+0.31%');
  await expect(metrics.locator('.reference-metric').first().locator('.v282-progress-track')).toHaveCount(0);
  await expect(metrics.locator('.weekly-metric-target')).toHaveCount(1);
  expect(await metrics.locator('.reference-metric-copy').evaluateAll(nodes =>
   nodes.every(node => getComputedStyle(node).textAlign === 'right'))).toBe(true);
  const dock = page.locator('#app .operational-dock');
  const batch = dock.locator(':scope > .weekly-batch-tools:first-child');
  await expect(batch.getByText('โหมดกรอกต่อเนื่อง', { exact: true })).toBeVisible();
  await expect(dock.locator('#save-weekly-drafts')).toBeVisible();
  await expect(dock.locator('#save-weekly-drafts')).toBeDisabled();
  const archiveAction = dock.getByRole('button', { name: /ตรวจสอบและเก็บรายงาน/ });
  await expect(archiveAction).toBeVisible();
  if (desktop) {
   const buttons = [
    batch.locator('.batch-mode-label'), dock.locator('#save-weekly-drafts'),
    archiveAction, dock.locator(':scope > details > summary.btn'),
   ];
   const heights = await Promise.all(buttons.map(button =>
    button.evaluate(node => node.getBoundingClientRect().height)));
   expect(Math.max(...heights) - Math.min(...heights), heights.join(', ')).toBeLessThanOrEqual(1);
   expect(heights[0]).toBeGreaterThanOrEqual(40);
   const profile = page.locator('#sidebar-profile-btn');
   await expect(profile).toBeVisible();
   expect(await profile.evaluate(button => {
    const frame = button.parentElement!.getBoundingClientRect(), box = button.getBoundingClientRect();
    return box.left >= frame.left && box.right <= frame.right;
   })).toBe(true);
  }
  if (mode === 'dark') {
   for (const button of [archiveAction, dock.locator('#save-weekly-drafts')]) {
    await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(button).toHaveCSS('background-color', 'rgb(15, 103, 95)');
   }
  }

  await expect(page.locator('#executiveHeader .weekly-batch-tools')).toHaveCount(0);
  expect(await dock.evaluate(node => node.previousElementSibling?.matches('[data-reference-metrics="weekly"]'))).toBe(true);
  const stages = page.locator('.weekly-bento-card');
  await expect(stages).toHaveCount(6);
  await expect(stages.first()).toBeVisible();
  expect(await stages.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth))).toBe(true);
  const rightInsets = await stages.evaluateAll(nodes => nodes.map(node =>
   Math.round(node.getBoundingClientRect().right - node.querySelector('.bento-number')!.getBoundingClientRect().right)));
  expect(rightInsets.every(inset => inset >= 0 && inset < 30), rightInsets.join(', ')).toBe(true);
  if (widths[info.project.name] <= 640) {
   const row = page.locator('.weekly-table.mobile-records tbody tr').filter({ has: page.locator('.weekly-dates-action') }).first();
   const dates = row.getByRole('button', { name: 'บันทึกวันที่ส่งมอบ ตรวจรับ และเบิกจ่าย' });
   await expect(dates.getByText('วันที่ส่งมอบ–เบิกจ่าย', { exact: true })).toBeVisible();
   await expect(dates.locator('svg')).toHaveCount(1);
   expect((await dates.boundingBox())?.height).toBeGreaterThanOrEqual(44);
   const progress = row.locator('.weekly-input').first();
   const note = row.locator('.weekly-note');
   expect((await progress.boundingBox())?.width).toBeLessThan((await note.boundingBox())?.width ?? 0);
   await dates.click();
   await expect(page.getByText(/วันที่ส่งมอบ ตรวจรับ และเบิกจ่าย · ทดสอบ/)).toBeVisible();
   await page.locator('#modal').getByRole('button', { name: 'ปิด', exact: true }).click();
   await expect(page.locator('#modal')).toBeHidden();
  }
  const backgrounds = await stages.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundImage));
  expect(backgrounds.every(s => s.startsWith('linear-gradient('))).toBe(true);
  expect(new Set(backgrounds).size).toBe(6);
  const metricBackgrounds = await metrics.locator('.reference-metric').evaluateAll(nodes =>
   nodes.map(node => getComputedStyle(node).backgroundImage));
  expect(metricBackgrounds.every(s => s.includes('linear-gradient(90deg'))).toBe(true);
  expect(new Set(metricBackgrounds).size).toBeGreaterThanOrEqual(3);
  const running = stages.filter({ hasText: 'กำลังดำเนินการ' }).first();
  await running.click();
  await expect(running).toHaveClass(/selected/);
  const assertNoOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
  await assertNoOverflow();
  await page.evaluate(() => { window.scrollTo(0,0); return document.fonts.ready; });
  await info.attach(`weekly-draft-${mode}-${widths[info.project.name]}`, {
   body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png'
  });
  await page.locator('#executiveTheme').click();
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode', mode === 'dark' ? 'light' : 'dark');
  const switchedBackgrounds = await stages.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundImage));
  expect(switchedBackgrounds).not.toEqual(backgrounds);
  expect(new Set(switchedBackgrounds).size).toBe(6);
  expect(await metrics.locator('.reference-metric').evaluateAll(nodes =>
   nodes.map(node => getComputedStyle(node).backgroundImage))).not.toEqual(metricBackgrounds);
  await expect(running).toHaveClass(/selected/);
  await expect(metrics.locator('.reference-metric').first()).toContainText('+0.31%');
  await page.locator('#executiveTheme').click();
  await batch.locator('#weekly-batch-toggle').check();
  await week.selectOption('qa-archived');
  await expect(week).toHaveValue('qa-archived');
  await expect(page.getByText(/เก็บรายงานเข้าคลังแล้ว/)).toHaveCount(0);
  await expect(dock.getByRole('button', { name: /สร้างสัปดาห์ถัดไป/ })).toBeVisible();
  await expect(batch).toBeVisible();
  await expect(batch.locator('#weekly-batch-toggle')).toBeEnabled();
  await expect(batch.locator('#weekly-batch-toggle')).toBeChecked();
  await expect(batch.locator('#save-weekly-drafts')).toBeVisible();
  await expect(batch.locator('#save-weekly-drafts')).toBeDisabled();
  await expect(page.locator('#app')).toHaveAttribute('data-report-locked','true');
  await assertNoOverflow();
  await page.evaluate(() => { window.scrollTo(0,0); });
  await info.attach(`weekly-archived-${mode}-${widths[info.project.name]}`, {
   body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png'
  });
  const archivedNote = page.locator('.weekly-table input[data-entry="note"]').first();
  await archivedNote.fill('ทดสอบแก้รายงานย้อนหลัง');
  expect(amendments).toHaveLength(0);
  await expect(batch.locator('#save-weekly-drafts')).toBeEnabled();
  await batch.locator('#save-weekly-drafts').click();
  await expect.poll(() => amendments.length).toBe(1);
  expect(amendments[0].report_id).toBe('qa-archived');
  expect(amendments[0].entries_patch[p.id].note).toBe('ทดสอบแก้รายงานย้อนหลัง');
  await expect(batch.locator('#save-weekly-drafts')).toBeDisabled();
  await expect(page.locator('#app')).toHaveAttribute('data-report-locked','true');
  await week.selectOption('qa-draft');
  await batch.locator('#weekly-batch-toggle').check();
  await page.locator('.weekly-table input[data-entry="note"]').first().fill('ร่างทดสอบบนเครื่อง');
  await expect(batch.locator('#save-weekly-drafts')).toBeEnabled();
  await expect(batch.locator('#draft-count')).toHaveText('1');
  expect(otherRpcs.filter(name => /save|update|delete|archive|apply/i.test(name))).toEqual([]);
 });
}

test('weekly table discloses horizontal scrolling only when needed', async ({ page }, info) => {
 test.skip(info.project.name !== 'desktop-reference', 'Uses one browser context to cross the 640px layout boundary.');
 await page.route('**/*', request => {
  const url = new URL(request.request().url());
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) return request.fulfill({json: workspace});
  return request.abort();
 });
 await page.setViewportSize({width: 640, height: 800});
 await page.goto('/weekly');
 const panel = page.locator('.weekly-table-panel');
 const scroll = panel.locator('.table-scroll');
 const hint = panel.locator('#weekly-table-scroll-guide');
 await expect(panel.getByText('ทดสอบ 01/2569', {exact: true}).first()).toBeVisible();
 await expect(hint).toHaveCount(1);
 await expect(hint).toBeHidden();
 await expect(scroll).not.toHaveAttribute('tabindex', '0');
 await page.setViewportSize({width: 641, height: 800});
 await expect(hint).toBeVisible();
 await expect(scroll).toHaveAccessibleName('ตารางรายสัปดาห์');
 await expect(scroll).toHaveAccessibleDescription(/ปุ่มลูกศร/);
 await expect(scroll).toHaveAttribute('tabindex', '0');
 const pinned = scroll.locator('.identity-column').first();
 const before = await pinned.evaluate(cell => cell.getBoundingClientRect().left);
 await scroll.focus();
 await expect(scroll).toBeFocused();
 await page.keyboard.press('ArrowRight');
 await expect.poll(() => scroll.evaluate(region => region.scrollLeft)).toBeGreaterThan(0);
 const after = await pinned.evaluate(cell => cell.getBoundingClientRect().left);
 expect(Math.abs(after-before)).toBeLessThanOrEqual(1);
 expect(await page.evaluate(() => document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await page.setViewportSize({width: 640, height: 800});
 await expect(hint).toBeHidden();
 await expect(scroll).not.toHaveAttribute('tabindex', '0');
 await expect(scroll).not.toHaveAttribute('role', 'region');
});
