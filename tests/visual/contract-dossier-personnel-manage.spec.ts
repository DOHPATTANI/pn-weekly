
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const people=[
 {id:'QA-COMMITTEE',name:'Synthetic Committee',position:'Inspector',personRoles:['inspection']},
 {id:'QA-SUPERVISION',name:'Synthetic Supervisor',position:'Supervisor',personRoles:['supervision']},
];
const id='QA-DOSSIER',fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[],supervisors:people,
 contractRegistry:[{id,contract:'QA-DOSSIER/2569',title:'Synthetic contract dossier',funding:'DOH',year:2569,start:'2026-01-01',end:'2026-12-31',duration:365,personnelAssignments:people.map(p=>({group:p.personRoles[0],personId:p.id,name:p.name,position:p.position,ordinal:1,duty:'ประธาน'}))}],settings:{}}));
test.use({serviceWorkers:'block'});
test('dossier personnel details appear once in each shared Manage column',async({page},info)=>{
 const writes:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode:'dark',fontSize:16,motion:false})));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return route.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/patch|save|delete|commit/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/projects');
 await page.locator('.registry-density [data-selection-mode]').click();
 const detail=page.locator('[data-registry-view="'+id+'"]'),modal=page.locator('#modal[open]');
 await detail.click();
 const dossier=modal.locator('.pn-grouped-dossier');
 for(const [id,kind,label] of [['detail-delete','delete','ลบสัญญา'],['detail-close','close','ปิด'],['detail-edit','edit','แก้ไขสัญญา']]){
  const action=modal.locator('#'+id);
  await expect(action).toHaveAttribute('data-modal-action',kind);
  await expect(action).toHaveAccessibleName(label);
  await expect(action.locator('[data-action-label]')).toHaveText(label);
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
 }
 await expect(dossier.getByRole('heading',{name:'โครงการและระยะสัญญา'})).toBeVisible();
 await expect(dossier.getByRole('heading',{name:'ส่งมอบและตรวจรับ'})).toBeVisible();
 for(const label of ['วงเงินสัญญา','ผลงานสะสมล่าสุด','สิ้นสุดสัญญาปัจจุบัน','วันส่งมอบงาน','วันตรวจรับงาน']){
  await expect(dossier.locator('dt').filter({hasText:new RegExp('^'+label+'$')})).toHaveCount(1);
 }
 for(const width of info.project.name==='mobile-390'?[390]:[818,1440]){
  await page.setViewportSize({width,height:900});
  for(const p of people){
   const key=p.personRoles[0];
   const table=modal.locator('table[data-pn-personnel-group="'+key+'"]'),bar=table.locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," table-scroll ")][1]/preceding-sibling::*[1]');
   const manage=bar.locator('[data-selection-mode]'),eye=table.locator('.management-column [data-row-details]');
   await expect(manage).toHaveCount(1);
   await expect(table.locator('td:not(.management-column) [data-row-details]')).toHaveCount(0);
   await expect(eye).toBeHidden();
   await manage.click();
   await expect(eye).toBeVisible();
   await expect(eye.locator('svg')).toBeVisible();
   await expect(table.locator('.management-column button')).toHaveCount(1);
   const gap=await eye.evaluate(el=>{const c=el.closest('td')!,b=c.getBoundingClientRect(),r=el.getBoundingClientRect(),s=getComputedStyle(c);return innerWidth<=640?Math.abs(b.right-parseFloat(s.paddingRight)-r.right):Math.abs((b.left+b.right-r.left-r.right)/2);});
   expect(gap).toBeLessThanOrEqual(2);
   if(width!==1440){
    await eye.click();
    await expect(modal.locator('.row-detail')).toContainText(p.name);
    await modal.locator('[data-row-detail-close]').click();
    await expect(eye).toBeFocused();
   }
   await manage.click();
   await expect(eye).toBeHidden();
  }
 }
 expect(writes).toEqual([]);
});
