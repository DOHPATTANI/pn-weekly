import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-ASSET-ICON',year:2569,funding:'DOH',contract:'QA 07/2569',title:'Synthetic asset controls',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractRegistry:[{...p,projectId:p.id,contractValue:100000}],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('asset management controls keep icons, labels and eligibility ('+mode+')',async({page},info)=>{

 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const mutations:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const n=url.pathname.split('/').at(-1)??'';
  if(n==='pn2_load_screen')return route.fulfill({json:workspace});
  if(n==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|update|delete|archive|apply/i.test(n))mutations.push(n);
  return route.abort();
 });
 await page.goto('/p301');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const row=page.locator('table.p301-table tbody tr').filter({hasText:'Synthetic asset controls'}).first();
 const details=page.getByRole('button',{name:/ดูรายละเอียด.*QA 07/}).first();
 page.setDefaultTimeout(6500);
 if(info.project.name==='mobile-390')await details.click();else await row.press('Enter');
 const modal=page.locator('#modal[open]');
 await expect(modal.getByRole('heading',{name:'สรุปทะเบียน พ.3-01'})).toBeVisible();
 await expect(modal.getByRole('heading',{name:'ข้อมูลทะเบียน'})).toBeVisible();
 await expect(modal.getByRole('heading',{name:'ค่าเสื่อมราคา'})).toBeVisible();
 await expect(modal.getByRole('heading',{name:'สัญญาอ้างอิง'})).toBeVisible();
 await expect(modal.locator('.contract-dossier')).toHaveCount(0);
 await expect(modal.getByRole('button',{name:'ลบสัญญา'})).toBeVisible();
 await expect(modal.locator('.record-sections')).toContainText('ไม่ใช่มูลค่าที่ใช้ขึ้นทะเบียนทรัพย์สิน');
 await expect(modal.locator('.record-overview')).not.toContainText('100,000');
 await expect(modal.locator('.record-sections')).toContainText('100,000');
 expect(await modal.evaluate(el=>el.getBoundingClientRect().right<=innerWidth&&el.getBoundingClientRect().left>=0)).toBeTruthy();
 const action=(name:string)=>modal.locator('[data-asset-detail-action="'+name+'"]');
 for(const name of ['preview','export','rule']){
  await expect(action(name).locator('svg')).toHaveAttribute('aria-hidden','true');
  await expect(action(name)).toHaveClass(/pn-management-action/);
 }
 await expect(action('preview')).toBeDisabled();
 await expect(action('export')).toBeDisabled();
 await modal.locator('[data-row-detail-close]').click();
 await expect(modal).toHaveCount(0);
 await page.locator('.selection-toolbar[data-selection-for^="p301:"] [data-selection-mode]').click();
 const edit=row.locator('[data-p301-edit]'), preview=row.locator('[data-p301-preview]'), excel=row.locator('[data-p301-export]');
 for(const button of [edit,preview,excel])await expect(button.locator('svg')).toHaveAttribute('aria-hidden','true');
 await expect(preview).toBeDisabled();
 await expect(excel).toBeDisabled();
 await expect(edit).toHaveAccessibleName('ตั้งค่า พ.3-01');
 await edit.click();
 await expect(modal).toBeVisible();
 await modal.locator('[data-close]').first().click();
 await expect(modal).toHaveCount(0);
 expect(mutations).toEqual([]);
});