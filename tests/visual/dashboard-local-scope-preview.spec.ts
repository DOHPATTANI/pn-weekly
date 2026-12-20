import {test,expect,type Page,type Locator} from '@playwright/test';
import {normalizeState,applyWorkCodeCatalog} from '../../app.js';
type Scope={funding:string;year:number};
const dto=(funding='DOH',year=2569,revision=11,years=[2568,2569])=>{
 const id='fixture-project-'+funding+year, report='fixture-report-'+funding+year, end=year===2568?'2025-07-14':'2026-07-13';
 const project={id,title:'QA '+funding,contract:id,year,funding,contractor:'QA',start:'2025-07-01',end,duration:14,category:'UNCATEGORIZED',extensions:[]};
 const ws=applyWorkCodeCatalog(normalizeState({version:1,revision,years,activeFunding:funding,projects:[project],contractRegistry:[],reports:[{id:report,title:'สัปดาห์ที่ 1',year,funding,end,start:end,locked:true,entries:{[id]:{actual:funding==='DOH'?40:80,plan:60,weekly:0,confirmed:false}},snapshots:{[id]:project}}]}));
 return {...ws,revision,loadedScope:{funding,year,reportId:report}};
};
test.use({serviceWorkers:'block'});
async function fixture(page:Page,body:(scope:Scope,host:string)=>Promise<unknown>,years?:number[]){
 const reads:Scope[]=[],unexpected:string[]=[],errors:string[]=[];
 let started=false;
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 page.on('pageerror',e=>errors.push(e.message));
 await page.context().route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_scope'||rpc==='pn2_load_screen'){
   if(!started)return route.fulfill({json:dto('DOH',2569,11,years)});
   const {requested_funding:funding,requested_year:year,requested_report:report}=route.request().postDataJSON();
   if(funding==='DOH'&&year===2569&&report==='fixture-report-DOH2569')return route.fulfill({json:dto('DOH',2569,11,years)});
   if(report!==null)unexpected.push('report');
   const scope={funding,year};
   reads.push(scope);return route.fulfill({json:await body(scope,url.hostname)});
  }
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  unexpected.push(rpc||'no RPC');return route.abort();
 });
 await page.goto('/');
 await expect(page.locator('.dash-executive-metrics')).toBeVisible({timeout:3500}).catch(e=>{throw Error(JSON.stringify({errors,unexpected})+e.message);});
 const preview=page.locator('#dashboard-browse'),status=preview.getByRole('status'),result=preview.locator('[data-dash-browse-results]');
 await preview.locator('summary').click();
 await expect(status).toContainText('ตามแถบหัว');
 started=true;
 const choose=async(kind:string,name:RegExp,press:(locator:Locator)=>Promise<void>)=>{
  await press(preview.locator('#dashboard-browse-'+kind+'-trigger'));
  await press(preview.locator('#dashboard-browse-'+kind+'-list').getByRole('option',{name}));
 };
 return {preview,status,result,choose,reads,unexpected,errors};
}
test('Dashboard browses an alternate year and funding without rewriting global controls or report actions',async({page,hasTouch})=>{
 const f=await fixture(page,async({year,funding})=>dto(funding,year));
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 expect(f.reads).toEqual([]);
 await f.choose('year',/^2568$/,press);
 await expect(f.result).toContainText('ปี 2568');
 await expect(f.result).toContainText('ผลสะสม 40%');
 await f.choose('funding',/^งบจังหวัด$/,press);
 await expect(f.result).toContainText('ผลสะสม 80%');
 await expect(f.result).toContainText('14/7/2568');
 await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
 await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
 await expect(f.result.getByRole('button')).toHaveCount(0);
 await expect(page.locator('#app .dash-executive-metrics')).toBeVisible();
 expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Dashboard All results stay separate, require every revision to agree, and cap concurrent reads',async({page,hasTouch})=>{
 const years=[2566,2567,2568,2569];
 let active=0,max=0,drift=false;
 const f=await fixture(page,async({year,funding})=>{
  active++;max=Math.max(active,max);await new Promise(resolve=>setTimeout(resolve,120));active--;
  return dto(funding,year,drift&&funding==='PROVINCE'?12:11,years);
 },years);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await f.choose('year',/^ทุกปีงบประมาณ$/,press);
 await expect(f.result.locator('.panel')).toHaveCount(4);
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.result.locator('.panel')).toHaveCount(8);
 await expect(f.status).toContainText('ไม่รวมเปอร์เซ็นต์');
 expect(max).toBe(2);
 drift=true;
 await f.choose('year',/^2568$/,press);
 await expect(f.status).toContainText('ตรวจข้อมูลครบทุกขอบเขตไม่ได้');
 await expect(f.result.locator('.panel')).toHaveCount(0);
 expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Dashboard very broad scope refuses without fetching and can narrow safely',async({page,hasTouch})=>{
 const years=[2561,2562,2563,2564,2565,2566,2567,2568,2569],f=await fixture(page,async({year,funding})=>dto(funding,year,11,years),years);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 await f.choose('year',/^ทุกปีงบประมาณ$/,press);
 await expect(f.status).toContainText('ไม่เกิน 8 ชุด');
 expect(f.reads).toEqual([]);
 await f.choose('funding',/^ทุกกลุ่มงบ$/,press);
 await expect(f.status).toContainText('18 ชุดข้อมูล');
 expect(f.reads).toEqual([]);
 await f.choose('year',/^2568$/,press);
 await expect(f.result.locator('.panel')).toHaveCount(2);
 expect(f.reads.length).toBe(2);expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
});
test('Dashboard never displays a superseded or mismatched receipt and does not fetch offline',async({page,hasTouch,context})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
 try{
  const f=await fixture(page,async({year,funding})=>{
   if(funding==='DOH'){await gate;return dto('DOH',year);}
   return dto(funding,year===2568?year:2568);
  });
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  await f.choose('year',/^2568$/,press);
  await expect.poll(()=>f.reads.length).toBe(1);
  await f.choose('funding',/^งบจังหวัด$/,press);
  await expect(f.result).toContainText('ผลสะสม 80%');
  const response=page.waitForResponse(r=>r.url().includes('pn2_load_screen')&&r.request().postDataJSON().requested_funding==='DOH');
  release();await (await response).finished();
  await expect(f.result).toContainText('ผลสะสม 80%');
  await context.setOffline(true);
  await f.choose('year',/^2569$/,press);
  await expect(f.status).toContainText('ต้องเชื่อมต่อ');
  await expect(f.result.locator('.panel')).toHaveCount(0);
  expect(f.reads.length).toBe(2);
  await context.setOffline(false);
  await f.choose('year',/^ตามแถบหัว$/,press);
  await expect(f.status).toContainText('ตรวจข้อมูลครบทุกขอบเขตไม่ได้');
  // Canonical reconnect may rebind the preview on a new verified workspace object.
  const previewReads=f.reads.filter(scope=>scope.funding!=='DOH'||scope.year!==2569);
  expect(previewReads.slice(0,2)).toEqual([{funding:'DOH',year:2568},{funding:'PROVINCE',year:2568}]);
  expect(previewReads.length).toBeGreaterThanOrEqual(3);
  expect(previewReads.slice(2).every(scope=>scope.funding==='PROVINCE'&&scope.year===2569)).toBe(true);
  await expect(f.result.locator('.panel')).toHaveCount(0);
  expect(f.unexpected).toEqual([]);expect(f.errors).toEqual([]);
 }finally{release();await context.setOffline(false);}
});

