// Longdo Map v3 adapter for Phase 1 Highway Registry (/highways).
// Follows longdo-map-js conventions: lazy-loaded SDK, explicit HTML marker sizing
// without root position/margin, overlayClick binding, theme reaction, and offline/no-geometry fallback.

const LONGDO_FALLBACK_TEXT = 'ไม่พบแนวเส้น GeoJSON หรือแผนที่ออฟไลน์ — แสดงตารางข้อมูลต่อเนื่อง';
let longdoLoadPromise = null;
let longdoLoadedKey = '';

function unwrapLineGeometry(raw) {
 if (!raw || typeof raw !== 'object') return null;
 if (raw.type === 'Feature' && raw.geometry) return unwrapLineGeometry(raw.geometry);
 if (raw.type === 'LineString' && Array.isArray(raw.coordinates)) {
  return [raw.coordinates];
 }
 if (raw.type === 'MultiLineString' && Array.isArray(raw.coordinates)) {
  return raw.coordinates;
 }
 return null;
}

function geojsonToLongdoLines(geom) {
 const rings = unwrapLineGeometry(geom);
 if (!rings) return [];
 return rings
  .map(line => (Array.isArray(line) ? line : [])
   .filter(pt => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1])))
   .map(pt => ({ lon: Number(pt[0]), lat: Number(pt[1]) })))
  .filter(line => line.length >= 2);
}


/** Clip one existing reference line for preview only; never infer an official station or road side. */
export function clipHighwayReference(geometry, from, to) {
 const parts = unwrapLineGeometry(geometry);
 const line = parts?.length === 1 ? parts[0] : null;
 const validPair = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
  && Math.abs(p[0]) <= 180 && Math.abs(p[1]) < 85;
 if (!Array.isArray(line) || line.length < 2 || !line.every(validPair)) return null;
 const fit = point => {
  if (!validPair(point)) return null;
  const xScale = 111320 * Math.cos(point[1] * Math.PI / 180), yScale = 111320;
  const candidates = [];
  let total = 0;
  for (let i = 0; i < line.length - 1; i++) {
   const a = line[i], b = line[i + 1];
   const x = (a[0] - point[0]) * xScale, y = (a[1] - point[1]) * yScale;
   const dx = (b[0] - a[0]) * xScale, dy = (b[1] - a[1]) * yScale;
   const size = Math.hypot(dx, dy);
   if (!size) continue;
   const fraction = Math.max(0, Math.min(1, -(x * dx + y * dy) / (size * size)));
   const distance = Math.hypot(x + dx * fraction, y + dy * fraction);
   if (distance <= 12) candidates.push({
    index: i + fraction, distance, measure: total + size * fraction,
    pair: [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction]
   });
   total += size;
  }
  const best = candidates.reduce((winner, c) => (!winner || c.distance < winner.distance ? c : winner), null);
  return best && !candidates.some(c => c.distance <= best.distance + 2 && Math.abs(c.measure - best.measure) > 5) ? best : null;
 };
 const a = fit(from), b = fit(to);
 if (!a || !b || Math.abs(a.index - b.index) < 1e-9
  || Math.hypot(a.pair[0] - b.pair[0], a.pair[1] - b.pair[1]) < 0.000009) return null;
 const [first, last] = a.index < b.index ? [a, b] : [b, a];
 const clipped = [first.pair, ...line.slice(Math.floor(first.index) + 1, Math.ceil(last.index)).map(p => p.slice(0, 2)), last.pair];
 return first === a ? clipped : clipped.reverse();
}

/** Derive view-only pins from the registered LineString, never from a map click or missing data. */
export function registeredHighwayPins(geometry, kmDirectionStatus) {
 const parts = unwrapLineGeometry(geometry);
 if (parts?.length !== 1 || parts[0].length < 2) return null;
 const first = parts[0][0], last = parts[0].at(-1);
 const valid = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Math.abs(p[0]) <= 180 && Number.isFinite(p[1]) && Math.abs(p[1]) < 85;
 if (!valid(first) || !valid(last) || (first[0] === last[0] && first[1] === last[1])) return null;
 const reversed = kmDirectionStatus === 'reversed';
 const [start, end] = reversed ? [last, first] : [first, last];
 return {
  a: start.slice(0, 2), b: end.slice(0, 2),
  aTitle: reversed || kmDirectionStatus === 'ascending' ? 'ต้นตอนควบคุม A' : 'จุด A ตามแนวที่จัดเก็บ',
  bTitle: reversed || kmDirectionStatus === 'ascending' ? 'ปลายตอนควบคุม B' : 'จุด B ตามแนวที่จัดเก็บ',
  label: reversed || kmDirectionStatus === 'ascending'
   ? 'A/B จากปลายแนวทะเบียน เรียงตามทิศ กม. ที่ระบุ'
   : 'A/B ตามลำดับแนวที่จัดเก็บ ยังไม่ยืนยันทิศ กม.'
 };
}

