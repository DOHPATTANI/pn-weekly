import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,workCodePath} from '../../app.js';
const official=workCodePath('31400').node!.name;
const fixture=(funding:string)=>applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[{id:'QA-CODE',year:2569,funding,contract:'QA 40/2569',title:'Fixture contract',workCode:funding==='DOH'?'31400':'',start:'2026-01-01',end:'2026-12-31',duration:365}],
 workCodes:[{id:'QA-LEADING-ZERO',name:'00107'}],workNames:[{id:'QA-LINKED-NAME',name:'ทดสอบเลขศูนย์นำหน้า',codeIds:['QA-LEADING-ZERO']}],
 contractors:[],reports:[],settings:{}
}));
test.use({serviceWorkers:'block'});
for(const funding of ['DOH','PROVINCE'])for(const mode of ['light','dark'])test('contract work-code picker '+funding+' '+mode,async({page,hasTouch})=>{
 const writes:string[]=[];
 const workspace=fixture(funding);
 await page.addInitScript(({funding,mode})=>{
  localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,motion:false}));
  localStorage.setItem('pn-weekly-filters',JSON.stringify({funding,year:2569}));
 },{funding,mode});
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const name=url.pathname.split('/').at(-1)??'';
  if(name==='pn2_load_screen')return route.fulfill({json:workspace});
  if(name==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|new|update|delete|archive|apply/i.test(name))writes.push(name);
  return route.abort();
 });
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const budget=page.locator('#funding-select');
 await expect(budget).toBeVisible();
 await budget.selectOption(funding);
 const dialog=page.locator('#modal[open]');
 const field=dialog.getByRole('combobox',{name:'รหัสงาน',exact:true}),saved=dialog.locator('input[type=hidden][name=workCode]');
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 await page.locator('[data-registry-edit]').first().click();
 await expect(saved).toHaveValue(funding==='DOH'?'31400':'');
 await expect(field).toHaveValue(funding==='DOH'?'31400 · '+official:'');
 await field.fill('3140');
 const officialOption=dialog.locator('#registry-work-code-list').getByRole('option',{name:'31400 · '+official,exact:true});
 await expect(officialOption).toBeVisible();
 await expect(saved).toHaveValue(funding==='DOH'?'31400':'');
 await field.press('Escape');
 await expect(dialog).toBeVisible();
 await expect(field).toHaveAttribute('aria-expanded','false');
 await field.fill('ทดสอบเลขศูนย์');
 const linked=dialog.locator('#registry-work-code-list').getByRole('option',{name:'00107 · ทดสอบเลขศูนย์นำหน้า',exact:true});
 await expect(linked).toBeVisible();
 if(hasTouch)await linked.tap();
 else{await field.press('ArrowDown');await expect(field).toHaveAttribute('aria-activedescendant',await linked.getAttribute('id')??'');await field.press('Enter');}
 await expect(saved).toHaveValue('00107');
 await expect(field).toHaveValue('00107 · ทดสอบเลขศูนย์นำหน้า');
 await expect(field).toHaveAttribute('aria-expanded','false');
 await field.fill('NO-MATCH-FIXTURE');
 await expect(dialog.locator('#registry-work-code-status')).toHaveText('ไม่พบรหัสงานหรือชื่องาน');
 await field.press('Tab');
 await expect(field).toHaveValue('00107 · ทดสอบเลขศูนย์นำหน้า');
 await dialog.getByRole('button',{name:'ล้างรหัสงาน'}).click();
 await expect(saved).toHaveValue('');
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 await expect(dialog).toBeHidden();
 await page.locator('[data-action="new-project"]').filter({visible:true}).first().click();
 await expect(saved).toHaveValue('');
 await field.fill(official);
 await expect(officialOption).toBeVisible();
 const geometry=await field.evaluate(el=>{
  const rect=(node:Element|null)=>{const q=node!.getBoundingClientRect();return [q.left,q.right,q.width];};
  return {field:rect(el),list:rect(document.getElementById('registry-work-code-list')),picker:rect(el.parentElement),grid:rect(el.parentElement!.parentElement),form:rect(el.closest('form')),body:rect(el.closest('.dialog-body')),viewport:innerWidth};
 });
 expect(geometry.field[0],JSON.stringify(geometry)).toBeGreaterThanOrEqual(geometry.body[0]-1);
 expect(geometry.field[1],JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.body[1]+1);
 expect(geometry.list[1],JSON.stringify(geometry)).toBeLessThanOrEqual(geometry.body[1]+1);
 await officialOption.click();
 await expect(saved).toHaveValue('31400');
 await expect(dialog.locator('input[name=funding],select[name=funding]')).toHaveValue(funding);
 await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 expect(writes).toEqual([]);
});
