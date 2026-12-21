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

export function mountPnDirectionalLeafletEditor(container,{
 line,getFocusPath,getEndpoints,getEditPath,getDraftPath,isComparing=()=>false,
 getTool=()=>'move',getSelectedCutIndex=()=>null,tileUrl=DEFAULT_OSM_TILES,
 onEndpoint,onEndpointMotion,onVertex,onState
}){
 let L,map,reference,draft,handles,destroyed=false,renderTimer=null,tilesReady=false,tileFailures=0;
 const state=value=>{if(!destroyed)onState(value);};
 const focus=full=>{
  if(!map)return false;
  const points=full?line:getFocusPath();
  if(!Array.isArray(points)||!points.length)return false;
  map.fitBounds(L.latLngBounds(points.map(asLatLng)),{padding:[26,26],maxZoom:18,animate:false});
  return true;
 };
 const center=()=>map?asLonLat(map.getCenter()):null;
 const lockMapDrag=()=>{map?.dragging?.disable?.();};
 const unlockMapDrag=()=>{if(map&&!destroyed)map.dragging?.enable?.();};
 function sync(){
  if(!map||destroyed)return;
  handles.clearLayers();
  const edit=getEditPath(),active=getDraftPath()??edit,points=(active??[]).map(asLatLng);
  reference.setStyle({dashArray:isComparing()?'6 5':null});
  draft.setLatLngs(points);
  const vertices=(edit??getEndpoints()).map(asLatLng),last=vertices.length-1;
  if(last<1)return;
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
    endpoint?(index===0?'จุด A · ลากเพื่อย้าย':'จุด B · ลากเพื่อย้าย'):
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
 const queue=()=>{clearTimeout(renderTimer);renderTimer=setTimeout(sync,0);};
 function destroy(){
  if(destroyed)return;destroyed=true;clearTimeout(renderTimer);
  map?.remove();map=null;container.replaceChildren();
 }
 state('loading');
 leafletLocalAssets().then(engine=>{
  if(destroyed||!container.isConnected)return;
  L=engine;
  map=L.map(container,{renderer:L.canvas({padding:.5,tolerance:10}),fadeAnimation:false,maxZoom:19});
  const sourceUrl=typeof tileUrl==='string'&&tileUrl.trim()?tileUrl.trim():DEFAULT_OSM_TILES;
  const osm=L.tileLayer(sourceUrl,{maxZoom:19,attribution:OSM_ATTRIBUTION,keepBuffer:1,updateWhenIdle:true});
  osm.on('loading',()=>{tilesReady=false;tileFailures=0;state('loading');});
  osm.on('tileerror',()=>{tileFailures++;tilesReady=false;state('osm-unavailable');});
  osm.on('load',()=>{tilesReady=tileFailures===0&&container.isConnected;state(tilesReady?'ready':'osm-unavailable');});
  osm.addTo(map);
  reference=L.polyline(line.map(asLatLng),{color:'#155e75',weight:6,interactive:false}).addTo(map);
  draft=L.polyline([],{color:'#a855f7',weight:4,interactive:false}).addTo(map);
  handles=L.layerGroup().addTo(map);
  map.on('click',event=>{
   const edit=getEditPath();
   if(!edit||(getTool?.()||'move')!=='add')return;
   const point=asLonLat(event.latlng);
   if(!validPair(point))return;
   const index=closestSegmentInsertIndex(edit,point);
   onVertex({type:'insert',index,point});
   sync();
  });
  map.on('moveend zoomend',queue);
  map.invalidateSize({pan:false});
  focus(false);
  sync();
  state(tilesReady?'ready':'loading');
 }).catch(()=>{if(!destroyed){state('fallback');destroy();}});
 return {sync,focus,center,destroy,certifySpatial:()=>tilesReady&&!destroyed&&container.isConnected};
}