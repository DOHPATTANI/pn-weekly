import {test,expect,type Page,type Locator} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';
type Scope={funding:string;year:number};
const dto=({funding,year}:Scope,revision=11,years=[2568,2569],count=1)=>{
 const contractRegistry=Array.from({length:count},(_,i)=>({id:'QA-'+funding+'-'+year+'-'+i,contract:'QA-'+funding+'-'+year+'-'+i,title:'งานทดสอบ '+i,year,funding,start:'2025-07-01',end:'2025-07-14',duration:14,...(i===29?{deletedAt:'2026-01-01'}:{})}));
 return {...applyWorkCodeCatalog(normalizeState({version:1,revision,years,funding,projects:[],reports:[],contractRegistry})),revision,loadedScope:{year,funding,reportId:null}};
};
test.use({serviceWorkers:'block'});
async function fixture(page:Page,body:(scope:Scope,host:string)=>Promise<unknown>,years?:number[]){
 const reads:Scope[]=[],unexpected:string[]=[],errors:string[]=[];
 let ready=false;
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 page.on('pageerror',e=>errors.push(e.message));
 await page.context().route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_scope'||rpc==='pn2_load_screen'){
   if(!ready)return route.fulfill({json:dto({year:2569,funding:'DOH'},11,years)});
   const {requested_funding:funding,requested_year:year,requested_report:report}=route.request().postDataJSON();
   if(report!==null)unexpected.push('report');
   const scope={funding,year};reads.push(scope);return route.fulfill({json:await body(scope,url.hostname)});
  }
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  unexpected.push(rpc||'no RPC');return route.abort();
 });
 await page.goto('/projects');
 const preview=page.locator('#registry-browse'),status=preview.getByRole('status'),table=preview.getByRole('table',{name:'ทะเบียนสัญญาแบบดูอย่างเดียว'});
 await preview.locator('summary').click();
 await expect(status).toContainText('ตามแถบหัว');
 ready=true;
 const choose=async(kind:string,name:RegExp,press:(locator:Locator)=>Promise<void>)=>{
  await press(preview.locator('#registry-browse-'+kind+'-trigger'));
  await press(preview.locator('#registry-browse-'+kind+'-list').getByRole('option',{name}));
 };
 return {preview,status,table,choose,reads,unexpected,errors};
}
test('Registry paginates true alternate records without operational actions, including mobile details',async({page,hasTouch})=>{
 const f=await fixture(page,async scope=>dto(scope,11,undefined,31));
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 expect(f.reads).toEqual([]);
 await f.choose('year',/^2568$/,press);
 await expect(f.table).toContainText('QA-DOH-2568-0');
 await f.choose('funding',/^งบจังหวัด$/,press);
 await expect(f.table).toContainText('QA-PROVINCE-2568-0');
 await expect(f.table.locator('tbody tr')).toHaveCount(25);
 await expect(f.table.getByRole('button')).toHaveCount(0);
 await expect(f.table.getByRole('link')).toHaveCount(0);
 await press(f.preview.getByRole('button',{name:'หน้าถัดไป'}));
 await expect(f.table.locator('tbody tr')).toHaveCount(5);
 await expect(f.table).toContainText('QA-PROVINCE-2568-30');
 await expect(f.table).not.toContainText('QA-PROVINCE-2568-29');
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await expect(page.locator('.registry-panel-shell table')).toContainText('QA-DOH-2569');
 await expect(page.locator('.registry-panel-shell table')).not.toContainText('QA-PROVINCE');
 expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Registry All combines exact eligible lists only when every scope shares a revision',async({page,hasTouch})=>{
 const years=[2566,2567,2568,2569];
 let active=0,max=0,drift=false;
 const f=await fixture(page,async scope=>{active++;max=Math.max(active,max);await new Promise(r=>setTimeout(r,150));active--;return dto(scope,drift&&scope.funding==='PROVINCE'?12:11,years);},years);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await f.choose('year',/^ทุกปีงบประมาณ$/,press);
 await expect(f.table.locator('tbody tr')).toHaveCount(4);
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.table.locator('tbody tr')).toHaveCount(8);
 expect(max).toBe(2);
 drift=true;
 await f.choose('year',/^2568$/,press);
 await expect(f.status).toContainText('ตรวจข้อมูลครบทุกขอบเขตไม่ได้');
 await expect(f.table).toHaveCount(0);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Registry asks to narrow very broad selections without issuing reads',async({page,hasTouch})=>{
 const years=[2561,2562,2563,2564,2565,2566,2567,2568,2569],f=await fixture(page,async scope=>dto(scope,11,years),years);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await f.choose('year',/^ทุกปีงบประมาณ$/,press);
 await expect(f.status).toContainText('ไม่เกิน 8 ชุด');
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.status).toContainText('18 ชุดข้อมูล');
 expect(f.reads).toEqual([]);
 await f.choose('year',/^2568$/,press);
 await expect(f.table.locator('tbody tr')).toHaveCount(2);
 expect(f.reads.length).toBe(2);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Registry rejects stale results, wrong scope rows and offline preview reads',async({page,hasTouch})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
 try{
  const f=await fixture(page,async scope=>{
   if(scope.funding==='DOH'){await gate;return dto(scope);}
   const result=dto(scope);
   if(scope.year===2569)result.contractRegistry[0].year=2568;
   return result;
  });
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  await f.choose('year',/^2568$/,press);
  await expect.poll(()=>f.reads.length).toBe(1);
  await f.choose('funding',/^งบจังหวัด$/,press);
  await expect(f.table).toContainText('QA-PROVINCE-2568');
  const response=page.waitForResponse(r=>r.url().includes('pn2_load_screen')&&r.request().postDataJSON().requested_funding==='DOH');
  release();await (await response).finished();
  await expect(f.table).not.toContainText('QA-DOH');
  await page.evaluate(()=>Object.defineProperty(navigator,'onLine',{configurable:true,value:false}));
  await f.choose('year',/^2569$/,press);
  await expect(f.status).toContainText('ต้องเชื่อมต่อ');
  await expect(f.table).toHaveCount(0);
  expect(f.reads.length).toBe(2);
  await page.evaluate(()=>Reflect.deleteProperty(navigator,'onLine'));
  await f.choose('year',/^ตามแถบหัว$/,press);
  await expect(f.status).toContainText('ตรวจข้อมูลครบทุกขอบเขตไม่ได้');
  await expect(f.table).toHaveCount(0);
  expect(f.reads.length).toBe(3);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
 }finally{release();}
});

