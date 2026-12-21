import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

test.use({serviceWorkers:'block'});
const year=2569, archivedId='qa-history-choice', activeId='qa-current-choice';
const projects=['A','B'].map((name,i)=>({id:'qa-'+name,contract:'QA-C-'+name,title:'งานทดสอบ '+name,year,funding:'DOH',start:'2026-01-01',end:'2026-12-31',duration:365,amount:10+i,category:'UNCATEGORIZED',extensions:[]}));
const entries={
 'qa-A':{plan:20,actual:10,weekly:5,payment:'รอส่งมอบงาน',note:'บันทึกสัญญาแรก'},
 'qa-B':{plan:70,actual:60,weekly:15,payment:'รอเบิกจ่าย',note:'บันทึกสัญญาที่สอง'}
};
const report=(id:string,title:string,start:string,end:string,locked:boolean)=>({id,title,start,end,reference:end,year,funding:'DOH',locked,entries,snapshots:Object.fromEntries(projects.map(p=>[p.id,p]))});
const archived=report(archivedId,'สัปดาห์ที่ 7','2026-11-24','2026-11-30',true);
const current=report(activeId,'สัปดาห์ที่ 8','2026-12-01','2026-12-07',false);
const budget={id:'qa-budget',name:'บัญชีงบประมาณทดสอบ'};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:23,years:[year],projects,reports:[current,archived],budgetAccounts:[budget],contractors:[],settings:{}}));

async function installFixture(page:Page){
 const unexpected:string[]=[];
 await page.route('**/*',intercept=>{
  const req=intercept.request(), url=new URL(req.url()), rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return intercept.continue();
  if(!url.hostname.endsWith('.supabase.co'))return intercept.abort();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_workspace','pn2_load_active_workspace'].includes(rpc)){
   const reportId=req.postDataJSON()?.requested_report===archivedId?archivedId:activeId;
   return intercept.fulfill({json:{...workspace,loadedScope:{funding:'DOH',year,reportId,previousEntries:{}}}});
  }
  if(rpc==='pn2_load_report_detail')return intercept.fulfill({json:{report:archived,revision:23}});
  if(rpc==='pn2_highway_list_registry')return intercept.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return intercept.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return intercept.fulfill({json:{batches:[]}});
  if(['pn2_load_branding','pn2_record_activity'].includes(rpc))return intercept.fulfill({json:null});
  unexpected.push(rpc);
  return intercept.abort();
 });
 return unexpected;
}
const choice=(dialog:Locator,id:string)=>({
 trigger:dialog.locator('#'+id+'-trigger'),
 popup:dialog.locator('#'+id+'-popup'),
 input:dialog.locator('#'+id+'-search')
});
async function choose(dialog:Locator,id:string,label:string|RegExp){
 const {trigger,popup}=choice(dialog,id);
 await trigger.click();
 await popup.getByRole('option',{name:label,exact:typeof label==='string'}).click();
}

test('work reference searchable filters keep selection and rebuild dependent activities',async({page})=>{
 const unexpected=await installFixture(page);
 await page.goto('/catalog');
 await page.locator('#work-catalog-reference').click();
 const dialog=page.locator('#modal[open]');
 const nativeBudget=dialog.locator('select[name=catalogBudget]');
 const nativeProject=dialog.locator('select[name=catalogProject]');
 const nativeActivity=dialog.locator('select[name=catalogActivity]');
 const budgetPicker=choice(dialog,'work-catalog-budget');
 await choose(dialog,'work-catalog-budget','รอผูกบัญชีงบประมาณ');
 await expect(nativeBudget).toHaveValue('unlinked');
 await budgetPicker.trigger.click();
 await budgetPicker.input.fill(budget.name);
 await expect(budgetPicker.popup.getByRole('option',{name:budget.name,exact:true})).toBeVisible();
 await expect(budgetPicker.popup.getByRole('option',{name:'ทุกบัญชี',exact:true})).toHaveCount(0);
 await budgetPicker.popup.getByRole('button',{name:'ล้างคำค้น'}).click();
 await expect(budgetPicker.input).toHaveValue('');
 await expect(budgetPicker.popup.getByRole('option',{name:'ทุกบัญชี',exact:true})).toBeVisible();
 await expect(nativeBudget).toHaveValue('unlinked');
 await budgetPicker.input.press('Escape');

 await choose(dialog,'work-catalog-project','งานบำรุงรักษาทาง');
 await expect(nativeProject).toHaveValue('DOH2565-20000');
 await choose(dialog,'work-catalog-activity','งานบำรุงปกติ');
 await expect(nativeActivity).toHaveValue('DOH2565-21000');
 await choose(dialog,'work-catalog-project','งานพัฒนาทางหลวง');
 await expect(nativeProject).toHaveValue('DOH2565-10000');
 await expect(nativeActivity).toHaveValue('');
 const activity=choice(dialog,'work-catalog-activity');
 await expect(activity.trigger).toContainText('ทุกกิจกรรม');
 await activity.trigger.click();
 await expect(activity.popup.getByRole('option',{name:'กิจกรรมโครงการย่อย',exact:true})).toBeVisible();
 await expect(activity.popup.getByRole('option',{name:'งานบำรุงปกติ',exact:true})).toHaveCount(0);
 expect(unexpected).toEqual([]);
});

