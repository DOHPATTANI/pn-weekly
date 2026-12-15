import {createHash} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,registryCSV,registryHumanColumns} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,years:[2569],projects:[],reports:[],settings:{},
 contractors:[{id:'CTR-A',name:'ห้างหุ้นส่วนทดสอบ',aliases:['หจก.ทดสอบ']},{id:'CTR-B',name:'ผู้รับจ้างอีกแห่ง'}]
}));
const origin='https://dohpattani.github.io', pagesBase=origin+'/pn-weekly/';
const assets={'app.js':'106ce53cedd07efea2d4f9ba9433d56163f0c6e0','projects-page.js':'5f7f618d514dcf948292349ba9a220f5c4d47beb','styles.css':'ab6fcfb9673a221664dbfe1710d3d06f48654aab'} as const;
function pinActualResponses(page:Page){
 const observed=new Map<string,Promise<string>>();
 page.on('response',r=>{
  const u=new URL(r.url()),name=u.pathname.split('/').at(-1)||'';
  if(u.origin!==origin||!u.pathname.startsWith('/pn-weekly/')||!Object.hasOwn(assets,name))return;
  observed.set(name,r.body().then(bytes=>createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')));
 });
 return async()=>{for(const [name,hash] of Object.entries(assets)){expect(observed.has(name),name).toBe(true);expect(await observed.get(name),name).toBe(hash);}};
}
test.use({serviceWorkers:'block'});
test('human Excel text IDs and contractor CSV preview use only confirmed synthetic data',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const pinned=pinActualResponses(page),writes:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(u.origin===origin&&u.pathname.startsWith('/pn-weekly/')&&route.request().method()==='GET')return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc.startsWith('pn2_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto(pagesBase+'projects');
 const decoded=await page.evaluate(async()=>{
  const url='/pn-weekly/app.js',A=await import(url);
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
 await expect(page.locator('[data-action="export-registry-xlsx"]').filter({visible:true})).toHaveText('ส่งออก Excel');
 await expect(page.locator('[data-action="export-registry-csv"]').filter({visible:true})).toHaveText('ส่งออก CSV');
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
 await pinned();
 expect(writes).toEqual([]);
});

for(const type of ['system','g3'] as const)test('uploads an actual '+type+' XLSX into registry preview without writes',async({page},info)=>{
 test.skip(!['desktop-reference','mobile-390'].includes(info.project.name));
 const pinned=pinActualResponses(page),writes:string[]=[];
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),rpc=u.pathname.split('/').at(-1)||'';
  if(u.origin===origin&&u.pathname.startsWith('/pn-weekly/')&&route.request().method()==='GET')return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc.startsWith('pn2_'))writes.push(rpc);
  return route.abort();
 });
 await page.goto(pagesBase+'projects');
 const payload=await page.evaluate(async type=>{
  const url='/pn-weekly/app.js',A=await import(url);
  const base={title:'Synthetic workbook',year:2569,funding:'DOH',start:'2026-10-01',end:'2026-10-07',duration:7};
  const rows=[{...base,sourceId:'000012',contract:'010/2569',workCode:'00123',contractorRaw:'หจก.ทดสอบ'},
   {...base,sourceId:'000013',contract:'011/2569',workCode:'00124',contractorRaw:'ชื่อใหม่จากสมุดงาน'}];
  const s={contractors:[],supervisors:[],workTypes:[]};
  const book=type==='system'
   ? A.registryXLSX(A.registryHumanRows(s,rows),{columns:A.registryHumanColumns})
   : A.registryXLSX(rows,{columns:A.plannetColumns,plannet:true,year:2569});
  return Array.from(new Uint8Array(await book.arrayBuffer()));
 },type);
 await page.locator('#app .file-menu>summary').filter({visible:true}).first().click();
 const submenu=type==='system'?'รูปแบบระบบ':'นำเข้าจากแหล่งภายนอก';
 await page.locator('#app .file-submenu>summary').filter({hasText:submenu,visible:true}).first().click();
 const action=type==='system'?'import-registry-csv':'convert-g3';
 await page.locator(`[data-action="${action}"]`).filter({visible:true}).first().click();
 const modal=page.locator('#modal[open]');
 await modal.locator('#registry-file').setInputFiles({
  name:`synthetic-${type}.xlsx`,mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(payload)
 });
 await modal.locator('#load-registry-file').click();
 const table=modal.locator('#registry-import-preview tbody');
 await expect(table.locator('tr')).toHaveCount(2);
 await expect(table.locator('tr').first()).toContainText('010/2569');
 await expect(table.locator('[data-contractor-choice="0"]')).toHaveValue('CTR-A');
 await expect(table.locator('[data-contractor-choice="0"] option:checked')).toHaveText('ห้างหุ้นส่วนทดสอบ');
 await expect(table.locator('tr').last()).toContainText('011/2569');
 await expect(table.locator('[data-contractor-choice="1"]')).toHaveValue('');
 await expect(table.locator('[data-contractor-choice="1"] option').first()).toContainText('บันทึกเป็นชื่อรอตรวจ');
 await expect(modal.locator('#commit-registry-import')).toBeVisible();
 await pinned();
 expect(writes).toEqual([]);
});
