import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

test.use({serviceWorkers:'block'});
const year=2569,revision=8;
const projects=['one','two'].map(id=>({id,contract:'QA-'+id+'/2569',title:'Synthetic '+id,year,funding:'DOH',start:'2026-07-01',end:'2026-12-31',duration:184,category:'UNCATEGORIZED',extensions:[],contractor:'QA'}));
const entry={actual:100,weekly:100,plan:100,deliveryDate:'2026-10-13',acceptanceDate:'2026-10-14',paymentDate:'',payment:'รอเบิกจ่าย',note:'Synthetic',confirmed:true};
const report={id:'qa-lifecycle-report',title:'Synthetic week',start:'2026-10-13',end:'2026-10-19',reference:'2026-10-19',year,funding:'DOH',locked:false,entries:{one:{...entry},two:{...entry}}};
const initial=applyWorkCodeCatalog(normalizeState({version:1,revision,years:[year],projects,reports:[report],settings:{},loadedScope:{reportId:report.id,funding:'DOH',year,previousEntries:{}}}));
type Mode='ack'|'rejected'|'unknown'|'malformed'|'transport'|'offline'|'two-dates'|'closed';

async function fixture(page:Page,mode:Mode){
 const scope=structuredClone(initial),r=scope.reports[0];
 if(mode==='two-dates')Object.assign(r.entries.one,{deliveryDate:'',acceptanceDate:'',payment:'รอส่งมอบงาน'});
 if(mode==='closed'){r.locked=true;r.snapshots=Object.fromEntries(projects.map(p=>[p.id,p]));r.entries.one.payment='เบิกจ่ายแล้ว';}
 let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
 const writes:Array<{rpc:string;body:Record<string,any>}>=[],unexpected:string[]=[];
 await page.clock.setFixedTime(new Date('2026-10-15T04:00:00Z'));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),rpc=u.pathname.split('/').at(-1)||'';
  if(['127.0.0.1','localhost'].includes(u.hostname))return req.method()==='GET'?route.continue():route.abort();
  if(!u.hostname.endsWith('.supabase.co')||!u.pathname.startsWith('/rest/v1/rpc/'))return route.abort();
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(req.method()!=='POST')return route.abort();
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:scope,headers});
  if(rpc.startsWith('pn2_load_')||rpc==='pn2_record_activity')return route.fulfill({json:{},headers});
  if(rpc!==(mode==='closed'?'pn2_amend_report_delta':'pn2_patch_workspace')){unexpected.push(rpc);return route.abort();}
  const body=req.postDataJSON();writes.push({rpc,body});await held;
  if(mode==='rejected')return route.fulfill({status:409,json:{code:'40001',message:'ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดข้อมูลล่าสุด'},headers});
  if(mode==='unknown')return route.fulfill({json:{revision},headers});
  if(mode==='malformed')return route.fulfill({status:200,body:'not JSON',headers});
  if(mode==='transport')return route.abort('failed');
  if(mode==='closed'){
   const document=structuredClone(scope);document.revision++;
   Object.assign(document.reports[0].entries.one,body.entries_patch.one);
   return route.fulfill({json:{document},headers});
  }
  return route.fulfill({json:{revision:revision+1},headers});
 });
 await page.goto('/weekly');await expect(page.locator('#report-select')).toHaveValue(report.id);
 return {writes,unexpected,release};
}
async function open(page:Page,id='one'){
 const action=page.locator('.weekly-table tr[data-id="'+id+'"] [data-contract-dates]');
 if(!await action.isVisible())await page.locator('.weekly-table-panel [data-selection-mode]').click();
 await action.click();
 const dialog=page.locator('#modal[open]'),form=dialog.locator('form');
 return {dialog,form,save:form.locator('button[type=submit]')};
}
const queued=(page:Page)=>page.evaluate(()=>new Promise<number>((resolve,reject)=>{
 const request=indexedDB.open('pn-weekly',1);request.onerror=()=>reject(request.error);
 request.onsuccess=()=>{const db=request.result,read=db.transaction('data').objectStore('data').get('outbox');
  read.onerror=()=>{db.close();reject(read.error);};read.onsuccess=()=>{db.close();resolve((read.result||[]).filter(j=>j.kind!=='activity').length);};};
}));

