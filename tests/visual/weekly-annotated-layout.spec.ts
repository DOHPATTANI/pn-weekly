import {toggleFixtureTheme} from './theme-fixture';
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
  const week = page.locator('#executiveHeader .pn-week-under-reference #report-select');
  await expect(week.locator('option[value="qa-draft"]')).toHaveCount(1);
  await week.selectOption('qa-draft');
  await expect(week).toHaveValue('qa-draft');
  await expect(page.getByText('บันทึกไม่สำเร็จ', { exact:true })).toHaveCount(0);
  expect(await scope.locator('select').evaluateAll(nodes => nodes.map(node => node.id))).toEqual(['year','funding-select']);
  await expect(week).toHaveAccessibleName('สัปดาห์รายงาน');
  await expect(page.locator('#executiveHeader .weekly-archive-status,#executiveHeader .week-management')).toHaveCount(0);
  const paintedScope=await scope.locator('.pn-scope-label').evaluateAll(labels =>
   labels.every(el => el.scrollWidth <= el.clientWidth + 1));
  expect(paintedScope).toBe(true);

  expect(await week.evaluate(node => {
   const description = document.querySelector('#page-description')!.getBoundingClientRect();
   return node.getBoundingClientRect().top >= description.bottom - 1;
  })).toBe(true);
  await expect(page.locator('#report-select')).toHaveCount(1);
  const metrics = page.locator('[data-reference-metrics="weekly"]');
  await expect(metrics).toHaveCount(0);
  const desktop = widths[info.project.name] >= 851;
  const dock = page.locator('#app .operational-dock');
  const batch = dock.locator(':scope > .weekly-batch-tools');
  const update = batch.locator('#save-weekly-drafts');
  const create = dock.getByRole('button', {name:'สร้างสัปดาห์ถัดไป'});
  await expect(dock.locator('#weekly-batch-toggle')).toHaveCount(0);
  await expect(create).toHaveClass(/\bprimary\b/);
  await expect(update).toHaveText('อัปเดตข้อมูล');
  await update.press('Enter');
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
  await expect(update).toBeFocused();
  await update.press('Enter');
  await expect(update).toHaveText('อัปเดตข้อมูล');
  await expect(update).toBeFocused();
  const archiveAction = dock.getByRole('button', { name: /ตรวจสอบและเก็บรายงาน/ });
  await expect(archiveAction).toBeVisible();
  {
   const tools = dock.locator(':scope > details > summary.btn');
   await expect(tools).toHaveAccessibleName('เครื่องมือเพิ่มเติม');
   await expect(tools.locator('svg[aria-hidden="true"]')).toBeVisible();
   const buttons = [update, tools];
   const sizes = await Promise.all(buttons.map(button => button.boundingBox()));
   expect(sizes.every(box=>box && box.height>=40)).toBe(true);
   const [createBox,editBox,toolsBox]=[await create.boundingBox(),...sizes];
   expect(Math.abs(createBox.height-editBox.height)).toBeLessThanOrEqual(1);
   expect(Math.abs(editBox.height-toolsBox.height)).toBeLessThanOrEqual(1);
   if(widths[info.project.name]<=640){
    expect(createBox.y+createBox.height).toBeLessThanOrEqual(editBox.y);
    expect(editBox.x).toBeLessThan(toolsBox.x);
   }
  }
  if (desktop) {
   const profile = page.locator('#sidebar-profile-btn');
   await expect(profile).toBeVisible();
   expect(await profile.evaluate(button => {
    const frame = button.parentElement!.getBoundingClientRect(), box = button.getBoundingClientRect();
    return box.left >= frame.left && box.right <= frame.right;
   })).toBe(true);
  }
  const activeColors=()=>create.evaluate(node=>{
   const probe=document.createElement('span');probe.style.color='var(--primary)';node.append(probe);
   const expected=getComputedStyle(probe).color;
   probe.remove();
   const style=getComputedStyle(node),paint=getComputedStyle(node,'::before');
   return {expected,actual:paint.content==='none'?style.backgroundColor:paint.backgroundColor};
  });
  await expect.poll(activeColors).toEqual(expect.objectContaining({actual:(await activeColors()).expected}));

  await expect(page.locator('#executiveHeader .weekly-batch-tools')).toHaveCount(0);
  expect(await dock.evaluate(node => node.previousElementSibling?.matches('.weekly-summary'))).toBe(true);
  const density = page.locator('.weekly-table-panel > .table-density').filter({
   has: page.locator('select[data-table-size="weekly"]'),
  });
  await expect(density).toBeVisible();
  const geometry = await density.evaluate(node => {
   const row = node.getBoundingClientRect();
   const select = node.querySelector('select[data-table-size]')!;
   const label = select.closest('label')!.getBoundingClientRect();
   const manage = node.querySelector('button[data-selection-mode]')!.getBoundingClientRect();
   const style = getComputedStyle(node);
   return {
    height: row.height, top: parseFloat(style.paddingTop), bottom: parseFloat(style.paddingBottom),
    rightGap: row.right - manage.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth),
    manageHeight: manage.height, gap: manage.left - label.right,
    midline: Math.abs((manage.top + manage.bottom - label.top - label.bottom) / 2),
   };
  });
  expect(geometry.top + geometry.bottom).toBeLessThanOrEqual(10);
  expect(Math.abs(geometry.rightGap)).toBeLessThanOrEqual(2);
  expect(geometry.manageHeight).toBeGreaterThanOrEqual(40);
  expect(geometry.gap).toBeGreaterThanOrEqual(0);
  expect(geometry.midline).toBeLessThanOrEqual(2);
  expect(geometry.height).toBeLessThanOrEqual(desktop ? 60 : 110);
  if (await page.evaluate(() => innerWidth <= 640)) {
   const nav = page.locator('#mobile-bottom-nav');
   const footprint = await nav.evaluate(node => ({
    height: node.getBoundingClientRect().height,
    targets: Array.from(node.querySelectorAll('button'), button => button.getBoundingClientRect().height),
   }));
   expect(footprint.height).toBe(54);
   expect(footprint.targets).toHaveLength(5);
   expect(Math.min(...footprint.targets)).toBeGreaterThanOrEqual(48);
  }
  const stages = page.locator('.weekly-bento-card');
  await expect(stages).toHaveCount(6);
  await expect(stages.first()).toBeVisible();
  await expect(stages.locator('.pn-week-bar')).toHaveCount(6);
  await expect(stages.locator('.pn-week-status-icon')).toHaveCount(6);
  await expect(stages.first().locator('.pn-week-bar-number')).toHaveText('100%');
  expect(await stages.evaluateAll(nodes => nodes.every(node => {
   const bar = node.querySelector('.pn-week-bar')!.getBoundingClientRect();
   const percent = node.querySelector('.pn-week-bar-number')!.getBoundingClientRect();
   const count = node.querySelector('.bento-number')!.getBoundingClientRect();
   const title = node.querySelector('.bento-title')!;
   return title.scrollWidth <= title.clientWidth + 1 && bar.right <= count.left && percent.right <= bar.right && percent.left >= bar.left && percent.top >= bar.top && percent.bottom <= bar.bottom && Math.abs((bar.top + bar.bottom) / 2 - (count.top + count.bottom) / 2) <= 1;
  }))).toBe(true);
  expect(await stages.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth))).toBe(true);
  const rightInsets = await stages.evaluateAll(nodes => nodes.map(node =>
   Math.round(node.getBoundingClientRect().right - node.querySelector('.bento-number')!.getBoundingClientRect().right)));
  expect(rightInsets.every(inset => inset >= 0 && inset < 30), rightInsets.join(', ')).toBe(true);
  if (widths[info.project.name] <= 640) {
   const row = page.locator('.weekly-table.mobile-records tbody tr[data-id="'+p.id+'"]');
   await expect(row.locator('[data-contract-dates]')).toHaveCount(0);
   const people = row.locator('.pn-weekly-person-prefix');
   await expect(people).toHaveText(['ผู้รับจ้าง:', 'ผู้ควบคุมงาน:']);
   await expect(people.locator('svg')).toHaveCount(2);
   expect(await people.evaluateAll(nodes => nodes.every(el => el.getBoundingClientRect().width > 0))).toBe(true);
   await expect(row.locator('[data-name-kind="contractor"]')).toHaveText('ผู้รับจ้างทดสอบ');
   await expect(row.locator('[data-name-kind="supervisor"]')).toContainText('ผู้ควบคุมงานทดสอบ');
   const progress = row.locator('.weekly-input').first();
   const note = row.locator('.weekly-note');
   expect((await progress.boundingBox())?.width).toBeLessThan((await note.boundingBox())?.width ?? 0);
  }
  const backgrounds = await stages.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundImage));
  expect(backgrounds.every(s => s.startsWith('linear-gradient('))).toBe(true);
  expect(new Set(backgrounds).size).toBe(6);
  const expired = stages.filter({ hasText: 'หมดอายุสัญญา' }).first();
  await expired.click();
  await expect(expired).toHaveClass(/selected/);
  await expect(stages.first().locator('.pn-week-bar-number')).toHaveText('100%');
  await expect(stages.filter({ hasText: 'กำลังดำเนินการ' }).locator('.pn-week-bar-number')).toHaveText('100%');
  await stages.first().click();
  const manage = page.locator('.selection-toolbar[data-selection-for^="weekly:"]');
  await manage.getByRole('button', { name:'จัดการ',exact:true }).click();
  expect(await manage.locator(':scope > :is(label,button)').allTextContents()).toEqual([
   ' เลือกทั้งหมด', 'ส่งออกที่เลือก', 'แก้ไขรายการที่เลือก', 'ยืนยันที่เลือก', 'ยกเลิกการเลือก'
  ]);
  await manage.getByRole('button', { name:'ยกเลิกการเลือก',exact:true }).click();
  const running = stages.filter({ hasText: 'กำลังดำเนินการ' }).first();
  await running.click();
  await expect(running).toHaveClass(/selected/);
  await expect(stages.first().locator('.pn-week-bar-number')).toHaveText('100%');
  const assertNoOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual((page.viewportSize()?.width ?? 0) + 1);
  await assertNoOverflow();
  await page.evaluate(() => { window.scrollTo(0,0); return document.fonts.ready; });
  await info.attach(`weekly-draft-${mode}-${widths[info.project.name]}`, {
   body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png'
  });
  await toggleFixtureTheme(page);
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode', mode === 'dark' ? 'light' : 'dark');
  const switchedBackgrounds = await stages.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundImage));
  // Approved shared semantic palette is invariant across theme modes; labels remain white on the gradient.
  expect(switchedBackgrounds).toEqual(backgrounds);
  expect(await stages.locator('.pn-week-bar-number').evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).color==='rgb(255, 255, 255)'))).toBe(true);
  expect(new Set(switchedBackgrounds).size).toBe(6);
  await expect(running).toHaveClass(/selected/);
  await expect(stages.first().locator('.pn-week-bar-number')).toHaveText('100%');
  await toggleFixtureTheme(page);
  await update.click();
  await week.selectOption('qa-archived');
  await expect(week).toHaveValue('qa-archived');
  await expect(page.getByText(/เก็บรายงานเข้าคลังแล้ว/)).toHaveCount(0);
  await expect(dock.getByRole('button', { name: /สร้างสัปดาห์ถัดไป/ })).toBeVisible();
  const commandOrder = await dock.evaluate(node => {
   const tools = node.querySelector(':scope > .operational-more')!;
   const next = node.querySelector(':scope > [data-action="new-report"]')!;
   const edit = node.querySelector(':scope > .weekly-batch-tools')!;
   return !!(next.compareDocumentPosition(edit)&Node.DOCUMENT_POSITION_FOLLOWING)
    && !!(edit.compareDocumentPosition(tools)&Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(commandOrder).toBe(true);

  await expect(batch).toBeVisible();
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
  await expect(page.locator('#app')).toHaveAttribute('data-report-locked','true');
  await assertNoOverflow();
  await page.evaluate(() => { window.scrollTo(0,0); });
  await info.attach(`weekly-archived-${mode}-${widths[info.project.name]}`, {
   body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png'
  });
  if (widths[info.project.name] <= 640) {
   const compact = page.locator('.pn-archived-card').first();
   await update.click();
   await expect(compact).toBeVisible();
   await expect(page.locator('.pn-archived-cards')).toHaveCount(1);
   await expect(compact.locator('.pn-archived-metrics')).toContainText('93.43%');
   expect(await compact.evaluate(node=>node.getBoundingClientRect().height)).toBeLessThan(260);
   await expect(compact.getByRole('button', {name:/^ดูรายละเอียด/})).toHaveCount(0);
   await manage.getByRole('button', {name:'จัดการ',exact:true}).click();
   await expect(compact).toHaveCount(0);
   await page.locator('.weekly-table .management-column [data-row-details]').first().click();
   await expect(page.locator('#modal')).toBeVisible();
   await page.locator('#modal').getByRole('button', {name:'ปิดหน้าต่าง',exact:true}).first().click();
   await expect(page.locator('.weekly-table')).toBeVisible();
   await manage.getByRole('button', {name:'ยกเลิกการเลือก',exact:true}).click();
   await expect(compact).toBeVisible();
   await expect(page.locator('.pn-archived-cards')).toHaveCount(1);
   await update.click();
   await expect(compact).toHaveCount(0);
  }
  const archivedNote = page.locator('.weekly-table input[data-entry="note"]').first();
  const originalNote=await archivedNote.inputValue();
  await archivedNote.fill('ทดสอบคืนค่า');
  await expect(update).toContainText('บันทึกค่าที่แก้ไข');
  await archivedNote.fill(originalNote);
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
  await archivedNote.fill('ทดสอบแก้รายงานย้อนหลัง');
  expect(amendments).toHaveLength(0);
  await expect(batch.locator('#save-weekly-drafts')).toBeEnabled();
  await batch.locator('#save-weekly-drafts').click();
  await expect.poll(() => amendments.length).toBe(1);
  expect(amendments[0].report_id).toBe('qa-archived');
  expect(amendments[0].entries_patch[p.id].note).toBe('ทดสอบแก้รายงานย้อนหลัง');
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
  await expect(page.locator('#app')).toHaveAttribute('data-report-locked','true');
  await week.selectOption('qa-draft');
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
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
 await expect(hint).toHaveCSS('clip-path','inset(50%)');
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

test('overview completion and cumulative comparison use the scoped report in both themes', async ({ page }, info) => {
 const complete = { ...entries[p.id], actual:100, plan:100, payment:'เบิกจ่ายแล้ว' };
 const overviewFixture = structuredClone(workspace);
 for (const report of overviewFixture.reports) report.entries[p.id] = complete;
 await page.route('**/*', request => {
  const url = new URL(request.request().url());
  if (['localhost','127.0.0.1'].includes(url.hostname)) return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) return request.fulfill({json:overviewFixture});
  return request.abort();
 });
 await page.goto('/dashboard');
 await expect(page.locator('.dash-v25-filter [data-action="new-report"]')).toHaveCount(0);
 await expect(page.locator('.pn-overview-stage .pn-stage-icon')).toHaveCount(5);
 await expect(page.locator('.pn-overview-panel').first()).toBeVisible();
 await expect(page.locator('.pn-overview-ring-center b')).toHaveText('100%');
 await expect(page.locator('.pn-overview-ring svg circle')).toHaveCount(3);
 const ring = page.locator('.pn-overview-ring');
 await ring.scrollIntoViewIfNeeded();
 const rect = await ring.boundingBox();
 expect(rect).not.toBeNull();
 const point={x:rect!.x+rect!.width/2,y:rect!.y+rect!.height*11/120};
 const tip=page.getByRole('tooltip');
 if(info.project.name==='desktop-reference'){
  await page.mouse.move(point.x,point.y);
 }else{
  await page.touchscreen.tap(point.x,point.y);
 }
 await expect(tip).toHaveText('แล้วเสร็จ 100%');
 await expect(tip).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(tip).toBeHidden();

 await expect(page.getByRole('heading',{name:'ผลงานจริงเทียบแผนสะสม'})).toBeVisible();
 const mode = await page.locator('html').getAttribute('data-ui-effective-mode');
 await expect(page.locator('.pn-overview-ring-center b')).toHaveCSS('color', 'rgb(255, 255, 255)');
 await toggleFixtureTheme(page);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode==='light'?'dark':'light');
 await expect(page.locator('.pn-overview-ring-center b')).toHaveCSS('color', 'rgb(255, 255, 255)');
 expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 await info.attach('overview-status-and-comparison',{body:await page.locator('.pn-overview-pair').screenshot({animations:'disabled'}),contentType:'image/png'});
});

test('reviewed file menus stay on screen and the asset table toolbar stays compact on phones', async ({ page }, info) => {
 test.skip(info.project.name !== 'mobile-390', 'Phone-only comparison');
 await page.route('**/*', async request => {
  const url = new URL(request.request().url());
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) return request.fulfill({ json: workspace });
  return request.abort();
 });
 for (const width of [320, 390, 424]) {
  await page.setViewportSize({ width, height: 844 });
  for (const pagePath of ['/projects', '/catalog']) {
   await page.goto(pagePath);
   const fileMenu = page.locator('.operational-dock > .file-menu').first();
   const summary = fileMenu.locator(':scope > summary');
   await summary.click();
   const items = fileMenu.locator(':scope > .file-menu-items');
   await expect(items).toBeVisible();
   const submenu = items.locator('.file-submenu > summary:visible').first();
   if (await submenu.count()) await submenu.click();
   const bounds = await fileMenu.evaluate(node => {
    const boxes = [...node.querySelectorAll('.file-menu-items,.file-submenu[open] > div')].map(el => el.getBoundingClientRect());
    return boxes.every(rect => rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth);
   });
   expect(bounds, `${pagePath} at ${width}px`).toBe(true);
   await summary.click();
   await expect(items).toBeHidden();
  }
  await page.goto('/p301');
  const density = page.locator('.p301-register .table-density').first();
  const geometry = await density.evaluate(node => {
   const frame = node.getBoundingClientRect();
   const manage = node.querySelector('[data-selection-mode]')!.getBoundingClientRect();
   const rows = node.querySelector('label:has([data-table-size])')!.getBoundingClientRect();
   return { height: frame.height, target: manage.height, leftInset: rows.left-frame.left, rightInset: frame.right-manage.right,
    midline: Math.abs((manage.top + manage.bottom - rows.top - rows.bottom) / 2) };
  });
  expect(geometry.height).toBeLessThanOrEqual(66);
  expect(geometry.target).toBeGreaterThanOrEqual(44);
  expect(geometry.leftInset).toBeLessThanOrEqual(12);
  expect(geometry.rightInset).toBeLessThanOrEqual(12);
  expect(geometry.midline).toBeLessThanOrEqual(2);
  const assetCard = page.locator('.pn-asset-preview-cards .pn-archived-card').first();
  await expect(assetCard).toBeVisible();
  await expect(page.locator('.pn-asset-preview-cards')).toHaveCount(1);
  expect(await assetCard.evaluate(node=>node.getBoundingClientRect().height)).toBeLessThan(260);
  await expect(assetCard.locator('.pn-archived-contract')).toContainText(p.contract);
  await expect(assetCard.locator('.pn-archived-title')).toHaveText(p.title);
  await expect(assetCard.locator('.pn-archived-status')).toContainText('รอคิดค่าเสื่อม');
  await expect(assetCard.locator('.pn-asset-preview-metrics')).toContainText('ยังไม่มียอดเบิกจ่าย');
  const commandGeometry = await assetCard.locator('.pn-asset-mobile-actions button').evaluateAll(buttons => buttons.map(button => {
   const rect=button.getBoundingClientRect();return {top:rect.top,width:rect.width,height:rect.height};
  }));
  expect(commandGeometry).toHaveLength(3);
  expect(commandGeometry.every(box=>box.width>=44&&box.height>=44&&Math.abs(box.top-commandGeometry[0].top)<=1)).toBe(true);
  await expect(assetCard.getByRole('button',{name:/แก้ไข/})).toBeEnabled();
  await expect(assetCard.getByRole('button',{name:/ลบการตั้งค่า พ.3-01/})).toBeDisabled();
  const reason=assetCard.locator('.pn-asset-preview-reason');
  await reason.locator('summary').click();
  await expect(reason.locator('p')).toBeVisible();
  await reason.locator('summary').click();
  await expect(reason.locator('p')).toBeHidden();
  const headerGeometry = await page.locator('#executiveHeader').evaluate(node => {
   const crumb=node.querySelector('#crumb')!, scope=node.querySelector('#institutional-scope')!;
   const title=crumb.getBoundingClientRect(), scopeBox=scope.getBoundingClientRect();
   return {titleLines:title.height/parseFloat(getComputedStyle(crumb).lineHeight),scopeBelow:scopeBox.top>=title.bottom-1};
  });
  expect(headerGeometry.titleLines).toBeLessThanOrEqual(2);
  expect(headerGeometry.scopeBelow).toBe(true);
  const pdf=await page.locator('#p301-year-export').evaluate(node=>{
   const rect=node.getBoundingClientRect(),text=node.querySelector('span')!,label=text.getBoundingClientRect();
   const height=parseFloat(getComputedStyle(node,'::before').blockSize);
   return {width:rect.width,height:rect.height,textHeight:label.height,line:parseFloat(getComputedStyle(text).lineHeight),
    paintHeight:height,overflow:text.scrollWidth-text.clientWidth};
  });
  expect(pdf.width).toBeGreaterThanOrEqual(44);
  expect(pdf.height).toBeGreaterThanOrEqual(44);
  expect(pdf.textHeight).toBeLessThanOrEqual(pdf.line+1);
  expect(pdf.overflow).toBeLessThanOrEqual(1);
  expect(pdf.textHeight).toBeLessThanOrEqual(pdf.paintHeight);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await assetCard.getByRole('button',{name:/ดูรายละเอียด/}).click();
  await expect(page.locator('#modal [data-asset-detail-action=preview]')).toBeDisabled();
  await expect(page.locator('#modal [data-asset-detail-action=export]')).toHaveCount(0);
  await expect(page.locator('#modal [data-row-detail-edit]')).toBeEnabled();
  await page.locator('#modal [data-row-detail-close]').click();
  const manage=page.locator('.p301-register [data-selection-mode]').first();
  await manage.click();
  await expect(assetCard).toHaveCount(0);
  await expect(page.locator('.p301-table')).toBeVisible();
  await manage.click();
  await expect(assetCard).toBeVisible();
 }
});