function bindHighwayReferencePreview(handle, longdo) {
 const panel = handle.referencePanel;
 if (!panel) return null;
 const stage = handle.container.parentElement;
 const from = panel.querySelector('[data-reference-pin="a"]');
 const to = panel.querySelector('[data-reference-pin="b"]');
 const run = panel.querySelector('[data-reference-run]');
 const status = panel.querySelector('[role="status"]');
 const markers = [];
 let a = null, b = null, source = null, sectionId = null, direction = null, defaults = null;
 const remove = () => {
  while (markers.length) handle.map?.Overlays?.remove?.(markers.pop());
 };
 const add = marker => {
  handle.map.Overlays.add(marker);
  markers.push(marker);
 };
 const render = () => {
  remove();
  stage?.toggleAttribute('data-hw-reference-open', panel.open && !panel.hidden);
  run.disabled = !a || !b;
  for (const [label, p] of [['A', a], ['B', b]]) {
   if (p) add(new longdo.Marker({ lon: p[0], lat: p[1] }, {
    icon: { html: highwayPinHtml(label, '#0f766e', '#fff', 28), offset: { x: 0, y: 0 } },
    title: label
   }));
  }
 };
 const pin = key => {
  if (!panel.open || !source) return;
  const point = handle.map.location?.();
  if (![point?.lon, point?.lat].every(Number.isFinite)) return;
  if (key === 'a') a = [point.lon, point.lat]; else b = [point.lon, point.lat];
  render();
  status.textContent = a && b ? 'ปักครบสองจุดแล้ว กดดูแนวระหว่างจุด' : 'ปัก 1 จาก 2 จุด';
 };
 from.onclick = () => pin('a');
 to.onclick = () => pin('b');
 run.onclick = () => {
  render();
  const line = clipHighwayReference(source, a, b);
  if (!line) {
   status.textContent = 'คำนวณไม่ได้: เลื่อนจุดให้ชิดแนวที่เลือก ไม่ซ้ำกัน และหลีกเลี่ยงบริเวณแนวทับกัน';
   return;
  }
  add(new longdo.Polyline(line.map(([lon, lat]) => ({ lon, lat })), {
   lineWidth: 9, lineColor: '#0f766e', lineStyle: longdo.LineStyle?.Solid
  }));
  status.textContent = 'แสดงแนวอ้างอิงระหว่าง A และ B แล้ว ไม่บันทึกและไม่ยืนยันฝั่งถนน';
 };
 handle.clearReferencePreview = () => {
  panel.ontoggle = from.onclick = to.onclick = run.onclick = null;
  panel.hidden = true;
  panel.open = false;
  stage?.removeAttribute('data-hw-reference-open');
  remove();
 };
 panel.ontoggle = () => {
  a = panel.open ? defaults?.a ?? null : null;
  b = panel.open ? defaults?.b ?? null : null;
  status.textContent = panel.open ? defaults?.label ?? '' : '';
  render();
 };
 return selected => {
  const geometry = featureGeometryOf(selected);
  const parts = unwrapLineGeometry(geometry);
  const usable = handle.layerMode === 'sections' && parts?.length === 1 && parts[0]?.length >= 2;
  if (source === geometry && sectionId === selected?.id && direction === selected?.kmDirectionStatus && panel.hidden === !usable) return;
  direction = selected?.kmDirectionStatus;
  defaults = usable ? registeredHighwayPins(geometry, direction) : null;
  a = b = null;
  status.textContent = '';
  source = usable ? geometry : null;
  sectionId = selected?.id;
  panel.hidden = !usable;
  panel.open = false;
  render();
 };
}

