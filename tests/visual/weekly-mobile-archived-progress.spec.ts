import {expect,test} from '@playwright/test';
import {amendReport,applyWorkCodeCatalog,normalizeState} from '../../app.js';
const pid='QA-WEEKLY-PROGRESS',expired='QA-EXPIRED',deliver='QA-DELIVER',payment='QA-PAYMENT',paid='QA-PAID';
const p={id:pid,year:2569,funding:'DOH',contract:'QA-PROGRESS/2569',title:'งานจำลอง',start:'2026-01-01',end:'2026-12-31',amount:100,duration:365,contractor:'QA Company',supervisor:'QA Supervisor',category:'UNCATEGORIZED'};
const projects=[p,{...p,id:expired,contract:'QA-EXPIRED/2569',end:'2026-10-01'},{...p,id:deliver,contract:'QA-DELIVER/2569'},{...p,id:payment,contract:'QA-PAYMENT/2569'},{...p,id:paid,contract:'QA-PAID/2569'}];
const e={plan:100,weekly:0,actual:40,confirmed:false,payment:'รอส่งมอบงาน',note:''};
const entries={[pid]:e,[expired]:e,[deliver]:{...e,actual:100},[payment]:{...e,actual:100,payment:'รอเบิกจ่าย',deliveryDate:'2026-11-27',acceptanceDate:'2026-11-29'},[paid]:{...e,actual:100,payment:'เบิกจ่ายแล้ว',paymentDate:'2026-11-30',deliveryDate:'2026-11-27',acceptanceDate:'2026-11-29'}};
const old={id:'qa-old',title:'รายงานเก่าจำลอง',start:'2026-11-24',end:'2026-11-30',reference:'2026-11-30',year:2569,funding:'DOH',locked:true,lockedAt:'2026-11-30T03:00:00Z',entries,snapshots:Object.fromEntries(projects.map(project=>[project.id,project]))};
const prior={...old,id:'qa-prior',title:'รายงานก่อนหน้า',start:'2026-11-17',end:'2026-11-23',reference:'2026-11-23',entries:{[pid]:{...e,weekly:40}}};
const current={...old,id:'qa-current',title:'รายงานใหม่จำลอง',start:'2026-12-01',end:'2026-12-07',reference:'2026-12-07',locked:false,lockedAt:null,entries:{...entries,[pid]:{...e,weekly:20,actual:60}}};
test.use({serviceWorkers:'block'});
const capability='pn2_load_weekly_mobile_archive_progress_v1', amender='pn2_weekly_mobile_archive_progress_v1',save='pn2_weekly_mobile_current_progress_v1',legacySave='pn2_save_entry';
async function mock(page,target,failure='',brandingGate=null,noteScenario=''){
 let data=applyWorkCodeCatalog(normalizeState({version:1,revision:8,years:[2569],reports:[current,old,prior],projects,settings:{}}));
 if(failure==='paid-incomplete')for(const r of data.reports)if(r.entries[paid])r.entries[paid]={...r.entries[paid],paymentDate:'',acceptanceDate:''};
 if(brandingGate){data.referenceDeferred=true;data.loadedScope={funding:'DOH',year:2569,reportId:target.id,previousEntries:{}};delete data.settings.logo;}
 const writes:Array<{rpc:string;body:any}>=[],unexpected:string[]=[];let noteSaved=false;
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(['localhost','127.0.0.1'].includes(u.hostname))return route.continue();
  if(!u.hostname.endsWith('.supabase.co'))return route.abort();
  const rpc=u.pathname.split('/').at(-1)||'';
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:data});
  if(rpc==='pn2_load_branding'&&brandingGate){
   await brandingGate;
   return route.fulfill({json:{hash:'qa-brand',logo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9QAAAAASUVORK5CYII='}});
  }
  if(rpc==='pn2_load_branding'||rpc==='pn2_record_activity')return route.fulfill({json:{}});
  if(rpc===capability)return route.fulfill({json:failure==='capability'||noteScenario&&!noteSaved?{}:{preservesPaidSuccessors:true,protectsCurrentProgress:true,atomicProgressBatch:true}});
  if(rpc===amender){const body=route.request().postDataJSON();writes.push({rpc,body});
   if(failure==='paid')return route.fulfill({status:400,json:{message:'บันทึกไม่ได้ เพราะจะเปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว'}});
   data=amendReport(data,body.report_id,body.entries_patch);data.revision++;return route.fulfill({json:{document:data}});
  }
  if(rpc===legacySave&&noteScenario){
   const body=route.request().postDataJSON();writes.push({rpc,body});
   noteSaved=true;data.revision=9;
   const currentReport=data.reports.find(r=>r.id===current.id);
   currentReport.entries[pid]={...body.entry,...(noteScenario==='changed'?{plan:95}:{})};
   return route.fulfill({json:{revision:9,document:data}});
  }
  if(rpc===save){const body=route.request().postDataJSON();writes.push({rpc,body});return route.fulfill({json:{revision:noteScenario?10:9}});}
  if(!rpc.startsWith('pn2_load_'))unexpected.push(rpc);
  return route.fulfill({status:403,json:{message:'Synthetic unmatched endpoint'}});
 });
 await page.goto('/weekly');if(!brandingGate)await page.locator('#report-select').selectOption(target.id);
 await expect(page.locator('#report-select')).toHaveValue(target.id);
 return {writes,unexpected};
}
function field(page,info,target,id,key){
 return target.locked&&info.project.name==='mobile-390'?page.locator('[data-quick-card="'+id+'"][data-entry="'+key+'"]'):page.locator('tr[data-id="'+id+'"] [data-entry="'+key+'"]');
}
async function start(input,info){
 await expect(input).not.toBeEditable();
 if(info.project.name==='mobile-390')await input.tap();else await input.press('F2');
 await expect(input).toBeEditable();await expect(input).toBeFocused();
}
for(const target of [old,current])test('Weekly inline QuickEdit: '+(target.locked?'archive':'current'),async({page},info)=>{
 const {writes,unexpected}=await mock(page,target), plan=field(page,info,target,pid,'plan'),weekly=field(page,info,target,pid,'weekly');
 await expect(plan).toBeVisible();await expect(weekly).toBeVisible();
 if(target.locked&&info.project.name==='mobile-390')await expect(page.locator('[data-quick-card][data-entry=actual]')).toHaveCount(0);
 else await expect(field(page,info,target,pid,'actual')).not.toBeEditable();
 await start(plan,info);await plan.fill('91.5');await plan.press('Escape');await expect(plan).toHaveValue('100');expect(writes).toEqual([]);
 await start(weekly,info);await weekly.fill('1.25');expect(writes).toEqual([]);await weekly.press('Enter');
 const confirm=page.locator('[data-action-confirm-submit]');
 if(target.locked){await expect(confirm).toBeVisible();expect(writes).toEqual([]);await page.locator('[data-action-confirm-cancel]').click();await expect(weekly).toHaveValue('0');expect(writes).toEqual([]);
  await start(weekly,info);await weekly.fill('1.25');await weekly.press('Enter');await confirm.click();}
 await expect.poll(()=>writes.length).toBe(1);await expect(weekly).toHaveValue('1.25');
 expect(unexpected).toEqual([]);expect(writes[0].body.expected_revision).toBe(8);
 await expect(page.locator('#amend-form')).toHaveCount(0);
 if(target.locked)expect(writes[0]).toEqual({rpc:amender,body:{report_id:old.id,entries_patch:{[pid]:{weekly:1.25}},expected_revision:8}});
 else {expect(writes[0].rpc).toBe(save);expect(writes[0].body.entry).toMatchObject({plan:100,weekly:1.25,actual:41.25});}
});
for(const target of [old,current])test('Weekly inline eligibility: '+(target.locked?'archive':'current'),async({page},info)=>{
 const {writes}=await mock(page,target);
 for(const id of [deliver,payment,paid]){
  const plan=field(page,info,target,id,'plan');
  if(await plan.count()){await expect(plan).not.toBeEditable();if(await plan.isVisible()){await plan.press('F2');await expect(plan).not.toBeEditable();}}
  else expect(target.locked&&info.project.name==='mobile-390'||id===paid).toBeTruthy();
 }
 const plan=field(page,info,target,expired,'plan');
 await start(plan,info);await plan.press('Escape');
 expect(writes).toEqual([]);
});
for(const failure of ['paid','capability'])test('Weekly inline keeps historic draft when '+failure,async({page},info)=>{
 const {writes}=await mock(page,old,failure),weekly=field(page,info,old,pid,'weekly');
 await start(weekly,info);await weekly.fill('2.75');await weekly.press('Enter');await page.locator('[data-action-confirm-submit]').click();
 await expect(page.getByText(failure==='capability'?/ระบบยังไม่รองรับการป้องกัน/:/จะเปลี่ยนเปอร์เซ็นต์ของสัปดาห์ที่เบิกจ่ายแล้ว/).filter({visible:true}).last()).toBeVisible();
 await expect(weekly).toHaveValue('2.75');await expect(weekly).toHaveAttribute('aria-invalid','true');
 expect(writes.map(x=>x.rpc)).toEqual(failure==='capability'?[]:[amender]);
 const alert=page.locator('#operation-feedback');if(await alert.isVisible())await alert.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
 const dock=page.locator('#save-weekly-drafts');
 await expect(dock).toHaveAttribute('data-weekly-update','edit');
 await page.keyboard.press('Control+s');
 await dock.click();await expect(dock).toHaveAttribute('data-weekly-update','close');
 await page.keyboard.press('Control+s');
 await dock.click();await expect(dock).toHaveAttribute('data-weekly-update','edit');
 expect(writes.map(x=>x.rpc)).toEqual(failure==='capability'?[]:[amender]);
 const recovery=await page.evaluate(()=>({bulk:JSON.parse(localStorage.getItem('pn-weekly-pending-edits')||'[]'),inline:JSON.parse(localStorage.getItem('pn-weekly-quick-edits')||'[]')}));
 expect(recovery.bulk).toEqual([]);expect(recovery.inline[0][1].value).toBe(2.75);
 await expect(weekly).toHaveValue('2.75');
 await start(weekly,info);await weekly.press('Enter');await expect(page.locator('[data-action-confirm-submit]')).toBeVisible();
 await page.locator('[data-action-confirm-cancel]').click();
});