test('reviewed common dropdown sizes and motion respect device preferences', async ({ page }, info) => {
 await page.route('**/*', request => {
  const url = new URL(request.request().url());
  if (['localhost','127.0.0.1'].includes(url.hostname)) return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) return request.fulfill({json:workspace});
  return request.abort();
 });
 const width=info.project.name==='desktop-reference'?1090:info.project.name==='tablet-768'?768:424;
 await page.setViewportSize({width,height:814});
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const slug of ['dashboard','weekly','projects']){
  await page.goto('/'+slug);
  const toggle=page.locator('#dashboard-tools-toggle');
  const panel=page.locator('#dashboard-tools-panel');
  const header=page.locator('#institutional-scope #year');
  await expect(header).toBeVisible();
  expect(await header.evaluate(e=>Math.round(e.getBoundingClientRect().height))).toBe(30);
  await toggle.click();
  await expect(panel).toBeVisible();
  const geometry=await panel.evaluate(e=>{
   const heights=[...e.querySelectorAll(':scope > label > select, :scope > .pn-smart-choice > .pn-smart-choice-trigger')].filter(s=>s.getBoundingClientRect().height).map(s=>Math.round(s.getBoundingClientRect().height));
   return {heights,columns:getComputedStyle(e).gridTemplateColumns.split(' ').length,fine:matchMedia('(pointer:fine)').matches};
  });
  expect(geometry.columns).toBe(2);
  expect(geometry.heights).toHaveLength(slug==='weekly'?8:slug==='projects'?7:6);
  if(slug!=='dashboard'){await expect(panel.locator('#dashboard-end-from')).toBeVisible();await expect(panel.locator('#dashboard-end-to')).toBeVisible();}
  expect(geometry.heights.every(h=>h>=44&&h<=48)).toBe(true);
  if(slug==='weekly'){
   expect(await toggle.evaluate(e=>Math.round(e.getBoundingClientRect().height))).toBe(44);
   await expect(page.locator('.pn-week-bar-fill').first()).toHaveCSS('animation-name','none');
  }
  await toggle.click();
  await expect(panel).toBeHidden();
 }
});

