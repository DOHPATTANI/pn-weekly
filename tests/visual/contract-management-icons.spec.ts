import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[]};
const report={id:'qa-week',year:2569,funding:'DOH',start:'2026-02-03',end:'2026-02-09',referenceDate:'2026-02-09',entries:{[p.id]:{actual:68,plan:70,weekly:4,note:''}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[report],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('contract header and row pictograms preserve actions ('+mode+')',async({page},info)=>{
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
 const density=page.locator('.registry-density');
 const columns=density.getByRole('button',{name:'เลือกคอลัมน์ที่แสดง'});
 const manage=density.locator('[data-selection-mode]');
 await expect(columns).toBeVisible();
 await expect(manage).toBeVisible();
 await expect(view).toHaveCount(0);
 const order=await density.evaluate(n=>{
  const label=n.querySelector('label:has(select[data-table-size])')!.getBoundingClientRect();
  const col=n.querySelector('#registry-column-settings')!.getBoundingClientRect();
  const management=n.querySelector('[data-selection-mode]')!.getBoundingClientRect();
  const bounds=n.getBoundingClientRect();const css=getComputedStyle(n);
  return {flags:[Math.abs(label.left-bounds.left-parseFloat(css.paddingLeft))<=2,label.right<=col.left,col.right<=management.left,Math.abs(bounds.right-management.right-parseFloat(css.paddingRight))<=2],bounds:[bounds.left,bounds.right],L:[label.left,label.right,label.top],C:[col.left,col.right,col.top],M:[management.left,management.right,management.top],css:[css.gridTemplateColumns,css.paddingLeft,css.paddingRight]};
 });
 expect(order.flags,JSON.stringify(order)).toEqual([true,true,true,true]);
 await expect(page.locator('.registry-latest-progress .track > span').first()).toHaveCSS('background-color',mode==='dark'?'rgb(134, 239, 172)':'rgb(22, 101, 52)');
 await columns.click();
 await expect(page.locator('#registry-columns-form')).toBeVisible();
 await cancel();
 for(const action of [add]){
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
  await action.click();
  await expect(dialog).toBeVisible();
  await cancel();
 }
 await manage.click();
 const row=view.locator('xpath=ancestor::tr');
 await expect(row.locator('td[data-column-key=contract] button')).toHaveCount(0);
 await expect(view).toHaveAttribute('data-pn-icon-action','detail');
 await expect(view.locator('svg')).toHaveAttribute('aria-hidden','true');
 await view.click();
 await expect(dialog).toBeVisible();
 await cancel();
 if(info.project.name==='desktop-reference'){
  await expect(page.locator('.registry-table th.management-column')).toHaveCSS('text-align','center');
  await expect(row.locator('.management-column .row-actions')).toHaveCSS('justify-content','center');
 }
 const edit=page.locator('[data-registry-edit]').first(),remove=page.locator('[data-registry-delete]').first();
 if(info.project.name==='mobile-390'){
  for(const width of [320,360,390,425]){
   await page.setViewportSize({width,height:844});
   const geometry=await remove.evaluate(button=>{
    const cell=button.closest('td')!,a=button.getBoundingClientRect(),c=cell.getBoundingClientRect();
    const first=cell.querySelector('[data-registry-view]')!.getBoundingClientRect();
    const wrap=button.closest('.row-actions')!, w=wrap.getBoundingClientRect(), cs=getComputedStyle(wrap), cl=getComputedStyle(cell);
    const rightAligned=cs.justifyContent==='flex-end'&&Math.abs(c.right-parseFloat(cl.paddingRight)-a.right)<=2&&first.left>=c.left;
    const buttons=[...wrap.querySelectorAll('button')].map(el=>el.getBoundingClientRect());
    return {flags:[rightAligned,buttons.length===3&&buttons.every(b=>b.width>=44&&b.height>=44),document.documentElement.scrollWidth<=innerWidth],cell:[c.left,c.right],wrap:[w.left,w.right,cs.justifyContent,cs.width],first:[first.left,first.right],last:[a.left,a.right],pad:[cl.paddingLeft,cl.paddingRight],vw:innerWidth};
   });
   expect(geometry.flags,JSON.stringify(geometry)).toEqual([true,true,true]);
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