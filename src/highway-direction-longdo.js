// Does not create a map, access credentials, call routing, or write to storage.
// The caller supplies the already-mounted Longdo map and an endpoint-draft sink.
export function mountDirectionalLongdoEndpoints({map, longdo}, onDrop) {
 const name=longdo.EventName?.OverlayDrop ?? 'overlayDrop';
 const valid=(lon,lat)=>Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90;
 const position=([lon,lat])=>({lon,lat});
 let overlays=[], handler=null, points=null, enabled=false, disposed=false;
 function detach(){
  const previous=handler;
  handler=null;
  if(previous)map.Event.unbind(name,previous);
  for(const overlay of overlays)map.Overlays.remove(overlay);
  overlays=[];
 }
 function render(){
  detach();
  if(disposed||!points)return;
  const owners=new Map();
  const track=overlay=>{map.Overlays.add(overlay);overlays.push(overlay);};
  track(new longdo.Polyline(points.map(position),{lineWidth:4,lineColor:'#176077',lineStyle:longdo.LineStyle?.Solid}));
  for(const [key,vertex] of [['a',points[0]],['b',points.at(-1)]]){
   const label=key.toUpperCase();
   const marker=new longdo.Marker(position(vertex),{title:'จุด '+label,draggable:enabled,clickable:true,
    icon:{html:'<span style="display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#176077;color:white">'+label+'</span>',offset:{x:0,y:0}}});
   owners.set(marker,key);
   track(marker);
  }
  const drop=overlay=>{
   if(disposed||!enabled||handler!==drop||!owners.has(overlay))return false;
   const p=overlay.location?.();
   if(p&&valid(p.lon,p.lat)&&onDrop(owners.get(overlay),{lon:p.lon,lat:p.lat}))return true;
   render();return false;
  };
  handler=drop;map.Event.bind(name,drop);
 }
 return {
  show(next){
   if(disposed)return;
   if(!Array.isArray(next)||next.length<2||!next.every(p=>Array.isArray(p)&&p.length===2&&valid(...p)))throw Error('พิกัดแนวเส้นไม่ถูกต้อง');
   points=next.map(p=>[...p]);render();
  },
  editable(value){if(enabled!==value){enabled=value;render();}},
  clear(){points=null;detach();},
  dispose(){disposed=true;points=null;detach();}
 };
}

// Borrow the already-initialized, currently visible PN camera; never create a provider.
function borrowPnDirectionalCamera(host,getHandle,onDrop){
 let lease=null,editable=false;
 const alive=current=>current.handle===getHandle()&&!current.handle.destroyed&&current.camera.isConnected;
 function deferred(current,ownsFrame,callback=()=>{}){requestAnimationFrame(()=>{
  if(!alive(current)||!ownsFrame())return;
  try{current.handle.map?.resize?.();callback();}catch{}
 });}
 function fit(map,points){
  const b={minLon:Infinity,minLat:Infinity,maxLon:-Infinity,maxLat:-Infinity};
  for(const [x,y] of points){b.minLon=Math.min(b.minLon,x);b.minLat=Math.min(b.minLat,y);b.maxLon=Math.max(b.maxLon,x);b.maxLat=Math.max(b.maxLat,y);}
  if(b.maxLon-b.minLon<0.0002&&b.maxLat-b.minLat<0.0002){map.location?.({lon:b.minLon,lat:b.minLat},true);map.zoom?.(14,true);}
  else map.bound?.(b);
 }
 function release(){
  const current=lease;lease=null;
  if(!current)return;
  current.editor.dispose();
  if(current.handle.onSelectSection===null)current.handle.onSelectSection=current.select;
  if(current.placeholder.isConnected){
   current.placeholder.replaceWith(current.camera);
   if(alive(current)){
    try{
     if(current.center)current.handle.map.location?.(current.center,true);
     if(Number.isFinite(current.zoom))current.handle.map.zoom?.(current.zoom,true);
    }catch{}
    deferred(current,()=>lease===null);
   }
  }
  host.hidden=true;
 }
 return {show(points){
  const handle=getHandle(),longdo=window.longdo;
  if(lease&&lease.handle!==handle)release();
  if(!lease){
   const camera=handle?.container;
   if(!camera?.isConnected||!handle?.ready||handle.destroyed||!handle.map?.Overlays||
     !handle.map.Event?.bind||!handle.map.Event?.unbind||!longdo?.Marker||!longdo?.Polyline)return;
   const placeholder=camera.ownerDocument.createComment('existing PN directional camera');
   const editor=mountDirectionalLongdoEndpoints({map:handle.map,longdo},(key,point)=>{
    return lease?.handle===getHandle()&&editable&&onDrop(key,point);
   });
   const position=handle.map.location?.(), zoom=handle.map.zoom?.();
   const center=Number.isFinite(position?.lon)&&Number.isFinite(position?.lat)?{lon:position.lon,lat:position.lat}:null;
   lease={handle,camera,placeholder,select:handle.onSelectSection,editor,center,zoom};
   handle.onSelectSection=null;
   camera.before(placeholder);
   host.hidden=false;host.append(camera);
   const attached=lease;deferred(attached,()=>lease===attached,()=>fit(handle.map,points));
  }
  lease.editor.show(points);lease.editor.editable(editable);
 },editable(value){editable=value;lease?.editor.editable(value);},clear:release,dispose:release};
}
