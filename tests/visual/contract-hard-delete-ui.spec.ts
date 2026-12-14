import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const ids=['qa-hard-a','qa-hard-b'];
const initial=()=>applyWorkCodeCatalog(normalizeState({version:1,revision:7,years:[2569],projects:[],reports:[],
 contractRegistry:ids.map((id,i)=>({id,year:2569,funding:'DOH',contract:'QA-HARD-'+i,title:'Synthetic contract '+i,
  sourceId:'1000'+i,start:'2026-01-01',end:'2026-12-31',originalEnd:'2026-12-31',duration:365,contractValue:1000,extensions:[]})),settings:{}}));
test.use({serviceWorkers:'block'});
for(const mode of ['single','bulk','blocked'] as const)test('confirmed registry hard-delete: '+mode,async({page})=>{
 let data=initial();
 const writes:{rpc:string;body:Record<string,unknown>}[]=[],unexpected:string[]=[];
 let fullReads=0;
 await page.route('**/*',request=>{
  const u=new URL(request.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return request.continue();
  if(!u.hostname.endsWith('.supabase.co'))return request.abort();
  const rpc=u.pathname.split('/').at(-1)??'';
  if(rpc==='pn2_load_workspace'){fullReads++;return request.fulfill({json:data});}
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return request.fulfill({json:data});
  if(rpc==='pn2_load_branding')return request.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[],sections:[],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return request.fulfill({json:{batches:[]}});
  if(rpc==='pn2_delete_registry_contracts_v1'||rpc==='pn2_delete_registry_contract_v1'){
   const body=request.request().postDataJSON();writes.push({rpc,body});
   if(mode==='blocked')return request.fulfill({status:409,json:{code:'23503',message:'synthetic historical reference'}});
   const removed=mode==='bulk'?ids:[ids[0]];
   const revision=data.revision+removed.length;
   data={...data,revision,contractRegistry:data.contractRegistry.filter(r=>!removed.includes(r.id)),
    projects:data.projects.filter(p=>!removed.includes(p.registryId))};
   return request.fulfill({json:mode==='bulk'?{status:'deleted',count:2,revision}:{status:'deleted',registryId:ids[0],revision}});
  }
  unexpected.push(rpc);return request.abort();
 });
 await page.goto('/projects');
 const selection=page.locator('.selection-toolbar[data-selection-for^="registry:"]');
 const manage=selection.locator('[data-selection-mode]');
 await manage.click();
 const table=page.locator('[data-table-owner=registry]'),rows=table.locator('tbody tr[data-registry-row]');
 await expect(rows).toHaveCount(2);
 const open=async()=>{
  if(mode==='bulk'){
   for(const id of ids)await table.locator('tr[data-registry-row="'+id+'"] label.row-select-target').click();
   await selection.locator('[data-selection-delete]').click();
  }else await table.locator('[data-registry-delete="'+ids[0]+'"]').click();
 };
 await open();
 const modal=page.locator('#modal[open]');
 await expect(modal).toContainText('ลบถาวร');
 await expect(modal).toContainText('QA-HARD-0');
 expect(writes).toHaveLength(0);
 await modal.locator('[data-close]').click();
 await expect(modal).toHaveCount(0);
 expect(writes).toHaveLength(0);
 if(mode==='bulk')for(const id of ids)await table.locator('tr[data-registry-row="'+id+'"] label.row-select-target').click();
 await open();
 await modal.getByRole('button',{name:'ยืนยันลบ'}).click();
 const expected=mode==='bulk'?{requested_registry_ids:ids,expected_revision:7}:{requested_registry_id:ids[0],expected_revision:7};
 const expectedRpc=mode==='bulk'?'pn2_delete_registry_contracts_v1':'pn2_delete_registry_contract_v1';
 if(mode==='blocked'){
  await expect(modal.locator('.form-error')).toContainText('จึงไม่ได้ลบรายการใด');
  await expect(rows).toHaveCount(2);
  expect(fullReads).toBe(1);
 }else{
  await expect(modal).toHaveCount(0);
  await expect(rows).toHaveCount(mode==='bulk'?0:1);
  expect(fullReads).toBe(2);
 }
 expect(writes).toEqual([{rpc:expectedRpc,body:expected}]);
 expect(unexpected).toEqual([]);
});
