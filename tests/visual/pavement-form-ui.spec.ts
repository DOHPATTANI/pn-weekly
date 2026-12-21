import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';
const workspace=applyWorkCodeCatalog(normalizeState({version:1,revision:0,projects:[],contractors:[],years:[2569],reports:[],settings:{highwayConfig:{features:{longdoMap:false}}}}));
const road={id:'qa-route',route_code:'0042',official_name:'สายทดสอบ',is_active:true};
const section={id:'qa-sec',route_id:road.id,section_code:'0201',section_name:'ตอนทดสอบ',province_name:'ปัตตานี',km_start_m:10000,km_end_m:12000,is_active:true};
const existing={id:'qa-pavement',section_id:section.id,km_start_m:10000,km_end_m:11000,survey_year:2569,surface_type:'AC.',width_m:7,side:'both',is_active:true};
test.use({serviceWorkers:'block'});
for(const mode of ['light','dark'] as const){
test('pavement edit keeps theme contrast and sticky section rail in '+mode,async({page},info)=>{
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode})),mode);
 await page.context().route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments'){
   const {requested_kind:kind,requested_section_id:section_id}=req.request().postDataJSON();
   return req.fulfill({json:{kind,section_id:section_id??null,segments:kind==='pavement'&&(!section_id||section_id===existing.section_id)?[existing]:[]}});
  }
  return req.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();

 const detail=page.locator('[data-hw-detail-pavement]').first();
 const manager=page.locator('[data-highway-table-manage]');
 await expect(detail).toBeHidden();
 await manager.click();
 await detail.click();
 await page.locator('#pn-pavement-detail [data-pav-detail-edit]').click();
 const form=page.locator('#pn-roadnet-pavement-form');
 const rail=form.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
 await expect(rail).toBeVisible();
 const names=['ช่วงทาง','ช่องจราจร','เกาะกลาง','ประเภททาง','ตำแหน่ง','หมายเหตุ'];
 await expect(rail.getByRole('button')).toHaveText(names);
 if(page.viewportSize()!.width>640)await expect(rail.locator('.pn-action-glyph')).toHaveCount(6);
 const destinations=await rail.getByRole('button').evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-controls')));
 expect(destinations).toEqual(['pn-pav-step-1','pn-pav-step-lanes','pn-pav-step-2','pn-pav-step-road','pn-pav-step-3','pn-pav-step-4']);
 const keys=async(id:string)=>form.locator('#'+id).locator(':is(input,select,textarea)[name]').evaluateAll(items=>items.map(item=>item.getAttribute('name')).filter(n=>!n?.startsWith('lane_')));
 expect(await keys(destinations[0]!)).toEqual(['km_start_m','km_end_m']);
 expect((await keys(destinations[1]!)).slice(0,2)).toEqual(['lanes_left','lanes_right']);
 await expect(form.locator('#'+destinations[1]+' [data-pav-lanes]')).toHaveCount(1);
 expect(await keys(destinations[2]!)).toEqual(['median_type','median_width_m']);
 expect(await keys(destinations[3]!)).toEqual(['road_type','road_form','mission','eq_first','eq_second','eq']);
 expect(await keys(destinations[4]!)).toEqual(['province_name','amphoe_name','tambon_name']);
 expect(await keys(destinations[5]!)).toEqual(['note']);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 const surfaces=await form.evaluate(el=>{
  const rgb=(value:string)=>value.match(/[\d.]+/g)!.slice(0,3).map(Number);
  const lightness=(c:number[])=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((l,v,i)=>l+v*[.2126,.7152,.0722][i],0);
  return Array.from(el.querySelectorAll<HTMLElement>('.pn-pav-form-section h3,.pn-pav-form-section .hint,.pn-pav-form-section summary,.pn-pav-totals .sub,.pn-pav-totals output,.pn-pav-form-section label,.pn-pav-form-section input:not([hidden]):not([type=hidden]),.pn-pav-form-section select,.pn-pav-form-section textarea')).map(n=>{
   const card=n.closest('.card')!;
   const style=getComputedStyle(n.matches("input,select,textarea")?n:card), color=getComputedStyle(n).color;
   const values=[lightness(rgb(color)),lightness(rgb(style.backgroundColor))].sort((a,b)=>b-a);
   return {element:n.tagName,contrast:(values[0]+.05)/(values[1]+.05),bg:style.backgroundColor};
  });
 });
 expect(surfaces.length).toBeGreaterThanOrEqual(9);
 for(const surface of surfaces){
  expect(surface.contrast,surface.element).toBeGreaterThanOrEqual(4.5);
  if(mode==='dark')expect(surface.bg).not.toBe('rgb(255, 255, 255)');
 }
 const dims=await rail.evaluate(n=>({ width:n.clientWidth, scroll:n.scrollWidth, height:n.getBoundingClientRect().height,
  rows:new Set(Array.from(n.children,c=>Math.round(c.getBoundingClientRect().top))).size}));
 expect(dims.rows).toBe(1);
 expect(dims.height).toBeLessThanOrEqual(70);
 if(dims.scroll<=dims.width+1) {
  const paddingEnds=await rail.evaluate(n=>{
   const last=n.lastElementChild!.getBoundingClientRect(),right=n.getBoundingClientRect().right;
   return {empty:right-last.right,padding:parseFloat(getComputedStyle(n).paddingRight)};
  });
  expect(Math.abs(paddingEnds.empty-paddingEnds.padding)).toBeLessThanOrEqual(1);
 }
 const last=rail.getByRole('button',{name:'หมายเหตุ'});
 await last.click();
 const note=form.locator('#pn-pav-step-4');
 await expect(note).toBeFocused();
 const layout=await note.evaluate(e=>{
  const r=e.closest('form')!.querySelector('.form-section-rail')!.getBoundingClientRect();
  const body=e.closest('.dialog-body')!;
  const rail=e.closest('form')!.querySelector('.form-section-rail')!;
  return {top:r.top,bodyTop:body.getBoundingClientRect().top,bottom:r.bottom,target:e.getBoundingClientRect().top,
   leftGap:r.left-body.getBoundingClientRect().left,rightGap:body.getBoundingClientRect().left+body.clientWidth-r.right,
   color:getComputedStyle(rail).backgroundColor,hit:rail.contains(document.elementFromPoint(r.left+2,r.top+2)),
   scroll:body.scrollTop,position:getComputedStyle(rail).position};
 });
 expect(layout.scroll).toBeGreaterThan(0);
 expect(layout.position).toBe("sticky");
 expect(Math.abs(layout.leftGap)).toBeLessThanOrEqual(1);
 expect(Math.abs(layout.rightGap)).toBeLessThanOrEqual(1);
 expect(layout.color).not.toBe('rgba(0, 0, 0, 0)');
 expect(layout.hit).toBe(true);
 expect(Math.abs(layout.top-layout.bodyTop)).toBeLessThanOrEqual(1);
 expect(layout.target).toBeGreaterThanOrEqual(layout.bottom-1);
 await expect(form.getByRole('button',{name:'บันทึก',exact:true})).toBeVisible();
 await form.getByRole('button',{name:'ลบ',exact:true}).click();
 const confirm=page.locator('[data-confirm-action-popup=ledger-delete]');
 await expect(confirm).toBeVisible();
 await confirm.getByRole('button',{name:'ยกเลิก'}).click();
 await expect(form).toBeVisible();
 await form.locator('[data-pav-close]').click();
 await expect(form).toBeHidden();
});
}

