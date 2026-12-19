import { expect, test, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const reportId='QA-BRAND-R', projectId='QA-BRAND-P';
const project={id:projectId,registryId:'QA-BRAND-RG',contract:'QA-BRAND/2569',title:'Synthetic branding case',year:2569,funding:'DOH',start:'2026-10-01',end:'2027-03-31',duration:182,category:'UNCATEGORIZED',extensions:[],workCode:'31411',amount:10000};
const report={id:reportId,title:'Synthetic report',year:2569,funding:'DOH',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:false,entries:{[projectId]:{plan:55,actual:25,weekly:5,note:'fixture',payment:'',confirmed:false}}};
const fixture=applyWorkCodeCatalog(normalizeState({version:1,revision:2,years:[2569],projects:[project],contractRegistry:[{...project,projectId,id:'QA-BRAND-RG',contractValue:10000}],contractors:[],reports:[report],loadedScope:{funding:'DOH',year:2569,reportId,previousEntries:{}},settings:{}}));
const logo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9QAAAAASUVORK5CYII=';
test.use({serviceWorkers:'block'});

async function mockBranding(page:Page,{stale=false,holdScreen=false,allowExportActivity=false}={}){
 const workspace=structuredClone(fixture), calls:string[]=[],writes:string[]=[];
 workspace.referenceDeferred=true;
 delete workspace.settings.logo;
 if(stale)delete workspace.settings.workCodeCatalog;
 let releaseLogo:()=>void=()=>{};
 const responseGate=new Promise<void>(resolve=>{releaseLogo=resolve;});
 let releaseScreen:()=>void=()=>{};
 const screenGate=holdScreen?new Promise<void>(resolve=>{releaseScreen=resolve;}):null;
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({funding:'DOH',year:2569})));
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return request.method()==='GET'?route.continue():route.abort();
  if(!url.hostname.endsWith('.supabase.co')||!url.pathname.startsWith('/rest/v1/rpc/'))return route.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(request.method()!=='POST')return route.abort();
  calls.push(rpc);
  if(rpc==='pn2_load_screen'){if(screenGate)await screenGate;return route.fulfill({json:workspace,headers});}
  if(rpc==='pn2_load_branding'){
   if(stale)return route.fulfill({status:500,json:{message:'fixture branding unavailable'},headers});
   await responseGate;
   return route.fulfill({json:{logo,hash:'branding-fixture'},headers});
  }
  if(rpc==='pn2_record_activity'&&allowExportActivity){
   const payload=request.postDataJSON();
   expect(JSON.stringify(payload)).toContain('ส่งออก');
   return route.fulfill({json:{id:'QA-BRAND-ACTIVITY',changes:[]},headers});
  }
  if(!/^pn2_(load|list|search)/.test(rpc))writes.push(rpc);
  return route.abort();
 });
 return {releaseLogo,releaseScreen,calls,writes};
}

test('Settings waits for the same deferred logo without delaying the Registry table',async({page})=>{
 const mock=await mockBranding(page);
 try{
  await page.goto('/projects');
  const row=page.locator('.registry-table').getByRole('row',{name:'ดูสัญญา '+project.contract});
  await expect(row).toBeVisible();
  await expect(row).toContainText(project.title);
  await expect.poll(()=>mock.calls).toEqual(['pn2_load_screen','pn2_load_branding']);
  await expect(page.locator('.brand .logo img')).toHaveCount(0);
  await page.locator('#app-sidebar [data-view=settings]').click();
  await expect(page.locator('#settings-form')).toHaveCount(0);
  mock.releaseLogo();
  const form=page.locator('#settings-form');
  await expect(form.locator('.settings-logo-preview')).toHaveAttribute('src',logo);
  await expect(form.getByRole('checkbox',{name:'ลบโลโก้'})).toBeVisible();
  await expect(page).toHaveTitle(/^ตั้งค่าระบบ/);
  expect(mock.calls).toEqual(['pn2_load_screen','pn2_load_branding']);
  expect(mock.writes).toEqual([]);
 }finally{mock.releaseLogo();}
});

test('stale Weekly catalog and branding failure never trigger an automatic write',async({page})=>{
 const mock=await mockBranding(page,{stale:true});
 await page.goto('/weekly');
 await expect(page.locator('#app')).toHaveAttribute('data-screen','weekly');
 await expect(page.locator('#sidebar-connection-state')).toHaveText(/ข้อมูลบนอุปกรณ์/);
 expect(mock.calls).toEqual(['pn2_load_screen','pn2_load_branding']);
 expect(mock.writes).toEqual([]);
});


test('Startup Back into Settings waits for branding before displaying logo controls',async({page})=>{
 const mock=await mockBranding(page,{holdScreen:true});
 await page.addInitScript(()=>{
  if(location.pathname!=='/projects')return;
  history.replaceState(null,'','/settings');
  history.pushState(null,'','/projects');
 });
 try{
  await page.goto('/projects');
  await expect.poll(()=>mock.calls).toEqual(['pn2_load_screen']);
  await page.evaluate(()=>history.back());
  await page.waitForURL('**/settings');
  mock.releaseScreen();
  await expect.poll(()=>mock.calls).toEqual(['pn2_load_screen','pn2_load_branding']);
  mock.releaseLogo();
  const form=page.locator('#settings-form');
  await expect(form.locator('.settings-logo-preview')).toHaveAttribute('src',logo);
  await expect(form.getByRole('checkbox',{name:'ลบโลโก้'})).toBeVisible();
  expect(mock.calls).toEqual(['pn2_load_screen','pn2_load_branding']);
  expect(mock.writes).toEqual([]);
 }finally{mock.releaseScreen();mock.releaseLogo();}
});

test('Activity-only cache retains the unloaded brand through an offline reopen after synthetic export',async({page})=>{
 const mock=await mockBranding(page,{allowExportActivity:true});
 try{
  await page.goto('/projects');
  await expect(page.locator('.registry-table').getByRole('row',{name:'ดูสัญญา '+project.contract})).toBeVisible();
  const menu=page.locator('#app .file-menu').first();
  await menu.locator(':scope > summary').click();
  await menu.locator('.file-submenu > summary').filter({hasText:'รูปแบบระบบ'}).click();
  const downloadPromise=page.waitForEvent('download');
  await menu.locator('[data-action=export-registry-csv]').click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  await download.cancel();
  await expect.poll(()=>mock.calls).toEqual(['pn2_load_screen','pn2_load_branding','pn2_record_activity']);
  await expect.poll(()=>page.evaluate(async ()=>{
   const db=await new Promise<IDBDatabase>((resolve,reject)=>{const q=indexedDB.open('pn-weekly',1);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
   try{return await new Promise<number>((resolve,reject)=>{const r=db.transaction('data').objectStore('data').get('outbox');r.onsuccess=()=>resolve(r.result?.length??0);r.onerror=()=>reject(r.error);});}
   finally{db.close();}
  })).toBe(0);
  mock.releaseLogo();
  await expect(page.locator('.brand .logo img')).toHaveAttribute('src',logo);
  await page.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}));
  await page.reload();
  await expect(page.locator('.registry-table').getByRole('row',{name:'ดูสัญญา '+project.contract})).toBeVisible();
  await expect(page.locator('.brand .logo img')).toHaveAttribute('src',logo);
  expect(mock.calls).toEqual(['pn2_load_screen','pn2_load_branding','pn2_record_activity']);
  expect(mock.writes).toEqual([]);
 }finally{mock.releaseLogo();}
});
