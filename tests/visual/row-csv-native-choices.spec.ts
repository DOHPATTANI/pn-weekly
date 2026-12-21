import {expect,test,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const route={id:'fixture-route',route_code:'0042',official_name:'Synthetic road',is_active:true};
const section={id:'fixture-section',route_id:route.id,section_code:'0201',section_name:'Synthetic section',km_start_m:10000,km_end_m:30000,is_active:true};
test.use({serviceWorkers:'block'});
const otherSection={...section,id:'fixture-section-2',section_code:'0202',section_name:'ตอนทดสอบสำรอง'};
const explicit='route_code,section_code,km_start,km_end,survey_year,side,row_width_left_m,row_width_right_m,legal_reference\n0042,0201,10+100,10+250,2568,both,5,6,\n';
const fallback='km_start,km_end,row_width_left_m,row_width_right_m\n10+300,10+450,5,6\n';
type RowCsvWindow=Window&{releaseRowCsv?:()=>Promise<void>;qaFinishRowRead?:Record<string,(ok:boolean)=>Promise<void>>;qaRejectRowDigest?:()=>void};
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(f=>{resolve=f;});return {promise,resolve};};
async function mock(page:Page,withHistory=false){
 let decimalStations=false;
 const stages:unknown[]=[],commits:unknown[]=[],unexpected:string[]=[];
 const stageGate=deferred(),commitGate=deferred();
 let historyRefreshes=0;
 await page.route('**/*',async req=>{
  const url=new URL(req.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return req.continue();
  if(!url.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(/^pn2_load_(screen|scope)$/.test(rpc||''))return req.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return req.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[route],sections:[section,otherSection],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{kind:req.request().postDataJSON().requested_kind,section_id:null,row_ledger_columns_v2:true,row_decimal_station_v1:decimalStations,segments:[]}});
  if(rpc==='pn2_highway_list_import_batch'){
   const id=req.request().postDataJSON().requested_batch_id;
   if(withHistory&&id){
    if(!commits.some(commit=>(commit as {requested_batch_id:string}).requested_batch_id===id))unexpected.push('history-open:'+id);
    return req.fulfill({json:{batch:null,rows:[]}});
   }
   historyRefreshes++;
   return req.fulfill({json:{batches:withHistory?[{id:'qa-history',file_name:'history-fixture.csv',kind:'row_csv',status:'staged',row_count:1}]:[],rows:[]}});
  }
  if(rpc==='pn2_highway_stage_row_csv_v1'){
   const payload=req.request().postDataJSON().payload;
   stages.push(payload);
   const id=stages.length===1?'synthetic-batch':'synthetic-batch-'+stages.length;
   await stageGate.promise;
   return req.fulfill({json:{batch:{id,kind:'row_csv',status:'staged',row_count:1},rows:payload.rows}});
  }
  if(rpc==='pn2_highway_commit_row_csv_v1'){
   const payload=req.request().postDataJSON();
   commits.push(payload);
   await commitGate.promise;
   return req.fulfill({json:{batch:{id:payload.requested_batch_id,kind:'row_csv',status:'committed',committed_count:1},committed:1}});
  }
  unexpected.push(rpc??'');return req.abort();
 });
 return {stages,commits,unexpected,stageGate,commitGate,enableDecimal:()=>{decimalStations=true;},historyRefreshes:()=>historyRefreshes};
}
async function studio(page:Page){
 await page.goto('/highways');
 await page.locator('[data-hw-tab=row]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 const menu=page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า\/ส่งออก$/});
 const open=async()=>{await menu.click();await page.locator('[data-hw-go-import=row_csv]').click();const legacy=page.locator('[data-hw-action=row-csv-template]');if(await legacy.isVisible())await legacy.click();};
 const dialog=page.locator('[data-hw-import-dialog]');
 await open();
 const upload=(name:string,csv:string)=>dialog.locator('#hw-import-file').setInputFiles({name,mimeType:'text/csv',buffer:Buffer.from(csv)});
 return {dialog,open,upload};
}
for(const action of ['close','clear','switch'] as const)test('ROW CSV ignores a deferred file after '+action,async({page})=>{
 const {stages,commits,unexpected}=await mock(page);
 await page.addInitScript(()=>{
  const text=File.prototype.text;
  File.prototype.text=function(){
   if(this.name!=='late-fixture.csv')return text.call(this);
   return new Promise(resolve=>{Object.assign(window,{releaseRowCsv:async()=>resolve(await text.call(this))});});
  };
 });
 const {dialog,open,upload}=await studio(page);
 if(action==='clear'){
  await upload('first-fixture.csv',explicit);
  await expect(dialog.getByText('first-fixture.csv',{exact:true})).toBeVisible();
 }
 await upload('late-fixture.csv',explicit);
 await page.waitForFunction(()=>typeof (window as RowCsvWindow).releaseRowCsv==='function');
 if(action==='close'){
  await dialog.locator('[data-hw-close-import-dialog]').click();
  await expect(dialog).toBeHidden();
 }else if(action==='clear'){
  await dialog.locator('[data-hw-action=clear-import]').click();
  await expect(dialog.getByText('first-fixture.csv',{exact:true})).toHaveCount(0);
 }else{
  // Switching datasets now requires leaving the dedicated ROW dialog.
  await expect(dialog.locator('#hw-imp-kind')).toHaveCount(0);
  await dialog.locator('[data-hw-close-import-dialog]').click();
  await page.locator('[data-hw-tab=sections]').click();
  await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
  await page.locator('[data-hw-go-import=registry_bundle]').first().click();
  await expect(dialog.locator('#hw-imp-bundle-csv')).toBeVisible();
  await expect(dialog.locator('.pn-smart-choice')).toHaveCount(0);
 }
 await page.evaluate(()=> (window as RowCsvWindow).releaseRowCsv!());
 if(action==='switch'){
  await dialog.locator('[data-hw-close-import-dialog]').click();
  await page.locator('[data-hw-tab=row]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible())await table.click();
 }
 if(action!=='clear')await open();
 // Observe across the asynchronous digest/render window, including reopening the same view.
 const appeared=await dialog.getByText('late-fixture.csv',{exact:true}).waitFor({state:'visible',timeout:800}).then(()=>true,()=>false);
 expect(appeared).toBe(false);
 await expect(dialog.locator('[data-hw-action=stage-import]:enabled')).toHaveCount(0);
 expect([stages,commits,unexpected]).toEqual([[],[],[]]);
});

test('ROW CSV choices preserve canonical preview, scope and explicit write boundaries',async({page,hasTouch})=>{
 const {stages,commits,stageGate,commitGate,unexpected}=await mock(page);
 const {dialog,open,upload}=await studio(page);
 await page.evaluate(()=>document.addEventListener('change',event=>{
  if((event.target as Element).matches('#hw-imp-default-section')){
   const html=document.documentElement;html.dataset.qaRowChanges=String(Number(html.dataset.qaRowChanges||0)+1);
  }
 },true));
 const changes=page.locator('html');
 const act=(element:ReturnType<Page['locator']>)=>hasTouch?element.tap():element.click();
 const trigger=(key:string)=>dialog.locator('#hw-row-import-'+key+'-trigger');
 const popup=(key:string)=>dialog.locator('#hw-row-import-'+key+'-popup');
 const choose=async(key:string,name:RegExp)=>{
  await act(trigger(key));await act(popup(key).getByRole('option',{name}));await expect(trigger(key)).toBeFocused();
 };
 const stage=dialog.locator('[data-hw-action=stage-import]'),commit=dialog.locator('[data-hw-action=commit-import]');
 const preview=dialog.locator('[data-table-owner=highways-import-preview]');
 const sectionNative=dialog.locator('#hw-imp-default-section');
 await expect(dialog).toHaveAccessibleName('นำเข้าบัญชีเขตทาง (CSV)');
 await expect(dialog.locator('#hw-imp-kind,#hw-imp-year,#hw-imp-default-side,#hw-imp-dataset-ver')).toHaveCount(0);
 await expect(dialog.locator('#hw-import-file')).toHaveAttribute('accept','.csv,text/csv');
 await expect(trigger('section')).not.toBeVisible();
 await dialog.locator('.hw-row-csv-fallback summary').click();
 await expect(dialog.locator('.pn-smart-choice')).toHaveCount(1);
 await expect(sectionNative).toHaveValue('');
 await choose('section',/0042.*0202/);
 await expect(sectionNative).toHaveValue(otherSection.id);
 await upload('explicit-fixture.csv',explicit);
 await expect(preview).toContainText('0201');await expect(preview).toContainText(/10\+100.*10\+250/);
 await expect(preview).toContainText(/ซ้าย 5.*ขวา 6/);
 await stage.evaluate(btn=>btn.setAttribute('data-qa-same-preview','true'));
 await act(trigger('section'));
 const search=popup('section').getByRole('combobox');
 if(page.viewportSize()!.width<=600){await expect(popup('section')).toBeFocused();await expect(search).not.toBeFocused();await act(search);}
 await search.fill('ตอนทดสอบ');await expect(popup('section').getByRole('option')).toHaveCount(1);
 await act(popup('section').getByRole('button',{name:'ล้างคำค้น'}));
 await expect(search).toHaveValue('');await expect(search).toBeFocused();
 await search.press('Escape');
 await expect(trigger('section')).toBeFocused();await expect(dialog).toBeVisible();
 await expect(stage).toHaveAttribute('data-qa-same-preview','true');
 await expect(changes).toHaveAttribute('data-qa-row-changes','1');
 const region=dialog.getByRole('region',{name:'ตารางตรวจสอบบัญชีเขตทาง'});
 await expect(region).toHaveAttribute('tabindex','0');
 expect(await region.evaluate(el=>Array.from(el.querySelectorAll('th,td')).every(cell=>getComputedStyle(cell).whiteSpace==='nowrap'&&getComputedStyle(cell).textOverflow!=='ellipsis'))).toBe(true);
 if(page.viewportSize()!.width<=600){
  expect(await region.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  await region.focus();await region.press('ArrowRight');
  await expect.poll(()=>region.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 }
 await choose('section',/0042.*0201/);
 await expect(stage).not.toHaveAttribute('data-qa-same-preview','true');
 await choose('section',/0042.*0202/);
 await expect(changes).toHaveAttribute('data-qa-row-changes','3');
 expect([stages,commits]).toEqual([[],[]]);
 await dialog.locator('[data-hw-close-import-dialog]').click();await open();
 await expect(sectionNative).toHaveValue(otherSection.id);
 await expect(preview).toContainText('0201');
 await upload('fallback-fixture.csv',fallback);
 await expect(preview).toContainText('0202');await expect(preview).toContainText(/10\+300.*10\+450/);
 await expect(stage).toBeEnabled();
 expect([stages,commits]).toEqual([[],[]]);
 await act(stage);
 await expect.poll(()=>stages.length).toBe(1);
 await expect(trigger('section')).toBeDisabled();
 await expect(commit).toBeDisabled();
 expect(stages[0]).toMatchObject({kind:'row_csv',default_section_id:otherSection.id,rows:[{normalized:{section_id:otherSection.id,km_start_m:10300,km_end_m:10450}}]});
 expect(stages[0]).not.toHaveProperty('survey_year');
 stageGate.resolve();
 await expect(commit).toBeEnabled();
 expect(commits).toEqual([]);
 await act(commit);
 await expect.poll(()=>commits.length).toBe(1);
 await expect(trigger('section')).toBeDisabled();
 expect(commits).toEqual([{requested_batch_id:'synthetic-batch'}]);
 commitGate.resolve();
 await expect(trigger('section')).toBeEnabled();
 await expect(commit).toBeDisabled();
 expect(unexpected).toEqual([]);
});

test('ROW CSV blocks old Stage and Commit during replacement and explicitly stages only the winning file',async({page,hasTouch})=>{
 const {stages,commits,stageGate,commitGate,unexpected,historyRefreshes}=await mock(page,true);
 await page.addInitScript(()=>{
  const original=File.prototype.text;
  File.prototype.text=function(){
   if(!this.name.startsWith('pending-'))return original.call(this);
   const state=window as RowCsvWindow;
   const queue=state.qaFinishRowRead??={};
   return new Promise((resolve,reject)=>{
    queue[this.name]=async ok=>{if(ok)resolve(await original.call(this));else reject(new Error('INTERNAL_FILE_READ_FIXTURE'));};
   });
  };
 });
 const {dialog,upload}=await studio(page);
 const act=(node:ReturnType<Page['locator']>)=>hasTouch?node.tap():node.click();
 const stage=dialog.locator('[data-hw-action=stage-import]'),commit=dialog.locator('[data-hw-action=commit-import]');
 const pending=dialog.getByRole('status').filter({hasText:'กำลังอ่านไฟล์เขตทางใหม่'});
 const release=async(name:string,ok:boolean)=>{
  await page.waitForFunction(key=>typeof (window as RowCsvWindow).qaFinishRowRead?.[key]==='function',name);
  await page.evaluate(({name,ok})=>(window as RowCsvWindow).qaFinishRowRead![name](ok),{name,ok});
 };
 const file=(name:string)=>dialog.getByText(name,{exact:true});
 await upload('first-A.csv',explicit);
 await expect(file('first-A.csv')).toBeVisible();
 await expect(stage).toBeEnabled();

 await upload('pending-B-fail.csv',explicit.replace('10+100','10+300').replace('10+250','10+450'));
 await expect(pending).toBeVisible();await expect(stage).toBeDisabled();await expect(commit).toBeDisabled();
 await stage.dispatchEvent('click');
 await release('pending-B-fail.csv',false);
 await expect(pending).toBeHidden();await expect(dialog.getByRole('alert').filter({hasText:'อ่านไฟล์เขตทางใหม่ไม่สำเร็จ ยังไม่เปลี่ยนไฟล์เดิม'})).toBeVisible();
 await expect(file('first-A.csv')).toBeVisible();
 await expect(dialog).not.toContainText('INTERNAL_FILE_READ_FIXTURE');
 await expect(stage).toBeEnabled();expect([stages,commits]).toEqual([[],[]]);

 stageGate.resolve();
 await act(stage);await expect(commit).toBeEnabled();
 expect(stages).toHaveLength(1);
 expect(stages[0]).toMatchObject({file_name:'first-A.csv'});
 const wire=(stages[0] as {rows:{normalized:Record<string,unknown>,raw?:unknown}[]}).rows[0];
 expect(wire).not.toHaveProperty('raw');
 expect(wire.normalized).not.toHaveProperty('side');
 expect(wire.normalized).not.toHaveProperty('legal_reference');
 await upload('pending-B-old.csv',explicit.replace('10+100','10+500').replace('10+250','10+650'));
 await expect(pending).toBeVisible();await expect(commit).toBeDisabled();
 const historyActions=['open','commit','discard'].map(action=>dialog.locator('[data-hw-'+action+'-batch=qa-history]'));
 const mapping=dialog.locator('.hw-mapping-details');
 await mapping.locator('summary').click();
 for(const control of [
  commit,dialog.locator('[data-hw-action=discard-import]'),
  ...historyActions,
  mapping.locator('[data-hw-action=apply-mapping]'),mapping.locator('[data-hw-action=reset-mapping]')
 ]){
  await expect(control).toBeDisabled();await control.dispatchEvent('click');
 }
 await expect(dialog.locator('#hw-imp-dataset-ver')).toHaveCount(0);
 for(const input of [mapping.locator('[data-hw-map-source]').first()]){
  await expect(input).toBeDisabled();
  await input.evaluate(el=>{(el as HTMLInputElement).value='FORCED-PENDING-EDIT';el.dispatchEvent(new Event('input',{bubbles:true}));});
 }
 const reads=historyRefreshes();
 await act(dialog.locator('[data-hw-action=refresh-batches]'));
 await expect.poll(historyRefreshes).toBeGreaterThan(reads);
 await expect(pending).toBeVisible();await expect(commit).toBeDisabled();
 await expect(dialog.locator('#hw-imp-dataset-ver')).toHaveCount(0);
 expect([commits,unexpected]).toEqual([[],[]]);
 await upload('pending-C-win.csv',explicit.replace('10+100','10+700').replace('10+250','10+950'));
 await expect(pending).toBeVisible();await expect(stage).toBeDisabled();await expect(commit).toBeDisabled();
 await release('pending-C-win.csv',true);
 await expect(file('pending-C-win.csv')).toBeVisible();
 await expect(pending).toBeHidden();
 await release('pending-B-old.csv',true);
 await expect(dialog).not.toContainText('pending-B-old.csv');
 await expect(commit).toBeDisabled();await expect(stage).toBeEnabled();
 expect(stages).toHaveLength(1);expect(commits).toEqual([]);
 await act(stage);await expect(commit).toBeEnabled();
 expect(stages).toHaveLength(2);
 expect(stages[1]).toMatchObject({file_name:'pending-C-win.csv',rows:[{normalized:{section_id:section.id,km_start_m:10700,km_end_m:10950}}]});
 commitGate.resolve();
 await act(commit);
 await expect.poll(()=>commits.length).toBe(1);
 expect(commits).toEqual([{requested_batch_id:'synthetic-batch-2'}]);expect(unexpected).toEqual([]);
});

test('ROW CSV digest failure unlocks only the original draft',async({page})=>{
 const {stages,commits,unexpected}=await mock(page);
 await page.addInitScript(()=>{
  const original=crypto.subtle.digest.bind(crypto.subtle);
  let previouslyDeferred=false;
  crypto.subtle.digest=function(algorithm,data){
   if(!(data instanceof Uint8Array)||!new TextDecoder().decode(data).includes('10+777'))return original(algorithm,data);
   if(previouslyDeferred)return Promise.reject(new Error('INTERNAL_DIGEST_FIXTURE'));
   previouslyDeferred=true;
   return new Promise((_,reject)=>{(window as RowCsvWindow).qaRejectRowDigest=()=>reject(new Error('INTERNAL_DIGEST_FIXTURE'));});
  };
 });
 const {dialog,upload}=await studio(page);
 await upload('first-A.csv',explicit);
 await expect(dialog.getByText('first-A.csv',{exact:true})).toBeVisible();
 await upload('pending-digest.csv',explicit.replace('10+100','10+777').replace('10+250','10+999'));
 const pending=dialog.getByRole('status').filter({hasText:'กำลังอ่านไฟล์เขตทางใหม่'});
 await expect(pending).toBeVisible();
 await page.waitForFunction(()=>typeof (window as RowCsvWindow).qaRejectRowDigest==='function');
 await expect(dialog.locator('[data-hw-action=stage-import]')).toBeDisabled();
 await page.evaluate(()=> (window as RowCsvWindow).qaRejectRowDigest!());
 await expect(pending).toBeHidden();
 await expect(dialog.getByRole('alert')).toContainText('อ่านไฟล์เขตทางใหม่ไม่สำเร็จ');
 await expect(dialog).not.toContainText('INTERNAL_DIGEST_FIXTURE');
 await expect(dialog.getByText('first-A.csv',{exact:true})).toBeVisible();
 await expect(dialog.getByText('pending-digest.csv',{exact:true})).toHaveCount(0);
 await expect(dialog.locator('[data-hw-action=stage-import]')).toBeEnabled();
 expect([stages,commits,unexpected]).toEqual([[],[],[]]);
});

test('checked ROW CSV keeps fractional stations and refuses staging on the old capability',async({page})=>{
 const {stages,commits,unexpected,stageGate,enableDecimal}=await mock(page);
 const {dialog,upload}=await studio(page);
 const csv='route_code,section_code,km_start,km_end,distance_km,row_width_left_m,row_width_right_m\n0042,0201,10+100.01,10+100.25,0.00024,8,9\n';
 await upload('synthetic-decimal.csv',csv);
 await expect(dialog.locator('[data-table-owner=highways-import-preview]')).toContainText('10+100.01 – 10+100.25');
 await expect(dialog.getByText(/ระยะทางที่ผ่าน 0\.00024 กม\./)).toBeVisible();
 const stage=dialog.locator('[data-hw-action=stage-import]');
 await stage.click();
 await expect(dialog.getByText(/ฐานข้อมูลบัญชีเขตทางยังไม่รองรับทศนิยมของหลัก กม\./).first()).toBeVisible();
 expect(stages).toEqual([]);
 enableDecimal();stageGate.resolve();
 await stage.click();
 await expect.poll(()=>stages.length).toBe(1);
 expect(stages[0]).toMatchObject({rows:[{normalized:{km_start_m:10100.01,km_end_m:10100.25,length_m:.24}}]});
 expect(commits).toEqual([]);expect(unexpected).toEqual([]);
});

test('ROW CSV matches multiple explicit sections and never fills partial codes from a retained legacy default',async({page})=>{
 const {stages,commits,unexpected}=await mock(page);
 const {dialog,upload}=await studio(page);
 const preview=dialog.locator('[data-table-owner=highways-import-preview]');
 const stage=dialog.locator('[data-hw-action=stage-import]');
 const header='route_code,section_code,km_start,km_end,row_width_left_m,row_width_right_m';
 const rows='0042,0201,10+100,10+250,5,6\n0042,0202,10+300,10+450,7,8\n';
 await upload('complete.csv',header+'\n'+rows);
 await expect(preview.locator('tbody tr')).toHaveCount(2);
 await expect(preview).toContainText('0042 / 0201');
 await expect(preview).toContainText('0042 / 0202');
 await expect(stage).toBeEnabled();
 await dialog.locator('.hw-row-csv-fallback summary').click();
 const trigger=dialog.locator('#hw-row-import-section-trigger');
 await trigger.click();
 await page.locator('#hw-row-import-section-popup').getByRole('option',{name:/0042.*0201/}).click();
 await upload('partial.csv',header+'\n0042,,10+500,10+550,9,10\n');
 await expect(preview.locator('tbody tr.hw-row-error')).toHaveCount(1);
 await expect(stage).toBeDisabled();
 await upload('wrong.xml','<xml/>');
 await expect(dialog.getByRole('alert').filter({hasText:'กรุณาเลือกไฟล์บัญชีเขตทางนามสกุล .csv'})).toBeVisible();
 await expect(dialog).toHaveAccessibleName('นำเข้าบัญชีเขตทาง (CSV)');
 expect([stages,commits,unexpected]).toEqual([[],[],[]]);
});
