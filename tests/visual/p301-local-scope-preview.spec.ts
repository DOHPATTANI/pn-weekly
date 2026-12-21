import {test,expect,type Page,type Locator} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';
const record=(funding:string,year:number)=>({id:'QA-'+funding+'-'+year,contract:'QA-'+funding+'-'+year,title:'รายการทดสอบ '+year,funding,year});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:11,years:[2568,2569],projects:[],reports:[],contractRegistry:[record('DOH',2569)]}));
test.use({serviceWorkers:'block'});
async function fixture(page:Page,body:(group:string)=>Promise<unknown>,extraGroups:string[]=[]){
 const reads:string[]=[],unexpected:string[]=[],errors:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 page.on('pageerror',e=>errors.push(e.message));
 await page.context().route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_scope'||rpc==='pn2_load_screen')return route.fulfill({json:{...workspace,loadedScope:{funding:'DOH',year:2569,reportId:null},fundingSources:[...workspace.fundingSources,...extraGroups.map(id=>({id,name:id}))]}});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_load_p301_export'){
   const {requested_funding:group}=route.request().postDataJSON();reads.push(group);
   return route.fulfill({json:await body(group)});
  }
  unexpected.push(rpc||'no RPC');return route.abort();
 });
 await page.goto('/p301');
 const preview=page.locator('#p301-scope-preview'),status=preview.getByRole('status'),table=preview.getByRole('table',{name:'ทะเบียน พ.3-01 แบบดูอย่างเดียว'});
 await preview.locator('summary').click();
 const choose=async(kind:string,name:RegExp,press:(locator:Locator)=>Promise<void>)=>{
  await press(preview.locator('#p301-preview-'+kind+'-trigger'));
  await press(preview.locator('#p301-preview-'+kind+'-list').getByRole('option',{name}));
 };
 return {preview,status,table,choose,reads,unexpected,errors};
}
const dto=(group:string)=>({revision:11,activeFunding:group,settings:{p301:{}},contractRegistry:[record(group,2568),record(group,2569)],contractors:[],workCodes:[]});
test('P.3-01 local scope follows the header, then checks independent alternate reads without changing canonical controls',async({page,hasTouch})=>{
 let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve;});
 try {
  const f=await fixture(page,async group=>{if(group==='DOH')await wait;return dto(group);});
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  await expect(f.table).toContainText('QA-DOH-2569');expect(f.reads).toEqual([]);
  await f.choose('year',/^2568$/,press);await expect.poll(()=>f.reads).toEqual(['DOH']);
  await f.choose('funding',/^งบจังหวัด$/,press);await expect(f.table).toContainText('QA-PROVINCE-2568');
  expect(f.reads).toEqual(['DOH','PROVINCE']);
  const first=page.waitForResponse(r=>r.url().includes('pn2_load_p301_export')&&r.request().postDataJSON().requested_funding==='DOH');
  release();await (await first).finished();
  await expect(f.table).toContainText('QA-PROVINCE-2568');
  await f.choose('year',/^ทุกปีงบประมาณ$/,press);
  await expect(f.table).toContainText('QA-PROVINCE-2569');await expect(f.table).toContainText('QA-PROVINCE-2568');
  expect(f.reads).toEqual(['DOH','PROVINCE']);
  await expect(f.table.getByRole('button')).toHaveCount(0);
  await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
  await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
  await expect(page.locator('.p301-register table')).toContainText('QA-DOH-2569');
  await expect(page.locator('.p301-register table')).not.toContainText('QA-PROVINCE');
  await expect(f.preview.locator('select[name=p301PreviewFunding] option').filter({hasText:'ทุกกลุ่มงบ'})).toHaveCount(1);
  expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
 }finally{release();}
});
test('P.3-01 refuses mismatched funding rather than showing misleading results',async({page,hasTouch})=>{
 const f=await fixture(page,async()=>dto('DOH'));
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await expect(f.table).toBeVisible();
 await f.choose('funding',/^งบจังหวัด$/,press);
 await expect(f.status).toHaveText('ตรวจข้อมูลสำหรับขอบเขตนี้ไม่ได้');
 await expect(f.table).toHaveCount(0);
 await expect(f.preview.getByRole('button',{name:'ลองโหลดอีกครั้ง'})).toBeVisible();
 expect(f.reads).toEqual(['PROVINCE']);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});