/** Preview an isolated edited reference. Never changes persisted geometry, official side, or chainage. */
function bindHighwayReferenceEditor(handle, longdo) {
 const panel = handle.editorPanel;
 if (!panel) return () => {};
 const map = handle.map, stage = handle.container.parentElement;
 const edge = panel.querySelector('[data-line-draft-edge]'), vertex = panel.querySelector('[data-line-draft-vertex]');
 const status = panel.querySelector('[role=status]');
 const pins = [...panel.querySelectorAll('[data-line-draft-pin]')];
 const buttons = [...panel.querySelectorAll('[data-line-draft-action]')];
 const overlays = [], endpointMarkers = new Map();
 const dropEvent = longdo.EventName?.OverlayDrop ?? 'overlayDrop';
 let source, scope, draft, pinA, pinB, dragMarker, defaults;
 const toPoint = p => Number.isFinite(p?.lon) && Number.isFinite(p?.lat) ? [p.lon, p.lat] : null;
 const toLocation = p => ({lon:p[0], lat:p[1]});
 const add = overlay => {
  map.Overlays.add(overlay);
  overlays.push(overlay);
 };
 const remove = () => {
  dragMarker = null;
  endpointMarkers.clear();
  while (overlays.length) map.Overlays.remove(overlays.pop());
 };
 const options = (el, start, end, label) => {
  const previous = el.value;
  if (el.options.length !== Math.max(0,end-start) || Number(el.options[0]?.value) !== start) {
   while (el.options.length) el.remove(0);
   for (let i = start; i < end; i++) el.add(new Option(label(i), String(i)));
   if ([...el.options].some(item => item.value === previous)) el.value = previous;
  }
  el.disabled = !el.options.length;
 };
 const paint = () => {
  remove();
  const open = panel.open && !panel.hidden && Boolean(draft);
  stage?.toggleAttribute('data-hw-draft-open',open);
  const points = draft?.current.points ?? [];
  options(edge,0,points.length-1,i=>`ช่วง ${i+1} ถึง ${i+2}`);
  options(vertex,1,points.length-1,i=>`จุดที่ ${i+1}`);
  for (const b of buttons) {
   const type = b.dataset.lineDraftAction;
   b.disabled = !open || (type === 'calculate' || type === 'swap' ? !(pinA ?? defaults?.a) || !(pinB ?? defaults?.b)
    : type === 'undo' ? !draft.past.length : type === 'redo' ? !draft.future.length
    : type === 'move' || type === 'remove' ? vertex.disabled
    : type === 'insert' || type === 'midpoint' ? edge.disabled || points.length >= 300 : false);
  }
  if (!open) return;
  if (points.length) add(new longdo.Polyline(points.map(toLocation), {
   lineWidth: 8, lineColor: '#4338ca', lineStyle: longdo.LineStyle?.Solid
  }));
  // Reference endpoints belong to the active editor, not the map's browsing layer.
  for (const [label,p,title] of [
   ['A', pinA ?? defaults?.a, pinA ? 'จุด A ที่ปัก' : defaults?.aTitle],
   ['B', pinB ?? defaults?.b, pinB ? 'จุด B ที่ปัก' : defaults?.bTitle]
  ]) if (p) {
   const marker = new longdo.Marker(toLocation(p), {
    draggable:true, clickable:true, title,
    icon:{html:highwayPinHtml(label,'#0f766e','#fff',28),offset:{x:0,y:0}}
   });
   endpointMarkers.set(marker,label);
   add(marker);
  }
  const i = vertex.disabled ? null : Number(vertex.value);
  const chosen = points[i];
  if (i !== null && chosen) {
   dragMarker = new longdo.Marker(toLocation(chosen), {
    draggable:true, clickable:true, title:'จุดดัดที่เลือก',
    icon:{html:highwayPinHtml(String(i+1),'#4338ca','#fff',28),offset:{x:0,y:0}}
   });
   add(dragMarker);
  }
 };
 const commit = action => {
  if (!draft || !panel.open || panel.hidden) return;
  const result = applyReferenceDraft(draft,{...action,scope},clipHighwayReference);
  if (result.ok) {
   draft = result.draft;
   status.textContent = `แนวทดลอง ${draft.current.points?.length ?? 0} จุด · ไม่บันทึกข้อมูล`;
  } else {
   status.textContent = action.type === 'calculate'
    ? 'คำนวณไม่ได้: เลื่อนทั้งสองจุดให้ชิดแนวทะเบียนและไม่ทับกัน'
    : 'แก้จุดไม่ได้ แนวเดิมไม่ถูกเปลี่ยน';
  }
  paint();
  return result.ok;
 };
 const drop = overlay => {
  const endpoint = endpointMarkers.get(overlay);
  if (endpoint && panel.open && !panel.hidden && source) {
   const changed = toPoint(overlay.location?.());
   if (!changed) { paint(); return; }
   const oldA = pinA, oldB = pinB;
   if (endpoint === 'A') pinA = changed; else pinB = changed;
   if (!commit({type:'calculate', referenceScope:scope, geometry:source,
    start:pinA ?? defaults?.a, end:pinB ?? defaults?.b})) {
    pinA = oldA; pinB = oldB;
    paint();
   }
   return;
  }
  if (overlay !== dragMarker || !overlay || vertex.disabled) return;
  commit({type:'move',index:Number(vertex.value),point:toPoint(overlay.location?.())});
 };
 map.Event?.bind?.(dropEvent,drop);
 vertex.onchange = paint;
 for (const p of pins) p.onclick = () => {
  const point = toPoint(map.location?.());
  if (!point) return;
  if (p.dataset.lineDraftPin === 'a') pinA = point;
  else pinB = point;
  status.textContent = (pinA ?? defaults?.a) && (pinB ?? defaults?.b) ? 'ปักครบ A และ B แล้ว' : 'ปัก 1 จาก 2 จุด';
  paint();
 };
 for (const b of buttons) b.onclick = () => {
  const type = b.dataset.lineDraftAction;
  if (type === 'swap') { [pinA,pinB] = [pinB ?? defaults?.b,pinA ?? defaults?.a]; paint(); return; }
  if (type === 'calculate') {
   commit({type,referenceScope:scope,geometry:source,start:pinA ?? defaults?.a,end:pinB ?? defaults?.b});
   return;
  }
  const index = type === 'midpoint' ? Number(edge.value) : type === 'insert' ? Number(edge.value)+1 : Number(vertex.value);
  commit({type,index,point:toPoint(map.location?.())});
 };
 const reset = () => {
  pinA = pinB = null;
  if (source) draft = createReferenceDraft(scope,source.coordinates) ?? createReferenceDraft(scope);
  if (vertex.options.length) vertex.selectedIndex = 0;
  if (edge.options.length) edge.selectedIndex = 0;
  status.textContent = source && !draft?.current.points ? 'แนวเต็มยาวเกิน 300 จุด ให้คำนวณเฉพาะช่วง A–B' : defaults?.label ?? '';
 };
 panel.ontoggle = () => {
  if (!panel.open) reset();
  else if (handle.referencePanel) handle.referencePanel.open = false;
  paint();
 };
 handle.clearReferenceEditor = () => {
  map.Event?.unbind?.(dropEvent,drop);
  panel.ontoggle = vertex.onchange = null;
  for (const b of [...pins,...buttons]) b.onclick = null;
  panel.open = false;
  panel.hidden = true;
  stage?.removeAttribute('data-hw-draft-open');
  remove();
 };
 return selected => {
  const g = featureGeometryOf(selected);
  const revision = selected?.geometryRevision;
  const usable = handle.layerMode === 'sections' && selected?.id &&
   selected.sourceSystem !== 'synthetic_phase1_sample' &&
   Number.isSafeInteger(revision) && revision > 0 && g?.type === 'LineString';
  const key = usable ? JSON.stringify([String(selected.id),revision,'reference']) : null;
  const nextDefaults = usable ? registeredHighwayPins(g, selected.kmDirectionStatus) : null;
  const pinKey = defaults => JSON.stringify(defaults);
  if (scope === key && pinKey(defaults) === pinKey(nextDefaults)) return;
  defaults = nextDefaults;
  source = usable ? g : null;
  scope = key;
  draft = null;
  panel.hidden = !usable;
  panel.open = false;
  reset();
  paint();
 };
}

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

function resolveMapTokenColor(el, tokenVar, fallback) {
 if (!tokenVar || typeof getComputedStyle !== 'function' || typeof document === 'undefined') return fallback;
 try {
  const target = el && el.isConnected ? el : document.documentElement;
  const val = getComputedStyle(target).getPropertyValue(tokenVar).trim();
  if (val) return val;
 } catch {}
 return fallback;
}

function featureGeometryOf(item) {
 return item?.referenceGeom || item?.reference_geom || item?.geometry || item?.geom || null;
}

