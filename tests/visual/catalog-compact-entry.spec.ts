import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const types=[{id:'QA-fit-type',name:'Synthetic work type'}];
const accounts=[{id:'QA-fit-account',name:'Synthetic budget account'}];
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],workTypes:types,budgetAccounts:accounts,contractors:[{id:'QA-fit-contractor',name:'Synthetic contractor'}],settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('Catalog compacts only single-field Add/Edit and keeps Cancel safe in '+mode,async({page})=>{
 const writes:string[]=[];
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|patch|update|amend|delete|commit/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/catalog');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const dialog=page.locator('#modal[open]'),form=dialog.locator('#catalog-form'),name=form.locator('[name=name]');
 const proveCompact=async(initial:string)=>{
  await expect(form).toHaveAttribute('data-compact-entry-form','');
  await expect(form.locator('input:not([type=hidden]),select,textarea')).toHaveCount(1);
  await expect(name).toHaveValue(initial);
  const geometry=await name.evaluate(el=>{
   const dlg=el.closest('dialog')!,form=el.closest('form')!,d=dlg.getBoundingClientRect(),f=form.getBoundingClientRect(),x=el.getBoundingClientRect();
   return {screen:innerWidth,left:d.left,right:d.right,w:d.width,fieldW:x.width,formW:f.width,overflow:form.scrollWidth-form.clientWidth};
  });
  expect(geometry.w).toBeLessThanOrEqual(422);
  expect(geometry.left).toBeGreaterThanOrEqual(0);
  expect(geometry.right).toBeLessThanOrEqual(geometry.screen+1);
  expect(geometry.fieldW/geometry.formW).toBeGreaterThan(.94);
  expect(geometry.overflow).toBeLessThanOrEqual(1);
  await name.fill('Unsaved fixture text');
  await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([]);
 };
 for(const [key,item] of [['workTypes',types[0]],['budgetAccounts',accounts[0]]] as const){
  await page.locator('[data-catalog-tab="'+key+'"]').click();
  await page.locator('[data-catalog-add]').click();
  await proveCompact('');
  const row=page.locator('table[data-table-owner=catalog] tr[data-select-id="'+item.id+'"]');
  const manage=page.locator('.selection-toolbar[data-selection-for="catalog:'+key+'"] [data-selection-mode]');
  if(!await row.locator('[data-catalog-edit]').isVisible())await manage.click();
  await row.locator('[data-catalog-edit]').click();
  await proveCompact(item.name);
  await expect(row).toContainText(item.name);
  await expect(row).not.toContainText('Unsaved fixture text');
 }
 for(const [key,count] of [['workNames',2],['contractors',5]] as const){
  await page.locator('[data-catalog-tab="'+key+'"]').click();
  await page.locator('[data-catalog-add]').click();
  await expect(form).not.toHaveAttribute('data-compact-entry-form','');
  await expect(form.locator('input:not([type=hidden]),select,textarea').filter({visible:true})).toHaveCount(count);
  if(key==='workNames'){
   const native=form.locator('select[name=typeId]'),trigger=form.locator('#catalog-work-name-type-trigger');
   await expect(native).toBeHidden();
   await trigger.click();
   const search=form.locator('#catalog-work-name-type-search'),list=form.locator('#catalog-work-name-type-list');
   await search.fill('not found');
   await expect(list.getByRole('option')).toHaveCount(0);
   await form.locator('#catalog-work-name-type-popup').getByRole('button',{name:'ล้างคำค้น'}).click();
   await expect(list.getByRole('option',{name:'Synthetic work type'})).toBeVisible();
   await list.getByRole('option',{name:'Synthetic work type'}).click();
   await expect(native).toHaveValue(types[0].id);
   const code=form.locator('input[name=workCode]');
   await expect(code).toHaveAttribute('list','work-code-options');
   await code.fill('QA-FREE-CODE');
   expect(await form.evaluate(el=>{const f=new FormData(el as HTMLFormElement);return [f.get('typeId'),f.get('workCode')];})).toEqual([types[0].id,'QA-FREE-CODE']);
  }
  if(await page.evaluate(()=>innerWidth)>640)expect((await dialog.boundingBox())!.width).toBeGreaterThan(550);
  await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
 }
 expect(writes).toEqual([]);
});
