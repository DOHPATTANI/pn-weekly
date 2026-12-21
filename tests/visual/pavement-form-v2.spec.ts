import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'ตอนทดสอบ',province_name:'ปัตตานี',km_start_m:10000,km_end_m:12000,is_active:true};
const existing={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2569,surface_type:'AC.',width_m:7,side:'both',is_active:true};
test.use({serviceWorkers:'block'});

async function visitPavement(page:Page, rows:Record<string,unknown>[], persist=false, failScopedAfterSave=false, waitForSave?:Promise<void>) {
 const writes:any[]=[],pavementReads:(string|null)[]=[],otherReads:string[]=[];
 const appSource=await readFile(new URL('../../app.js',import.meta.url),'utf8');
 const oldConfig=/const DEFAULT_CONFIG=\{[^\n]+?\};/;
 const original=appSource.match(oldConfig)?.[0];
 if(!original)throw Error('Pavement fixture requires an explicit cloud-config replacement');
 const externalAttempts:string[]=[];
 let base='';
 const mime:Record<string,string>={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
 const server=createServer(async (req,res)=>{
  try{
   const u=new URL(req.url??'/',base);
   if(u.pathname.startsWith('/rest/v1/rpc/')){
    const rpc=u.pathname.split('/').at(-1);
    const json=(body:unknown)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
    if(req.method!=='POST'){res.writeHead(405).end();return;}
    if(req.headers.apikey!=='pn-fixture-only'){res.writeHead(403).end();return;}
    let body='';for await(const part of req)body+=part;const input=JSON.parse(body);
    if(rpc==='pn2_load_screen')return json(workspace);
    if(rpc==='pn2_highway_list_registry'){otherReads.push(rpc);return json({routes:[road],sections:[section],audit:[]});}
    if(rpc==='pn2_highway_list_import_batch')return json({batch:null,rows:[]});
    if(rpc==='pn2_highway_list_segments'){
     if(input.requested_kind==='pavement')pavementReads.push(input.requested_section_id??null);
     else otherReads.push(rpc);
     if(failScopedAfterSave&&writes.length&&input.requested_kind==='pavement'&&input.requested_section_id===section.id){res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({message:'Synthetic scoped read unavailable'}));return;}
     return json({kind:input.requested_kind,section_id:input.requested_section_id??null,segments:input.requested_kind==='pavement'?rows.filter(row=>!input.requested_section_id||row.section_id===input.requested_section_id):[]});
    }
    if(rpc==='pn2_highway_upsert_pavement_segment'){writes.push(input.payload);await waitForSave;if(persist)rows[0]={...rows[0],...input.payload};return json({segment:{id:persist?rows[0].id:'qa-new'}});}
    res.writeHead(404).end();return;
   }
   if(req.method!=='GET'){res.writeHead(405).end();return;}
   const pathname=u.pathname==='/highways'?'/index.html':u.pathname;
   if(!/^\/[a-zA-Z0-9/_ .-]+$/.test(pathname)||pathname.includes('..')){res.writeHead(404).end();return;}
   res.setHeader('Content-Security-Policy',"connect-src 'self'; worker-src 'none'");
   res.setHeader('Content-Type',mime[extname(pathname)]??'application/octet-stream');
   if(pathname==='/app.js'){
    const app=appSource.replace(original,'const DEFAULT_CONFIG='+JSON.stringify({url:base,key:'pn-fixture-only'})+';');
    if(app.includes(original))throw Error('External config remained in fixture app');
    res.end(app);return;
   }
   res.end(await readFile(new URL('../..'+pathname,import.meta.url)));
  }catch{res.writeHead(404).end();}
 });
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const addr=server.address();if(!addr||typeof addr==='string')throw Error('Loopback test server unavailable');
 base='http://127.0.0.1:'+addr.port;
 test.info().attach('fixture-cloud-boundary',{body:'Synthetic RPCs are served on the same loopback origin; no production credentials.',contentType:'text/plain'});
 page.on('close',()=>{server.closeAllConnections();server.close();});
 await page.context().route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===base)return route.continue();
  externalAttempts.push(url.hostname);return route.abort('blockedbyclient');
 });
 page.on('request',request=>{const url=new URL(request.url());if(url.origin!==base)externalAttempts.push(url.hostname);});
 await page.goto(base+'/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 return {writes,externalAttempts,pavementReads,otherReads};
}
async function pressPavementControl(page:Page, control:Locator){
 if(page.viewportSize()!.width<800)await control.tap();
 else await control.click();
}
async function selectPavementChoice(page:Page,form:Locator,key:string,label:string|RegExp){
 await pressPavementControl(page,form.locator('#pn-pav-'+key+'-trigger'));
 await pressPavementControl(page,form.locator('#pn-pav-'+key+'-list').getByRole('option',{name:label,exact:true}));
}

