import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],
 contractors:[{id:'QA-contractor',name:'Synthetic catalog contractor',code:'X1'}]
}));
workspace.workCodes.push({id:'QA-CODE-UNKNOWN',name:'QA9999'});
workspace.workNames.push({id:'QA-WORK-RULE',name:'Synthetic P301 rule',codeIds:['QA-CODE-UNKNOWN'],typeId:''});
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'])test('catalog actions use shared pictograms and keep existing dialogs ('+mode+')',async({page},info)=>{
 test.skip(!['mobile-390','desktop-reference'].includes(info.project.name));
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
 const mutations:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const name=url.pathname.split('/').at(-1)??'';
  if(name==='pn2_load_screen')return route.fulfill({json:workspace});
  if(name==='pn2_load_branding')return route.fulfill({json:{}});
  if(/save|update|delete|archive|apply/i.test(name))mutations.push(name);
  return route.abort();
 });
 await page.goto('/catalog');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('[data-catalog-tab="contractors"]').click();
 const manage=page.locator('.selection-toolbar[data-selection-for="catalog:contractors"] [data-selection-mode]');
 const detailCell=page.locator('table[data-table-owner=catalog] tr[data-select-id="QA-contractor"] td.management-column');
 await expect(detailCell).toBeHidden();
 await manage.click();
 const eye=detailCell.locator('[data-pn-icon-action="detail"]');
 await expect(eye).toBeVisible();
 await eye.click();
 const detail=page.locator('#modal[open]');
 await expect(detail).toContainText('Synthetic catalog contractor');
 await page.keyboard.press('Escape');
 await expect(detail).toHaveCount(0);
 await expect(eye).toBeFocused();
 await eye.click();
 await detail.locator('[data-row-detail-close]').click();
 await expect(eye).toBeFocused();

 for(const [trigger,search] of [['#depreciation-reference','#depreciation-search'],['#work-catalog-reference','#work-catalog-search']]){
  const opener=page.locator(trigger);
  await opener.click();
  await detail.locator(search).fill('100');
  if(trigger==='#depreciation-reference'){
   const choice=detail.locator('#depreciation-group-trigger');
   await expect(choice).toBeVisible();
   await choice.click();
   const option=detail.locator('#depreciation-group-list [role=option]').nth(1);
   await expect(option).toBeVisible();
   const selected=await option.innerText();
   await option.click();
   await expect(choice).toContainText(selected);
   await expect(detail.locator('select[name=depreciationGroup]')).not.toHaveValue('');
  }
  await detail.locator('[data-close]').evaluate(el=>el.setAttribute('aria-busy','true'));
  await page.keyboard.press('Escape');
  await expect(detail).toBeVisible();
  await detail.locator('[data-close]').evaluate(el=>el.removeAttribute('aria-busy'));
  await page.keyboard.press('Escape');
  await expect(detail).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await detail.locator('[data-close]').click();
  await expect(detail).toHaveCount(0);
  await expect(opener).toBeFocused();
  if(trigger==='#work-catalog-reference'){
   await opener.click();
   for(const [id,kind] of [['work-catalog-prev','previous'],['work-catalog-next','next'],['work-catalog-install','retry']]){
    const command=detail.locator('#'+id);
    await expect(command).toHaveAttribute('data-modal-action',kind);
    await expect(command.locator('[data-action-label]')).not.toHaveText('');
    await expect(command.locator('svg')).toHaveAttribute('aria-hidden','true');
   }
   await expect(detail.locator('#work-catalog-prev')).toBeDisabled();
   await detail.locator('[data-work-budget]').first().click();
   const budget=detail.locator('#work-budget-form');
   await expect(budget).toBeVisible();
   await expect(budget.locator('#work-budget-back')).toHaveAttribute('data-modal-action','previous');
   await expect(budget.locator('button[type=submit]')).toHaveAttribute('data-modal-action','save');
   await page.keyboard.press('Escape');
   await expect(budget).toBeVisible();
   await budget.locator('#work-budget-back').click();
   await expect(detail.locator(search)).toBeVisible();
   await page.keyboard.press('Escape');
   await expect(detail).toHaveCount(0);
   await expect(opener).toBeFocused();
  }
 }
 const add=page.locator('[data-catalog-add]'),row=page.getByRole('row').filter({hasText:'Synthetic catalog contractor'});
 const edit=row.locator('[data-catalog-edit]'),remove=row.locator('[data-catalog-delete]'),transfer=row.locator('[data-transfer-contractor]');
 for(const action of [add,edit,remove,transfer]){
  await expect(action).toHaveAttribute('title',/.+/);
  await expect(action.locator('svg')).toHaveAttribute('aria-hidden','true');
 }
 await expect(edit).toHaveAccessibleName('แก้ไข');
 await expect(remove).toHaveAccessibleName('ลบ');
 await expect(edit).toHaveAttribute('data-pn-icon-action','edit');
 await expect(remove).toHaveAttribute('data-pn-icon-action','delete');
 await expect(remove).toHaveCSS('background-image',/linear-gradient/);
 await expect(remove.locator('svg.pn-action-glyph')).toHaveAttribute('viewBox','0 0 24 24');
 await expect(remove).toHaveCSS('color','rgb(255, 255, 255)');
 const sharedDelete=await remove.evaluate(el=>{const probe=document.createElement('span');probe.style.backgroundImage='var(--pn-icon-delete-gradient)';probe.style.backgroundColor='var(--pn-icon-delete-bg)';el.append(probe);const style=getComputedStyle(probe),value={image:style.backgroundImage,color:style.backgroundColor};probe.remove();return value;});await expect(remove).toHaveCSS('background-image',sharedDelete.image);await expect(remove).toHaveCSS('background-color',sharedDelete.color);
 const dimensions=await Promise.all([edit,remove,transfer].map(async b=>{
  const box=await b.locator('svg').boundingBox();
  return [box?.width,box?.height];
 }));
 expect(dimensions).toEqual([[20,20],[20,20],[18,18]]);
 for(const action of [add,edit,remove]){
  await action.click();
  const dialog=page.locator('dialog[open]').first();
  await expect(dialog).toBeVisible();
  if(action===edit){
   const name=dialog.locator('input[name="name"]');
   await name.fill('Unsaved Synthetic Contractor');
   await page.keyboard.press('Escape');
   await expect(dialog).toBeVisible();
   await expect(name).toHaveValue('Unsaved Synthetic Contractor');
  }
  await dialog.getByRole('button',{name:'ยกเลิก',exact:true}).click();
  await expect(dialog).toHaveCount(0);
 }
 await manage.click();
 await expect(detailCell).toBeHidden();
 expect(mutations).toEqual([]);
});
test('custom asset rule uses shared category picker without saving',async({page})=>{
 const writes:string[]=[];
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  const name=url.pathname.split('/').at(-1)||'';
  if(name==='pn2_load_screen'||name==='pn2_load_scope')return r.fulfill({json:workspace});
  if(name==='pn2_load_branding')return r.fulfill({json:{}});
  if(/save|update|delete|archive|apply|patch/i.test(name))writes.push(name);
  return r.abort();
 });
 await page.goto('/catalog');await page.locator('[data-catalog-tab="workNames"]').click();
 await page.locator('#catalog-search').fill('Synthetic P301 rule');
 const action=page.locator('[data-asset-rule="QA-CODE-UNKNOWN"]');await expect(action).toBeVisible();await action.click();
 const form=page.locator('#p301-rule-form');
 const trigger=form.locator('#p301-rule-category-trigger');
 await expect(trigger).toBeVisible();await trigger.click();
 const options=form.locator('#p301-rule-category-list [role=option]');
 const option=options.last(),selected=await option.innerText();
 await option.click();await expect(trigger).toContainText(selected);
 await expect(form.locator('select[name=assetCategory]')).not.toHaveValue('');
 await page.locator('#modal[open] [data-close]').click();
 await expect(form).toBeHidden();expect(writes).toEqual([]);
});