test('archive uses the header scope and a compact working search without duplicate filters', async ({ page }, info) => {
 const width = info.project.name === 'mobile-390' ? 320 : info.project.name === 'tablet-768' ? 768 : 1440;
 await page.setViewportSize({ width, height: 820 });
 await page.route('**/*', async request => {
  const url = new URL(request.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) {
   return request.fulfill({ json: workspace });
  }
  return request.abort();
 });
 await page.goto('/reports');
 const toolbar = page.locator('#app[data-screen="reports"] .pn-contract-controls.pn-filter-host');
 const panel = toolbar.locator('#dashboard-tools-panel');
 const search = toolbar.locator('#archive-search');
 await expect(search).toHaveAccessibleName('ค้นหารายงาน');
 await expect(panel).toHaveCSS('display', 'none');
 const filter=toolbar.getByRole('button',{name:'ตัวกรอง',exact:true});
 await expect(filter).toBeVisible();
 await filter.click();
 await expect(panel.locator('#archive-status-choice-trigger')).toBeVisible();
 await filter.click();
 await expect(panel).toBeHidden();
 await expect(page.locator('#year')).toBeVisible();
 await expect(page.locator('#funding-select')).toBeVisible();
 const closed = await toolbar.evaluate(el => Math.round(el.getBoundingClientRect().height));
 if (width === 320) expect(closed).toBeLessThanOrEqual(48);
 await expect(page.getByText(locked.title, { exact: true }).first()).toBeVisible();
 await search.fill('ไม่พบรายการทดสอบ');
 await expect(page.getByText(locked.title, { exact: true })).toHaveCount(0);
 await search.fill('');
 await expect(page.getByText(locked.title, { exact: true }).first()).toBeVisible();
});

