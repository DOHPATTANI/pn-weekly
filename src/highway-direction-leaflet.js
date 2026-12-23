import {mountLongdoBackground} from './row-leaflet.js';
// Local renderer reusing Leaflet 1.9.4 with real OSM base tiles (optional override for offline test harnesses).
const EDIT_HANDLE_LIMIT=180;
const DEFAULT_OSM_TILES='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const leafletLocalAssets=()=>import('./pn-direction-leaflet-vendor.js').then(()=>{
 const L=globalThis.leaflet;
 if(L?.version!=='1.9.4'||typeof L.map!=='function')throw Error('ไม่พบตัวแสดงแผนที่ Leaflet');
 return L;
});
const asLatLng=([lon,lat])=>[lat,lon];
const asLonLat=p=>[Number(p.lng.toFixed(8)),Number(p.lat.toFixed(8))];
const validPair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<85;

function closestSegmentInsertIndex(points,point){
 if(!Array.isArray(points)||points.length<2)return 1;
 const cosLat=Math.max(0.1,Math.cos(point[1]*Math.PI/180));
 let bestIndex=1,bestDist=Infinity;
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1];
  const ax=a[0]*cosLat,ay=a[1],bx=b[0]*cosLat,by=b[1],px=point[0]*cosLat,py=point[1];
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  const t=lenSq>0?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/lenSq)):0;
  const dist=Math.hypot(px-(ax+t*dx),py-(ay+t*dy));
  if(dist<bestDist){bestDist=dist;bestIndex=i+1;}
 }
 return bestIndex;
}

const PAVEMENT_LINE_COLOR='#155e75';
export function pavementArrowStations(path,{interval=100,phase=50,reverse=false,shortSplit=false}={}){
 if(!Array.isArray(path)||path.length<2||!path.every(validPair)||!Number.isFinite(interval)||interval<=0||!Number.isFinite(phase)||phase<=0)return [];
 const leg=[],rad=Math.PI/180,r=6371008.8;let total=0;
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],len=r*rad*Math.hypot((b[0]-a[0])*Math.cos((a[1]+b[1])*rad/2),b[1]-a[1]);
  if(len>0){leg.push({a,b,len,start:total});total+=len;}
 }
 if(!leg.length)return [];
 const targets=[];
 if(total<interval)targets.push(total*(shortSplit?(reverse?2/3:1/3):.5));
 else for(let at=phase;at<total-8;at+=interval)targets.push(at);
 let i=0;
 return targets.map(at=>{
  while(i<leg.length-1&&at>leg[i].start+leg[i].len)i++;
  const {a,b,len,start}=leg[i],t=(at-start)/len;
  return {point:a.map((v,k)=>v+(b[k]-v)*t),from:reverse?b:a,to:reverse?a:b,distanceM:at};
 });
}

