import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState,validateLoadedWorkspace} from '../../app.js';

test.use({serviceWorkers:'block'});
const active='QA-VEIL-CURRENT', archive='QA-VEIL-ARCHIVE', pid='QA-VEIL-P', rid='QA-VEIL-C';
function workspace({reportId=active,complete=false,requiredBranding=false}={}){
 const p={id:pid,registryId:rid,projectId:pid,contract:'QA-VEIL/2569',title:'Synthetic scope row',year:2569,funding:'DOH',start:'2026-06-01',end:'2027-06-01',duration:365,category:'UNCATEGORIZED',extensions:[],amount:1000};
 const open={id:active,title:'สัปดาห์ที่ 2',year:2569,funding:'DOH',locked:false,start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',entries:{[pid]:{confirmed:false,plan:42,actual:12,weekly:2,note:'',payment:'รอส่งมอบงาน'}}};
 const closed={...open,id:archive,title:'สัปดาห์ที่ 1',start:'2026-11-17',end:'2026-11-23',reference:'2026-11-23',locked:true,snapshots:{[pid]:p}};
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:2,years:[2569],projects:[p],contractRegistry:[{...p,id:rid}],contractors:[],reports:[open,closed],loadedScope:{year:2569,funding:'DOH',reportId,previousEntries:{}},settings:{}}));
 validateLoadedWorkspace(data);
 const old=data.reports.find(r=>r.id===archive),detail=structuredClone(old);
 detail.snapshots[pid].registryId=rid;data.contractRegistry[0].projectId=pid;
 if(!complete){old._unloaded=true;if(requiredBranding){old.snapshots={};delete old._unloaded;}}
 if(requiredBranding)data.referenceDeferred=true;
 return {data,detail};
}
function gate(){let release!:()=>void;const pending=new Promise<void>(r=>{release=r});return {pending,release};}
async function setup(page:Page,{complete=false,coldArchive=false}={}){
 const requests:string[]=[],writes:string[]=[],waits=new Map<string,{pending:Promise<void>,error:boolean;release:()=>void}>();
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({funding:'DOH',year:2569})));
 await page.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),rpc=u.pathname.split('/').at(-1)!;
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.method()==='GET'?route.continue():route.abort();
  if(!u.hostname.endsWith('.supabase.co')||!u.pathname.startsWith('/rest/v1/rpc/'))return route.abort();
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST'};
  if(r.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(r.method()!=='POST')return route.abort();
  if(r.headers()['x-client-info'])return route.fulfill({json:{},headers});
  requests.push(rpc);
  if(!rpc.startsWith('pn2_load_')){writes.push(rpc);return route.abort();}
  const held=waits.get(rpc);
  if(held){await held.pending;if(held.error)return route.fulfill({status:409,headers,json:{message:'ข้อมูลทดสอบไม่พร้อม'}});}
  if(rpc==='pn2_load_screen')return route.fulfill({headers,json:workspace({complete,reportId:coldArchive?archive:r.postDataJSON().requested_report||active,requiredBranding:coldArchive}).data});
  if(rpc==='pn2_load_report_detail')return route.fulfill({headers,json:{revision:2,previousEntries:{},report:workspace().detail}});
  if(rpc==='pn2_load_branding')return route.fulfill({headers,json:{}});
  return route.abort();
 });
 return {requests,writes,hold:(name:string,error=false)=>{const g=gate();waits.set(name,{...g,error});return g.release;},releaseAll:()=>waits.forEach(x=>x.release())};
}
const app=(p:Page)=>p.locator('#app');
const status=(p:Page)=>p.locator('#scope-read-status');
async function assertInline(p:Page,transition=false){
 await expect(status(p)).toBeVisible();await expect(status(p)).toHaveAttribute('role','status');
 expect(await status(p).evaluate(el=>!!el.closest('main'))).toBe(true);
 if(transition){await expect(app(p)).toHaveAttribute('inert','');await expect(app(p)).toBeHidden();}
 else{await expect(app(p)).not.toHaveAttribute('data-screen',/.+/);await expect(app(p).locator('table')).toHaveCount(0);}
 await p.waitForTimeout(430);
 await expect(p.locator('#operation-feedback[data-phase=loading]:visible')).toHaveCount(0);
}
async function navbar(p:Page,target:string,mobile:boolean,alreadyOpen=false){
 if(mobile&&!alreadyOpen)await p.locator('#mobile-menu').tap();
 const b=p.locator('#app-sidebar [data-view='+target+']');
 await (mobile?b.tap():b.click());
}
for(const route of ['projects','weekly'])test('ordinary cold '+route+' keeps shell usable',async({page},info)=>{
 const api=await setup(page),settle=api.hold('pn2_load_screen');
 try{
  await page.goto('/'+route,{waitUntil:'commit'});await assertInline(page);
  if(info.project.name==='mobile-390'){
   const button=page.locator('#mobile-menu');await button.tap();
   await expect(page.locator('#sidebar-toggle')).toBeFocused();
   await page.keyboard.press('Escape');await expect(button).toBeFocused();
  }
  settle();
  await expect(app(page)).toHaveAttribute('data-screen',route);await expect(status(page)).toBeHidden();
  expect(api.requests).toEqual(['pn2_load_screen']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('latest cold intent stays queued until authoritative data',async({page},info)=>{
 const api=await setup(page),settle=api.hold('pn2_load_screen');
 try{
  await page.goto('/projects',{waitUntil:'commit'});await assertInline(page);
  const mobile=info.project.name==='mobile-390';
  await navbar(page,'weekly',mobile);await navbar(page,'dashboard',mobile,true);
  await expect(page).toHaveURL(/\/projects$/);await expect(app(page)).not.toHaveAttribute('data-screen',/.+/);
  settle();await expect(app(page)).toHaveAttribute('data-screen','dashboard');await expect(status(page)).toBeHidden();
  if(mobile)await expect(page.locator('#mobile-menu')).toBeFocused();
  expect(api.requests).toEqual(['pn2_load_screen']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('locked cold archive keeps screen, required branding and detail quiet',async({page})=>{
 const api=await setup(page,{coldArchive:true}),detail=api.hold('pn2_load_report_detail'),brand=api.hold('pn2_load_branding');
 try{
  await page.goto('/weekly',{waitUntil:'commit'});
  await expect.poll(()=>[...api.requests].sort()).toEqual(['pn2_load_branding','pn2_load_report_detail','pn2_load_screen']);
  await assertInline(page);brand();await assertInline(page);detail();
  await expect(page.locator('#report-select')).toHaveValue(archive);await expect(status(page)).toBeHidden();
  expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('ordinary cold rejected read retains the existing error presentation',async({page})=>{
 const api=await setup(page),settle=api.hold('pn2_load_screen',true);
 try{
  await page.goto('/projects',{waitUntil:'commit'});await assertInline(page);settle();
  await expect(status(page)).toBeHidden();await expect(page.locator('#operation-feedback[data-phase=error]')).toBeVisible();
  expect(api.requests).toEqual(['pn2_load_screen']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('post-start exact report hides stale rows even when both reports already loaded',async({page})=>{
 const api=await setup(page,{complete:true});
 try{
  await page.goto('/weekly');await expect(page.locator('#report-select')).toHaveValue(active);
  const settle=api.hold('pn2_load_screen');await page.locator('#report-select').selectOption(archive);await assertInline(page,true);
  settle();await expect(page.locator('#report-select')).toHaveValue(archive);await expect(status(page)).toBeHidden();
  expect(api.requests).toEqual(['pn2_load_screen','pn2_load_screen']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('latest same-scope Registry paints without a needless read before abandoned archive responds',async({page},info)=>{
 const api=await setup(page);
 try{
  await page.goto('/weekly');await expect(page.locator('#report-select')).toHaveValue(active);
  const settle=api.hold('pn2_load_report_detail');await page.locator('#report-select').selectOption(archive);await assertInline(page,true);
  await navbar(page,'projects',info.project.name==='mobile-390');
  await expect(app(page)).toHaveAttribute('data-screen','projects');await expect(page.locator('.registry-table')).toBeVisible();await expect(status(page)).toBeHidden();
  const completed=page.waitForResponse(r=>r.url().endsWith('/pn2_load_report_detail'));settle();await completed;
  await expect(app(page)).toHaveAttribute('data-screen','projects');await expect(app(page)).not.toHaveAttribute('inert','');
  expect(api.requests).toEqual(['pn2_load_screen','pn2_load_report_detail']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('rejected scope reads return focusable prior Weekly results and visible error',async({page})=>{
 const api=await setup(page);
 try{
  await page.goto('/weekly');await expect(page.locator('#report-select')).toHaveValue(active);
  const settle=api.hold('pn2_load_report_detail',true);await page.locator('#report-select').selectOption(archive);await assertInline(page,true);settle();
  await expect(page.locator('#report-select')).toHaveValue(active);await expect(app(page)).not.toHaveAttribute('inert','');
  await expect(status(page)).toBeHidden();await expect(page.locator('#operation-feedback[data-phase=error]')).toBeVisible();
  expect(api.requests).toEqual(['pn2_load_screen','pn2_load_report_detail']);expect(api.writes).toEqual([]);
 }finally{api.releaseAll();}
});
test('offline startup retains local data and an existing pending queue without a network attempt',async({page})=>{
 const api=await setup(page),jobs=[{id:'QA-PENDING',kind:'mutation',scope:{funding:'DOH',year:2569}}];
 await page.addInitScript(()=>Object.defineProperty(Navigator.prototype,'onLine',{get:()=>false}));
 await page.route('**/fixture-seed',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}));
 await page.goto('/fixture-seed');
 await page.evaluate(async ({data,jobs})=>{
  const db=await new Promise<IDBDatabase>((ok,no)=>{const q=indexedDB.open('pn-weekly',1);q.onupgradeneeded=()=>q.result.createObjectStore('data');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
  try{await new Promise<void>((ok,no)=>{const tx=db.transaction('data','readwrite'),s=tx.objectStore('data');s.put(data,'workspace');s.put(jobs,'outbox');tx.oncomplete=()=>ok();tx.onerror=()=>no(tx.error);});}finally{db.close();}
 },{data:workspace().data,jobs});
 await page.goto('/weekly');
 await expect(page.locator('#report-select')).toHaveValue(active);await expect(status(page)).toBeHidden();
 await expect(page.locator('#sidebar-connection-state')).toContainText('รอส่ง 1');
 const persisted=await page.evaluate(async ()=>{
  const db=await new Promise<IDBDatabase>((ok,no)=>{const q=indexedDB.open('pn-weekly',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
  try{return await new Promise((ok,no)=>{const q=db.transaction('data').objectStore('data').get('outbox');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});}finally{db.close();}
 });
 expect(persisted).toEqual(jobs);expect(api.requests).toEqual([]);expect(api.writes).toEqual([]);
});