function resolveFeatureStroke(handle, item) {
 const mode = handle.layerMode || 'sections';
 const accentHex = resolveMapTokenColor(handle.container, '--hero-accent', '#e5c27b');
 if (mode === 'pavement') {
  const color = handle.pavementSegmentColors?.get(String(item.id)) ?? resolveMapTokenColor(handle.container, item.surfaceTokenVar || '--hw-surf-other-fg', item.surfaceFallbackHex || '#0f766e');
  const title = `ทล. ${item.routeCode || ''} ตอน ${item.sectionCode || ''} · ${item.surfaceType || 'ผิวทาง'}`.trim();
  const detail = `${item.kmStartLabel || ''} – ${item.kmEndLabel || ''} · ${item.sideLabel || ''}${item.widthM != null ? ` (${item.widthM} ม.)` : ''}`;
  return { color, accentHex, width: item.selected ? 5 : 4, title, detail };
 }
 if (mode === 'row') {
  const color = resolveMapTokenColor(handle.container, '--hw-row-both-fg', '#0f766e');
  const w = Math.min(8, Math.max(4, Math.round((Number(item.maxRowWidthM) || 20) / 6)));
  const title = `ทล. ${item.routeCode || ''} ตอน ${item.sectionCode || ''} · เขตทาง (${item.sideLabel || item.side || ''})`.trim();
  const detail = `${item.kmStartLabel || ''} – ${item.kmEndLabel || ''} · ซ้าย ${item.rowWidthLeftM ?? '–'} ม. / ขวา ${item.rowWidthRightM ?? '–'} ม.${item.legalReference ? ' · ' + item.legalReference : ''}`;
  return { color, accentHex, width: item.selected ? Math.max(6, w) : w, title, detail };
 }
 const baseColor = resolveMapTokenColor(handle.container, '--primary', '#0f766e');
 return {
  color: item.selected ? accentHex : baseColor,
  accentHex,
  width: item.selected ? 6 : 4,
  title: `ทล. ${item.routeCode || ''} ตอน ${item.sectionCode || ''}`.trim(),
  detail: `${item.sectionName || ''} (${item.kmStartLabel || ''} – ${item.kmEndLabel || ''})`
 };
}


function highwayLineSegments(lines) {
 // Display midpoint along the drawn length; never treat gaps between parts as road.
 const edges = [];
 let total = 0;
 for (const line of lines) {
  let segment=0;
  for (let i=1;i<line.length;i++) {
   const a=line[i-1], b=line[i];
   const length=Math.hypot((b.lon-a.lon)*Math.cos((a.lat+b.lat)*Math.PI/360),b.lat-a.lat)*6371008.8*Math.PI/180;
   if(length>0){edges.push({a,b,line,segment:segment++,length});total+=length;}
  }
 }
 return {edges,total};
}

function highwayLineMidpointSegment(lines) {
 const {edges,total}=highwayLineSegments(lines);
 let remaining=total/2;
 for (const edge of edges) {
  if(remaining<=edge.length)return {...edge,fraction:remaining/edge.length};
  remaining-=edge.length;
 }
 return null;
}

function highwayInterpolate(a,b,fraction) {
 return {lon:a.lon+(b.lon-a.lon)*fraction,lat:a.lat+(b.lat-a.lat)*fraction};
}

/** Shared chainage reference used by both ledgers. No area or width work. */
export function makeHighwayStationReference(axis,row){
 const EARTH=6371008.8,RAD=Math.PI/180;
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const {line,anchors}=axis;
 const provisional=axis.mode==='provisional-registry';
 if(!Array.isArray(line)||line.length<2||!line.every(valid)||!Array.isArray(anchors)||anchors.length<2)throw Error('ไม่มีแนวกึ่งกลางพร้อมหลัก กม. ที่ตรวจแล้ว');
 const origin=line[0],scale=[EARTH*RAD*Math.cos(origin[1]*RAD),EARTH*RAD];
 const project=p=>p.map((v,i)=>(v-origin[i])*scale[i]), unproject=p=>p.map((v,i)=>v/scale[i]+origin[i]);
 const points=line.map(project), cum=[0];
 for(let i=1;i<points.length;i++)cum.push(cum[i-1]+distance(points[i-1],points[i]));
 if(!anchors.every((a,i)=>Number.isSafeInteger(a.km)&&Number.isInteger(a.index)&&a.index>=0&&a.index<points.length&&(!i||(a.km>anchors[i-1].km&&cum[a.index]>cum[anchors[i-1].index]))))throw Error('หลัก กม. ยังไม่ผ่านการตรวจลำดับ');
 if(provisional&&(axis.direction!=='ascending'||anchors.length!==2||anchors[0].index!==0||anchors[1].index!==points.length-1))throw Error('แนวทะเบียนนี้ยังใช้ประมาณตำแหน่งไม่ได้');
 if(!Number.isSafeInteger(row.start)||!Number.isSafeInteger(row.end)||row.start>=row.end||row.start<anchors[0].km||row.end>anchors.at(-1).km)throw Error('ช่วง กม. อยู่นอกหลักอ้างอิงที่ตรวจแล้ว');
 const along=km=>{
  const end=anchors.findIndex(a=>a.km>=km);
  if(anchors[end].km===km)return cum[anchors[end].index];
  const a=anchors[end-1],b=anchors[end];
  return cum[a.index]+(km-a.km)/(b.km-a.km)*(cum[b.index]-cum[a.index]);
 };
 const at=d=>{
  const i=cum.findIndex(x=>x>=d);
  if(cum[i]===d)return points[i];
  const ratio=(d-cum[i-1])/(cum[i]-cum[i-1]);
  return points[i].map((x,j)=>points[i-1][j]+(x-points[i-1][j])*ratio);
 };
 const from=along(row.start),to=along(row.end),defaults=[from,to].map(d=>unproject(at(d)));
 return {line,points,cum,project,unproject,from,to,defaults};
}

export function highwayLineMidpoint(lines) {
 const hit=highwayLineMidpointSegment(lines);
 return hit?highwayInterpolate(hit.a,hit.b,hit.fraction):null;
}

/** Project recorded ROW widths perpendicular to the centerline. Display only, not surveyed limits. */
export function highwayRowWidthBand(line, meters, side) {
 if (meters == null || meters === '' || !['left','right'].includes(side)) return null;
 const width=Number(meters), first=line[0], radius=6371008.8, rad=Math.PI/180;
 if (!first || line.length<2 || !Number.isFinite(width) || width<0) return null;
 const sx=radius*rad*Math.cos(first.lat*rad), sy=radius*rad;
 if (sx<=0) return null;
 const sign=side==='left'?1:-1;
 const edge=[];
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i];
  const x=(b.lon-a.lon)*sx,y=(b.lat-a.lat)*sy,d=Math.hypot(x,y);
  if (!d) continue;
  const lon=-sign*width*y/d/sx,lat=sign*width*x/d/sy;
  edge.push({lon:a.lon+lon,lat:a.lat+lat},{lon:b.lon+lon,lat:b.lat+lat});
 }
 if (edge.length<2) return null;
 return {width,edge,anchor:highwayLineMidpoint([edge]),ring:width>0?[...line,...edge.slice().reverse()]:null};
}

