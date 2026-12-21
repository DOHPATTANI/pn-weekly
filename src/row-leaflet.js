// Local prototype: reuse HDMS LongdoGisMap Leaflet renderer and longdo-vertex-handles interaction.
// No provider bootstrap: a previously approved base layer can be added separately. No database/routing here.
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

export function mountRowLeafletEditor(container,{line,getFocusPath,getEndpoints,getAreaLayers,getShowLine,getEditPath,getDraftPath,getActiveTool,activeTool='move',getSelectedIndex,onEndpoint,onEndpointMotion,onVertex,onMapClick,onState,tileUrl=OSM_TILES}){
 let L,map,reference,draft,handles,areas,areaRenderer,destroyed=false,renderTimer=null,tilesReady=false,tileFailures=0,dragging=false;
 const state=value=>{if(!destroyed)onState(value);};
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
  container.style.cursor=edit&&['add','extend'].includes(tool)?'crosshair':'';
  const showLine=getShowLine?.()!==false;
  reference.setStyle({opacity:showLine?1:0});draft.setStyle({opacity:showLine?1:0});
  draft.setLatLngs(points);
  areas.clearLayers();
  for(const area of getAreaLayers?.()??[]){
   if(!area.path)continue;
   if(area.kind==='line'){
    L.polyline(area.path.map(asLatLng),{interactive:false,renderer:areaRenderer,className:'pn-row-area-'+area.key,
     color:'#475569',weight:3,dashArray:'6 5'}).addTo(areas);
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
    keyboard:false,zIndexOffset:endpoint?1900:1500}).addTo(handles);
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
  if(destroyed)return;destroyed=true;clearTimeout(renderTimer);
  dragging=false;map?.dragging?.enable?.();
  map?.remove();map=null;container.style.cursor='';container.replaceChildren();
 }
 state('loading');
 leafletLocalAssets().then(engine=>{
  if(destroyed||!container.isConnected)return;
  L=engine;
  map=L.map(container,{renderer:L.canvas({padding:.5,tolerance:10}),fadeAnimation:false,maxZoom:19});
  const osm=L.tileLayer(resolvedTileUrl,{maxZoom:19,attribution:OSM_ATTRIBUTION,keepBuffer:1,updateWhenIdle:true});
  osm.on('loading',()=>{tilesReady=false;tileFailures=0;state('loading');});
  osm.on('tileerror',()=>{tileFailures++;tilesReady=false;state('osm-unavailable');});
  osm.on('load',()=>{tilesReady=tileFailures===0&&container.isConnected;state(tilesReady?'ready':'osm-unavailable');});
  osm.addTo(map);
  areaRenderer=L.svg({padding:.5});
  areas=L.layerGroup().addTo(map);
  reference=L.polyline(line.map(asLatLng),{color:'#155e75',weight:6,interactive:false}).addTo(map);
  draft=L.polyline([],{color:'#a855f7',weight:4,interactive:false}).addTo(map);
  handles=L.layerGroup().addTo(map);
  map.on('click',event=>{
   if(!tilesReady||destroyed||!getEditPath()||!['add','extend'].includes(readTool()))return;
   const point=asLonLat(event.latlng);
   if(validPair(point))onMapClick?.(point);
  });
  map.on('moveend zoomend',queue);map.invalidateSize({pan:false});focus(false);sync();
  state(tilesReady?'ready':'loading');
 }).catch(()=>{if(!destroyed){state('fallback');destroy();}});
 return {sync,focus,center,destroy,certifySpatial:()=>tilesReady&&!destroyed&&container.isConnected};
}