for(const mode of ['ack','rejected','unknown','malformed','transport','two-dates','closed'] as const)test('lifecycle save outcome: '+mode,async({page})=>{
 const api=await fixture(page,mode);
 try{
  const {dialog,form,save}=await open(page);
  if(mode==='two-dates'){
   await expect(form.locator('input[type=date]')).toHaveCount(2);
   await form.locator('[name=deliveryDate]').fill('2026-10-14');
   await form.locator('[name=acceptanceDate]').fill('2026-10-15');
  }else await form.locator('[name=paymentDate]').fill('2026-10-15');
  expect(api.writes).toHaveLength(0);await save.click();
  await expect.poll(()=>api.writes.length).toBe(1);
  const status=dialog.locator('[data-weekly-lifecycle-status]'),feedback=page.locator('#operation-feedback');
  expect(api.writes[0].body.expected_revision).toBe(revision);
  if(mode==='closed'){
   await expect(form.locator('input[type=date]')).toHaveCount(3);
   await expect(status).toHaveCount(0);await expect(form.locator('.form-status')).toContainText('กำลังบันทึก');
   expect(api.writes[0].body.entries_patch).toEqual({one:{paymentDate:'2026-10-15'}});
  }else{
   await expect(status).toContainText('กำลังบันทึก');expect(await status.locator('progress').getAttribute('value')).toBeNull();
   await expect(save).toBeDisabled();await form.evaluate(f=>(f as HTMLFormElement).requestSubmit());
   await page.keyboard.press('Escape');await expect(dialog).toBeVisible();
   await page.waitForTimeout(380);await expect(page.locator('#operation-feedback[data-phase=loading]:visible')).toHaveCount(0);
  }
  if(mode==='two-dates')expect(api.writes[0].body.changes.collections.reports.upsert[0].entries.one).toMatchObject({deliveryDate:'2026-10-14',acceptanceDate:'2026-10-15'});
  api.release();
  if(mode==='rejected'){
   await expect(form.locator('.form-error')).toContainText('ข้อมูลมีการเปลี่ยนแปลง');
   await expect(form.locator('[name=paymentDate]')).toHaveValue('2026-10-15');await expect(save).toBeEnabled();
   await expect(feedback).toHaveAttribute('data-phase','error');
  }else{
   await expect(dialog).toBeHidden();
   if(mode==='closed')await expect(feedback).toContainText('บันทึกการแก้ไขย้อนหลังแล้ว');
   else if(mode==='ack'||mode==='two-dates'){await expect(feedback).toHaveAttribute('data-phase','success');await expect(feedback).toContainText('ฐานข้อมูลยืนยันการบันทึกแล้ว');}
   else{
    await expect(feedback).toHaveAttribute('data-phase','notice');await expect(feedback).toContainText('ยังยืนยันผลบนฐานข้อมูลไม่ได้');
    if(mode==='transport')await expect(feedback).toContainText('เก็บรายการรอส่งบนอุปกรณ์แล้ว');
    else await expect(page.locator('#save-status')).not.toContainText('บันทึกแล้ว');
   }
  }
  await expect.poll(()=>queued(page)).toBe(mode==='transport'?1:0);
  expect(api.writes).toHaveLength(1);expect(api.unexpected).toEqual([]);
 }finally{api.release();}
});

test('lifecycle save outcome: durable offline behind pending work',async({page,context})=>{
 const api=await fixture(page,'offline');
 try{
  await context.setOffline(true);await expect.poll(()=>page.evaluate(()=>navigator.onLine)).toBe(false);
  for(const [i,id] of ['one','two'].entries()){
   const {dialog,form,save}=await open(page,id);
   await form.locator('[name=paymentDate]').fill('2026-10-15');await save.click();await expect(dialog).toBeHidden();
   const feedback=page.locator('#operation-feedback');await expect(feedback).toHaveAttribute('data-phase','notice');
   await expect(feedback).toContainText('บันทึกบนอุปกรณ์แล้ว');await expect(feedback).toContainText('รอส่งฐานข้อมูล');
   await expect.poll(()=>queued(page)).toBe(i+1);await feedback.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
  }
  expect(api.writes).toEqual([]);expect(api.unexpected).toEqual([]);
 }finally{api.release();}
});
