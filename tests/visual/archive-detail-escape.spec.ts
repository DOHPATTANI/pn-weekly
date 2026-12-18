import { expect, test, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const project={id:'escape-fixture-project',contract:'QA-ESCAPE-NO-WRITES',title:'Escape fixture',year:2569,funding:'DOH',
 start:'2026-01-01',end:'2026-12-31',amount:1000000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const report={id:'escape-fixture-archive',title:'Archived fixture',year:2569,funding:'DOH',locked:true,
 start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',
 entries:{[project.id]:{plan:97,actual:93,weekly:0,confirmed:true,payment:'รอส่งมอบงาน',note:''}},
 snapshots:{[project.id]:project}};
const fixture=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],reports:[report],projects:[project],contractors:[],settings:{}
}));
async function captureCancel(page:Page){
 await page.locator('#modal[open]').evaluate(el=>{
  el.removeAttribute('data-qa-cancel');
  el.addEventListener('cancel',e=>queueMicrotask(()=>el.setAttribute('data-qa-cancel',String(e.defaultPrevented))),{once:true});
 });
}
test.use({serviceWorkers:'block'});
test('archive read dialogs dismiss by Escape without bypassing busy or form guards',async({page},info)=>{
 await page.setViewportSize({width:info.project.name==='mobile-390'?375:1440,height:880});
 const unexpected:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1)!;
  if(rpc==='pn2_load_screen')return route.fulfill({json:fixture});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batches:[]}});
  unexpected.push(rpc);return route.abort();
 });
 await page.goto('/reports');
 const row=page.locator('[data-table-owner=archive] tr[data-select-id="'+report.id+'"]');
 const table=row.locator('xpath=ancestor::table');
 const toolbar=page.locator('.archive-panel .table-density');
 const manage=toolbar.locator('[data-selection-mode]');
 const size=toolbar.locator('[data-table-size=archive]');
 const managed=row.locator('.management-column');
 await expect(row.locator('.archive-week [data-row-details]')).toHaveCount(0);
 await expect(managed).toBeHidden();
 const before=await Promise.all([size.boundingBox(),manage.boundingBox()]);
 expect(before[0]!.x+before[0]!.width).toBeLessThanOrEqual(before[1]!.x);
 await manage.click();
 await expect(table).toHaveClass(/selection-active/);
 await expect(managed.locator('.archive-actions [data-pn-icon-action]')).toHaveCount(3);
 await expect(managed.locator('[data-preview-archive-report]')).toHaveAccessibleName('ดูตัวอย่างรายงาน');
 await expect(managed.locator('[data-open-report]')).toHaveAccessibleName('เปิดเพื่อแก้ไข');
 const mobile=info.project.name==='mobile-390';
 const actionGeometry=await managed.evaluate(cell=>{
  const controls=[...cell.querySelectorAll('[data-pn-icon-action]')].map(x=>x.getBoundingClientRect());
  const frame=cell.getBoundingClientRect(),style=getComputedStyle(cell);
  const left=frame.left+parseFloat(style.paddingLeft),right=frame.right-parseFloat(style.paddingRight);
  const g=cell.querySelector('.archive-actions')!,gr=g.getBoundingClientRect(),gs=getComputedStyle(g);
  return {box:[frame.left,frame.right,left,right],group:[gr.left,gr.right,gs.display,gs.justifyContent,gs.width],classes:[cell.className,cell.closest('table')!.className],controls:controls.map(x=>[x.left,x.right,x.width]),rightGap:right-Math.max(...controls.map(x=>x.right)),centerGap:(left+right-Math.min(...controls.map(x=>x.left))-Math.max(...controls.map(x=>x.right)))/2};
 });
 expect(Math.abs(mobile?actionGeometry.rightGap:actionGeometry.centerGap), JSON.stringify(actionGeometry)).toBeLessThanOrEqual(2);
 const opener=mobile?row.locator('[data-row-details]'):row.locator('[data-preview-archive-report]');
 const modal=page.locator('#modal');
 await expect(opener).toBeVisible();
 await opener.focus();
 await page.keyboard.press('Enter');
 await expect(modal).toBeVisible();
 await expect(modal.locator(mobile?'.row-detail':'.report-preview--document')).toBeVisible();
 const close=modal.locator('[data-close]');
 await close.evaluate(el=>el.setAttribute('aria-busy','true'));
 await captureCancel(page);
 await page.keyboard.press('Escape');
 await expect(modal).toHaveAttribute('data-qa-cancel','true');
 await expect(modal).toBeVisible();
 await close.evaluate(el=>el.removeAttribute('aria-busy'));
 await page.keyboard.press('Escape');
 await expect(modal).not.toBeVisible();
 await expect(opener).toBeFocused();
 await manage.click();
 await expect(managed).toBeHidden();

 await page.goto('/projects');
 await page.locator('[data-action=new-project]').filter({visible:true}).first().click();
 await expect(modal.locator('form')).toBeVisible();
 await captureCancel(page);
 await page.keyboard.press('Escape');
 await expect(modal).toHaveAttribute('data-qa-cancel','true');
 await expect(modal.locator('form')).toBeVisible();
 await close.click();
 await expect(modal).not.toBeVisible();
 expect(unexpected).toEqual([]);
});

