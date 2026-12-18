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
const canonical={section_id:section.id,section_name:'QA stale title',route_code:'0077',section_code:'0999',side:'both',km_start_m:10000,km_end_m:10052,is_active:true,
 row_width_left_m:20,row_width_right_m:20};
const hostAnchor=' get zoomToHighwaySection(){return zoomToHighwaySection;}\n},{deferRowReads:true,deferPavementReads:true});';

for (const deferRow of [false,true]) test('actual app shell Roadnet '+(deferRow?'deferred ROW default':'eager comparison'),async({page,baseURL})=>{
 const origin=new URL(baseURL!).origin;
 const reads:string[]=[];
 let pavementProjections=0;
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
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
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
 const row=page.locator('[data-hw-select-row="qa-row"]'),eye=row.locator('[data-row-details]');
 await expect(row).toContainText('QA fixture');
 await expect(row).toContainText('0042');
 await expect(row).toContainText('0201');
 await expect(row).not.toContainText(/QA stale title|0077|0999|qa-section/);
  await page.getByRole('button',{name:'จัดการ',exact:true}).click();
 await expect(eye).toBeVisible();
 await eye.click();
 const dialog=page.locator('#modal'), detail=dialog.locator('.pn-grouped-detail');
 await expect(dialog.getByRole('heading',{name:'รายละเอียดทะเบียนเขตทาง'})).toBeVisible();
 await expect(detail.getByRole('heading')).toHaveCount(4);
 await expect(detail).toContainText('0.052 กม. · 52 ม.');
 await expect(detail).toContainText('10+052');
 await expect(detail).toContainText('ประมาณ 40 ม.');
 await expect(detail.getByRole('heading',{name:'เอกสารอ้างอิง'}).locator('..')).toContainText('ยังไม่ระบุ');
 await expect(dialog.locator('[data-hw-popup-add],[data-row-detail-edit],[data-row-detail-delete]')).toHaveCount(3);
 const sizes=await detail.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
 expect(sizes.scroll-sizes.width).toBeLessThanOrEqual(1);
 await page.keyboard.press('Escape');
 await expect(dialog).toBeHidden();await expect(eye).toBeFocused();
 await eye.press('Enter');await dialog.locator('[data-row-detail-edit]').click();
 await expect(dialog.locator('form')).toBeVisible();
 await dialog.locator('.dialog-head [data-close]').click();await expect(dialog).toBeHidden();
 await eye.press('Enter');await dialog.locator('[data-row-detail-delete]').click();
 await expect(dialog.locator('#pn-row-archive')).toBeVisible();
 await dialog.locator('[data-row-archive-cancel]').click();await expect(dialog).toBeHidden();
 expect(reads).toEqual(deferRow?['pavement','row']:['row','pavement']);
 await show('pavement');
 await show('row');
 expect(reads).toEqual(deferRow?['pavement','row']:['row','pavement']);
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});