test('Separate legacy batch keeps its existing cumulative draft without using guarded inline storage',async({page},info)=>{
 const {writes,unexpected}=await mock(page,current),dock=page.locator('#save-weekly-drafts');
 const cumulative=field(page,info,current,pid,'actual');
 await expect(cumulative).not.toBeEditable();await dock.click();await expect(cumulative).toBeEditable();
 await cumulative.fill('61');
 const drafts=await page.evaluate(()=>({legacy:JSON.parse(localStorage.getItem('pn-weekly-pending-edits')||'[]'),quick:JSON.parse(localStorage.getItem('pn-weekly-quick-edits')||'[]')}));
 expect(drafts.legacy.map(item=>item[1])).toEqual(expect.arrayContaining([expect.objectContaining({id:pid,k:'actual',value:61})]));
 expect(drafts.quick).toEqual([]);
 expect(writes).toEqual([]);expect(unexpected).toEqual([]);
});


test('Startup logo respects a pending QuickEdit draft and does not write it',async({page},info)=>{
 let releaseLogo:()=>void=()=>{};
 const brandingGate=new Promise<void>(resolve=>{releaseLogo=resolve;});
 try{
  const {writes,unexpected}=await mock(page,current,'',brandingGate);
  const plan=field(page,info,current,pid,'plan');
  await start(plan,info);await plan.fill('91.5');
  const response=page.waitForResponse(r=>r.url().endsWith('/pn2_load_branding'));
  releaseLogo();await response;
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(page.locator('.brand .logo img')).toHaveCount(0);
  await expect(plan).toBeFocused();await expect(plan).toHaveValue('91.5');
  expect(writes).toEqual([]);expect(unexpected).toEqual([]);
 }finally{releaseLogo();}
});