test('asset register filter closes on Escape and returns focus', async ({ page }, info) => {
 const width = info.project.name === 'mobile-390' ? 320 : info.project.name === 'tablet-768' ? 768 : 1440;
 await page.setViewportSize({ width, height: 820 });
 await page.route('**/*', async request => {
  const url = new URL(request.request().url());
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return request.continue();
  if (url.hostname.endsWith('.supabase.co') && url.pathname.endsWith('/pn2_load_screen')) {
   return request.fulfill({ json: workspace });
  }
  return request.abort();
 });
 await page.goto('/p301');
 const menu = page.locator('#app[data-screen="p301"] .p301-filter-card');
 const trigger = menu.locator('#dashboard-tools-toggle');
 const panel = menu.locator('#dashboard-tools-panel');
 await expect(panel).toBeHidden();
 await trigger.press('Enter');
 await expect(panel).toBeVisible();
 const choice = panel.locator('#p301-filter-budget-trigger');
 await expect(choice).toBeVisible();
 await choice.press('Escape');
 await expect(panel).toBeHidden();
 await expect(trigger).toBeFocused();
 await trigger.press('Enter');
 await expect(panel).toBeVisible();
});

test('carried work type is visible and clears independently of the budget', async ({ page }, info) => {
 page.setDefaultTimeout(6000);
 const width = info.project.name === 'mobile-390' ? 320 : info.project.name === 'tablet-768' ? 768 : 1440;
 await page.setViewportSize({width,height:820});
 const workTypes = [{id:'TYPE-ROAD',name:'ถนน'},{id:'TYPE-BRIDGE',name:'สะพาน'}];
 const projects = [
  {...p,workTypeId:'TYPE-ROAD',budgetAccount:'งบทดสอบ'},
  {...p,id:'QA-BRIDGE',contract:'ทดสอบ 02/2569',title:'สะพานในงบเดียวกัน',workTypeId:'TYPE-BRIDGE',budgetAccount:'งบทดสอบ'},
  {...p,id:'QA-OTHER',contract:'ทดสอบ 03/2569',title:'สะพานอีกบัญชี',workTypeId:'TYPE-BRIDGE',budgetAccount:'งบอื่น'},
 ];
 const reports = [draft,locked].map(r=>({...r,entries:Object.fromEntries(projects.map(item=>[item.id,entries[p.id]])),snapshots:Object.fromEntries(projects.map(item=>[item.id,item]))}));
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects,reports,workTypes,settings:{}}));
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:data});
  return request.abort();
 });
 await page.goto('/weekly');
 const switchPage=async (screen:string)=>{
  const mobileNav=page.locator('[aria-label="เมนูหลักบนมือถือ"] [data-view="'+screen+'"]');
  if(await mobileNav.isVisible())await mobileNav.click({timeout:6000});
  else {
   const nav=page.locator('#app-sidebar [data-view="'+screen+'"]');
   const onScreen=await nav.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth;});
   if(!onScreen)await page.locator('#mobile-menu').click({timeout:6000});
   await nav.click({timeout:6000});
  }
  await expect(page.locator('#app')).toHaveAttribute('data-screen',screen);
 };
 const reveal=async()=>{
  const toggle=page.locator('#dashboard-tools-toggle');
  if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
 };
 await reveal();
 const chooseFacet=async(key:string,label:string)=>{
  const base='#registry-filter-'+key;
  await page.locator(base+'-trigger').click();
  await page.locator(base+'-search').fill(label);
  await page.locator(base+'-list').getByRole('option',{name:label,exact:true}).click();
 };
 await chooseFacet('budget','งบทดสอบ');
 // Every data select added to this shared drawer must retain its native value
 // through the same picker; the separate global scope is intentionally native.
 expect(await page.locator('#dashboard-tools-panel select').evaluateAll(fields=>fields.filter(el=>{
  const label=el.closest('label');
  return !label?.hidden||!label.nextElementSibling?.querySelector('.pn-smart-choice-trigger');
 }).map(el=>el.id||el.getAttribute('name')))).toEqual([]);
 await expect(page.locator('#dashboard-budget')).toHaveValue('งบทดสอบ');
 await chooseFacet('category','ถนน');
 await switchPage('dashboard');
 const clear=page.getByRole('button',{name:'ล้างประเภทงาน: ถนน',exact:true});
 await expect(clear).toBeVisible();
 await expect(page.locator('.pn-overview-ring-center')).toContainText('/ 1 สัญญา');
 await switchPage('projects');
 await expect(clear).toBeVisible();
 await clear.press('Enter');
 await expect(clear).toHaveCount(0);
 await expect(page.locator('#dashboard-tools-toggle')).toBeFocused();
 await reveal();
 await expect(page.locator('#dashboard-budget')).toHaveValue('งบทดสอบ');
 await switchPage('dashboard');
 await expect(page.locator('.pn-overview-ring-center')).toContainText('/ 2 สัญญา');
});

