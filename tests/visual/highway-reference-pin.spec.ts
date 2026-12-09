import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from '../../app.js';

const workspace = applyWorkCodeCatalog(normalizeState({
 version:1, revision:0, years:[2569], projects:[], reports:[], contractors:[], settings:{}
}));
const route = {id:'qa-road',route_code:'0042',official_name:'สายทดสอบ',province_name:'ปัตตานี'};
const section = {id:'qa-sec',route_id:route.id,section_code:'0201',section_name:'ตอนทดสอบ',
 km_start_m:10000,km_end_m:12000,reference_geom:{type:'LineString',coordinates:[
  [101.25,6.8691],[101.251,6.8691],[101.251,6.8701]
 ]}};
const mockLongdo = `
 class Overlay {constructor(points, options){this.points=points;this.options=options;}location(){return this.points;}}
 window.longdo={Polyline:Overlay,Marker:Overlay,Map:class{
  constructor({placeholder}){
   this.center={lon:101.25,lat:6.8691};
   const pad=document.createElement('div');
   pad.style.cssText='position:absolute;inset:0;background:#dae7e9';
   pad.setAttribute('data-qa-map','');
   pad.innerHTML='<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="แนวอ้างอิง"><path d="M 5 70 H 90 V 15" fill="none" stroke="#899a99" stroke-width="2"/></svg>';
   placeholder.append(pad);
   pad.addEventListener('click', ev=>{
    const box=pad.getBoundingClientRect();
    this.center=(ev.clientX-box.left<box.width/2)?{lon:101.25,lat:6.8691}:{lon:101.251,lat:6.8701};
   });
   const callbacks={};
   this.Event={bind:(event,fn)=>{if(event==='ready')queueMicrotask(fn);else callbacks[event]=fn;},unbind:event=>delete callbacks[event]};
   this.Overlays={
    add:(overlay)=>{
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
     if(![8,9].includes(overlay.options?.lineWidth))return;
     const path=document.createElementNS('http://www.w3.org/2000/svg','path');
     if(overlay.options.lineWidth===9)path.dataset.qaPreviewLine='';
     else {
      path.dataset.qaDraftPoints=String(overlay.points.length);
      path.dataset.qaDraftInterior=String(overlay.points[1]?.lat);
     }
     path.setAttribute('d','M 5 70 H 90 V 15');
     path.setAttribute('fill','none');path.setAttribute('stroke',overlay.options.lineColor);path.setAttribute('stroke-width','3');
     path.style.pointerEvents='none';pad.firstElementChild.append(path);overlay.el=path;
    },
    remove:(overlay)=>overlay.el?.remove()
   };
  }
  location(value){if(value)this.center=value;return this.center;}
 }};`;

test('pin and preview only the chosen highway reference on responsive layouts', async ({page}, info) => {
 const width={'desktop-reference':1440,'tablet-768':768,'mobile-390':375}[info.project.name];
 await page.setViewportSize({width,height:900});
 const errors=[], unapproved=[];
 page.on('pageerror', error=>errors.push(error.message));
 const raw=await readFile('app.js','utf8');
 const marker='const PN_ROADNET_READ_ONLY = false;';
 expect(raw.split(marker)).toHaveLength(2);
 await page.route('**/*',async request=>{
  const url=new URL(request.request().url());
  if(url.hostname==='127.0.0.1'||url.hostname==='localhost'){
   if(url.pathname.endsWith('/app.js'))return request.fulfill({contentType:'text/javascript',body:raw.replace(marker,'const PN_ROADNET_READ_ONLY = true;')});
   return request.continue();
  }
  if(url.hostname==='api.longdo.com'&&url.pathname.startsWith('/map3/'))return request.fulfill({contentType:'text/javascript',body:mockLongdo});
  if(!url.hostname.endsWith('.supabase.co'))return request.abort();
  const rpc=url.pathname.split('/').at(-1);
  if(rpc==='pn2_load_screen')return request.fulfill({json:workspace});
  if(rpc==='pn2_highway_list_registry')return request.fulfill({json:{routes:[route],sections:[section],audit:[]}});
  if(rpc==='pn2_highway_list_segments')return request.fulfill({json:{segments:[]}});
  unapproved.push(rpc);return request.fulfill({status:403,json:{message:'Only fixture reads allowed'}});
 });
 await page.goto('/highways');
 const openMap=page.locator('[data-hw-mobile-pane="map"]');
 await expect(page.locator('#hw-reference-preview')).toBeAttached();
 if(await openMap.isVisible())await openMap.click();
 const panel=page.locator('#hw-reference-preview'), stage=page.locator('.hw-map-stage'),pad=page.locator('[data-qa-map]');
 await expect(panel).toBeVisible();
 await panel.locator('summary').click();
 await expect(stage).toHaveAttribute('data-hw-reference-open','');
 await expect(page.locator('[data-reference-run]')).toBeDisabled();
 const tap=await pad.boundingBox();
 expect(tap).not.toBeNull();
 await pad.click({position:{x:Math.ceil(tap.width*.2),y:70}});
 await page.locator('[data-reference-pin="a"]').click();
 await expect(page.locator('[data-reference-run]')).toBeDisabled();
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
 await edit.locator('summary').click();await expect(stage).toHaveAttribute('data-hw-draft-open','');
 const action=type=>edit.locator('[data-line-draft-action="'+type+'"]');
 const drawn=page.locator('[data-qa-draft-points]');
 await expect(drawn).toHaveAttribute('data-qa-draft-points','3');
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
 await page.locator('[data-hw-tab="pavement"]').click();
 await expect(panel).toHaveCount(0);
 expect(errors).toEqual([]);expect(unapproved).toEqual([]);
});
