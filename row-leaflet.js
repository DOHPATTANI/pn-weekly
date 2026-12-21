import {loadLongdoMapSdk,destroyHighwayMap} from './roadnet.js';
// Local prototype: reuse HDMS LongdoGisMap Leaflet renderer and longdo-vertex-handles interaction.
// No provider bootstrap: a previously approved base layer can be added separately. No database/routing here.
// Read-only imagery under the Leaflet edit surface. Never route or modify a draft here.
export function mountLongdoBackground(leaflet,container,apiKey,{nativeControls=false,syncZoomFrame=false,onProvider=()=>{}}={}){
 const surface=document.createElement('div');surface.className='hw-row-longdo-canvas';
 if(nativeControls)surface.classList.add('hw-longdo-native-tools');
 else{surface.setAttribute('aria-hidden','true');surface.inert=true;}
 container.prepend(surface);
 const mapProvider={container:surface,map:null,destroyed:false};
 const controlEvents=new AbortController();
 surface.addEventListener('click',ev=>{
  if(!nativeControls)return;
  const button=ev.target.closest?.('.maplibregl-ctrl-zoom-in,.maplibregl-ctrl-zoom-out');
  if(!button)return;
  ev.preventDefault();ev.stopImmediatePropagation();
  leaflet.setZoom(leaflet.getZoom()+(button.classList.contains('maplibregl-ctrl-zoom-in')?1:-1),{animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
 },{capture:true,signal:controlEvents.signal});
 let longdoMap=null,ready=false,frame=0,timer=0,settle=0,zoomCorrection=0,calibrated=false;
 const attribution='&copy; <a href="https://map.longdo.com/">Longdo Map</a>';
 const show=visible=>{
  if((container.dataset.rowBackground==='longdo')===visible)return;
  if(visible){container.dataset.rowBackground='longdo';leaflet.attributionControl?.addAttribution(attribution);if(nativeControls)leaflet.zoomControl?.remove();}
  else{delete container.dataset.rowBackground;leaflet.attributionControl?.removeAttribution(attribution);if(nativeControls)leaflet.zoomControl?.addTo(leaflet);}
  onProvider(visible);
 };
 const aligned=()=>{
  if(!ready||!longdoMap||!surface.isConnected||!surface.querySelector('canvas, img'))return false;
  if(typeof longdoMap.loadingTile==='function'&&longdoMap.loadingTile()>0)return false;
  const size=leaflet.getSize();
  if(size.x<100||size.y<100)return false;
  const samples=[[size.x*.25,size.y*.28],[size.x*.76,size.y*.71]].map(([x,y])=>{
   const p=longdoMap.location({x,y});
   if(!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon))return null;
   const target=leaflet.latLngToContainerPoint([p.lat,p.lon]);
   return {x,y,px:target.x,py:target.y};
  });
  if(samples.some(p=>!p))return false;
  if(samples.every(p=>Math.hypot(p.x-p.px,p.y-p.py)<=3))return true;
  // Longdo map3 uses a different zoom scale than the Leaflet XYZ viewport.
  // Correct only a uniform scale; a translation or rotated map must stay fallback.
  const [a,b]=samples,rx=(b.px-a.px)/(b.x-a.x),ry=(b.py-a.py)/(b.y-a.y);
  const step=Math.round(Math.log2((rx+ry)/2));
  const uniformScale=Number.isFinite(step)&&Math.abs(rx-ry)<.04&&
   (step===-1||step===1)&&Math.abs(rx-2**step)<.05&&Math.abs(ry-2**step)<.05;
  const expectedCentered=uniformScale&&samples.every(p=>
   Math.hypot(p.px-(size.x/2+(p.x-size.x/2)*rx),p.py-(size.y/2+(p.y-size.y/2)*ry))<=3);
  if(!calibrated&&expectedCentered){
   calibrated=true;zoomCorrection=step;
   const center=leaflet.getCenter();
   longdoMap.zoom(leaflet.getZoom()+zoomCorrection,false);
   longdoMap.location({lon:center.lng,lat:center.lat},false);
  }
  return false;
 };
 const settleView=(attempt=0)=>{
  clearTimeout(settle);
  settle=setTimeout(()=>{
   if(mapProvider.destroyed)return;
   let safe=false;try{safe=aligned();}catch{}
   if(safe||!nativeControls||attempt===12)show(safe);
   if(!safe&&attempt<12)settleView(attempt+1);
  },attempt===0?100:250);
 };
 let visualZoom=null,zoomFrame=0,releaseFrame=0;
 const setCamera=(zoom,center)=>{
  const current=longdoMap.location();
  if(Math.abs(longdoMap.zoom()-(zoom+zoomCorrection))>1e-6)longdoMap.zoom(zoom+zoomCorrection,false);
  if(!current||Math.abs(current.lon-center.lng)>1e-8||Math.abs(current.lat-center.lat)>1e-8)
   longdoMap.location({lon:center.lng,lat:center.lat},false);
 };
 const clearVisual=()=>{
  if(!visualZoom)return;
  visualZoom.canvas.style.removeProperty('transition');
  visualZoom.canvas.style.removeProperty('transform');
  visualZoom.canvas.style.removeProperty('transform-origin');
  visualZoom=null;
 };
 const onZoomFrame=({zoom,center})=>{
  if(!syncZoomFrame||!ready||!longdoMap||container.dataset.rowBackground!=='longdo'||
    matchMedia('(prefers-reduced-motion: reduce)').matches||visualZoom)return;
  const canvas=surface.querySelector('.maplibregl-canvas-container');
  if(!canvas||!center||Math.abs(zoom-leaflet.getZoom())<.01)return;
  const k=2**(zoom-leaflet.getZoom()),size=leaflet.getSize(),pivot=leaflet.latLngToContainerPoint(center);
  if(!Number.isFinite(k)||k>4||k<.25)return;
  const tx=size.x/2-k*pivot.x,ty=size.y/2-k*pivot.y;
  const matrix=(scale,x,y)=>'matrix('+[scale,0,0,scale,x,y].join(',')+')';
  clearTimeout(settle);visualZoom={canvas};
  canvas.style.transformOrigin='0 0';
  canvas.style.transition='none';
  if(k<1){
   setCamera(zoom,center);
   canvas.style.transform=matrix(1/k,-tx/k,-ty/k);
  }else canvas.style.transform=matrix(1,0,0);
  void canvas.offsetWidth;
  canvas.style.transition='transform 250ms cubic-bezier(0,0,0.25,1)';
  canvas.style.transform=k<1?matrix(1,0,0):matrix(k,tx,ty);
 };
 const finishZoomFrame=()=>{
  if(!visualZoom)return;
  try{setCamera(leaflet.getZoom(),leaflet.getCenter());}catch{}
  cancelAnimationFrame(releaseFrame);
  releaseFrame=requestAnimationFrame(()=>{clearVisual();settleView();});
 };
 const align=()=>{
  if(!ready||!longdoMap||visualZoom)return;
  try{
   setCamera(leaflet.getZoom(),leaflet.getCenter());settleView();
  }catch{show(false);}
 };
 const queue=()=>{if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(align);};
 const onResize=()=>{try{longdoMap?.resize?.();}catch{} queue();};
 const resizeObserver=new ResizeObserver(()=>{
  if(mapProvider.destroyed)return;
  leaflet.invalidateSize({pan:false});onResize();
 });
 resizeObserver.observe(container);
 const hide=()=>{clearTimeout(settle);show(false);};
 if(nativeControls)leaflet.on('move zoom',queue);
 else leaflet.on('movestart zoomstart',hide);
 leaflet.on('moveend zoomend',queue);
 if(syncZoomFrame){leaflet.on('zoomanim',onZoomFrame);leaflet.on('zoomend',finishZoomFrame);}
 leaflet.on('resize',onResize);
 void loadLongdoMapSdk(apiKey).then(sdk=>{
  if(mapProvider.destroyed||!surface.isConnected)return;
  const base=sdk.Layers?.NORMAL;if(!base)return;
  const p=leaflet.getCenter();
  longdoMap=new sdk.Map({placeholder:surface,layer:[base],input:false,lastView:false,ui:nativeControls?sdk.UiComponent?.Full:sdk.UiComponent?.None,language:'th',location:{lon:p.lng,lat:p.lat},zoom:leaflet.getZoom()});
  mapProvider.map=longdoMap;
  timer=setTimeout(()=>{if(!ready)hide();},7000);
  longdoMap.Event?.bind?.(sdk.EventName?.Ready??'ready',()=>{
   if(mapProvider.destroyed)return;
   ready=true;clearTimeout(timer);
       const hidden=nativeControls
     ? ['DPad','Toolbar','TerraDraw','Geolocation','Terrain','Crosshair']
     : ['DPad','Zoombar','Toolbar','LayerSelector','Geolocation','Fullscreen','Crosshair','Scale','MenuBar'];
    for(const k of hidden)longdoMap.Ui?.[k]?.visible?.(false);
    if(nativeControls)for(const k of ['Zoombar','LayerSelector','Scale','Fullscreen'])longdoMap.Ui?.[k]?.visible?.(true);
   onResize();
  });
 }).catch(hide);
 return ()=>{
  controlEvents.abort();resizeObserver.disconnect();cancelAnimationFrame(releaseFrame);clearVisual();
  leaflet.off('zoomanim',onZoomFrame);leaflet.off('zoomend',finishZoomFrame);hide();clearTimeout(settle);clearTimeout(timer);if(frame)cancelAnimationFrame(frame);
  leaflet.off('move zoom',queue);leaflet.off('movestart zoomstart',hide);leaflet.off('moveend zoomend',queue);leaflet.off('resize',onResize);
  destroyHighwayMap(mapProvider);surface.remove();
 };
}
const EDIT_HANDLE_LIMIT=180;
const OSM_TILES='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const leafletLocalAssets=()=>{
 const css=new URL('./row-leaflet.css',import.meta.url).href;
 let link=[...document.querySelectorAll('link[rel=stylesheet]')].find(item=>item.href===css);
 const styled=link?.sheet?Promise.resolve():new Promise((resolve,reject)=>{
  link ||= Object.assign(document.createElement('link'),{rel:'stylesheet',href:css});
  link.addEventListener('load',resolve,{once:true});link.addEventListener('error',reject,{once:true});
  if(!link.isConnected)document.head.append(link);
 });
 return Promise.all([styled,import('./row-leaflet-vendor.js')]).then(()=>{
  const L=globalThis.leaflet;
  if(L?.version!=='1.9.4'||typeof L.map!=='function')throw Error('ไม่พบตัวแสดงแผนที่ Leaflet รุ่นทดสอบ');
  return L;
 });
};
const asLatLng=([lon,lat])=>[lat,lon];
const asLonLat=p=>[Number(p.lng.toFixed(8)),Number(p.lat.toFixed(8))];
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<85;
const copyPoint=p=>[p[0],p[1]];

