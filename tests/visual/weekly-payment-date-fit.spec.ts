import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const year=2569;
const projects=['pay','deliver','repair'].map(id=>({id,contract:'QA-'+id+'/2569',title:'Synthetic '+id,year,funding:'DOH',start:'2026-07-01',end:'2026-12-31',duration:184,category:'UNCATEGORIZED',extensions:[],contractor:'QA'}));
const entry={actual:100,weekly:100,plan:100,deliveryDate:'2026-10-13',acceptanceDate:'2026-10-14',paymentDate:'',payment:'รอเบิกจ่าย',note:'Synthetic fixture',confirmed:true};
const report={id:'date-fit-week',title:'Synthetic date fit week',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',year,funding:'DOH',locked:false,
 entries:{pay:entry,deliver:{...entry,deliveryDate:'',acceptanceDate:'',payment:'รอส่งมอบงาน'},repair:{...entry,payment:'เบิกจ่ายแล้ว'}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:8,years:[year],projects,reports:[report],settings:{},loadedScope:{reportId:report.id,funding:'DOH',year,previousEntries:{}}}));
test.use({serviceWorkers:'block'});
async function boot(page:Page){
 const writes:string[]=[];
 await page.clock.setFixedTime(new Date('2026-10-15T04:00:00Z'));
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()),name=u.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(u.hostname))return r.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_revalidate_scope'].includes(name))return r.fulfill({json:workspace});
  if(name==='pn2_load_report_detail')return r.fulfill({json:{report,revision:8}});
  if(name==='pn2_load_branding')return r.fulfill({json:{}});
  if(/patch|save|amend|commit|delete/.test(name))writes.push(name);
  return r.abort();
 });
 await page.goto('/weekly');
 await expect(page.locator('#report-select')).toHaveValue(report.id);
 return writes;
}

async function assertSingleDateFits(page:Page){
 const dialog=page.locator('#modal[open]'),field=dialog.locator('[name=paymentDate]');
 await expect(field).toBeVisible();
 await expect(dialog.locator('input[type=date]')).toHaveCount(1);
 const g=await field.evaluate(el=>{
  const dlg=el.closest('dialog')!,form=el.closest('form')!,d=dlg.getBoundingClientRect(),f=form.getBoundingClientRect(),x=el.getBoundingClientRect();
  return {screen:innerWidth,left:d.left,right:d.right,w:d.width,fieldW:x.width,formW:f.width,overflow:form.scrollWidth-form.clientWidth};
 });
 expect(g.w,`single-date modal at ${g.screen}px: ${JSON.stringify(g)}`).toBeLessThanOrEqual(422);
 expect(g.left).toBeGreaterThanOrEqual(0);
 expect(g.right).toBeLessThanOrEqual(g.screen+1);
 expect(g.fieldW/g.formW).toBeGreaterThan(.94);
 expect(g.overflow).toBeLessThanOrEqual(1);
 return {dialog,field};
}

test('short payment date fits, retains calendar/validation, then the two-date form keeps its layout',async({page})=>{
 const writes=await boot(page);
 const widths=await page.evaluate(()=>innerWidth===390?[390,320]:[innerWidth]);
 for(const width of widths){
  if(width!==await page.evaluate(()=>innerWidth))await page.setViewportSize({width,height:780});
  const action=page.locator('.weekly-table tr[data-id="pay"] [data-contract-dates]');
  await action.focus();await action.press('Enter');
  const {dialog,field}=await assertSingleDateFits(page);
  await expect(dialog.locator('h2')).toContainText('บันทึกวันเบิกจ่าย');
  await dialog.getByRole('button',{name:'บันทึกวันเบิกจ่าย',exact:true}).click();
  await expect(dialog.locator('.form-error')).toContainText('กรุณากรอกข้อมูล');
  await page.locator('#operation-feedback').getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
  await expect(dialog.locator('.form-error')).toContainText('กรุณากรอกข้อมูล');
  expect(writes).toEqual([]);
  await field.press('Enter');
  const calendar=dialog.locator('.thai-owned-calendar.open');
  await expect(calendar).toBeVisible();
  const visible=await calendar.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;});
  expect(visible).toBe(true);
  await calendar.getByRole('button',{name:'ปิด',exact:true}).focus();
  await page.keyboard.press('Escape');
  await expect(calendar).toBeHidden();await expect(dialog).toBeVisible();await expect(field).toBeFocused();
  await field.click();
  await calendar.getByLabel('15 ตุลาคม 2569',{exact:true}).click();
  await expect(field).toHaveValue('2026-10-15');
  await expect(field).toBeFocused();
  await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
  await expect(dialog).toBeHidden();await expect(action).toBeFocused();
 }
 await page.locator('.weekly-table tr[data-id="deliver"] [data-contract-dates]').click();
 const dialog=page.locator('#modal[open]');
 await expect(dialog.locator('[name=deliveryDate]')).toBeVisible();
 await expect(dialog.locator('[name=acceptanceDate]')).toBeVisible();
 await expect(dialog.locator('[name=paymentDate]')).toHaveCount(0);
 if(await page.evaluate(()=>innerWidth)>640)expect((await dialog.boundingBox())!.width).toBeGreaterThan(550);
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 expect(writes).toEqual([]);
});

test('archive missing-payment repair uses the same compact single-date layout',async({page})=>{
 const writes=await boot(page);
 await page.locator('.weekly-archive-status [data-action=lock]').click();
 const repair=page.locator('#modal [data-archive-fix="repair"][data-archive-kind="dates"]');
 await expect(repair).toBeVisible();
 await repair.click();
 const {dialog}=await assertSingleDateFits(page);
 await expect(dialog.locator('h2')).toContainText('แก้ไขวันที่เบิกจ่ายเดิม');
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 expect(writes).toEqual([]);
});
