import {expectMobileManageAtRight} from './mobile-manage-position';
import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const asset={id:'qa-hist',routeNumber:'42',controlSection:'0201',sectionName:'QA History Asset'};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],settings:{roadSections:[asset]}}));
const route={id:'qa-r',route_code:'0042',official_name:'QA Route',is_active:true};
const section={id:'qa-s',route_id:route.id,section_code:'0201',section_name:'QA History Section',km_start_m:10000,km_end_m:12000,is_active:true};
const reg={routes:[route],sections:[section],audit:[]};
const history={assets:[asset],asset,years:[2569],fundingSources:[{id:'DOH',name:'QA'}],contractRegistry:[],unlinkedContracts:0};
async function mock(page:import('@playwright/test').Page,records:object[]=[],writes:string[]=[]){
 await page.context().route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  const rpc=u.pathname.split('/').at(-1);
  if(['pn2_load_screen','pn2_load_scope'].includes(rpc??''))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_load_asset_history')return r.fulfill({json:{...history,assets:[{...asset,contractCount:records.length}],contractRegistry:records}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:reg});
  if(rpc==='pn2_highway_list_segments')return r.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batch:null,rows:[]}});
  if(rpc?.startsWith('pn2_')&&!rpc.includes('_load_')&&!rpc.includes('_list_')&&!rpc.includes('_distance_'))writes.push(rpc);
  return r.abort();
 });
}
test.describe('asset-history module stays off the initial route',()=>{
 test.use({serviceWorkers:'block'});
 test('dashboard does not load it but direct history route does',async({page})=>{
  const reads:string[]=[],errors:string[]=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/asset-history-page.js'))reads.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  await mock(page);
  await page.goto('/');
  await expect(page.locator('.dash-kpis').first()).toBeVisible();
  expect(reads).toHaveLength(0);
  await page.goto('/asset-history');
  await expect(page.getByRole('heading',{name:'ประวัติทรัพย์สิน',exact:true})).toBeVisible();
  await expect(page.locator('[name=historyAsset]')).toBeAttached();
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
 });
});
test('direct asset history route opens from precache while offline',async({page,context})=>{
 await mock(page);
 await page.goto('/');
 await expect(page.locator('.dash-kpis').first()).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:20000}).toBe(true);
 await context.setOffline(true);
 await page.goto('/asset-history',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'ประวัติทรัพย์สิน',exact:true})).toBeVisible({timeout:20000});
});

for(const width of [320,390])for(const mode of ['light','dark']){
 test('asset history management is rightmost at '+width+'px ('+mode+')',async({page},info)=>{
  test.skip(info.project.name!=='mobile-390');
  await page.setViewportSize({width,height:844});
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  await mock(page);
  await page.goto('/asset-history');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  await expectMobileManageAtRight(page,'assetHistory');
 });
}

test.describe('Asset History central row actions',()=>{
 test.use({serviceWorkers:'block'});
 test('View appears in Manage only, opens the correct row and restores focus',async({page})=>{
  const writes:string[]=[];
  const records=[['1','QA-AH-1/2569','งานสมมุติรายการแรก'],['2','QA-AH-2/2569','งานสมมุติรายการที่สอง']].map(([id,contract,title])=>({id,contract,title,acceptanceDate:'2026-10-01',year:2569,funding:'DOH',note:'หมายเหตุ '+id,segments:[{routeNumber:'42',controlSection:'0201',sectionName:'QA History Asset',kmStart:'10+000',kmEnd:'11+000',direction:'LT'}]}));
  await mock(page,records,writes);
  await page.goto('/asset-history');
  const table=page.locator('.asset-history-table'),row=table.locator('tbody tr[data-select-id="2"]'),eye=row.locator('[data-row-details]'),cell=row.locator('td.management-column'),manage=page.locator('.selection-toolbar[data-selection-for^="assetHistory:"] [data-selection-mode]');
  await expect(row).toBeVisible();
  await expect(table.locator('thead th.management-column')).toHaveText('จัดการ');
  await expect(row.locator('td').filter({hasText:'หมายเหตุ 2'}).locator('button')).toHaveCount(0);
  await expect(eye).toHaveCount(1);await expect(eye).toBeHidden();
  await expect(row.locator('button.contract-link')).toHaveCount(1);
  await manage.click();
  await expect(table).toHaveClass(/selection-active/);
  await expect(cell.locator('.row-actions > button')).toHaveCount(1);
  await expect(cell.locator('.row-actions > [data-row-details]')).toBeVisible();
  const alignment=await cell.evaluate(el=>{
   const c=el.getBoundingClientRect(),btn=el.querySelector('button')!.getBoundingClientRect(),style=getComputedStyle(el);
   return {mobile:innerWidth<=640,center:Math.abs((c.left+c.right-btn.left-btn.right)/2),right:Math.abs(c.right-parseFloat(style.paddingRight)-btn.right),leftGap:btn.left-c.left};
  });
  expect(alignment.mobile?alignment.right:alignment.center).toBeLessThanOrEqual(2);
  expect(alignment.leftGap).toBeGreaterThanOrEqual(0);
  await eye.press('Enter');
  await expect(page.locator('#modal .contract-dossier')).toContainText('QA-AH-2/2569');
  await expect(page.locator('#modal .contract-dossier')).not.toContainText('QA-AH-1/2569');
  await expect(page.locator('#modal :is([data-row-detail-edit],[data-row-detail-delete],[data-toggle-detail-tools],[data-manage-people])')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden();await expect(eye).toBeFocused();
  await manage.click();
  await expect(eye).toBeHidden();
  await expect(row.locator('button.contract-link')).toBeVisible();
  expect(writes).toEqual([]);
 });
});