test('archive correction only locks contract after a real field edit or payment selection',async({page})=>{
 const unexpected=await installFixture(page);
 await page.goto('/reports');
 await page.locator('.archive-panel [data-selection-mode]').click();
 const open=()=>page.locator('[data-open-report="'+archivedId+'"]').click();
 await open();
 const form=page.locator('#amend-form');
 const contract=choice(form,'weekly-amend-contract'),payment=choice(form,'weekly-amend-payment');
 const nativeContract=form.locator('select[name=contractId]'),nativePayment=form.locator('select[name=payment]');
 const note=form.locator('[name=note]');
 await expect(nativeContract).toHaveValue('qa-A');
 await expect(note).toHaveValue(entries['qa-A'].note);
 await contract.trigger.click();
 await contract.input.fill('QA-C-B');
 await expect(contract.popup.getByRole('option',{name:/QA-C-A/})).toHaveCount(0);
 await contract.popup.getByRole('button',{name:'ล้างคำค้น'}).click();
 await expect(contract.input).toHaveValue('');
 await expect(nativeContract).toHaveValue('qa-A');
 await expect(nativeContract).toBeEnabled();
 await contract.popup.getByRole('option',{name:/QA-C-B/}).click();
 await expect(note).toHaveValue(entries['qa-B'].note);
 await expect(form.locator('[name=actual]')).toHaveValue('60');
 await expect(nativeContract).toHaveValue('qa-B');
 await expect(contract.trigger).toHaveAccessibleName(/QA-C-B/);

 await payment.trigger.click();
 await payment.input.fill('ส่งมอบ');
 await payment.popup.getByRole('button',{name:'ล้างคำค้น'}).click();
 await expect(payment.input).toHaveValue('');
 await expect(nativePayment).toHaveValue(entries['qa-B'].payment);
 await expect(nativeContract).toBeEnabled();
 await expect(contract.trigger).toBeEnabled();
 await payment.input.press('Escape');
 await note.fill('แก้เฉพาะแบบฟอร์ม');
 await expect(nativeContract).toBeDisabled();
 await expect(contract.trigger).toBeDisabled();
 expect(unexpected).toEqual([]);

 await page.locator('#modal[open]').getByRole('button',{name:'ยกเลิก',exact:true}).click();
 const tools=page.locator('#app[data-screen=weekly] .operational-dock details.operational-more');
 await tools.locator(':scope > summary').click();
 await tools.getByRole('button',{name:'แก้ไขรายงานนี้',exact:true}).click();
 await expect(nativeContract).toBeEnabled();
 await expect(contract.trigger).toBeEnabled();
 await choose(form,'weekly-amend-payment','รอเบิกจ่าย');
 await expect(nativePayment).toHaveValue('รอเบิกจ่าย');
 await expect(payment.trigger).toContainText('รอเบิกจ่าย');
 await expect(nativeContract).toBeDisabled();
 await expect(contract.trigger).toBeDisabled();
 expect(unexpected).toEqual([]);
});
