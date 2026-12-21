import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
test.use({serviceWorkers:'block'});
const line=(lat:number)=>({type:'LineString',coordinates:[[101.2,lat],[101.21,lat]]});
const route={id:'route-only',route_code:'0042',official_name:'สายทางทดสอบ',is_active:true};
const section={id:'active',route_id:route.id,section_code:'0201',section_name:'ตอนใช้งาน',km_start_m:0,km_end_m:1000,reference_geom:line(6.8),is_active:true,km_direction_status:'ascending'};
const held={...section,id:'held',section_code:'0202',section_name:'ตอนยังไม่ยืนยัน',km_start_m:1000,km_end_m:2000,reference_geom:line(6.81)};
const row={id:'row-001',section_id:section.id,km_start_m:0,km_end_m:1000,side:'both',row_width_left_m:15,row_width_right_m:25,geometry:line(6.8)};
const pavement={id:'pav-001',section_id:section.id,km_start_m:0,km_end_m:1000,side:'both',surface_type:'AC',road_type:'ทางหลัก',survey_year:2569,geometry:line(6.8)};
const mock=`
 class Polyline{constructor(points){this.points=points;}}
 window.longdo={Layers:{NORMAL:'mock'},Polyline,Marker:class{},Map:class{
  constructor({placeholder}){
   const root=document.createElement('div');root.dataset.mockBase='';
   placeholder.append(root);
   const draw=overlay=>{
    if(!Array.isArray(overlay.points)||!overlay._sectionId)return;
    const stroke=document.createElement('span');stroke.dataset.fixtureLine=overlay._sectionId;
    stroke.dataset.startLat=String(overlay.points[0].lat);root.append(stroke);overlay._el=stroke;
   };
   this.Overlays={add:draw,remove:overlay=>overlay._el?.remove()};
   this.Event={bind:(type,fn)=>{if(type==='ready')queueMicrotask(fn)},unbind(){}};
   this.bound=box=>{root.dataset.boundLat=String(box.minLat)};
   this.zoom=()=>10;
  }
 }};`;
for(const scenario of ['loaded','unavailable','off'] as const){
 test('Operational source: '+scenario,async({page})=>{
  const state=applyWorkCodeCatalog(normalizeState({version:1,revision:1,projects:[],contractors:[],years:[2569],reports:[],
   settings:{highwayConfig:{longdoApiKey:'synthetic-qa-only',features:{operationalSourceMaps:scenario!=='off'}}}}));
  let requested=0;const unexpected:string[]=[];
  await page.route('**/*',async r=>{
   const request=r.request(),url=new URL(request.url());
   if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
   if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return r.fulfill({contentType:'text/javascript',body:mock});
   if(!url.hostname.endsWith('.supabase.co'))return r.abort();
   const name=url.pathname.split('/').at(-1);
   if(name==='pn2_load_screen'||name==='pn2_load_scope')return r.fulfill({json:state});
   if(name==='pn2_load_branding')return r.fulfill({json:{}});
   if(name==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section,held],audit:[]}});
   if(name==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
   if(name==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
   if(name==='pn2_highway_list_segments'){
    const kind=request.postDataJSON().requested_kind;
    return r.fulfill({json:{kind,section_id:null,segments:kind==='row'?[row]:[pavement]}});
   }
   if(name==='pn2_highway_read_operational_source_v1'){
    requested++;
    if(scenario!=='loaded')return r.fulfill({status:404,json:{code:'PGRST202',message:'No source fixture'}});
    return r.fulfill({json:{operational_source_v1:{
      section_lines:[{section_id:section.id,km_start_m:0,km_end_m:1000,side:'left',geometry:line(6.9)},
       {section_id:section.id,km_start_m:0,km_end_m:1000,side:'right',geometry:line(7)},
       {section_id:held.id,km_start_m:1001,km_end_m:2000,side:'both',geometry:line(7.2)}],
      pavement_lines:[{segment_id:pavement.id,section_id:section.id,km_start_m:0,km_end_m:1000,side:'left',geometry:line(7.1)}]
    }}});
   }
   unexpected.push(name??'unknown');return r.abort();
  });
  await page.goto('/highways');
  const layer=page.locator('[data-mock-base]');
  const stroke=(id:string)=>layer.locator('[data-fixture-line="'+id+'"]');
  const active=(mode:string)=>page.locator('[data-hw-tab="'+mode+'"]').click();
  for(const tab of ['routes','sections']){
   await active(tab);await expect(layer).toBeAttached();
   if(scenario==='loaded'){
    await expect(layer.locator('[data-fixture-line="active"][data-start-lat="6.9"]')).not.toHaveCount(0);
    await expect(layer.locator('[data-fixture-line="active"][data-start-lat="7"]')).not.toHaveCount(0);
    await expect(layer).toHaveAttribute('data-bound-lat','6.9');
    await expect(stroke(held.id)).toHaveCount(0);
    await expect(page.locator('[data-hw-operational-partial]')).toContainText('1 จาก 2');
    if(tab==='sections'){
     const action=page.locator('[data-hw-show-section-map="held"]');
     if(!await action.isVisible())await page.locator('[data-highway-table-manage]').click();
     await action.click();
     await expect(layer).toHaveAttribute('data-bound-lat','6.9');
     await expect(stroke(held.id)).toHaveCount(0);
    }
   }else if(scenario==='unavailable'){
    await expect(stroke(section.id)).toHaveCount(0);
    await expect(page.locator('[data-hw-operational-empty]')).toBeAttached();
   }else{
    await expect(layer.locator('[data-fixture-line="active"][data-start-lat="6.8"]')).not.toHaveCount(0);
   }
  }
  await active('pavement');await expect(layer).toBeAttached();
  if(scenario==='loaded') await expect(layer.locator('[data-fixture-line="pav-001"][data-start-lat="7.1"]')).not.toHaveCount(0);
  else if(scenario==='unavailable') await expect(stroke('pav-001')).toHaveCount(0);
  else await expect(layer.locator('[data-fixture-line="pav-001"][data-start-lat="6.8"]')).not.toHaveCount(0);
  await active('row');await expect(layer.locator('[data-fixture-line="row-001"][data-start-lat="6.8"]')).not.toHaveCount(0);
  expect(requested).toBe(scenario==='off'?0:1);
  expect(unexpected).toEqual([]);
 });
}