test('weekly phone colors and painted controls match the reviewed design', async ({ page }, info) => {
 if(info.project.name==='desktop-reference')test.skip();
 await page.setViewportSize({width:info.project.name==='mobile-390'?412:320,height:820});
 await page.route('**/*', async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:workspace});
  return request.abort();
 });
 await page.goto('/weekly');
 const select=page.locator('#report-select');
 await expect(select).toBeVisible();
 const size=await select.boundingBox();
 expect(size!.width).toBeGreaterThanOrEqual(info.project.name==='mobile-390'?190:180);
 expect(size!.width).toBeLessThanOrEqual(194);
 expect(size!.height).toBeGreaterThanOrEqual(44);
 const bar=page.locator('.weekly-bento-card.card-all .pn-week-bar-fill');
 const tintBefore=await bar.evaluate(e=>getComputedStyle(e).backgroundColor);
 expect(tintBefore).toBe('rgba(255, 255, 255, 0.26)');
 const originalMode=await page.locator('html').getAttribute('data-ui-effective-mode');
 await toggleFixtureTheme(page);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',originalMode==='dark'?'light':'dark');
 await expect.poll(()=>bar.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe(tintBefore);
 const density=page.locator('.weekly-table-panel>.table-density');
 const picker=density.locator('select[data-table-size="weekly"]');
 const manage=density.getByRole('button',{name:'จัดการ',exact:true});
 await expect(picker).toBeVisible();
 await expect(manage).toBeVisible();
 expect(await picker.evaluate(el=>getComputedStyle(el.parentElement!,'::before').height)).toBe(await manage.evaluate(el=>getComputedStyle(el,'::before').height));
 const more=page.locator('.operational-dock>.operational-more>summary');
 const create=page.locator('.operational-dock>button[data-action="new-report"]');
 await expect(more).toBeVisible();
 if(await create.isVisible()){
  const update=page.locator('.operational-dock #save-weekly-drafts');
  const [tools, primary, secondary]=await Promise.all([more.boundingBox(),create.boundingBox(),update.boundingBox()]);
  expect(primary!.y+primary!.height).toBeLessThanOrEqual(secondary!.y);
  expect(primary!.width).toBeGreaterThan(secondary!.width);
  expect(primary!.width).toBeGreaterThan(tools!.width);
  expect(Math.abs(tools!.width-secondary!.width)).toBeLessThanOrEqual(2);
  expect(Math.min(tools!.height,primary!.height,secondary!.height)).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({width:320,height:820});
  await expect.poll(async()=>{
   const [countBox,manageBox]=await Promise.all([picker.boundingBox(),manage.boundingBox()]);
   return Math.abs(countBox!.y+countBox!.height/2-manageBox!.y-manageBox!.height/2);
  }).toBeLessThanOrEqual(1);
  const equalHeights=async()=>Math.abs((await more.boundingBox())!.height-(await update.boundingBox())!.height);
  await expect.poll(equalHeights).toBeLessThanOrEqual(1);
  await update.click();
  await expect(update).toHaveText('ยกเลิกอัปเดตข้อมูล');
  await expect.poll(equalHeights).toBeLessThanOrEqual(1);
  await update.click();
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test('register filters stay inline, in bounds, and touch-sized as in v56', async ({page},info)=>{
 const width=info.project.name==='desktop-reference'?1440:info.project.name==='tablet-768'?768:424;
 await page.setViewportSize({width,height:820});
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:workspace});
  return request.abort();
 });
 await page.goto('/p301');
 const menu=page.locator('#app[data-screen="p301"] .p301-filter-card');
 const trigger=menu.locator('#dashboard-tools-toggle'),panel=menu.locator('#dashboard-tools-panel');
 await trigger.click();
 await expect(panel).toBeVisible();
 await expect(panel).toHaveCSS('position','static');
 const box=await panel.boundingBox(), summary=await trigger.boundingBox();
 expect(box!.x).toBeGreaterThanOrEqual(0);
 expect(box!.x+box!.width).toBeLessThanOrEqual(width+1);
 expect(box!.y).toBeGreaterThanOrEqual(summary!.y+summary!.height-1);
 const grid=panel;
 expect(await grid.evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length)).toBe(2);
 const choice=grid.locator('#p301-filter-budget-trigger');
 expect(await grid.locator('select[data-advanced-filter=budget] option').count()).toBeGreaterThan(0);
 if(width===424){
  expect((await choice.boundingBox())!.height).toBe(44);
  await page.goto('/highways');
  const toolbar=page.locator('#app[data-screen="highways"] .hw-filter-bar.pn-filter-host').first();
  await toolbar.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
  const visible=toolbar.locator('[data-pn-fold-panel] .pn-smart-choice-trigger').first();
  await expect(visible).toBeVisible();
  expect((await visible.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 }
});

test('completed weekly row shows one touch-sized handover action', async ({page},info)=>{
 test.skip(info.project.name==='desktop-reference');
 const width=info.project.name==='mobile-390'?375:320;
 await page.setViewportSize({width,height:820});
 const completed=structuredClone(workspace);
 completed.reports.find(r=>r.id===draft.id)!.entries[p.id]={...entries[p.id],actual:100,weekly:6.57};
 const writes:string[]=[];
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='localhost'||url.hostname==='127.0.0.1')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:completed});
  if(/\/(pn2_[a-z_]*save|pn2_patch_workspace|pn2_amend_report_delta)/.test(url.pathname))writes.push(url.pathname);
  return request.abort();
 });
 await page.goto('/weekly');
 await page.locator('#report-select').selectOption(draft.id);
 const row=page.locator('.weekly-table.mobile-records tbody tr[data-id="'+p.id+'"]');
 const dates=row.locator('[data-contract-dates]');
 await expect(dates).toHaveCount(1);
 await expect(dates).toBeHidden();
 await page.locator('.selection-toolbar[data-selection-for^="weekly:"] [data-selection-mode]').click();
 await expect(dates).toBeVisible();
 await expect(dates).toHaveAccessibleName('บันทึกส่งมอบ–ตรวจรับ');
 await expect(dates.locator('span')).toBeVisible();
 await expect(dates.locator('svg')).toHaveAttribute('aria-hidden','true');
 expect((await dates.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 await dates.click();
 const dialog=page.locator('#modal');
 await expect(dialog).toBeVisible();
 await expect(dialog.locator('[name=deliveryDate]')).toBeVisible();
 await expect(dialog.locator('[name=acceptanceDate]')).toBeVisible();
 await expect(dialog.locator('[name=paymentDate]')).toHaveCount(0);
 await dialog.getByRole('button',{name:'ปิด',exact:true}).click();
 await expect(dialog).toBeHidden();
 expect(writes).toEqual([]);
});