const ROW_DETAIL_ZOOM = 15;
const ROW_DENSE_ZOOM = 17;
const ROW_LABEL_INTERVAL_M = 100;
const ROW_LABEL_COARSE_STRIDE = 4;
const ROW_LABEL_OVERLAY_LIMIT = 240;

export function highwayRowLabelStations(lines) {
 const {edges,total}=highwayLineSegments(lines);
 if(!edges.length)return [];
 const interval=ROW_LABEL_INTERVAL_M;
 const last=Math.max(0,Math.ceil((total/2-interval/2)/interval)-1);
 let i=0,start=0;
 return Array.from({length:2*last+1},(_,index)=>{
  const n=index-last,station=total/2+n*interval;
  while(i<edges.length-1&&station>start+edges[i].length)start+=edges[i++].length;
  return {...edges[i],n,fraction:(station-start)/edges[i].length};
 });
}

function highwayRowLabelOnBand(hit,edge) {
 const a=edge?.[2*hit.segment],b=edge?.[2*hit.segment+1];
 if(!a||!b)return null;
 // Nudge vertices by at most one metre to avoid placing an anchor on a bevel.
 const nudge=Math.min(.5,1/hit.length);
 const fraction=hit.fraction<=0?nudge:hit.fraction>=1?1-nudge:hit.fraction;
 return highwayInterpolate(a,b,fraction);
}

export function highwayRowLabelAnchor(lines,width,side) {
 const hit=highwayLineMidpointSegment(lines);
 return hit?highwayRowLabelOnBand(hit,highwayRowWidthBand(hit.line,width/2,side)?.edge):null;
}

function highwayClearRowWidthLabels(handle) {
 for(const marker of handle.rowWidthMarkers?.values()??[])handle.map?.Overlays?.remove?.(marker);
 handle.rowWidthMarkers=new Map();
 handle.rowWidthLabels=[];
}

function highwaySyncRowWidthLabels(handle,zoom) {
 const active=handle.rowWidthMarkers, Marker=window.longdo?.Marker;
 if(!active||!Marker)return;
 const wanted=new Set();
 if(zoom>=ROW_DETAIL_ZOOM){
  const box=handle.map.bound?.();
  const valid=box&&[box.minLon,box.minLat,box.maxLon,box.maxLat].every(Number.isFinite);
  const dx=valid?(box.maxLon-box.minLon)*.1:0,dy=valid?(box.maxLat-box.minLat)*.1:0;
  for(const label of handle.rowWidthLabels){
   if(zoom<ROW_DENSE_ZOOM&&label.n%ROW_LABEL_COARSE_STRIDE!==0)continue;
   const {lon,lat}=label.anchor;
   if(valid&&(lon<box.minLon-dx||lon>box.maxLon+dx||lat<box.minLat-dy||lat>box.maxLat+dy))continue;
   wanted.add(label);
   if(wanted.size===ROW_LABEL_OVERLAY_LIMIT)break;
  }
 }
 for(const [label,marker] of active)if(!wanted.has(label)){
  handle.map.Overlays.remove(marker);active.delete(label);
 }
 for(const label of wanted)if(!active.has(label)){
  const marker=new Marker(label.anchor,{icon:{html:label.html,offset:{x:0,y:0}},clickable:false,weight:210});
  handle.map.Overlays.add(marker);active.set(label,marker);
 }
}
function highwayRenderRowWidths(longdo,handle,item,lines,selected) {
 const orientationKnown=item.rowAxisReverse===true||item.rowAxisReverse===false;
 if(!orientationKnown)return;
 const directed=lines.map(line=>item.rowAxisReverse===true?line.slice().reverse():line);
 const stations=highwayRowLabelStations(directed);
 const widths=[['left',item.rowWidthLeftM,'ซ้าย','#1d4f97','rgba(79,148,240,.30)'],
  ['right',item.rowWidthRightM,'ขวา','#664000','rgba(255,192,59,.32)']];
 const add=overlay=>{handle.map.Overlays.add(overlay);handle.overlays.push(overlay);};
 for(const [side,value,title,ink,fill] of widths){
  if(item.side&&item.side!=='both'&&item.side!==side)continue;
  const width=value==null||value===''?NaN:Number(value);
  if(!Number.isFinite(width)||width<=0)continue;
  if(longdo.Polygon)for(const line of directed){
   const band=highwayRowWidthBand(line,width,side);
   if(band?.ring)add(new longdo.Polygon(band.ring,{lineWidth:selected?2:1,lineColor:ink,fillColor:fill,clickable:false}));
  }
  if(!longdo.Marker)continue;
  const number=width.toLocaleString('th-TH',{maximumFractionDigits:3});
  const rowKey=String(item.id??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const halfEdges=new Map();
  for(const hit of stations){
   if(!halfEdges.has(hit.line))halfEdges.set(hit.line,highwayRowWidthBand(hit.line,width/2,side)?.edge??null);
   const anchor=highwayRowLabelOnBand(hit,halfEdges.get(hit.line));
   if(!anchor)continue;
   const html='<span class="hw-row-width-marker" data-hw-row-width-label="'+rowKey+'" data-hw-row-label-side="'+side+'" data-hw-row-station="'+hit.n+'"><span class="hw-row-side-width" data-hw-row-width="'+side+'" style="--hw-side-ink:'+ink+'">'+title+' '+number+' ม.</span></span>';
   handle.rowWidthLabels.push({anchor,n:hit.n,html,selected});
  }
 }
}

const HIGHWAY_LAYER_LABELS=new Set(['แผนที่','ดาวเทียม','จราจร','อื่นๆ','อื่น ๆ']);
function markHighwayLayerChoices(container) {
 const selector='button,[role="button"],a,span,div,label,summary';
 const mark=(node)=>{
  if(node.nodeType!==1)return;
  for(const candidate of [node,...node.querySelectorAll(selector)]){
   if(candidate.childElementCount===0&&HIGHWAY_LAYER_LABELS.has(candidate.textContent.trim())){
    candidate.dataset.pnLayerChoice='';
   }
  }
 };
 mark(container);
 if(typeof MutationObserver!=='function')return ()=>{};
 const observer=new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes)mark(node);
 });
 observer.observe(container,{childList:true,subtree:true});
 return ()=>observer.disconnect();
}