for(const mode of ['add','edit'])test('fixed pavement choices '+mode+' retain native labels, validation and scope',async({page})=>{
 const legacy='เกาะกลางรุ่นเดิม';
 const row={...existing,median_type:legacy,mission:'ทางก่อสร้าง',road_type:'ทางหลัก',province_name:'นราธิวาส',lanes_left:1,lanes_right:1};
 const {writes,externalAttempts}=await visitPavement(page,[row]);
 const isEdit=mode==='edit';
 if(isEdit){
  await page.locator('[data-highway-table-manage]').click();
  await page.locator('[data-hw-edit-pavement]').first().click();
 }else await page.locator('[data-hw-add-pavement-entry]').click();
 const form=page.locator('#pn-roadnet-pavement-form'), sectionField=form.locator('[name=sectionId]');
 if(isEdit){
  await expect(sectionField).toBeVisible();
  await expect(sectionField).toBeDisabled();
  await expect(form.locator('#pn-pav-section-trigger')).toHaveCount(0);
 }else{
  await expect(sectionField).toBeHidden();
  await selectPavementChoice(page,form,'section',/0042.*0201/);
 }
 const median=form.locator('#pn-pav-median_type-trigger'), query=form.locator('#pn-pav-median_type-search');
 const error=form.locator('[data-pav-error]');
 await expect(median).toBeEnabled();
 await expect(form.locator('.pn-smart-choice-trigger')).toHaveCount(isEdit?12:13);
 await expect(form.locator('#pn-pav-lanes_left-trigger')).toBeVisible();
 const baseline=isEdit?legacy:'';
 await expect(form.locator('[name=median_type]')).toHaveValue(baseline);
 await expect(form.locator('#pn-pav-mission-selection')).toHaveText(isEdit?'ทางก่อสร้าง':'ทางบำรุง');
 await form.evaluate(node=>{
  node.dataset.qaChanges='';
  node.addEventListener('change',event=>{
   if(event.target instanceof HTMLSelectElement&&event.target.matches('[data-pav-select]'))
    node.dataset.qaChanges+=event.target.closest('[data-pav-choice]')?.getAttribute('data-pav-choice')+',';
  });
 });
 await form.locator('[name=km_end_m]').fill('');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect(error).not.toBeEmpty();
 const validation=await error.textContent();
 await pressPavementControl(page,median);
 if(isEdit)await expect(form.locator('#pn-pav-median_type-list').getByRole('option',{name:legacy})).toHaveAttribute('aria-selected','true');
 await pressPavementControl(page,query);
 await query.pressSequentially('does not match');
 await expect(form.locator('#pn-pav-median_type-status')).toHaveText('ไม่พบรายการ');
 await expect(error).toHaveText(validation!);
 await pressPavementControl(page,form.locator('#pn-pav-median_type-popup').getByRole('button',{name:'ล้างคำค้น'}));
 await expect(query).toHaveValue('');
 await query.pressSequentially('no match');
 // Browser-native blur can emit a separate change after typing; picker input is not a draft mutation.
 await query.evaluate(input=>input.blur());
 await query.dispatchEvent('change',{bubbles:true});
 await expect(error).toHaveText(validation!);
 await query.press('Escape');
 await expect(median).toBeFocused();
 await expect(form.locator('[name=median_type]')).toHaveValue(baseline);
 await expect(form).toHaveAttribute('data-qa-changes','');
 if(isEdit){
  await selectPavementChoice(page,form,'median_type',legacy);
  await expect(error).toHaveText(validation!);
 }
 await selectPavementChoice(page,form,'median_type','เกาะกลางแบบสี');
 await expect(median).toBeFocused();
 await expect(error).toBeEmpty();
 await expect(form.locator('[data-pav-choice=median_type] select')).toHaveValue('0');
 await expect(form.locator('[name=median_type]')).toHaveValue('เกาะกลางแบบสี');
 await selectPavementChoice(page,form,'mission','ทางรักษาสภาพ');
 await selectPavementChoice(page,form,'road_type','ทางขนาน');
 await expect(form).toHaveAttribute('data-qa-changes','median_type,mission,road_type,');
 await expect(form.locator('[name=mission]')).toHaveValue('ทางรักษาสภาพ');
 await expect(form.locator('[name=road_type]')).toHaveValue('ทางขนาน');
 if(isEdit){
  const nativeDistrict=form.locator('[data-pav-choice=amphoe_name] select');
  await expect(nativeDistrict).toBeHidden();
  await selectPavementChoice(page,form,'amphoe_name','อื่น ๆ (ระบุเอง)');
  const district=form.getByRole('textbox',{name:'อำเภอ (ระบุเอง)',exact:true});
  await expect(district).toBeFocused();
  await district.fill('อำเภอทดสอบ');
  await expect(form.locator('[name=amphoe_name]')).toHaveValue('อำเภอทดสอบ');
 }
 expect(writes).toEqual([]);
 await form.locator('[data-pav-close]').click();
 await expect(form).toBeHidden();
 expect(writes).toEqual([]);
 expect(externalAttempts.filter(host=>!['fonts.googleapis.com','fonts.gstatic.com'].includes(host))).toEqual([]);
});
test('fixed pavement choices explicit blank clears the label, not the zero index',async({page})=>{
 const {writes}=await visitPavement(page,[existing]);
 await page.locator('[data-hw-add-pavement-entry]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await selectPavementChoice(page,form,'section',/0042.*0201/);
 for(const [key,first] of [['median_type','เกาะกลางแบบสี'],['mission','ทางบำรุง'],['road_type','ทางหลัก']]){
  const text=form.locator('[name='+key+']'),native=form.locator('[data-pav-choice='+key+'] select');
  await selectPavementChoice(page,form,key,first);
  await expect(native).toHaveValue('0');
  await expect(text).toHaveValue(first);
  await selectPavementChoice(page,form,key,'ไม่ระบุ');
  await expect(native).toHaveValue('');
  await expect(text).toHaveValue('');
  await expect(form.locator('#pn-pav-'+key+'-selection')).toHaveText('ไม่ระบุ');
  await expect(form.locator('#pn-pav-'+key+'-trigger')).toBeFocused();
 }
 expect(writes).toEqual([]);
 await form.locator('[data-pav-close]').click();
 await expect(form).toBeHidden();
 expect(writes).toEqual([]);
});

test('fixed pavement choices lock during the scoped save and send only canonical labels',async({page})=>{
 const legacy='เกาะกลางรุ่นเดิม';
 const row={...existing,median_type:legacy,mission:'ทางก่อสร้าง',road_type:'ทางหลัก',lanes_left:1,lanes_right:1};
 let settle!:()=>void;
 const hold=new Promise<void>(resolve=>{settle=resolve;});
 try{
  const {writes}=await visitPavement(page,[row],true,false,hold);
  await page.locator('[data-highway-table-manage]').click();
  await page.locator('[data-hw-edit-pavement]').first().click();
  const form=page.locator('#pn-roadnet-pavement-form');
  await selectPavementChoice(page,form,'mission','ทางรักษาสภาพ');
  await selectPavementChoice(page,form,'road_type','ทางขนาน');
  expect(writes).toEqual([]);
  await form.getByRole('button',{name:'บันทึก',exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  await expect(form).toHaveAttribute('aria-busy','true');
  for(const key of ['median_type','mission','road_type']){
   await expect(form.locator('#pn-pav-'+key+'-trigger')).toBeDisabled();
   await expect(form.locator('[data-pav-choice='+key+'] select')).toBeDisabled();
  }
  await expect(form.getByRole('button',{name:'บันทึก',exact:true})).toBeDisabled();
  expect(writes[0]).toMatchObject({id:row.id,section_id:section.id,median_type:legacy,mission:'ทางรักษาสภาพ',road_type:'ทางขนาน'});
  settle();
  await expect(form).toBeHidden();
  expect(writes).toHaveLength(1);
 }finally{settle();}
});

test('pavement browse keeps the area visible beside the map',async({page})=>{
 await page.setViewportSize({width:1363,height:900});
 await visitPavement(page,[{...existing,lanes_left:4,lanes_right:4,tambon_name:'โคกโพธิ์',amphoe_name:'โคกโพธิ์',province_name:'ปัตตานี'}]);
 const table=page.locator('[data-hw-pavement-layout] table[data-pavement-table]');
 await expect(table.locator('.hw-pav-lane-count')).toHaveText('จำนวนช่องจราจร');
 await expect(table.locator('.hw-surface-pill')).toHaveCount(0);
 await expect(table.locator('.hw-pav-location')).toContainText('ปัตตานี');
 const read=()=>table.evaluate(el=>{
  const frame=el.parentElement!;
  const area=el.querySelector('.hw-pav-location')!.getBoundingClientRect();
  return {fitsFrame:frame.scrollWidth<=frame.clientWidth+1,areaVisible:area.right<=frame.getBoundingClientRect().right+1};
 });
 for(const width of [1363,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(read).toEqual({fitsFrame:true,areaVisible:true});
 }
});
test('pavement detail and editor agree on equivalent distance without a stored total',async({page})=>{
 const row={...existing,lanes_left:2,lanes_right:1,two_lane_distance_km:null,lane_details:[{lane:'L1',surface_type:'Conc.'},{lane:'R1',surface_type:'AC.'}]};
 const {writes,externalAttempts}=await visitPavement(page,[row]);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 const detail=page.locator('#pn-pavement-detail');
 await expect(detail.locator('[data-pav-detail-two-lane]')).toHaveText('1.500 กม.');
 await expect(detail.locator('.pn-pav-lane-card[aria-label="ซ้ายทาง ช่อง 1: CONC."]')).toContainText('L1');
 await expect(detail.locator('.pn-pav-lane-card[aria-label="ขวาทาง ช่อง 1: AC."]')).toContainText('R1');
 await expect(detail.locator('.pn-pav-lane-card')).toHaveCount(2);
 await detail.locator('[data-pav-detail-edit]').click();
 await expect(page.locator('[data-pav-calc=twoLaneDistanceKm]')).toContainText('1.500');
 expect(writes).toEqual([]);
 expect(externalAttempts.filter(host=>!['fonts.googleapis.com','fonts.gstatic.com'].includes(host))).toEqual([]);
});

for(const theme of ['emerald','ocean','slate'])for(const mode of ['light','dark'])test('pavement detail card follows '+theme+' '+mode,async({page},info)=>{
 test.skip(info.project.name!=='mobile-390'&&info.project.name!=='webkit-390','exercise all themes at mobile width');
 await page.addInitScript(config=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify(config)),{theme,mode,fontSize:16,motion:false});
 const row={...existing,lanes_left:1,lanes_right:1,province_name:'ปัตตานี',amphoe_name:'โคกโพธิ์',lane_details:[{lane:'L1',surface_type:'AC.'},{lane:'R1',surface_type:'AC.'}]};
 const {writes}=await visitPavement(page,[row]);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 const region=page.locator('#pn-pavement-detail');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const read=await region.evaluate(root=>{
  const luminance=(color:string)=>{
   const rgb=(color.match(/[\d.]+/g)||[]).slice(0,3).map(x=>Number(x)/255);
   const v=rgb.map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
   return .2126*v[0]+.7152*v[1]+.0722*v[2];
  };
  const token=(name:string)=>{const e=document.createElement('span');e.style.backgroundColor='var('+name+')';root.append(e);const value=getComputedStyle(e).backgroundColor;e.remove();return value;};
  return [...root.querySelectorAll('.pn-pav-form-section')].map(element=>{
   const css=getComputedStyle(element),card=element.matches('.pn-pav-detail-hero')?'--pn-ui-elevated':'--pn-ui-surface';
   const text=getComputedStyle(element.querySelector('h3,strong,[data-pav-location]')||element).color;
   const bg=luminance(css.backgroundColor),fg=luminance(text);
   return {usesTheme:css.backgroundColor===token(card),contrast:(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)};
  });
 });
 expect(read.length).toBeGreaterThanOrEqual(4);
 expect(read.every(sample=>sample.usesTheme&&sample.contrast>=4.5)).toBe(true);
 expect(writes).toEqual([]);
});

test('pavement detail does not guess a missing lane count',async({page})=>{
 const row={...existing,lanes_left:2,lanes_right:null,two_lane_distance_km:null};
 const {writes}=await visitPavement(page,[row]);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 await expect(page.locator('[data-pav-detail-two-lane]')).toHaveText('ไม่ระบุ');
 expect(writes).toEqual([]);
});

test('pavement manual form uses lane defaults and saves once',async({page},info)=>{
 const {writes,externalAttempts}=await visitPavement(page,[existing]);
 await page.locator('[data-highway-table-manage]').click();
 const detail=page.locator('[data-hw-detail-pavement]').first();
 await expect(detail).toBeVisible();
 await detail.click();
 await expect(page.locator('#pn-pavement-detail')).toBeVisible();
 await expect(page.locator('#pn-pavement-detail')).not.toContainText('ปีสำรวจ');
 await page.locator('[data-pav-detail-add]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await selectPavementChoice(page,form,'section',/0042.*0201/);
 await expect(form.locator('[name="lanes_left"]')).toHaveValue('1');
 await expect(form.locator('[name="lanes_right"]')).toHaveValue('1');
 await expect(form.locator('[name="province_name"]')).toHaveValue('ปัตตานี');
 await expect(form.locator('[name="mission"]')).toHaveValue('ทางบำรุง');
 await expect(form.locator('[name="survey_year"],[name="width_m"],[name="surface_type"]')).toHaveCount(0);
 await selectPavementChoice(page,form,'lanes_left','2');
 await expect(form.locator('[data-pav-lane]')).toHaveCount(3);
 const surface=form.locator('[data-pav-lane=L1] [data-pav-choice=lane_surface] select'),shoulder=form.locator('[data-pav-lane=L1] [data-pav-choice=shoulder_type] select');
 await expect(surface.locator('option:checked')).toHaveText('AC.');
 await expect(shoulder.locator('option:checked')).toHaveText('AC.');
 await selectPavementChoice(page,form,'L1_surface','Conc.');
 await expect(shoulder.locator('option:checked')).toHaveText('Conc.');
 await selectPavementChoice(page,form,'L1_shoulder','Mod AC.');
 await selectPavementChoice(page,form,'L1_surface','AC.');
 await expect(shoulder.locator('option:checked')).toHaveText('Mod AC.');
 const columns=await form.locator('#pn-pav-step-3 .form-grid').evaluate(n=>getComputedStyle(n).gridTemplateColumns.split(' ').length);
 expect(columns).toBe(info.project.name==='mobile-390'?1:3);
 await form.getByRole('button',{name:'หมายเหตุ',exact:true}).click();
 await form.locator('[name="note"]').fill('ทดสอบ\nสองบรรทัด');
 await form.locator('[name="km_start_m"]').fill('11+000');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0].note).toBe('ทดสอบ\nสองบรรทัด');
 expect(writes[0].lane_details.find((x:any)=>x.lane==='L1')).toMatchObject({surface_type:'AC.',shoulder_type:'Mod AC.'});
 await expect(form).toBeHidden();
 expect(externalAttempts.filter(host=>host.endsWith('.supabase.co'))).toEqual([]);
});

test('editing preserves existing and blank legacy lane values while new lanes get their defaults',async({page})=>{
 const saved={...existing,lanes_left:1,lanes_right:1,mission:'ทางก่อสร้าง',province_name:'นราธิวาส',
  lane_details:[{lane:'L1',surface_type:'Conc.',shoulder_type:null},{lane:'R1',surface_type:'Mod AC.',shoulder_type:'Cold Mix'}]};
 const {writes,externalAttempts}=await visitPavement(page,[saved]);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 await page.locator('[data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const laneChoice=(lane:string,kind:'surface'|'shoulder')=>form.locator('[name="'+lane+'_'+kind+'"]');
 await expect(laneChoice('L1','surface')).toHaveValue('Conc.');
 await expect(laneChoice('L1','shoulder')).toHaveValue('');
 await expect(laneChoice('R1','surface')).toHaveValue('Mod AC.');
 await expect(laneChoice('R1','shoulder')).toHaveValue('Cold Mix');
 await expect(form.locator('[name="mission"]')).toHaveValue('ทางก่อสร้าง');
 await expect(form.locator('[name="province_name"]')).toHaveValue('นราธิวาส');
 await selectPavementChoice(page,form,'lanes_left','2');
 await expect(laneChoice('L2','surface')).toHaveValue('AC.');
 await expect(laneChoice('L2','shoulder')).toHaveValue('AC.');
 await selectPavementChoice(page,form,'L2_surface','Conc.');
 await expect(laneChoice('L2','shoulder')).toHaveValue('Conc.');
 await selectPavementChoice(page,form,'L2_shoulder','Mod AC.');
 await selectPavementChoice(page,form,'lanes_left','1');
 await expect(laneChoice('L2','surface')).toHaveCount(0);
 await selectPavementChoice(page,form,'lanes_left','2');
 await expect(laneChoice('L2','surface')).toHaveValue('Conc.');
 await expect(laneChoice('L2','shoulder')).toHaveValue('Mod AC.');
 await selectPavementChoice(page,form,'L2_surface','AC.');
 await expect(laneChoice('L2','shoulder')).toHaveValue('Mod AC.');
 await expect(laneChoice('L1','shoulder')).toHaveValue('');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({mission:'ทางก่อสร้าง',province_name:'นราธิวาส',lane_details:[
  {lane:'L1',surface_type:'Conc.',shoulder_type:null},
  {lane:'L2',surface_type:'AC.',shoulder_type:'Mod AC.'},
  {lane:'R1',surface_type:'Mod AC.',shoulder_type:'Cold Mix'},
 ]});
 await expect(form).toBeHidden();
 expect(externalAttempts.filter(host=>host.endsWith('.supabase.co'))).toEqual([]);
});


test('pavement cards group content and the mobile edit rail fits without breaking touch targets',async({page},info)=>{
 const compact=info.project.name==='mobile-390';
 if(compact)await page.setViewportSize({width:360,height:844});
 const entry={...existing,lanes_left:2,lanes_right:1,road_type:'ทางหลัก',tambon_name:'บางเขา',amphoe_name:'หนองจิก',province_name:'ปัตตานี',
  geometry:{type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8691]]},
  lane_details:[{lane:'L1',surface_type:'AC.'},{lane:'L2',surface_type:'Conc.'},{lane:'R1',surface_type:'AC.'}]};
 const {writes,externalAttempts}=await visitPavement(page,[entry]);
 await page.locator('[data-highway-table-manage]').click();
 const row=page.locator('[data-hw-select-pavement]').first();
 const route=row.locator('.hw-pav-route'),chain=row.locator('.hw-pav-chain'),surface=row.locator('.hw-pav-surface'),area=row.locator('.hw-pav-location'),commands=row.locator('.hw-pav-commands');
 await expect(route).toContainText('0042');
 await expect(chain).toContainText('10+000');
 await expect(surface).toContainText('Conc.');
 await expect(area).toContainText('ปัตตานี');
 const box=(loc:typeof row)=>loc.boundingBox().then(value=>{if(!value)throw Error('Not laid out: '+loc);return value;});
 if(compact){
  const [r,c,s,a,m]=await Promise.all([route,chain,surface,area,commands].map(box));
  expect(c.y).toBeGreaterThanOrEqual(r.y+r.height);
  expect(s.y).toBeGreaterThanOrEqual(c.y+c.height);
  expect(a.y).toBeGreaterThanOrEqual(s.y+s.height);
  expect(m.y).toBeGreaterThanOrEqual(a.y+a.height);
  expect(s.width).toBeCloseTo(a.width,0);
  expect(await surface.evaluate(el=>getComputedStyle(el).display)).toBe('grid');
  expect(await area.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  const taps=await commands.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{
   const r=button.getBoundingClientRect();return {w:r.width,h:r.height,y:r.y};
  }));
  expect(taps).toHaveLength(4);
  for(const tap of taps){expect(tap.w).toBeGreaterThanOrEqual(43.5);expect(tap.h).toBeGreaterThanOrEqual(43.5);expect(tap.y).toBeCloseTo(taps[0].y,0);}
 } else {
  await expect(route).toHaveCSS('display','table-cell');
  expect((await box(chain)).y).toBeCloseTo((await box(route)).y,0);
 }
 await row.locator('[data-hw-edit-pavement]').click();
 const form=page.locator('#pn-roadnet-pavement-form'),nav=form.getByRole('navigation');
 await expect(nav).toBeVisible();
 await expect(nav.getByRole('button',{name:'ช่วงทาง',exact:true})).toHaveText('ช่วงทาง');
 await expect(nav.getByRole('button',{name:'เกาะกลาง',exact:true})).toHaveText('เกาะกลาง');
 if(compact){
  for(const width of [320,360,390]){
   await page.setViewportSize({width,height:844});
   const metrics=await nav.evaluate(el=>({w:el.clientWidth,scroll:el.scrollWidth,position:getComputedStyle(el).position,
    overflow:getComputedStyle(el).overflowX,buttons:[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return {w:r.width,h:r.height,y:r.y};})}));
   expect(metrics.position).toBe('sticky');
   expect(metrics.overflow).toBe('auto');
   if(width>=360)expect(metrics.scroll).toBeLessThanOrEqual(metrics.w+1);
   expect(metrics.buttons).toHaveLength(6);
   for(const button of metrics.buttons){expect(button.w).toBeGreaterThanOrEqual(43.5);expect(button.h).toBeGreaterThanOrEqual(43.5);expect(button.y).toBeCloseTo(metrics.buttons[0].y,0);}
   const from=await box(form.locator('[name=km_start_m]')),to=await box(form.locator('[name=km_end_m]'));
   expect(from.y).toBeCloseTo(to.y,0);
   expect(from.x).toBeLessThan(to.x);
   await expect(form.locator('[name=km_start_m]')).toHaveCSS('font-size','16px');
  }
 }
 const note=nav.getByRole('button',{name:'หมายเหตุ',exact:true});
 await note.focus();await note.press('Enter');
 await expect(form.locator('#pn-pav-step-4')).toBeFocused();
 await expect(nav).toBeInViewport();
 await form.locator('[data-pav-close]').click();
 expect(writes).toEqual([]);
 expect(externalAttempts.filter(host=>host.endsWith('.supabase.co'))).toEqual([]);
});


