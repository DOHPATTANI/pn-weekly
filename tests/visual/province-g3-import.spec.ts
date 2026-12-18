import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryXLSX} from '../../app.js';
import {fixture} from '../province-g3-fixture.mjs';

test.use({serviceWorkers:'block'});
for(const mode of ['apply','wrong-year','wrong-format','cancel','review-existing','split']){
 test('province ก-3: '+mode,async({page})=>{
  const company={id:'CTR-fixture',name:'บริษัท ทดสอบ จำกัด'};
  const existing=mode==='review-existing'?[{id:'REG-fixture',funding:'PROVINCE',year:2569,sourceId:'000012',contract:'0099/2569',title:'ชื่องานเดิม',start:'2025-10-15',end:'2025-11-15',duration:30,contractValue:7897}]:[];
  const registry={routes:[{id:'H-QA',route_code:'0098',is_active:true}],sections:[{id:'S-QA-A',route_id:'H-QA',section_code:'0012',section_name:'QA section only',km_start_m:0,km_end_m:200,is_active:true},{id:'S-QA-B',route_id:'H-QA',section_code:'0013',section_name:'QA section two',km_start_m:200,km_end_m:500,is_active:true}],audit:[]};
  const scope=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569,2570],projects:[],reports:[],settings:{},contractRegistry:existing,contractors:[company]}));
  const writes:any[]=[];
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
   const rpc=url.pathname.split('/').at(-1);
   if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return r.fulfill({json:scope});
   if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
   if(rpc==='pn2_highway_list_registry')return r.fulfill({json:mode==='split'?registry:{routes:[],sections:[],audit:[]}});
   if(rpc==='pn2_import_changes'){writes.push(r.request().postDataJSON());return r.fulfill({json:{revision:5}});}
   return r.abort();
  });
  const matrix=fixture();if(mode==='split')matrix[7][9]='0+300';matrix[7][35]='15/10/2568';matrix[7][39]='บริษัท ใกล้เคียง จำกัด';
  const headers=matrix.shift()!.map((title,i)=>['c'+i,title]);
  const records=matrix.map(row=>Object.fromEntries(row.map((v,i)=>['c'+i,v])));
  const bytes=Buffer.from(await registryXLSX(records,{columns:headers}).arrayBuffer());
  await page.goto('/projects');
  await page.locator('.file-menu > summary').click();
  await page.locator('.file-submenu > summary').filter({hasText:'นำเข้าจากแหล่งภายนอก'}).click();
  await page.locator('[data-action="convert-g3"]').click();
  const form=page.locator('#registry-import');
  await form.locator('#registry-import-funding-trigger').click();
  await form.locator('#registry-import-funding-list').getByRole('option',{name:'งบจังหวัด',exact:false}).click();
  await expect(form.locator('[name=funding]')).toHaveValue('PROVINCE');
  await form.locator('#registry-import-year-trigger').click();
  await form.locator('#registry-import-year-list').getByRole('option',{name:mode==='wrong-year'?'2570':'2569',exact:true}).click();
  await form.locator('#registry-file').setInputFiles(mode==='wrong-format'?{name:'wrong.csv',mimeType:'text/csv',buffer:Buffer.from('contract,title,start,end,duration,finalPaymentDate\nQA-123,ผิดชนิด,2025-10-15,2025-11-15,30,2025-11-12')}:{name:'synthetic-province.xls',mimeType:'application/vnd.ms-excel',buffer:bytes});
  await form.locator('#load-registry-file').click();
  const commit=form.locator('#commit-registry-import');
  if(mode==='wrong-format'){
   await expect(form.locator('.form-error')).toContainText('งบจังหวัดต้องใช้ไฟล์ Excel');
   await expect(commit).toHaveCount(0);expect(writes).toEqual([]);return;
  }
  if(mode==='wrong-year'){
   await expect(form.locator('.form-error')).toContainText('ไม่ตรงกับปีที่เลือก');
   await expect(form.locator('[name="year"]')).toHaveValue('2570');
   await expect(commit).toHaveCount(0);expect(writes).toEqual([]);return;
  }
  const title=form.locator('[data-province-title]');
  await expect(title).toBeVisible();await expect(title).toHaveValue('');await expect(form.getByText('ข้อมูลตรงกัน · ไม่เขียนทับ')).toHaveCount(0);
  expect(writes).toEqual([]);
  await commit.click();
  await expect(form.locator('.form-error')).toContainText('กรอกชื่องานแถว');
  expect(writes).toEqual([]);
  await title.fill('ชื่องานจากผู้ใช้');
  await form.locator('#registry-import-contractor-0-trigger').click();
  await form.locator('#registry-import-contractor-0-list').getByRole('option',{name:company.name,exact:false}).click();
  if(mode==='cancel'){await page.locator('#modal [data-close]').click();await expect(form).not.toBeVisible();expect(writes).toEqual([]);return;}
  const review=form.locator('[data-province-review]');
  await commit.click();
  await expect(review).toBeVisible();
  await expect(commit).toHaveText('ยืนยันนำเข้า');
  expect(writes).toEqual([]);
  if(mode==='review-existing'){
   await expect(review).toContainText('เดิม: 7897');
   await expect(review).toContainText('ใหม่: 8000');
   await title.fill('ชื่องานแก้ก่อนยืนยัน');
   await expect(review).not.toBeVisible();
   await expect(commit).toHaveText('ตรวจค่าเดิม / ค่าใหม่');
   await commit.click();
   await expect(review).toContainText('ชื่องานแก้ก่อนยืนยัน');
   expect(writes).toEqual([]);
  }
  if(mode==='split')await expect(review).toContainText('0013');
  await commit.click();
  await expect.poll(()=>writes.length).toBe(1);
  const row=writes[0].changes.collections.contractRegistry.upsert[0];
  expect(row).toMatchObject({sourceId:'000012',contract:'0099/2569',title:mode==='review-existing'?'ชื่องานแก้ก่อนยืนยัน':'ชื่องานจากผู้ใช้',funding:'PROVINCE',contractorId:'CTR-fixture',paymentMonth:'2025-11',paidFiscal:0,actualCost:0});
  if(mode==='split')expect(row.segments.map(s=>[s.controlSection,s.kmStart,s.kmEnd,s.routeNote])).toEqual([['0012','0+100','0+200','QA route note'],['0013','0+200','0+300','QA route note']]);
  expect(row.finalPaymentDate).toBeUndefined();expect(row.paidCarry).toBeUndefined();
 });
}