for(const scenario of ['unchanged','changed'])test('Same-row legacy note leaves rejected QuickEdit visible; retry baseline '+scenario,async({page},info)=>{
 const {writes,unexpected}=await mock(page,current,'',null,scenario);
 const plan=field(page,info,current,pid,'plan'),note=field(page,info,current,pid,'note');
 await start(plan,info);await plan.fill('91.5');await plan.press('Enter');
 await expect(plan).toHaveAttribute('aria-invalid','true');
 expect(writes).toEqual([]);
 const feedback=page.locator('#operation-feedback');
 if(await feedback.isVisible())await feedback.getByRole('button',{name:'ปิดการแจ้งเตือน'}).click();
 await start(note,info);await note.fill('Synthetic unrelated legacy note');await note.press('Enter');
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({rpc:legacySave,body:{expected_revision:8,entry:{plan:100,note:'Synthetic unrelated legacy note'}}});
 await expect(note).toHaveValue('Synthetic unrelated legacy note');
 await expect(plan).toHaveValue('91.5');
 await expect(plan).toHaveAttribute('aria-invalid','true');
 const dock=page.locator('#save-weekly-drafts');
 await dock.click();await expect(dock).toHaveAttribute('data-weekly-update','close');
 await expect(plan).toHaveValue(scenario==='changed'?'95':'100');
 await dock.click();await expect(dock).toHaveAttribute('data-weekly-update','edit');
 await expect(plan).toHaveValue('91.5');
 expect(writes).toHaveLength(1);
 await start(plan,info);await plan.press('Enter');
 if(scenario==='changed'){
  await expect(page.getByText(/ค่าเดิมเปลี่ยนหลังเก็บร่าง/).filter({visible:true}).last()).toBeVisible();
  await expect(plan).toHaveValue('91.5');await expect(plan).toHaveAttribute('aria-invalid','true');
  expect(writes).toHaveLength(1);
 }else{
  await expect.poll(()=>writes.length).toBe(2);
  expect(writes[1]).toMatchObject({rpc:save,body:{expected_revision:9,entry:{plan:91.5,note:'Synthetic unrelated legacy note'}}});
 }
 expect(unexpected).toEqual([]);
});

