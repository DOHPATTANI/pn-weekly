import { readFile } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

test.use({serviceWorkers:'block'});
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const line=(x:number,y:number)=>({type:'LineString',coordinates:[[x,y],[x+.01,y+.01]]});
const roads=[{id:'qa-42',route_code:'0042',official_name:'ปัตตานี / นราธิวาส?',is_active:true},
 {id:'qa-43',route_code:'0043',official_name:'แนวเก่าที่ไม่อนุมัติ',is_active:true}];
const old=line(100,6);
const a={id:'qa-201',route_id:roads[0].id,section_code:'0201',section_name:'นาจวก & ดอนยาง',depot_id:'qa-depot',km_start_m:1000,km_end_m:5000,is_active:true,reference_geom:old};
const b={...a,id:'qa-202',section_code:'0202',section_name:'ดอนยาง - บ้านดี',km_start_m:6000,km_end_m:9000};
const oldOnly={...a,id:'qa-301',route_id:roads[1].id,section_code:'0301',section_name:'ไม่มีแนวอนุมัติ',depot_id:'outside'};
const noGeometry={...a,id:'qa-203',section_code:'0203',km_start_m:10000,km_end_m:12000,section_name:'ยังไม่มีแนวอนุมัติ'};
const rowLine=line(101.3,6.75),pavementLine=line(101.35,6.73),sectionLineA=line(101.05,6.66),sectionLineB=line(101.12,6.79);
const rowOwn={id:'qa-row',section_id:a.id,km_start_m:1000,km_end_m:1100,geometry:rowLine,side:'both',is_active:true,row_width_left_m:15,row_width_right_m:25,note:'PRIVATE-QA'};
const rowMissing={...rowOwn,id:'qa-row-missing',km_start_m:1100,km_end_m:1200,geometry:null};
const rowOutside={...rowOwn,id:'qa-row-outside',section_id:oldOnly.id,geometry:line(101.5,6.8)};
const pavementOwn={id:'qa-pavement',section_id:a.id,km_start_m:1300,km_end_m:1500,geometry:old,side:'both',is_active:true,survey_year:2569,surface_type:'AC.',road_type:'ทางหลัก',lanes_left:1,lanes_right:2};
const pavementMissing={...pavementOwn,id:'qa-pavement-missing',km_start_m:1500,km_end_m:1700,side:'left'};
const pavementRows=[pavementOwn,pavementMissing,...Array.from({length:10},(_,i)=>({...pavementMissing,id:'qa-pav-page-'+i,km_start_m:1800+i*100,km_end_m:1900+i*100}))];
const operational={
 section_lines:[{section_id:a.id,km_start_m:a.km_start_m,km_end_m:a.km_end_m,side:'both',geometry:sectionLineA},
  {section_id:b.id,km_start_m:b.km_start_m,km_end_m:b.km_end_m,side:'left',geometry:sectionLineB}],
 pavement_lines:[{segment_id:pavementOwn.id,section_id:a.id,km_start_m:pavementOwn.km_start_m,km_end_m:pavementOwn.km_end_m,side:'right',geometry:pavementLine},
  {segment_id:pavementMissing.id,section_id:a.id,km_start_m:pavementMissing.km_start_m,km_end_m:pavementMissing.km_end_m,side:'right',geometry:old}]
};
const stamp='2026-12-22_000102';

