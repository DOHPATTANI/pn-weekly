import {toggleFixtureTheme} from './theme-fixture';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

// A production service worker can bypass page route fixtures on navigation.
test.use({serviceWorkers:'block'});

const workspace = applyWorkCodeCatalog(normalizeState({
 version:1, revision:0, years:[2569], projects:[], reports:[], contractors:[], settings:{},
 contractRegistry:[
  {id:'qa-work',contract:'ปน.99/2569',title:'ปรับปรุงทางทดสอบ',year:2569,funding:'DOH',
   segments:[{routeNumber:'0042',controlSection:'0201',sectionName:'ตอนทดสอบ',kmStart:'10+000',kmEnd:'12+000'}]},
  {id:'qa-other',contract:'ปน.98/2569',title:'งบอีกประเภท',year:2569,funding:'PROVINCE',
   segments:[{routeNumber:'0042',controlSection:'0201',sectionName:'ตอนทดสอบ',kmStart:'10+000',kmEnd:'12+000'}]}
 ]
}));
const route = {id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',province_name:'ปัตตานี'};
const section = {id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบ',
 km_start_m:10000,km_end_m:12000,km_direction_status:'ascending',reference_geom:{type:'LineString',coordinates:[
  [101.25,6.8691],[101.251,6.8691],[101.251,6.8701]
 ]}};
const otherRoute = {id:'qa-road-other',route_code:'0043',official_name:'อีกสายทดสอบ',province_name:'ปัตตานี'};
const otherSection = {...section,id:'qa-sec-other',route_id:otherRoute.id,section_code:'0301',section_name:'อีกตอน'};
const pavement = [
 {id:'pav-first', subdistrict_name:'บางเขา', district_name:'หนองจิก', province_name:'ปัตตานี', section_id:section.id, km_start_m:10000, km_end_m:11000, surface_type:'AC', road_type:'ทางหลัก', survey_year:2569, geometry:section.reference_geom},
 {id:'pav-second', subdistrict_name:'บ่อทอง', district_name:'หนองจิก', province_name:'ปัตตานี', section_id:section.id, km_start_m:11000, km_end_m:12000, surface_type:'AC', road_type:'ทางหลัก', survey_year:2569, geometry:section.reference_geom},
];
const mockLongdo = `
 class Overlay {constructor(points, options){this.points=points;this.options=options;}location(){return this.points;}}
 window.longdo={Layers:{NORMAL:'normal',LIGHT:'light',NIGHT:'night'},Polyline:Overlay,Polygon:Overlay,Marker:Overlay,Map:class{
  constructor({placeholder, layer}){
   this.center={lon:101.25,lat:6.8691};
   const pad=document.createElement('div');
   pad.style.cssText='position:absolute;inset:0;background:#dae7e9';
   pad.setAttribute('data-qa-map','');
   pad.dataset.qaBasemap=layer?.[0]??'';
   this.Layers={setBase:value=>{pad.dataset.qaBasemap=value;}};
   pad.innerHTML='<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="แนวอ้างอิง"><path d="M 5 70 H 90 V 15" fill="none" stroke="#899a99" stroke-width="2"/></svg>';
   placeholder.append(pad);
   const layerTools=document.createElement('div');
   layerTools.style.cssText='position:absolute;right:8px;top:8px;color:#eef2f5';
   layerTools.innerHTML='<button type="button" aria-pressed="true">แผนที่</button><button type="button" aria-pressed="false">ดาวเทียม</button><button type="button" aria-pressed="false">จราจร</button><button type="button" aria-pressed="false">อื่นๆ</button>';
   pad.append(layerTools);
   pad.addEventListener('click', ev=>{
    const box=pad.getBoundingClientRect();
    this.center=(ev.clientX-box.left<box.width/2)?{lon:101.25,lat:6.8691}:{lon:101.251,lat:6.8701};
   });
   const callbacks={};
   this.Event={bind:(event,fn)=>{if(event==='ready')queueMicrotask(fn);else callbacks[event]=fn;},unbind:event=>delete callbacks[event]};
   this.zoom=(value)=>{if(value!=null){this.z=value;callbacks.zoom?.();}return this.z??10;};
   window.qaSetMapZoom=value=>this.zoom(value);
   let activePopup;
   const showPopup=overlay=>{
    activePopup?.node.remove();
    const node=document.createElement('section');node.dataset.qaConstructionPopup='';
    node.style.cssText='position:absolute;background:white;padding:1rem;inset:10% 15% auto;z-index:300';
    node.innerHTML=overlay.options.popup.title+overlay.options.popup.detail;
    const close=document.createElement('button');close.type='button';close.textContent='Close popup';
    close.onclick=()=>{node.remove();activePopup=null;};node.append(close);
    pad.append(node);activePopup={node,overlay};
   };
   this.Overlays={
    add:(overlay)=>{
     if(overlay.options?.icon?.html?.includes('data-hw-row-width')){
      const marker=document.createElement('span');marker.innerHTML=overlay.options.icon.html;pad.append(marker);overlay.el=marker;return;
     }
     if(overlay.options?.icon?.html?.includes('data-hw-line-label')){
      const marker=document.createElement('span');
      const left=overlay.points.lon>101.252?'75%':'30%';
      marker.className='maplibregl-marker';
      marker.style.cssText='position:absolute;z-index:204;left:'+left+';top:40%;width:32px;height:28px';
      marker.dataset.qaMidpoint=overlay.points.lon+','+overlay.points.lat;
      marker.innerHTML=overlay.options.icon.html;
      pad.append(marker);overlay.el=marker;return;
     }
     if(overlay.options?.popup && overlay.options?.icon?.html){
      const marker=document.createElement('button');marker.dataset.qaConstructionMarker='';
      marker.style.cssText='position:absolute;left:30%;top:40%;background:white;';
      marker.innerHTML=overlay.options.icon.html;marker.addEventListener('click',()=>showPopup(overlay));
      pad.append(marker);overlay.el=marker;return;
     }
     if(overlay.options?.icon?.html && /^(?:ต้นตอนควบคุม|ปลายตอนควบคุม|จุด [AB] ที่ปัก|เริ่มต้น |สิ้นสุด )/.test(overlay.options.title??'')){
      const marker=document.createElement(overlay.options.draggable?'button':'span');
      marker.dataset.qaSectionEndpoint=overlay.options.title;
      marker.style.cssText='position:absolute;left:'+(/B$|จุด B/.test(overlay.options.title)?'76%':'12%')+';top:55%';
      marker.innerHTML=overlay.options.icon.html;
      if(overlay.options.draggable) marker.addEventListener('click',event=>{
       overlay.points=event.shiftKey?{lon:102,lat:7}:{lon:101.2504,lat:6.8691};
       callbacks.overlayDrop?.(overlay);
      });
      pad.append(marker);overlay.el=marker;return;
     }
     if(overlay.options?.draggable){
      const marker=document.createElement('button');marker.dataset.qaDraftMarker='';
      marker.style.cssText='position:absolute;top:60%;left:48%';
      marker.textContent='จุดดัดทดลอง';
      marker.addEventListener('click',()=>{
       overlay.points={lon:101.2505,lat:6.86895};
       callbacks.overlayDrop?.(overlay);
      });
      pad.append(marker);overlay.el=marker;return;
     }
     if(![4,5,7,8,9,11].includes(overlay.options?.lineWidth)&&!overlay.options?.popup&&!overlay._sectionId?.startsWith('row-'))return;
     const path=document.createElementNS('http://www.w3.org/2000/svg','path');
     if(overlay.options?.popup){path.dataset.qaConstructionWidth=String(overlay.options.lineWidth);path.addEventListener('click',()=>showPopup(overlay));}
     else if(overlay.options.lineWidth===9)path.dataset.qaPreviewLine='';
     else if(overlay.options.lineWidth===8 && !overlay._sectionId){
      path.dataset.qaDraftPoints=String(overlay.points.length);
      path.dataset.qaDraftInterior=String(overlay.points[1]?.lat);
      path.dataset.qaDraftStart=String(overlay.points[0]?.lon);
     } else path.dataset.qaStyleWidth=String(overlay.options.lineWidth);
     if(overlay._sectionId && overlay.options.lineWidth===4)path.dataset.qaBaseStroke=overlay._sectionId;
     if(overlay._sectionId?.startsWith('pav-') && [4,5].includes(overlay.options.lineWidth))path.dataset.qaPavementStroke=overlay._sectionId;
     if(overlay._sectionId?.startsWith('row-'))path.dataset.qaRowStroke=overlay._sectionId;
     path.setAttribute('d','M 5 70 H 90 V 15');
     path.setAttribute('fill','none');path.setAttribute('stroke',overlay.options.lineColor);path.setAttribute('stroke-width','3');
     path.style.pointerEvents='none';pad.firstElementChild.append(path);overlay.el=path;
    },
    remove:overlay=>{overlay.el?.remove();if(activePopup?.overlay===overlay){activePopup.node.remove();activePopup=null;}}
   };
  }
  location(value){if(value)this.center=value;return this.center;}
 }};`;

test('pin and preview only the chosen highway reference on responsive layouts', async ({page}, info) => {
 const width={'desktop-reference':1440,'tablet-768':768,'mobile-390':process.env.PN_HIGHWAY_ANNOTATION_VIEWPORT === '1' ? 492 : 375}[info.project.name];
 await page.setViewportSize({width,height:900});
 const errors=[], unapproved=[];
 page.on('pageerror', error=>errors.push(error.message));
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost'){
   return request.continue();
  }
  if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return request.fulfill({contentType:'text/javascript',body:mockLongdo});
  if(!url.hostname.endsWith('.supabase.co'))return request.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return request.fulfill({json:workspace});
  if(rpc==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route,otherRoute],sections:[section,otherSection],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{kind:request.request().postDataJSON()?.requested_kind,section_id:null,segments:request.request().postDataJSON()?.requested_kind==='pavement'?pavement:[]}});
  if(rpc==='pn2_highway_list_import_batch')return request.fulfill({json:{batch:null,rows:[]}});
  unapproved.push(rpc);return request.fulfill({status:403,json:{message:'Only fixture reads allowed'}});
 });
 await page.addInitScript(() => localStorage.setItem('pn-weekly-ui-theme-v1', JSON.stringify({mode:'dark'})));
 await page.goto('/highways');
 const openMap=page.locator('[data-hw-mobile-pane="map"]');
 await expect(page.locator('#hw-reference-preview')).toBeAttached();
 await expect(page.locator('#app .hw-status-strip, #app .operational-more, #app .hw-road-manager-entry')).toHaveCount(0);
 const tabs=page.getByRole('tablist',{name:'หมวดทะเบียนทางหลวง'});
 const filters=page.locator('.hw-filter-bar[aria-label="ตัวกรองทะเบียนทางหลวง"] .hw-filter-actions');
 const buttonInset=await filters.evaluate(el=>el.getBoundingClientRect().right-el.lastElementChild!.getBoundingClientRect().right);
 expect(Math.abs(buttonInset)).toBeLessThan(2);
 if(width<=640){
  await expect(tabs).toHaveCSS('flex-wrap','nowrap');
  await expect(tabs).toHaveCSS('overflow-x','auto');
  expect(await tabs.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
 }

 if(width===1440){
  const table=page.locator('table[data-table-owner="highways-search"]');
  // Older WebKit does not expose these CSS properties; still exercise page-wheel behavior below.
  const overscrollSupport=await page.evaluate(()=>CSS.supports('overscroll-behavior-x','contain')&&CSS.supports('overscroll-behavior-y','auto'));
  if(overscrollSupport){
   await expect(table.locator('..')).toHaveCSS('overscroll-behavior-y','auto');
   await expect(table.locator('..')).toHaveCSS('overscroll-behavior-x','contain');
  }
  await table.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await table.hover();
  const before=await page.evaluate(()=>({y:scrollY,max:document.scrollingElement!.scrollHeight-innerHeight}));
  const delta=before.y<before.max-150?150:-150;
  await page.mouse.wheel(0,delta);
  await expect.poll(async()=>Math.sign(await page.evaluate(()=>scrollY)-before.y)).toBe(Math.sign(delta));
 }

 if(width<=640){
  await page.locator('[data-highway-table-manage]').click();
  const record=page.locator('table[data-table-owner="highways-search"].mobile-records [data-hw-select-section]').first();
  for(const selector of ['[data-hw-map-section]','[data-hw-audit-entity]']){
   const button=record.locator(selector);
   await expect(button).toBeVisible();
   await expect(button).toHaveCSS('font-size','13px');
   expect((await button.boundingBox())?.height).toBe(44);
   expect(await button.evaluate(el=>getComputedStyle(el,'::before').height)).toBe('34px');
  }
  const mapBtn=await record.locator('[data-hw-map-section]').boundingBox();
  const historyBtn=await record.locator('[data-hw-audit-entity]').boundingBox();
  if(width===492) expect(mapBtn?.y).toBe(historyBtn?.y);
  const detail=record.locator('[data-hw-search-view]');
  await expect(detail).toBeVisible();
  expect((await detail.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await detail.click();
  await expect(page.locator('#modal')).toBeVisible();
  await page.locator('#modal [data-row-detail-close]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await info.attach('compact-control-section-card',{body:await record.screenshot(),contentType:'image/png'});
 }

 if(await openMap.isVisible())await openMap.click();
 const panel=page.locator('#hw-reference-preview'), stage=page.locator('.hw-map-stage'),pad=page.locator('[data-qa-map]');
 const readColor=(key:string)=>page.locator(`[data-hw-route-swatch="${key}"]`).evaluate(el=>el.style.getPropertyValue('--hw-route-color'));
 const firstColor=await readColor('qa-road'), secondColor=await readColor('qa-road-other');
 expect(firstColor).toMatch(/^#[0-9a-f]{6}$/i);expect(firstColor).not.toBe(secondColor);
 await expect(page.locator('[data-qa-base-stroke="qa-sec"]')).toHaveAttribute('stroke',firstColor);
 await expect(page.locator('[data-qa-base-stroke="qa-sec-other"]')).toHaveAttribute('stroke',secondColor);
 if(width>900){
  const toggle=page.locator('[data-hw-map-collapse]');
  await toggle.click();
  await expect(page.locator('#hw-search-map-pane')).toBeHidden();
  await expect(toggle).toHaveAccessibleName('แสดงแผนที่');
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('.hw-route-group')).toHaveCount(2);
  await page.locator('[data-highway-table-manage]').click();
  await page.locator('[data-hw-map-section="qa-sec"]').click();
  await expect(page.locator('#hw-search-map-pane')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  expect(await readColor('qa-road')).toBe(firstColor);
 }

 await expect(pad).toHaveAttribute('data-qa-basemap','normal');

 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode','dark');
 await toggleFixtureTheme(page);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode','light');
 await expect(pad).toHaveAttribute('data-qa-basemap','normal');
 await toggleFixtureTheme(page);
 await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode','dark');
 const mapPane=page.getByRole('region',{name:'แผนที่แนวเส้นทางหลวง',exact:true});
 const zoom=mapPane.getByRole('button',{name:'ซูมแนวเส้น',exact:true});
 await expect(zoom.locator('svg')).toHaveCount(1);
 const title=await mapPane.getByRole('heading').boundingBox(), zoomBox=await zoom.boundingBox();
 expect(zoomBox!.x).toBeGreaterThan(title!.x);
 expect(Math.abs(zoomBox!.y-title!.y)).toBeLessThan(8);
 await expect(mapPane.locator('.hw-pane-head .pill, :scope > details')).toHaveCount(0);
 await expect(panel).toBeHidden();
 await zoom.click();
 await expect(pad).toBeVisible();
 const launch=page.getByRole('button',{name:'จัดการเส้นถนนและพื้นที่ก่อสร้าง',exact:true});
 const manager=page.getByRole('dialog',{name:'จัดการเส้นถนนและพื้นที่ก่อสร้าง'});
 await expect(mapPane.locator('[data-hw-open-road-manager] svg')).toHaveCount(1);
 await launch.click();
 await expect(manager).toBeVisible();
 await expect(manager.locator('[data-hw-manager-tools] > details')).toHaveCount(4);
 await expect(panel).toBeVisible();
 const layer=page.locator('details').filter({has:page.locator('[data-hw-construction-enabled]')});
 await layer.locator('summary').click();
 await layer.locator('[data-hw-construction-enabled]').check();
 await expect(layer.locator('[data-hw-construction-scope]')).toContainText('1 ช่วงตรงตามแนวอ้างอิง');
 await layer.locator('[data-hw-construction-outline]').selectOption('#ffffff');
 await expect(page.locator('[data-qa-construction-width="11"]')).toHaveAttribute('stroke','#ffffff');
 await page.locator('[data-qa-construction-marker]').click();
 await expect(page.locator('[data-qa-construction-popup]')).toContainText('ปน.99/2569');
 await expect(page.locator('[data-qa-construction-popup]')).not.toContainText('ปน.98/2569');
 await info.attach('construction-map-'+width,{body:await page.screenshot(),contentType:'image/png'});
   await page.getByRole('button',{name:'Close popup'}).click();
   await expect(page.locator('[data-qa-construction-popup]')).toHaveCount(0);
   await page.locator('[data-qa-construction-marker]').click();
 await layer.locator('[data-hw-construction-enabled]').uncheck();
 await expect(page.locator('[data-qa-construction-marker]')).toHaveCount(0);
 await expect(page.locator('[data-qa-construction-popup]')).toHaveCount(0);
 await layer.locator('summary').click();
 const styleForm=page.locator('form[data-hw-line-style-preview]');
 await styleForm.locator('xpath=..').locator('summary').click();
 await styleForm.locator('[name=color]').fill('#bd2043');
 await styleForm.locator('[name=width]').fill('7');
 await styleForm.locator('[name=borderColor]').fill('#ffffff');
 await styleForm.locator('[name=borderWidth]').fill('2');
 await styleForm.getByRole('button',{name:'แสดงรูปแบบเส้น'}).click();
 await expect(styleForm.locator('output')).toContainText('เฉพาะในแผนที่');
 await expect(page.locator('[data-qa-style-width="7"]')).toHaveAttribute('stroke','#bd2043');
 await expect(page.locator('[data-qa-style-width="11"]')).toHaveAttribute('stroke','#ffffff');
 const auto=styleForm.getByRole('button',{name:'แยกสีทุกสาย'});
 await expect(auto).toHaveAttribute('aria-pressed','true');
 expect(await readColor('qa-road')).toBe('#bd2043');
 await auto.click();await expect(auto).toHaveAttribute('aria-pressed','false');
 await auto.click();await expect(auto).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-qa-style-width="7"]')).toHaveAttribute('stroke','#bd2043');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 await info.attach('line-style-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await styleForm.locator('xpath=..').locator('summary').click();
 await panel.locator('summary').click();
 await expect(stage).toHaveAttribute('data-hw-reference-open','');
 await expect(panel.locator('[role=status]')).toContainText('A/B จากปลายแนวทะเบียน');
 await expect(page.locator('[data-reference-run]')).toBeEnabled();
 const tap=await pad.boundingBox();
 expect(tap).not.toBeNull();
 await pad.click({position:{x:Math.ceil(tap.width*.2),y:70}});
 await page.locator('[data-reference-pin="a"]').click();
 await expect(page.locator('[data-reference-run]')).toBeEnabled();
 await pad.click({position:{x:Math.floor(tap.width*.8),y:70}});
 await page.locator('[data-reference-pin="b"]').click();
 await page.locator('[data-reference-run]').click();
 await expect(page.locator('[data-qa-preview-line]')).toHaveCount(1);
 await expect(panel.locator('[role=status]')).toContainText('ไม่บันทึกและไม่ยืนยันฝั่งถนน');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 for(const action of await panel.locator('button').all()){
  const b=await action.boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(width+1);
 }
 await panel.scrollIntoViewIfNeeded();await page.evaluate(()=>document.fonts.ready);
 await info.attach('pinned-preview-'+width,{body:await page.screenshot(),contentType:'image/png'});
 const edit=page.locator('#hw-reference-editor');await expect(edit).toBeVisible();
 const endpoints=page.locator('[data-qa-section-endpoint]');
 await expect(endpoints).toHaveCount(0);
 await edit.locator('summary').click();await expect(stage).toHaveAttribute('data-hw-draft-open','');
 await expect(endpoints).toHaveCount(2);
 await expect(endpoints.nth(0)).toHaveAttribute('data-qa-section-endpoint','ต้นตอนควบคุม A');
 await expect(endpoints.nth(1)).toHaveAttribute('data-qa-section-endpoint','ปลายตอนควบคุม B');
 await edit.locator('summary').click();await expect(endpoints).toHaveCount(0);
 await edit.locator('summary').click();await expect(endpoints).toHaveCount(2);
 const action=type=>edit.locator('[data-line-draft-action="'+type+'"]');
 const drawn=page.locator('[data-qa-draft-points]');
 await expect(drawn).toHaveAttribute('data-qa-draft-points','3');
 await endpoints.nth(0).click();
 await expect(drawn).toHaveAttribute('data-qa-draft-start','101.2504');
 await expect(endpoints.nth(0)).toHaveAttribute('data-qa-section-endpoint','จุด A ที่ปัก');
 await endpoints.nth(0).click({modifiers:['Shift']});
 await expect(edit.locator('[role=status]')).toContainText('คำนวณไม่ได้');
 await expect(drawn).toHaveAttribute('data-qa-draft-start','101.2504');
 await action('restore').click();
 await action('midpoint').click();await expect(drawn).toHaveAttribute('data-qa-draft-points','4');
 await page.locator('[data-qa-draft-marker]').click();
 await expect(drawn).toHaveAttribute('data-qa-draft-interior','6.86895');
 await expect(edit.locator('[role=status]')).toContainText('แนวทดลอง 4 จุด');
 await action('remove').click();await expect(drawn).toHaveAttribute('data-qa-draft-points','3');
 await action('undo').click();await expect(drawn).toHaveAttribute('data-qa-draft-points','4');
 await action('redo').click();await expect(drawn).toHaveAttribute('data-qa-draft-points','3');
 await action('restore').click();await expect(drawn).toHaveAttribute('data-qa-draft-points','3');
 const box=await pad.boundingBox();
 await pad.click({position:{x:Math.ceil(box.width*.2),y:70}});await edit.locator('[data-line-draft-pin="a"]').click();
 await pad.click({position:{x:Math.floor(box.width*.8),y:70}});await edit.locator('[data-line-draft-pin="b"]').click();
 await action('swap').click();
 await action('calculate').click();await expect(edit.locator('[role=status]')).toContainText('แนวทดลอง 3 จุด');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 await info.attach('reference-editor-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await expect(page.locator('#hw-longdo-map')).toHaveCount(1);
 await expect(manager.locator('#hw-longdo-map')).toHaveCount(1);
 await expect(manager.getByRole('combobox',{name:'ตอนควบคุม',exact:true})).toHaveValue('qa-sec');
 await expect(manager.locator('[data-qa-draft-points]')).toHaveAttribute('data-qa-draft-points','3');
 await expect(manager.locator('[data-hw-manager-existing]')).toHaveCount(3);
 await expect(manager.locator('[data-hw-manager-existing="add"]')).toBeVisible();
 const managerLayer=manager.locator('details').filter({has:page.locator('[data-hw-construction-enabled]')});
 if(!await managerLayer.locator('[data-hw-construction-enabled]').isVisible())await managerLayer.locator('summary').click();
 await managerLayer.locator('[data-hw-construction-enabled]').check();
 await expect(manager.locator('[data-qa-construction-marker]')).toHaveCount(1);
 expect(await manager.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
 await info.attach('road-manager-'+width,{body:await page.screenshot(),contentType:'image/png'});
 await page.keyboard.press('Escape');
 await expect(manager).toHaveCount(0);
 await expect(launch).toBeFocused();
 await expect(page.locator('.hw-split-layout #hw-longdo-map')).toHaveCount(1);
 await expect(panel).toBeHidden();
 await page.locator('[data-hw-tab="pavement"]').click();
 await expect(panel).toHaveCount(0);
 await expect(launch).toHaveCount(0);
 await expect(page.locator('[data-hw-tab="pavement"]')).toHaveAttribute('aria-selected','true');
 const tableToggle=page.locator('[data-hw-mobile-pane="table"]');
 if(await tableToggle.isVisible())await tableToggle.click();
 const pavementChip=page.locator('[data-hw-pavement-swatch="pav-first"]');
 const pavementPeer=page.locator('[data-hw-pavement-swatch="pav-second"]');
 await expect(pavementChip).toBeVisible();
 const pavColor=await pavementChip.evaluate(el=>el.style.getPropertyValue('--hw-route-color'));
 const otherPavColor=await pavementPeer.evaluate(el=>el.style.getPropertyValue('--hw-route-color'));
 expect(otherPavColor).not.toBe(pavColor);
 if(width>900){
  await page.locator('[data-hw-map-collapse]').click();
  await expect(page.locator('#hw-pavement-map-pane')).toBeHidden();
 }
 await page.locator('[data-highway-table-manage]').click();
 await pavementChip.getByRole('button',{name:'ดูแผนที่',exact:true}).click();
 await expect(page.locator('#hw-pavement-map-pane')).toBeVisible();
 await expect(page.locator('[data-qa-pavement-stroke="pav-first"]')).toHaveAttribute('stroke',pavColor);
 await expect(page.locator('[data-qa-pavement-stroke="pav-second"]')).toHaveAttribute('stroke',otherPavColor);

 if(width<=640)expect(await tabs.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 await page.locator('[data-hw-tab="search"]').click();
 if(await openMap.isVisible())await openMap.click();
 await launch.click();
 await expect(manager).toBeVisible();
 await expect(manager.getByRole('combobox',{name:'ตอนควบคุม',exact:true})).toHaveValue('qa-sec');
 await manager.getByRole('button',{name:'ปิด',exact:true}).click();
 await expect(page.locator('[data-hw-tab="search"]')).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#hw-longdo-map')).toHaveCount(1);
 expect(errors).toEqual([]);expect(unapproved).toEqual([]);
});

test('account maps reuse registry centreline without per-row geography and keep the ROW centerline and zoom-gated side labels',async({page},info)=>{
 const width={'desktop-reference':1440,'tablet-768':768,'mobile-390':375}[info.project.name];
 await page.setViewportSize({width,height:900});
 const focus={...section,km_end_m:10220};
 const roadRows=[
  {id:'row-left',section_id:focus.id,km_start_m:10000,km_end_m:10110,side:'left',row_width_left_m:20},
  {id:'row-right',section_id:focus.id,km_start_m:10110,km_end_m:10220,side:'right',row_width_right_m:20},
  {id:'row-both',section_id:focus.id,km_start_m:10000,km_end_m:10220,side:'both',row_width_left_m:15,row_width_right_m:25}
 ];
 const pav=pavement.map((x,i)=>({...x,km_start_m:10000+i*110,km_end_m:10110+i*110,geometry:null}));
 pav.push(
  {...pav[0],id:'pav-parallel-same-km',road_type:'ทางขนาน',surface_type:'Conc.'},
  {...pav[0],id:'pav-unknown',road_type:'',surface_type:'DST.'},
  {...pav[0],id:'pav-uturn',road_form:'U-turn',surface_type:'Conc.'},
  {...pav[0],id:'pav-no-line',km_start_m:10220,km_end_m:10330}
 );

 const unexpected=[];
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(['localhost','127.0.0.1'].includes(url.hostname)){
   return request.continue();
  }
  if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return request.fulfill({contentType:'text/javascript',body:mockLongdo});
  if(!url.hostname.endsWith('.supabase.co'))return request.abort();
  const name=url.pathname.split('/').at(-1);
  if(name==='pn2_load_screen')return request.fulfill({json:workspace});
  if(name==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(name==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[focus],audit:[]}});
  if(name==='pn2_highway_list_segments')return request.fulfill({json:{kind:request.request().postDataJSON()?.requested_kind,section_id:null,segments:request.request().postDataJSON()?.requested_kind==='pavement'?pav:roadRows}});
  if(name==='pn2_highway_list_import_batch')return request.fulfill({json:{batch:null,rows:[]}});
  unexpected.push(name);return request.fulfill({status:403,json:{message:'Only fixture reads allowed'}});
 });
 await page.goto('/highways');
 await page.locator('[data-hw-tab="pavement"]').click();
 const p=page.locator('[data-hw-pavement-swatch="pav-first"]');
 await expect(p).toBeVisible();
 await expect(p.getByText(/แนวทะเบียน · ช่วง กม. โดยประมาณ/)).toHaveCount(0);
 const color=await p.evaluate(el=>el.style.getPropertyValue('--hw-route-color'));
 await page.locator('[data-highway-table-manage]').click();
 const notMapped=['pav-parallel-same-km','pav-unknown','pav-uturn','pav-no-line'];
 for(const id of notMapped){
  const row=page.locator(`[data-hw-select-pavement="${id}"]`);
  await expect(row).toBeVisible();
  await expect(row.getByRole('button',{name:'ดูแผนที่',exact:true})).toHaveCount(0);
  await expect(page.locator(`[data-qa-pavement-stroke="${id}"]`)).toHaveCount(0);
 }
 const parallel=page.locator('[data-hw-select-pavement="pav-parallel-same-km"]');
 await expect(parallel).toContainText('ทางขนาน');
 await expect(parallel).toContainText('10+000');
 // Shared Manage prepends a bulk-selection checkbox; it is separate from map focus.
 if(info.project.name==='tablet-768'){
  const checkbox=parallel.locator('input[data-row-selector]');
  await expect(checkbox).toBeVisible();
  await checkbox.check();
  await expect(checkbox).toBeChecked();
  await expect(parallel).toHaveAttribute('aria-selected','false');
  await checkbox.uncheck();
 }
 await parallel.locator('td.hw-pav-route').click();
 await expect(parallel).toHaveAttribute('aria-selected','true');
 await expect(page.locator('#hw-pavement-map-pane [data-hw-action="focus-pavement-map"]')).toHaveCount(0);
 await p.getByRole('button',{name:'ดูแผนที่',exact:true}).click();
 await expect(page.locator('[data-qa-pavement-stroke="pav-first"]')).toHaveAttribute('stroke',color);
 await expect(page.locator('[data-qa-pavement-stroke="pav-second"]')).toHaveCount(1);
 for(const id of notMapped)await expect(page.locator(`[data-qa-pavement-stroke="${id}"]`)).toHaveCount(0);

 await page.locator('[data-hw-tab="row"]').click();
 const left=page.locator('[data-hw-select-row="row-left"]');
 await expect(left).toBeAttached();
 const switchTable=page.locator('[data-hw-mobile-pane="table"]');
 if(width<=900)await switchTable.click();
 await expect(left).toBeVisible();
 await expect(left.getByText(/แนวทะเบียน · ช่วง กม. โดยประมาณ/)).toHaveCount(0);
 await expect(left.locator('.hw-row-side-pill')).toHaveCount(0);
 const rgb=await left.evaluate(el=>{const probe=document.createElement('span');probe.style.color='var(--hw-row-both-fg)';el.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;});
 if(width>900){await page.locator('[data-hw-map-collapse]').click();await expect(page.locator('#hw-row-map-pane')).toBeHidden();}
 await page.locator('[data-highway-table-manage]').click();
 await left.getByRole('button',{name:'ดูแผนที่',exact:true}).click();
 await expect(page.locator('#hw-row-map-pane')).toBeVisible();
 const stroke=page.locator('[data-qa-row-stroke="row-left"]');
 await expect(stroke.first()).toBeAttached();
   const frame=page.locator('#hw-row-map-pane');
  const labels=(row:string, side:string)=>frame.locator(`[data-hw-row-width-label="${row}"] [data-hw-row-width="${side}"]`);
  await page.evaluate(()=>{(window as any).qaSetMapZoom(14);});
  await expect(labels('row-left','left')).toHaveCount(0);
  await page.evaluate(()=>{(window as any).qaSetMapZoom(17);});
  await expect(labels('row-left','left').first()).toHaveText('ซ้าย 20 ม.');
  await expect(labels('row-left','right')).toHaveCount(0);
  await expect(labels('row-both','left').first()).toHaveText('ซ้าย 15 ม.');
  await expect(labels('row-both','right').first()).toHaveText('ขวา 25 ม.');
  expect(await stroke.evaluateAll(els=>els.map(el=>getComputedStyle(el).stroke))).toContain(rgb);
  await expect(page.locator('[data-qa-row-stroke="row-right"]')).toHaveCount(1);
expect(unexpected).toEqual([]);
});

test('registry map colors and midpoint labels follow the current tab and zoom', async ({page}, info) => {
 const next={...section,id:'qa-sec-next',section_code:'0202',section_name:'ดอนยาง–บ้านดี',
  km_start_m:12000,km_end_m:14000,reference_geom:{type:'LineString',coordinates:[[101.254,6.8691],[101.256,6.8691]]}};
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost')return request.continue();
  if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return request.fulfill({contentType:'text/javascript',body:mockLongdo});
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return request.fulfill({json:workspace});
  if(rpc==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section,next],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{kind:request.request().postDataJSON()?.requested_kind,section_id:null,segments:request.request().postDataJSON()?.requested_kind==='pavement'?[...pavement,{...pavement[0],id:'pav-same'},{...pavement[0],id:'pav-unknown',subdistrict_name:''}]:[]}});
  return request.abort();
 });
 await page.goto('/highways');
 const tab=page.locator('[data-hw-tab="routes"]');
 await tab.click();
 const openMap=page.locator('[data-hw-mobile-pane="map"]');
 if(await openMap.isVisible())await openMap.click();
 const labels=page.locator('[data-hw-line-label]');
 await expect(labels).toHaveCount(2);
 expect(await labels.allTextContents()).toEqual(['0042','0042']);
 const a=page.locator('[data-qa-base-stroke="qa-sec"]'), b=page.locator('[data-qa-base-stroke="qa-sec-next"]');
 await expect(a).toHaveCount(1);
 await expect(b).toHaveCount(1);
 expect(await a.getAttribute('stroke')).toBe(await b.getAttribute('stroke'));
 expect((await labels.first().locator('xpath=..').getAttribute('data-qa-midpoint'))?.split(',').map(Number)[1]).toBeCloseTo(6.8691,4);
 await page.locator('[data-hw-tab="sections"]').click();
 if(await openMap.isVisible()&&!await labels.first().isVisible())await openMap.click();
 await expect(labels).toHaveCount(2);
 expect(await labels.allTextContents()).toEqual(['ตอนทดสอบ','ดอนยาง–บ้านดี']);
 await expect(a).toHaveCount(1);
 await expect(b).toHaveCount(1);
 expect(await a.getAttribute('stroke')).not.toBe(await b.getAttribute('stroke'));
 await page.locator('[data-hw-tab="pavement"]').click();
 const showTable=page.locator('[data-hw-mobile-pane="table"]');
 if(await showTable.isVisible())await showTable.click();
 const chip=id=>page.locator('[data-hw-pavement-swatch="pav-'+id+'"]');
 const stroke=async id=>(await chip(id).getAttribute('style'))?.split(':').at(-1);
 await expect(chip('first')).toContainText('ต.บางเขา');
 expect(await stroke('first')).toEqual(await stroke('same'));
 expect(await stroke('second')).not.toEqual(await stroke('first'));
 expect(await stroke('unknown')).toBe('#536572');
 if(await openMap.isVisible())await openMap.click();
 const selected=labels.filter({hasText:'ต.บางเขา'}).first();
 await expect(selected.locator('small')).toHaveAttribute('hidden','');
 const anchor=await selected.locator('xpath=..').getAttribute('data-qa-midpoint');
 await page.evaluate(()=>(window as any).qaSetMapZoom(15));
 await expect(selected.locator('xpath=..')).toHaveAttribute('data-qa-midpoint',anchor!);
 await expect(selected.locator('small')).not.toHaveAttribute('hidden','');
 await expect(selected.locator('small')).toContainText('อ.หนองจิก');
 expect(errors).toEqual([]);
});

