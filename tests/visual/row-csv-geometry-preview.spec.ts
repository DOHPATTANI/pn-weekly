import {test,expect} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const route={id:'qa-route-preview',route_code:'0042',official_name:'Test highway',is_active:true};
const section={id:'qa-sec-preview',route_id:route.id,section_code:'0201',section_name:'Test section',km_start_m:70000,km_end_m:74000,is_active:true};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const line=(x,y)=>({type:'LineString',coordinates:[[x,6],[y,6]]});
const records=[
 {id:'qa-row-1',section_id:section.id,side:'both',km_start_m:70000,km_end_m:71000,row_width_left_m:20,row_width_right_m:21,legal_reference:'Keep',is_active:true,geometry:line(101,101.01),geometry_revision:5,updated_at:'2026-12-01T00:00:00Z'},
 {id:'qa-row-2',section_id:section.id,side:'both',km_start_m:72000,km_end_m:73000,row_width_left_m:20,row_width_right_m:20,is_active:true,geometry:line(101.02,101.03),geometry_revision:5,updated_at:'2026-12-01T00:00:00Z'}
];
test.use({serviceWorkers:'block'});
test('ROW CSV geometry review previews insert and approved identity change without writes or commit control',async({page})=>{
 const bad:string[]=[];let scopedReads=0;
 await page.context().route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname)&&r.request().method()==='GET')return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return r.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const request=r.request().postDataJSON();
   if(request.requested_kind==='row'&&request.requested_section_id===section.id)scopedReads++;
   return r.fulfill({json:{segments:request.requested_kind==='row'?records:[]}});
  }
  bad.push(rpc??'unknown');return r.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
 await page.locator('[data-hw-row-geometry-preview]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('[name=routeId]').selectOption(route.id);
 await form.locator('[name=sectionId]').selectOption(section.id);
 const geom=(x,y)=>'"'+JSON.stringify(line(x,y)).replaceAll('"','""')+'"';
 const csv=[
 'route_code,section_code,km_start,km_end,side,previous_km_start,previous_km_end,geometry_geojson,row_width_left_m,row_width_right_m,legal_reference',
 '0042,0201,70+000,71+000,both,,,'+geom(101,101.011)+',,,',
 '0042,0201,71+000,72+000,both,,,'+geom(101.011,101.02)+',,,',
 '0042,0201,72+000,73+000,both,,,,,,'
 ].join('\n');
 await form.locator('[name=file]').setInputFiles({name:'geometry-preview.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await form.locator('[data-csv-prepare]').click();
 const preview=form.locator('[data-row-geometry-preview]');
 await expect(preview).toContainText('เพิ่มช่วง 1');
 await expect(preview).toContainText('แทนแนวเส้น 1');
 await expect(preview).toContainText('คงเดิม 1');
 const change=preview.locator('details').first();
 await change.locator('summary').click();
 await expect(change).toHaveAttribute('open','');
 await expect(change.locator('svg')).toBeVisible();
 for(const kind of ['old','new']){
  const line=await change.locator('svg [data-line='+kind+']').evaluate(node=>{
   const css=getComputedStyle(node);return {length:(node as SVGGeometryElement).getTotalLength(),shown:css.visibility==='visible'&&css.display!=='none',stroke:parseFloat(css.strokeWidth),dashed:css.strokeDasharray!=='none'};
  });
  expect(line.length).toBeGreaterThan(0);
  expect(line.shown&&line.stroke>0).toBe(true);
  expect(line.dashed).toBe(kind==='old');
 }
 await expect(change).not.toContainText('กว้างซ้าย');
 await expect(form.locator('[data-hw-action="confirm-csv-review"]')).toHaveCount(0);
 expect(scopedReads).toBe(1);
 expect(bad).toEqual([]);
});

test('ROW preview rejects a scoped response containing another section, with no commit flow',async({page})=>{
 const requests:string[]=[];
 await page.context().route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname)&&r.request().method()==='GET')return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return r.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const q=r.request().postDataJSON();
   if(q.requested_kind==='row'&&q.requested_section_id){
    requests.push(q.requested_section_id);
    return r.fulfill({json:{segments:[{...records[0],section_id:'wrong-section'}]}});
   }
   return r.fulfill({json:{segments:q.requested_kind==='row'?records:[]}});
  }
  requests.push(rpc??'unknown');
  return r.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 await page.locator('.hw-transfer-menu summary').filter({hasText:/^นำเข้า$/}).click();
 await page.locator('[data-hw-row-geometry-preview]').click();
 const form=page.locator('#pn-csv-form');
 await form.locator('[name=routeId]').selectOption(route.id);
 await form.locator('[name=sectionId]').selectOption(section.id);
 const csv='route_code,section_code,km_start,km_end,side\n0042,0201,70+000,71+000,both';
 await form.locator('[name=file]').setInputFiles({name:'wrong-scope-response.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await form.locator('[data-csv-prepare]').click();
 await expect(form.locator('[data-csv-message]')).toContainText('ยังดึงข้อมูลเดิมของตอนควบคุมนี้ไม่ได้');
 await expect(form.locator('[data-row-geometry-preview],[data-hw-action="confirm-csv-review"]')).toHaveCount(0);
 expect(requests).toEqual([section.id]);
});