// Narrow JS ports of the pure HDMS lib/line-edit.ts ops, keeping PN's 20,000-point collection untouched.
export function editRowLeafletPath(line,{type,index,point,end=index}){
 const last=line.length-1, insert=type==='insert';
 if(!Number.isInteger(index)||index<0||index>last||(insert&&index===0))return null;
 if((insert||type==='move')&&!validPair(point))return null;
 if((type==='remove'||type==='cut')&&(index<1||index>=last||end<index||end>=last||!Number.isInteger(end)))return null;
 const next=line.slice();
 if(insert)next.splice(index,0,copyPoint(point));
 else if(type==='move')next[index]=copyPoint(point);
 else if(type==='remove'||type==='cut')next.splice(index,end-index+1);
 else return null;
 return next;
}

export function pinGraphic(label){return '<svg viewBox="0 0 24 30" width="20" height="25" aria-hidden="true"><path d="M12 29C9 24 2 18 2 11a10 10 0 0 1 20 0c0 7-7 13-10 18Z" fill="currentColor" stroke="white" stroke-width="1.4"/><text x="12" y="15" text-anchor="middle" fill="white" font-family="system-ui,sans-serif" font-weight="700" font-size="11">'+(label==='A'?'A':'B')+'</text></svg>';}

export function mountRowLeafletEditor(container,{line,getFocusPath,getEndpoints,getAreaLayers,getShowLine,getEditPath,getDraftPath,getActiveTool,getPinEndpoint,activeTool='move',getSelectedIndex,onEndpoint,onEndpointMotion,onVertex,onMapClick,onState,longdoApiKey,tileUrl=OSM_TILES}){
 let disposeLongdo;
 let L,map,reference,draft,handles,areas,areaRenderer,destroyed=false,renderTimer=null,tilesReady=false,tileFailures=0,dragging=false;
 const ghost=document.createElement('div'),pointerScope=new AbortController();
 ghost.className='hw-row-pin-preview';ghost.hidden=true;ghost.setAttribute('aria-hidden','true');
 let pointer=null,shown=null;
 function updateGhost(){
  const pin=getPinEndpoint?.();
  const visible=!destroyed&&tilesReady&&readTool()==='pin'&&(pin===0||pin===1)&&pointer!=null;
  ghost.hidden=!visible;if(!visible)return;
  const label=pin===0?'A':'B';
  if(shown!==label){shown=label;ghost.dataset.endpoint=label;ghost.innerHTML=pinGraphic(label);}
  ghost.style.left=pointer.x+'px';ghost.style.top=pointer.y+'px';
 }
 const state=value=>{if(!destroyed){onState(value);updateGhost();}};

 const readTool=()=>(typeof getActiveTool==='function'?getActiveTool():activeTool)||'move';
 const resolvedTileUrl=typeof tileUrl==='string'&&tileUrl.trim()?tileUrl.trim():OSM_TILES;
 const focus=full=>{
  if(!map)return false;
  const points=full?line:getFocusPath();
  if(!Array.isArray(points)||!points.length)return false;
  map.fitBounds(L.latLngBounds(points.map(asLatLng)),{padding:[26,26],maxZoom:18,animate:false});
  return true;
 };
 const center=()=>map?asLonLat(map.getCenter()):null;
 function sync(){
  if(!map||destroyed)return;
  if(dragging){dragging=false;map.dragging?.enable?.();}
  handles.clearLayers();
  const edit=getEditPath(),active=getDraftPath()??edit,points=(active??[]).map(asLatLng);
  const tool=readTool(),selectedIdx=typeof getSelectedIndex==='function'?getSelectedIndex():null;
  container.style.cursor=edit&&['add','extend','pin'].includes(tool)?'crosshair':'';
  updateGhost();
  const showLine=getShowLine?.()!==false;
  reference.setStyle({opacity:showLine?1:0});draft.setStyle({opacity:showLine?1:0});
  draft.setLatLngs(points);
  areas.clearLayers();
  for(const area of getAreaLayers?.()??[]){
   if(!area.path)continue;
   if(area.kind==='line'){
    L.polyline(area.path.map(asLatLng),{interactive:false,renderer:areaRenderer,className:'pn-row-area-'+area.key,
     color:'#155e75',weight:6,dashArray:'6 5'}).addTo(areas);
    continue;
   }
   const color=area.side==='left'?'#117363':'#a14e0a';
   L.polygon(area.path.map(asLatLng),{interactive:false,renderer:areaRenderer,className:'pn-row-area-'+area.key,color,
    fillOpacity:area.previous?0:.27,weight:2,dashArray:area.previous?'6 5':null}).addTo(areas).bringToBack();
  }
  const vertices=(edit??getEndpoints()).map(asLatLng),last=vertices.length-1;
  if(last<1)return;
  const view=map.getBounds().pad(.15);
  const visible=vertices.map((point,index)=>view.contains(point)?index:-1).filter(i=>i>=0);
  const step=Math.max(1,Math.ceil(visible.length/EDIT_HANDLE_LIMIT));
  const canDrag=!edit||tool==='move'||tool==='add';
  function dragEnd(event,index){
   dragging=false;
   map.dragging?.enable?.();
   if(!tilesReady){sync();return;}
   const point=asLonLat(event.target.getLatLng());
   if(edit)onVertex({type:'move',index,point});
   else onEndpoint(index,point);
   sync();
  }
  const icon=(kind,label,index)=>{
   const endpoint=kind==='a'||kind==='b',selected=kind==='vertex'&&index===selectedIdx;
   const bg=kind==='b'?'#703988':kind==='mid'?'#0f766e':selected?'#b45309':'#155e75';
   const size=endpoint?[25,25]:kind==='mid'?[13,13]:selected?[22,22]:[18,18];
   const anchor=endpoint?[12,12]:kind==='mid'?[6,6]:selected?[11,11]:[9,9];
   return L.divIcon({
    html:`<span data-row-leaflet-handle="${kind}" data-vertex-index="${index}" style="box-sizing:border-box;width:100%;height:100%;display:grid;place-items:center;border-radius:50%;border:2px solid white;color:white;background:${bg};font-size:11px;font-weight:bold">${label}</span>`,
    className:'pn-row-leaflet-marker',iconSize:size,iconAnchor:anchor
   });
  };
  for(const [order,index] of visible.entries()){
   const endpoint=index===0||index===last;
   if(!endpoint&&order%step!==0)continue;
   const marker=L.marker(vertices[index],{icon:icon(index===0?'a':index===last?'b':'vertex',index===0?'A':index===last?'B':'',index),draggable:canDrag,
    keyboard:false,interactive:tool!=='pin',zIndexOffset:endpoint?1900:1500}).addTo(handles);
   marker.bindTooltip(endpoint
    ?(index===0?'จุด A · ลากเพื่อย้าย (ไม่แก้เลข กม. ทางการ)':'จุด B · ลากเพื่อย้าย (ไม่แก้เลข กม. ทางการ)')
    :'จุด '+(index+1)+(tool==='remove'?' · คลิกเพื่อลบ':tool==='cut'?' · คลิกเพื่อเลือกช่วงตัดเส้น':' · ลากเพื่อย้าย / คลิกขวาเพื่อลบ'));
   marker.on('dragstart',()=>{dragging=true;map.dragging?.disable?.();});
   marker.on('drag',event=>{
    if(!tilesReady)return;
    const point=asLonLat(event.target.getLatLng());
    if(endpoint)onEndpointMotion?.(index===0?0:1,point);
    if(!edit)return;
    vertices[index]=asLatLng(point);draft.setLatLngs(vertices);
   });
   marker.on('dragend',event=>dragEnd(event,index));
   marker.on('click',event=>{
    L.DomEvent.stopPropagation(event);
    if(!edit)return;
    if(tool==='remove'){if(tilesReady)onVertex({type:'remove',index});sync();}
    else if(tool==='cut'){if(tilesReady)onVertex({type:'cut-pick',index});sync();}
    else if(!endpoint)onVertex({type:'select',index});
   });
   if(!endpoint&&edit){
    marker.on('contextmenu',event=>{L.DomEvent.stopPropagation(event);L.DomEvent.preventDefault(event);if(tilesReady)onVertex({type:'remove',index});sync();});
   }
  }
  // As in HDMS, never flood the viewport with insertion widgets on a dense full-section view.
  if(edit&&step===1&&(tool==='move'||tool==='add'))for(let i=0;i<last;i++){
   const a=vertices[i],b=vertices[i+1];
   if(!view.contains(a)&&!view.contains(b))continue;
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],index=i+1;
   const handle=L.marker(mid,{icon:icon('mid','+',index),draggable:true,keyboard:false,zIndexOffset:1300}).addTo(handles);
   handle.bindTooltip('คลิกหรือลากเพื่อเพิ่มจุด');
   const insert=point=>{if(tilesReady)onVertex({type:'insert',index,point});sync();};
   handle.on('click',event=>{if(!dragging){L.DomEvent.stopPropagation(event);insert(asLonLat(handle.getLatLng()));}});
   handle.on('dragstart',()=>{dragging=true;map.dragging?.disable?.();});
   handle.on('dragend',event=>{dragging=false;map.dragging?.enable?.();insert(asLonLat(event.target.getLatLng()));});
  }
 }
 const queue=()=>{clearTimeout(renderTimer);renderTimer=setTimeout(sync,0);};
 function destroy(){
  if(destroyed)return;destroyed=true;clearTimeout(renderTimer);pointerScope.abort();
  dragging=false;map?.dragging?.enable?.();
  disposeLongdo?.();map?.remove();map=null;container.style.cursor='';container.replaceChildren();
 }
 state('loading');
 leafletLocalAssets().then(engine=>{
  if(destroyed||!container.isConnected)return;
  L=engine;
  map=L.map(container,{renderer:L.canvas({padding:.5,tolerance:10}),fadeAnimation:false,maxZoom:19});
  const osm=L.tileLayer(resolvedTileUrl,{maxZoom:19,attribution:OSM_ATTRIBUTION,keepBuffer:1,updateWhenIdle:true});
  osm.on('loading',()=>{if(container.dataset.rowBackground==='longdo')return;tilesReady=false;tileFailures=0;state('loading');});
  osm.on('tileerror',()=>{if(container.dataset.rowBackground==='longdo')return;tileFailures++;tilesReady=false;state('osm-unavailable');});
  osm.on('load',()=>{if(container.dataset.rowBackground==='longdo')return;tilesReady=tileFailures===0&&container.isConnected;state(tilesReady?'ready':'osm-unavailable');});
  osm.addTo(map);
  areaRenderer=L.svg({padding:.5});
  areas=L.layerGroup().addTo(map);
  reference=L.polyline(line.map(asLatLng),{color:'#155e75',weight:6,interactive:false}).addTo(map);
  draft=L.polyline([],{color:'#a855f7',weight:4,interactive:false}).addTo(map);
  handles=L.layerGroup().addTo(map);
  container.append(ghost);
  container.addEventListener('pointermove',event=>{
   if(event.pointerType==='touch'||event.target.closest?.('.leaflet-control')){pointer=null;updateGhost();return;}
   const box=container.getBoundingClientRect();pointer={x:event.clientX-box.left,y:event.clientY-box.top};updateGhost();
  },{passive:true,signal:pointerScope.signal});
  container.addEventListener('pointerleave',()=>{pointer=null;updateGhost();},{signal:pointerScope.signal});
  map.on('click',event=>{

   if(!tilesReady||destroyed||!getEditPath()||!['add','extend','pin'].includes(readTool()))return;
   const point=asLonLat(event.latlng);
   if(validPair(point))onMapClick?.(point);
  });
  map.on('moveend zoomend',queue);map.invalidateSize({pan:false});focus(false);sync();
  if(longdoApiKey||globalThis.longdo?.Map)disposeLongdo=mountLongdoBackground(map,container,longdoApiKey,{
   nativeControls:true,syncZoomFrame:true,onProvider:visible=>{
    if(destroyed)return;
    if(visible){if(map.hasLayer(osm))map.removeLayer(osm);tilesReady=true;state('ready');}
    else if(!map.hasLayer(osm)){tilesReady=false;osm.addTo(map);}
   }
  });
  state(tilesReady?'ready':'loading');
 }).catch(()=>{if(!destroyed){state('fallback');destroy();}});
 return {sync,focus,center,destroy,certifySpatial:()=>tilesReady&&!destroyed&&container.isConnected};
}