test('four highway maps keep the edge toggle and map utilities', async ({page}, info) => {
 test.setTimeout(90000);
 // Install the map double before each document load, not through a cached vendor request.
 await page.addInitScript({content:mockLongdo});
 await page.context().route('**/*',request=>{
  const url=new URL(request.request().url());
  if(['127.0.0.1','localhost'].includes(url.hostname))return request.continue();
  if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return request.fulfill({contentType:'text/javascript',body:mockLongdo});
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return request.fulfill({json:workspace});
  if(rpc==='pn2_highway_pavement_distance_v1')return request.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{kind:request.request().postDataJSON()?.requested_kind,section_id:null,segments:request.request().postDataJSON()?.requested_kind==='pavement'?pavement:[]}});
  return request.abort();
 });
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:900});
  await page.goto('/highways');
  const dock=page.locator('#app .operational-dock');
  await expect(dock.locator('[data-hw-action="add-route"]')).toHaveCount(0);
  await expect(dock.locator('[data-hw-action="add-section"]')).toHaveCount(0);
  await expect(dock.locator('[data-hw-action="refresh"]')).toHaveCount(0);
  await expect(page.locator('#app')).not.toContainText('[object Promise]');
  await expect(page.locator('[data-hw-csv-slot],[data-hw-manual-entry],[data-hw-import-csv]:visible')).toHaveCount(0);
  for(const tab of ['routes','sections','pavement','row']){
   await page.locator('[data-hw-tab="'+tab+'"]').click();
   await expect(page.locator('#app')).not.toContainText('[object Promise]');
   await expect(page.locator('[data-hw-csv-slot],[data-hw-manual-entry],[data-hw-import-csv]:visible')).toHaveCount(0);
   if(tab==='pavement')await expect(page.locator('.hw-transfer-menu:not([open]) [data-hw-import-csv]')).toHaveCount(1);
   const map=page.locator('[data-hw-mobile-pane="map"]');
   if(await map.isVisible())await map.click();
   const edge=page.locator('[data-hw-map-collapse]');
   await expect(edge).toHaveAttribute('title','ซ่อนแผนที่');
   await expect(page.locator('[data-hw-map-zoom-level]')).toHaveCount(0);
   // The toolbar renders before the asynchronous Longdo mock constructs its map.
   await expect(page.locator('.hw-map-pane [data-qa-map]:visible')).toHaveCount(1);
   await page.evaluate(()=>{(window as any).qaSetMapZoom(13); window.open=((value:any)=>{(window as any).qaStreet=value;return null;}) as typeof window.open;});
   const toolbar=page.getByRole('group',{name:'เครื่องมือแผนที่'});
   const toolBounds=await toolbar.boundingBox(),mapBounds=await page.locator('.hw-map-pane .hw-map-stage').boundingBox();
   expect(toolBounds!.y+toolBounds!.height).toBeLessThanOrEqual(mapBounds!.y);
   const unselected=page.locator('.hw-map-frame').getByRole('button',{name:'ดาวเทียม',exact:true});
   await expect(unselected).toHaveCSS('color','rgb(23, 44, 67)');
   await expect(unselected).toHaveCSS('background-color','rgb(248, 251, 255)');
   await page.getByRole('button',{name:'Google Street View'}).click();
   const street=await page.evaluate(()=>(window as any).qaStreet);
   expect(new URL(street).searchParams.get('map_action')).toBe('pano');
   await page.getByRole('button',{name:'ขยายแผนที่',exact:true}).click();
   await expect(page.locator('.hw-map-pane.is-map-expanded')).toBeVisible();
   await expect(page.locator('.is-map-expanded-layout > :not(.hw-map-pane):not(.hw-map-edge)').first()).toBeHidden();
   await page.getByRole('button',{name:'คืนขนาดแผนที่'}).press('Escape');
   await expect(page.locator('.hw-map-pane.is-map-expanded')).toHaveCount(0);
   await edge.click();
   await expect(edge).toHaveAttribute('title','แสดงแผนที่');
   await expect(page.locator('.hw-map-pane')).toBeHidden();
   await edge.click();
   await expect(edge).toHaveAttribute('title','ซ่อนแผนที่');
   await expect(page.locator('.hw-map-pane')).toBeVisible();
  }
 }
});