test('all funding stays off by default and waits for every group at matching revision, never over two in flight',async({page,hasTouch})=>{
 let release!:()=>void;const first=new Promise<void>(resolve=>{release=resolve;});
 let active=0,maxActive=0;
 const f=await fixture(page,async group=>{
  active++;maxActive=Math.max(maxActive,active);
  if(group==='DOH'||group==='PROVINCE')await first;
  const result=dto(group);
  active--;
  return {...result,workCodes:[{id:'QA-catalog',name:'QA-catalog',recognitionType:group==='F3'?'expense':'asset'}],
   contractRegistry:[...result.contractRegistry,...(group==='F4'?Array.from({length:24},(_,i)=>({...record(group,2568),id:'extra-'+i,contract:'QA-extra-'+i})):[])].map(r=>({...r,workCodeId:'QA-catalog'}))};
 },['F3','F4']);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 try{
  await expect(f.table).toContainText('QA-DOH-2569');expect(f.reads).toEqual([]);
  await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
  await expect.poll(()=>f.reads.slice().sort()).toEqual(['DOH','PROVINCE']);
  await expect(f.table).toHaveCount(0);
  release();
  await expect(f.status).toHaveText(/2569.*ทุกกลุ่มงบ.*4 รายการ/);
  await expect(f.table.getByRole('row').filter({hasText:'QA-F3-2569'})).toContainText('รับรู้เป็นค่าใช้จ่าย');
  await expect(f.table.getByRole('row').filter({hasText:'QA-F4-2569'})).toContainText('รอตรวจข้อมูล');
  expect(maxActive).toBeLessThanOrEqual(2);
  await f.choose('year',/^ทุกปีงบประมาณ$/,press);
  await expect(f.status).toHaveText(/ทุกปีงบประมาณ.*ทุกกลุ่มงบ.*32 รายการ/);
  await expect(f.table.locator('tbody tr')).toHaveCount(25);
  await press(f.preview.getByRole('button',{name:'ถัดไป',exact:true}));
  await expect(f.preview).toContainText('หน้า 2 / 2');
  await expect(f.table.locator('tbody tr')).toHaveCount(7);
  expect(f.reads.slice().sort()).toEqual(['DOH','F3','F4','PROVINCE']);expect(f.unexpected).toEqual([]);
  await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
  await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 }finally{release();}
});
for(const mode of ['mixed','uniform-newer'])test('all funding refuses '+mode+' snapshots without partial totals',async({page,hasTouch})=>{
 const f=await fixture(page,async group=>({...dto(group),revision:mode==='uniform-newer'||group==='PROVINCE'?12:11}));
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await expect(f.table).toBeVisible();
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.status).toHaveText(/ยังยืนยันข้อมูลครบทุกกลุ่มงบไม่ได้/);
 await expect(f.table).toHaveCount(0);
 expect(f.reads.slice().sort()).toEqual(['DOH','PROVINCE']);expect(f.unexpected).toEqual([]);
});
test('all funding beyond the group cap stays read-only with no requests',async({page,hasTouch})=>{
 const f=await fixture(page,async group=>dto(group),['F3','F4','F5']);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await expect(f.table).toBeVisible();
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.status).toHaveText(/กรุณาเลือกทีละกลุ่ม/);
 await expect(f.table).toHaveCount(0);
 expect(f.reads).toEqual([]);expect(f.unexpected).toEqual([]);
});

test('changing choice mid-read cannot exceed two preview reads or install a superseded aggregate',async({page,hasTouch})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
 let active=0,maximum=0;
 const f=await fixture(page,async group=>{active++;maximum=Math.max(maximum,active);if(group!=='F3')await gate;active--;return dto(group);},['F3','F4']);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 try{
  await expect(f.table).toBeVisible();
  await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
  await expect.poll(()=>f.reads).toHaveLength(2);
  await f.choose('funding',/^F3$/,press);
  await expect(f.status).toHaveText('กำลังโหลดข้อมูลสำหรับดูอย่างเดียว…');
  expect(f.reads).toHaveLength(2);
  release();
  await expect(f.table).toContainText('QA-F3-2569');
  await expect(f.table).not.toContainText('QA-DOH');
  expect(f.reads.slice().sort()).toEqual(['DOH','F3','PROVINCE']);
  expect(maximum).toBeLessThanOrEqual(2);expect(f.unexpected).toEqual([]);
 }finally{release();}
});

test('P.3-01 advanced business choices search and clear without changing native scope',async({page,hasTouch})=>{
 const f=await fixture(page,async group=>dto(group));
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 const menu=page.locator('.p301-table-tools .advanced-filter-menu');
 await press(menu.locator('summary'));
 for(const key of ['budget','workType','workCode','route','contractor','personnel']){
  await expect(menu.locator('#p301-advanced-'+key+'-trigger')).toBeVisible();
  await expect(menu.locator('[data-advanced-filter="'+key+'"]')).toBeHidden();
 }
 const trigger=menu.locator('#p301-advanced-budget-trigger');
 const search=menu.locator('#p301-advanced-budget-search');
 const popup=menu.locator('#p301-advanced-budget-popup');
 const list=menu.locator('#p301-advanced-budget-list');
 const native=menu.locator('[data-advanced-filter=budget]');
 await press(trigger);
 await search.fill('ไม่พบแน่นอน');
 await expect(list.getByRole('option')).toHaveCount(0);
 await press(popup.getByRole('button',{name:'ล้างคำค้น'}));
 await expect(list.getByRole('option')).toContainText(['ทั้งหมด','ยังไม่ระบุ']);
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 await expect(native).toHaveValue('');
 await press(trigger);
 await search.fill('ระบุ');
 await press(list.getByRole('option',{name:'ยังไม่ระบุ'}));
 await expect(native).toHaveValue('ยังไม่ระบุ');
 await expect(trigger).toBeFocused();
 await expect(menu.locator('[data-clear-advanced=budget]')).toBeVisible();
 await press(menu.locator('[data-clear-advanced=all]'));
 await expect(menu.locator('summary')).toBeFocused();
 await expect(native).toHaveValue('');
 const header=page.locator('#institutional-scope');
 await expect(header.locator('select#year')).toBeVisible();
 await expect(header.locator('select#year')).toHaveValue('2569');
 await expect(header.locator('select#funding-select')).toBeVisible();
 await expect(header.locator('select#funding-select')).toHaveValue('DOH');
 await expect(f.table).toContainText('QA-DOH-2569');
 expect(f.reads).toEqual([]);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
