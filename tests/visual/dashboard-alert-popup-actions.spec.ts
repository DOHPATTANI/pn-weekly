import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const id='QA-ALERT-CONTRACT',project={id,contract:'QA-ALERT/2569',title:'Synthetic contract behind plan',funding:'DOH',year:2569,start:'2026-01-01',end:'2026-12-31',duration:365};
const report={id:'QA-ALERT-REPORT',title:'Synthetic reporting week',funding:'DOH',year:2569,start:'2026-02-02',end:'2026-02-08',locked:false,entries:{[id]:{plan:80,actual:10,weekly:10,payment:'กำลังดำเนินการ'}}};
const fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[project],contractRegistry:[{...project,projectId:id}],reports:[report],settings:{}}));
test.use({serviceWorkers:'block'});

for(const mode of ['light','dark'])test('dashboard print and alert contract modal preserve behavior ('+mode+')',async({page})=>{
 const writes:string[]=[];
 let downloads=0;
 page.on('download',()=>downloads++);
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode})),mode);
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)??'';
  if(u.hostname==='127.0.0.1'||u.hostname==='localhost')return route.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(rpc))return route.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc.startsWith('pn2_')&&!rpc.includes('_load_')&&!rpc.includes('_list_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const launcher=page.locator('#dashboard-print-summary'),modal=page.locator('#modal[open]');
 await expect(launcher).toBeAttached();
 if(!(await launcher.isVisible()))await launcher.locator('xpath=ancestor::details[1]/summary').click();
 await launcher.press('Enter');
 const print=modal.getByRole('button',{name:'พิมพ์ / บันทึก PDF',exact:true}),frame=modal.locator('#dashboard-print-frame');
 await expect(print).toHaveAttribute('data-modal-action','print');
 await expect(print.locator('svg')).toHaveAttribute('aria-hidden','true');
 await expect(print).toBeEnabled();
 await expect(modal.frameLocator('#dashboard-print-frame').getByRole('heading',{name:'ภาพรวมโครงการ',exact:true})).toBeVisible();
 await frame.evaluate((el:HTMLIFrameElement)=>{el.contentWindow!.print=()=>{el.dataset.syntheticPrint='true';};});
 await print.press('Enter');
 await expect(frame).toHaveAttribute('data-synthetic-print','true');
 await modal.locator('[data-close]').first().click();
 await expect(modal).toHaveCount(0);

 await page.locator('#notifications').click();
 await page.locator('#notice-open-alerts').click();
 await expect(modal.getByRole('heading',{name:'รายการที่ควรตรวจสอบ',exact:true})).toBeVisible();
 const view=modal.getByRole('button',{name:'ดูสัญญา',exact:true});
 await expect(view).toHaveAttribute('data-alert-edit',id);
 await expect(view).toHaveAttribute('data-modal-action','detail');
 await expect(view.locator('svg')).toHaveAttribute('aria-hidden','true');
 await view.press('Enter');
 await expect(modal.locator('#contract-form')).toBeVisible();
 await expect(modal.locator('#contract-form input[name=contract]')).toHaveValue(project.contract);
 await modal.locator('[data-cancel-contract]').click();
 await expect(modal).toHaveCount(0);
 expect(writes).toEqual([]);
 expect(downloads).toBe(0);
});