test('weekly summary keeps whole percentages beside counts and mobile people wrap in both themes',async({page},info)=>{
 const mobile=info.project.name==='mobile-390';
 const widths=mobile?[390,418]:[info.project.name==='tablet-768'?768:1440];
 const jobs=Array.from({length:47},(_,i)=>({...p,id:'qa-weekly-summary-'+i,contract:'QA '+String(i+1).padStart(2,'0')+'/2569',
  end:i===0?'2026-05-01':p.end,duration:i===0?120:p.duration,
  contractor:i===1?'ห้างหุ้นส่วนจำกัดผู้รับจ้างทดสอบชื่อยาวสำหรับทดสอบการตัดบรรทัดบนโทรศัพท์':'กิตติ',
  supervisor:i===1?'นายผู้ควบคุมงานทดสอบชื่อสะกดยาวมากที่ไม่ควรถูกซ่อน':'สมชาย'
 }));
 const reportEntries=Object.fromEntries(jobs.map((job,i)=>[job.id,i<43?entries[p.id]:{
  ...entries[p.id],actual:100,deliveryDate:'2026-08-01',acceptanceDate:'2026-09-01',paymentDate:'2026-10-01',payment:'เบิกจ่ายแล้ว'
 }]));
 const current={...locked,entries:reportEntries,snapshots:Object.fromEntries(jobs.map(j=>[j.id,j]))};
 const active={...draft,entries:reportEntries};
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects:jobs,reports:[current,active],settings:{}}));
 const unexpected:string[]=[];
 await page.route('**/*',async intercepted=>{
  const u=new URL(intercepted.request().url());
  if(u.hostname==='127.0.0.1'||u.hostname==='localhost')return intercepted.continue();
  if(!u.hostname.endsWith('.supabase.co'))return intercepted.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(rpc))return intercepted.fulfill({json:data});
  if(rpc==='pn2_load_branding')return intercepted.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return intercepted.fulfill({json:{routes:[],sections:[],audit:[]}});
  unexpected.push(rpc);return intercepted.abort();
 });
 for(const width of widths){
  await page.setViewportSize({width,height:820});
  for(const mode of ['light','dark']){
   await page.goto('/weekly');
   if(await page.locator('html').getAttribute('data-ui-effective-mode')!==mode)await toggleFixtureTheme(page);
   await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
   const week=page.locator('#report-select');
   await week.selectOption(current.id);
   const cards=page.locator('.weekly-bento-card');
   await expect(cards).toHaveCount(6);
   await expect(cards.first().locator('.pn-week-bar-number')).toHaveText('100%');
   await expect(cards.locator('.pn-week-bar-number').filter({hasText:'89.4%'})).toHaveCount(1);
   await expect(cards.locator('.pn-week-bar-number').filter({hasText:/^0%$/})).not.toHaveCount(0);
   const geometry=await cards.evaluateAll(nodes=>nodes.map(node=>{
    const box=(sel:string)=>node.querySelector(sel)!.getBoundingClientRect();
    const card=node.getBoundingClientRect(),bar=box('.pn-week-bar'),number=box('.pn-week-bar-number'),count=box('.bento-number');
    return {width:bar.width,aligned:Math.abs(bar.y+bar.height/2-count.y-count.height/2)<=1,
     fit:bar.x>=card.x&&number.x>=bar.x&&number.right<=bar.right&&bar.right<=count.x&&count.right<=card.right,
     desc:box('.bento-subtext').height};
   }));
   expect(geometry.every(e=>e.width>=54&&e.aligned&&e.fit&&e.desc>0)).toBe(true);
   if(mobile){
    const archive=page.locator('.pn-archived-cards');
    const expired=archive.locator('article').filter({hasText:'QA 01/2569'});
    await expect(expired.locator('.pn-archived-identity .pill')).toHaveCount(1);
    await expect(expired.locator('.pn-archived-identity .pill')).toHaveText('หมดอายุสัญญา');
    const names=expired.locator('.pn-archived-person');
    await expect(names).toHaveCount(2);
    for(const line of await names.all()){
     const pair=await line.evaluate(el=>{const [label,value]=el.children;return {delta:Math.abs(label.getBoundingClientRect().y-value.getBoundingClientRect().y),overflow:el.scrollWidth-el.clientWidth};});
     expect(pair.delta).toBeLessThanOrEqual(4);expect(pair.overflow).toBeLessThanOrEqual(1);
    }
    const long=archive.locator('article').filter({hasText:'QA 02/2569'});
    expect(await long.locator('.pn-archived-person').evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1))).toBe(true);
    await expect(long.locator('.pn-archived-person').first()).toContainText(jobs[1].contractor);
    const peopleName='weekly-mobile-people-'+width+'-'+mode;
    await info.attach(peopleName,{body:await expired.screenshot({animations:'disabled',path:info.outputPath(peopleName+'.png')}),contentType:'image/png'});
    await week.selectOption(active.id);
    const commands=page.locator('.operational-dock');
    const createButton=commands.locator('button[data-action="new-report"]'),updateButton=commands.locator('#save-weekly-drafts'),toolsButton=commands.locator('.operational-more summary');
    await expect(createButton).toBeVisible();
    await expect(updateButton).toBeVisible();
    await expect(toolsButton).toBeVisible();
    const [create, update, tools]=await Promise.all([createButton.boundingBox(),updateButton.boundingBox(),toolsButton.boundingBox()]);
    expect(create!.y+create!.height).toBeLessThanOrEqual(update!.y);
    expect(Math.abs(create!.height-update!.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(create!.height-tools!.height)).toBeLessThanOrEqual(1);
    expect(create!.width).toBeGreaterThan(update!.width);
    const wrapper=page.locator('.weekly-table.mobile-records tbody tr').filter({hasText:'QA 01/2569'});
    await expect(wrapper.locator('.pn-weekly-contract-expired')).toBeVisible();
    await expect(wrapper.locator('.pn-weekly-lifecycle')).toBeHidden();
    const shortNames=wrapper.locator('.sub:has(> [data-name-kind="contractor"]), .mobile-cell-value:has(> [data-name-kind="supervisor"])');
    await expect(shortNames).toHaveCount(2);
    for(const line of await shortNames.all()){
     const pair=await line.evaluate(el=>{const [label,value]=el.children;return {delta:Math.abs(label.getBoundingClientRect().y-value.getBoundingClientRect().y),overflow:el.scrollWidth-el.clientWidth};});
     expect(pair.delta).toBeLessThanOrEqual(4);expect(pair.overflow).toBeLessThanOrEqual(1);
    }
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
   const barName='weekly-approved-bars-'+width+'-'+mode;
   await info.attach(barName,{body:await page.locator('.weekly-summary').screenshot({animations:'disabled',path:info.outputPath(barName+'.png')}),contentType:'image/png'});
  }
 }
 expect(unexpected.filter(x=>/patch|save|import|delete|amend/.test(x))).toEqual([]);
});

test('archived mobile cards keep the approved badges and real detail action', async ({page},info)=>{
 test.skip(info.project.name==='desktop-reference');
 const width=info.project.name==='mobile-390'?412:320;
 await page.setViewportSize({width,height:820});
 const expired={...p,end:'2026-05-01',duration:120};
 const old={...locked,snapshots:{[p.id]:expired}};
 const data=applyWorkCodeCatalog(normalizeState({version:1,years:[2569],projects:[expired],reports:[old],settings:{}}));
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='localhost'||url.hostname==='127.0.0.1')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:data});
  return request.abort();
 });
 await page.goto('/weekly');
 await page.locator('#report-select').selectOption(old.id);
 const card=page.locator('.pn-archived-cards>.pn-archived-card').first();
 await expect(card).toBeVisible();
 const identity=card.locator('.pn-archived-identity');
 await expect(card.getByRole('button',{name:/^ดูรายละเอียด/})).toHaveCount(0);
 const status=identity.getByText('หมดอายุสัญญา',{exact:true});
 await expect(status).toBeVisible();
 await expect(identity.locator('.pill')).toHaveCount(1);
 await expect(identity.locator('.pn-archived-contract + .pn-weekly-contract-expired')).toHaveText('หมดอายุสัญญา');
 const bb=await identity.locator('.pn-archived-contract').boundingBox(),ss=await status.boundingBox();
 expect(Math.abs(bb!.y+bb!.height/2-ss!.y-ss!.height/2)).toBeLessThanOrEqual(2);
 await expect(card.locator('input,textarea')).toHaveCount(2);
 for(const key of ['plan','weekly']){
  const input=card.locator('[data-quick-card][data-entry="'+key+'"]');
  await expect(input).toBeVisible();
  await expect(input).not.toBeEditable();
  const bounds=await input.boundingBox(),slot=await input.locator('..').boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(slot!.x);
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(slot!.x+slot!.width+1);
 }
 await expect(card.locator('input[data-entry=actual]')).toHaveCount(0);
 await expect(card.locator('.pn-archived-metrics')).toContainText('93.43%');
 await page.locator('.weekly-table-panel [data-selection-mode]').click();
 await page.locator('.weekly-table .management-column [data-row-details]').first().click();
 await expect(page.locator('#modal')).toBeVisible();
});