test('G-3 inferred year is mirrored silently; G-4 scope uses the same control',async({page})=>{
 const scope=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],settings:{},contractRegistry:[]}));
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const url=new URL(route.request().url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['localhost','127.0.0.1'].includes(url.hostname))return route.continue();
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc))return route.fulfill({json:scope});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc.startsWith('pn2_')&&!rpc.startsWith('pn2_load_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/projects');
 const open=async (action:string)=>{
  await page.locator('.file-menu > summary').click();
  await page.locator('.file-submenu > summary').filter({hasText:'นำเข้าจากแหล่งภายนอก'}).click();
  await page.locator('[data-action="'+action+'"]').click();
 };
 await open('import-personnel');
 const people=page.locator('#personnel-import');
 await expect(people.locator('#personnel-file')).toHaveAttribute('type','file');
 await people.locator('#personnel-import-funding-trigger').click();
 await people.locator('#personnel-import-funding-list').getByRole('option',{name:'งบจังหวัด',exact:false}).click();
 await expect(people.locator('[name=funding]')).toHaveValue('PROVINCE');
 await expect(people.locator('#personnel-import-year-trigger')).toContainText('2569');
 await page.locator('#modal [data-close]').click();

 await page.goto('/projects');
 await open('convert-g3');
 const form=page.locator('#registry-import');
 await form.locator('[name=year]').evaluate((el:HTMLSelectElement)=>{
  el.dataset.changeCount='0';
  el.addEventListener('change',()=>el.dataset.changeCount=String(Number(el.dataset.changeCount)+1));
 });
 const matrix=[{a:'ID Code',b:'เลขที่',c:'ลักษณะงาน'},{a:'QA-YEAR',b:'QA/2570',c:'Synthetic inferred year'}];
 const bytes=Buffer.from(await registryXLSX(matrix,{columns:[['a','ปีงบประมาณ 2570'],['b',''],['c','']]}).arrayBuffer());
 await form.locator('#registry-file').setInputFiles({name:'qa-year.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:bytes});
 await form.locator('#load-registry-file').click();
 await expect(form.locator('[name=year]')).toHaveValue('2570');
 await expect(form.locator('#registry-import-year-trigger')).toContainText('2570');
 await expect(form.locator('[name=year]')).toHaveAttribute('data-change-count','0');
 await expect(form.locator('#registry-import-preview tbody tr')).toHaveCount(1);
 await page.locator('#modal [data-close]').click();
 expect(writes).toEqual([]);
});