test('archive export commands and weekly report layout retain separate shared icons',async({page})=>{
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)||'';
  if(['pn2_load_screen','pn2_load_scope','pn2_revalidate_scope'].includes(rpc))return route.fulfill({json:fixture});
  if(rpc==='pn2_load_report_detail')return route.fulfill({json:{report,revision:0}});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|patch|amend|import|activity/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 const modal=page.locator('#modal[open]');
 await page.goto('/reports');
 await page.locator('.archive-panel [data-selection-mode]').click();
 const opener=page.locator('[data-preview-archive-report]').filter({visible:true}).first();
 await opener.click();
 for(const [id,kind,label] of [['print-report','print','PDF / พิมพ์'],['xlsx-report','export','Excel .xlsx'],['jpg-report','export','รูปภาพ JPG']]){
  const button=modal.locator('#'+id);
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('data-modal-action',kind);
  await expect(button).toHaveAccessibleName(label);
  await expect(button.locator('svg')).toHaveAttribute('aria-hidden','true');
 }
 await expect(modal.locator('#edit-report-layout')).toHaveCount(0);
 await page.keyboard.press('Escape');
 await expect(opener).toBeFocused();
 await page.goto('/weekly');
 await expect(page.locator('#report-select')).toHaveValue(report.id);
 const settings=page.locator('#weekly-form-settings');
 if(!await settings.isVisible())await page.locator('.operational-more > summary').click();
 await settings.click();
 const layout=modal.locator('#report-layout-form');
 await expect(layout).toBeVisible();
 for(const [id,kind] of [['layout-fit','tools'],['layout-default','retry'],['layout-preview','preview'],['layout-download','export'],['layout-back','previous'],['layout-save','save'],['layout-stay','edit'],['layout-discard','close']]){
  const button=layout.locator('#'+id);
  await expect(button).toHaveAttribute('data-modal-action',kind);
  await expect(button.locator('[data-action-label]')).not.toHaveText('');
  await expect(button.locator('svg')).toHaveAttribute('aria-hidden','true');
 }
 await expect(layout.locator('#layout-save')).toHaveAttribute('type','submit');
 const output=layout.locator('#layout-download');
 for(const [mode,label] of [['image','ดาวน์โหลดภาพ JPG'],['excel','ดาวน์โหลด Excel ทดสอบ'],['pdf','ทดสอบพิมพ์ / PDF']]){
  await layout.locator('#layout-format').selectOption(mode);
  await expect(output).toHaveAccessibleName(label);
  await expect(output.locator('[data-action-label]')).toHaveText(label);
  await expect(output.locator('svg')).toHaveCount(1);
  await expect(layout.locator('#layout-status')).toContainText('ตัวอย่างล่าสุด',{timeout:20000});
  await expect(output).toBeEnabled();
 }
 await layout.locator('#layout-fit').click();
 await expect(output).toBeDisabled();
 await expect(layout.locator('#layout-save')).toBeEnabled();
 await layout.locator('#layout-default').click();
 await expect(layout.locator('#layout-save')).toBeDisabled();
 await layout.locator('#layout-fit').click();
 await page.keyboard.press('Escape');
 await expect(layout).toBeVisible();
 await layout.locator('#layout-back').click();
 await expect(layout.locator('#layout-stay')).toBeFocused();
 await layout.locator('#layout-stay').click();
 await expect(layout.locator('#layout-back')).toBeFocused();
 await layout.locator('#layout-back').click();
 await layout.locator('#layout-discard').click();
 await expect(modal).toHaveCount(0);
 const tools=page.locator('.operational-more');
 const weeklyPreview=tools.locator('[data-action=preview]');
 if(!await weeklyPreview.isVisible())await tools.locator('summary').click();
 await weeklyPreview.click();
 const editor=modal.locator('#edit-report-layout');
 await expect(editor).toHaveAttribute('data-modal-action','edit');
 await expect(editor).toHaveAccessibleName('ปรับรูปแบบตาราง');
 await editor.click();
 await expect(layout).toBeVisible();
 await modal.locator('[data-close]').click();
 await expect(modal.locator('.report-preview--document')).toBeVisible();
 await modal.locator('[data-close]').click();
 expect(writes).toEqual([]);
});
