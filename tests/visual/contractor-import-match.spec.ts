import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryCSV,registryXLSX} from '../../app.js';

const company={id:'CTR-fixture',name:'บริษัท ทดสอบ จำกัด',aliases:[]};
const row={title:'Synthetic contractor import',contract:'QA/2569',year:2569,funding:'DOH',start:'2026-10-01',end:'2026-10-12',duration:12};
test.use({serviceWorkers:'block'});
for(const mode of ['csv','xlsx','stale','skip'])test('contractor import: '+mode,async({page})=>{
 const raw=mode==='xlsx'||mode==='skip'?'บริษัท สะกดไม่ตรง จำกัด':'บจก. ทดสอบ';
 const fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],settings:{},contractRegistry:[],contractors:[company]}));
 const writes:any[]=[];let changed=false;
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  const rpc=url.pathname.split('/').at(-1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:changed?{...fixture,revision:5,contractors:[company,{id:'CTR-other',name:raw}]}:fixture});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_import_changes'){
   const body=r.request().postDataJSON();writes.push(body);
   return r.fulfill({json:{revision:5}});
  }
  return r.abort();
 });
 await page.goto('/projects');
 await page.locator('.file-menu > summary').click();
 await page.locator('.file-submenu > summary').filter({hasText:'รูปแบบระบบ'}).click();
 await page.locator('[data-action="import-registry-csv"]').click();
 const rows=[{...row,contractorRaw:raw}];
 const payload=mode==='xlsx'?Buffer.from(await registryXLSX(rows).arrayBuffer()):Buffer.from(registryCSV(rows));
 await page.locator('#registry-file').setInputFiles({name:mode==='xlsx'?'fixture.xlsx':'fixture.csv',mimeType:mode==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv',buffer:payload});
 await page.locator('#load-registry-file').click();
 const preview=page.locator('#registry-import-preview'),select=preview.locator('[data-contractor-choice]'),commit=preview.locator('#commit-registry-import');
 await expect(preview.getByText('ผู้รับจ้างจากไฟล์: '+raw)).toBeVisible();
 await expect(select).toHaveValue('');
 expect(writes).toEqual([]);
 if(mode==='xlsx'){
  await expect(preview.locator('[data-contractor-remember]')).toBeDisabled();
  await commit.click();
  await expect(page.locator('#registry-import > .form-error')).toContainText('เลือกผู้รับจ้าง');
  expect(writes).toEqual([]);
  await preview.locator('#registry-import-contractor-0-trigger').click();
  await preview.locator('#registry-import-contractor-0-list').getByRole('option',{name:company.name,exact:false}).click();
  await expect(preview.locator('[data-contractor-remember]')).toBeEnabled();
 }else if(mode==='skip'){
  const skip=preview.locator('[data-import-choice] option[value=skip]');
  await preview.locator('#registry-import-choice-0-trigger').click();
  await preview.locator('#registry-import-choice-0-list').getByRole('option',{name:await skip.textContent()||'',exact:true}).click();
 }else{
  await expect(select.locator('option').first()).toContainText('ใช้ '+company.name);
 }
 changed=mode==='stale';
 await commit.click();
 if(changed){
  await expect(page.locator('#registry-import > .form-error')).toContainText('ข้อมูลทะเบียนเปลี่ยน');
  expect(writes).toEqual([]);
 }else if(mode==='skip'){
  await expect(page.locator('#registry-import')).not.toBeVisible();
  expect(writes).toEqual([]);
 }else{
  await expect.poll(()=>writes.length).toBe(1);
  const {expected_revision,changes}=writes[0];
  expect(expected_revision).toBe(4);
  expect(changes.collections.contractRegistry.upsert[0]).toMatchObject({contractorId:company.id,contractorRaw:raw});
  expect(changes.collections.contractors).toBeUndefined();
 }
});
