import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryCSV,registryHumanColumns} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],settings:{},
 contractors:[{id:'CTR-A',name:'ห้างหุ้นส่วนทดสอบ',aliases:['หจก.ทดสอบ']},{id:'CTR-B',name:'ผู้รับจ้างอีกแห่ง'}]
}));
test.use({serviceWorkers:'block'});
test('human Excel text IDs and contractor CSV preview use only confirmed synthetic data',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const writes:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc.startsWith('pn2_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/projects');
 const decoded=await page.evaluate(async()=>{
  const url='/app.js',A=await import(url);
  const row={id:'REG-PRIVATE',projectId:'PROJECT-PRIVATE',sourceId:'000012',contract:'001/2569',title:'Synthetic',year:2569,funding:'DOH',workCode:'00123',start:'2026-10-01',end:'2026-10-07',duration:7,contractorId:'CTR-A',contractorRaw:'หจก.ทดสอบ',segments:[{highwaySectionId:'SEC-PRIVATE'}]};
  const s={contractors:[{id:'CTR-A',name:'ห้างหุ้นส่วนทดสอบ'}],supervisors:[],workTypes:[]};
  const file=A.registryXLSX(A.registryHumanRows(s,[row]),{columns:A.registryHumanColumns});
  const buffer=await file.arrayBuffer();
  const record=(await A.readG3Workbook(buffer)).records[0];
  return {record,data:new TextDecoder().decode(buffer)};
 });
 expect(decoded.record).toMatchObject({sourceId:'000012',workCode:'00123',contract:'001/2569',contractorRaw:'ห้างหุ้นส่วนทดสอบ',sourceProfile:'pn-human'});
 expect(decoded.data).not.toMatch(/REG-PRIVATE|PROJECT-PRIVATE|SEC-PRIVATE|CTR-A|workspace_id/);
 await page.locator('#app .file-menu>summary').filter({visible:true}).first().click();
 await page.locator('#app .file-submenu>summary').filter({hasText:'รูปแบบระบบ',visible:true}).first().click();
 await page.locator('[data-action="import-registry-csv"]').filter({visible:true}).first().click();
 const modal=page.locator('#modal[open]');
 const base={title:'Synthetic',year:2569,funding:'DOH',start:'2026-10-01',end:'2026-10-07',duration:7};
 const csv=registryCSV([{...base,contract:'010/2569',contractorRaw:'หจก.ทดสอบ'},{...base,contract:'011/2569',contractorRaw:'ยังไม่มีชื่อ'}],registryHumanColumns);
 await modal.locator('#registry-file').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await modal.locator('#load-registry-file').click();
 await expect(modal.locator('[data-contractor-choice="0"]')).toHaveValue('CTR-A');
 await expect(modal.locator('[data-contractor-choice="1"]')).toHaveValue('');
 await expect(modal.locator('[data-contractor-choice="1"] option').first()).toContainText('บันทึกเป็นชื่อรอตรวจ');
 await expect(modal.locator('[data-contractor-remember="1"]')).not.toBeChecked();
 expect(writes).toEqual([]);
});