test('Dashboard drops cached and delayed prior-project previews at the same revision',async({page,hasTouch})=>{
 let release!:()=>void;const hold=new Promise<void>(resolve=>{release=resolve;});let oldHold=false,newPreviewReads=0;
 try{
  const f=await fixture(page,async({year,funding},host)=>{
   if(host==='preview-switch-test.supabase.co'){
    if(year===2568)newPreviewReads++;
    const newer=dto(funding,year);
    for(const r of newer.reports)for(const entry of Object.values(r.entries) as {actual:number}[])entry.actual=71;
    return newer;
   }
   if(oldHold&&funding==='DOH'&&year===2568)await hold;
   return dto(funding,year);
  });
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  await f.choose('year',/^2568$/,press);
  await expect(f.result).toContainText('40%');
  await f.choose('funding',/^งบจังหวัด$/,press);
  await expect(f.result).toContainText('80%');
  oldHold=true;
  await f.choose('funding',/^(กรมทางหลวง|งบกรม)$/,press);
  await expect.poll(()=>f.reads.length).toBe(3);
  await page.evaluate(async()=>{const path=document.querySelector<HTMLScriptElement>('script[src*="app.js"]')!.src;const {cloud}=await import(path);cloud.setConfig('https://preview-switch-test.supabase.co','sb_publishable_synthetic_preview');});
  await expect(f.status).toContainText('เปลี่ยนแหล่งข้อมูล');
  await expect(f.result.locator('.panel')).toHaveCount(0);
  // Perform an actual header scope refresh in the new connection before allowing previews.
  await page.locator('#institutional-scope #funding-select').evaluate((el:HTMLSelectElement)=>{el.value='PROVINCE';el.dispatchEvent(new Event('change',{bubbles:true}));});
  await expect.poll(()=>newPreviewReads).toBe(1);
  await expect(f.result).toContainText('71%');
  release();
  await expect(f.result).not.toContainText('40%');
  await expect(f.result).not.toContainText('80%');
  expect(f.errors).toEqual([]);
 }finally{release();}
});

