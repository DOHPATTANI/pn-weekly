import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});

const workspace=applyWorkCodeCatalog(normalizeState({
 version:1,revision:7,projects:[],contractors:[],years:[2569],reports:[{id:'qa-weekly'}],
 settings:{highwayConfig:{features:{longdoMap:false}}}
}));
const route={id:'qa-route',route_code:'0042',official_name:'QA fixture',is_active:true};
const section={id:'qa-section',route_id:route.id,section_code:'0201',section_name:'QA fixture',
 km_start_m:10000,km_end_m:20000,is_active:true};
const canonical={section_id:section.id,section_name:'QA stale title',route_code:'0077',section_code:'0999',side:'both',km_start_m:10000,km_end_m:12000,is_active:true,
 row_width_left_m:8,row_width_right_m:9,legal_reference:'QA legal reference',geometry_revision:2,
 geometry:{type:'LineString',coordinates:[[101,6.7],[101.01,6.7]]}};
const hostAnchor=' get zoomToHighwaySection(){return zoomToHighwaySection;}\n},{deferRowReads:true,deferPavementReads:true});';

for (const deferRow of [false,true]) test('actual app shell Roadnet '+(deferRow?'deferred ROW default':'eager comparison'),async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const reads:string[]=[];
 let pavementProjections=0, renamed=false;
 const writes:string[]=[];
 const errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.origin===origin){
   if(!deferRow&&url.pathname.endsWith('/app.js')){
    const response=await r.fetch();
    const app=await response.text();
    expect(app.split(hostAnchor).length).toBe(2);
    return r.fulfill({response,body:app.replace(hostAnchor,hostAnchor.replace('deferRowReads:true','deferRowReads:false'))});
   }
   return r.continue();
  }
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return r.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[renamed?{...route,official_name:'QA current route renamed'}:route],sections:[renamed?{...section,section_name:'QA current section renamed'}:section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1'){
   pavementProjections++;
   const {section_id,side,km_start_m,km_end_m,is_active}=canonical;
   return r.fulfill({json:{kind:'pavement-distance-v1',segments:[{id:'qa-pavement',section_id,side,km_start_m,km_end_m,is_active}]}});
  }
  if(rpc==='pn2_highway_list_segments'){
   const kind=req.postDataJSON().requested_kind;
   reads.push(kind);
   return r.fulfill({json:{kind,section_id:null,segments:[{...canonical,id:'qa-'+kind}]}});
  }
  if(rpc?.startsWith('pn2_load_'))return r.fulfill({json:null});
  writes.push(String(rpc));return r.abort();
 });
 await page.goto(new URL('highways',baseURL!.replace(/\/?$/,'/')).href);
 const show=async(kind:string)=>{
  await page.locator('[data-hw-tab="'+kind+'"]').click();
  const table=page.locator('[data-hw-mobile-pane=table]');
  if(await table.isVisible())await table.click();
  await expect(page.locator('[data-hw-select-'+kind+'="qa-'+kind+'"]')).toBeVisible();
 };
 await expect.poll(()=>pavementProjections).toBe(1);
 expect(reads.filter(r=>r==='pavement')).toHaveLength(0);
 await show('pavement');
 expect(reads.filter(r=>r==='pavement')).toHaveLength(1);
 expect(reads.filter(r=>r==='row')).toHaveLength(deferRow?0:1);
 await show('row');
 const row=page.locator('[data-hw-select-row="qa-row"]');
 await expect(row).toContainText('QA fixture');
 await expect(row).toContainText('0042');
 await expect(row).toContainText('0201');
 await expect(row).not.toContainText(/QA stale title|0077|0999|qa-section/);
 expect(reads).toEqual(deferRow?['pavement','row']:['row','pavement']);
 await show('pavement');
 await show('row');
 expect(reads).toEqual(deferRow?['pavement','row']:['row','pavement']);
 await expect(row).toContainText('8 / 9');
 await expect(row).toContainText('รวม ~17 ม.');
 await expect(row).toContainText('QA legal reference');
 await expect(row).toContainText('GeoJSON v2');
 const values=()=>row.evaluate(el=>[...(el as HTMLTableRowElement).cells].slice(1,6).map(cell=>cell.textContent?.trim()));
 const before=await values();
 renamed=true;
 await page.reload();
 await expect.poll(()=>pavementProjections).toBe(2);
 await show('row');
 await expect(row).toContainText('QA current section renamed');
 await expect(row).not.toContainText(/QA stale title|QA fixture|qa-section|0077|0999/);
 await expect(row).toContainText('0042');
 await expect(row).toContainText('0201');
 expect(await values()).toEqual(before);
 expect(reads).toEqual(deferRow?['pavement','row','row']:['row','pavement','row']);
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});
