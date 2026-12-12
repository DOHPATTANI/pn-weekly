import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('asset header retains icon labels and working controls ('+mode+')',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const requests:string[]=[];
 const exportRow={id:'QA-READY',funding:'DOH',year:2569,workCodeId:'w',contractorId:'c',workCode:'31510',
  contract:'QA P301',title:'Synthetic ready asset',acceptanceDate:'2026-01-01',actualCost:100000,p301:{confirmed:true}};
 const readyExport={settings:{p301:{agency:'Synthetic agency'}},contractRegistry:[exportRow],
  workCodes:[{id:'w',name:'31510',usefulLifeYears:10,assetCategory:'Structures'}],
  contractors:[{id:'c',name:'Synthetic contractor',address:'Test',phone:'0123'}],reports:[]};
 let ready=false;
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc.startsWith('pn2_'))requests.push(rpc);
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_load_p301_export')return route.fulfill({json:ready?readyExport:{contractRegistry:[]}});
  return route.abort();
 });
 await page.goto('/p301');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const preview=page.locator('#p301-preview-all');
 const pdf=page.locator('#p301-year-export');
 const defaults=page.locator('#p301-defaults');
 const history=page.locator('#p301-routes');
 for(const [button,label] of [[preview,'ตัวอย่างรายงาน พ.3-01'],[pdf,'PDF รวมทุกปี'],[defaults,'ตั้งค่าแบบฟอร์ม'],[history,'ประวัติทรัพย์สิน']] as const){
  await expect(button).toHaveClass(/pn-management-action/);
  await expect(button.locator('svg')).toHaveAttribute('aria-hidden','true');
  await expect(button.locator('span')).toHaveText(label);
 }
 await expect(pdf).toHaveClass(/primary/);
 await preview.press('Enter',{timeout:4500});
 const modal=page.locator('#modal[open]');
 await expect(page.getByRole('alert')).toContainText('ยังไม่มีรายการพร้อมจัดทำ');
 await page.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
 await expect(modal).toHaveCount(0);
 await pdf.click({timeout:4500});
 await expect.poll(()=>requests.filter(x=>x==='pn2_load_p301_export')).toEqual(['pn2_load_p301_export']);
 await expect(page.getByText('ยังไม่มีสัญญาพร้อมส่งออก',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
 ready=true;
 await pdf.press('Enter',{timeout:4500});
 await expect(modal).toContainText('PDF ทะเบียนคุมทรัพย์สิน · รวมทุกปี');
 const print=modal.locator('#p301-all-print');
 await expect(print).toBeEnabled();
 const frame=modal.locator('iframe.p301-preview');
 await expect(modal.frameLocator('iframe.p301-preview').locator('body')).toContainText('QA P301');
 await frame.evaluate((node:HTMLIFrameElement)=>{
  if(!node.contentWindow)throw new Error('Missing generated print frame');
  node.contentWindow.print=()=>{node.dataset.printObserved='true';};
 });
 await print.click();
 await expect(frame).toHaveAttribute('data-print-observed','true');
 await modal.locator('[data-close]').first().click();
 await expect(modal).toHaveCount(0);
 await expect.poll(()=>requests.filter(x=>x==='pn2_load_p301_export')).toHaveLength(2);
 const reveal=async()=>{if(!(await defaults.isVisible()))await page.locator('.operational-more summary').click({timeout:4500});};
 await reveal();
 await defaults.click({timeout:4500});
 await expect(modal).toBeVisible();
 await modal.locator('[data-close]').first().click();
 await expect(modal).toHaveCount(0);
 await reveal();
 await history.click({timeout:4500});
 await expect(page.locator('#app')).toHaveAttribute('data-screen','assetHistory');
 expect(requests.filter(x=>/save|patch|upsert|delete|archive|apply/.test(x))).toEqual([]);
});