import {expectMobileManageAtRight} from './mobile-manage-position';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const reports=['QA-A','QA-B'].map(id=>({id,title:id,start:'2026-02-02',end:'2026-02-08',year:2569,funding:'DOH',entries:{},locked:false}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('quality report and review controls retain behavior ('+mode+')', async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 let workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractors:[],reports,settings:{}}));
 const writes:string[]=[];
 await page.route('**/*',async route=>{
  const request=route.request(), url=new URL(request.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_patch_workspace'){
   const body=request.postDataJSON(); writes.push(rpc);
   workspace={...workspace,revision:workspace.revision+1,settings:{...workspace.settings,...body.changes.settings}};
   return route.fulfill({json:workspace});
  }
  return route.abort();
 });
 await page.goto('/quality');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const manage=page.getByRole('button',{name:'จัดการ',exact:true});
 await expect(page.locator('table[data-table-owner=quality] .management-column [data-quality-review]').first()).toBeHidden();
 await manage.click({timeout:4000});
 const row=page.locator('table[data-table-owner="quality"] tr').filter({hasText:'รอบวันที่ซ้ำตามต้นฉบับ'});
 const open=row.locator('[data-open-report]');
 const review=row.locator('[data-quality-review]');
 await expect(row.locator('.management-column')).toContainText(await review.innerText());
 await expect(row.locator('.management-column [data-open-report]')).toBeVisible();
 await expect(row.locator('.management-column [data-quality-review]')).toBeVisible();
 for(const action of [open,review]){
  await expect(action).toHaveClass(/pn-management-action/);
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
 }
 await review.press('Enter',{timeout:4000});
 await expect(page.locator('[data-quality-mode="reviewed"]')).toHaveText('ตรวจแล้ว (1)');
 const reviewedTab=page.locator('[data-quality-mode="reviewed"]');
 if(!(await reviewedTab.isVisible()))await page.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
 await reviewedTab.click();
 const reopen=page.getByRole('button',{name:'นำกลับไปรอตรวจ',exact:true});
 await expect(reopen.locator('svg')).toHaveAttribute('aria-hidden','true');
 await reopen.click({timeout:4000});
 await expect(page.locator('[data-quality-mode="open"]')).toHaveText('รอตรวจ (3)');
 await page.locator('[data-quality-mode="open"]').click();
 await open.press('Enter',{timeout:4000});
 await expect(page.locator('#app')).toHaveAttribute('data-screen','weekly');
 expect(writes).toEqual(['pn2_patch_workspace','pn2_patch_workspace']);
});
for(const width of [320,390])for(const mode of ['light','dark']){
 test('quality management is rightmost at '+width+'px ('+mode+')',async({page},info)=>{
  test.skip(info.project.name!=='mobile-390');
  await page.setViewportSize({width,height:844});
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractors:[],reports,settings:{}}));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
   const rpc=url.pathname.split('/').at(-1);
   if(['pn2_load_screen','pn2_load_scope'].includes(rpc??''))return route.fulfill({json:workspace});
   if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
   return route.abort();
  });
  await page.goto('/quality');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  await expectMobileManageAtRight(page,'quality');
 });
}