test('table color regressions meet the normal-text contrast target', async ({page},info)=>{
 test.skip(info.project.name!=='desktop-reference');
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='localhost'||url.hostname==='127.0.0.1')return request.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return request.fulfill({json:workspace});
  return request.abort();
 });
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:location.pathname.endsWith('/highways')?'light':'dark',fontSize:16,motion:false})));
 for(const [mode,slug,screen,markup] of [
  ['dark','weekly','weekly','<table class="weekly-table"><tbody><tr><td><span class="name inline-report-text">ชื่องานทดสอบ</span></td><td class="paid"><span class="inline-report-text">ผู้รับจ้างทดสอบ</span></td></tr></tbody></table>'],
  ['dark','p301','p301','<table class="p301-table"><tbody><tr><td><small>รายละเอียดทรัพย์สินทดสอบ</small></td></tr></tbody></table>'],
  ['dark','reports','reports','<table class="archive-table"><tbody><tr><td><button class="amended-indicator">แก้ไขย้อนหลัง</button></td></tr></tbody></table>'],
  ['light','highways','highways','<table data-table-owner="highways-sections"><tbody><tr><td><div class="sub">รายละเอียดตอนควบคุม</div></td></tr></tbody></table>'],
 ]){
  await page.goto('/'+slug);
  await expect(page.locator('#app')).toHaveAttribute('data-screen',screen);
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const measured=await page.evaluate(({markup,mode})=>{
   const host=document.createElement('div');host.innerHTML=markup;
   document.querySelector('#app')!.append(host);
   const parse=(s:string)=>{
    const notes=(s.match(/[+-]?(?:\d*\.)?\d+/g)||[]).map(Number).slice(0,3);
    return s.startsWith('color(srgb')?notes.map(x=>x*255):notes;
   };
   const L=(a:number[])=>a.map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
   const background=mode==='dark'?L([18,38,63]):L([218,227,247]);
   const r=[...host.querySelectorAll('.inline-report-text,small,.amended-indicator,.sub')].map(e=>{const fore=L(parse(getComputedStyle(e).color));return (Math.max(fore,background)+.05)/(Math.min(fore,background)+.05);});
   host.remove();
   return r;
  },{markup,mode});
  expect(measured.length).toBeGreaterThan(0);
  for(const ratio of measured)expect(ratio).toBeGreaterThanOrEqual(4.5);
 }
});

test('phone funding picker and notifications have independent hit areas', async ({page}, info) => {
 test.skip(info.project.name !== 'mobile-390', 'phone width matrix');
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:'dark',fontSize:16,motion:false})));
 await page.route('**/*', async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/weekly');
 const funding=page.locator('#funding-select');
 const bell=page.locator('#notifications');
 await expect(funding).toBeVisible();
 for(const width of [320,360,390,412,430]){
  await page.setViewportSize({width,height:820});
  const hit=await funding.evaluate(select=>{
   const r=select.getBoundingClientRect(), n=document.querySelector('#notifications')!.getBoundingClientRect();
   const node=document.elementFromPoint(r.right-2,(r.top+r.bottom)/2);
   return {gap:n.left-r.right, same:node?.closest('label')===select.closest('label'), targetedBell:node?.closest('#notifications')!==null};
  });
  expect(hit.gap,`phone ${width}px`).toBeGreaterThanOrEqual(3);
  expect(hit.same).toBe(true);
  expect(hit.targetedBell).toBe(false);
  await expect(bell).toBeVisible();
 }
});

