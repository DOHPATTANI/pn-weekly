import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const reportId='QA-R-DEVICE',projectId='QA-P-DEVICE';
const project={id:projectId,registryId:'QA-REG-DEVICE',contract:'QA-DEVICE/2569',title:'Synthetic draft',year:2569,funding:'DOH',start:'2026-10-01',end:'2027-03-31',duration:182,category:'UNCATEGORIZED',extensions:[],workCode:'31411',amount:10000};
const report={id:reportId,title:'Synthetic weekly warning',year:2569,funding:'DOH',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',locked:false,entries:{[projectId]:{plan:55,actual:25,weekly:5,note:'fixture',payment:'รอส่งมอบงาน',confirmed:false}}};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,years:[2569],projects:[project],contractRegistry:[{...project,projectId,id:'QA-REG-DEVICE',contractValue:10000}],contractors:[],reports:[report],loadedScope:{funding:'DOH',year:2569,reportId,previousEntries:{}},settings:{}}));
test.use({ serviceWorkers:'block' });

async function mockWarnings(page, cacheFailure:boolean, quick=false){
 const writes:string[]=[];
 await page.addInitScript(({failCache,quick})=>{
  localStorage.setItem('pn-weekly-filters',JSON.stringify({funding:'DOH',year:2569}));
  localStorage.setItem('pn-weekly-batch-mode',String(!quick));
  window['qaFailDraft']=true;
  const persist=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===(quick?'pn-weekly-quick-edits':'pn-weekly-pending-edits')&&window['qaFailDraft'])throw new DOMException('fixture quota failure','QuotaExceededError');
   return persist.call(this,k,v);
  };
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:async()=>{throw Error('private fixture service worker details 27.3.5');}}});
  window['qaCacheFailures']=0;
  if(failCache)Object.defineProperty(window,'indexedDB',{configurable:true,value:{open(){
   window['qaCacheFailures']++;
   throw new DOMException('fixture cache failure','SecurityError');
  }}});
 },{failCache:cacheFailure,quick});
 await page.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(['localhost','127.0.0.1'].includes(url.hostname))return request.method()==='GET'?route.continue():route.abort();
  if(!url.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(request.method()==='OPTIONS') return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'apikey,content-type,x-client-info'}});
  if(rpc==='pn2_load_screen')return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:null});
  if(!/^pn2_(load|list|search)/.test(rpc||''))writes.push(rpc||'unknown');
  return route.abort();
 });
 return writes;
}

test('Weekly does not show a persistent device-cache or raw offline installation banner',async({page})=>{
 const writes=await mockWarnings(page,true);
 await page.goto('/weekly');
 await expect(page.locator('.weekly-table')).toBeVisible();
 expect(await page.evaluate(()=>window['qaCacheFailures'])).toBeGreaterThan(0);
 await expect(page.locator('#sync-status')).toBeHidden();
 await expect(page.getByText(/บันทึกสำรองบนอุปกรณ์ไม่ได้|private fixture service worker details/)).toHaveCount(0);
 await expect(page.locator('#weekly-draft-risk')).toHaveCount(0);
 await page.goto('/projects');
 await expect(page.locator('.registry-table')).toBeVisible();
 expect(await page.evaluate(()=>window['qaCacheFailures'])).toBeGreaterThan(0);
 await expect(page.locator('#sync-status')).toHaveText(/ติดตั้งการเปิดเว็บออฟไลน์ไม่สำเร็จ/);
 await expect(page.getByText(/บันทึกสำรองบนอุปกรณ์ไม่ได้/)).toBeVisible();
 expect(writes).toEqual([]);
});

test('One dismissible notice per real Weekly draft-risk episode, without a save',async({page})=>{
 const writes=await mockWarnings(page,false);
 await page.goto('/weekly');
 const input=page.locator('.weekly-table input[data-entry=note]').first();
 const warning=page.locator('#weekly-draft-risk');
 await expect(input).toBeEditable();
 await expect(warning).toHaveCount(0);
 await input.fill('unsent fixture 1');
 await expect(warning.getByRole('alert')).toHaveText(/เก็บร่างบนอุปกรณ์นี้ไม่ได้.*ยังไม่ได้บันทึก/);
 await expect(page.locator('#sync-status')).toBeHidden();
 await warning.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
 await expect(warning).toBeHidden();
 await expect(input).toHaveValue('unsent fixture 1');
 await input.fill('unsent fixture 2');
 await expect(warning).toBeHidden();
 await page.evaluate(()=>{window['qaFailDraft']=false;});
 await input.fill('stored fixture');
 await expect(warning).toBeHidden();
 await page.evaluate(()=>{window['qaFailDraft']=true;});
 await input.fill('unsent again');
 await expect(warning).toBeVisible();
 expect(writes).toEqual([]);
});

test('Weekly warns for a new inline draft that cannot be kept on this device',async({page},info)=>{
 const writes=await mockWarnings(page,false,true);
 await page.goto('/weekly');
 const input=page.locator('.weekly-table input[data-entry=plan]').first();
 if(info.project.name==='mobile-390')await input.tap();else await input.press('F2');
 await expect(input).toBeEditable();
 await input.fill('61');await expect(page.locator('#weekly-draft-risk [role=alert]')).toContainText('เก็บร่างบนอุปกรณ์นี้ไม่ได้');
 expect(writes).toEqual([]);
 await input.press('Escape');await expect(page.locator('#weekly-draft-risk')).toBeHidden();
 expect(writes).toEqual([]);
});
