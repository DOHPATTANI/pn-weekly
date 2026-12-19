import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const contract={id:'QA-contract-progress',contract:'QA-SAVE/2569',title:'Synthetic contract progress',year:2569,funding:'DOH',start:'2026-07-01',originalEnd:'2026-10-12',end:'2026-10-12',duration:104,payment:'รอส่งมอบงาน',contractorId:'QA-contractor',contractorRaw:'Synthetic Contractor'};
test.use({serviceWorkers:'block'});
const queuedContracts=(page:Page)=>page.evaluate(()=>new Promise<string[]>((resolve,reject)=>{
 const open=indexedDB.open('pn-weekly',1);open.onerror=()=>reject(open.error);
 open.onsuccess=()=>{const db=open.result;const request=db.transaction('data').objectStore('data').get('outbox');
 request.onerror=()=>{db.close();reject(request.error);};request.onsuccess=()=>{db.close();resolve((request.result||[]).flatMap((j:any)=>j.delta?.collections?.contractRegistry?.upsert?.map((r:any)=>r.note)||[]));};};
}));
const receipts={ack:{revision:5},unknown:{},stale:{revision:4},negative:{revision:-1},jump:{revision:6},envelope:{revision:5,error:'not committed'}};
type Outcome=keyof typeof receipts|'rejected'|'transport'|'malformed';
async function fixture(page:Page,outcome:Outcome='ack',adding=false){
 const data=applyWorkCodeCatalog(normalizeState({version:1,revision:4,years:[2569],projects:[],reports:[],settings:{},contractors:[{id:'QA-contractor',name:'Synthetic Contractor'}],contractRegistry:[contract]}));
 const writes:any[]=[];let settle!:()=>void;
 const pending=new Promise<void>(resolve=>{settle=resolve;});
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:data});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc!=='pn2_patch_workspace')return route.abort();
  writes.push(route.request().postDataJSON());await pending;
  if(outcome==='transport')return route.abort('failed');
  if(outcome==='rejected')return route.fulfill({status:409,json:{code:'40001',message:'ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดข้อมูลล่าสุด'}});
  if(outcome==='malformed')return route.fulfill({status:200,body:'not JSON'});
  return route.fulfill({json:receipts[outcome]});
 });
 await page.goto('/projects');
 const edit=page.locator('[data-registry-edit]').first();
 if(adding)await page.getByRole('button',{name:'เพิ่มสัญญา',exact:true}).click();
 else{if(!await edit.isVisible())await page.locator('.selection-toolbar[data-selection-for^="registry:"] [data-selection-mode]').click();await edit.click();}
 const form=page.locator('#contract-form');
 return {writes,settle,edit,form,note:form.locator('[name=note]'),feedback:page.locator('#operation-feedback'),save:page.locator('#modal').getByRole('button',{name:'บันทึกสัญญา',exact:true}),confirm:page.locator('[data-action-confirm-submit]')};
}
async function failNextPaint(page:Page){await page.evaluate(()=>{
 const app=document.getElementById('app')!,property=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML')!;
 Object.defineProperty(app,'innerHTML',{configurable:true,set(){delete (app as any).innerHTML;throw Error('Synthetic repaint failure');},get(){return property.get!.call(this);}});
});}
test('actual confirm + receipt and successful paint gate 100 and only one write',async({page})=>{
 const {writes,settle,form,note,feedback,save,confirm}=await fixture(page);
 try{
  await note.fill('QA progress confirmation');await save.click();await page.locator('[data-action-confirm-cancel]').click();
  await expect(note).toHaveValue('QA progress confirmation');expect(writes).toEqual([]);
  await expect(page.locator('#operation-feedback[data-phase=loading]')).toHaveCount(0);
  await save.click();await confirm.click();await expect.poll(()=>writes.length).toBe(1);
  await expect(form).toHaveAttribute('aria-busy','true');await expect(save).toBeDisabled();
  await note.press('Enter');await form.dispatchEvent('submit');await form.dispatchEvent('submit');
  await expect(feedback.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
  await expect(feedback).toContainText('กำลังรอผลจากฐานข้อมูล');await expect(feedback).not.toContainText('100%');
  settle();await expect(form).toBeHidden();await expect(feedback).toHaveAttribute('data-phase','success');await expect(feedback).toContainText('ครบ 100%');
  expect(writes).toHaveLength(1);expect(writes[0].expected_revision).toBe(4);
  expect(writes[0].changes.collections.contractRegistry.upsert[0]).toMatchObject({id:contract.id,note:'QA progress confirmation'});
 }finally{settle();}
});
for(const outcome of ['rejected','unknown','transport','stale','negative','jump','envelope','malformed'] as const)test('non-confirmed receipt does not report 100: '+outcome,async({page})=>{
 const {writes,settle,edit,form,note,feedback,save,confirm}=await fixture(page,outcome);
 try{
  await note.fill('QA failure retains draft');await save.click();await confirm.click();await expect.poll(()=>writes.length).toBe(1);settle();
  await expect(feedback).toHaveAttribute('data-phase',outcome==='rejected'?'error':'notice');
  await expect(feedback).not.toContainText('100%');await expect(form).toBeVisible();await expect(note).toHaveValue('QA failure retains draft');
  if(outcome==='rejected')await expect(save).toBeEnabled();
  else{
   await expect(feedback).toContainText('ยังยืนยันผลบนฐานข้อมูลไม่ได้');await expect(save).toBeDisabled();
   await expect(form.getByRole('link',{name:'เปิดทะเบียนสัญญาในแท็บใหม่'})).toHaveAttribute('target','_blank');
   await note.press('Enter');await form.dispatchEvent('submit');await expect(confirm).toHaveCount(0);
   expect(await queuedContracts(page)).toEqual([]);
   if(outcome==='unknown'){
    await page.locator('[data-cancel-contract]').click();await edit.click();await expect(save).toBeDisabled();
    await form.dispatchEvent('submit');await expect(confirm).toHaveCount(0);
   }
  }
  expect(writes).toHaveLength(1);
 }finally{settle();}
});
test('acknowledged save repaint failure does not repeat write',async({page})=>{
 const {writes,settle,form,note,feedback,save,confirm}=await fixture(page);
 try{
  await note.fill('QA confirmed but repaint fails');await save.click();await confirm.click();await expect.poll(()=>writes.length).toBe(1);
  await failNextPaint(page);settle();await expect(feedback).toHaveAttribute('data-phase','notice');
  await expect(feedback).toContainText('บันทึกบนฐานข้อมูลแล้ว');await expect(feedback).toContainText('โหลดหน้าใหม่โดยไม่ต้องบันทึกซ้ำ');
  await expect(feedback).not.toContainText('100%');await expect(form).toBeHidden();expect(writes).toHaveLength(1);
 }finally{settle();}
});
test('Add retains direct saving without a new confirmation',async({page})=>{
 const {writes,settle,form,feedback,save}=await fixture(page,'ack',true);
 try{
  await expect(form).not.toHaveAttribute('data-confirm-save');await form.locator('[name=contract]').fill('QA-DIRECT/2569');
  await form.locator('[name=title]').fill('Synthetic new contract');await form.locator('[name=contractorName]').fill('Synthetic Contractor');
  await save.click();await expect.poll(()=>writes.length).toBe(1);await expect(page.locator('[data-confirm-action-popup]')).toHaveCount(0);
  await expect(feedback.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');settle();
  await expect(form).toBeHidden();await expect(feedback).toContainText('ครบ 100%');
  expect(writes[0].changes.collections.contractRegistry.upsert[0]).toMatchObject({contract:'QA-DIRECT/2569',contractorId:'QA-contractor'});
 }finally{settle();}
});
for(const failPaint of [false,true])test('durable offline mutation remains queued, paint failure: '+failPaint,async({page,context})=>{
 const {writes,settle,form,note,feedback,save,confirm}=await fixture(page);
 try{
  await context.setOffline(true);await note.fill('QA offline record');await save.click();
  if(failPaint)await failNextPaint(page);
  await confirm.click();await expect(form).toBeHidden();await expect(feedback).toHaveAttribute('data-phase','notice');
  await expect(feedback).toContainText('บันทึกบนเครื่องแล้ว');if(failPaint)await expect(feedback).toContainText('ไม่ต้องบันทึกซ้ำ');
  await expect(feedback).not.toContainText('100%');expect(writes).toEqual([]);expect(await queuedContracts(page)).toEqual(['QA offline record']);
 }finally{settle();}
});