function highwayPaintMapLabels(handle) {
 const bounds = handle.container.getBoundingClientRect();
 if (!bounds.width || !bounds.height) return;
 const zoom = Number(handle.map?.zoom?.()) || handle.zoom;
 if(handle.layerMode==='row')highwaySyncRowWidthLabels(handle,zoom);
 const labels = [...handle.container.querySelectorAll('[data-hw-line-label]')];
 for (const node of labels) node.querySelector('small')?.toggleAttribute('hidden', zoom < 15);
 const placed = [];
 labels.sort((a,b) => Number(b.dataset.hwSelected) - Number(a.dataset.hwSelected));
 const sizes = labels.map(node => [node, node.getBoundingClientRect()]);
 for (const [node, box] of sizes) {
  const inside = box.width && box.height && box.right > bounds.left && box.left < bounds.right &&
   box.bottom > bounds.top && box.top < bounds.bottom;
  const collision = placed.some(other => box.right + 3 > other.left && box.left - 3 < other.right &&
   box.bottom + 3 > other.top && box.top - 3 < other.bottom);
  node.style.visibility = inside && !collision ? '' : 'hidden';
  if (inside && !collision) placed.push(box);
 }
}

function highwayQueueMapLabels(handle) {
 if (handle.destroyed || handle.labelFrame != null) return;
 handle.labelFrame = requestAnimationFrame(() => {
  handle.labelFrame = null;
  if (!handle.destroyed) highwayPaintMapLabels(handle);
 });
}

