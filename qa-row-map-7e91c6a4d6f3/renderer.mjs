// Exact source functions extracted for inert synthetic proof; no bundled config.
const LONGDO_FALLBACK_TEXT = 'ไม่พบแนวเส้น GeoJSON หรือแผนที่ออฟไลน์ — แสดงตารางข้อมูลต่อเนื่อง';
let longdoLoadPromise = null;
let longdoLoadedKey = '';

function highwayPinHtml(label, bgColor, borderColor, size = 28) {
 const safeLabel = typeof esc === 'function' ? esc(label) : String(label || '').replace(/[<>&"]/g, '');
 return (
  `<div style="width:${size}px;height:${size}px">` +
   `<div style="position:relative;width:${size}px;height:${size}px;cursor:pointer;display:flex;align-items:center;justify-content:center;` +
   `border-radius:999px;background:${bgColor};color:#ffffff;border:2px solid ${borderColor};` +
   `font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,.38)">${safeLabel}</div>` +
  `</div>`
 );
}

function renderMapFallbackBox(target, reason, detail = '') {
 if (!target) return;
 const escapeText = typeof esc === 'function' ? esc : v => String(v ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
 target.hidden = false;
 target.innerHTML = `<div class="hw-fallback-box" role="status" aria-live="polite">`
  + `<div class="hw-fallback-icon" aria-hidden="true">🗺</div>`
  + `<strong>${escapeText(reason || LONGDO_FALLBACK_TEXT)}</strong>`
  + (detail ? `<p class="sub">${escapeText(detail)}</p>` : '')
  + `</div>`;
}

function hideMapFallbackBox(target) {
 if (!target) return;
 target.hidden = true;
 target.innerHTML = '';
}

export function loadLongdoMapSdk(apiKey, { timeoutMs = 6000 } = {}) {
 if (typeof window === 'undefined' || typeof document === 'undefined') {
  return Promise.reject(Error('ไม่สามารถโหลดแผนที่ได้ในสภาพแวดล้อมที่ไม่ใช่เบราว์เซอร์'));
 }
 if (window.longdo?.Map) return Promise.resolve(window.longdo);
 const key = String(apiKey || '').trim();
 if (!key) return Promise.reject(Error('ยังไม่ได้กำหนด Longdo Map API Key'));
 if (typeof navigator !== 'undefined' && navigator.onLine === false) {
  return Promise.reject(Error('อุปกรณ์อยู่ในโหมดออฟไลน์'));
 }
 if (longdoLoadPromise && longdoLoadedKey === key) return longdoLoadPromise;
 longdoLoadedKey = key;
 longdoLoadPromise = new Promise((resolve, reject) => {
  const existing = document.querySelector('script[data-longdo-map-sdk="true"]');
  let settled = false;
  const finish = (ok, val) => {
   if (settled) return;
   settled = true;
   clearTimeout(timer);
   if (ok) resolve(val);
   else {
    longdoLoadPromise = null;
    reject(val);
   }
  };
  const timer = setTimeout(() => finish(false, Error('โหลด Longdo Map เกินเวลาที่กำหนด')), timeoutMs);
  if (existing) {
   if (window.longdo?.Map) {
    finish(true, window.longdo);
    return;
   }
   existing.addEventListener('load', () => {
    if (window.longdo?.Map) finish(true, window.longdo);
    else finish(false, Error('Longdo Map SDK ไม่พร้อมใช้งาน'));
   }, { once: true });
   existing.addEventListener('error', () => finish(false, Error('ไม่สามารถโหลดสคริปต์ Longdo Map')), { once: true });
   return;
  }
  const script = document.createElement('script');
  script.src = `https://api.longdo.com/map3/?key=${encodeURIComponent(key)}`;
  script.async = true;
  script.dataset.longdoMapSdk = 'true';
  script.onload = () => {
   if (window.longdo?.Map) finish(true, window.longdo);
   else finish(false, Error('Longdo Map SDK โหลดไม่สมบูรณ์'));
  };
  script.onerror = () => finish(false, Error('ไม่สามารถเชื่อมต่อ Longdo Map API'));
  document.head.appendChild(script);
 });
 return longdoLoadPromise;
}

function featureGeometryOf(item) {
 return item?.referenceGeom || item?.reference_geom || item?.geometry || item?.geom || null;
}

export function mountHighwayRowDraftMap(container,{apiKey,line,getEndpoints,getFocusPath,getDraftPath,getDraftVertex,onMove,onState}){
 const handle={container,map:null,ready:false,destroyed:false,overlays:[]};
 const toLocation=([lon,lat])=>({lon,lat});
 let markers=[],draftOverlay=null,vertex=null,sdk,dropEvent,readyTimer;
 const state=value=>{if(!handle.destroyed)onState(value);};
 const focus=full=>{try{return zoomToHighwaySection(handle,{geometry:{type:'LineString',coordinates:full?line:getFocusPath()}});}catch{return false;}};
 function sync(){
  if(!handle.ready||handle.destroyed)return;
  for(const marker of [...markers,vertex,draftOverlay].filter(Boolean))handle.map.Overlays.remove(marker);
  const path=getDraftPath(),selected=getDraftVertex();
  draftOverlay=path?.length>1?new sdk.Polyline(path.map(toLocation),{lineWidth:4,lineColor:'#a855f7',lineStyle:sdk.LineStyle?.Solid}):null;
  vertex=selected?new sdk.Marker(toLocation(selected),{draggable:true,title:'จุดดัดร่าง',icon:{html:highwayPinHtml('•','#6b21a8','#fff',24),offset:{x:0,y:0}}}):null;
  if(draftOverlay)handle.map.Overlays.add(draftOverlay);
  if(vertex)handle.map.Overlays.add(vertex);
  markers=getEndpoints().map((p,i)=>new sdk.Marker(toLocation(p),{
   draggable:true,title:'จุด '+(i?'B':'A')+' (ร่าง)',
   icon:{html:highwayPinHtml(i?'B':'A',i?'#703988':'#105d66','#fff',28),offset:{x:0,y:0}}
  }));
  for(const marker of markers)handle.map.Overlays.add(marker);
 }
 function drop(marker){
  if(handle.destroyed)return;
  const i=marker===vertex?2:markers.indexOf(marker),p=marker?.location?.();
  if(i>=0&&Number.isFinite(p?.lon)&&Number.isFinite(p?.lat))onMove(i,[p.lon,p.lat]);
  if(i>=0)sync();
 }
 const destroy=()=>{
  clearTimeout(readyTimer);
  handle.map?.Event?.unbind?.(dropEvent,drop);
  handle.overlays.push(...[...markers,vertex,draftOverlay].filter(Boolean));markers=[];vertex=draftOverlay=null;
  destroyHighwayMap(handle);
 };
 function fallback(){
  if(handle.destroyed)return;
  state('fallback');destroy();
 }
 if(navigator.onLine===false||!String(apiKey||'').trim()){
  fallback();return {sync,focus:()=>{},destroy};
 }
 state('loading');
 readyTimer=setTimeout(fallback,15000);
 loadLongdoMapSdk(apiKey).then(longdo=>{
  if(handle.destroyed||!container.isConnected)return;
  sdk=longdo;
  handle.map=new sdk.Map({placeholder:container,layer:sdk.Layers?.NORMAL?[sdk.Layers.NORMAL]:undefined,ui:sdk.UiComponent?.Mobile||sdk.UiComponent?.Full});
  dropEvent=sdk.EventName?.OverlayDrop??'overlayDrop';
  handle.map.Event.bind('ready',()=>{
   if(handle.destroyed||handle.ready)return;
   try{
    const overlay=new sdk.Polyline(line.map(toLocation),{lineWidth:6,lineColor:'#155e75',lineStyle:sdk.LineStyle?.Solid});
    handle.map.Overlays.add(overlay);handle.overlays.push(overlay);
    handle.ready=true;
    sync();handle.map.Event.bind(dropEvent,drop);focus(false);
    clearTimeout(readyTimer);state('ready');
   }catch{fallback();}
  });
 }).catch(fallback);
 return {sync,focus,destroy,center:()=>{const p=handle.map?.location?.();return Number.isFinite(p?.lon)&&Number.isFinite(p?.lat)?[p.lon,p.lat]:null;}};
}

export function zoomToHighwaySection(handle, section) {
 if (!handle || handle.destroyed || !section) return false;
 const geom = featureGeometryOf(section);
 const boundsFn = typeof extractGeoJsonBounds === 'function'
  ? extractGeoJsonBounds
  : globalThis.__PN_HIGHWAY_RULES__?.extractGeoJsonBounds;
 const bounds = typeof boundsFn === 'function' ? boundsFn(geom) : null;
 if (!bounds) {
  renderMapFallbackBox(
   handle.fallbackContainer || (!handle.map ? handle.container : null),
   LONGDO_FALLBACK_TEXT,
   `รายการ ${section.routeCode || ''} ตอน ${section.sectionCode || ''} ยังไม่มีแนวเส้น GeoJSON`
  );
  return false;
 }
 if (!handle.map || !handle.ready) return false;
 hideMapFallbackBox(handle.fallbackContainer);
 try {
  if (Math.abs(bounds.maxLon - bounds.minLon) < 0.0002 && Math.abs(bounds.maxLat - bounds.minLat) < 0.0002) {
   handle.map.location?.({ lon: bounds.minLon, lat: bounds.minLat }, true);
   handle.map.zoom?.(14, true);
  } else {
   handle.map.bound?.({
    minLon: bounds.minLon,
    minLat: bounds.minLat,
    maxLon: bounds.maxLon,
    maxLat: bounds.maxLat
   });
  }
  return true;
 } catch {
  return false;
 }
}

export function destroyHighwayMap(handle) {
 if (!handle) return;
 handle.destroyed = true;
 try {
  handle.clearReferencePreview?.();
  handle.clearReferenceEditor?.();
  handle.clearLabelEvents?.();
  handle.themeObserver?.disconnect?.();
  handle.themeObserver = null;
  if (handle.map?.Overlays) {
   for (const ov of handle.overlays || []) handle.map.Overlays.remove?.(ov);
  }
  handle.map?.Renderer?.remove?.();
 } catch {}
 handle.overlays = [];
 handle.map = null;
 handle.ready = false;
 if (handle.container) handle.container.innerHTML = '';
 if (handle.fallbackContainer) hideMapFallbackBox(handle.fallbackContainer);
}

export function extractGeoJsonBounds(geom) {
 if (!geom || typeof geom !== 'object') return null;
 const target = geom.type === 'Feature' ? geom.geometry : geom;
 if (!target || typeof target !== 'object') return null;

 let lines = null;
 if (target.type === 'LineString' && Array.isArray(target.coordinates)) {
  lines = [target.coordinates];
 } else if (target.type === 'MultiLineString' && Array.isArray(target.coordinates)) {
  lines = target.coordinates;
 }
 if (!lines) return null;

 let minLon = Infinity;
 let minLat = Infinity;
 let maxLon = -Infinity;
 let maxLat = -Infinity;
 let points = 0;

 for (const line of lines) {
  if (!Array.isArray(line)) continue;
  for (const pt of line) {
   if (!Array.isArray(pt) || pt.length < 2) continue;
   const lon = Number(pt[0]);
   const lat = Number(pt[1]);
   if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
   if (lon < minLon) minLon = lon;
   if (lat < minLat) minLat = lat;
   if (lon > maxLon) maxLon = lon;
   if (lat > maxLat) maxLat = lat;
   points++;
  }
 }

 if (!points) return null;
 return { minLon, minLat, maxLon, maxLat, points };
}
