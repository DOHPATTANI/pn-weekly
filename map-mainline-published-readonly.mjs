import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, webkit, expect } from '@playwright/test';
import { applyWorkCodeCatalog, normalizeState } from './app.js';

const scope = 'https://dohpattani.github.io/pn-weekly';
const pagesHost = new URL(scope).hostname;
const apiHost = 'iiuearxdsbilcpsfzhyp.supabase.co';
const expected = {
 "app.js": "b55d014e879b489966c55d1295226cadf1a593ff",
 "highway-controller.js": "e7a14e9934ebb5baa4b721be4f0d93745549dea7",
 "highway-page.js": "2a00ab6a34bac1e95af17d1d2efece5c1b2884fb",
 "roadnet.js": "4bba8f771ec953ece553da10553baac8946415e0"
};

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

const mockLongdo = `
 class Overlay {constructor(points, options){this.points=points;this.options=options;}location(){return this.points;}}
 window.longdo={Layers:{NORMAL:'normal',LIGHT:'light',NIGHT:'night'},Polyline:Overlay,Marker:Overlay,Map:class{
  constructor({placeholder, layer}){
   this.center={lon:101.25,lat:6.8691};
   const pad=document.createElement('div');
   pad.style.cssText='position:absolute;inset:0;background:#dae7e9';
   pad.setAttribute('data-qa-map','');
   pad.dataset.qaBasemap=layer?.[0]??'';
   this.Layers={setBase:value=>{pad.dataset.qaBasemap=value;}};
   pad.innerHTML='<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="แนวอ้างอิง"><path d="M 5 70 H 90 V 15" fill="none" stroke="#899a99" stroke-width="2"/></svg>';
   placeholder.append(pad);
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

const focus={...section,km_end_m:10220};
const main1={id:'pav-first',section_id:focus.id,km_start_m:10000,km_end_m:10110,road_type:'ทางหลัก',side:'both',surface_type:'AC',survey_year:2569,is_active:true,subdistrict_name:'บางเขา'};
const main2={...main1,id:'pav-second',km_start_m:10110,km_end_m:10220,subdistrict_name:'บ่อทอง'};
const records=[
 main1,main2,
 {...main1,id:'pav-parallel-same-km',road_type:'ทางขนาน',surface_type:'Conc.',subdistrict_name:'มะกรูด'},
 {...main1,id:'pav-unknown',road_type:'',surface_type:'DST.'},
 {...main1,id:'pav-uturn',road_form:'U-turn',surface_type:'Conc.'},
 {...main1,id:'pav-no-line',km_start_m:10220,km_end_m:10330}
];
const forbiddenMap=records.slice(2).map(r=>r.id);
const checksum = b => createHash('sha1').update('blob '+b.length+'\x00').update(b).digest('hex');
// A deployment that is still catching up is not a UI regression. Check exact hosted bytes first.
async function waitForPublishedAssets() {
 const deadline=Date.now()+14*60*1000;
 let last;
 while(Date.now()<deadline){
  try{
   const stamp=Date.now();
   const fetchFresh=async href=>{
    const url=new URL(href,scope+'/');
    assert.equal(url.hostname,pagesHost);
    assert(url.pathname.startsWith('/pn-weekly/'));
    url.searchParams.set('pnMainlineProof',String(stamp));
    const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{'cache-control':'no-cache'}});
    assert.equal(res.status,200,url.pathname);
    return res;
   };
   const html=await (await fetchFresh(scope+'/')).text();
   const appTag=html.match(/<script\b[^>]*\bsrc=["']([^"']*\bapp\.js\?v=[^"']+)["'][^>]*>/i)?.[1];
   assert(appTag,'Published root does not reference a versioned app.js');
   const scopeRoot=new URL(scope+'/');
   const script=new URL(appTag,scopeRoot);
   const appVersion=script.searchParams.get('v');
   assert.equal(script.pathname,'/pn-weekly/app.js');
   assert(appVersion);
   const observed=Object.fromEntries(await Promise.all(Object.keys(expected).map(async file=>{
    const res=await fetchFresh(file==='app.js'?script:new URL(file,scopeRoot));
    return [file,checksum(Buffer.from(await res.arrayBuffer()))];
   })));
   assert.deepEqual(observed,expected,'Pages asset digests are not the exact candidate yet');
   console.log(JSON.stringify({pagesRoot:'ready',appVersion,observed}));
   return appVersion;
  }catch(err){
   last=err;
   console.log('Waiting for the exact Pages deployment: '+String(err).split('\n')[0]);
   await delay(15000);
  }
 }
 throw new Error('Exact Pages assets did not become current before the browser UI gate',{cause:last});
}
const rpcPayload = (name, req) => {
 if (name==='pn2_load_screen') return workspace;
 if (name==='pn2_highway_list_registry') return {routes:[route],sections:[focus],audit:[]};
 if (name==='pn2_highway_list_segments') {
  const {requested_kind}=req.postDataJSON();
  return {kind:requested_kind,section_id:null,segments:requested_kind==='pavement'?records:[]};
 }
 if (name==='pn2_highway_list_import_batch') return {batch:null,rows:[],batches:[]};
};
const name=process.env.PN_MAP_ENGINE;
assert(['chromium','webkit'].includes(name), 'Set PN_MAP_ENGINE=chromium or webkit');
const appVersion=await waitForPublishedAssets();
const browser=await ({chromium,webkit}[name]).launch();
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',locale:'th-TH'});
  try{
   const forbidden=[],errors=[],checks=new Map();
   await context.route('**/*',async r=>{
    const req=r.request(),url=new URL(req.url()),method=req.method();
    if(url.hostname===pagesHost && url.pathname.startsWith('/pn-weekly/') && ['GET','HEAD'].includes(method)) return r.continue();
    if(url.hostname==='api.longdo.com' && url.pathname.startsWith('/map3/') && method==='GET') return r.fulfill({contentType:'text/javascript',body:mockLongdo});
    if(url.hostname===apiHost){
     const cors={'access-control-allow-origin':'https://dohpattani.github.io','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':req.headers()['access-control-request-headers']??'apikey, authorization, content-type, x-client-info'};
     if(method==='OPTIONS')return r.fulfill({status:204,headers:cors});
     const rpc=url.pathname.split('/').at(-1);
     const json=method==='POST' && url.pathname.startsWith('/rest/v1/rpc/') ? rpcPayload(rpc,req) : undefined;
     if(json!==undefined)return r.fulfill({headers:cors,json});
     forbidden.push(method+' '+rpc);
    }else if(!['GET','HEAD','OPTIONS'].includes(method)) forbidden.push(method+' '+url.hostname);
    return r.abort('blockedbyclient');
   });
   const page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',res=>{
    const url=new URL(res.url()),f=url.pathname.split('/').at(-1);
    if(url.hostname===pagesHost&&url.pathname.startsWith('/pn-weekly/')&&Object.hasOwn(expected,f)&&(f!=='app.js'||url.searchParams.has('v'))){
     checks.set(f,res.body().then(bytes=>({sha:checksum(bytes),status:res.status(),...(f==='app.js'?{version:url.searchParams.get('v')}:{})}),error=>({error:String(error)})));
    }
   });
   await page.goto(scope+'/highways?pnMainlineProof='+Date.now(),{waitUntil:'domcontentloaded'});
   const appSrc=await page.locator('script[src*="app.js?v="]').first().getAttribute('src',{timeout:20000});
   assert(appSrc,'Production highways document did not load app.js');
   assert.equal(new URL(appSrc,page.url()).searchParams.get('v'),appVersion,'Old production browser document; do not run UI assertions');
   await expect.poll(()=>[...checks.keys()].sort(),{timeout:45000,message:'The actual browser must load all four exact Pages assets before UI interaction'}).toEqual(Object.keys(expected).sort());
   const observed={};
   for(const [file,sha] of Object.entries(expected)){
    observed[file]=await checks.get(file);
    assert.deepEqual(observed[file],{sha,status:200,...(file==='app.js'?{version:appVersion}:{})},file+' differs from the exact candidate; do not run UI assertions');
   }
   await page.locator('[data-hw-tab="pavement"]').click();
   const switchTable=page.locator('[data-hw-mobile-pane="table"]');
   if(await switchTable.isVisible())await switchTable.click();
   await expect(page.locator('[data-hw-select-pavement]')).toHaveCount(6);
   await page.locator('[data-highway-table-manage]').click();
   for(const id of forbiddenMap){
    const row=page.locator('[data-hw-select-pavement="'+id+'"]');
    await expect(row).toBeVisible();
    await expect(row.getByRole('button',{name:'ดูบนแผนที่',exact:true})).toHaveCount(0);
    await expect(page.locator('[data-qa-pavement-stroke="'+id+'"]')).toHaveCount(0);
   }
   const parallel=page.locator('[data-hw-select-pavement="pav-parallel-same-km"]');
   await expect(parallel).toContainText('ทางขนาน');
   await expect(parallel).toContainText('10+000');
   await parallel.locator('td').first().click();
   await expect(parallel).toHaveAttribute('aria-selected','true');
   await expect(page.locator('#hw-pavement-map-pane [data-hw-action="focus-pavement-map"]')).toBeDisabled();
   const main=page.locator('[data-hw-pavement-swatch="pav-first"]');
   const color=await main.evaluate(el=>el.style.getPropertyValue('--hw-route-color'));
   await main.getByRole('button',{name:'ดูบนแผนที่',exact:true}).click();
   await expect(page.locator('[data-qa-pavement-stroke="pav-first"]')).toHaveAttribute('stroke',color);
   await expect(page.locator('[data-qa-pavement-stroke="pav-second"]')).toHaveCount(1);
   for(const id of forbiddenMap)await expect(page.locator('[data-qa-pavement-stroke="'+id+'"]')).toHaveCount(0);
   assert.deepEqual(forbidden,[]);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify({browser:name,width,browserLoaded:observed,ledgerRows:6,mainStrokes:['pav-first','pav-second'],excludedStrokes:forbiddenMap,liveSupabaseRequests:0}));
  }finally{await context.close();}
 }
}finally{await browser.close();}