test('first visits cannot borrow the old workspace, but recover after a successful scope refresh',async({page,hasTouch})=>{
 const transition=(route:string)=>page.evaluate(path=>{history.pushState(null,'',path);window.dispatchEvent(new PopStateEvent('popstate'));},route);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 let ready=false,failRefresh=true,newReads=0,failedRefresh=0;const unexpected:string[]=[];
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 await page.context().route('**/*',route=>{
  const rpc=new URL(route.request().url());
  if(rpc.hostname==='127.0.0.1')return route.continue();
  if(!rpc.hostname.endsWith('.supabase.co'))return route.abort();
  const name=rpc.pathname.split('/').at(-1);
  if(name==='pn2_load_branding')return route.fulfill({json:{}});
  if(name==='pn2_load_scope'||name==='pn2_load_screen'){
   const {requested_year:year,requested_funding:funding}=route.request().postDataJSON();
   if(rpc.hostname==='preview-switch-test.supabase.co'){
    if(funding==='PROVINCE'&&year===2569&&failRefresh){failedRefresh++;return route.fulfill({status:500,json:{message:'synthetic workspace refresh failure'}});}
    if(year===2568)newReads++;
    return route.fulfill({json:dto(funding,year)});
   }
   return route.fulfill({json:dto()});
  }
  if(name==='pn2_load_p301_export'){newReads++;return route.fulfill({json:{}});}
  if(ready)unexpected.push(name||'no endpoint');return route.abort();
 });
 await page.goto('/settings');
 await expect(page.locator('#app #settings-form')).toBeVisible();
 await page.evaluate(async()=>{const path=document.querySelector<HTMLScriptElement>('script[src*="app.js"]')!.src;const {cloud}=await import(path);cloud.setConfig('https://preview-switch-test.supabase.co','sb_publishable_synthetic_preview');});
 ready=true;
 await transition('/dashboard');
 const dash=page.locator('#dashboard-browse');
 await press(dash.locator('summary'));
 const year=async(prefix:string,container:Locator)=>{await press(container.locator('#'+prefix+'-year-trigger'));await press(container.locator('#'+prefix+'-year-list').getByRole('option',{name:/^2568$/}));};
 await year('dashboard-browse',dash);
 await expect(dash.getByRole('status')).toContainText('ยังไม่ยืนยันข้อมูลของแหล่งนี้');
 const refresh=()=>page.locator('#institutional-scope #funding-select').evaluate((el:HTMLSelectElement)=>{el.value='PROVINCE';el.dispatchEvent(new Event('change',{bubbles:true}));});
 await refresh();
 await expect.poll(()=>failedRefresh).toBeGreaterThan(0);
 await expect(page.locator('#operation-feedback')).toContainText('synthetic workspace refresh failure');
 // Dismiss the unrelated app-wide synthetic error overlay before checking first visits.
 await page.locator('#operation-feedback').evaluate((el:HTMLElement)=>el.hidePopover());
 await expect(dash.getByRole('status')).toContainText('ยังไม่ยืนยันข้อมูลของแหล่งนี้');
 await transition('/projects');
 const registry=page.locator('#registry-browse');
 await press(registry.locator('summary'));await year('registry-browse',registry);
 await expect(registry.getByRole('status')).toContainText('ยังไม่ยืนยันข้อมูลของแหล่งนี้');
 await transition('/p301');
 const p301=page.locator('#p301-scope-preview');
 await press(p301.locator('summary'));await year('p301-preview',p301);
 await expect(p301.getByRole('status')).toContainText('ยังไม่ยืนยันข้อมูลของแหล่งนี้');
 expect(newReads).toBe(0);
 await transition('/dashboard');
 failRefresh=false;
 await refresh();
 await expect(dash.locator('[data-dash-browse-results]')).toContainText('ปี 2568');
 expect(newReads).toBe(1);
 expect(unexpected).toEqual([]);
});
