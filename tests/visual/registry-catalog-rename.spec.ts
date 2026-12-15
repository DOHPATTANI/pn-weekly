import {expect,test} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';

test.use({serviceWorkers:'block'});
test('catalog manual save and CSV confirmation preserve recorded contract data',async({page})=>{
 const row={id:'REG-QA',projectId:'PN-QA',contract:'QA-001/2569',year:2569,funding:'DOH',title:'ชื่อสัญญาที่ลงนาม',signed:'2026-01-01',
  start:'2026-01-01',end:'2026-07-01',contractorId:'CTR-QA',contractorRaw:'บริษัททดสอบ',budgetAccount:'งบตามสัญญา',budgetAccountId:'BUD-QA'};
 const project={id:'PN-QA',registryId:row.id,contract:row.contract,year:2569,funding:'DOH',category:'QA-CAT',title:row.title,
  start:row.start,end:row.end,contractorId:'CTR-QA',contractor:row.contractorRaw};
 const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],settings:{},reports:[],projects:[project],
  categories:[{id:'QA-CAT',name:'หมวดทดสอบ'}],contractRegistry:[row],
  contractors:[{id:'CTR-QA',name:row.contractorRaw}],budgetAccounts:[{id:'BUD-QA',name:row.budgetAccount}]}));
 const saves:{rpc:string,payload:any}[]=[];const unexpected:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1)??'';
  if(['pn2_load_screen','pn2_load_workspace','pn2_load_active_workspace'].includes(rpc))return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_record_activity')return route.fulfill({json:null});
  if(['pn2_patch_workspace','pn2_import_changes'].includes(rpc)){
   const payload=route.request().postDataJSON();
   saves.push({rpc,payload});
   for(const changed of payload.changes.collections.budgetAccounts?.upsert||[]){
    const i=workspace.budgetAccounts.findIndex(x=>x.id===changed.id);
    if(i>=0)workspace.budgetAccounts[i]=changed;
   }
   return route.fulfill({json:{revision:++workspace.revision}});
  }
  if(/save|update|delete|apply|archive|import/i.test(rpc))unexpected.push(rpc);
  return route.abort();
 });
 await page.goto('/catalog');
 await page.locator('[data-catalog-tab="budgetAccounts"]').click();
 const manage=page.locator('.selection-toolbar[data-selection-for="catalog:budgetAccounts"] [data-selection-mode]');
 await manage.click();
 await page.locator('[data-catalog-edit="BUD-QA"]').click();
 const edit=page.locator('#catalog-form');
 await edit.locator('[name=name]').fill('งบกลางรอบแรก');
 expect(saves).toHaveLength(0);
 await edit.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>saves.length).toBe(1);
 await expect(edit).toBeHidden();
 expect(saves[0].rpc).toBe('pn2_patch_workspace');
 await page.goto('/projects');
 await expect(page.locator('tr[data-registry-row="REG-QA"]')).toContainText('ชื่อสัญญาที่ลงนาม');
 await expect(page.locator('tr[data-registry-row="REG-QA"]')).toContainText('บัญชีกลางปัจจุบัน: งบกลางรอบแรก');
 await page.goto('/catalog');
 await page.locator('[data-catalog-tab="budgetAccounts"]').click();
 const importAction=page.locator('[data-master-csv-import]');
 if(!await importAction.isVisible())await importAction.locator('xpath=ancestor::details[1]/summary').click();
 await importAction.click();
 const form=page.locator('#master-import');
 await form.locator('#master-file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('ID,ชื่อ\nBUD-QA,งบกลางรอบ CSV')});
 await form.locator('#master-read').click();
 await expect(form.locator('#master-preview')).toContainText('งบกลางรอบ CSV');
 expect(saves).toHaveLength(1);
 await form.locator('#master-commit').click();
 await expect.poll(()=>saves.length).toBe(2);
 await expect(form).toBeHidden();
 expect(saves[1].rpc).toBe('pn2_import_changes');
 for(const [i,{payload}] of saves.entries()){
  expect(Object.keys(payload.changes.collections)).toEqual(['budgetAccounts']);
  expect(payload.changes.collections.budgetAccounts.upsert).toEqual([expect.objectContaining({id:'BUD-QA',name:i?'งบกลางรอบ CSV':'งบกลางรอบแรก'})]);
 }
 expect(unexpected).toEqual([]);
 await page.goto('/projects');
 await expect(page.locator('tr[data-registry-row="REG-QA"]')).toContainText('บัญชีกลางปัจจุบัน: งบกลางรอบ CSV');
 await expect(page.locator('tr[data-registry-row="REG-QA"]')).toContainText('ชื่อสัญญาที่ลงนาม');
});