async function setup(page:Page,sourceEnabled=true){
 const unexpected:string[]=[], operationalReads:string[]=[];
 await page.clock.setFixedTime(new Date('2026-12-21T17:01:02Z'));
 await page.route('**/*',r=>{
  const req=r.request(),url=new URL(req.url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return r.continue();
  if(!url.hostname.endsWith('.supabase.co'))return r.abort();
  const rpc=url.pathname.split('/').at(-1)!;
  if(/^pn2_load_(screen|scope)$/.test(rpc))return r.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return r.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return r.fulfill({json:{routes:roads,sections:[a,b,oldOnly,noGeometry],audit:[],
   depot_assignment_v1:true,depots:[{id:'qa-depot',name:'โคกโพธิ์'},{id:'outside',name:'หนองจิก'}]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return r.fulfill({json:{kind:'pavement-distance-v1',segments:pavementRows}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:id}=req.postDataJSON();
   const segments=(kind==='row'?[rowOwn,rowMissing,rowOutside]:pavementRows).filter(x=>!id||x.section_id===id);
   return r.fulfill({json:{kind,section_id:id??null,segments}});
  }
  if(rpc==='pn2_highway_list_import_batch')return r.fulfill({json:{batches:[]}});
  if(rpc==='pn2_highway_read_operational_source_v1'){
   operationalReads.push(rpc);
   return sourceEnabled?r.fulfill({json:{operational_source_v1:operational}}):r.fulfill({status:404,json:{code:'PGRST202'}});
  }
  unexpected.push(rpc);return r.abort();
 });
 await page.goto('/highways');
 return {unexpected,operationalReads};
}
const dialogFor=(page:Page)=>page.locator('#modal[open]').filter({has:page.locator('[data-hw-gis-preview]')});
async function openTab(page:Page,kind:string){
 await page.locator('[data-hw-tab="'+kind+'"]').click();
 const tab=page.locator('[data-hw-tab="'+kind+'"]');
 await expect(tab).toHaveAttribute('aria-selected','true');
 const tablePane=page.locator('[data-hw-mobile-pane=table]');
 if(await tablePane.isVisible())await tablePane.click();
}
async function preview(page:Page,kind:string,id?:string){
 const tableButton='[data-hw-gis-export="'+kind+'"]'+(id?'[data-hw-gis-row-id="'+id+'"]':':not([data-hw-gis-row-id])');
 if(id){
  const manage=page.locator('[data-highway-table-manage]');
  await expect(manage).toBeVisible();
  if(!await page.locator(tableButton).isVisible())await manage.click();
 }else{
  const menu=page.locator('.hw-transfer-menu').filter({has:page.locator(tableButton)});
  await menu.locator('summary').click();
 }
 await page.locator(tableButton).click();
 const dialog=dialogFor(page);
 await expect(dialog).toBeVisible();
 return dialog;
}
async function download(page:Page,dialog:Locator,format:string,extension=format){
 await dialog.locator('[data-hw-gis-format]').selectOption(format);
 const [file]=await Promise.all([page.waitForEvent('download'),dialog.locator('[data-hw-gis-download]').click()]);
 expect(file.suggestedFilename()).toMatch(RegExp('_'+stamp+'\\.'+extension+'$'));
 const name=file.suggestedFilename();
 const bytes=await readFile(await file.path());
 await file.delete();
 return {name,bytes};
}
async function close(dialog:Locator){await dialog.locator('[data-hw-gis-preview] [data-modal-cancel]').click();await expect(dialog).toBeHidden();}

// Independent local ZIP reader supports the two permitted common ZIP methods and checks exact records.
function zipParts(bytes:Buffer){
 const result=new Map<string,Buffer>();
 let off=0;
 while(bytes.readUInt32LE(off)===0x04034b50){
  const method=bytes.readUInt16LE(off+8),size=bytes.readUInt32LE(off+18);
  const nameLength=bytes.readUInt16LE(off+26),extra=bytes.readUInt16LE(off+28);
  const name=bytes.subarray(off+30,off+30+nameLength).toString('utf8');
  const begin=off+30+nameLength+extra, end=begin+size;
  const source=bytes.subarray(begin,end);
  expect([0,8]).toContain(method);
  result.set(name,method===8?inflateRawSync(source):source);
  off=end;
 }
 expect(bytes.readUInt32LE(off)).toBe(0x02014b50);
 return result;
}
async function readKml(page:Page,bytes:Buffer){
 return page.evaluate(xml=>{
  const dom=new DOMParser().parseFromString(xml,'application/xml');
  if(dom.querySelector('parsererror'))throw Error('Malformed downloaded KML');
  if(dom.documentElement.namespaceURI!=='http://www.opengis.net/kml/2.2')throw Error('Unexpected KML namespace');
  return [...dom.querySelectorAll('Placemark')].map(p=>({
   attributes:Object.fromEntries([...p.querySelectorAll('ExtendedData Data')].map(x=>[x.getAttribute('name'),x.querySelector('value')?.textContent])),
   lines:[...p.querySelectorAll('LineString coordinates')].map(x=>x.textContent!.trim().split(/\s+/).map(pair=>pair.split(',').slice(0,2).map(Number)))
  }));
 },bytes.toString('utf8'));
}
function readShapefile(bytes:Buffer){
 const files=zipParts(bytes), find=(ext:string)=>[...files].find(([name])=>name.toLowerCase().endsWith(ext))?.[1];
 const shp=find('.shp')!,shx=find('.shx')!,dbf=find('.dbf')!,prj=find('.prj')!,cpg=find('.cpg')!;
 expect(shp.readUInt32BE(0)).toBe(9994);expect(shp.readUInt32LE(32)).toBe(3);
 expect(shx.readUInt32BE(0)).toBe(9994);expect(prj.toString('ascii')).toMatch(/WGS.?1984|4326/);expect(cpg.toString().trim()).toMatch(/^UTF-?8$/i);
 const indices=(shx.length-100)/8;
 const records=[];
 for(let i=0;i<indices;i++){
  const offset=shx.readUInt32BE(100+i*8)*2, payload=offset+8;
  expect(shp.readUInt32LE(payload)).toBe(3);
  const count=shp.readUInt32LE(payload+36), n=shp.readUInt32LE(payload+40), points=payload+44+count*4;
  const all=Array.from({length:n},(_,j)=>[shp.readDoubleLE(points+j*16),shp.readDoubleLE(points+j*16+8)]);
  const markers=Array.from({length:count},(_,j)=>shp.readUInt32LE(payload+44+j*4));
  records.push(markers.map((start,j)=>all.slice(start,markers[j+1]??n)));
 }
 const names:{key:string;width:number}[]=[];
 for(let i=32;dbf[i]!==13;i+=32)names.push({key:dbf.subarray(i,i+11).toString('ascii').split('\0')[0],width:dbf[i+16]});
 const rowCount=dbf.readUInt32LE(4), hdr=dbf.readUInt16LE(8), stride=dbf.readUInt16LE(10);
 expect(rowCount).toBe(records.length);
 const attributes=Array.from({length:rowCount},(_,i)=>{
  let offset=hdr+i*stride+1;
  return Object.fromEntries(names.map(({key,width})=>{
   const value=dbf.subarray(offset,offset+width).toString('utf8').trim();offset+=width;
   return [key,value];
  }));
 });
 return {records,attributes};
}
const geo=(b:Buffer)=>JSON.parse(b.toString('utf8')).features;
const counts=(d:Locator,matched:number,yes:number,no:number)=>expect(d.locator('[data-hw-gis-counts]'))
 .toHaveText(`ตรงขอบเขต ${matched} รายการ · ส่งออกได้ ${yes} · ไม่มีแนวเส้น ${no}`);

test('GIS exports preserve scope, authoritative lines, four downloaded formats and Thai timestamp',async({page})=>{
 test.setTimeout(90000);
 const {unexpected,operationalReads}=await setup(page);
 await openTab(page,'routes');
 let dialog=await preview(page,'routes','qa-42');
 await counts(dialog,1,1,0);
 await expect(dialog.getByRole('status').filter({hasText:/แนวไม่ครบ/})).toContainText('ขาด 1 ตอน');
 const whole=await download(page,dialog,'geojson');
 expect(whole.name).not.toMatch(/[\\/:?]/);
 expect(whole.name).toContain('ทะเบียนสายทาง_0042');
 expect(whole.name).toContain('ปัตตานี');
 expect(geo(whole.bytes)).toEqual([
  expect.objectContaining({properties:expect.objectContaining({route_code:'0042',section_code:'0201',side:'both'}),geometry:sectionLineA}),
  expect.objectContaining({properties:expect.objectContaining({route_code:'0042',section_code:'0202',side:'left'}),geometry:sectionLineB})
 ]);
 await close(dialog);

 await openTab(page,'sections');
 dialog=await preview(page,'sections','qa-201');
 await counts(dialog,1,1,0);
 const direct=await download(page,dialog,'kml');
 const kml=await readKml(page,direct.bytes);
 expect(kml).toEqual([{attributes:expect.objectContaining({route_code:'0042',section_code:'0201',section_name:'นาจวก & ดอนยาง'}),lines:[sectionLineA.coordinates]}]);
 expect(direct.name).toContain('0201');
 const compressed=await download(page,dialog,'kmz');
 const files=zipParts(compressed.bytes);
 expect([...files.keys()]).toEqual(['doc.kml']);
 expect(await readKml(page,files.get('doc.kml')!)).toEqual(kml);
 await close(dialog);

 await openTab(page,'pavement');
 dialog=await preview(page,'pavement');
 await counts(dialog,12,1,11);
 const shapefile=readShapefile((await download(page,dialog,'shapefile','zip')).bytes);
 expect(shapefile.records).toEqual([[pavementLine.coordinates]]);
 expect(shapefile.attributes).toEqual([expect.objectContaining({ROUTE_CODE:'0042',CS_CODE:'0201',SIDE:'right'})]);
 await close(dialog);

 await openTab(page,'row');
 await page.getByRole('button',{name:'ตัวกรอง',exact:true}).click();
 await page.locator('#hw-row-depot-choice-trigger').click();
 await page.getByRole('option',{name:'โคกโพธิ์',exact:true}).click();
 const readsBefore=operationalReads.length;
 dialog=await preview(page,'row');
 await counts(dialog,2,1,1);
 const rightOfWay=await download(page,dialog,'geojson');
 expect(rightOfWay.name).toContain('บัญชีเขตทาง_หมวดทางหลวงโคกโพธิ์');
 expect(geo(rightOfWay.bytes)).toEqual([expect.objectContaining({properties:expect.objectContaining({row_width_left_m:15,row_width_right_m:25,route_code:'0042',section_code:'0201'}),geometry:rowLine})]);
 expect(rightOfWay.bytes.toString()).not.toMatch(/PRIVATE-QA|qa-row|qa-201/);
 expect(operationalReads).toHaveLength(readsBefore);
 await close(dialog);
 expect(unexpected).toEqual([]);
});

test('GIS does not substitute old registry line when approved operational source is unavailable',async({page})=>{
 const {unexpected}=await setup(page,false);
 await openTab(page,'sections');
 const dialog=await preview(page,'sections','qa-201');
 await counts(dialog,1,0,1);
 await expect(dialog.getByText(/ไม่ใช้แนวอ้างอิงเดิมแทน/)).toBeVisible();
 await expect(dialog.locator('[data-hw-gis-download]')).toBeDisabled();
 expect(unexpected).toEqual([]);
});
