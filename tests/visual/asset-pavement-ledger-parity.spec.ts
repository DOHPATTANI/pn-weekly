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
].map(record=>({section_id:section.id,is_active:true,survey_year:2569,side:'both',road_type:'ทางหลัก',province_name:'ปัตตานี',surface_type:'AC.',width_m:null,...record}));
test.use({serviceWorkers:'block'});
test('virtual diagram and pavement detail table use canonical locality and per-lane surfaces',async({page})=>{
 const unexpected:string[]=[];
 await page.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(['127.0.0.1','localhost'].includes(u.hostname))return r.continue();
  if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen'||rpc==='pn2_load_scope')return r.fulfill({json:workspace});
  if(rpc==='pn2_load_asset_history')return r.fulfill({json:{asset,assets:[{...asset,contractCount:1}],contractRegistry:[contract],years:[2569],fundingSources:[],unlinkedContracts:0}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=r.request().postDataJSON();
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
 await expect(diagram.locator('title').filter({hasText:/77\+300.*77\+811.*L4:ไม่ระบุ.*R4:ไม่ระบุ/})).toHaveCount(1);
 await expect(diagram.locator('rect[fill="url(#concSlabPat)"]')).toHaveCount(1);
 await page.locator('#toggle-ah-segments').click();
 const table=page.locator('#ah-pavement-table');
 const rows=table.locator('tbody tr');
 await expect(rows).toHaveCount(3);
 const row=rows.filter({hasText:'77+300 – 77+811'});
 await expect(row.locator('.hw-pav-route')).toContainText('ทล. 0042 · 0201');
 await expect(row.locator('.hw-pav-chain')).toContainText('ระยะทาง 0.511 กม.');
 const surface=row.locator('.hw-pav-surface');
 await expect(surface).toContainText('8 ช่อง · ซ้าย 4 / ขวา 4');
 await expect(surface).toContainText('เกาะกลางแบบดินถมยกขึ้น · 1.4 ม.');
 await expect(surface).toContainText('L1:Conc L2:AC. L3:AC. / R1:AC. R2:AC. R3:AC.');
 await expect(surface).not.toContainText(/L4:|R4:/);
 await expect(row.locator('.hw-pav-location')).toHaveText('ต.โคกโพธิ์ · อ.โคกโพธิ์ · จ.ปัตตานี');
 await expect(table.getByRole('button',{name:/ดูรายละเอียด/})).toHaveCount(0);
 await expect(table.locator('[data-row-details]')).toHaveCount(0);
 expect(unexpected).toEqual([]);
});
