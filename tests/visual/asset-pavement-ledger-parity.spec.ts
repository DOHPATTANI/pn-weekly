import {expect,test} from '@playwright/test';
import {applyWorkCodeCatalog,normalizeState} from '../../app.js';
const route={id:'qa-route-42',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-section-0201',route_id:route.id,section_code:'0201',section_name:'นาจวก - ดอนยาง',km_start_m:69759,km_end_m:90000,is_active:true};
const asset={id:'qa-asset-0201',routeNumber:'42',controlSection:'0201',sectionName:section.section_name};
const contract={id:'qa-contract',contract:'QA-0201',title:'สัญญาทดสอบ',year:2569,funding:'DOH',segments:[{routeNumber:'42',controlSection:'0201',sectionName:section.section_name,kmStart:'69+759',kmEnd:'77+300',direction:'LT'}]};
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,years:[2569],projects:[],contractRegistry:[contract],reports:[],settings:{}}));
const pavement=[
 {id:'qa-a',km_start_m:69759,km_end_m:77300,lanes_left:1,lanes_right:1,tambon_name:'โคกโพธิ์',amphoe_name:'โคกโพธิ์',lane_details:[{lane:'L1',surface_type:'AC.'},{lane:'R1',surface_type:'AC.'}]},
 {id:'qa-b',km_start_m:77300,km_end_m:77811,lanes_left:4,lanes_right:4,tambon_name:'โคกโพธิ์',amphoe_name:'โคกโพธิ์',median_type:'เกาะกลางแบบดินถมยกขึ้น',median_width_m:1.4,
  lane_details:['L1','L2','L3','R1','R2','R3'].map(lane=>({lane,surface_type:lane==='L1'?'Conc':'AC.'}))},
 {id:'qa-c',km_start_m:77811,km_end_m:78700,lanes_left:4,lanes_right:4,tambon_name:'มะกรูด',amphoe_name:'โคกโพธิ์'},
 {id:'qa-left',km_start_m:78700,km_end_m:79000,lanes_left:1,lanes_right:0,side:'left',road_type:'ทางขนาน',lane_details:[{lane:'L1',surface_type:'AC.'}]},
 {id:'qa-right',km_start_m:79000,km_end_m:79300,lanes_left:0,lanes_right:1,side:'right',road_type:'ทางขนาน',lane_details:[{lane:'R1',surface_type:'AC.'}]},
].map(record=>({section_id:section.id,section_name:'ชื่อคัดลอกเดิม',section_code:'0999',route_code:'0077',is_active:true,survey_year:2569,side:'both',road_type:'ทางหลัก',province_name:'ปัตตานี',surface_type:'AC.',width_m:null,...record}));
test.use({serviceWorkers:'block'});
test('virtual diagram and pavement detail table use canonical locality and per-lane surfaces',async({page},info)=>{
 if(process.env.PN_ASSET_TEST_WIDTH)await page.setViewportSize({width:Number(process.env.PN_ASSET_TEST_WIDTH),height:900});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),process.env.PN_ASSET_TEST_THEME==='dark'?'dark':'light');
 const unexpected:string[]=[], scoped:string[]=[];
 const renamed='ชื่อตอนควบคุมหลังปรับปรุง';
 let rename=false;
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return r.fulfill({json:workspace});
  if(rpc==='pn2_load_asset_history')return r.fulfill({json:{asset,assets:[{...asset,contractCount:1}],contractRegistry:[contract],years:[2569],fundingSources:[],unlinkedContracts:0}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[rename?{...route,official_name:'ชื่อทางหลวงหลังปรับปรุง'}:route],sections:[rename?{...section,section_name:renamed}:section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:pavement.map(({id,section_id,side,km_start_m,km_end_m,survey_year,is_active,road_type,lanes_left,lanes_right})=>({id,section_id,side,km_start_m,km_end_m,survey_year,is_active,road_type,lanes_left,lanes_right}))}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=r.request().postDataJSON();
   if(kind==='pavement'&&section_id)scoped.push(section_id);
   return r.fulfill({json:{kind,section_id:section_id??null,segments:kind==='pavement'?pavement.filter(p=>!section_id||p.section_id===section_id):[]}});
  }
  unexpected.push(rpc??'');
  return r.abort();
 });
 await page.goto('/asset-history');
 const diagram=page.locator('#roadViewport');
 await expect(diagram.getByText('สูงสุด 4 ช่อง',{exact:true})).toHaveCount(2);
 await expect(diagram.locator('title').filter({hasText:/ต\.โคกโพธิ์.*อ\.โคกโพธิ์.*จ\.ปัตตานี/})).toHaveCount(1);
 await expect(diagram.locator('title').filter({hasText:/^ต\.มะกรูด.*อ\.โคกโพธิ์.*จ\.ปัตตานี.*78\+700/})).toHaveCount(1);
 await expect(diagram.locator('title').filter({hasText:/77\+300.*77\+811.*ซ้ายทาง:.*L4 ไม่ระบุ.*ขวาทาง:.*R4 ไม่ระบุ/})).toHaveCount(1);
 await expect(diagram.locator('rect[fill="url(#concSlabPat)"]')).toHaveCount(1);
 await page.locator('#toggle-ah-segments').click();
 const table=page.locator('#ah-pavement-table');
 const rows=table.locator('tbody tr');
 await expect(rows).toHaveCount(5);
 const row=rows.filter({hasText:'77+300 – 77+811'});
 await expect(row.locator('.hw-pav-route')).toContainText('ทล. 0042 · 0201');
 await expect(row.locator('.hw-pav-route')).toContainText(section.section_name);
 await expect(row.locator('.hw-pav-route')).not.toContainText('ชื่อคัดลอกเดิม');
 await expect(row.locator('.hw-pav-chain')).toContainText('ระยะทาง 0.511 กม.');
 const surface=row.locator('.hw-pav-surface');
 await expect(surface.locator('.hw-pav-lane-count')).toHaveText('จำนวนช่องจราจร');
 await expect(surface).toContainText('ซ้าย 4 · ขวา 4 · ทางหลัก');
 await expect(row.locator('.hw-pav-total')).toHaveText('8');
 await expect(surface).toContainText('เกาะกลางแบบดินถมยกขึ้น · 1.4 ม.');
 const left=surface.getByRole('list',{name:'ซ้ายทาง'}),right=surface.getByRole('list',{name:'ขวาทาง'});
 await expect(left.getByRole('listitem')).toHaveText(['L1Conc','L2AC.','L3AC.']);
 await expect(right.getByRole('listitem')).toHaveText(['R1AC.','R2AC.','R3AC.']);
 expect(await surface.getByRole('listitem',{name:/ช่อง 4/}).count()).toBe(0);
 await expect(rows.first().locator('.hw-pav-lane-chip')).toHaveText(['L1AC.','R1AC.']);
 await expect(rows.first().locator('.hw-pav-lane-summary').first()).toHaveText('ซ้าย 1 · ขวา 1 · ทางหลัก');
 await expect(rows.first().locator('.hw-pav-total')).toHaveText('2');
 await expect(rows.nth(2).locator('.hw-pav-lane-chip')).toHaveCount(0);
 for(const [fixture,heading,other,lane] of [['qa-left','ซ้ายทาง','ขวาทาง','L1'],['qa-right','ขวาทาง','ซ้ายทาง','R1']]){
  const one=rows.and(page.locator('[data-asset-pavement-segment="'+fixture+'"]'));
  await expect(one.getByRole('list',{name:heading}).getByRole('listitem')).toHaveText([lane+'AC.']);
  await expect(one.getByRole('list',{name:other})).toHaveCount(0);
 }
 await expect(row.locator('.hw-pav-location')).toHaveText('จ.ปัตตานี · อ.โคกโพธิ์ · ต.โคกโพธิ์');
 await expect(table.getByRole('button',{name:/ดูรายละเอียด/})).toHaveCount(0);
 await expect(table.locator('[data-row-details]')).toHaveCount(0);
 expect(await table.evaluate(el=>({frame:el.scrollWidth<=el.clientWidth+1,page:document.documentElement.scrollWidth<=innerWidth+1}))).toEqual({frame:true,page:true});
 await info.attach('asset-history-grouped-lanes',{body:await table.screenshot(),contentType:'image/png'});
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const mobileTable=page.locator('[data-hw-mobile-pane="table"]');
 if(await mobileTable.isVisible())await mobileTable.click();
 const registry=page.locator('[data-table-owner="highways-pavement"]');
 const registryRow=registry.locator('[data-hw-select-pavement="qa-b"]');
 await expect(registryRow.locator('.hw-pav-lane-count')).toHaveText('8 ช่องจราจร');
 await expect(registryRow.locator('.hw-pav-lane-summary').first()).toHaveText('ซ้าย 4 · ขวา 4 · ทางหลัก');
 await expect(registryRow.locator('.hw-pav-total')).toContainText('ซ้าย 4 · ขวา 4 · ทางหลัก');
 await expect(registryRow.locator('.hw-pav-lane-count')).toHaveCount(1);
 await expect(registryRow.locator('.hw-pav-surface .hw-pav-lane-missing')).toHaveText(['ไม่ระบุผิวทาง 1 ช่อง','ไม่ระบุผิวทาง 1 ช่อง']);
 await expect(registryRow.locator('.hw-pav-lane-chip')).toHaveText(['L1Conc','L2AC.','L3AC.','R1AC.','R2AC.','R3AC.']);
 await expect(registry.locator('.hw-surface-pill')).toHaveCount(0);
 expect(await registry.evaluate(el=>({frame:el.scrollWidth<=el.parentElement!.clientWidth+1,page:document.documentElement.scrollWidth<=innerWidth+1}))).toEqual({frame:true,page:true});
 await info.attach('registry-grouped-lanes',{body:await registry.screenshot(),contentType:'image/png'});
 const laneSignature=async(table:typeof registry)=>table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[
  row.getAttribute('data-asset-pavement-segment')??row.getAttribute('data-hw-select-pavement'),
  row.querySelector('.hw-pav-lane-summary')?.textContent,
  [...row.querySelectorAll('.hw-pav-lane-chip')].map(chip=>chip.textContent)
 ]));
 const before=await laneSignature(registry);
 expect(before).toHaveLength(5);
 rename=true;
 await page.goto('/asset-history');
 const disclosure=page.locator('#toggle-ah-segments');
 if(await disclosure.getAttribute('aria-expanded')!=='true')await disclosure.click();
 await expect(table.locator('.hw-pav-route').first()).toContainText(renamed);
 expect(await laneSignature(table)).toEqual(before);
 await expect(table).not.toContainText(/ชื่อคัดลอกเดิม|qa-section-0201|qa-route-42/);
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 if(await mobileTable.isVisible())await mobileTable.click();
 await expect(registry.locator('.hw-pav-route').first()).toContainText(renamed);
 expect(await laneSignature(registry)).toEqual(before);
 await expect(registry).not.toContainText(/ชื่อคัดลอกเดิม|qa-section-0201|qa-route-42/);
 expect(scoped).toEqual([section.id,section.id]);
 expect(unexpected).toEqual([]);
});
