import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const p={id:'QA-REG',year:2569,funding:'DOH',contract:'QA 01/2569',title:'Synthetic contract management fixture',
 start:'2026-01-01',end:'2026-12-31',amount:100000,duration:365,category:'UNCATEGORIZED',extensions:[],segments:[{routeNumber:'0042',controlSection:'0201',sectionName:'Fixture',kmStart:'69+759',kmEnd:'69+811'}]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],reports:[],settings:{}}));
test.use({serviceWorkers:'block'});
test('contract work-span actions only appear in management mode',async({page})=>{
 page.setDefaultTimeout(8000);
 const mutations:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const n=url.pathname.split('/').at(-1)??'';
  if(n==='pn2_load_screen')return route.fulfill({json:workspace});
  if(n==='pn2_load_branding')return route.fulfill({json:{}});
  if(/^pn2_/.test(n)&&!/^pn2_(?:load_|highway_list_)/.test(n))mutations.push(n);
  return route.abort();
 });
 await page.goto('/projects');
 await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();
 await page.locator('[data-registry-edit]').first().click();
 const table=page.locator('#modal .segment-edit-table');
 const button=page.locator('#modal .route-editor .pn-standalone-table-controls [data-selection-mode]');
 const remove=table.locator('[data-contract-child-delete]').first();
 await expect(remove).toBeAttached();
 await expect(button).toHaveAttribute('aria-expanded','false');
 await expect(remove).toBeHidden();
 await button.click();
 await expect(button).toHaveAccessibleName('ยกเลิกการเลือก');
 await expect(remove).toBeVisible();
 const modal=page.locator('#modal');
 const inspection=modal.locator('.personnel-editor > section.registry-section').filter({hasText:'คณะกรรมการตรวจรับพัสดุ'});
 const supervision=modal.locator('.personnel-editor > section.registry-section').filter({hasText:'ผู้ควบคุมงาน'});
 for(const [group,section] of [['inspection',inspection],['supervision',supervision]] as const){
  await section.locator('[data-contract-child-add]').click();
  await page.locator('#contract-person-name-trigger').click();await page.locator('#contract-person-name-search').fill('QA '+group);await page.locator('#contract-person-name-list').getByRole('option',{name:'ใช้ข้อความ “QA '+group+'”'}).click();
  await page.locator('[data-contract-child-save]').click();
  await page.locator('[data-action-confirm-submit]').click();
  await expect(section.locator('[data-contract-child-delete]')).toBeAttached();
  await expect(section.locator('[data-contract-child-delete]')).toBeHidden();
  await expect(section.locator('.pn-standalone-table-controls [data-selection-mode]')).toHaveAttribute('aria-expanded','false');
 }
 const inspect=inspection.locator('.pn-standalone-table-controls [data-selection-mode]');
 const supervise=supervision.locator('.pn-standalone-table-controls [data-selection-mode]');
 await inspect.press('Space');
 await expect(inspection.locator('[data-contract-child-delete]')).toBeVisible();
 await expect(supervision.locator('[data-contract-child-delete]')).toBeHidden();
 await expect(button).toHaveAttribute('aria-expanded','true');
 await supervise.click();
 await expect(inspection.locator('[data-contract-child-delete]')).toBeVisible();
 await expect(supervision.locator('[data-contract-child-delete]')).toBeVisible();
 await inspect.click();
 await expect(inspection.locator('[data-contract-child-delete]')).toBeHidden();
 await expect(supervision.locator('[data-contract-child-delete]')).toBeVisible();
 await button.click();
 await expect(button).toHaveAccessibleName('จัดการ');
 await expect(remove).toBeHidden();
 await expect(supervision.locator('[data-contract-child-delete]')).toBeVisible();
 await supervise.click();
 await expect(supervision.locator('[data-contract-child-delete]')).toBeHidden();
 expect(mutations).toEqual([]);
});

test('an import batch has its own disclosure without submitting its actions',async({page})=>{
 page.setDefaultTimeout(8000);
 const mutations:string[]=[];
 const batch={id:'QA-batch',file_name:'QA-only.csv',file_sha256:'qa-hash',kind:'registry_bundle',status:'staged',row_count:1};
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batches:[batch]}});
  if(/^pn2_/.test(rpc))mutations.push(rpc);
  return route.abort();
 });
 await page.goto('/highways');
 const opener=page.locator('.hw-transfer-menu').filter({has:page.locator('[data-hw-go-import="registry_bundle"]')}).filter({visible:true}).first();
 await opener.locator('summary').click();
 await opener.locator('[data-hw-go-import="registry_bundle"]').first().click();
 const dialog=page.locator('[data-hw-import-dialog]');
 const table=dialog.locator('[data-table-owner="highways-import-batches"]');
 const manage=dialog.locator('.pn-standalone-table-controls [data-selection-mode]');
 const actions=table.locator('[data-hw-open-batch],[data-hw-commit-batch],[data-hw-discard-batch]');
 await expect(actions).toHaveCount(3);
 for(const action of await actions.all())await expect(action).toBeHidden();
 await expect(manage).toHaveAttribute('aria-expanded','false');
 await manage.press('Enter');
 await expect(manage).toHaveAttribute('aria-expanded','true');
 for(const action of await actions.all())await expect(action).toBeVisible();
 await manage.press('Space');
 for(const action of await actions.all())await expect(action).toBeHidden();
 expect(mutations).toEqual([]);
});

test('dashboard pending rows retain their inline links when there is no action column',async({page})=>{
 page.setDefaultTimeout(8000);
 const sample=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[p],contractors:[],
  reports:[{id:'QA-week',title:'QA',year:2569,funding:'DOH',start:'2026-02-02',end:'2026-02-08',entries:{[p.id]:{plan:70,actual:20,weekly:1}},locked:false}],settings:{}}));
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return route.continue();
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_screen')return route.fulfill({json:sample});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(/^pn2_/.test(rpc)&&!/^pn2_(?:load_|highway_list_)/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/');
 const table=page.locator('table[data-table-owner="pending"]');
 await expect(table).toBeVisible();
 await expect(table).not.toHaveAttribute('data-standalone-management','');
 await expect(table.locator('.contract-link').first()).toBeVisible();
 await expect(table.locator('.contract-open').first()).toBeVisible();
 expect(writes).toEqual([]);
});
