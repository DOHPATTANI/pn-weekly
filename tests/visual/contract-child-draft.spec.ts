import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,effectiveDays,normalizeState} from '../../app.js';

const fixture=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[{id:'QA-contractor',name:'Synthetic contractor'}],
 supervisors:[{id:'QA-person',name:'Synthetic Person',position:'Synthetic Position',personRoles:['inspection']}],
 contractRegistry:[{id:'QA-child-contract',year:2569,funding:'DOH',contract:'QA-CHILD/2569',title:'Synthetic draft isolation',sourceId:'123456',contractorId:'QA-contractor',contractorRaw:'Synthetic contractor',
 start:'2026-01-01',originalEnd:'2026-12-31',end:'2026-12-31',duration:365,contractValue:100000,payment:'รอส่งมอบงาน',
 personnelAssignments:[{group:'inspection',personId:'QA-person',name:'Synthetic Person',position:'Synthetic Position',duty:'ประธาน',ordinal:1}],
 extensions:[{id:'QA-ext',reference:'QA approval record',approved:false,sequence:1,type:'extend',days:7,previousEnd:'2026-12-31',end:'2026-12-31'}]}],settings:{}}));
test.use({serviceWorkers:'block'});
test('contract child edits confirm and remain local until the single parent save',async({page})=>{
 page.setDefaultTimeout(15000);
 test.setTimeout(100000);
 const base=fixture(),patches:any[]=[],unexpected:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_screen')return route.fulfill({json:base});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_patch_workspace'){patches.push(route.request().postDataJSON());return route.fulfill({json:{revision:1}});}
  if(/^pn2_/.test(rpc)&&!/^pn2_(?:load|highway_list)_/.test(rpc))unexpected.push(rpc);
  return route.abort();
 });
 await page.goto('/projects',{waitUntil:'domcontentloaded',timeout:30000});
 const mainManage=page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]');
 const editContract=async()=>{const button=page.locator('[data-registry-edit]').first();if(!await button.isVisible())await mainManage.click();await button.click();await expect(page.locator('#contract-form')).toBeVisible();};
 await editContract();
 const parent=page.locator('#modal'),popup=page.locator('[data-contract-child-popup]'),confirm=page.locator('[data-confirm-action-popup]');
 const ext=parent.locator('[data-contract-child-table=extensions]'),people=parent.locator('[data-contract-child-table=inspection]');
 const manage=async(section:any)=>{const button=section.locator('[data-selection-mode]');if(await button.getAttribute('aria-expanded')==='false')await button.click();};
 async function attemptSave(commit:boolean){
  await popup.locator('[data-contract-child-save]').click();await expect(confirm).toHaveCount(1);
  await confirm.locator(commit?'[data-action-confirm-submit]':'[data-action-confirm-cancel]').click();
  await expect(confirm).toHaveCount(0);
 }
 await manage(ext);
 await ext.locator('[data-contract-child-detail]').first().click();
 await expect(popup).toBeVisible();await page.keyboard.press('Escape');await expect(popup).toHaveCount(0);
 await expect(ext.locator('[data-contract-child-detail]').first()).toBeFocused();
 await ext.locator('[data-contract-child-edit]').first().click();
 await expect(popup.locator('[name=previousEnd]')).toHaveAttribute('readonly','');
 await expect(popup.locator('[name=end]')).toHaveAttribute('readonly','');
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toBeVisible();
 await expect(popup.locator('[name=end] + .thai-date-text')).toBeVisible();
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toHaveText('31 ธันวาคม 2569');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('7 มกราคม 2570');
 await popup.locator('[name=days]').fill('9');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('9 มกราคม 2570');
 await page.keyboard.press('Escape');await expect(popup).toBeVisible();
 await page.mouse.click(1,1);await expect(popup).toBeVisible();await expect(parent).toBeVisible();
 await attemptSave(false);await expect(popup.locator('[name=days]')).toHaveValue('9');
 await expect(ext.locator('tbody')).toContainText('7');
 await attemptSave(true);await expect(popup).toHaveCount(0);await expect(ext.locator('tbody')).toContainText('9');
 await ext.locator('[data-contract-child-add]').click();await popup.locator('[name=type]').selectOption('reduce');
 await popup.locator('[name=days]').fill('2');await expect(popup.locator('[name=end]')).toHaveValue('2027-01-07');
 await expect(popup.locator('[name=previousEnd] + .thai-date-text')).toHaveText('9 มกราคม 2570');
 await expect(popup.locator('[name=end] + .thai-date-text')).toHaveText('7 มกราคม 2570');
 await attemptSave(true);await expect(ext.locator('tbody tr')).toHaveCount(2);
 await ext.locator('[data-contract-child-delete]').last().click();await confirm.locator('[data-action-confirm-cancel]').click();
 await expect(ext.locator('tbody tr')).toHaveCount(2);
 await ext.locator('[data-contract-child-edit]').last().click();await popup.locator('[data-contract-child-remove]').click();
 await confirm.locator('[data-action-confirm-submit]').click();await expect(ext.locator('tbody tr')).toHaveCount(1);
 expect(patches).toEqual([]);
 await parent.locator('[data-cancel-contract]').click();await expect(parent).not.toBeVisible();
 await editContract();await expect(ext.locator('tbody tr')).toHaveCount(1);
 await expect(ext.locator('tbody')).toContainText('7');
 await manage(ext);
 await ext.locator('[data-contract-child-edit]').first().click();
 await expect(popup.getByText('ระบบจะนับรายการที่รออนุมัตินี้',{exact:false})).toBeVisible();
 await expect(popup.locator('[name=end]')).toHaveValue('2027-01-07');
 await attemptSave(true);
 await manage(people);
 await people.locator('[data-contract-child-delete]').first().click();await confirm.locator('[data-action-confirm-submit]').click();
 await expect(people.locator('tbody')).toContainText('ยังไม่มีรายการ');
 await ext.locator('[data-contract-child-add]').click();await popup.locator('[name=type]').selectOption('reduce');
 await popup.locator('[name=days]').fill('2');
 await attemptSave(true);
 expect(patches).toEqual([]);
 await parent.getByRole('button',{name:'บันทึกสัญญา',exact:true}).click();
 await expect(confirm).toHaveCount(1);
 expect(patches).toEqual([]);
 await confirm.locator('[data-action-confirm-submit]').click();
 await expect.poll(()=>patches.length, {message: 'approved parent save should send exactly one synthetic update'}).toBe(1);
 const record=patches[0].changes.collections.contractRegistry.upsert[0];
 expect(record.end).toBe('2027-01-05');
 expect(record.originalEnd).toBe('2026-12-31');
 expect(record.extensions.map(x=>[x.type,x.days,x.approved])).toEqual([['extend',7,true],['reduce',2,true]]);
 expect(effectiveDays(record)).toBe(370);
 expect(record.extensions.map(x=>x.reference)).toEqual(['QA approval record','']);
 expect(record.personnelAssignments.filter(x=>x.group==='inspection')).toEqual([]);
 expect(patches[0].changes.collections.supervisors?.remove??[]).toEqual([]);
 expect(unexpected).toEqual([]);
});