test('Registry drops cached and delayed prior-project previews at the same revision',async({page,hasTouch})=>{
 let release!:()=>void;const hold=new Promise<void>(resolve=>{release=resolve;});let oldHold=false,newPreviewReads=0;
 try{
  const f=await fixture(page,async(scope,host)=>{
   if(host==='preview-switch-test.supabase.co'){
    if(scope.year===2568)newPreviewReads++;
    const newer=dto(scope);newer.contractRegistry.forEach(row=>{row.title='QA-new-project';});return newer;
   }
   if(oldHold&&scope.funding==='DOH'&&scope.year===2568)await hold;
   return dto(scope);
  });
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  await f.choose('year',/^2568$/,press);
  await expect(f.table).toContainText('งานทดสอบ');
  await f.choose('funding',/^งบจังหวัด$/,press);
  await expect(f.table).toContainText('QA-PROVINCE');
  oldHold=true;await f.choose('funding',/^(กรมทางหลวง|งบกรม)$/,press);
  await expect.poll(()=>f.reads.length).toBe(3);
  await page.evaluate(async()=>{const path=document.querySelector<HTMLScriptElement>('script[src*="app.js"]')!.src;const {cloud}=await import(path);cloud.setConfig('https://preview-switch-test.supabase.co','sb_publishable_synthetic_preview');});
  await expect(f.status).toContainText('เปลี่ยนแหล่งข้อมูล');
  await expect(f.table).toHaveCount(0);
  // Perform an actual header scope refresh in the new connection before allowing previews.
  await page.locator('#institutional-scope #funding-select').evaluate((el:HTMLSelectElement)=>{el.value='PROVINCE';el.dispatchEvent(new Event('change',{bubbles:true}));});
  await expect.poll(()=>newPreviewReads).toBe(1);
  await expect(f.table).toContainText('QA-new-project');
  release();
  await expect(f.table).not.toContainText('งานทดสอบ');
  expect(f.errors).toEqual([]);
 }finally{release();}
});