for(const target of [old,current])test('paid inline stops without dates: '+(target.locked?'archive':'current'),async({page},info)=>{
 const {writes,unexpected}=await mock(page,target,'paid-incomplete');
 const paidRow=page.locator('tr[data-id="'+paid+'"]');
 await expect(paidRow).toHaveCount(1);
 const mobile=info.project.name==='mobile-390';
 if(target.locked&&mobile){
  await expect(page.locator('[data-quick-card="'+paid+'"]')).toHaveCount(0);
  await expect(page.locator('.pn-archived-card').filter({hasText:'QA-PAID/2569'})).toBeVisible();
 }else{
  for(const key of ['plan','weekly','note']){
   const input=paidRow.locator('input[data-entry="'+key+'"]');
   await expect(input).not.toBeEditable();
   if(mobile)await input.tap();else{await input.press('F2');await input.dblclick();}
   await expect(input).not.toBeEditable();
   await expect(page.locator('#amend-form,[data-action-confirm-submit]')).toHaveCount(0);
   await input.dispatchEvent('input');await input.dispatchEvent('change');
  }
  const name=paidRow.locator('[data-name-kind="title"]');
  if(mobile)await name.tap();else await name.dblclick();
  await expect(name.locator('input')).toHaveCount(0);
 }
 for(const id of [pid,expired]){
  const input=field(page,info,target,id,'plan');
  await start(input,info);
  await input.press('Escape');
 }
 expect(writes).toEqual([]);
 expect(unexpected).toEqual([]);
});