// Shared ROW and pavement line-editor controls.
export function mountRowLineToolbar(surface,panel,controls,icon){
 const groups=[
  ['ปักจุดเริ่มต้นและสิ้นสุด',[['a','ปักจุด A'],['b','ปักจุด B']]],
  ['แก้จุดบนแนวเส้น',[['move','ย้ายจุด','edit'],['add','เพิ่มจุดดัด','add']]],
  ['คำนวณแนวถนน',[['snap','เกาะแนวถนน','map']]],
  ['เครื่องมือเพิ่มเติม',[['remove','ลบจุดดัด','delete'],['bend','ดัดเส้น','tools'],['cut','ตัดเส้น','tools'],['extend','ต่อเส้น','transfer'],['previous','เชื่อมช่วงก่อน','transfer'],['next','เชื่อมช่วงถัดไป','transfer'],['undo','ย้อนกลับ','history'],['redo','ทำซ้ำ','retry'],['restore','คืนแนวเดิม','retry']]]
 ];
 const dock=document.createElement('div');dock.className='hw-row-toolbox';
 const more=document.createElement('details');more.className='hw-row-more';
 const summary=document.createElement('summary');summary.className='btn';
 summary.title='เครื่องมือเพิ่มเติม';summary.setAttribute('aria-label',summary.title);
 summary.innerHTML='<span aria-hidden="true" class="hw-row-more-glyph">⋯</span>';
 more.append(summary);
 for(const [name,items] of groups){
  const group=document.createElement('div');group.className='hw-row-tool-group';group.setAttribute('role','group');group.setAttribute('aria-label',name);
  for(const [key,caption,glyph] of items){
   for(const btn of [controls[key]].flat()){
    if(!btn)throw Error('Missing line editor control: '+key);
    btn.classList.remove('hw-btn-sm');btn.classList.add('btn');btn.dataset.hwLineTool=key;
    btn.title=caption;btn.setAttribute('aria-label',caption);
    btn.innerHTML=glyph?icon(glyph):'<b class="hw-row-pin-key" aria-hidden="true">'+pinGraphic(key.toUpperCase())+'</b>';
    const label=document.createElement('span');label.className='hw-row-tool-label';label.textContent=caption;btn.append(label);
    group.append(btn);
   }
  }
  if(name===summary.title)more.append(group);else panel.append(group);
 }
 panel.append(more);dock.append(panel);surface.prepend(dock);
 return {dock,more};
}

// One coordinate parser for both highway editors.
export function parseHighwayPastedPoint(value){
 const t=String(value??'').trim();
 const m=t.match(/^(?:https:\/\/(?:(?:www\.|maps\.)?google\.[a-z.]+\/(?:maps\/)?(?:[^?#]*?@|\?q=)))?(-?\d+(?:\.\d+)?)[, ]+(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?z(?:[/?#].*)?)?$/);
 const point=m&&[Number(m[2]),Number(m[1])];
 if(!point||!point.every(Number.isFinite)||Math.abs(point[0])>180||Math.abs(point[1])>90) throw Error('ใส่ละติจูด, ลองจิจูด หรือคัดลอกลิงก์พิกัดแบบเต็ม');
 return point;
}
