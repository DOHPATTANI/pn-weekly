import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryCSV,registryXLSX} from '../../app.js';

const contract={id:'QA-payment-month',contract:'QA-PAYMENT/2569',title:'Synthetic payment-month contract',year:2569,funding:'DOH',start:'2026-07-01',originalEnd:'2026-10-12',end:'2026-10-12',duration:104,paymentMonth:'10/2569',payment:'รอเบิกจ่าย',contractorId:'QA-contractor',contractorRaw:'Synthetic Contractor',deliveryDate:'2026-09-28',acceptanceDate:'2026-09-30'};
const fixture=(rows:object[])=>applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],settings:{},contractors:[{id:'QA-contractor',name:'Synthetic Contractor'}],contractRegistry:rows}));
const hint='วันที่เสนอ 01/10/2569 · รอตรวจสอบวันที่';
test.use({serviceWorkers:'block'});
async function setup(page:any,rows:object[]){
 const data=fixture(rows),writes:any[]=[];
 await page.route('**/*',(r:any)=>{
  const u=new URL(r.request().url());if(['localhost','127.0.0.1'].includes(u.hostname))return r.continue();
  const rpc=u.pathname.split('/').at(-1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:data});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(['pn2_patch_workspace','pn2_import_changes'].includes(rpc)){
   const body=r.request().postDataJSON();writes.push(body);
   data.contractRegistry=body.changes.collections.contractRegistry.upsert;data.revision++;
   return r.fulfill({json:{revision:data.revision}});
  }
  return r.abort();
 });
 await page.goto('/projects');
 return writes;
}
test('payment month suggests day 1 without populating or saving a payment date',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-10-15T05:00:00Z'));
 const writes=await setup(page,[contract]);
 const edit=page.locator('[data-registry-edit]').first();
 const manage=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 if(!await edit.isVisible())await manage.click();
 await edit.click();
 const form=page.locator('#contract-form');
 const status=form.locator('#contract-payment-date-review');
 const month=form.locator('[name=paymentMonth]');
 const actual=form.locator('input:not(.flatpickr-input-alt)[name=finalPaymentDate]').first();
 await expect(month).toHaveValue('10/2569');await expect(status).toHaveText(hint);await expect(actual).toHaveValue('');
 await month.fill('11/2569');await expect(status).toContainText('01/11/2569');await month.fill('2026-10');
 await form.locator('[name=note]').fill('Synthetic note only');
 const save=page.locator('#modal').getByRole('button',{name:'บันทึกสัญญา',exact:true});
 await save.click();
 const confirm=page.locator('[data-confirm-action-popup]');
 await expect(confirm).toHaveCount(1);expect(writes).toEqual([]);
 await confirm.locator('[data-action-confirm-submit]').click();await expect.poll(()=>writes.length).toBe(1);
 const saved=writes[0].changes.collections.contractRegistry.upsert[0];
 expect(saved.paymentMonth).toBe('10/2569');expect(saved.finalPaymentDate||'').toBe('');expect(saved.payment).toBe('รอเบิกจ่าย');
 if(!await edit.isVisible())await manage.click();await edit.click();
 await expect(status).toHaveText(hint);await actual.click();
 await page.locator('.thai-owned-calendar.open').getByLabel('1 ตุลาคม 2569',{exact:true}).click();
 await expect(actual).toHaveValue('2026-10-01');await expect(status).not.toContainText('รอตรวจสอบวันที่');
 await save.click();await expect(confirm).toHaveCount(1);expect(writes).toHaveLength(1);
 await confirm.locator('[data-action-confirm-submit]').click();await expect.poll(()=>writes.length).toBe(2);
 expect(writes[1].changes.collections.contractRegistry.upsert[0].finalPaymentDate).toBe('2026-10-01');
});
for(const kind of ['csv','xlsx'])test(kind+' month-only preview is not a payment date',async({page})=>{
 const writes=await setup(page,[]);
 await page.locator('.file-menu > summary').click();
 await page.locator('.file-submenu > summary').filter({hasText:'รูปแบบระบบ'}).click();
 await page.locator('[data-action="import-registry-csv"]').click();
 const rows=[{...contract,payment:'เบิกจ่ายแล้ว',finalPaymentDate:''}];
 const buffer=kind==='xlsx'?Buffer.from(await registryXLSX(rows).arrayBuffer()):Buffer.from(registryCSV(rows));
 await page.locator('#registry-file').setInputFiles({name:'fixture.'+kind,mimeType:kind==='csv'?'text/csv':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer});
 await page.locator('#load-registry-file').click();
 await expect(page.locator('#registry-import-preview')).toContainText(hint);
 expect(writes).toEqual([]);
 await page.locator('#commit-registry-import').click();await expect.poll(()=>writes.length).toBe(1);
 const saved=writes[0].changes.collections.contractRegistry.upsert[0];
 expect(saved.paymentMonth).toBe('2026-10');expect(saved.finalPaymentDate||'').toBe('');expect(saved.payment).not.toBe('เบิกจ่ายแล้ว');
});