test('QuickEdit metrics share one compact numeric row without painting the outer wrapper',async({page},info)=>{
 const {writes,unexpected}=await mock(page,old),plan=field(page,info,old,pid,'plan'),weekly=field(page,info,old,pid,'weekly');
 await expect(plan).toBeVisible();await expect(weekly).toBeVisible();
 if(info.project.name==='mobile-390'){
  const geometry=await plan.evaluate(el=>{
   const row=el.closest('.pn-archived-metrics')!,cells=[...row.querySelectorAll('dd')];
   return cells.map(cell=>{
    const outline=getComputedStyle(cell,'::before');
    const input=cell.querySelector('input'),node=input||cell,rect=node.getBoundingClientRect(),box=getComputedStyle(cell),style=getComputedStyle(node);
    return {heading:cell.previousElementSibling!.getBoundingClientRect().bottom,value:input?.value??cell.textContent,center:rect.y+rect.height/2,height:rect.height,width:rect.width,cell:cell.getBoundingClientRect().width,
      wrapperBorder:box.borderTopWidth,wrapperFill:box.backgroundColor,outline:parseFloat(outline.height),outlineBorder:outline.borderTopWidth,outlineColor:outline.borderTopColor,borderColor:style.borderTopColor,
      fill:style.backgroundColor,align:style.textAlign,inset:parseFloat(style.paddingInlineStart),mode:input?.inputMode};
   });
  });
  expect(geometry.map(({value})=>value)).toEqual(['100','0','40%']);
  expect(Math.max(...geometry.map(v=>v.heading))-Math.min(...geometry.map(v=>v.heading))).toBeLessThanOrEqual(1);
  expect(Math.max(...geometry.map(v=>v.center))-Math.min(...geometry.map(v=>v.center))).toBeLessThanOrEqual(1);
  for(const g of geometry.slice(0,2)){
   expect(g.height).toBeGreaterThanOrEqual(44);expect(g.width).toBeGreaterThanOrEqual(44);expect(g.width).toBeLessThan(g.cell);
   expect(g.mode).toBe('decimal');expect(g.align).toBe('center');expect(g.inset).toBeGreaterThanOrEqual(4);
   expect(g.wrapperBorder).toBe('0px');expect(g.wrapperFill).toBe('rgba(0, 0, 0, 0)');expect(g.outline).toBe(32);expect(g.outlineBorder).toBe('1px');
   expect(g.outlineColor).not.toBe('rgba(0, 0, 0, 0)');expect(g.borderColor).toBe('rgba(0, 0, 0, 0)');expect(g.fill).toBe('rgba(0, 0, 0, 0)');
  }
 }else await expect(field(page,info,old,pid,'actual')).not.toBeEditable();
 await start(plan,info);await plan.fill('95.5');await plan.press('Escape');await expect(plan).toHaveValue('100');
 expect(writes).toEqual([]);expect(unexpected).toEqual([]);
});

for(const target of [old,current])test('Weekly phone person labels and contract emphasis: '+(target.locked?'archived':'current'),async({page},info)=>{
 test.skip(info.project.name!=='mobile-390','Mobile card layout only');
 const {writes}=await mock(page,target);
 const row=target.locked?page.locator('.pn-archived-card').filter({hasText:p.contract}).first():page.locator('tr[data-id="'+pid+'"]');
 const identity=row.locator(target.locked?'.pn-archived-contract':'.record-card-identity .contract-link');
 const title=row.locator(target.locked?'.pn-archived-title':'.weekly-name-line .name');
 await expect(identity).toBeVisible();await expect(title).toBeVisible();
 const [idWeight,titleWeight]=await Promise.all([identity,title].map(el=>el.evaluate(node=>Number(getComputedStyle(node).fontWeight))));
 expect(idWeight).toBeGreaterThan(titleWeight);
 const people=target.locked?row.locator('.pn-archived-person'):row.locator('.sub:has(> [data-name-kind="contractor"]), .mobile-cell-value:has(> [data-name-kind="supervisor"])');
 await expect(people).toHaveCount(2);
 for(const line of await people.all()){
  const positions=await line.evaluate(el=>{
   const [label,name]=el.children;
   return {label:label.getBoundingClientRect().y,name:name.getBoundingClientRect().y,overflow:el.scrollWidth-el.clientWidth};
  });
  expect(Math.abs(positions.label-positions.name)).toBeLessThanOrEqual(4);expect(positions.overflow).toBeLessThanOrEqual(1);
 }
 expect(writes).toEqual([]);
});
