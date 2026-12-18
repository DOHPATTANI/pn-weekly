import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryCSV,registryXLSX} from '../../app.js';

const route={id:'r',route_code:'0042',is_active:true};
const first={id:'s-a',route_id:route.id,section_code:'0001',section_name:'North - Center',km_start_m:0,km_end_m:2000,is_active:true};
const second={...first,id:'s-b',section_code:'0002',section_name:'Center - South',km_start_m:2000,km_end_m:5000};
const row={contract:'QA/2569',title:'Synthetic import test',year:2569,funding:'DOH',start:'2026-10-01',end:'2026-10-12',duration:12,segments:[{routeNumber:'0042',controlSection:'0001',sectionName:'North - Center',kmStart:'1+940',kmEnd:'2+123',direction:'RT',highwaySectionId:'upload-does-not-authorize',highwayRouteId:'uploaded'}]};
test.use({serviceWorkers:'block'});
for (const kind of ['csv','xlsx','stale'])test('contract import split: '+kind,async({page})=>{
 const fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],settings:{},contractRegistry:[]}));
 const writes:any[]=[];let changed=false;
 await page.route('**/*',r=>{
  const url=new URL(r.request().url());if(['localhost','127.0.0.1'].includes(url.hostname))return r.continue();
  const rpc=url.pathname.split('/').at(-1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc!))return r.fulfill({json:fixture});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[first,changed?{...second,km_end_m:5300}:second],audit:[]}});
  if(rpc==='pn2_import_changes'){
   const body=r.request().postDataJSON();writes.push(body);
   fixture.contractRegistry=body.changes.collections.contractRegistry.upsert;fixture.revision++;
   return r.fulfill({json:{revision:fixture.revision}});
  }
  return r.abort();
 });
 await page.goto('/projects');
 await page.locator('.file-menu > summary').click();
 await page.locator('.file-submenu > summary').filter({hasText:'รูปแบบระบบ'}).click();
 await page.locator('[data-action="import-registry-csv"]').click();
 const payload=kind==='xlsx'?Buffer.from(await registryXLSX([row]).arrayBuffer()):Buffer.from(registryCSV([row]));
 await page.locator('#registry-file').setInputFiles({name:kind==='xlsx'?'fixture.xlsx':'fixture.csv',mimeType:kind==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv',buffer:payload});
 await page.locator('#load-registry-file').click();
 const preview=page.locator('#registry-import-preview');
 await expect(preview.getByText('ทางเลือกแยกช่วงทางที่ 1')).toBeVisible();
 await preview.getByText('ทางเลือกแยกช่วงทางที่ 1').click();
 await expect(preview.getByText('ทล.0042 / 0002 Center - South · กม.2+000–2+123')).toBeVisible();
 await expect(preview.locator('[data-import-split]')).toHaveValue('split');
 const splitTrigger=preview.locator('#registry-import-split-0-0-trigger');
 const splitList=preview.locator('#registry-import-split-0-0-list');
 await splitTrigger.click();
 await splitList.getByRole('option',{name:'คงแถวเดิมโดยไม่ผูก',exact:true}).click();
 await expect(preview.locator('[data-import-split]')).toHaveValue('keep');
 await splitTrigger.click();
 await splitList.getByRole('option',{name:'ใช้ช่วงที่แยก',exact:true}).click();
 await expect(preview.locator('[data-import-split]')).toHaveValue('split');
 expect(writes).toEqual([]);
 changed=kind==='stale';
 await page.locator('#commit-registry-import').click();
 if(kind==='stale'){
  await expect(page.locator('#registry-import > .form-error')).toContainText('ทะเบียนทางหลวงเปลี่ยน');
  expect(writes).toEqual([]);
 }else{
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0].expected_revision).toBe(4);
  expect(writes[0].changes.collections.contractRegistry.upsert[0].segments.map((s:any)=>[s.controlSection,s.kmStart,s.kmEnd,s.direction,s.highwaySectionId])).toEqual([['0001','1+940','2+000','RT',undefined],['0002','2+000','2+123','RT',undefined]]);
 }
});