for(const mode of ['light','dark'])for(const width of [320,390,1440]){
 test('road manager keeps Close reachable at '+width+'px ('+mode+')',async({page},info)=>{
  test.skip(info.project.name!==(width===1440?'desktop-reference':'mobile-390'));
  await page.setViewportSize({width,height:width===1440?950:844});
  await page.addInitScript(mode=>localStorage.setItem('pn-weekly-ui-theme-v1',JSON.stringify({theme:'emerald',mode,fontSize:16,motion:false})),mode);
  const unexpectedWrites:string[]=[];
  const directionReads:Record<string,unknown>[]=[];
  await page.route('**/*',routeRequest=>{
   const request=routeRequest.request(),url=new URL(request.url()),rpc=url.pathname.split('/').at(-1)??'';
   if(['127.0.0.1','localhost'].includes(url.hostname)&&request.method()==='GET')return routeRequest.continue();
   if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/')&&request.method()==='GET')return routeRequest.fulfill({contentType:'text/javascript',body:mockLongdo});
   if(url.hostname.endsWith('.supabase.co')){
    if(['pn2_load_screen','pn2_load_scope','pn2_load_report_detail'].includes(rpc))return routeRequest.fulfill({json:workspace});
    if(rpc==='pn2_load_branding')return routeRequest.fulfill({json:{}});
    if(rpc==='pn2_highway_pavement_distance_v1')return routeRequest.fulfill({json:{kind:'pavement-distance-v1',segments:[]}});
    if(rpc==='pn2_highway_list_registry')return routeRequest.fulfill({json:{routes:[route,otherRoute],sections:[section,otherSection],audit:[]}});
    if(rpc==='pn2_highway_list_segments')return routeRequest.fulfill({json:{segments:[]}});
    if(rpc==='pn2_highway_list_import_batch')return routeRequest.fulfill({json:{batch:null,rows:[]}});
    if(rpc==='pn2_highway_read_direction_line_v2'){directionReads.push(request.postDataJSON());return routeRequest.fulfill({status:404,json:{message:'Fixture has no saved directional line'}});}
   }
   if(!['GET','HEAD','OPTIONS'].includes(request.method()))unexpectedWrites.push(rpc);
   return routeRequest.abort();
  });
  await page.goto('/highways');
  await expect(page.locator('html')).toHaveAttribute('data-ui-effective-mode',mode);
  const switchMap=page.locator('[data-hw-mobile-pane="map"]');
  if(width<761)await switchMap.click();
  const opener=page.getByRole('button',{name:'จัดการเส้นถนนและพื้นที่ก่อสร้าง',exact:true});
  const pane=page.locator('#hw-search-map-pane #hw-longdo-map');
  await opener.click();
  const manager=page.getByRole('dialog',{name:'จัดการเส้นถนนและพื้นที่ก่อสร้าง'});
  const close=manager.getByRole('button',{name:'ปิด',exact:true});
  const body=manager.locator('.hw-road-manager-body');
  const canvas=manager.locator('[data-qa-map]');
  await expect(close).toBeFocused();
  await expect(canvas).toBeVisible();
  const map=await manager.locator('#hw-longdo-map').elementHandle();
  const before=await close.boundingBox();
  expect(before?.height).toBeGreaterThanOrEqual(44);
  if(width<761){
   await expect(body).toHaveCSS('overflow-y','auto');
   await body.evaluate(el=>el.scrollTop=el.scrollHeight);
   await expect.poll(()=>body.evaluate(el=>el.scrollTop)).toBeGreaterThan(20);
  }else await expect(body).toHaveCSS('overflow-y','visible');
  const layout=await manager.evaluate(dialog=>{
   const head=dialog.querySelector('header')!, body=dialog.querySelector('.hw-road-manager-body')!;
   const close=head.querySelector('button')!, map=dialog.querySelector('#hw-longdo-map')!;
   const bounds=dialog.getBoundingClientRect(), h=head.getBoundingClientRect(), b=body.getBoundingClientRect(), c=close.getBoundingClientRect(), m=map.getBoundingClientRect();
   return {horizontalOverflow:dialog.scrollWidth-dialog.clientWidth,closeTop:c.top,closeReachable:close.contains(document.elementFromPoint(c.left+c.width/2,c.top+c.height/2)),withinViewport:c.top>=bounds.top&&c.bottom<=bounds.bottom&&c.bottom<=innerHeight,bodyBelowHeader:b.top>=h.bottom-1,mapReachable:m.top>=b.top-1&&m.bottom<=b.bottom+1,headerBackground:getComputedStyle(head).backgroundColor,dialogBackground:getComputedStyle(dialog).backgroundColor};
  });
  expect(Math.abs(layout.closeTop-before!.y)).toBeLessThan(2);
  expect(layout).toMatchObject({closeReachable:true,withinViewport:true,bodyBelowHeader:true,horizontalOverflow:0,mapReachable:true});
  if(width<761){
   expect(layout.headerBackground).toBe(layout.dialogBackground);
   expect(layout.headerBackground).not.toBe('rgba(0, 0, 0, 0)');
  }
  await close.click();
  await expect(manager).toHaveCount(0);
  await expect(opener).toBeFocused();
  expect(await pane.evaluate((element,oldPane)=>element===oldPane,map)).toBe(true);
  await opener.press('Enter');
  await expect(manager).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(manager).toHaveCount(0);
  await expect(opener).toBeFocused();
  if(width===1440){
    await page.locator('[data-hw-tab="sections"]').click();
    const manage=page.locator('.hw-table-management-toolbar [data-highway-table-manage]');
    if(await manage.isVisible()&&await manage.getAttribute('aria-pressed')==='false')await manage.click();
    const editorEntry=page.locator('[data-hw-edit-section="qa-sec"]').locator('..').locator('[data-hw-direction-owner="control"]');
    await expect(editorEntry).toHaveText('แนวเส้น');
    await editorEntry.click();
    const editor=page.getByRole('dialog',{name:'จัดการแนวเส้นตอนควบคุม'});
    await expect(editor).toBeVisible();
    await editor.getByRole('button',{name:'ปิดหน้าต่าง'}).click();
    await expect(editor).toHaveCount(0);
    await expect(editorEntry).toBeFocused();
   }
  expect(directionReads).toEqual(width===1440?[{owner_type:'control',owner_id:'qa-sec',section_id:'qa-sec',side:'left'}]:[]);
  expect(unexpectedWrites).toEqual([]);
 });
}
