import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';

const fixture=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],reports:[],contractors:[{id:'QA-contractor',name:'Synthetic contractor'}],
 supervisors:[{id:'QA-person',name:'Synthetic Person',position:'Synthetic Position',personRoles:['inspection']}],
 contractRegistry:[{id:'QA-child-contract',year:2569,funding:'DOH',contract:'QA-CHILD/2569',title:'Synthetic draft isolation',sourceId:'123456',contractorId:'QA-contractor',contractorRaw:'Synthetic contractor',
 workCode:'31200',deliveryDate:'2026-01-18',acceptanceDate:'2026-01-20',segments:[{routeNumber:'0042',controlSection:'0201',highwaySectionId:'qa-section',sectionName:'Fixture',kmStart:'10+020',kmEnd:'10+035',direction:'LT'}],start:'2026-01-01',originalEnd:'2026-12-31',end:'2026-12-31',duration:365,contractValue:100000,payment:'รอส่งมอบงาน',
 personnelAssignments:[{group:'inspection',personId:'QA-person',name:'Synthetic Person',position:'Synthetic Position',duty:'ประธาน',ordinal:1}],
 extensions:[{id:'QA-ext',reference:'QA approval record',approved:false,sequence:1,type:'extend',days:7,previousEnd:'2026-12-31',end:'2026-12-31'}]}],settings:{}}));
test.use({serviceWorkers:'block'});
test('warranty control emits one confirmed ISO value; cancel and blank never write an estimate',async({page})=>{
 const base=fixture(),patches:any[]=[],unknown:string[]=[];
 const original=structuredClone(base.contractRegistry[0]);
 let current=original;
 const asset={id:'qa-section',routeNumber:'0042',controlSection:'0201',sectionName:'Fixture',contractCount:1};
 const app=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const config=app.match(/const DEFAULT_CONFIG=\{[^\n]+?\};/)?.[0];
 if(!config)throw Error('Synthetic config fixture cannot be bound');
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());if(!['127.0.0.1','localhost'].includes(url.hostname))return route.abort();
  if(url.pathname.endsWith('/app.js'))return route.fulfill({contentType:'text/javascript; charset=utf-8',body:app.replace(config,()=> 'const DEFAULT_CONFIG='+JSON.stringify({url:url.origin,key:'pn-fixture-only'})+';')});
  if(!url.pathname.startsWith('/rest/v1/rpc/'))return route.continue();
  if(route.request().headers().apikey!=='pn-fixture-only')throw Error('Unexpected synthetic config');
  const rpc=url.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return route.fulfill({json:{...base,revision:patches.length,contractRegistry:[current]}});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_record_activity')return route.fulfill({json:{}});
  if(rpc==='pn2_load_asset_history')return route.fulfill({json:{asset,assets:[asset],years:[2569],revision:patches.length,contractRegistry:[current]}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[{id:'qa-route',route_code:'0042',official_name:'Fixture',is_active:true}],sections:[{id:'qa-section',route_id:'qa-route',section_code:'0201',section_name:'Fixture',km_start_m:10000,km_end_m:12000,is_active:true}],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1'||rpc==='pn2_highway_list_segments')return route.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_patch_workspace'){
   const patch=route.request().postDataJSON();patches.push(patch);
   current=patch.changes.collections.contractRegistry.upsert[0];
   return route.fulfill({json:{revision:patches.length}});
  }
  unknown.push(rpc);return route.abort();
 });
 await page.goto('/asset-history');
 const status=page.locator('tr[data-select-id="QA-child-contract"] [data-history-warranty]');
 const edit=async()=>{await page.locator('button[data-history-contract="QA-child-contract"]').click();await page.locator('[data-history-warranty-edit]').click();await expect(page.locator('#contract-form')).toBeVisible();};
 await expect(status).toContainText('ค่าประมาณ');
 const dialog=page.locator('#modal'),date=dialog.locator('[name=warrantyExpiryDate]'),confirm=page.locator('[data-confirm-action-popup]');
 const save=async()=>{await dialog.getByRole('button',{name:'บันทึกสัญญา',exact:true}).click();await expect(confirm).toHaveCount(1);};
 await edit();
 await expect(date).toHaveValue('');
 await date.fill('2028-02-29');
 await expect(dialog.locator('[name=warrantyExpiryDate]+.thai-date-text')).toHaveText('29 กุมภาพันธ์ 2571');
 await save();expect(patches).toHaveLength(0);
 await confirm.locator('[data-action-confirm-cancel]').click();
 expect(patches).toHaveLength(0);
 await expect(date).toHaveValue('2028-02-29');
 await save();await confirm.locator('[data-action-confirm-submit]').click();
 await expect.poll(()=>patches.length).toBe(1);
 expect(current.warrantyExpiryDate).toBe('2028-02-29');
 for(const key of ['id','funding','year','contract','start','end'] as const)expect(current[key]).toEqual(original[key]);
 await expect(dialog).not.toHaveAttribute('open','');
 await expect(status).toContainText('29/02/2571');await expect(status).not.toContainText('ค่าประมาณ');
 await edit();
 await expect(date).toHaveValue('2028-02-29');
 await date.fill('');await save();expect(patches).toHaveLength(1);
 await confirm.locator('[data-action-confirm-submit]').click();
 await expect.poll(()=>patches.length).toBe(2);
 expect(current).not.toHaveProperty('warrantyExpiryDate');
 await expect(status).toContainText('ค่าประมาณ');
 expect(unknown.filter(s=>s.startsWith('pn2_')&&!s.startsWith('pn2_load_'))).toEqual([]);
});