for(const scenario of ['existing','empty','filtered'] as const) {
 test('pavement Add stays available with '+scenario+' browse rows',async({page})=>{
  const {writes,externalAttempts}=await visitPavement(page,scenario==='empty'?[]:[existing]);
  const rows=page.locator('[data-hw-select-pavement]');
  if(scenario==='filtered'){
   await expect(rows).toHaveCount(1);
   const filter=page.getByRole('region',{name:'ตัวกรองบัญชีผิวทาง'});
   const reveal=filter.getByRole('button',{name:'ตัวกรอง',exact:true});
   if(await reveal.count()&&(await reveal.getAttribute('aria-expanded'))!=='true')await reveal.click();
   await pressPavementControl(page,filter.locator('#hw-pav-section-choice-trigger'));
   await pressPavementControl(page,filter.locator('#hw-pav-section-choice-popup').getByRole('option',{name:/0042.*0201/}));
   await expect(filter.locator('#hw-pav-section')).toHaveValue(section.id);
   await filter.locator('#hw-pav-query').fill('QA-NO-MATCH');
  }
  await expect(rows).toHaveCount(scenario==='existing'?1:0);
  const add=page.getByRole('button',{name:'เพิ่มบัญชีผิวทาง',exact:true}).and(page.locator('[data-hw-add-pavement-entry]'));
  await expect(add).toBeVisible();
  await add.click();
  const form=page.locator('#pn-roadnet-pavement-form'),select=form.locator('[name=sectionId]');
  await expect(form).toBeVisible();
  await expect(select).toBeEnabled();
  await expect(select).toHaveValue(scenario==='filtered'?section.id:'');
  await expect(form.locator('#pn-pav-section-selection')).toHaveText(scenario==='filtered'?/0042.*0201/:'เลือกตอนควบคุม');
  if(scenario!=='filtered')await selectPavementChoice(page,form,'section',/0042.*0201/);
  await expect(form.locator('[name=lanes_left]')).toHaveValue('1');
  await form.locator('[name=km_start_m]').fill('11+000');
  await form.locator('[name=note]').fill('QA Add '+scenario);
  await form.getByRole('button',{name:'บันทึก',exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  expect(writes[0]).toMatchObject({section_id:section.id,km_start_m:11000,note:'QA Add '+scenario});
  expect(writes[0]).not.toHaveProperty('id');
  await expect(form).toBeHidden();
  expect(externalAttempts.filter(host=>host.endsWith('.supabase.co'))).toEqual([]);
 });
}

test('one-sided pavement editor offers 0–4 and shows only the selected lane',async({page})=>{
 const {writes,externalAttempts}=await visitPavement(page,[{...existing,lanes_left:1,lanes_right:0}]);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 await page.locator('[data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const left=form.locator('select[name=lanes_left]'),right=form.locator('select[name=lanes_right]');
 await expect(left).toHaveValue('1');
 await expect(right).toHaveValue('0');
 expect(await left.locator('option').evaluateAll(options=>options.map(option=>(option as HTMLOptionElement).value))).toEqual(['','0','1','2','3','4']);
 await expect(form.locator('[data-pav-lane=L1]')).toBeVisible();
 await expect(form.locator('[data-pav-lane=R1]')).toHaveCount(0);
 await expect(form.locator('[data-pav-equivalent-card]')).toBeHidden();
 await expect(form.locator('[data-pav-calc=distanceKm]')).toHaveText('1.000');
 await selectPavementChoice(page,form,'lanes_left','0');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect(form.locator('[data-pav-error]')).toContainText('รวมอย่างน้อย 1 ช่อง');
 expect(writes).toEqual([]);
 await selectPavementChoice(page,form,'lanes_left','1');
 await selectPavementChoice(page,form,'lanes_right','1');
 await expect(form.locator('[data-pav-equivalent-card]')).toBeVisible();
 await selectPavementChoice(page,form,'lanes_left','0');
 await expect(form.locator('[data-pav-lane=R1]')).toBeVisible();
 await expect(form.locator('[data-pav-lane=L1]')).toHaveCount(0);
 await expect(form.locator('[data-pav-equivalent-card]')).toBeHidden();
 await selectPavementChoice(page,form,'R1_surface','Conc.');
 await selectPavementChoice(page,form,'R1_shoulder','Mod AC.');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({id:existing.id,lanes_left:0,lanes_right:1,lane_details:[{lane:'R1',surface_type:'Conc.',shoulder_type:'Mod AC.'}]});
 await expect(form).toBeHidden();
 expect(externalAttempts.filter(host=>!['fonts.googleapis.com','fonts.gstatic.com'].includes(host))).toEqual([]);
});

for (const mode of ['add','edit']) for (const side of ['L','R']) test('one-sided pavement '+mode+' preserves exact '+side+' identity on save',async({page})=>{
 const rows=[{...existing,road_type:'ทางขนาน',lanes_left:1,lanes_right:1}];
 const {writes,externalAttempts}=await visitPavement(page,rows,mode==='edit');
 if(mode==='add')await page.locator('[data-hw-add-pavement-entry]').click();
 else {
  await page.locator('[data-highway-table-manage]').click();
  await page.locator('[data-hw-edit-pavement]').first().click();
 }
 const form=page.locator('#pn-roadnet-pavement-form');
 if(mode==='add'){
  await selectPavementChoice(page,form,'section',/0042.*0201/);
  await form.locator('[name="km_start_m"]').fill('11+000');
 }
 if(mode==='add')await selectPavementChoice(page,form,'road_type','ทางขนาน');
 else await expect(form.locator('#pn-pav-road_type-selection')).toHaveText('ทางขนาน');
 const left=side==='L'?1:0,right=side==='R'?1:0;
 await selectPavementChoice(page,form,'lanes_left',String(left));
 await selectPavementChoice(page,form,'lanes_right',String(right));
 await expect(form.locator('[data-pav-lane]')).toHaveCount(1);
 const lane=form.locator('[data-pav-lane="'+side+'1"]');
 await expect(lane).toBeVisible();
 await selectPavementChoice(page,form,side+'1_surface','Conc.');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({section_id:section.id,lanes_left:left,lanes_right:right,lane_details:[{lane:side+'1',surface_type:'Conc.'}]});
 if(mode==='add')expect(writes[0]).not.toHaveProperty('id');
 else expect(writes[0].id).toBe(existing.id);
 await expect(form).toBeHidden();
 expect(externalAttempts.filter(host=>host.endsWith('.supabase.co'))).toEqual([]);
});

for(const outcome of ['save','scoped read fails','cancel'] as const)test('section lane equivalent: '+outcome,async({page})=>{
 const starting={...existing,road_type:'ทางหลัก',lanes_left:1,lanes_right:1,two_lane_distance_km:987};
 const frontage={...existing,id:'qa-frontage',km_start_m:10250,km_end_m:10750,side:'left',lane:'ทางขนาน',lanes_left:1,lanes_right:0};
 const prior={...starting,id:'qa-prior-survey',survey_year:2568,lanes_left:4,lanes_right:4};
 const {writes,pavementReads,otherReads}=await visitPavement(page,[starting,frontage,prior],true,outcome==='scoped read fails');
 const sectionTab=page.locator('[data-hw-tab="sections"]');
 const pavementTab=page.locator('[data-hw-tab="pavement"]');
 const metric=page.locator('[data-section-two-lane-distance]').first();
 await sectionTab.click();
 await expect(metric).toContainText('1.000');
 await expect(metric.getByText('ข้อมูลไม่ครบช่วง',{exact:true})).toBeVisible();
 await pavementTab.click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-detail-pavement]').first().click();
 await page.locator('[data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await selectPavementChoice(page,form,'lanes_left','3');
 const previous=pavementReads.length, unrelated=otherReads.length;
 if(outcome==='cancel'){
  await form.locator('[data-pav-close]').click();
  await expect(form).toBeHidden();
  await sectionTab.click();
  await expect(metric).toContainText('1.000');
  expect(writes).toEqual([]);
  expect(pavementReads.slice(previous)).toEqual([]);
  expect(otherReads.length).toBe(unrelated);
  return;
 }
 await form.locator('[type="submit"]').click();
 await expect.poll(()=>writes.length).toBe(1);
 await expect.poll(()=>pavementReads.slice(previous)).toEqual([section.id]);
 expect(otherReads.length).toBe(unrelated);
 await expect(form).toBeHidden();
 if(outcome==='scoped read fails') await expect(page.locator('#operation-feedback').getByText('บันทึกบัญชีผิวทางแล้ว แต่ยังโหลดข้อมูลล่าสุดไม่สำเร็จ',{exact:true})).toBeVisible();
 await sectionTab.click();
 if(outcome==='scoped read fails'){
  await expect(metric).toHaveText('ไม่ระบุ');
  await expect(metric).not.toContainText(/1\.000|2\.000|987/);
 }else await expect(metric).toContainText('2.000');
 expect(writes).toHaveLength(1);
 expect(pavementReads.slice(previous)).toEqual([section.id]);
});

async function isolatedSectionOwner(page:Page){
 const fixture=await visitPavement(page,[]);
 await page.evaluate(async()=>{
  const [{createPnPavementDialogs},{mountNativeSmartChoice},{renderModalAction}]=await Promise.all([
   import(new URL('/pavement-ledger.js',location.href).href),import(new URL('/contract-controls-page.js',location.href).href),
   import(new URL('/app.js',location.href).href)
  ]);
  const dialog=document.createElement('dialog');
  dialog.id='qa-section-owner';document.body.append(dialog);
  const a={id:'opaque-a',route_id:'r',section_code:'0201',section_name:'ตอนหนึ่ง'};
  const b={id:'opaque-b',route_id:'r',section_code:'0202',section_name:'ตอนสอง'};
  const requests:string[]=[],changed:string[]=[],unexpected:string[]=[];
  const pending:{resolve:(value:unknown)=>void;reject:(err:Error)=>void}[]=[];
  const state={registryData:{routes:[{id:'r',route_code:'0042'},{id:'retired',is_active:false}],sections:[a,b,{...b,id:'hidden-section',is_active:false},{...b,route_id:'retired',id:'hidden-route'}]},pavementFilters:{sectionId:''}};
  const {openPnPavementForm}=createPnPavementDialogs({getView:()=> 'highways',getHighwayState:()=>state,
   modal(_title:string,html:string){
    dialog.innerHTML=html;dialog.showModal();
    dialog.querySelector('[name=sectionId]')?.addEventListener('change',event=>changed.push((event.target as HTMLSelectElement).value));
   },esc:String,$:(selector:string)=>dialog.querySelector(selector),makeLedgerSaveSession:()=>({clear(){}}),
   renderModalAction,mountNativeSmartChoice,pavementTablePresentation:{laneLabel:(id:string)=>id},
   formatControlSectionOption(s:typeof a,route:string){return 'ทล.'+route+' '+s.section_code+' '+s.section_name;},
   pnPublicCsvRequest(action:string,req:{action:string;sectionId:string;segmentId:string}){
    if(action!=='review'||req.action!=='form-load'){unexpected.push(action+':'+req.action);throw Error('unexpected write');}
    requests.push(req.sectionId);
    return new Promise((resolve,reject)=>pending.push({resolve,reject}));
   }
  });
  Object.assign(window,{qaPavementSection:{
   requests,changed,unexpected,open:()=>openPnPavementForm(),
   async settle(i:number,id:string,error=false){
    if(error)pending[i].reject(Error('mock failed '+id));
    else {
     const start=id==='opaque-a'?1000:3000;
     const fields={km_start_m:start,km_end_m:start+1000,note:id};
     pending[i].resolve({manualRecord:{segmentId:'',sectionId:id,bounds:fields,fields}});
    }
    await new Promise(resolve=>requestAnimationFrame(resolve));
   }
  }});
  await (window as any).qaPavementSection.open();
 });
 return fixture;
}

test('pavement section closed hydration leaves the former modal draft untouched',async({page})=>{
 await isolatedSectionOwner(page);
 const dialog=page.locator('#qa-section-owner');
 const form=dialog.locator('form');
 await selectPavementChoice(page,form,'section',/0201/);
 await expect(form.locator('[data-pav-status]')).toHaveText('กำลังโหลดข้อมูลช่วงทาง…');
 await dialog.locator('[data-pav-close]').click();
 await expect(dialog).toBeHidden();
 await page.evaluate(()=> (window as any).qaPavementSection.settle(0,'opaque-a'));
 expect(await form.locator('[data-pav-content]').evaluate(el=>(el as HTMLElement).hidden)).toBe(true);
 await page.evaluate(()=>(window as any).qaPavementSection.open());
 await expect(dialog.locator('[name=sectionId]')).toHaveValue('');
});

test('pavement section choice keeps scope on search and accepts only the current hydration',async({page})=>{
 const {writes}=await isolatedSectionOwner(page);
 const form=page.locator('#qa-section-owner form'),native=form.locator('[name=sectionId]');
 const trigger=form.locator('#pn-pav-section-trigger'),search=form.locator('#pn-pav-section-search');
 const list=form.locator('#pn-pav-section-list');
 const settle=(i:number,id:string,error=false)=>page.evaluate(args=>(window as any).qaPavementSection.settle(...args),[i,id,error]);
 const activity=()=>page.evaluate(()=>{
  const {requests,changed,unexpected}=(window as any).qaPavementSection;
  return {requests,changed,unexpected};
 });
 const save=form.locator('[type=submit]');
 await expect(native).toBeHidden();
 await expect(trigger).toContainText('เลือกตอนควบคุม');
 await expect(save).toBeDisabled();
 await pressPavementControl(page,trigger);
 await expect(list.getByRole('option')).toHaveCount(3);
 await pressPavementControl(page,search);
 await search.fill('0202');
 await expect(list.getByRole('option')).toHaveCount(1);
 await expect(list.getByRole('option')).toHaveText(/ตอนสอง/);
 await pressPavementControl(page,form.getByRole('button',{name:'ล้างคำค้น'}));
 await expect(search).toHaveValue('');
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 expect(await activity()).toEqual({requests:[],changed:[],unexpected:[]});
 await selectPavementChoice(page,form,'section',/0201/);
 await expect(native).toHaveValue('opaque-a');
 await expect(save).toBeDisabled();
 await selectPavementChoice(page,form,'section',/0201/);
 expect(await activity()).toEqual({requests:['opaque-a'],changed:['opaque-a'],unexpected:[]});
 await selectPavementChoice(page,form,'section',/0202/);
 await expect(native).toHaveValue('opaque-b');
 await pressPavementControl(page,trigger);
 await pressPavementControl(page,search);
 await search.fill('ตอนสอง');
 await settle(1,'opaque-b');
 await expect(search).toHaveValue('ตอนสอง');
 await expect(trigger).toHaveAttribute('aria-expanded','true');
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 await expect(form.locator('[name=km_start_m]')).toHaveValue('3+000');
 await expect(save).toBeEnabled();
 await settle(0,'opaque-a');
 await expect(form.locator('[name=km_start_m]')).toHaveValue('3+000');
 await expect(native).toHaveValue('opaque-b');
 await expect(form.locator('#pn-pav-mission-selection')).toHaveText('ทางบำรุง');
 await expect(form.locator('#pn-pav-median_type-trigger')).toBeEnabled();
 await expect(form.locator('#pn-pav-road_type-trigger')).toBeEnabled();
 const nav=form.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
 for(const [name,id] of [['ช่วงทาง','pn-pav-step-1'],['ช่องจราจร','pn-pav-step-lanes'],['เกาะกลาง','pn-pav-step-2'],['ประเภททาง','pn-pav-step-road'],['ตำแหน่ง','pn-pav-step-3'],['หมายเหตุ','pn-pav-step-4']]){
  await expect(nav.getByRole('button',{name,exact:true})).toHaveAttribute('aria-controls',id);
 }
 await pressPavementControl(page,nav.getByRole('button',{name:'เกาะกลาง',exact:true}));
 await expect(form.locator('#pn-pav-step-2')).toBeFocused();
 await selectPavementChoice(page,form,'section',/0201/);
 await selectPavementChoice(page,form,'section','เลือกตอนควบคุม');
 await settle(2,'opaque-a',true);
 await expect(native).toHaveValue('');
 await expect(form.locator('[data-pav-content]')).toBeHidden();
 await expect(form.locator('[data-pav-error]')).toBeEmpty();
 await expect(save).toBeDisabled();
 await selectPavementChoice(page,form,'section',/0202/);
 await settle(3,'opaque-a');
 await expect(form.locator('[data-pav-error]')).not.toBeEmpty();
 await expect(save).toBeDisabled();
 await selectPavementChoice(page,form,'section','เลือกตอนควบคุม');
 await selectPavementChoice(page,form,'section',/0202/);
 await settle(4,'opaque-b');
 await expect(save).toBeEnabled();
 expect(await activity()).toEqual({requests:['opaque-a','opaque-b','opaque-a','opaque-b','opaque-b'],changed:['opaque-a','opaque-b','opaque-a','','opaque-b','','opaque-b'],unexpected:[]});
 expect(writes).toEqual([]);
});

test('pavement section choice locks while explicit Add save uses its canonical scope',async({page})=>{
 let settle!:()=>void;
 const held=new Promise<void>(resolve=>{settle=resolve;});
 try{
  const {writes,pavementReads,externalAttempts}=await visitPavement(page,[existing],false,false,held);
  await page.locator('[data-hw-add-pavement-entry]').click();
  const form=page.locator('#pn-roadnet-pavement-form'),trigger=form.locator('#pn-pav-section-trigger');
  const baseline=pavementReads.length;
  await selectPavementChoice(page,form,'section',/0042.*0201/);
  await expect(form.locator('[name=sectionId]')).toHaveValue(section.id);
  await expect(form.locator('[name=km_start_m]')).toHaveValue('10+000');
  await pressPavementControl(page,trigger);
  await form.locator('#pn-pav-section-search').fill('nomatch');
  await form.locator('#pn-pav-section-search').press('Escape');
  expect(pavementReads).toHaveLength(baseline);
  expect(writes).toEqual([]);
  await form.locator('[name=km_start_m]').fill('11+000');
  await form.getByRole('button',{name:'บันทึก',exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  await expect(trigger).toBeDisabled();
  for(const field of ['L1_surface','L1_shoulder','R1_surface','R1_shoulder'])await expect(form.locator('#pn-pav-'+field+'-trigger')).toBeDisabled();
  expect(writes[0]).toMatchObject({section_id:section.id,km_start_m:11000,km_end_m:12000});
  expect(writes[0]).not.toHaveProperty('id');
  settle();
  await expect(form).toBeHidden();
  await expect.poll(()=>pavementReads.slice(baseline)).toEqual([section.id]);
  expect(writes).toHaveLength(1);
  expect(externalAttempts.filter(host=>!['fonts.googleapis.com','fonts.gstatic.com'].includes(host))).toEqual([]);
 }finally{settle();}
});

test('pavement lane count choices keep draft errors until one committed change',async({page})=>{
 const {writes}=await visitPavement(page,[existing]);
 await page.locator('[data-hw-add-pavement-entry]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 await selectPavementChoice(page,form,'section',/0042.*0201/);
 const left=form.locator('select[name=lanes_left]'),right=form.locator('select[name=lanes_right]');
 const trigger=form.locator('#pn-pav-lanes_left-trigger'),search=form.locator('#pn-pav-lanes_left-search');
 const error=form.locator('[data-pav-error]');
 await expect(left).toHaveValue('1');await expect(right).toHaveValue('1');
 await expect(left).toBeHidden();
 await expect(form.locator('[data-pav-lane]')).toHaveCount(2);
 await selectPavementChoice(page,form,'lanes_left','เลือกจำนวนช่อง');
 await expect(left).toHaveValue('');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect(error).toContainText('เลือกจำนวนช่องซ้ายและขวา');
 const activity=await form.evaluateHandle(root=>{
  const counts={change:0,input:0,rows:0,clear:0};
  root.addEventListener('change',e=>{if((e.target as Element).matches('select[name=lanes_left]'))counts.change++;});
  root.addEventListener('input',e=>{if((e.target as Element).matches('select[name=lanes_left]'))counts.input++;});
  new MutationObserver(records=>{counts.rows+=records.length;}).observe(root.querySelector('[data-pav-lanes]')!,{childList:true});
  new MutationObserver(records=>{counts.clear+=records.length;}).observe(root.querySelector('[data-pav-error]')!,{childList:true});
  return counts;
 });
 await pressPavementControl(page,trigger);
 await expect(form.locator('#pn-pav-lanes_left-list').getByRole('option')).toHaveCount(6);
 await pressPavementControl(page,search);
 await search.fill('never matches');
 await expect(form.locator('#pn-pav-lanes_left-list').getByRole('option')).toHaveCount(0);
 await pressPavementControl(page,form.getByRole('button',{name:'ล้างคำค้น'}));
 await search.fill('no rows');
 await search.evaluate(node=>(node as HTMLInputElement).blur());
 await search.press('Escape');
 await expect(trigger).toBeFocused();
 await selectPavementChoice(page,form,'lanes_left','เลือกจำนวนช่อง');
 expect(await activity.jsonValue()).toEqual({change:0,input:0,rows:0,clear:0});
 await expect(error).toContainText('เลือกจำนวนช่องซ้ายและขวา');
 await selectPavementChoice(page,form,'lanes_left','0');
 expect(await activity.jsonValue()).toEqual({change:1,input:0,rows:1,clear:1});
 await expect(error).toBeEmpty();
 await expect(trigger).toBeFocused();
 await expect(left).toHaveValue('0');
 await expect(form.locator('[data-pav-lane=R1]')).toBeVisible();
 await expect(form.locator('[data-pav-lane=L1]')).toHaveCount(0);
 const canonical=()=>form.evaluate(node=>Object.fromEntries(['lanes_left','lanes_right'].map(name=>[name,new FormData(node as HTMLFormElement).get(name)])));
 expect(await canonical()).toEqual({lanes_left:'0',lanes_right:'1'});
 await selectPavementChoice(page,form,'lanes_left','4');
 await selectPavementChoice(page,form,'lanes_right','4');
 expect(await canonical()).toEqual({lanes_left:'4',lanes_right:'4'});
 expect(await form.locator('[data-pav-lane]').evaluateAll(els=>els.map(e=>e.getAttribute('data-pav-lane')))).toEqual(['L1','L2','L3','L4','R1','R2','R3','R4']);
 await expect(form.locator('[data-pav-calc=twoLaneDistanceKm]')).toHaveText('8.000');
 await form.locator('[data-pav-close]').click();
 expect(writes).toEqual([]);
});

test('pavement lane count choices retain the Edit-only existing count above four',async({page})=>{
 const incumbent={...existing,lanes_left:5,lanes_right:1,lane_details:[{lane:'L5',surface_type:'Conc.',shoulder_type:'Mod AC.'}]};
 let settle!:()=>void;
 const hold=new Promise<void>(resolve=>{settle=resolve});
 try{
  const {writes}=await visitPavement(page,[incumbent],true,false,hold);
  await page.locator('[data-highway-table-manage]').click();
  await page.locator('[data-hw-edit-pavement]').first().click();
  const form=page.locator('#pn-roadnet-pavement-form');
  const left=form.locator('#pn-pav-lanes_left-trigger'),right=form.locator('#pn-pav-lanes_right-trigger');
  await expect(left).toContainText('5');
  await expect(form.locator('[name=sectionId]')).toBeVisible();
  await expect(form.locator('[name=sectionId]')).toBeDisabled();
  await selectPavementChoice(page,form,'lanes_left','4');
  await expect(form.locator('[data-pav-lane=L5]')).toHaveCount(0);
  await selectPavementChoice(page,form,'lanes_left','5');
  await expect(form.locator('[name=L5_surface]')).toHaveValue('Conc.');
  await expect(form.locator('[name=L5_shoulder]')).toHaveValue('Mod AC.');
  expect(writes).toEqual([]);
  await form.getByRole('button',{name:'บันทึก',exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  await expect(left).toBeDisabled();await expect(right).toBeDisabled();
  expect(writes[0]).toMatchObject({id:incumbent.id,lanes_left:5,lanes_right:1});
  expect(writes[0].lane_details).toContainEqual({lane:'L5',surface_type:'Conc.',shoulder_type:'Mod AC.'});
  settle();await expect(form).toBeHidden();expect(writes).toHaveLength(1);
 }finally{settle();}
});

test('pavement lane material choices isolate search, lane overrides and disposed popups',async({page})=>{
 const legacy='AC รุ่นเดิม';
 const row={...existing,lanes_left:1,lanes_right:1,lane_details:[
  {lane:'L1',surface_type:legacy,shoulder_type:null},{lane:'R1',surface_type:'Conc.',shoulder_type:'Mod AC.'}]};
 const {writes}=await visitPavement(page,[row]);
 const form=page.locator('#pn-roadnet-pavement-form');
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-edit-pavement]').first().click();
 const value=(key:string)=>form.locator('[name='+key+']');
 const trigger=(key:string)=>form.locator('#pn-pav-'+key+'-trigger');
 await expect(trigger('L1_surface')).toContainText(legacy);
 await expect(trigger('L1_shoulder')).toContainText('ไม่ระบุ');
 await expect(trigger('R1_shoulder')).toContainText('Mod AC.');
 await form.locator('[name=km_end_m]').fill('');
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 const error=form.locator('[data-pav-error]');
 await expect(error).not.toBeEmpty();
 const original=await error.textContent();
 await pressPavementControl(page,trigger('L1_shoulder'));
 const search=form.locator('#pn-pav-L1_shoulder-search');
 await pressPavementControl(page,search);
 await search.fill('no matches');
 await pressPavementControl(page,form.locator('#pn-pav-L1_shoulder-popup').getByRole('button',{name:'ล้างคำค้น'}));
 await search.fill('no matches');
 await search.evaluate(n=>(n as HTMLInputElement).blur());
 await search.dispatchEvent('change',{bubbles:true});
 await search.press('Escape');
 await expect(form).toBeVisible();
 await expect(trigger('L1_shoulder')).toBeFocused();
 await expect(error).toHaveText(original!);
 await expect(value('L1_shoulder')).toHaveValue('');
 await selectPavementChoice(page,form,'L1_surface','Cape Seal');
 await expect(error).toBeEmpty();
 await expect(value('L1_shoulder')).toHaveValue('Cape Seal');
 await expect(trigger('L1_shoulder')).toContainText('Cape Seal');
 await selectPavementChoice(page,form,'R1_surface','AC.');
 await expect(value('R1_shoulder')).toHaveValue('Mod AC.');
 await selectPavementChoice(page,form,'L1_shoulder','ไม่ระบุ');
 await selectPavementChoice(page,form,'L1_surface','Micro Seal');
 await expect(value('L1_shoulder')).toHaveValue('');
 await selectPavementChoice(page,form,'lanes_left','4');
 await selectPavementChoice(page,form,'lanes_right','4');
 await expect(form.locator('[data-pav-lane] .pn-smart-choice-trigger')).toHaveCount(16);
 const ids=await form.locator('[data-pav-lane] .pn-smart-choice-trigger').evaluateAll(nodes=>nodes.map(n=>n.id));
 expect(new Set(ids).size).toBe(16);
 await expect(value('L4_surface')).toHaveValue('AC.');
 await selectPavementChoice(page,form,'L4_shoulder','Conc.');
 await pressPavementControl(page,trigger('L4_surface'));
 // Simulate an already committed owner change while a child picker is open (mobile backdrop normally prevents pointer access).
 const departing=await form.locator('#pn-pav-L4_surface-popup').elementHandle();
 await value('lanes_left').evaluate(node=>{
  (node as HTMLSelectElement).value='1';node.dispatchEvent(new Event('change',{bubbles:true}));
 });
 const stale=await departing!.evaluate(node=>({attached:node.isConnected,hidden:(node as HTMLElement).hidden}));
 expect(stale).toEqual({attached:false,hidden:true});
 await selectPavementChoice(page,form,'lanes_left','4');
 await expect(value('L4_shoulder')).toHaveValue('Conc.');
 await expect(trigger('L4_shoulder')).toContainText('Conc.');
 await selectPavementChoice(page,form,'lanes_left','1');
 await selectPavementChoice(page,form,'lanes_left','4');
 await expect(form.locator('[data-pav-lane] .pn-smart-choice-trigger')).toHaveCount(16);
 await pressPavementControl(page,trigger('L4_surface'));
 await form.locator('#pn-pav-L4_surface-search').press('Escape');
 await expect(trigger('L4_surface')).toBeFocused();
 await expect(form).toBeVisible();
 await form.locator('[name=km_end_m]').fill('11+000');
 expect(writes).toEqual([]);
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({id:row.id,section_id:section.id,lanes_left:4,lanes_right:4});
 expect(writes[0].lane_details).toHaveLength(8);
 expect(writes[0].lane_details).toContainEqual({lane:'L1',surface_type:'Micro Seal',shoulder_type:null});
 expect(writes[0].lane_details).toContainEqual({lane:'L4',surface_type:'AC.',shoulder_type:'Conc.'});
 expect(writes[0].lane_details).toContainEqual({lane:'R1',surface_type:'AC.',shoulder_type:'Mod AC.'});
 await expect(form).toBeHidden();
});

test('pavement lane material choices reset their bindings when the Add section is replaced',async({page})=>{
 const {writes}=await isolatedSectionOwner(page);
 const form=page.locator('#qa-section-owner form');
 const settle=(i:number,id:string)=>page.evaluate(args=>(window as any).qaPavementSection.settle(...args),[i,id]);
 await selectPavementChoice(page,form,'section',/0201/);
 await settle(0,'opaque-a');
 await selectPavementChoice(page,form,'L1_surface','Conc.');
 await pressPavementControl(page,form.locator('#pn-pav-L1_shoulder-trigger'));
 const old=await form.locator('#pn-pav-L1_shoulder-popup').elementHandle();
 // This reproduces a committed owning-section update during a child's open lifecycle without requiring a click through a phone sheet.
 await form.locator('[name=sectionId]').evaluate(node=>{
  (node as HTMLSelectElement).value='opaque-b';node.dispatchEvent(new Event('change',{bubbles:true}));
 });
 expect(await old!.evaluate(node=>(node as HTMLElement).hidden)).toBe(true);
 await settle(1,'opaque-b');
 expect(await old!.evaluate(node=>node.isConnected)).toBe(false);
 await expect(form.locator('[name=L1_surface]')).toHaveValue('AC.');
 await expect(form.locator('[name=L1_shoulder]')).toHaveValue('AC.');
 await pressPavementControl(page,form.locator('#pn-pav-L1_shoulder-trigger'));
 await form.locator('#pn-pav-L1_shoulder-search').press('Escape');
 await expect(form.locator('#pn-pav-L1_shoulder-trigger')).toBeFocused();
 await expect(form).toBeVisible();
 await form.locator('[data-pav-close]').click();
 expect(writes).toEqual([]);
});

test('pavement location choices preserve legacy Pattani labels and clear only invalid children',async({page})=>{
 if(page.viewportSize()!.width>1300)await page.setViewportSize({width:1353,height:930});
 const row={...existing,lanes_left:1,lanes_right:1,province_name:'ปัตตานี',amphoe_name:'หนองจิก',tambon_name:'ชื่อตำบลเดิม'};
 const {writes}=await visitPavement(page,[row],true);
 await page.locator('[data-highway-table-manage]').click();
 await page.locator('[data-hw-edit-pavement]').first().click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const field=(k:string)=>form.locator('[name='+k+']');
 const trigger=(k:string)=>form.locator('#pn-pav-'+k+'-trigger');
 const search=form.locator('#pn-pav-amphoe_name-search'),popup=form.locator('#pn-pav-amphoe_name-popup');
 await expect(trigger('tambon_name')).toContainText('ชื่อตำบลเดิม');
 await expect(field('tambon_name')).toHaveValue('ชื่อตำบลเดิม');
 await trigger('amphoe_name').scrollIntoViewIfNeeded();
 const address=form.locator('#pn-pav-step-3'),note=form.locator('#pn-pav-step-4');
 const dimensions=()=>address.evaluate(n=>({height:n.getBoundingClientRect().height,noteOffset:(n.nextElementSibling?.getBoundingClientRect().top??0)-n.getBoundingClientRect().top}));
 const before=await dimensions();
 await pressPavementControl(page,trigger('amphoe_name'));
 expect(await dimensions()).toEqual(before);
 const bounds=await popup.boundingBox(),viewport=page.viewportSize()!;
 expect(bounds).not.toBeNull();
 expect(bounds!.x).toBeGreaterThanOrEqual(-1);
 expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(viewport.width+1);
 expect(bounds!.y).toBeGreaterThanOrEqual(0);
 expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(viewport.height+1);
 await pressPavementControl(page,search);
 await search.fill('โคกโพธิ์');
 await expect(popup.getByRole('option')).toHaveCount(1);
 await search.press('Enter');
 expect(writes).toEqual([]);
 await pressPavementControl(page,popup.getByRole('button',{name:'ล้างคำค้น'}));
 await search.fill('ไม่มีตัวเลือก');
 await search.press('Escape');
 await expect(trigger('amphoe_name')).toBeFocused();
 await expect(field('tambon_name')).toHaveValue('ชื่อตำบลเดิม');
 await selectPavementChoice(page,form,'amphoe_name','หนองจิก');
 await expect(field('tambon_name')).toHaveValue('ชื่อตำบลเดิม');
 await selectPavementChoice(page,form,'amphoe_name','โคกโพธิ์');
 await expect(field('province_name')).toHaveValue('ปัตตานี');
 await expect(field('tambon_name')).toHaveValue('');
 await selectPavementChoice(page,form,'tambon_name','นาประดู่');
 await expect(field('tambon_name')).toHaveValue('นาประดู่');
 await expect(note).toBeAttached();
 expect(writes).toEqual([]);
 await form.getByRole('button',{name:'บันทึก',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 expect(writes[0]).toMatchObject({id:row.id,province_name:'ปัตตานี',amphoe_name:'โคกโพธิ์',tambon_name:'นาประดู่'});
 await expect(form).toBeHidden();
});

test('pavement location choices scope non-Pattani catalog and retain named Other inputs',async({page})=>{
 if(page.viewportSize()!.width>1300)await page.setViewportSize({width:1353,height:930});
 const records=[
  {...existing,province_name:'นราธิวาส',amphoe_name:'อำเภอเอ',tambon_name:'ตำบลร่วม'},
  {...existing,id:'qa-area-b',province_name:'นราธิวาส',amphoe_name:'อำเภอบี',tambon_name:'ตำบลร่วม'},
  {...existing,id:'qa-area-other',province_name:'ยะลา',amphoe_name:'อำเภอข้ามจังหวัด',tambon_name:'ตำบลอื่น'},
  {...existing,id:'qa-area-inactive',is_active:false,province_name:'นราธิวาส',amphoe_name:'อำเภอไม่ได้ใช้',tambon_name:'ตำบลไม่ได้ใช้'}
 ];
 let settle!:()=>void;const hold=new Promise<void>(resolve=>{settle=resolve;});
 try{
  const {writes}=await visitPavement(page,records,false,false,hold);
  await page.locator('[data-hw-add-pavement-entry]').click();
  const form=page.locator('#pn-roadnet-pavement-form');
  await selectPavementChoice(page,form,'section',/0042.*0201/);
  await expect(form.locator('[name=province_name]')).toHaveValue('ปัตตานี');
  await selectPavementChoice(page,form,'province_name','นราธิวาส');
  await pressPavementControl(page,form.locator('#pn-pav-amphoe_name-trigger'));
  const options=form.locator('#pn-pav-amphoe_name-list').getByRole('option');
  await expect(options).toHaveText(['เลือกหรือเว้นว่าง','อำเภอเอ','อำเภอบี','อื่น ๆ (ระบุเอง)']);
  await pressPavementControl(page,options.getByText('อำเภอเอ',{exact:true}));
  await selectPavementChoice(page,form,'tambon_name','ตำบลร่วม');
  await selectPavementChoice(page,form,'amphoe_name','อำเภอบี');
  await expect(form.locator('[name=tambon_name]')).toHaveValue('ตำบลร่วม');
  await selectPavementChoice(page,form,'amphoe_name','เลือกหรือเว้นว่าง');
  await expect(form.locator('[name=amphoe_name]')).toHaveValue('');
  await expect(form.locator('[name=tambon_name]')).toHaveValue('');
  // A real named Other blur can expand the child options after its trigger starts opening in WebKit.
  await selectPavementChoice(page,form,'amphoe_name','อื่น ๆ (ระบุเอง)');
  const draftDistrict=form.getByRole('textbox',{name:'อำเภอ (ระบุเอง)',exact:true});
  await draftDistrict.fill('อำเภอเอ');
  await pressPavementControl(page,form.locator('#pn-pav-tambon_name-trigger'));
  const changedList=form.locator('#pn-pav-tambon_name-list').getByRole('option');
  await expect(changedList).toHaveText(['เลือกหรือเว้นว่าง','ตำบลร่วม','อื่น ๆ (ระบุเอง)']);
  // Simulate a later owner event while the child already has active search focus, without stealing focus.
  const childSearch=form.locator('#pn-pav-tambon_name-search');
  await pressPavementControl(page,childSearch);await childSearch.fill('ตำบลร่วม');
  const lateCommit=(value:string)=>draftDistrict.evaluate((node,text)=>{
   (node as HTMLInputElement).value=text;node.dispatchEvent(new Event('change',{bubbles:true}));
  },value);
  await lateCommit('อำเภอกรอกเอง');
  await expect(childSearch).toBeFocused();await expect(childSearch).toHaveValue('ตำบลร่วม');
  await expect(changedList).toHaveCount(0);
  await lateCommit('อำเภอเอ');
  await expect(childSearch).toBeFocused();await expect(childSearch).toHaveValue('ตำบลร่วม');
  await expect(changedList).toHaveText(['ตำบลร่วม']);
  await pressPavementControl(page,form.locator('#pn-pav-tambon_name-list').getByRole('option',{name:'ตำบลร่วม',exact:true}));
  await expect(form.locator('[name=tambon_name]')).toHaveValue('ตำบลร่วม');
  await selectPavementChoice(page,form,'amphoe_name','เลือกหรือเว้นว่าง');
  await selectPavementChoice(page,form,'amphoe_name','อื่น ๆ (ระบุเอง)');
  const district=form.getByRole('textbox',{name:'อำเภอ (ระบุเอง)',exact:true});
  await expect(district).toBeFocused();await district.fill('อำเภอกรอกเอง');
  await selectPavementChoice(page,form,'tambon_name','อื่น ๆ (ระบุเอง)');
  const custom=form.getByRole('textbox',{name:'ตำบล (ระบุเอง)',exact:true});
  await expect(custom).toBeFocused();await custom.fill('ตำบลกรอกเอง');
  await form.locator('[name=km_start_m]').fill('11+000');
  expect(writes).toEqual([]);
  await form.getByRole('button',{name:'บันทึก',exact:true}).click();
  await expect.poll(()=>writes.length).toBe(1);
  for(const key of ['province_name','amphoe_name','tambon_name'])await expect(form.locator('#pn-pav-'+key+'-trigger')).toBeDisabled();
  expect(writes[0]).toMatchObject({section_id:section.id,province_name:'นราธิวาส',amphoe_name:'อำเภอกรอกเอง',tambon_name:'ตำบลกรอกเอง'});
  settle();await expect(form).toBeHidden();expect(writes).toHaveLength(1);
 }finally{settle();}
});
