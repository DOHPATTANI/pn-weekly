import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const assets=[
 {id:'qa-s',routeNumber:'0042',controlSection:'0201',sectionName:'ตอนทดสอบหนึ่ง',contractCount:2},
 {id:'qa-sb',routeNumber:'0043',controlSection:'0302',sectionName:'ตอนทดสอบสอง',contractCount:2}
];
const routes=assets.map((a,i)=>({id:'qa-r'+i,route_code:a.routeNumber,official_name:'สายทดสอบ '+i,is_active:true}));
const sections=assets.map((a,i)=>({id:a.id,route_id:'qa-r'+i,section_code:a.controlSection,section_name:a.sectionName,km_start_m:10000,km_end_m:12000,is_active:true}));
const groups=[{id:'DOH',name:'งบกรมทางหลวง'},{id:'PROVINCE',name:'งบจังหวัด'}];
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569,2568],projects:[],reports:[],settings:{roadSections:assets,highwayConfig:{features:{longdoMap:false}}}}));
type Read={requested_route:string|null;requested_control:string|null;requested_year:number|null;requested_funding:string|null};
test.use({serviceWorkers:'block'});
async function fixture(page:Page, hold?:(read:Read)=>Promise<void>|undefined, rejectLayout?:()=>Promise<void>){
 await page.addInitScript(()=>localStorage.setItem('pn-weekly-filters',JSON.stringify({year:2569,funding:'DOH'})));
 const reads:Read[]=[],network:string[]=[],unexpected:string[]=[],downloads:string[]=[];
 page.on('download',item=>downloads.push(item.suggestedFilename()));
 await page.context().route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=u.pathname.split('/').at(-1)!;network.push(rpc);
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_load_asset_history'){
   const body=r.request().postDataJSON() as Read;reads.push(body);await hold?.(body);
   const asset=assets.find(x=>x.routeNumber===body.requested_route&&x.controlSection===body.requested_control)||assets[0];
   const year=body.requested_year??2569;
   const funding=body.requested_funding??'DOH';
   const contractRegistry=[...['LT','RT'].map((direction,i)=>({id:'qa-'+direction,contract:'QA-'+funding+'-'+year+'-'+direction,title:'ประวัติทดสอบ '+i,workCode:i?'20510':'11100',warrantyExpiryDate:i?'2020-01-01':'2028-12-31',acceptanceDate:'2026-10-01',year,funding,actualCost:5000,segments:[{routeNumber:asset.routeNumber,controlSection:asset.controlSection,sectionName:asset.sectionName,kmStart:'10+000',kmEnd:'11+000',direction}]}))];
   return r.fulfill({json:{asset,assets,years:[2569,2568],fundingSources:groups,contractRegistry,unlinkedContracts:0}});
  }
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes,sections,audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){const q=r.request().postDataJSON();return r.fulfill({json:{kind:q.requested_kind,section_id:q.requested_section_id??null,segments:[]}});}
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  if(rejectLayout&&rpc==='pn2_patch_workspace'){await rejectLayout();return r.fulfill({status:409,json:{code:'40001',message:'QA layout save was rejected'}});}
  unexpected.push(rpc);return r.abort();
 });
 await page.goto('/asset-history');
 await expect(page.locator('.asset-history-table')).toContainText('QA-DOH-2569-LT');
 await expect(page.locator('.ah-filter-card')).toHaveClass(/pn-shared-contract-filter/);
 await expect(page.locator('.ah-filter-card #history-search')).toBeVisible();
 const disclosure=page.getByRole('button',{name:'ตัวกรอง',exact:true});
 if(await disclosure.count()&&(await disclosure.getAttribute('aria-expanded'))!=='true')await disclosure.click();
 return {reads,network,unexpected,downloads};
}

