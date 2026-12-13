import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('contract header and row pictograms preserve actions ('+mode+')',async({page},info)=>{
 test.skip(!['mobile-390','desktop-reference'].includes(info.project.name));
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
 await page.goto('/projects');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const add=page.locator('[data-action="new-project"]').filter({visible:true}).first(), view=page.locator('[data-registry-view]').filter({visible:true}).first();
 const dialog=page.locator('#modal[open]');
 async function cancel(){
  const cancelButton=dialog.getByRole('button',{name:'ยกเลิก',exact:true});
  if(await cancelButton.isVisible())await cancelButton.click();
  else await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
 }
 for(const action of [add,view]){
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
  await action.click();
  await expect(dialog).toBeVisible();
  await cancel();
 }
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 const edit=page.locator('[data-registry-edit]').first(),remove=page.locator('[data-registry-delete]').first();
 if(info.project.name==='mobile-390'){
  for(const width of [320,360,390]){
   await page.setViewportSize({width,height:844});
   await expect.poll(()=>remove.evaluate(button=>{
    const row=button.closest('tr')!,cell=button.closest('td')!,a=button.getBoundingClientRect(),r=row.getBoundingClientRect(),c=cell.getBoundingClientRect(),rs=getComputedStyle(row);
    const rightInset=parseFloat(rs.paddingRight)+parseFloat(rs.borderRightWidth);
    return [Math.abs(r.right-rightInset-c.right)<=1,Math.abs(c.right-a.right)<=1,a.width>=44&&a.height>=44,document.documentElement.scrollWidth<=innerWidth];
   })).toEqual([true,true,true,true]);
  }
 }
 await expect(edit).toHaveAttribute('data-pn-icon-action','edit');
 await expect(remove).toHaveAttribute('data-pn-icon-action','delete');
 await expect(remove).toHaveCSS('background-image',/linear-gradient/);
 await expect(remove.locator('svg.pn-action-glyph')).toHaveAttribute('viewBox','0 0 24 24');
 await expect(remove).toHaveCSS('color','rgb(255, 255, 255)');
 await expect(remove).toHaveCSS('background-color','rgb(215, 25, 32)');
 for(const [action,label] of [[edit,'แก้ไขสัญญา'],[remove,'ลบสัญญา']] as const){
  await expect(action).toHaveAccessibleName(label);
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
  await action.click();
  await expect(dialog).toBeVisible();
  await cancel();
 }
 expect(mutations).toEqual([]);
});