test('mobile search and weekly toolbar match compact density without shrinking touch targets', async ({page},info) => {
 test.skip(info.project.name!=='mobile-390','coarse pointer');
 await page.setViewportSize({width:412,height:820});
 await page.route('**/*', async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/dashboard');
 const search=page.locator('.pn-filter-host.pn-filter-shared').first();
 const toggle=page.locator('#dashboard-tools-toggle');
 await expect(search).toBeVisible();
 const height=(loc:typeof search)=>loc.evaluate(el=>Math.round(el.getBoundingClientRect().height));
 expect(await height(search)).toBe(44);
 expect(await height(toggle)).toBeGreaterThanOrEqual(44);
 await toggle.tap();
 await expect(page.locator('#dashboard-tools-panel')).toBeVisible();
 await toggle.tap();
 await expect(page.locator('#dashboard-tools-panel')).toBeHidden();
 await page.goto('/weekly');
 const bar=page.locator('.weekly-table-panel > .table-density');
 await expect(bar).toBeVisible();
 expect(await height(bar)).toBe(44);
 const week=page.locator('#report-select');
 await week.selectOption('qa-archived');
 await page.locator('.weekly-table-panel [data-selection-mode]').click();
 const details=page.locator('.weekly-table .management-column [data-row-details]').first();
 await expect(details).toBeVisible();
 expect(await height(details)).toBeGreaterThanOrEqual(44);
});

test('Escape restores focus from weekly tools and read-only project details', async ({page},info) => {
 await page.setViewportSize({width:info.project.name==='mobile-390'?390:1080,height:820});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/weekly');
 const menu=page.locator('.operational-dock details.operational-more');
 const trigger=menu.locator('summary');
 await trigger.click();
 await expect(menu).toHaveAttribute('open','');
 await trigger.press('Escape');
 await expect(menu).not.toHaveAttribute('open','');
 await expect(trigger).toBeFocused();
 if(info.project.name==='mobile-390'){
  await page.locator('#report-select').selectOption('qa-archived');
  await page.locator('.weekly-table-panel [data-selection-mode]').click();
  const opener=page.locator('.weekly-table .management-column [data-row-details]').first();
  await opener.click();
  await expect(page.locator('#modal[open] .row-detail')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).not.toBeVisible();
  await expect(opener).toBeFocused();
 }
 await page.goto('/projects');
 await page.locator('.registry-density [data-selection-mode]').click();
 const entry=page.locator('.registry-table [data-registry-view]').filter({visible:true}).first();
 await entry.click();
 await expect(page.locator('#modal[open] .contract-dossier')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#modal')).not.toBeVisible();
 await expect(entry).toBeFocused();
});

test('Escape closes the archived report preview and returns to its row', async ({page}) => {
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/reports');
 await page.locator('.archive-panel [data-selection-mode]').click();
 const open=page.locator('[data-preview-archive-report]').filter({visible:true}).first();
 await open.click();
 await expect(page.locator('#modal[open] .report-preview--document')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#modal')).not.toBeVisible();
 await expect(open).toBeFocused();
});

test('v56 phone drawer omits the additional connection status row', async ({page},info) => {
 test.skip(info.project.name!=='mobile-390','phone drawer parity');
 await page.setViewportSize({width:390,height:820});
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/weekly');
 const menu=page.locator('#mobile-menu');
 await menu.tap();
 const drawer=page.locator('#app-sidebar.open');
 await expect(drawer).toBeVisible();
 await expect(drawer.locator('#sidebar-profile-btn')).toBeHidden();
 await expect(drawer.getByRole('button',{name:'อัปเดตรายสัปดาห์',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(page.locator('#app-sidebar')).not.toHaveClass(/\bopen\b/);
 await expect(menu).toBeFocused();
});

for (const mode of ['light', 'dark']) test(`phone weekly compact styling retains full size controls (${mode})`, async ({page},info) => {
 test.skip(info.project.name!=='mobile-390','small phone layout');
 await page.setViewportSize({width:320,height:820});
 await page.addInitScript(theme=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:theme,fontSize:16,motion:false})),mode);
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 await page.goto('/weekly');
 await page.locator('#report-select').selectOption('qa-archived');
 const card=page.locator('.pn-archived-card').first();
 await expect(card).toBeVisible();
 const compact=await card.evaluate(el=>{
  const badge=el.querySelector('button.pn-archived-contract');
  return {padding:parseFloat(getComputedStyle(el).paddingBlockStart),
   badge:badge?.getBoundingClientRect().height,
   overflow:document.documentElement.scrollWidth>innerWidth+1};
 });
 expect(compact.padding).toBe(8);
 expect(compact.badge).toBeDefined();
 expect(compact.badge!).toBeGreaterThanOrEqual(44);
 await expect(card.getByRole('button',{name:/^ดูรายละเอียด/})).toHaveCount(0);
 expect(compact.overflow).toBe(false);
 await page.setViewportSize({width:412,height:820});
 await page.locator('#report-select').selectOption('qa-draft');
 const dock=page.locator('.operational-dock');
 await expect(dock).toBeVisible();
 const real=dock.locator('.weekly-batch-tools');
 await expect(real).toBeVisible();
 await expect(dock.locator('details.operational-more')).not.toHaveAttribute('open','');
 expect(await dock.evaluate(el=>parseFloat(getComputedStyle(el).paddingBlockStart))).toBe(4);
 const commandHeights = await dock.locator(':scope > .weekly-batch-tools > :is(label,button), :scope > .operational-more > summary, :scope > button.btn').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
 expect(commandHeights).toHaveLength(4);
 for(const height of commandHeights)expect(height).toBeGreaterThanOrEqual(44);
 const menu = dock.locator('details.operational-more');
 await menu.locator('summary').click();
 await expect(menu).toHaveAttribute('open','');
 expect(await dock.evaluate(el=>parseFloat(getComputedStyle(el).paddingBlockStart))).toBeGreaterThan(4);
});

for (const mode of ['light', 'dark']) test(`comparable mobile controls keep their 44px action with reference-size paint (${mode})`, async ({page},info)=>{
 test.skip(info.project.name!=='mobile-390','phone visual density');
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(theme=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:theme,fontSize:16,motion:false})),mode);
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.hostname==='localhost'||u.hostname==='127.0.0.1')return route.continue();
  if(u.hostname.endsWith('.supabase.co')&&u.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 const measure=(el:Element)=>({target:el.getBoundingClientRect().height,paint:parseFloat(getComputedStyle(el,'::before').height)});
 // Changing reports may replace a control after its first visible frame.
 const expectCompact=async (control:ReturnType<typeof page.locator>)=>{
  await expect(control).toBeVisible();
  await expect.poll(()=>control.evaluate(measure).then(x=>({...x,touchSized:x.target>=44})).catch(()=>null)).toMatchObject({touchSized:true,paint:32});
 };
 for(const slug of ['weekly','projects','reports']){
  await page.goto('/'+slug);
  const manage=page.locator('.table-density button[data-selection-mode]:visible').first();
  await expectCompact(manage);
  const count=slug==='projects'?page.locator('#registry-row-count-trigger'):page.locator('.table-density select[data-table-size]:visible').first();
  await expect(count).toBeVisible();
  expect(await count.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
  if(slug==='projects'){
   await count.click();
   await page.locator('#registry-row-count-list').getByRole('option',{name:'25',exact:true}).click();
   await expect(page.locator('.registry-density select[data-table-size=registry]')).toHaveValue('25');
  }
  if(slug==='weekly'){
   const painted=await count.evaluate(el=>parseFloat(getComputedStyle(el.parentElement!,'::before').height));
   expect(painted).toBe((await manage.evaluate(measure)).paint);
   const [countBox,manageBox]=await Promise.all([count.boundingBox(),manage.boundingBox()]);
   expect(Math.abs(countBox!.y+countBox!.height/2-manageBox!.y-manageBox!.height/2)).toBeLessThanOrEqual(1);
   await count.selectOption('25');
   await expect(count).toHaveValue('25');
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
 }
 await page.goto('/weekly');
 await page.locator('#report-select').selectOption('qa-draft');
 const command=page.locator('.ref-top-action-strip>button.primary:visible').first();
 const tools=page.locator('.operational-more>summary.btn:visible').first();
 await expect(command).toBeVisible();
 await expect.poll(()=>command.evaluate(measure).then(({target,paint})=>({touchSized:target>=44,fullPaint:Math.abs(target-paint)<=2}))).toEqual({touchSized:true,fullPaint:true});
 await expect(tools).toBeVisible();
 await expect.poll(()=>tools.evaluate(measure).then(({target,paint})=>Math.abs(target-paint))).toBeLessThanOrEqual(2);
 const update=page.locator('#save-weekly-drafts');
 await expect(update).toBeVisible();
 expect(Math.abs((await update.evaluate(measure)).target-(await tools.evaluate(measure)).target)).toBeLessThanOrEqual(1);
 expect(Math.abs((await command.evaluate(measure)).target-(await tools.evaluate(measure)).target)).toBeLessThanOrEqual(1);
 await page.locator('#dashboard-tools-toggle').click();
 const clear=page.locator('#dashboard-clear');
 await expectCompact(clear);
 await page.locator('#report-select').selectOption('qa-archived');
 await expect(page.locator('.pn-archived-card').first().getByRole('button',{name:/^ดูรายละเอียด/})).toHaveCount(0);
 await page.setViewportSize({width:768,height:844});
 const tabletManage=page.locator('.table-density button[data-selection-mode]:visible').first();
 await expect(tabletManage).toBeVisible();
 expect(Number.isNaN((await tabletManage.evaluate(measure)).paint)).toBe(true);
});

test('Weekly More tools stays a vertical list with single-line icon labels',async({page},info)=>{
 const widths=info.project.name==='desktop-reference'?[1440]:info.project.name==='tablet-768'?[768]:[320,390,418];
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  if(url.hostname.endsWith('.supabase.co')&&url.pathname.endsWith('/pn2_load_screen'))return route.fulfill({json:workspace});
  return route.abort();
 });
 for(const width of widths){
  await page.setViewportSize({width,height:820});
  await page.goto('/weekly');
  const dock=page.locator('.operational-dock'),summary=dock.locator('.operational-more > summary');
  await summary.press('Enter');
  const panel=dock.locator('.operational-more > .command-menu-panel');
  await expect(panel).toBeVisible();
  const measurements=await panel.evaluate(node=>{
   const bounds=node.getBoundingClientRect();
   const buttons=Array.from(node.querySelectorAll('button')).filter(b=>b.getBoundingClientRect().height>0);
   return {left:bounds.left,right:bounds.right,scroll:node.scrollWidth,client:node.clientWidth,buttons:buttons.map(b=>{
    const label=b.querySelector('span')??b,range=document.createRange();range.selectNodeContents(label);
    const lines=new Set([...range.getClientRects()].filter(r=>r.width>1&&r.height>1).map(r=>Math.round(r.top)));
    const icon=b.querySelector('svg')?.getBoundingClientRect(),rect=b.getBoundingClientRect();
    return {lines:lines.size,y:Math.round(rect.top),icon:icon?Math.abs((icon.top+icon.bottom)/2-(rect.top+rect.bottom)/2):0};
   })};
  });
  expect(measurements.left).toBeGreaterThanOrEqual(-1);
  expect(measurements.right).toBeLessThanOrEqual(width+1);
  expect(measurements.scroll).toBeLessThanOrEqual(measurements.client+1);
  expect(measurements.buttons.length).toBeGreaterThan(1);
  expect(new Set(measurements.buttons.map(b=>b.y)).size).toBe(measurements.buttons.length);
  expect(measurements.buttons.every(b=>(width===320||b.lines===1)&&b.icon<=2)).toBe(true);
  await panel.locator('button').first().press('Escape');
  await expect(panel).toBeHidden();
  await expect(summary).toBeFocused();
 }
});