export function mountPnDirectionalLeafletEditor(container,{
 line,getFocusPath,getFullPath=()=>line,getEndpoints,getEditPath,getDraftPath,getComparisonPath=()=>null,getPeerPath=()=>[],getUploadPaths=()=>[],
 getTool=()=>'move',getSelectedCutIndex=()=>null,tileUrl=DEFAULT_OSM_TILES,longdoApiKey='',getFullReference=()=>[],getLayerVisibility=()=>({}),getDirection=()=>'',monochromeLines=false,
 onEndpoint,onEndpointMotion,onVertex,onState,onMapPoint,getPinEndpoint=()=>'',pinGraphic=()=>'',syncZoomFrame=false
}){
 let longdoClose;
 let L,map,reference,peer,uploadOut,uploadIn,draft,handles,destroyed=false,renderTimer=null,tilesReady=false,tileFailures=0;
 let pinPreview,wholeReference,directionArrows,showWhole=false;
 const state=value=>{if(!destroyed)onState(value);};
 const focus=full=>{
  if(!map)return false;
  const points=full?getFullPath():getFocusPath();
  if(!Array.isArray(points)||!points.length)return false;
  showWhole=full;
  map.fitBounds(L.latLngBounds(points.map(asLatLng)),{padding:[26,26],maxZoom:18,animate:false});
  sync();
  return true;
 };
 const center=()=>map?asLonLat(map.getCenter()):null;
 const lockMapDrag=()=>{map?.dragging?.disable?.();};
 const unlockMapDrag=()=>{if(map&&!destroyed)map.dragging?.enable?.();};
 function sync(){
  if(!map||destroyed)return;
  handles.clearLayers();
  if(pinPreview&&!getPinEndpoint())pinPreview.hidden=true;
  const edit=getEditPath(),active=getDraftPath()??edit,points=(active??[]).map(asLatLng);
  const previous=getComparisonPath(),visibility=getLayerVisibility();
  const base=previous?visibility.stored!==false?previous:[]:visibility.reference!==false?line:[];
  wholeReference?.setLatLngs(showWhole&&visibility.reference!==false?getFullReference().map(part=>part.map(asLatLng)):[]);
  reference.setLatLngs(base.map(asLatLng));
  reference.setStyle({dashArray:previous?'6 5':null});
  const peerPath=visibility.peer===false?[]:getPeerPath();
  peer.setLatLngs(peerPath.map(asLatLng));
  const [out=[],back=[]]=getUploadPaths();
  uploadOut.setLatLngs(out.map(asLatLng));uploadIn.setLatLngs(back.map(asLatLng));
  draft.setLatLngs(points);
  syncArrows(active??[],peerPath,out,back);
  const vertices=(edit??getEndpoints()).map(asLatLng),last=vertices.length-1;
  if(last<0)return;
  const tool=getTool?.()||'move';
  const selectedCut=getSelectedCutIndex?.();
  const view=map.getBounds().pad(.15);
  const visible=vertices.map((point,index)=>view.contains(point)?index:-1).filter(i=>i>=0);
  const step=Math.max(1,Math.ceil(visible.length/EDIT_HANDLE_LIMIT));
  let dragging=false;
  const canDragMarkers=Boolean(edit&&(tool==='move'||tool==='add'));
  const icon=(kind,label,index,selected=false)=>{
   const endpoint=kind==='a'||kind==='b';
   const bg=kind==='b'?'#703988':kind==='mid'?'#0f766e':selected?'#d97706':'#155e75';
   const ring=selected?'3px solid #fef3c7':'2px solid white';
   const size=endpoint?25:kind==='mid'?15:18;
   const anchor=Math.floor(size/2);
   return L.divIcon({
    html:`<span data-pn-direction-leaflet-handle="${kind}" data-vertex-index="${index}"${selected?' data-selected="true"':''} style="box-sizing:border-box;width:100%;height:100%;display:grid;place-items:center;border-radius:50%;border:${ring};color:white;background:${bg};font-size:11px;font-weight:bold;cursor:${canDragMarkers||kind==='mid'?'grab':'pointer'}">${label}</span>`,
    className:'pn-direction-leaflet-marker',iconSize:[size,size],iconAnchor:[anchor,anchor]
   });
  };
  for(const [order,index] of visible.entries()){
   const endpoint=index===0||index===last;
   if(!endpoint&&order%step!==0)continue;
   const selected=!endpoint&&selectedCut===index;
   const marker=L.marker(vertices[index],{
    icon:icon(index===0?'a':index===last?'b':'vertex',index===0?'A':index===last?'B':'',index,selected),
    draggable:canDragMarkers,
    keyboard:false,
    zIndexOffset:endpoint?1900:selected?1700:1500
   }).addTo(handles);
   marker.bindTooltip(
    endpoint?((index===0?'จุด A':'จุด B')+(canDragMarkers?' · ลากเพื่อย้าย':'')):
    tool==='remove'?'จุด '+(index+1)+' · คลิกเพื่อลบจุดนี้':
    tool==='cut'?'จุด '+(index+1)+' · คลิกเพื่อเลือกช่วงตัดเส้น':
    'จุด '+(index+1)+' · ลากเพื่อย้าย / คลิกขวาเพื่อลบ'
   );
   if(canDragMarkers){
    marker.on('dragstart',()=>{dragging=true;lockMapDrag();});
    marker.on('drag',event=>{
     if(!edit)return;
     const point=asLonLat(event.target.getLatLng());
     vertices[index]=asLatLng(point);
     draft.setLatLngs(vertices);
     if(endpoint)onEndpointMotion?.(index,point);
    });
    marker.on('dragend',event=>{
     let point;
     try{
      dragging=false;
      point=asLonLat(event.target.getLatLng());
     }finally{unlockMapDrag();}
     if(edit)onVertex({type:'move',index,point});
     else onEndpoint?.(index,point);
     sync();
    });
   }
   if(edit){
    marker.on('click',event=>{
     L.DomEvent.stopPropagation(event);
     if(dragging)return;
     if(tool==='remove'||tool==='cut'){
      if(endpoint)onVertex({type:'reject-endpoint',index,tool});
      else onVertex({type:tool==='remove'?'remove':'cut-pick',index});
      sync();
      return;
     }
     if(!endpoint)onVertex({type:'select',index});
    });
    if(!endpoint){
     marker.on('contextmenu',event=>{
      L.DomEvent.stopPropagation(event);
      L.DomEvent.preventDefault(event);
      onVertex({type:'remove',index});
      sync();
     });
    }
   }
  }
  // Show '+' insertion mid-handles only while editing with move/add tools and un-thinned view.
  if(edit&&step===1&&(tool==='move'||tool==='add'))for(let i=0;i<last;i++){
   const a=vertices[i],b=vertices[i+1];
   if(!view.contains(a)&&!view.contains(b))continue;
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],index=i+1;
   const handle=L.marker(mid,{icon:icon('mid','+',index),draggable:true,keyboard:false,zIndexOffset:1300}).addTo(handles);
   handle.bindTooltip('คลิกหรือลากเพื่อเพิ่มจุด');
   const insert=point=>{if(validPair(point))onVertex({type:'insert',index,point});sync();};
   handle.on('click',event=>{if(!dragging){L.DomEvent.stopPropagation(event);insert(asLonLat(handle.getLatLng()));}});
   handle.on('dragstart',()=>{dragging=true;lockMapDrag();});
   handle.on('dragend',event=>{
    let point;
    try{dragging=false;point=asLonLat(event.target.getLatLng());}
    finally{unlockMapDrag();}
    insert(point);
   });
  }
 }
 function syncArrows(active,peerPath,out,back){
  directionArrows?.clearLayers();const mode=getDirection();if(!directionArrows||!mode||!map._loaded)return;
  const visible=map.getBounds().pad(.06),used=[],bounds=map.getSize();
  const add=(path,direction,opts={})=>{
   for(const station of pavementArrowStations(path,opts)){
    const point=asLatLng(station.point);if(!visible.contains(point)||used.length>=120)continue;
    const pixel=map.latLngToContainerPoint(point);
    if(pixel.x<7||pixel.y<7||pixel.x>bounds.x-7||pixel.y>bounds.y-7||used.some(p=>p.distanceTo(pixel)<21))continue;
    if(active.length&&[active[0],active.at(-1)].some(p=>map.latLngToContainerPoint(asLatLng(p)).distanceTo(pixel)<18))continue;
    const a=map.latLngToLayerPoint(asLatLng(station.from)),b=map.latLngToLayerPoint(asLatLng(station.to));
    const angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
    const marker=L.divIcon({className:'pn-pv-direction-arrow',iconSize:[17,17],iconAnchor:[8,8],
     html:'<svg data-pv-arrow="'+direction+'" viewBox="0 0 20 20" width="17" height="17" style="transform:rotate('+angle+'deg)" aria-hidden="true"><path d="M2 5 17 10 2 15 6 10Z" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" fill="'+PAVEMENT_LINE_COLOR+'"/></svg>'});
    used.push(pixel);L.marker(point,{icon:marker,interactive:false,keyboard:false,zIndexOffset:1430}).addTo(directionArrows);
   }
  };
  if(mode==='both'){add(active,'forward',{phase:25,shortSplit:true});add(active,'backward',{phase:75,reverse:true,shortSplit:true});}
  else add(active,mode);
  add(peerPath,mode==='backward'?'forward':'backward',{phase:75});
  add(out,'forward');add(back,'backward',{phase:75});
 }
 const queue=()=>{clearTimeout(renderTimer);renderTimer=setTimeout(sync,0);};
 function destroy(){
  if(destroyed)return;destroyed=true;clearTimeout(renderTimer);
  longdoClose?.();map?.remove();map=null;container.replaceChildren();
 }
 state('loading');
 leafletLocalAssets().then(engine=>{
  if(destroyed||!container.isConnected)return;
  L=engine;
  map=L.map(container,{renderer:L.canvas({padding:.5,tolerance:10}),fadeAnimation:false,maxZoom:19});
  const sourceUrl=typeof tileUrl==='string'&&tileUrl.trim()?tileUrl.trim():DEFAULT_OSM_TILES;
  const osm=L.tileLayer(sourceUrl,{maxZoom:19,attribution:OSM_ATTRIBUTION,keepBuffer:1,updateWhenIdle:true});
  osm.on('loading',()=>{if(container.dataset.rowBackground==='longdo')return;tilesReady=false;tileFailures=0;state('loading');});
  osm.on('tileerror',()=>{if(container.dataset.rowBackground==='longdo')return;tileFailures++;tilesReady=false;state('osm-unavailable');});
  osm.on('load',()=>{if(container.dataset.rowBackground==='longdo')return;tilesReady=tileFailures===0&&container.isConnected;state(tilesReady?'ready':'osm-unavailable');});
  osm.addTo(map);
  wholeReference=L.polyline([],{color:'#155e75',weight:4,dashArray:'7 5',interactive:false}).addTo(map);
  reference=L.polyline(line.map(asLatLng),{color:'#155e75',weight:6,interactive:false}).addTo(map);
  uploadOut=L.polyline([],{color:monochromeLines?PAVEMENT_LINE_COLOR:'#2563eb',weight:6,opacity:.8,interactive:false}).addTo(map);
  uploadIn=L.polyline([],{color:monochromeLines?PAVEMENT_LINE_COLOR:'#ea580c',weight:3,dashArray:'7 4',opacity:.95,interactive:false}).addTo(map);
  peer=L.polyline([],{color:monochromeLines?PAVEMENT_LINE_COLOR:'#d97706',weight:4,interactive:false}).addTo(map);
  draft=L.polyline([],{color:monochromeLines?PAVEMENT_LINE_COLOR:'#a855f7',weight:4,interactive:false}).addTo(map);
  directionArrows=L.layerGroup().addTo(map);
  handles=L.layerGroup().addTo(map);
  map.on('click',event=>{
   if(onMapPoint?.(asLonLat(event.latlng)))return;
   const edit=getEditPath();
   if(!edit||(getTool?.()||'move')!=='add')return;
   const point=asLonLat(event.latlng);
   if(!validPair(point))return;
   const index=closestSegmentInsertIndex(edit,point);
   onVertex({type:'insert',index,point});
   sync();
  });
  map.on('mousemove',event=>{
   const mark=getPinEndpoint();
   if(!['A','B'].includes(mark)){if(pinPreview)pinPreview.hidden=true;return;}
   if(!pinPreview){pinPreview=document.createElement('span');pinPreview.className='hw-row-pin-preview pn-pv-position-ghost';pinPreview.setAttribute('aria-hidden','true');container.append(pinPreview);}
   if(pinPreview.dataset.endpoint!==mark){pinPreview.dataset.endpoint=mark;pinPreview.innerHTML=pinGraphic(mark);}
   pinPreview.style.left=event.containerPoint.x+'px';pinPreview.style.top=event.containerPoint.y+'px';pinPreview.hidden=false;
  });
  map.on('mouseout',()=>{if(pinPreview)pinPreview.hidden=true;});
  map.on('moveend zoomend',queue);
  if(longdoApiKey)longdoClose=mountLongdoBackground(map,container,longdoApiKey,{nativeControls:true,syncZoomFrame,onProvider:visible=>{
   if(destroyed)return;
   if(visible){if(map.hasLayer(osm))map.removeLayer(osm);tilesReady=true;state('ready');}
   else if(!map.hasLayer(osm)){tilesReady=false;osm.addTo(map);}
  }});
  map.invalidateSize({pan:false});
  if(!focus(false))map.setView([6.75,101.25],10);
  sync();
  state(tilesReady?'ready':'loading');
 }).catch(()=>{if(!destroyed){state('fallback');destroy();}});
 return {sync,focus,center,destroy,certifySpatial:()=>tilesReady&&!destroyed&&container.isConnected};
}