test('right-of-way edit groups fields, preserves kilometre values and previews without saving',async({page})=>{
 const control={...section,km_start_m:69759,km_end_m:90000};
 const row={id:'qa-row',section_id:control.id,km_start_m:69759,km_end_m:69811,side:'both',row_width_left_m:20,row_width_right_m:20,row_width_m:40,is_active:true};
 const writes:string[]=[];
 await page.context().route('**/*',req=>{
  const u=new URL(req.request().url());if(['127.0.0.1','localhost'].includes(u.hostname))return req.continue();
  if(!u.hostname.endsWith('.supabase.co'))return req.abort();
  const rpc=u.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return req.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return req.fulfill({json:{routes:[road],sections:[control],audit:[]}});
  if(rpc==='pn2_highway_list_import_batch')return req.fulfill({json:{batch:null,rows:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return req.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return req.fulfill({json:{kind:req.request().postDataJSON().requested_kind,section_id:null,segments:req.request().postDataJSON().requested_kind==='row'?[row]:[]}});
  if(rpc?.startsWith('pn2_highway_'))writes.push(rpc);
  return req.abort();
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="row"]').click();
 const table=page.locator('[data-hw-mobile-pane=table]');
 if(await table.isVisible())await table.click();
 const edit=page.locator('[data-hw-edit-row]').first();
 await expect(edit).toBeHidden();
 await page.locator('[data-highway-table-manage]').click();
 await edit.click();
 const form=page.locator('#pn-manual-form');
 const start=form.locator('[data-manual-field=km_start_m]'),end=form.locator('[data-manual-field=km_end_m]');
 const scope=form.locator('fieldset').first();
 await expect(scope.locator('[name=sectionId]')).toHaveCount(1);
 await expect(scope.locator('[data-manual-field^=km_]')).toHaveCount(2);
 await expect(form.locator('[data-manual-field=side],[data-manual-field=legal_reference]')).toHaveCount(0);
 await expect(start).toHaveValue('69+759');
 await expect(end).toHaveValue('69+811');
 await expect(form.getByRole('button',{name:/ล้างค่า/})).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'แก้ไขบัญชีเขตทาง'})).toBeVisible();
 await expect(form.locator('[name=dataset]')).toBeHidden();
 await expect(form.locator('[name=segmentId]')).toBeHidden();
 await expect(form.locator('[name=sectionId]')).toBeDisabled();
 await expect(form.locator('legend')).toHaveText(['ตอนควบคุมและช่วง กม.','ความกว้างเขตทาง']);
 const offsets=await form.locator('.pn-manual-widths input').evaluateAll(inputs=>inputs.map(x=>Math.round(x.getBoundingClientRect().top)));
 expect(offsets).toHaveLength(3);
 expect(new Set(offsets).size).toBe(1);
 await form.locator('[data-manual-prepare]').click();
 await expect(form.locator('[data-manual-status]')).toContainText('ยังไม่มีค่าที่เปลี่ยน');
 await end.fill('69+812');
 const left=form.locator('[data-manual-field=row_width_left_m]'),total=form.locator('[data-manual-field=row_width_m]');
 await expect(total).toHaveValue('40');
 await expect(total).not.toBeEditable();
 await left.fill('25');
 await expect(total).toHaveValue('45');
 await form.locator('[data-manual-prepare]').click();
 await expect(form.locator('[data-manual-review]')).toContainText('69+812');
 await expect(form.locator('[data-manual-review]')).toContainText('25');
 await expect(form.locator('[data-manual-review]')).not.toContainText('row_width_m');
 await expect(form.locator('[data-hw-action=confirm-csv-review]')).toBeVisible();
 await expect(form.getByRole('button',{name:'บันทึก',exact:true})).toBeVisible();
 await form.getByRole('button',{name:'ลบ',exact:true}).click();
 const confirm=page.locator('[data-confirm-action-popup=ledger-delete]');
 await expect(confirm).toBeVisible();
 await confirm.getByRole('button',{name:'ยกเลิก'}).click();
 await expect(end).toHaveValue('69+812');
 expect(writes).toEqual([]);
});

for(const mode of ['light','dark'])test('pavement add has no exposed seam above its sticky section rail at 538px ('+mode+')',async({page},info)=>{
 test.skip(!['mobile-390','webkit-390'].includes(info.project.name));
 await page.setViewportSize({width:538,height:810});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({mode,theme:'emerald',fontSize:16,motion:false})),mode);
 const writes:string[]=[];
 const control={...section,km_start_m:69759,km_end_m:90000};
 await page.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url()),rpc=url.pathname.split('/').at(-1)??'';
  if(['127.0.0.1','localhost'].includes(url.hostname)&&request.method()==='GET')return route.continue();
  if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(rpc))return route.fulfill({json:workspace});
  if(rpc==='pn2_load_branding')return route.fulfill({json:{}});
  if(rpc==='pn2_highway_list_registry')return route.fulfill({json:{routes:[road],sections:[control],audit:[]}});
  if(rpc==='pn2_highway_pavement_distance_v1')return route.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_segments')return route.fulfill({json:{kind:request.postDataJSON().requested_kind,section_id:null,segments:[]}});
  if(rpc==='pn2_highway_list_import_batch')return route.fulfill({json:{batch:null,rows:[]}});
  if(!['GET','HEAD','OPTIONS'].includes(request.method()))writes.push(rpc);
  return route.abort();
 });
 await page.goto('/highways');
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
 await page.locator('[data-hw-tab="pavement"]').click();
 await page.locator('[data-hw-add-pavement-entry]').click();
 const dialog=page.locator('#modal[open]');
 await expect(dialog.getByRole('heading',{name:'เพิ่มช่วงบัญชีผิวทาง'})).toBeVisible();
 await dialog.locator('#pn-pav-section-trigger').tap();
 await dialog.locator('#pn-pav-section-list').getByRole('option',{name:/0042.*0201/}).tap();
 await expect(dialog.locator('[name=sectionId]')).toHaveValue(control.id);
 const rail=dialog.getByRole('navigation',{name:'ไปยังหัวข้อบัญชีผิวทาง'});
 await expect(rail).toBeVisible();
 const km=dialog.locator('[name=km_start_m]');
 await expect(km).toHaveValue('69+759');
 await expect(dialog.locator('[name=km_end_m]')).toHaveValue('90+000');
 const seam=await km.evaluate(input=>{
  const d=input.closest('dialog')!,body=d.querySelector('.dialog-body')!,head=d.querySelector('.dialog-head')!,rail=d.querySelector('.form-section-rail')!;
  body.scrollTop+=input.getBoundingClientRect().top-body.getBoundingClientRect().top;
  const bounds=rail.getBoundingClientRect(),headBottom=head.getBoundingClientRect().bottom;
  const covered=[1,3,6,9,12].every(dy=>rail.contains(document.elementFromPoint(bounds.left+20,headBottom+dy)));
  return {gap:bounds.top-headBottom,covered,scroll:body.scrollTop,color:getComputedStyle(rail).backgroundColor,
   rows:new Set([...rail.children].map(c=>Math.round(c.getBoundingClientRect().top))).size};
 });
 expect(seam.scroll).toBeGreaterThan(20);
 expect(Math.abs(seam.gap)).toBeLessThanOrEqual(1);
 expect(seam.covered).toBe(true);
 expect(seam.color).not.toBe('rgba(0, 0, 0, 0)');
 expect(seam.rows).toBe(1);
 await rail.getByRole('button',{name:'หมายเหตุ'}).click();
 await expect(dialog.locator('#pn-pav-step-4')).toBeFocused();
 await dialog.locator('[data-pav-close]').click();
 await expect(dialog).toHaveCount(0);
 expect(writes).toEqual([]);
});