function highwayAddMapLabels(longdo, handle, candidates) {
 if (!longdo.Marker) return;
 const esc = text => String(text ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
 const mode = handle.layerMode;
 const view = handle.registryMapView;
 const entries = [];
 for (const {item, lines, color, isSelected} of candidates) {
  if (mode === 'pavement') {
   const {tambon, amphoe, province} = highwayPavementAdmin(item);
   const area=[tambon&&'ต.'+tambon,amphoe&&'อ.'+amphoe,province&&'จ.'+province].filter(Boolean);
   entries.push({lines,color,isSelected,first:area[0]||'',second:area.slice(1).join(' · ')});
  } else if (mode !== 'row') {
   const first = view === 'sections' ? (item.sectionName || item.sectionCode) : item.routeCode;
   entries.push({lines, color, isSelected, first});
  }
 }
 for (const {lines, color, first, second, isSelected} of entries) {
  const center = first && highwayLineMidpoint(lines);
  if (!center) continue;
  const bg = /^#[\da-f]{3,8}$/i.test(color) ? color : '#183b3a';
  const hideSecond = (Number(handle.map.zoom?.()) || handle.zoom) < 15 ? ' hidden' : '';
  const html = `<span data-hw-line-label data-hw-selected="${+isSelected}" aria-hidden="true" style="box-sizing:border-box;display:block;transform:translate(-50%,-50%);pointer-events:none;width:max-content;max-width:185px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;border:1px solid white;border-radius:7px;padding:2px 6px;color:#fff;background:${bg};box-shadow:0 1px 4px #0005;font:600 12px/1.25 system-ui,sans-serif">${esc(first)}${second ? `<small${hideSecond} style="font-size:10px"><br>${esc(second)}</small>` : ''}</span>`;
  const marker = new longdo.Marker(center, {icon:{html, offset:{x:0,y:0}}, clickable:false, weight:isSelected ? 205 : 204});
  handle.map.Overlays.add(marker);
  handle.overlays.push(marker);
 }
 highwayQueueMapLabels(handle);
}

function highwayDockStreetView(container) {
 const pane=container.closest('.hw-map-pane');
 const button=pane?.querySelector('[data-hw-street-view]');
 const home=button?.parentElement;
 const controls=container.querySelector('.maplibregl-ctrl-top-left');
 if(!button||!home||!controls)return;
 const group=document.createElement('div');
 group.className='maplibregl-ctrl maplibregl-ctrl-group hw-street-map-control';
 const terrain=[...controls.querySelectorAll('button,[title],[aria-label]')].find(el=>
  /terrain|ภูมิประเทศ/i.test(String(el.className)+' '+(el.title??'')+' '+(el.getAttribute('aria-label')??'')));
 const terrainGroup=terrain?.closest('.maplibregl-ctrl');
 button.classList.remove('btn');
 group.append(button);
 if(terrainGroup?.parentElement===controls)terrainGroup.after(group);
 else controls.append(group);
 return ()=>{
  button.classList.add('btn');
  if(home.isConnected)home.prepend(button);
  group.remove();
 };
}

export function mountHighwayMap(container, options = {}) {
 if (!container) return null;
 const {
  apiKey = '',
  center = { lon: 101.2508, lat: 6.8691 },
  zoom = 10,
  layerMode = 'sections',
  features = [],
  selectedSectionId = null,
  onSelectSection = null,
  referencePanel = null,
  editorPanel = null,
  fallbackContainer = null,
  constructionOverlays = [],
  routeLineStyles = null,
  pavementSegmentColors = null,
  sectionColors = null,
  registryMapView = 'search'
 } = options;

 const handle = {
  container,
  fallbackContainer,
  referencePanel,
  editorPanel,
  map: null,
  ready: false,
  destroyed: false,
  offline: false,
  layerMode,
  overlays: [],
  constructionOverlays,
  constructionOutlineColor: '#111111',
  routeLineStyles,
  pavementSegmentColors,
  sectionColors,
  registryMapView,
  features: Array.isArray(features) ? features : [],
  selectedSectionId,
  onSelectSection,
  center,
  zoom
 };

 const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
 if (isOffline || !String(apiKey || '').trim()) {
  handle.offline = true;
  renderMapFallbackBox(
   fallbackContainer || container,
   LONGDO_FALLBACK_TEXT,
   isOffline ? 'ขณะนี้อยู่ในโหมดออฟไลน์ · ข้อมูลตารางและฟังก์ชันทะเบียนสายทางใช้งานได้ตามปกติ' : 'ยังไม่ได้ตั้งค่า Longdo Map API Key'
  );
  return handle;
 }

 if (fallbackContainer) {
  renderMapFallbackBox(fallbackContainer, 'กำลังโหลดแผนที่ Longdo Map…', 'ตารางข้อมูลด้านข้างพร้อมใช้งานทันที');
 }

 loadLongdoMapSdk(apiKey)
  .then(longdo => {
   if (handle.destroyed || !container.isConnected) return;
   const baseLayer = longdo.Layers?.NORMAL;
   const uiPreset = longdo.UiComponent?.MobileWithFullLayerSelector || longdo.UiComponent?.Mobile || longdo.UiComponent?.Full;
   container.innerHTML = '';
   const map = new longdo.Map({
    placeholder: container,
    layer: baseLayer ? [baseLayer] : undefined,
    ui: uiPreset
   });
   handle.map = map;
   map.Event?.bind?.('ready', () => {
    if (handle.destroyed) return;
    handle.ready = true;
    handle.clearStreetViewDock=highwayDockStreetView(container);
    const pane=container.closest('.hw-map-pane');
    const fullscreen=map.Ui?.Fullscreen;
    try {
     fullscreen?.visible?.(true);
     if(fullscreen?.visible?.()===true)pane?.setAttribute('data-hw-native-fullscreen','');
    } catch {}
    handle.syncReferencePreview = bindHighwayReferencePreview(handle, longdo);
    handle.syncReferenceEditor = bindHighwayReferenceEditor(handle, longdo);
    try {
     map.zoomRange?.({ min: 5, max: 20 });
     map.location?.({ lon: Number(handle.center?.lon) || 101.2508, lat: Number(handle.center?.lat) || 6.8691 }, true);
     map.zoom?.(Number(handle.zoom) || 10, true);
    } catch {}
    const labelEvents = ['Zoom','Location','Drop','Resize','Rotate','Pitch','Idle'].map(name => longdo.EventName?.[name] ?? name.toLowerCase());
    const unmarkLayerControls=markHighwayLayerChoices(container);
    const updateLabels=()=>highwayQueueMapLabels(handle);
    updateLabels();
    for (const event of labelEvents) map.Event?.bind?.(event, updateLabels);
    handle.clearLabelEvents = () => {
     unmarkLayerControls();
     for (const event of labelEvents) map.Event?.unbind?.(event, updateLabels);
     if (handle.labelFrame != null) cancelAnimationFrame(handle.labelFrame);
    };
    map.Event?.bind?.(longdo.EventName?.OverlayClick ?? 'overlayClick', ov => {
     const id = ov?._sectionId;
     if (id && typeof handle.onSelectSection === 'function') {
      handle.onSelectSection(id);
     }
    });
    updateHighwayMap(handle, {
     layerMode: handle.layerMode,
     features: handle.features,
     selectedSectionId: handle.selectedSectionId,
     onSelectSection: handle.onSelectSection
    });
    const chosen = handle.features.find(f => f.id === handle.selectedSectionId);
    if (chosen) zoomToHighwaySection(handle, chosen);
    else if (['routes','sections'].includes(handle.registryMapView)) {
     const coordinates = handle.features.flatMap(item => geojsonToLongdoLines(featureGeometryOf(item))
      .map(line => line.map(({lon, lat}) => [lon, lat])));
     if (coordinates.length) zoomToHighwaySection(handle, {hasGeometry:true, geometry:{type:'MultiLineString', coordinates}});
    }
   });
   if (typeof MutationObserver === 'function') {
    handle.themeObserver = new MutationObserver(() => {
     if (!handle.destroyed) updateHighwayMap(handle);
    });
    handle.themeObserver.observe(document.documentElement, {
     attributes: true,
     attributeFilter: ['data-ui-effective-mode', 'data-ui-theme']
    });
   }
  })
  .catch(() => {
   if (handle.destroyed) return;
   handle.offline = true;
   renderMapFallbackBox(
    fallbackContainer || container,
    LONGDO_FALLBACK_TEXT,
    'ไม่สามารถโหลด Longdo Map API ได้ในขณะนี้ · ใช้งานตารางและตัวกรองได้ต่อเนื่อง'
   );
  });

 return handle;
}

export function updateHighwayMap(handle, { layerMode, features, selectedSectionId, onSelectSection, constructionOutlineColor, constructionOverlays, routeLineStyles } = {}) {
 if (!handle || handle.destroyed) return;
 if (layerMode) handle.layerMode = layerMode;
 if (routeLineStyles !== undefined) handle.routeLineStyles = routeLineStyles;
 if (Array.isArray(constructionOverlays)) handle.constructionOverlays = constructionOverlays;
 if (typeof constructionOutlineColor === 'string' && /^#[0-9a-f]{6}$/i.test(constructionOutlineColor)) handle.constructionOutlineColor = constructionOutlineColor;
 if (Array.isArray(features)) handle.features = features;
 if (selectedSectionId !== undefined) handle.selectedSectionId = selectedSectionId;
 if (typeof onSelectSection === 'function') handle.onSelectSection = onSelectSection;

 const list = handle.features || [];
 const withGeom = list.filter(f => {
  const geom = featureGeometryOf(f);
  return Boolean(geom && geojsonToLongdoLines(geom).length);
 });
 const selected = list.find(f => f.id === handle.selectedSectionId) || null;
 const selectedHasGeom = Boolean(selected && geojsonToLongdoLines(featureGeometryOf(selected)).length);

 const fallbackTarget = handle.fallbackContainer || (!handle.map ? handle.container : null);
 if (handle.offline || !handle.map) {
  renderMapFallbackBox(
   fallbackTarget,
   LONGDO_FALLBACK_TEXT,
   selected && !selectedHasGeom
    ? `รายการ ${selected.routeCode || ''} / ${selected.sectionCode || ''} ยังไม่มีข้อมูลแนวเส้น GeoJSON`
    : `พบ ${list.length} รายการ (มีแนวเส้น ${withGeom.length} รายการ)`
  );
  return;
 }

 if (!handle.ready || typeof window === 'undefined' || !window.longdo) return;
 const longdo = window.longdo;
 handle.syncReferencePreview?.(selected);
 handle.syncReferenceEditor?.(selected);

 try {
  for (const ov of handle.overlays) {
   handle.map.Overlays?.remove?.(ov);
  }
 } catch {}
 handle.overlays = [];

 highwayClearRowWidthLabels(handle);
 const activeMode = handle.layerMode || 'sections';
 const labelCandidates = [];

 for (const item of withGeom) {
  const isSelected = item.id === handle.selectedSectionId;
  const stroke = resolveFeatureStroke(handle, { ...item, selected: isSelected });
  const sectionView = activeMode === 'sections' && handle.registryMapView === 'sections';
  const preview = activeMode === 'sections' && !sectionView ? handle.routeLineStyles?.get(String(item.routeId)) : null;
  const color = sectionView ? handle.sectionColors?.get(String(item.id)) ?? stroke.color : preview?.color ?? stroke.color;
  const lines = geojsonToLongdoLines(featureGeometryOf(item));
  if(activeMode==='row')highwayRenderRowWidths(longdo,handle,item,lines,isSelected);
  else labelCandidates.push({item, lines, color, isSelected});
  for (const pts of lines) {
   if (preview?.borderWidth) {
    const outline = new longdo.Polyline(pts, {lineWidth: preview.width + 2 * preview.borderWidth, lineColor: preview.borderColor, lineStyle: longdo.LineStyle?.Solid});
    outline._sectionId = item.id;
    handle.map.Overlays.add(outline);
    handle.overlays.push(outline);
   }
   if (isSelected && (activeMode !== 'sections' || sectionView)) {
    const halo = new longdo.Polyline(pts, {
     lineWidth: stroke.width + 5,
     lineColor: stroke.accentHex,
     lineStyle: longdo.LineStyle?.Solid
    });
    halo._sectionId = item.id;
    handle.map.Overlays.add(halo);
    handle.overlays.push(halo);
   }
   const poly = new longdo.Polyline(pts, {
    title: stroke.title,
    detail: stroke.detail,
    lineWidth: preview?.width ?? stroke.width,
    lineColor: color,
    lineStyle: longdo.LineStyle?.Solid
   });
   poly._sectionId = item.id;
   handle.map.Overlays.add(poly);
   handle.overlays.push(poly);
  }


 }

 if (activeMode === 'sections' && handle.constructionOverlays.length) {
  const visibleSectionIds = new Set(withGeom.map(feature => String(feature.id)));
  const constructionColor = resolveMapTokenColor(handle.container, '--warn', '#b45309');
  const groups = new Map();
  for (const work of handle.constructionOverlays) {
   if (!visibleSectionIds.has(work.referenceSectionId)) continue;
   const key = JSON.stringify([work.referenceSectionId, ...[work.kmStartLabel,work.kmEndLabel].sort()]);
   if (!groups.has(key)) groups.set(key, []);
   groups.get(key).push(work);
  }
  for (const works of groups.values()) {
   const work = works[0];
   const card = document.createElement('div');
   for (const item of works) {
    const summary = document.createElement('section');
    const contract = document.createElement('strong');
    contract.textContent = item.contract;
    summary.append(contract);
    for (const line of [
     item.title,
     `ทล. ${item.routeCode} ตอน ${item.sectionCode} · กม. ${item.kmStartLabel} ถึง ${item.kmEndLabel}`,
     `ปีงบประมาณ ${item.year} · ${item.fundingLabel}`
    ]) if (line) {
     const row = document.createElement('p');
     row.textContent = line;
     summary.append(row);
    }
    card.append(summary);
   }
   const label = document.createElement('span');
   label.textContent = works.length === 1 ? `พื้นที่ก่อสร้าง · ${work.contract}` : `พื้นที่ก่อสร้าง · ${works.length} สัญญา`;
   const lineParts = geojsonToLongdoLines(work.referenceGeom);
   const position = highwayLineMidpoint(lineParts);
   if (!position) continue;
   const popup = { title: label.innerHTML, detail: card.outerHTML };
   const add = overlay => {
    handle.map.Overlays.add(overlay);
    handle.overlays.push(overlay);
   };
   for (const pts of lineParts) {
    add(new longdo.Polyline(pts, {lineWidth: 11, lineColor: handle.constructionOutlineColor, lineStyle: longdo.LineStyle?.Solid, clickable: true, popup}));
    add(new longdo.Polyline(pts, {lineWidth: 7, lineColor: constructionColor, lineStyle: longdo.LineStyle?.Solid, clickable: true, popup}));
   }
   add(new longdo.Marker(position, {
    clickable: true, popup,
    icon: {html: highwayPinHtml('🚧', constructionColor, handle.constructionOutlineColor, 28), offset: {x: 0, y: 0}}
   }));
  }
 }

 if(activeMode==='row')handle.rowWidthLabels.sort((a,b)=>Number(b.selected)-Number(a.selected));
 highwayAddMapLabels(longdo, handle, labelCandidates);
 if (!withGeom.length) {
  renderMapFallbackBox(handle.fallbackContainer, LONGDO_FALLBACK_TEXT, 'รายการที่กรองในขณะนี้ยังไม่มีข้อมูลแนวเส้น GeoJSON');
 } else if (selected && !selectedHasGeom) {
  renderMapFallbackBox(
   handle.fallbackContainer,
   LONGDO_FALLBACK_TEXT,
   `รายการ ${selected.routeCode || ''} ตอน ${selected.sectionCode || ''} (${selected.sectionName || ''}) ยังไม่มีแนวเส้น GeoJSON`
  );
 } else {
  hideMapFallbackBox(handle.fallbackContainer);
 }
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
 handle.clearStreetViewDock?.();
 handle.container?.closest('.hw-map-pane')?.removeAttribute('data-hw-native-fullscreen');
 try {
  handle.clearReferencePreview?.();
  handle.clearReferenceEditor?.();
  handle.clearLabelEvents?.();
  highwayClearRowWidthLabels(handle);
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

