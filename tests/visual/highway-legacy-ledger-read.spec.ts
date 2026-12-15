import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[{id:'legacy-fixture'}],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-legacy-route',route_code:'0042',official_name:'Fixture',is_active:true};
const section={id:'qa-legacy-section',route_id:route.id,section_code:'0201',section_name:'Fixture',
 km_start_m:10000,km_end_m:20000,is_active:true};
const canonical={section_id:section.id,side:'both',km_start_m:10000,km_end_m:12000,is_active:true};
const samples=[
 {key:'snake',marker:{source_system:'synthetic_phase2_sample'}},
 {key:'camel',marker:{sourceSystem:'synthetic_phase2_sample'}},
 {key:'flag',marker:{isReadOnlySample:true}}
];

test('fresh Roadnet ledger reads do not show explicitly marked legacy samples',async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const forbidden:string[]=[];
 const reads:string[]=[];
 await page.route('**/*',request=>{
  const rpc=new URL(request.request().url());
  if(rpc.origin===origin)return request.continue();
  if(!rpc.hostname.endsWith('.supabase.co'))return request.abort();
  const method=rpc.pathname.split('/').at(-1)!;
  if(method==='pn2_load_screen')return request.fulfill({json:workspace});
  if(method==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(method==='pn2_highway_list_import_batch')return request.fulfill({json:{batches:[]}});
  if(method==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(method==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=request.request().postDataJSON();
   reads.push(kind);
   const valid={...canonical,id:'qa-'+kind+'-canonical'};
   return request.fulfill({json:{kind,section_id:section_id??null,segments:[valid,...samples.map(({key,marker},i)=>({...valid,id:'qa-'+kind+'-'+key,km_start_m:13000+i*2000,km_end_m:14000+i*2000,...marker}))]}});
  }
  forbidden.push(method);
  return request.abort();
 });
 await page.goto(new URL('highways',baseURL!.replace(/\/?$/,'/')).href);
 for(const kind of ['pavement','row']){
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible())await table.click();
  await expect(page.locator('[data-hw-select-'+kind+'="qa-'+kind+'-canonical"]')).toBeVisible();
  for(const {key} of samples)await expect(page.locator('[data-hw-select-'+kind+'="qa-'+kind+'-'+key+'"]')).toHaveCount(0,{timeout:1500});
 }
 expect(reads).toEqual(expect.arrayContaining(['pavement','row']));
 expect(forbidden).toEqual([]);
});