test('Asset History choices keep latest group/year, scoped section, and local side',async({page,hasTouch})=>{
 let release!:()=>void;
 const slow=new Promise<void>(resolve=>{release=resolve;});
 try{
  const {reads,network,unexpected,downloads}=await fixture(page,r=>r.requested_year===2568&&r.requested_funding==='DOH'?slow:undefined);
  const trigger=(key:string)=>page.locator('#history-choice-'+key+'-trigger');
  const native=(key:string)=>page.locator('select[name='+key+']');
  const popup=(key:string)=>page.locator('#history-choice-'+key+'-popup');
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  const pick=async(key:string,option:RegExp)=>{
   await press(trigger(key));await press(popup(key).getByRole('option',{name:option}));
   await expect(trigger(key)).toBeFocused();
  };
  for(const key of ['historyFunding','historyYear','historyAsset','historySide']){
   await expect(trigger(key)).toBeVisible();await expect(native(key)).toBeHidden();
  }
  expect(reads[0]).toMatchObject({requested_year:2569,requested_funding:'DOH'});
  await expect(trigger('historyFunding')).toContainText('ตามแถบหัว');
  await expect(trigger('historyYear')).toContainText('ตามแถบหัว');
  const initial=network.length;
  const current=await native('historyAsset').inputValue();
  await press(trigger('historyAsset'));
  const search=popup('historyAsset').getByRole('combobox');
  if(page.viewportSize()!.width<=600)await press(search);
  for(const query of ['0043','ตอนทดสอบสอง']){
   await search.fill(query);
   await expect(popup('historyAsset').getByRole('option')).toHaveText([/0043.*0302.*ตอนทดสอบสอง/]);
  }
  await press(popup('historyAsset').getByRole('button',{name:'ล้างคำค้น'}));
  await expect(search).toHaveValue('');
  await search.press('Escape');await expect(trigger('historyAsset')).toBeFocused();
  await pick('historyAsset',/0042.*0201/);await expect(native('historyAsset')).toHaveValue(current);
  expect(network).toHaveLength(initial);
  const before=reads.length;
  await pick('historyYear',/2568/);
  await expect.poll(()=>reads.length).toBe(before+1);
  await pick('historyFunding',/งบจังหวัด/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-PROVINCE-2568-LT');
  expect(reads.slice(before)).toMatchObject([{requested_year:2568,requested_funding:'DOH'},{requested_year:2568,requested_funding:'PROVINCE'}]);
  await expect(trigger('historyFunding')).toBeFocused();
  const oldResponse=page.waitForResponse(r=>r.url().includes('/pn2_load_asset_history')&&r.request().postDataJSON()?.requested_year===2568&&r.request().postDataJSON()?.requested_funding==='DOH');
  release();await (await oldResponse).finished();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(native('historyFunding')).toHaveValue('PROVINCE');await expect(native('historyYear')).toHaveValue('2568');
  await expect(page.locator('.asset-history-table')).toContainText('QA-PROVINCE-2568-LT');
  const routeStart=reads.length;
  await pick('historyAsset',/0043.*0302/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-PROVINCE-2568-LT');
  await expect(trigger('historyAsset')).toBeFocused();
  expect(reads.slice(routeStart)).toEqual([{requested_route:'0043',requested_control:'0302',requested_year:2568,requested_funding:'PROVINCE'}]);
  const sideStart=network.length;
  await pick('historySide',/^ซ้ายทาง$/);
  await expect(native('historySide')).toHaveValue('left');
  await expect(page.locator('.asset-history-table')).toContainText('QA-PROVINCE-2568-LT');
  await expect(page.locator('.asset-history-table')).not.toContainText('QA-PROVINCE-2568-RT');
  await pick('historySide',/ทุกฝั่งทาง|ทั้งหมด/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-PROVINCE-2568-RT');
  expect(network).toHaveLength(sideStart);
  const resetStart=reads.length;
  await pick('historyFunding',/ทุกกลุ่มงบ|ทั้งหมด/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-DOH-2568-LT');
  await pick('historyYear',/ทุกปีงบประมาณ|ทั้งหมด/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-DOH-2569-LT');
  expect(reads.slice(resetStart)).toMatchObject([{requested_year:2568,requested_funding:null},{requested_year:null,requested_funding:null}]);
  const go=(view:string)=>page.locator('#nav [data-view='+view+']').evaluate(node=>(node as HTMLButtonElement).click());
  await go('dashboard');
  await expect(page.locator('#institutional-scope #year')).toHaveValue('2569');
  await expect(page.locator('#institutional-scope #funding-select')).toHaveValue('DOH');
  await page.locator('#institutional-scope #year').selectOption('2568');
  await go('assetHistory');
  const disclosure=page.getByRole('button',{name:'ตัวกรอง',exact:true});
  if(await disclosure.count()&&(await disclosure.getAttribute('aria-expanded'))!=='true')await disclosure.click();
  await expect(native('historyYear')).toHaveValue('all');
  await expect(native('historyFunding')).toHaveValue('all');
  const inheritStart=reads.length;
  await pick('historyYear',/ตามแถบหัว.*2568/);
  await expect(page.locator('.asset-history-table')).toContainText('QA-DOH-2568-LT');
  expect(reads.slice(inheritStart)).toMatchObject([{requested_year:2568,requested_funding:null}]);
  expect(unexpected).toEqual([]);expect(downloads).toEqual([]);
 }finally{release();}
});

test('Asset History Excel extent is a preview-only draft and restores dialog focus',async({page,hasTouch})=>{
 const {network,unexpected,downloads}=await fixture(page);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 const launcher=page.locator('#history-preview'),modal=page.locator('#modal[open]');
 const extent=modal.locator('#history-excel-scope-trigger'),scope=modal.locator('select[name=historyExcelScope]');
 await expect(launcher).toBeEnabled();
 await press(launcher);
 await expect(modal.locator('#history-print')).toBeEnabled();
 await expect(scope).toBeHidden();await expect(scope).toHaveValue('current');
 const anchor=modal.locator('#history-excel'),popup=modal.locator('#history-excel-scope-popup');
 const before=await anchor.evaluate(e=>e.offsetTop);
 const count=network.length;
 await press(extent);
 expect(await anchor.evaluate(e=>e.offsetTop)).toBe(before);
 await press(popup.getByRole('option',{name:'ทุกตอนควบคุม',exact:true}));
 await expect(scope).toHaveValue('all');await expect(extent).toBeFocused();
 await press(extent);
 const search=popup.getByRole('combobox');
 if(page.viewportSize()!.width<=600)await press(search);
 await search.fill('ไม่พบ');
 await press(popup.getByRole('button',{name:'ล้างคำค้น'}));
 await search.press('Escape');await expect(extent).toBeFocused();
 await expect(scope).toHaveValue('all');await expect(modal).toBeVisible();
 await extent.press('Escape');await expect(modal).toHaveCount(0);await expect(launcher).toBeFocused();
 await press(launcher);await expect(modal.locator('#history-print')).toBeEnabled();
 await expect(scope).toHaveValue('current');
 await press(modal.locator('#history-layout'));
 await expect(modal.locator('#history-layout-form')).toBeVisible();
 await expect(extent).toHaveCount(0);
 await press(modal.locator('[data-close]').first());
 await expect(modal).toHaveCount(0);await expect(launcher).toBeFocused();
 expect(network).toHaveLength(count);expect(unexpected).toEqual([]);expect(downloads).toEqual([]);
});

test('Asset History layout keeps the shared busy close guard and restores focus after rejection',async({page,hasTouch})=>{
 let release!:()=>void;
 const pending=new Promise<void>(resolve=>release=resolve);
 const {network,unexpected,downloads}=await fixture(page,undefined,()=>pending);
 const press=(l:Locator)=>hasTouch?l.tap():l.click();
 const launcher=page.locator('#history-preview'),modal=page.locator('#modal[open]');
 try{
  await press(launcher);
  await press(modal.locator('#history-layout'));
  const form=modal.locator('#history-layout-form'),save=form.locator('[type=submit]'),close=modal.locator('[data-close]').first();
  const width=form.locator('[name=historyWidth0]');
  await width.fill('99');
  await press(save);
  await expect.poll(()=>network.filter(rpc=>rpc==='pn2_patch_workspace').length).toBe(1);
  await expect(form).toHaveAttribute('aria-busy','true');
  await press(close);
  await expect(form).toBeVisible();
  await width.press('Escape');
  await expect(form).toBeVisible();
  await expect(width).toHaveValue('99');
  await expect(save).toBeDisabled();
  release();
  await expect(form.locator('.form-error')).toContainText('QA layout save was rejected');
  await expect(save).toBeEnabled();
  await width.press('Escape');
  await expect(form).toBeVisible();
  await press(close);
  await expect(modal).toHaveCount(0);
  await expect(launcher).toBeFocused();
  expect(network.filter(rpc=>rpc==='pn2_patch_workspace')).toHaveLength(1);
  expect(unexpected).toEqual([]);expect(downloads).toEqual([]);
 }finally{release();}
});

for(const finish of ['dismiss','select'])test('Asset History keeps an active search through a pending read and disposes it on teardown ('+finish+')',async({page,hasTouch})=>{
 let release!:()=>void;
 const slow=new Promise<void>(resolve=>{release=resolve;});
 try{
  const {reads,unexpected,downloads}=await fixture(page,r=>r.requested_year===2568?slow:undefined);
  const press=(l:Locator)=>hasTouch?l.tap():l.click();
  const trigger=page.locator('#history-choice-historyAsset-trigger');
  const popup=page.locator('#history-choice-historyAsset-popup'),search=popup.getByRole('combobox');
  const before=reads.length;
  await press(page.locator('#history-choice-historyYear-trigger'));
  await press(page.locator('#history-choice-historyYear-list').getByRole('option',{name:/2568/}));
  await expect.poll(()=>reads.length).toBe(before+1);
  await press(trigger);if(page.viewportSize()!.width<=600)await press(search);
  await search.fill('0043');
  await expect(search).toBeFocused();
  const response=page.waitForResponse(r=>r.url().includes('/pn2_load_asset_history')&&r.request().postDataJSON()?.requested_year===2568);
  release();await (await response).finished();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await expect(search).toBeFocused();await expect(search).toHaveValue('0043');
  await expect(popup.getByRole('option')).toHaveText([/0043.*0302/]);
  if(finish==='dismiss')await search.press('Escape');
  else await press(popup.getByRole('option',{name:/0043.*0302/}));
  await expect(page.locator('.asset-history-table')).toContainText('QA-DOH-2568-LT');
  await expect(trigger).toBeFocused();
  expect(reads).toHaveLength(before+(finish==='dismiss'?1:2));
  if(finish==='select')expect(reads.at(-1)).toMatchObject({requested_route:'0043',requested_control:'0302',requested_year:2568});
  await press(trigger);
  const oldPopup=await popup.elementHandle(),oldTrigger=await trigger.elementHandle();
  // Use the normal route owner via controlled DOM activation while the phone sheet blocks background pointer taps.
  await page.locator('#nav [data-view=dashboard]').evaluate(node=>(node as HTMLButtonElement).click());
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  expect(await oldPopup!.evaluate(node=>({connected:node.isConnected,hidden:(node as HTMLElement).hidden}))).toEqual({connected:false,hidden:true});
  await oldTrigger!.evaluate(node=>(node as HTMLButtonElement).click());
  expect(await oldPopup!.evaluate(node=>(node as HTMLElement).hidden)).toBe(true);
  expect(unexpected).toEqual([]);expect(downloads).toEqual([]);
 }finally{release();}
});

test('Asset History work code and actual warranty date refine local rows without extra RPC',async({page})=>{
 const {network,unexpected}=await fixture(page);
 const before=network.length,table=page.locator('.asset-history-table');
 const pick=async(key:string,label:RegExp)=>{await page.locator('#history-choice-'+key+'-trigger').click();await page.locator('#history-choice-'+key+'-popup').getByRole('option',{name:label}).click();};
 await expect(table).toContainText('QA-DOH-2569-LT');await expect(table).toContainText('QA-DOH-2569-RT');
 await pick('historyWorkCode',/^11100$/);await expect(table).toContainText('QA-DOH-2569-LT');await expect(table).not.toContainText('QA-DOH-2569-RT');
 await pick('historyWarrantyStatus',/^หมดประกัน$/);await expect(table).toContainText('ยังไม่มีโครงการ');
 await pick('historyWorkCode',/^ทุกรหัสงาน$/);await expect(table).toContainText('QA-DOH-2569-RT');await expect(table).not.toContainText('QA-DOH-2569-LT');
 expect(network.length).toBe(before);expect(unexpected).toEqual([]);
});
