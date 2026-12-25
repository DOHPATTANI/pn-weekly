// Page module: /highways (/pn-weekly/highways)
// Phase 1 Highway Registry: Search & Summary (Split Table + Longdo Map), Routes, Control Sections, Audit Drawer.

function hwEsc(value) {
 return typeof esc === 'function'
  ? esc(value)
  : String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function hwMapEdgeButton(pane,collapsed,miniIcon){
 const label=collapsed?'แสดงแผนที่':'ซ่อนแผนที่';
 return `<button type="button" class="btn hw-map-edge" data-hw-map-collapse aria-controls="${pane}" aria-expanded="${!collapsed}" aria-label="${label}" title="${label}">${miniIcon('next')}</button>`;
}
function hwMapUtilities(){
 const svg=path=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
 return `<div class="hw-map-utilities" role="group" aria-label="เครื่องมือแผนที่"><button type="button" class="btn" data-hw-street-view aria-label="Google Street View" title="Google Street View">${svg('<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/><circle cx="12" cy="8.5" r="2.2"/><path d="M7.6 17v-1.1a4.4 3.5 0 0 1 8.8 0V17"/>')}</button><button type="button" class="btn" data-hw-map-expand aria-pressed="false" aria-label="ขยายแผนที่" title="ขยายแผนที่">${svg('<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>')}</button></div>`;
}

// Preview controls are visible but have no action selector or request handler.

function hwDirectionLabel(dir) {
 const d = String(dir || 'unconfirmed').toLowerCase();
 if (d === 'ascending') return 'กม. เพิ่มขึ้นตามแนว';
 if (d === 'reversed') return 'กม. ย้อนทิศ';
 return 'รอยืนยันทิศ กม.';
}

function hwFormatAuditTime(iso) {
 if (!iso) return '–';
 try {
  return new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
 } catch {
  return String(iso);
 }
}

function hwAuditActionLabel(action) {
 const a = String(action || '').toLowerCase();
 if(a==='direction_line_update')return 'แก้แนวเส้น';
 if(a==='update_depot')return 'เปลี่ยนหมวดทางหลวง';
 if(a.startsWith('import_'))return a.endsWith('_create')?'นำเข้าใหม่':'แก้ไขจากการนำเข้า';
 if (a.includes('create') || a.includes('insert') || a === 'new') return 'เพิ่มข้อมูล';
 if (a.includes('deactivate') || a.includes('disable')) return 'ปิดใช้งาน';
 if (a.includes('reactivate') || a.includes('enable')) return 'เปิดใช้งานอีกครั้ง';
 if (a.includes('update') || a.includes('upsert')) return 'แก้ไขข้อมูล';
 return a.includes('delete')?'ลบข้อมูล':'เปลี่ยนแปลง';
}

function hwNormalizeRouteRow(r, sectionCountByRoute) {
 const id = r.id;
 const networkOwnerCode = r.networkOwnerCode ?? r.network_owner_code ?? 'DOH';
 const routeCode = r.routeCode ?? r.route_code ?? '';
 const officialName = r.officialName ?? r.official_name ?? '';
 const highwayClass = r.highwayClass ?? r.highway_class ?? 'ทางหลวงแผ่นดิน';
 const isActive = r.isActive ?? r.is_active ?? true;
 const sourceSystem = r.sourceSystem ?? r.source_system ?? 'manual';
 const sectionCount = r.sectionCount ?? sectionCountByRoute.get(id) ?? 0;
 return { ...r, id, networkOwnerCode, routeCode, officialName, highwayClass, isActive, sourceSystem, sectionCount };
}

const hwRouteColumns = [
 ['routeCode', 'รหัสสายทาง'],
 ['officialName', 'ชื่อสายทางทางการ'],
 ['sectionCount', 'จำนวนตอนควบคุม'],
 ['status', 'สถานะ']
];
const hwRouteCollator = new Intl.Collator('th', { numeric: true, sensitivity: 'base' });

function hwSortRoutes(routes, sort) {
 const key = sort?.key;
 if (!hwRouteColumns.some(([column]) => column === key)) return routes;
 const direction = sort.direction === 'descending' ? -1 : 1;
 const value = route => key === 'status' ? Number(!route.isActive) : route[key];
 return [...routes].sort((a, b) => {
  const left = value(a), right = value(b);
  const missing = item => item == null || item === '' || (key === 'sectionCount' && !Number.isFinite(Number(item)));
  if (missing(left) || missing(right)) return Number(missing(left)) - Number(missing(right));
  return direction * (key === 'sectionCount' || key === 'status'
   ? Number(left) - Number(right)
   : hwRouteCollator.compare(left, right));
 });
}

const hwSectionColumns = [
 ['routeCode', 'ทางหลวงหมายเลข'], ['sectionCode', 'ตอนควบคุม'], ['sectionName', 'ชื่อตอน'],
 ['kmStartM', 'ช่วง กม.'], ['lengthKm', 'ระยะทางรวม (กม.)'], ['twoLaneKm', 'ระยะทางต่อ 2 ช่องจราจร (กม.)'],
 ['depotName', 'หมวดทางหลวงที่รับผิดชอบ']
];
function hwSortSectionTable(sections, sort, distances, depotName) {
 const key=sort?.key;
 if(!hwSectionColumns.some(([column])=>column===key))return sections;
 const numeric=['kmStartM','lengthKm','twoLaneKm'].includes(key), sign=sort.direction==='descending'?-1:1;
 const value=section=>{
  if(key==='depotName')return depotName(section);
  if(key==='twoLaneKm')return distances.get(section.id)?.km;
  if(key==='lengthKm'&&(section.kmStartM==null||section.kmEndM==null||section.kmEndM<section.kmStartM))return null;
  return section[key];
 };
 const sortable=item=>item!==null&&item!==undefined&&String(item).trim()!==''&&(!numeric||Number.isFinite(Number(item)));
 return sections.map(section=>({section,value:value(section)})).sort((a,b)=>{
  const left=sortable(a.value),right=sortable(b.value);
  if(!left||!right)return Number(right)-Number(left);
  return sign*(numeric?Number(a.value)-Number(b.value):hwRouteCollator.compare(a.value,b.value));
 }).map(item=>item.section);
}

const hwPavementSortKeys=['routeSection','kmStartM','laneTotal','laneSurfaces','area'];
const hwRowColumns=[['routeSection','สายทาง / ตอน'],['totalRowWidthM','ความกว้างเขตทางทั้งหมด'],['kmStartM','ช่วง กม. (ระยะทาง)']];
function hwSortLedgerTable(segments,sort,keys,value){
 const key=sort?.key;if(!keys.includes(key))return segments;
 const numeric=['kmStartM','laneTotal','totalRowWidthM'].includes(key),sign=sort.direction==='descending'?-1:1;
 const exists=v=>v!=null&&String(v).trim()!==''&&(!numeric||Number.isFinite(Number(v)));
 const compare=(a,b)=>!exists(a)||!exists(b)?Number(exists(b))-Number(exists(a)):
  sign*(numeric?Number(a)-Number(b):hwRouteCollator.compare(a,b));
 const tuple=key==='routeSection'||key==='area';
 const read=seg=>key==='routeSection'?[seg.routeCode,seg.sectionCode]:value(seg,key);
 return segments.map(seg=>({seg,key:read(seg)})).sort((a,b)=>{
  if(!tuple)return compare(a.key,b.key);
  for(let i=0;i<a.key.length;i++){
   const delta=compare(a.key[i],b.key[i]);if(delta)return delta;
  }
  return 0;
 }).map(row=>row.seg);
}
function hwLedgerSortHeader(key,label,sort,numeric=false){
 const direction=sort?.key===key?sort.direction:'none';
 return `<th scope="col" aria-label="${label}" data-pn-sort-column="${key}" aria-sort="${direction}"${numeric?' class="num"':''}><button type="button" class="sort-head" data-pn-column-sort="${key}" aria-label="เรียงตาม${label}">${label}<span class="sort-direction" aria-hidden="true"></span></button></th>`;
}

function hwNormalizeSectionRow(s, routeById) {
 const routeId = s.routeId ?? s.route_id ?? '';
 const route = routeById.get(routeId);
 const routeCode = s.routeCode ?? s.route_code ?? route?.routeCode ?? '';
 const networkOwnerCode = s.networkOwnerCode ?? s.network_owner_code ?? route?.networkOwnerCode ?? 'DOH';
 const sectionCode = s.sectionCode ?? s.section_code ?? '';
 const sectionName = s.sectionName ?? s.section_name ?? '';
 const originName = s.originName ?? s.origin_name ?? '';
 const destinationName = s.destinationName ?? s.destination_name ?? '';
 const kmStartM = s.kmStartM ?? s.km_start_m ?? null;
 const kmEndM = s.kmEndM ?? s.km_end_m ?? null;
 const fmtKm = typeof formatKmPlusFromMetres === 'function' ? formatKmPlusFromMetres : (m => (m == null ? '–' : String(m)));
 const kmStartLabel = s.kmStartLabel ?? fmtKm(kmStartM);
 const kmEndLabel = s.kmEndLabel ?? fmtKm(kmEndM);
 const lengthKm = s.lengthKm ?? (Number.isFinite(Number(kmStartM)) && Number.isFinite(Number(kmEndM)) ? ((Number(kmEndM) - Number(kmStartM)) / 1000).toFixed(3) : '–');
 const bureauCode = s.bureauCode ?? s.bureau_code ?? '';
 const districtCode = s.districtCode ?? s.district_code ?? '';
 const subdistrictCode = s.subdistrictCode ?? s.subdistrict_code ?? '';
 const provinceName = s.provinceName ?? s.province_name ?? 'ปัตตานี';
 const amphoeName = s.amphoeName ?? s.amphoe_name ?? '';
 const tambonName = s.tambonName ?? s.tambon_name ?? '';
 const referenceGeom = s.referenceGeom ?? s.reference_geom ?? null;
 const hasGeometry = s.hasGeometry ?? Boolean(referenceGeom);
 const kmDirectionStatus = s.kmDirectionStatus ?? s.km_direction_status ?? 'unconfirmed';
 const geometryRevision = s.geometryRevision ?? s.geometry_revision ?? 1;
 const isActive = s.isActive ?? s.is_active ?? true;
 const sourceSystem = s.sourceSystem ?? s.source_system ?? 'manual';
 return {
  ...s,
  routeId,
  routeCode,
  networkOwnerCode,
  sectionCode,
  sectionName,
  originName,
  destinationName,
  kmStartM,
  kmEndM,
  kmStartLabel,
  kmEndLabel,
  lengthKm,
  bureauCode,
  districtCode,
  subdistrictCode,
  provinceName,
  amphoeName,
  tambonName,
  referenceGeom,
  hasGeometry,
  kmDirectionStatus,
  geometryRevision,
  isActive,
  sourceSystem
 };
}

const HW_AUDIT_LABELS={
 route_code:'หมายเลขทางหลวง',official_name:'ชื่อสายทาง',highway_class:'ประเภททางหลวง',section_code:'ตอนควบคุม',
 section_name:'ชื่อตอน',origin_name:'ชื่อจุดต้น',destination_name:'ชื่อจุดปลาย',km_start_m:'กม. ต้น',km_end_m:'กม. ปลาย',
 is_active:'สถานะ',province_name:'จังหวัด',amphoe_name:'อำเภอ',tambon_name:'ตำบล',depot_id:'รหัสหมวดทางหลวง',
 depot_name:'หมวดทางหลวง',depot_code:'รหัสหมวดทางหลวง',geometry_revision:'รุ่นแนวเส้น',km_direction_status:'ทิศหลัก กม.',
 lane:'ช่องจราจร',side:'ฝั่งทาง',surface_type:'ชนิดผิวทาง',width_m:'ความกว้าง (ม.)',distance_km:'ระยะทาง (กม.)',
 row_width_m:'ความกว้างเขตทางรวม (ม.)',row_width_left_m:'ความกว้างซ้าย (ม.)',row_width_right_m:'ความกว้างขวา (ม.)',
 lanes_total:'จำนวนเลนรวม',lanes_left:'จำนวนเลนซ้าย',lanes_right:'จำนวนเลนขวา',road_type:'ประเภททาง',road_form:'ลักษณะทาง',
 median_type:'ชนิดเกาะกลาง',median_width_m:'ความกว้างเกาะกลาง (ม.)',mission:'ภารกิจทาง',eq:'EQ',lane_detail_summary:'รายละเอียดชนิดผิวทางและไหล่ทางแต่ละเลน',eq1:'EQ 1',eq2:'EQ 2',
 point_count:'จำนวนจุดบนแนว',point_start:'พิกัดต้นแนว',point_end:'พิกัดปลายแนว'
};
function hwRenderAuditDiff(beforeDoc,afterDoc,action){
 const canonical=doc=>Object.fromEntries(Object.entries(doc||{}).map(([k,v])=>[k.replace(/[A-Z]/g,ch=>'_'+ch.toLowerCase()),v]));
 const before=canonical(beforeDoc),after=canonical(afterDoc);
 const keys=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>HW_AUDIT_LABELS[k]&&JSON.stringify(before[k]??null)!==JSON.stringify(after[k]??null));
 const value=(k,v)=>{
  if(v==null||v==='')return 'ไม่ระบุ';
  if(k==='is_active')return v?'ใช้งาน':'ปิดใช้งาน';
  if(k==='side')return hwSideLabel(v);
  if((k==='km_start_m'||k==='km_end_m')&&Number.isFinite(Number(v))){
   const n=Number(v);return Math.floor(n/1000)+'+'+String(Math.floor(n%1000)).padStart(3,'0')+(n%1?String((n%1).toFixed(2)).slice(1):'');
  }
  if(['point_start','point_end'].includes(k)&&Array.isArray(v)&&v.length===2)return v.slice().reverse().map(Number).map(n=>n.toFixed(8)).join(', ');
  return typeof v==='object'?'มีข้อมูลประกอบ':String(v);
 };
 const context=action==='direction_line_update'&&(after.side||after.section_code)?'<p class="sub">'+hwEsc([after.section_code,after.side?hwSideLabel(after.side):null].filter(Boolean).join(' · '))+'</p>':'';
 if(!keys.length)return context+'<p class="sub">บันทึกเหตุการณ์นี้ไม่มีค่าเดิมและค่าใหม่ระดับช่อง</p>';
 return context+`<dl class="hw-audit-diff">${keys.map(k=>`<div><dt>${hwEsc(HW_AUDIT_LABELS[k])}</dt><dd><span>เดิม: ${hwEsc(beforeDoc==null?'ไม่มีข้อมูลก่อนหน้า':value(k,before[k]))}</span><strong>ใหม่: ${hwEsc(value(k,after[k]))}</strong></dd></div>`).join('')}</dl>`;
}

function hwSideLabel(side) {
 const s = String(side || 'both').toLowerCase();
 if (s === 'left') return 'ซ้ายทาง';
 if (s === 'right') return 'ขวาทาง';
 return 'ทั้งสองฝั่ง';
}

function hwIssueLabel(code) {
 const raw = String(code || '');
 const [head, ...rest] = raw.split(':');
 const detail = rest.join(':');
 const dict = {
  missing_required_field: `ไม่พบคอลัมน์บังคับ "${detail}"`,
  ambiguous_mapping: `พบหลายคอลัมน์ตรงกับ "${detail}"`,
  unmapped_column: `คอลัมน์ไม่ได้ถูกจับคู่: "${detail}"`,
  missing_mapped_field: `ไม่พบคอลัมน์ที่กำหนดเองสำหรับ "${detail}"`,
  empty_file: 'ไฟล์ว่างหรือไม่มีแถวข้อมูล',
  unterminated_quote: 'เครื่องหมายคำพูด CSV ปิดไม่ครบ',
  no_features: 'ไม่พบ feature ในไฟล์ XML/GML',
  too_many_features: `จำนวนรายการเกินขีดจำกัด (${detail})`,
  xml_dtd_not_allowed: 'ไม่อนุญาต XML DTD/ENTITY เพื่อความปลอดภัย',
  unsupported_crs: `ไม่รองรับระบบพิกัด ${detail} (ต้องใช้ WGS84 EPSG:4326 / CRS84)`,
  axis_order_swapped: 'สลับแกนพิกัด lat,lon → lon,lat จากสเปก URN EPSG:4326 อัตโนมัติ',
  coordinates_swapped_suspected: 'พิกัดอาจสลับแกน [lat, lon] — กรุณาตรวจลำดับ [lon, lat]',
  geometry_outside_thailand: 'พิกัดอยู่นอกขอบเขตประเทศไทย',
  geometry_projected_or_out_of_range: 'พิกัดเป็นระบบเมตร/UTM หรืออยู่นอกช่วงที่รองรับ',
  geometry_missing: 'ไม่มีข้อมูลพิกัดแนวเส้น (นำเข้าแบบไม่มีแนวเส้นได้)',
  geometry_invalid_json: 'รูปแบบ JSON ของแนวเส้นไม่ถูกต้อง',
  geometry_unsupported_type: 'รองรับเฉพาะ LineString / MultiLineString',
  route_code_blank: 'ว่าง: หมายเลขทางหลวง',
  section_code_blank: 'ว่าง: รหัสตอนควบคุม',
  section_name_blank: 'ว่าง: ชื่อตอนควบคุม',
  km_start_blank: 'ว่าง: กม. เริ่มต้น',
  km_start_invalid: 'รูปแบบ กม. เริ่มต้นไม่ถูกต้อง (ใช้ 0+000)',
  km_end_blank: 'ว่าง: กม. สิ้นสุด',
  km_end_invalid: 'รูปแบบ กม. สิ้นสุดไม่ถูกต้อง (ใช้ 0+000)',
  km_range_invalid: 'กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น',
  section_unmatched: 'ไม่พบตอนควบคุมในทะเบียนทางหลวง (เลือก "ตอนควบคุมเป้าหมาย" หากไฟล์ไม่มีคอลัมน์สายทาง/ตอน)',
  section_inactive: 'ตอนควบคุมถูกปิดใช้งานอยู่',
  section_ambiguous: 'พบตอนควบคุมตรงกันมากกว่า 1 รายการ',
  km_outside_section_bounds: 'ช่วง กม. อยู่นอกขอบเขตตอนควบคุม',
  side_invalid: 'ค่าฝั่งทางไม่ถูกต้อง (ใช้ left / right / both)',
  width_invalid: 'ความกว้างผิวทางต้องเป็นตัวเลข >= 0',
  median_width_invalid: 'ความกว้างเกาะกลางต้องเป็นตัวเลข >= 0',
  distance_km_invalid: 'ระยะทาง (กม.) ต้องเป็นตัวเลข >= 0',
  two_lane_distance_km_invalid: 'ระยะทางต่อ 2 ช่องจราจร (กม.) ต้องเป็นตัวเลข >= 0',
  lanes_total_invalid: 'จำนวนช่องจราจรรวมต้องเป็นตัวเลข >= 0',
  lanes_left_invalid: 'จำนวนช่องจราจรซ้ายต้องเป็นตัวเลข >= 0',
  lanes_right_invalid: 'จำนวนช่องจราจรขวาต้องเป็นตัวเลข >= 0',
  row_csv_split_side: 'พบไฟล์เขตทางแยกฝั่ง กรุณารวมความกว้างซ้ายและขวาเป็นแถวเดียวก่อนนำเข้า',
  row_csv_legacy_legal: 'ไฟล์มีเอกสารอ้างอิงเดิม กรุณาเก็บไฟล์ต้นฉบับและนำคอลัมน์นี้ออกก่อนนำเข้า',
  row_csv_distance_conflict: 'ระยะทางไม่ตรงกับช่วง กม. กรุณาตรวจข้อมูลในไฟล์',
  row_csv_total_conflict: 'ความกว้างรวมไม่ตรงกับผลรวมซ้ายและขวา',
  row_width_invalid: 'ความกว้างเขตทางต้องเป็นตัวเลข >= 0',
  row_width_left_invalid: 'ความกว้างเขตทางซ้ายต้องเป็นตัวเลข >= 0',
  row_width_right_invalid: 'ความกว้างเขตทางขวาต้องเป็นตัวเลข >= 0',
  duplicate_row: `ซ้ำกับแถวที่ ${detail} ในไฟล์เดียวกัน`,
  intra_batch_overlap: 'ช่วง กม. ทับซ้อนกับแถวอื่นในชุดเดียวกัน',
  existing_overlap: 'ช่วง กม. ทับซ้อนกับข้อมูลเดิมที่ใช้งานอยู่',
  zip_invalid_format: 'ไฟล์ .zip ไม่ถูกต้องหรือเสียหาย',
  zip_invalid_input: 'ไม่สามารถอ่านข้อมูลไบนารีของไฟล์ .zip ได้',
  zip_inflate_failed: `ไม่สามารถแตกไฟล์บีบอัดใน .zip (${detail})`,
  zip_unsupported_compression: `ไม่รองรับรูปแบบการบีบอัดใน .zip (${detail})`,
  missing_shp_file: 'ไม่พบไฟล์ .shp ภายในไฟล์ .zip',
  missing_dbf_file: 'ไม่พบไฟล์ .dbf ภายในไฟล์ .zip',
  missing_prj_file: 'ไม่พบไฟล์ .prj ใน .zip (ถือว่าใช้ระบบพิกัด WGS84)',
  dbf_shp_count_mismatch: `จำนวนแถวใน .dbf และ .shp ไม่ตรงกัน (${detail})`,
  missing_shapefile_geometry: `ไม่พบแนวเส้น Shapefile สำหรับตอน ${detail}`,
  shapefile_only_section: `พบตอนใน Shapefile ที่ไม่มีใน Roadnet CSV (${detail})`,
  route_official_name_fallback: `ใช้ชื่อสายทางอ้างอิงเริ่มต้นสำหรับ ทล.${detail}`,
  duplicate_csv_section: `พบตอนซ้ำใน CSV (${detail})`,
  duplicate_shp_section: `พบตอนซ้ำใน Shapefile (${detail})`
 };
 const text = dict[head] || raw;
 return detail && !dict[head]?.includes(detail) ? `${text} (${raw})` : `${text} [${raw}]`;
}

function hwBatchStatusMeta(status) {
 const s = String(status || '').toLowerCase();
 if (s === 'committed') return { cls: '', label: 'ยืนยันนำเข้าแล้ว (committed)' };
 if (s === 'discarded') return { cls: 'danger', label: 'ยกเลิกแล้ว (discarded)' };
 return { cls: 'warn', label: 'รอตรวจสอบ/ยืนยัน (staged)' };
}

export const createHighwayRowDetail = getBindings => (row, group) => {
 const {esc,pnRowChainage}=getBindings();
 const meters=value=>value==null?'ยังไม่ระบุ':value+' ม.';
 const length=row.kmStartM!=null&&row.kmEndM>row.kmStartM?pnRowChainage.distanceKm(row.lengthM)+' กม. · '+meters(row.lengthM):'ยังไม่ระบุ';
 const total=row.rowWidthLeftM!=null&&row.rowWidthRightM!=null?row.totalRowWidthM:row.rowWidthM;
 const geometry=row.geometrySource==='registry-estimate'?'แนวอ้างอิงจากทะเบียน (ประมาณ)':row.geometrySource==='registry'?'แนวทะเบียนทางหลวง':row.hasGeometry?'มีแนวเส้น':'ยังไม่ระบุ';
 return `<header class="record-overview"><h3 class="record-title">ทล. ${esc(row.routeCode)} · ตอน ${esc(row.sectionCode)}</h3><p>${esc(row.sectionName||'ยังไม่ระบุ')}</p><div class="record-state"><span class="pill">${esc(row.sideLabel)}</span>${row.isReadOnlySample?'<span class="pill">ตัวอย่าง</span>':''}</div></header><div class="record-sections pn-grouped-detail">
 ${group('ช่วงเขตทาง',[['กม. เริ่มต้น',row.kmStartLabel],['กม. สิ้นสุด',row.kmEndLabel],['ระยะทาง',length]])}
 ${group('ความกว้างเขตทาง',[['ซ้ายทาง',meters(row.rowWidthLeftM)],['ขวาทาง',meters(row.rowWidthRightM)],['ความกว้างรวม',total==null?'ยังไม่ระบุ':'ประมาณ '+meters(total)]])}
 ${group('เอกสารอ้างอิง',[['เอกสารอ้างอิง',row.legalReference||'ยังไม่ระบุ']])}
 ${group('แนวเส้น',[['สถานะแนวเส้น',geometry],...(row.sourceStatus?[['สถานะข้อมูล',row.sourceStatus]]:[])])}
 </div>`;
};
export const createHighwayPage = getBindings => ctx => {
  const { PN_PAVEMENT_FORM_ENABLED,
    canManageHighwayRoadManager, esc, formatControlSectionOption, formatKmPlusFromMetres, pnRowChainage, pavementTablePresentation,
    highwayPavementDisplayColors, highwayRouteDisplayStyles, highwaySectionDisplayColors, selectHighwayWorkspaceViewModel,
    renderIconAction, renderPnStatusBadge, selectPavementViewModel, selectRowViewModel, viewToPath, visibleHighwayLineStyles, selectControlSectionTwoLaneDistance
  } = getBindings();
 const {
  renderPnMetricCard, pnMetricHeading, state, highwayState, header, miniIcon, tableSize
 } = ctx;

 const hs = highwayState || {
  tab: 'search',
  mobilePane: 'table',
  loading: false,
  error: '',
  isSyntheticFallback: true,
  registryData: null,
  pavementSegments: [],
  rowSegments: [],
  filters: { query: '', kmFrom: '', kmTo: '', statusFilter: 'active', routeId: '' },
  pavementFilters: { sectionId: '', surfaceType: '', query: '' },
  rowFilters: { sectionId: '', side: '', widthMin: '', widthMax: '', query: '' },
  selectedSectionId: '',
  selectedRouteId: '',
  selectedPavementId: '',
  selectedRowId: '',
  searchPage: 1,
  routesPage: 1,
  sectionsPage: 1,
  pavementPage: 1,
  rowPage: 1,
  importState: {
   kind: 'pavement_xml',
   defaultSide: 'both',
   sourceDatasetVersion: '',
   fileName: '',
   fileSha256: '',
   rawText: '',
   mappingOverrides: {},
   parsed: null,
   normalizedRows: [],
   summary: null,
   previewFilter: 'all',
   activeBatch: null,
   activeBatchRows: [],
   batches: [],
   busy: false,
   error: ''
  },
  auditDrawer: { open: false, entityKind: 'all', entityId: '', title: '' }
 };

 const vm = typeof selectHighwayWorkspaceViewModel === 'function'
  ? selectHighwayWorkspaceViewModel({
     state,
     registryData: hs.registryData,
     filters:{...hs.filters,depotId:({search:hs.searchDepotId,routes:hs.routesDepotId,sections:hs.sectionDepotId})[hs.tab],routeDepotActiveOnly:hs.tab==='routes',sectionArea:hs.tab==='sections'?hs.sectionArea:{}},
     sectionAreaRows:hs.deferredPavementStatus&&hs.deferredPavementStatus!=='ready'?[]:hs.pavementSegments,
     selectedSectionId: hs.selectedSectionId,
     selectedRouteId: hs.selectedRouteId,
     config: state?.settings?.highwayConfig,
     isSyntheticFallback: hs.isSyntheticFallback
    })
  : {
     config: { defaultProvince: 'ปัตตานี', pageSize: 25, features: {} },
     isSyntheticFallback: Boolean(hs.isSyntheticFallback),
     summaryMetrics: [],
     routeOptions: [],
     filteredRoutes: [],
     filteredSections: [],
     selectedSection: null,
     selectedRoute: null,
     mapFeatures: [],
     auditRows: []
    };

 const pavVm = typeof selectPavementViewModel === 'function'
  ? selectPavementViewModel({
     registryData: hs.registryData,
     pavementSegments: hs.pavementSegments || [],
     filters: hs.pavementFilters,
     selectedSegmentId: hs.selectedPavementId,
     config: state?.settings?.highwayConfig
    })
  : {
     sectionOptions: [],
     surfaceOptions: [],
     summaryMetrics: [],
     surfaceCounts: { ac: 0, conc: 0, dst: 0, other: 0 },
     filteredSegments: [],
     selectedSegment: null,
     mapFeatures: []
    };

 const deferredRowStatus=hs.deferredRowStatus;
 const hasCurrentRow=deferredRowStatus==null||deferredRowStatus==='ready';
 const rowVm = typeof selectRowViewModel === 'function'
  ? selectRowViewModel({
     registryData: hs.registryData,
     rowSegments: hasCurrentRow||deferredRowStatus==='cached' ? (hs.rowSegments || []) : [],
     filters: hs.rowFilters,
     selectedSegmentId: hs.selectedRowId,
     config: state?.settings?.highwayConfig
    })
  : {
     sectionOptions: [],
     summaryMetrics: [],
     filteredSegments: [],
     selectedSegment: null,
     mapFeatures: []
    };

 const depotRegistry = hs.registryData?.depot_assignment_v1 === true ? hs.registryData : null;
 const depotOptions = (Array.isArray(depotRegistry?.depots) ? depotRegistry.depots : [])
  .filter(depot => depot?.id && depot.name)
  .sort((a, b) => String(a.name).localeCompare(String(b.name), 'th'));
 const depotFilter = (id, value) => !depotRegistry ? '' : `
  <label class="field">หมวดทางหลวง
   <select id="${id}">
    <option value="">ทุกหมวดทางหลวง</option>
    ${depotOptions.map(depot => `<option value="${hwEsc(depot.id)}" ${String(value ?? '') === String(depot.id) ? 'selected' : ''}>${hwEsc(depot.name)}</option>`).join('')}
    <option value="unassigned" ${value === 'unassigned' ? 'selected' : ''}>ยังไม่ระบุหมวด</option>
   </select>
  </label>`;

 const optionFilter=(id,label,options=[],value='')=>options.length?`<label class="field">${hwEsc(label)}<select id="${id}"><option value="">${hwEsc(label)} (ทั้งหมด)</option>${options.map(v=>`<option value="${hwEsc(v)}" ${String(value??'')===String(v)?'selected':''}>${hwEsc(v)}</option>`).join('')}</select></label>`:'';
 const areaFilters=(prefix,options={},values={})=>optionFilter(prefix+'-province','จังหวัด',options.province,values.province)+optionFilter(prefix+'-amphoe','อำเภอ',options.amphoe,values.amphoe)+optionFilter(prefix+'-tambon','ตำบล',options.tambon,values.tambon);
 const cfg = vm.config || {};
 const pageSize = Math.max(5, tableSize?.("highways-"+(hs.tab||"search"),Number(cfg.pageSize)||25)??(Number(cfg.pageSize)||25));

 const rawRoutes = vm.filteredRoutes || [];
 const rawSections = vm.filteredSections || [];
 const sectionCountByRoute = new Map();
 for (const s of rawSections) {
  const rid = s.routeId ?? s.route_id ?? '';
  sectionCountByRoute.set(rid, (sectionCountByRoute.get(rid) || 0) + 1);
 }
 const routes = rawRoutes.map(r => hwNormalizeRouteRow(r, sectionCountByRoute));
 const routeById = new Map(routes.map(r => [r.id, r]));
 const sections = rawSections.map(s => hwNormalizeSectionRow(s, routeById));
 const selectedSection = vm.selectedSection ? hwNormalizeSectionRow(vm.selectedSection, routeById) : null;
 const mapFeatures = (vm.mapFeatures || sections).map(s => hwNormalizeSectionRow(s, routeById));
 const geomCount = mapFeatures.filter(s => s.hasGeometry).length;

 const searchPages = Math.max(1, Math.ceil(sections.length / pageSize));
 const searchPage = Math.max(1, Math.min(Number(hs.searchPage) || 1, searchPages));
 hs.searchPage = searchPage;
 const pagedSearchSections = sections.slice((searchPage - 1) * pageSize, searchPage * pageSize);
 const searchGroups = new Map();
 for (const item of pagedSearchSections) {
  const key = item.routeId;
  if (!searchGroups.has(key)) searchGroups.set(key, []);
  searchGroups.get(key).push(item);
 }


 const routesPages = Math.max(1, Math.ceil(routes.length / pageSize));
 const routesPage = Math.max(1, Math.min(Number(hs.routesPage) || 1, routesPages));
 hs.routesPage = routesPage;
 const pagedRoutes = hwSortRoutes(routes, hs.routeTableSort).slice((routesPage - 1) * pageSize, routesPage * pageSize);

 const sectionsPages = Math.max(1, Math.ceil(sections.length / pageSize));
 const sectionsPage = Math.max(1, Math.min(Number(hs.sectionsPage) || 1, sectionsPages));
 hs.sectionsPage = sectionsPage;

 const pavSegments = pavVm.filteredSegments || [];
 const pavementMapIds = new Set(pavVm.mapFeatures.map(seg=>seg.id));
 const pavPages = Math.max(1, Math.ceil(pavSegments.length / pageSize));
 const pavementPage = Math.max(1, Math.min(Number(hs.pavementPage) || 1, pavPages));
 hs.pavementPage = pavementPage;
 const pagedPavements = hwSortLedgerTable(pavSegments,hs.pavementTableSort,hwPavementSortKeys,(seg,key)=>pavementTablePresentation.sortValue(seg,key)).slice((pavementPage - 1) * pageSize, pavementPage * pageSize);

 const rowSegs = rowVm.filteredSegments || [];
 const rowPages = Math.max(1, Math.ceil(rowSegs.length / pageSize));
 const rowPage = Math.max(1, Math.min(Number(hs.rowPage) || 1, rowPages));
 hs.rowPage = rowPage;
 const pagedRows = hwSortLedgerTable(rowSegs,hs.rowTableSort,hwRowColumns.map(([key])=>key),(seg,key)=>seg[key]).slice((rowPage - 1) * pageSize, rowPage * pageSize);

 const isSynthetic = Boolean(vm.isSyntheticFallback || hs.isSyntheticFallback || sections.some(s => s.sourceSystem === 'synthetic_phase1_sample') || routes.some(r => r.sourceSystem === 'synthetic_phase1_sample'));
 const totalDbRoutes = vm.summaryCounts?.totalRouteCount ?? routes.length;
 const totalDbSections = vm.summaryCounts?.totalSectionCount ?? sections.length;
 const isLiveDbEmpty = !isSynthetic && !hs.loading && totalDbRoutes === 0 && totalDbSections === 0;
 const validTabs = ['search', 'routes', 'sections', 'pavement', 'row'];
 const activeTab = validTabs.includes(hs.tab)  ? hs.tab : 'search';
 const f = hs.filters || {};
 const imp = hs.importState || {};
 const bulkAttrs=(owner,rows,filters)=>`data-selection-key="highway:${owner}" data-highway-page-size="${pageSize}" data-selection-ids="${hwEsc(JSON.stringify([...new Set(rows.map(row=>String(row.id??'')).filter(Boolean))]))}" data-highway-selection-scope="${hwEsc(JSON.stringify([filters,isSynthetic]))}"`;

 const sectionDistances = new Map();
 if (activeTab === 'sections') {
  const bySection = new Map();
  for (const row of hs.pavementForDistance ?? hs.pavementSegments ?? []) {
   const id = String(row.sectionId ?? row.section_id ?? '');
   const rows = bySection.get(id) || [];
   rows.push(row);
   bySection.set(id, rows);
  }
  for (const section of sections) sectionDistances.set(section.id, selectControlSectionTwoLaneDistance(section, {
   pavementForDistance: bySection.get(section.id) || [],
   stalePavementSections: hs.stalePavementSections,
   isSyntheticFallback: hs.isSyntheticFallback
  }));
 }
 const depotNames = new Map((depotRegistry?.depots || []).map(depot => [String(depot.id), depot.name]));
 const sectionDepots = new Map((depotRegistry?.sections || []).map(section => [String(section.id), section.depot_id]));
 const sectionDepotNameFor = section => depotNames.get(String(sectionDepots.get(String(section.id)))) || '';
 const pagedSections = hwSortSectionTable(sections,hs.sectionTableSort,sectionDistances,sectionDepotNameFor)
  .slice((sectionsPage - 1) * pageSize, sectionsPage * pageSize);

 const sectionCoverage = [...sectionDistances.values()];
 const sectionUsable = sectionCoverage.filter(summary => summary.km !== null);
 const sectionIncomplete = sectionCoverage.filter(summary => !summary.complete).length;
 const sectionDistanceKpi = {
  label: 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
  value: sectionUsable.length ? sectionUsable.reduce((sum, summary) => sum + summary.km, 0).toFixed(3) : 'ไม่ระบุ',
  detail: sectionUsable.length && sectionIncomplete ? `ข้อมูลไม่ครบ ${sectionIncomplete} ตอน` : ''
 };
 const activeSummaryMetrics = activeTab === 'pavement'
  ? (pavVm.summaryMetrics || [])
  : activeTab === 'row'
   ? (rowVm.summaryMetrics || [])
   : (vm.summaryMetrics || []).map(metric => activeTab === 'sections' && metric.label === 'แนวเส้นแผนที่ (GeoJSON)' ? {...metric,...sectionDistanceKpi} : metric);

 const kpiHTML = activeSummaryMetrics.length
  ? `<section class="hw-kpi-grid v282-kpi-grid" ${activeTab === 'sections' ? 'data-hw-section-summary' : ''} aria-label="สรุปทะเบียนทางหลวง">${activeSummaryMetrics.map((m, i) => {
     const tone = m.tone || ['blue', 'green', 'amber', 'violet'][i % 4];
     return renderPnMetricCard({iconRole:['roads','sections','distance','geo'][i%4],className:`card relative overflow-hidden v282-kpi v283-enter ${hwEsc(tone)}`,copyClass:'v282-kpi-copy',outside:activeTab==='sections'?'':`<span class="v282-top-accent tone-${hwEsc(tone)}" aria-hidden="true"></span>`,heading:pnMetricHeading(['map','transfer','select','archive'][i%4],`<span class="kpi-label">${hwEsc(m.label)}</span>`),metric:`<div class="v"><b>${hwEsc(m.value)}</b></div>`,detail:m.detail?`<div class="s">${hwEsc(m.detail)}</div>`:''});
    }).join('')}</section>`
  : '';

 const scopeWarning=(activeTab==='row'?rowVm:activeTab==='pavement'?pavVm:vm).sectionScopeWarning;
 const sourceNoticeHTML = `
  ${scopeWarning?`<p class="notice" role="status">${hwEsc(scopeWarning)}</p>`:''}
  ${hs.error ? `<div class="notice" role="alert">ไม่สามารถเชื่อมต่อฐานข้อมูลทะเบียนทางหลวง: ${hwEsc(hs.error)} (${(hs.registryData?.routes?.length||hs.registryData?.sections?.length) ? 'แสดงข้อมูลที่โหลดไว้ล่าสุด' : 'ยังไม่มีข้อมูลที่โหลดไว้บนอุปกรณ์นี้'})</div>` : typeof navigator!=='undefined'&&navigator.onLine===false&&!(hs.registryData?.routes?.length||hs.registryData?.sections?.length) ? '<div class="notice" role="alert">ออฟไลน์: ยังไม่มีข้อมูลที่โหลดไว้บนอุปกรณ์นี้</div>' : isSynthetic ? '<p class="notice">แสดงข้อมูลตัวอย่างสำรอง ไม่ใช่ทะเบียนทางหลวงจริง</p>' : ''}
 `;

 const emptyReadyCardHTML = isLiveDbEmpty
  ? `
   <section class="card hw-empty-ready-card" aria-label="ฐานข้อมูลพร้อมนำเข้า">
    <div class="hw-empty-ready-copy">
     <span class="pill">พร้อมใช้งานฐานข้อมูลจริง</span>
     <h2>เชื่อมต่อฐานข้อมูลจริงแล้ว ยังไม่มีข้อมูลในระบบ</h2>
     <p class="sub">รองรับ Roadnet CSV, Shapefile (.zip), บัญชีผิวทาง และเขตทาง หรือสร้างสายทางหลวงและตอนควบคุมใหม่ได้ทันที</p>
    </div>
    <div class="hw-empty-ready-actions">
     <button type="button" class="btn primary" data-hw-go-import="registry_bundle">ตรวจนำเข้า</button>
     <button type="button" class="btn pn-management-action" data-hw-action="add-route">${miniIcon('add')}<span>เพิ่มสายทางหลวง</span></button>
    </div>
   </section>
  `
  : '';

 const tabsHTML = `
  <div class="hw-tabs tabs" role="tablist" aria-label="หมวดทะเบียนทางหลวง">
   <button type="button" role="tab" aria-selected="${activeTab === 'search'}" class="${activeTab === 'search' ? 'active' : ''}" data-hw-tab="search">ค้นหาและสรุป</button>
   <button type="button" role="tab" aria-selected="${activeTab === 'routes'}" class="${activeTab === 'routes' ? 'active' : ''}" data-hw-tab="routes">ทะเบียนสายทาง <span class="hw-tab-count">${routes.length}</span></button>
   <button type="button" role="tab" aria-selected="${activeTab === 'sections'}" class="${activeTab === 'sections' ? 'active' : ''}" data-hw-tab="sections">ตอนควบคุม <span class="hw-tab-count">${sections.length}</span></button>
   <button type="button" role="tab" aria-selected="${activeTab === 'pavement'}" class="${activeTab === 'pavement' ? 'active' : ''}" data-hw-tab="pavement">บัญชีผิวทาง <span class="hw-tab-count">${hs.deferredPavementStatus&&hs.deferredPavementStatus!=='ready'?'…':pavSegments.length}</span></button>
   <button type="button" role="tab" aria-selected="${activeTab === 'row'}" class="${activeTab === 'row' ? 'active' : ''}" data-hw-tab="row"${hasCurrentRow?'':' aria-label="เขตทาง ยังไม่ทราบจำนวนเขตทาง"'}>เขตทาง${hasCurrentRow?' <span class="hw-tab-count">'+rowSegs.length+'</span>':''}</button>
  </div>
 `;

 const transferMenu=(label,content,{anchored=false,wideOnPhone=false}={})=>`<details class="file-menu hw-transfer-menu${anchored?" hw-transfer-menu--anchored":""}${wideOnPhone?" hw-transfer-menu--wide-phone":""}"><summary class="btn">${label}</summary><div class="file-menu-items">${content}</div></details>`;
 const sectionDepotName = hs.tab === 'sections' && hs.sectionDepotId
  ? (hs.sectionDepotId === 'unassigned' ? 'ยังไม่ระบุหมวด' : depotOptions.find(depot => String(depot.id) === hs.sectionDepotId)?.name)
  : '';
 const compactLabel=(label,short)=>` aria-label="${hwEsc(label)}" title="${hwEsc(label)}" data-hw-compact-label="${hwEsc(short)}"`;
 const reportButton=(isRow=false,disabled=false)=>'<button type="button" class="btn pn-management-action" data-hw-action="'+(isRow?'row-report':'table-report')+'"'+(disabled?' disabled':'')+compactLabel('พิมพ์ / รายงาน','รายงาน')+'>'+miniIcon('print')+'<span>พิมพ์ / รายงาน</span></button>';
 const addToolbarButton=(hook,label)=>`<button type="button" class="btn primary" ${hook}${compactLabel(label,'เพิ่ม')}><span>${hwEsc(label)}</span></button>`;
 const registryTransfer=()=>transferMenu('นำเข้า/ส่งออก',`<button type="button" class="btn" data-hw-go-import="registry_bundle">นำเข้า CSV</button><button type="button" class="btn" data-hw-go-import="registry_bundle">นำเข้า Shapefile (.zip)</button>${sectionDepotName ? `<p class="sub" data-hw-export-scope>${hwEsc(sectionDepotName)} · ${rawSections.length} ตอนตามตัวกรอง</p>` : ''}<button type="button" class="btn${sectionDepotName ? ' hw-depot-export' : ''}" data-hw-export="registry-csv" ${isSynthetic||!rawRoutes.length||!rawSections.length?'disabled':''}>${hs.tab==='sections' && hs.sectionDepotId ? 'ส่งออก CSV ตามตัวกรอง' : 'ส่งออก CSV'}</button>`,{anchored:true});

 const renderSearchTab = () => {
  const mobilePane = hs.mobilePane === 'map' ? 'map' : 'table';

  const filterBar = `
   <section class="card hw-filter-bar" aria-label="ตัวกรองทะเบียนทางหลวง">
    <div class="hw-filter-grid">
     <label class="field hw-filter-search">คำค้นสายทาง / ตอนควบคุม
      <input type="search" id="hw-search-query" class="search" placeholder="เช่น 43, 0043, 0302, มะพร้าวต้นเดียว (กด /)" value="${hwEsc(f.query || '')}">
     </label>
     <label class="field">ช่วง กม. เริ่มต้น
      <input type="text" id="hw-filter-km-from" placeholder="เช่น 94+000" value="${hwEsc(f.kmFrom || '')}">
     </label>
     <label class="field">ช่วง กม. สิ้นสุด
      <input type="text" id="hw-filter-km-to" placeholder="เช่น 99+000" value="${hwEsc(f.kmTo || '')}">
     </label>
     <label class="field">สถานะ
      <select id="hw-filter-status">
       <option value="active" ${(f.statusFilter || 'active') === 'active' ? 'selected' : ''}>ใช้งานเท่านั้น</option>
       <option value="inactive" ${f.statusFilter === 'inactive' ? 'selected' : ''}>ปิดใช้งาน</option>
       <option value="all" ${f.statusFilter === 'all' ? 'selected' : ''}>ทั้งหมด</option>
      </select>
     </label>
     ${depotFilter('hw-search-depot',hs.searchDepotId)}
    </div>
    <div class="hw-filter-actions">
     <button type="button" class="btn primary" data-hw-action="apply-search">ค้นหา</button>
     <button type="button" class="btn" data-hw-action="reset-search">ล้าง</button>
     <button type="button" class="btn" data-hw-action="focus-map">ดูบนแผนที่</button>
    </div>
   </section>
  `;

  const mobileToggle = `
   <div class="hw-mobile-view-toggle" role="group" aria-label="สลับมุมมองตารางและแผนที่">
    <button type="button" class="btn ${mobilePane === 'table' ? 'primary' : ''}" data-hw-mobile-pane="table" aria-pressed="${mobilePane === 'table'}">ตาราง (${sections.length})</button>
    <button type="button" class="btn ${mobilePane === 'map' ? 'primary' : ''}" data-hw-mobile-pane="map" aria-pressed="${mobilePane === 'map'}">แผนที่ (${geomCount})</button>
   </div>
  `;

  const lineStyles = visibleHighwayLineStyles(hs);
  const mapCollapsed = hs.searchMapCollapsed === true;
  const tablePane = `
   <section class="card hw-table-pane" aria-label="รายการตอนควบคุมทางหลวง">
    <div class="hw-pane-head">
     <div class="hw-pane-title">
      <h2>รายการตอนควบคุม</h2>
      <p class="sub">${sections.length} รายการ (คลิกแถวเพื่อซูมดูแนวเส้นบนแผนที่)</p>
       <div class="hw-export-group hw-ledger-csv-toolbar" aria-label="นำเข้าและส่งออกทะเบียนทางหลวง">${reportButton()}${registryTransfer()}</div>
     </div>
    </div>
    <div class="table-scroll">
     <table id="hw-search-registry-table" class="tbl operational-table hw-table" data-own-row-details data-table-owner="highways-search" ${bulkAttrs("search",sections,[f,hs.searchDepotId])}>
      <thead>
       <tr>
        <th data-pn-width-column="route">สายทาง</th>
        <th data-pn-width-column="section">ตอนควบคุม / ชื่อตอน</th>
        <th data-pn-width-column="km">ช่วง กม. (ระยะทาง)</th>
        <th scope="col" class="hw-search-manage-cell">จัดการ</th>
       </tr>
      </thead>
      <tbody>
       ${[...searchGroups].map(([routeId, items]) => {
        const color = lineStyles?.get(String(routeId))?.color;
        const chip = items.some(sec => sec.hasGeometry) ? `<span class="hw-route-swatch" data-hw-route-swatch="${hwEsc(routeId)}" aria-hidden="true"${color ? ` style="--hw-route-color:${hwEsc(color)}"` : ' hidden'}></span>` : '';
        return `<tr class="hw-route-group"><th colspan="4">${chip}<strong>ทล. ${hwEsc(items[0].routeCode)}</strong> <span class="sub">${items.length} ตอนในหน้านี้</span></th></tr>` + items.map(sec => {
        const isSel = selectedSection?.id === sec.id;
        return `<tr class="hw-select-row ${isSel ? 'is-selected' : ''} ${sec.isActive ? '' : 'is-inactive'}" data-select-id="${hwEsc(sec.id)}" data-hw-select-section="${hwEsc(sec.id)}" tabindex="0" aria-selected="${isSel}">
         <td><strong class="hw-route-code">ทล. ${hwEsc(sec.routeCode)}</strong></td>
         <td><strong class="hw-section-code">${hwEsc(sec.sectionCode)}</strong> <span class="hw-section-name">${hwEsc(sec.sectionName)}</span><div class="sub">${hwEsc([sec.originName, sec.destinationName].filter(Boolean).join(' – ') || '–')}${sec.sourceSystem === 'synthetic_phase1_sample' ? ' <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
         <td class="tabular-nums"><strong class="hw-km-range">${hwEsc(sec.kmStartLabel)} – ${hwEsc(sec.kmEndLabel)}</strong><div class="sub">${sec.lengthKm !== '–' ? hwEsc(sec.lengthKm) + ' กม.' : '–'} (${hwEsc(hwDirectionLabel(sec.kmDirectionStatus))})</div></td>
         <td class="hw-search-manage-cell">
          <div class="row-actions hw-search-row-actions">
           ${renderIconAction('history','data-hw-audit-entity','section:'+sec.id)}
           ${renderIconAction('map','data-hw-map-section',sec.id)}
           ${renderIconAction('detail','data-hw-search-view',sec.id,{label:'ดูรายละเอียดตอน '+sec.sectionCode})}
           ${!isSynthetic&&sec.sourceSystem!=='synthetic_phase1_sample'?renderIconAction('edit','data-hw-edit-section',sec.id,{label:'แก้ไขตอน '+sec.sectionCode}):''}
           ${!isSynthetic&&sec.isActive&&sec.sourceSystem!=='synthetic_phase1_sample'?renderIconAction('delete','data-hw-toggle-active','section:'+sec.id+':false',{label:'ลบออกจากรายการใช้งาน ตอน '+sec.sectionCode}):''}
          </div>
         </td>
        </tr>`;
        }).join('');
       }).join('') || '<tr><td colspan="4" class="empty">ไม่พบตอนควบคุมตามเงื่อนไข ลองเปลี่ยนคำค้นหรือตัวกรอง</td></tr>'}
      </tbody>
     </table>
    </div>
    <div class="table-foot">
     <span>หน้า ${searchPage} / ${searchPages} (${sections.length} ตอน)</span>
     <div class="actions">
      <button type="button" class="btn" data-hw-page="search:${searchPage - 1}" ${searchPage <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
      <button type="button" class="btn" data-hw-page="search:${searchPage + 1}" ${searchPage >= searchPages ? 'disabled' : ''}>ถัดไป</button>
     </div>
    </div>
   </section>
  `;

  const mapPane = `
   <section id="hw-search-map-pane" class="card hw-map-pane" aria-label="แผนที่แนวเส้นทางหลวง">
    <div class="hw-pane-head hw-map-head">
     <div>
      <h2>แผนที่แนวเส้นทางหลวง</h2>
      ${selectedSection ? '<p class="sub">ทล. '+hwEsc(selectedSection.routeCode)+' ตอน '+hwEsc(selectedSection.sectionCode)+' '+hwEsc(selectedSection.sectionName)+' ('+hwEsc(selectedSection.kmStartLabel)+' – '+hwEsc(selectedSection.kmEndLabel)+')</p>' : ''}
     </div>
     <div class="hw-map-header-actions">
      <button type="button" class="btn hw-map-focus-icon" data-hw-open-road-manager aria-haspopup="dialog" aria-controls="hw-road-manager" aria-label="จัดการเส้นถนนและพื้นที่ก่อสร้าง" title="จัดการเส้นถนนและพื้นที่ก่อสร้าง"${hs.loading && !hs.loaded ? ' disabled' : ''}>
       <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4 18 4-8 5 3m-1 5 1-4L19 8l3 3-6 6zM18 9l3 3"/><circle cx="4" cy="18" r="1"/><circle cx="8" cy="10" r="1"/></svg>
      </button>
     <button type="button" class="btn hw-map-focus-icon" data-hw-action="focus-map" aria-label="ซูมแนวเส้น" title="ซูมแนวเส้น" ${sections.length ? '' : 'disabled'}>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/><circle cx="12" cy="12" r="2.5"/></svg>
     </button>
     </div>
    </div>
${hwMapUtilities()}
    <div class="hw-map-stage">
     <div id="hw-longdo-map" class="hw-map-frame" aria-label="แผนที่ Longdo Map แสดงแนวเส้นทางหลวง"></div>
     <div id="hw-longdo-fallback" class="hw-map-fallback" hidden></div>
    </div>
   </section>
  `;

  const managerTools = `
    ${!hs.isSyntheticFallback ? `<details class="hw-tool-disclosure" ${hs.showConstructionOverlays ? 'open' : ''}>
      <summary>พื้นที่ก่อสร้าง</summary>
      <div class="actions">
       <label><input type="checkbox" data-hw-construction-enabled ${hs.showConstructionOverlays ? 'checked' : ''}> แสดงเส้นก่อสร้าง</label>
       <label>ขอบเส้น <select data-hw-construction-outline><option value="#111111">ดำ</option><option value="#ffffff">ขาว</option><option value="custom">เลือกสีเอง</option></select></label>
       <label data-hw-construction-color-label hidden>สีขอบที่เลือก <input type="color" value="#111111" data-hw-construction-color></label>
      </div>
      <p class="sub" data-hw-construction-scope aria-live="polite">พื้นที่ก่อสร้างตามปีและแหล่งงบที่เลือก</p>
    </details>` : ''}
    <details id="hw-reference-preview" hidden>
     <summary class="btn">ดูแนวอ้างอิงระหว่างสองจุด</summary>
     <p class="sub">เลื่อนกากบาทไปตามแนวที่เลือกแล้วปัก A และ B (ไม่แยกฝั่งหรือบันทึกข้อมูล)</p>
     <div class="actions">
      <button type="button" class="btn" data-reference-pin="a">ปักจุดเริ่ม A</button>
      <button type="button" class="btn" data-reference-pin="b">ปักจุดสิ้นสุด B</button>
      <button type="button" class="btn primary" data-reference-run disabled>ดูแนวระหว่างจุด</button>
     </div>
     <p class="sub" role="status"></p>
    </details>
    <details class="hw-tool-disclosure" data-hw-line-style-panel hidden>
     <summary>ปรับรูปแบบเส้นทางหลวง</summary>
     <p class="sub">มีผลบนแผนที่หน้านี้เท่านั้น ไม่บันทึกข้อมูลหลัก ความหนาด้านล่างเป็นพิกเซล</p>
     <form data-hw-line-style-preview="">
      <div class="actions">
       <label>สีเส้น <input name="color" type="color" value="#000000"></label>
       <label>ความหนา (px) <input name="width" type="number" min="1" max="14" value="4" required></label>
       <label>สีขอบ <input name="borderColor" type="color" value="#20262a"></label>
       <label>ความหนาขอบ (px) <input name="borderWidth" type="number" min="0" max="5" value="0" required></label>
       <button type="submit" class="btn hw-btn-sm">แสดงรูปแบบเส้น</button>
       <button type="button" class="btn hw-btn-sm" data-hw-line-colors aria-pressed="${hs.previewAutoLineColors !== false}">แยกสีทุกสาย</button>
      </div>
      <output aria-live="polite"></output>
     </form></details>
    <details id="hw-reference-editor" hidden>
     <summary class="btn">ทดลองดัดแนวเส้น</summary>
     <p class="sub">แก้เฉพาะภาพตัวอย่างแนวทะเบียน ไม่ยืนยันฝั่งถนนและไม่บันทึก</p>
     <div class="actions">
      <button type="button" class="btn" data-line-draft-pin="a">กำหนด A ที่กากบาท</button>
      <button type="button" class="btn" data-line-draft-pin="b">กำหนด B ที่กากบาท</button>
      <button type="button" class="btn" data-line-draft-action="swap">สลับ A และ B</button>
      <button type="button" class="btn" data-line-draft-action="calculate">คำนวณตามแนวทะเบียน A–B</button>
     </div>
     <div class="actions">
      <label>ช่วงเส้น <select data-line-draft-edge></select></label>
      <button type="button" class="btn" data-line-draft-action="midpoint">เพิ่มจุดกึ่งกลาง</button>
      <button type="button" class="btn" data-line-draft-action="insert">เพิ่มจุดที่กากบาท</button>
     </div>
     <div class="actions">
      <label>จุดดัด <select data-line-draft-vertex></select></label>
      <button type="button" class="btn" data-line-draft-action="move">ย้ายมาที่กากบาท</button>
      <button type="button" class="btn" data-line-draft-action="remove">ลบจุดดัด</button>
      <button type="button" class="btn" data-line-draft-action="undo">ย้อนกลับ</button>
      <button type="button" class="btn" data-line-draft-action="redo">ทำซ้ำ</button>
      <button type="button" class="btn" data-line-draft-action="restore">คืนแนวเดิม</button>
     </div>
     <p class="sub" role="status"></p>
    </details>
  `;

  const roadManager = `<dialog class="hw-road-manager" id="hw-road-manager" aria-labelledby="hw-road-manager-title" aria-describedby="hw-road-manager-description">
   <header class="hw-road-manager-head">
    <div><h2 id="hw-road-manager-title">จัดการเส้นถนนและพื้นที่ก่อสร้าง</h2>
    <p class="sub" id="hw-road-manager-description">เลือกตอนควบคุม แล้วดูผลการปรับบนแผนที่เดียวกับหน้าทะเบียน</p></div>
    <button type="button" class="btn" data-hw-manager-close autofocus>ปิด</button>
   </header>
   <div class="hw-road-manager-body">
    <aside class="hw-road-manager-panel" aria-label="รายการและเครื่องมือจัดการ">
     <label class="field" for="hw-manager-section">ตอนควบคุม
     <select id="hw-manager-section" ${sections.length ? '' : 'disabled'}>
      <option value="">เลือกตอนควบคุม</option>
      ${sections.map(sec => `<option value="${hwEsc(sec.id)}"${selectedSection?.id === sec.id ? ' selected' : ''}>${hwEsc(formatControlSectionOption(sec))}${sec.hasGeometry ? '' : ' (ไม่มีแนวเส้น)'}</option>`).join('')}
     </select></label>
     <p class="sub" data-hw-manager-selection aria-live="polite"></p>
     ${canManageHighwayRoadManager({synthetic:isSynthetic}) ? `<div class="actions hw-road-manager-actions" role="group" aria-label="จัดการตอนควบคุม">
      <button type="button" class="btn" data-hw-manager-existing="add">เพิ่มตอนควบคุม</button>
      <button type="button" class="btn" data-hw-manager-existing="edit" disabled>แก้ไขตอนควบคุม</button>
      <button type="button" class="btn" data-hw-manager-existing="active" disabled>ปิดใช้งานตอนควบคุม</button>
     </div>` : ''}
     <div data-hw-manager-tools>${managerTools}</div>
     <a class="btn hw-road-manager-contracts" href="${hwEsc(viewToPath('projects'))}">เปิดทะเบียนสัญญา</a>
    </aside>
    <div class="hw-road-manager-map" data-hw-manager-map></div>
   </div>
  </dialog>`;
  return filterBar + kpiHTML + mobileToggle + `<div class="hw-split-layout ${mobilePane === 'map' ? 'is-mobile-map' : 'is-mobile-table'} ${mapCollapsed ? 'is-map-collapsed' : ''}" data-hw-search-layout>${tablePane}${mapPane}${hwMapEdgeButton('hw-search-map-pane',mapCollapsed,miniIcon)}</div>` + roadManager;
 };

 const browseMap = (tab, table) => {
  const name = tab === 'routes' ? 'ทะเบียนสายทาง' : 'ตอนควบคุม';
  const mapTitle = 'แผนที่ชั้นข้อมูล' + name;
  const mapCollapsed = Boolean(hs[tab + 'MapCollapsed']);
  const mobilePane = !mapCollapsed && hs.mobilePane === 'map' ? 'map' : 'table';
  return `<div class="hw-mobile-view-toggle" role="group" aria-label="มุมมอง${name}">
    <button type="button" class="btn ${mobilePane==='table'?'primary':''}" data-hw-mobile-pane="table" aria-pressed="${mobilePane==='table'}">ตาราง</button>
    <button type="button" class="btn ${mobilePane==='map'?'primary':''}" data-hw-mobile-pane="map" aria-pressed="${mobilePane==='map'}">แผนที่</button>
   </div>
   <div class="hw-split-layout is-mobile-${mobilePane} ${mapCollapsed ? 'is-map-collapsed' : ''}" data-hw-browse-layout data-hw-search-layout>
    ${table}
    <section class="card hw-map-pane" id="hw-browse-map-pane" aria-label="${mapTitle}">
     <div class="hw-pane-head"><div><h2>${mapTitle}</h2><p class="sub"></p></div></div>
     ${hwMapUtilities()}
     <div class="hw-map-stage">
      <div id="hw-longdo-map" class="hw-map-frame" aria-label="${mapTitle}"></div>
      <div id="hw-longdo-fallback" class="hw-map-fallback" hidden></div>
     </div>
    </section>
    ${hwMapEdgeButton('hw-browse-map-pane',mapCollapsed,miniIcon)}
   </div>`;
 };
 const browseRouteColors = activeTab === 'routes' ? highwayRouteDisplayStyles(hs) : null;
 const browseSectionColors = activeTab === 'sections' ? highwaySectionDisplayColors(hs) : null;
 const browseSwatch = color => color ? `<span class="hw-route-swatch" style="--hw-route-color:${hwEsc(color)}" aria-hidden="true"></span>` : '';

 const renderRoutesTab = () => `
  <section class="card hw-filter-bar hw-filter-list" aria-label="ตัวกรองทะเบียนสายทาง">
   <div class="hw-list-toolbar">
    <label class="field hw-toolbar-search">ค้นหาสายทาง
     <input type="search" id="hw-routes-search" class="search" placeholder="รหัสสายทาง เช่น 43, 0043 หรือชื่อสายทาง" value="${hwEsc(f.query || '')}">
    </label>
    <label class="field">สถานะ
     <select id="hw-routes-status">
      <option value="active" ${(f.statusFilter || 'active') === 'active' ? 'selected' : ''}>ใช้งานเท่านั้น</option>
      <option value="inactive" ${f.statusFilter === 'inactive' ? 'selected' : ''}>ปิดใช้งาน</option>
      <option value="all" ${f.statusFilter === 'all' ? 'selected' : ''}>ทั้งหมด</option>
     </select>
    </label>

    ${depotFilter('hw-routes-depot',hs.routesDepotId)}
   </div>
   </section>
   ${kpiHTML}
   ${browseMap("routes", `<section class="card hw-list-card hw-table-pane" aria-label="ทะเบียนสายทาง">
    <div class="hw-pane-head"><div class="hw-export-group hw-ledger-csv-toolbar" aria-label="จัดการรายการทะเบียนสายทาง">

      ${reportButton()}${registryTransfer()}
      ${addToolbarButton('data-hw-action="add-route"','เพิ่มสายทาง')}
    </div></div>
    <div class="table-scroll">
    <table class="tbl operational-table hw-table" data-table-owner="highways-routes" ${bulkAttrs("routes",routes,[f,hs.routesDepotId])}>
     <thead>
      <tr>
       ${hwRouteColumns.map(([key, label]) => {
        const direction = hs.routeTableSort?.key === key ? hs.routeTableSort.direction : 'none';
        return `<th scope="col" aria-label="${label}" data-pn-sort-column="${key}" aria-sort="${direction}"${key === 'sectionCount' ? ' class="num"' : ''}><button type="button" class="sort-head" data-pn-column-sort="${key}" aria-label="เรียงตาม${label}">${label}<span class="sort-direction" aria-hidden="true"></span></button></th>`;
       }).join('')}
       <th>จัดการ</th>
      </tr>
     </thead>
     <tbody>
      ${pagedRoutes.map(rt => `<tr data-select-id="${hwEsc(rt.id)}" class="${rt.isActive ? '' : 'is-inactive'}">
       <td>${browseSwatch(browseRouteColors?.get(String(rt.id))?.color)}<strong>${hwEsc(rt.routeCode)}</strong>${rt.sourceSystem === 'synthetic_phase1_sample' ? '<div class="sub"><span class="hw-sample-tag">ตัวอย่าง</span></div>' : ''}</td>
       <td>${hwEsc(rt.officialName)}</td>
       <td class="num tabular-nums">${rt.sectionCount}</td>
       <td><button type="button" role="switch" aria-checked="${rt.isActive?'true':'false'}" aria-label="สถานะสายทาง ${hwEsc(rt.routeCode)}" class="btn hw-status-switch" data-hw-toggle-active="route:${hwEsc(rt.id)}:${rt.isActive?'false':'true'}"><span class="hw-status-track" aria-hidden="true"></span><span>${rt.isActive?'ใช้งาน':'ปิดใช้งาน'}</span></button></td>
       <td>
        <div class="row-actions">
         ${renderIconAction('history','data-hw-audit-entity','route:'+rt.id)}
         ${renderIconAction('edit','data-hw-edit-route',rt.id)}
        </div>
       </td>
      </tr>`).join('') || '<tr><td colspan="5" class="empty">ไม่พบสายทางตามเงื่อนไข</td></tr>'}
     </tbody>
    </table>
   </div>
   <div class="table-foot">
    <span>หน้า ${routesPage} / ${routesPages} (${routes.length} สายทาง)</span>
    <div class="actions">
     <button type="button" class="btn" data-hw-page="routes:${routesPage - 1}" ${routesPage <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
     <button type="button" class="btn" data-hw-page="routes:${routesPage + 1}" ${routesPage >= routesPages ? 'disabled' : ''}>ถัดไป</button>
    </div>
   </div>
  </section>`)}
 `;

 const formatSectionDistanceKm=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?Number(value).toFixed(3):'ไม่ระบุ';
 const renderSectionTwoLane=section=>{
  const value=sectionDistances.get(section.id);
  return '<div data-section-two-lane-distance><strong>'+formatSectionDistanceKm(value.km)+'</strong>'
   +(value.km!==null&&!value.complete?'<div class="sub">ข้อมูลไม่ครบช่วง</div>':'')+'</div>';
 };
 const renderSectionsTab = () => {
  const routeOpts = vm.routeOptions || routes.map(r => ({ value: r.id, label: `ทล. ${r.routeCode} · ${r.officialName}` }));
  return `
   <section class="card hw-filter-bar hw-filter-list" aria-label="ตัวกรองทะเบียนตอนควบคุม">
    <div class="hw-list-toolbar">
     <label class="field hw-toolbar-search">ค้นหาตอนควบคุม
      <input type="search" id="hw-sections-search" class="search" placeholder="รหัสตอน เช่น 0302 หรือชื่อตอน" value="${hwEsc(f.query || '')}">
     </label>
     <label class="field">สายทาง
      <select id="hw-sections-route">
       <option value="">ทุกสายทาง</option>
       ${routeOpts.map(o => {
        const val = typeof o === 'string' ? o : (o.value ?? o.id ?? '');
        const lbl = typeof o === 'string' ? o : (o.label ?? o.officialName ?? val);
        return `<option value="${hwEsc(val)}" ${String(f.routeId || '') === String(val) ? 'selected' : ''}>${hwEsc(lbl)}</option>`;
       }).join('')}
      </select>
     </label>
     ${depotFilter('hw-sections-depot', hs.sectionDepotId)}
     ${areaFilters('hw-sections-area',vm.sectionAreaOptions,hs.sectionArea)}
     ${vm.sectionAreaOptions?.province?.length?'<p class="hint pn-filter-wide">พื้นที่ตามข้อมูลบัญชีผิวทางปัตตานี ไม่ใช่ขอบเขตตอนควบคุมทางราชการ</p>':hs.deferredPavementStatus==='error'?'<p class="hint pn-filter-wide">ยังโหลดข้อมูลพื้นที่ไม่ได้</p>':hs.deferredPavementStatus&&hs.deferredPavementStatus!=='ready'?'<p class="hint pn-filter-wide">กำลังโหลดพื้นที่จากบัญชีผิวทาง</p>':'<p class="hint pn-filter-wide">ยังไม่มีพื้นที่ปัตตานีที่บันทึกในบัญชีผิวทาง</p>'}
     <label class="field">สถานะ
      <select id="hw-sections-status">
       <option value="active" ${(f.statusFilter || 'active') === 'active' ? 'selected' : ''}>ใช้งานเท่านั้น</option>
       <option value="inactive" ${f.statusFilter === 'inactive' ? 'selected' : ''}>ปิดใช้งาน</option>
       <option value="all" ${f.statusFilter === 'all' ? 'selected' : ''}>ทั้งหมด</option>
      </select>
     </label>
    </div>
    </section>
    ${kpiHTML}
    ${browseMap("sections", `<section class="card hw-list-card hw-table-pane" aria-label="ทะเบียนตอนควบคุม">
     <div class="hw-pane-head"><div class="hw-export-group hw-ledger-csv-toolbar" aria-label="จัดการข้อมูลตอนควบคุม">
      ${reportButton()}${registryTransfer()}
      ${addToolbarButton('data-hw-action="add-section"','เพิ่มตอนควบคุม')}
     </div></div>
   <div class="table-scroll">
     <table class="tbl operational-table hw-table" data-table-owner="highways-sections" data-own-row-details ${bulkAttrs("sections",sections,[f,hs.sectionDepotId,hs.sectionArea])}>
      <thead>
       <tr>
        ${hwSectionColumns.map(([key,label])=>{
         const direction=hs.sectionTableSort?.key===key?hs.sectionTableSort.direction:'none';
         return `<th scope="col" aria-label="${label}" data-pn-sort-column="${key}" aria-sort="${direction}"${['lengthKm','twoLaneKm'].includes(key)?' class="num"':''}><button type="button" class="sort-head" data-pn-column-sort="${key}" aria-label="เรียงตาม${label}">${label}<span class="sort-direction" aria-hidden="true"></span></button></th>`;
        }).join('')}
        <th>จัดการ</th>
       </tr>
      </thead>
      <tbody>
       ${pagedSections.map(sec => `<tr data-select-id="${hwEsc(sec.id)}" class="${sec.isActive ? '' : 'is-inactive'}" tabindex="0">
        <td class="tabular-nums">${sec.hasGeometry ? browseSwatch(browseSectionColors?.get(String(sec.id))) : ''}<strong>${hwEsc(sec.routeCode)}</strong></td>
        <td class="tabular-nums"><strong>${hwEsc(sec.sectionCode)}</strong></td>
        <td>${hwEsc(sec.sectionName)}</td>
        <td class="tabular-nums"><strong>กม. ${hwEsc(sec.kmStartLabel)} - กม. ${hwEsc(sec.kmEndLabel)}</strong></td>
        <td class="num tabular-nums">${hwEsc(formatSectionDistanceKm(sec.lengthKm))}</td>
        <td class="num tabular-nums">${renderSectionTwoLane(sec)}</td>
        <td>${hwEsc(sectionDepotNameFor(sec) || 'ยังไม่ระบุ')}</td>
        <td class="management-column">
         <div class="row-actions hw-pav-actions">
          ${renderIconAction('map','data-hw-show-section-map',sec.id,{label:'ดูแผนที่'})}
          ${renderIconAction('history','data-hw-audit-entity','section:'+sec.id)}
          ${renderIconAction('detail','data-hw-section-view',sec.id,{label:'ดู'})}
          ${renderIconAction('edit','data-hw-edit-section',sec.id)}
          ${renderIconAction('delete','data-hw-section-delete-preview',sec.id)}
         </div>
        </td>
       </tr>`).join('') || '<tr><td colspan="8" class="empty">ไม่พบตอนควบคุมตามเงื่อนไข</td></tr>'}
      </tbody>
     </table>
    </div>
    <div class="table-foot">
     <span>หน้า ${sectionsPage} / ${sectionsPages} (${sections.length} ตอน)</span>
     <div class="actions">
      <button type="button" class="btn" data-hw-page="sections:${sectionsPage - 1}" ${sectionsPage <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
      <button type="button" class="btn" data-hw-page="sections:${sectionsPage + 1}" ${sectionsPage >= sectionsPages ? 'disabled' : ''}>ถัดไป</button>
     </div>
    </div>
   </section>`)}
  `;
 };

 const renderPavementTab = () => {
  if(hs.deferredPavementStatus&&hs.deferredPavementStatus!=='ready')
   return hs.deferredPavementStatus==='error'?'<p class="notice" role="alert">โหลดบัญชีผิวทางไม่สำเร็จ กรุณาเลือกแท็บบัญชีผิวทางเพื่อลองใหม่</p>':'<p class="notice" role="status">กำลังโหลดบัญชีผิวทาง…</p>';

  const segmentColors=highwayPavementDisplayColors(hs);
  const mapCollapsed=hs.pavementMapCollapsed === true;
  const pf = hs.pavementFilters || {};
  const mobilePane = hs.mobilePane === 'map' ? 'map' : 'table';
  const pavGeomCount = pavVm.mapFeatures.length;
  const mapSurfaceCounts = {ac:0,conc:0,dst:0,other:0};
  for(const seg of pavVm.mapFeatures)mapSurfaceCounts[seg.surfaceTone]++;
  const selSeg = pavVm.selectedSegment;

  const filterBar = `
   <section class="card hw-filter-bar" aria-label="ตัวกรองบัญชีผิวทาง">
    <div class="hw-filter-grid hw-filter-grid-pavement">
     <label class="field hw-filter-search">ค้นหาผิวทาง / สายทาง / ช่อง
      <input type="search" id="hw-pav-query" class="search" placeholder="เช่น 0043, AC., Conc., เลน 1" value="${hwEsc(pf.query || '')}">
     </label>
     <label class="field">ตอนควบคุม
      <select id="hw-pav-section">
       <option value="">ทุกตอนควบคุม</option>
       ${(pavVm.sectionFilterOptions || pavVm.sectionOptions || []).map(o => `<option value="${hwEsc(o.id)}" ${String(pf.sectionId || '') === String(o.id) ? 'selected' : ''}>${hwEsc(o.label)}</option>`).join('')}
      </select>
     </label>
     ${depotFilter('hw-pav-depot', pf.depotId)}
     <label class="field">ประเภทผิวทาง
      <select id="hw-pav-surface">
       <option value="">ทุกประเภทผิวทาง</option>
       ${(pavVm.surfaceOptions || []).map(sf => `<option value="${hwEsc(sf)}" ${String(pf.surfaceType || '') === String(sf) ? 'selected' : ''}>${hwEsc(sf)}</option>`).join('')}
      </select>
     </label>
     ${optionFilter('hw-pav-road-type','ประเภทถนน',pavVm.roadTypeOptions,pf.roadType)}
     ${optionFilter('hw-pav-lanes-total','จำนวนช่องจราจร',pavVm.laneTotalOptions,pf.lanesTotal)}
     ${areaFilters('hw-pav',pavVm.areaOptions,pf)}
    </div>
    <div class="hw-filter-actions">
     <button type="button" class="btn" data-hw-action="reset-pavement">ล้างตัวกรอง</button>
     <button type="button" class="btn" data-hw-action="focus-pavement-map" ${pavGeomCount ? '' : 'disabled'}>ซูมบนแผนที่</button>

    </div>
   </section>
  `;

  const mobileToggle = `
   <div class="hw-mobile-view-toggle" role="group" aria-label="สลับมุมมองตารางและแผนที่ผิวทาง">
    <button type="button" class="btn ${mobilePane === 'table' ? 'primary' : ''}" data-hw-mobile-pane="table" aria-pressed="${mobilePane === 'table'}">ตารางผิวทาง (${pavSegments.length})</button>
    <button type="button" class="btn ${mobilePane === 'map' ? 'primary' : ''}" data-hw-mobile-pane="map" aria-pressed="${mobilePane === 'map'}">แผนที่ (${pavGeomCount})</button>
   </div>
  `;

  const tablePane = `
   <section class="card hw-table-pane" aria-label="รายการบัญชีผิวทาง">
    <div class="hw-pane-head">
     <div class="hw-pane-title">
      <h2>บัญชีผิวทางรายช่วง กม.</h2>
      <p class="sub">${pavSegments.length} ช่วง (สีขอบแถวตรงกับเส้นแต่ละช่วง กม. คลิกแถวเพื่อดูแนวเส้น)</p>
     </div>
     <div class="hw-export-group hw-ledger-csv-toolbar" aria-label="จัดการข้อมูลบัญชีผิวทาง">
      ${reportButton()}
      ${transferMenu('นำเข้า/ส่งออก', `<button type="button" class="btn" data-hw-import-csv>นำเข้า CSV</button><button type="button" class="btn" data-hw-go-import="pavement_xml">นำเข้า XML/GML</button><button type="button" class="btn${pf.depotId ? ' hw-depot-export' : ''}" data-hw-export="pavement-csv" ${pavSegments.length ? '' : 'disabled'}>${pf.depotId ? 'ส่งออก CSV ตามตัวกรอง' : 'ส่งออก CSV (เพื่อดูข้อมูล)'}</button><button type="button" class="btn" data-hw-export="pavement-geojson" ${pavSegments.length ? '' : 'disabled'}>ส่งออก GeoJSON</button>`,{anchored:true})}
      ${PN_PAVEMENT_FORM_ENABLED&&!isSynthetic?addToolbarButton('data-hw-add-pavement-entry','เพิ่มบัญชีผิวทาง'):''}
      <button type="button" class="btn pn-management-action hw-row-form-settings-desktop" data-hw-action="pavement-form-settings">${miniIcon('edit')}<span>ตั้งค่าแบบฟอร์ม</span></button>
     </div>
    </div>
    <div class="table-scroll">
     <table class="tbl operational-table hw-table" data-table-owner="highways-pavement" data-pavement-table data-own-row-details ${bulkAttrs("pavement",pavSegments,pf)}>
      <thead>
       <tr>
        ${pavementTablePresentation.ledgerHeadings.map((label,index)=>hwLedgerSortHeader(hwPavementSortKeys[index],label,hs.pavementTableSort,index===2)).join('')}
        <th>จัดการ</th>
       </tr>
      </thead>
      <tbody>
       ${pagedPavements.map(seg => {
        const isSel = selSeg?.id === seg.id;
        const canEditRow=!isSynthetic && !seg.isReadOnlySample;
        const canMap=pavementMapIds.has(seg.id);
        const displayColor=canMap ? segmentColors.get(String(seg.id)) : null;
        const colorAttr=displayColor ? ` data-hw-pavement-swatch="${hwEsc(seg.id)}" style="--hw-route-color:${hwEsc(displayColor)}"` : '';
        return `<tr class="hw-select-row ${isSel ? 'is-selected' : ''}" data-select-id="${hwEsc(seg.id)}" data-hw-select-pavement="${hwEsc(seg.id)}"${colorAttr} tabindex="0" aria-selected="${isSel}">
         ${pavementTablePresentation.cells(seg,hwEsc,false,{ledger:true})}
         <td class="hw-pav-commands"><div class="row-actions hw-pav-actions">
          ${canMap ? renderIconAction('map','data-hw-map-pavement',seg.id,{label:'ดูแผนที่'}) : ''}
          ${renderIconAction('history','data-hw-audit-entity','pavement:'+seg.id)}
          ${renderIconAction('detail','data-hw-detail-pavement',seg.id)}
          ${canEditRow ? renderIconAction('edit','data-hw-edit-pavement',seg.id) : ''}
          ${canEditRow&&PN_PAVEMENT_FORM_ENABLED ? renderIconAction('delete','data-hw-remove-pavement',seg.id) : ''}
         </div></td>
        </tr>`;
       }).join('') || '<tr><td colspan="6" class="empty">ไม่พบข้อมูลบัญชีผิวทางตามเงื่อนไข — ลองล้างตัวกรองหรือนำเข้าไฟล์ XML/GML</td></tr>'}
      </tbody>
     </table>
    </div>
    <div class="table-foot">
     <span>หน้า ${pavementPage} / ${pavPages} (${pavSegments.length} ช่วง)</span>
     <div class="actions">
      <button type="button" class="btn" data-hw-page="pavement:${pavementPage - 1}" ${pavementPage <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
      <button type="button" class="btn" data-hw-page="pavement:${pavementPage + 1}" ${pavementPage >= pavPages ? 'disabled' : ''}>ถัดไป</button>
     </div>
    </div>
   </section>
  `;

  const mapPane = `
   <section id="hw-pavement-map-pane" class="card hw-map-pane" aria-label="แผนที่ชั้นข้อมูลผิวทาง">
    <div class="hw-pane-head">
     <div>
      <h2>แผนที่ชั้นข้อมูลผิวทาง</h2>
     </div>
    </div>
    <div class="hw-map-legend" aria-label="คำอธิบายสีประเภทผิวทาง">
     <span class="hw-legend-chip"><i class="hw-swatch is-ac"></i>AC. / แอสฟัลต์ (${mapSurfaceCounts.ac})</span>
     <span class="hw-legend-chip"><i class="hw-swatch is-conc"></i>Conc. / คอนกรีต (${mapSurfaceCounts.conc})</span>
     <span class="hw-legend-chip"><i class="hw-swatch is-dst"></i>DST. / ราดยางผิวทาง (${mapSurfaceCounts.dst})</span>
     <span class="hw-legend-chip"><i class="hw-swatch is-other"></i>อื่นๆ (${mapSurfaceCounts.other})</span>
    </div>
    ${hwMapUtilities()}
    <div class="hw-map-stage">
     <div id="hw-longdo-map" class="hw-map-frame" aria-label="แผนที่ Longdo Map แสดงชั้นข้อมูลผิวทาง"></div>
     <div id="hw-longdo-fallback" class="hw-map-fallback" hidden></div>
    </div>
   </section>
  `;

  return filterBar + kpiHTML + mobileToggle + `<div class="hw-split-layout ${mobilePane === 'map' ? 'is-mobile-map' : 'is-mobile-table'} ${mapCollapsed ? 'is-map-collapsed' : ''}" data-hw-pavement-layout>${tablePane}${mapPane}${hwMapEdgeButton('hw-pavement-map-pane',mapCollapsed,miniIcon)}</div>`;
 };

 const renderRowTab = () => {
  if(!hasCurrentRow){
   const cached=deferredRowStatus==='cached';
   const message=cached?'แสดงข้อมูลที่โหลดไว้':deferredRowStatus==='loading'?'กำลังโหลดบัญชีเขตทาง…':'ยังไม่สามารถโหลดบัญชีเขตทาง กรุณาลองเปิดแท็บอีกครั้ง';
   return '<p class="notice" role="status">'+message+'</p>'+(cached?'<ul>'+rowSegs.map(row=>'<li>'+hwEsc(row.sectionName??row.sectionCode??'')+' · '+hwEsc(row.kmStartLabel??row.kmStartM??'')+' – '+hwEsc(row.kmEndLabel??row.kmEndM??'')+'</li>').join('')+'</ul>':'');
  }
  const rf = hs.rowFilters || {};
  const mapCollapsed = Boolean(hs.rowMapCollapsed);
  const mobilePane = hs.mobilePane === 'map' ? 'map' : 'table';
  const rowGeomCount = (rowVm.mapFeatures || []).length;
  const selRow = rowVm.selectedSegment;

  const filterBar = `
   <section class="card hw-filter-bar" aria-label="ตัวกรองเขตทาง">
    <div class="hw-filter-grid hw-filter-grid-row">
     <label class="field hw-filter-search">ค้นหาเขตทาง
      <input type="search" id="hw-row-query" class="search" placeholder="เช่น 0043, 0302" value="${hwEsc(rf.query || '')}">
     </label>
     <label class="field">ตอนควบคุม
      <select id="hw-row-section">
       <option value="">ทุกตอนควบคุม</option>
       ${(rowVm.sectionFilterOptions || rowVm.sectionOptions || []).map(o => `<option value="${hwEsc(o.id)}" ${String(rf.sectionId || '') === String(o.id) ? 'selected' : ''}>${hwEsc(o.label)}</option>`).join('')}
      </select>
     </label>
     ${depotFilter('hw-row-depot', rf.depotId)}
     <label class="field">ความกว้างขั้นต่ำ (ม.)
      <input type="number" id="hw-row-width-min" min="0" step="0.5" placeholder="เช่น 20" value="${hwEsc(rf.widthMin || '')}">
     </label>
     <label class="field">ความกว้างสูงสุด (ม.)
      <input type="number" id="hw-row-width-max" min="0" step="0.5" placeholder="เช่น 40" value="${hwEsc(rf.widthMax || '')}">
     </label>
     <label class="field">ช่วง กม. เริ่มต้น<input type="text" id="hw-row-km-from" placeholder="69+759.25" value="${hwEsc(rf.kmFrom||'')}"></label>
     <label class="field">ช่วง กม. สิ้นสุด<input type="text" id="hw-row-km-to" placeholder="90+000" value="${hwEsc(rf.kmTo||'')}"></label>
     ${rowVm.kmInvalid?'<p class="notice pn-filter-wide" role="alert">กรุณาระบุช่วง กม. ให้ถูกต้อง เช่น 69+759.25</p>':''}
    </div>
    <div class="hw-filter-actions">
     <button type="button" class="btn" data-hw-action="reset-row">ล้างตัวกรอง</button>
     <button type="button" class="btn" data-hw-action="focus-row-map" ${rowGeomCount ? '' : 'disabled'}>ซูมบนแผนที่</button>

    </div>
   </section>
  `;

  const mobileToggle = `
   <div class="hw-mobile-view-toggle" role="group" aria-label="สลับมุมมองตารางและแผนที่เขตทาง">
    <button type="button" class="btn ${mobilePane === 'table' ? 'primary' : ''}" data-hw-mobile-pane="table" aria-pressed="${mobilePane === 'table'}">ตารางเขตทาง (${rowSegs.length})</button>
    <button type="button" class="btn ${mobilePane === 'map' ? 'primary' : ''}" data-hw-mobile-pane="map" aria-pressed="${mobilePane === 'map'}">แผนที่ (${rowGeomCount})</button>
   </div>
  `;

  const tablePane = `
   <section class="card hw-table-pane" aria-label="รายการเขตทาง">
    <div class="hw-pane-head">
     <div class="hw-pane-title">
      <h2>ทะเบียนเขตทาง (Right of Way)</h2>


     </div>
     <div class="hw-export-group hw-ledger-csv-toolbar" aria-label="จัดการข้อมูลเขตทาง">
      ${reportButton(true,isSynthetic||!rowSegs.length)}
      ${transferMenu('นำเข้า/ส่งออก', `<button type="button" class="btn" data-hw-go-import="row_csv">นำเข้า CSV</button><button type="button" class="btn${rf.depotId ? ' hw-depot-export' : ''}" data-hw-export="row-csv" ${rowSegs.length ? '' : 'disabled'}>${rf.depotId ? 'ส่งออก CSV ตามตัวกรอง' : 'ส่งออก CSV'}</button>`, {anchored:true})}
      ${!isSynthetic?addToolbarButton('data-hw-add-row-entry','เพิ่มบัญชีเขตทาง'):''}
      <button type="button" class="btn pn-management-action hw-row-form-settings-desktop" data-hw-action="row-form-settings">${miniIcon('edit')}<span>ตั้งค่าแบบฟอร์ม</span></button>
     </div>
    </div>
    <div class="table-scroll">
     <table class="tbl operational-table hw-table" data-table-owner="highways-row" ${bulkAttrs("row",rowSegs,rf)}>
      <thead>
       <tr>
        ${hwRowColumns.map(([key,label])=>hwLedgerSortHeader(key,label,hs.rowTableSort,key==='totalRowWidthM')).join('')}
        <th>จัดการ</th>
       </tr>
      </thead>
      <tbody>
       ${pagedRows.map(seg => {
        const isSel = selRow?.id === seg.id;
        const sectionName=String(seg.sectionName || '–');
        return `<tr class="hw-select-row ${isSel ? 'is-selected' : ''}" data-select-id="${hwEsc(seg.id)}" data-hw-select-row="${hwEsc(seg.id)}" tabindex="0" aria-selected="${isSel}">
         <td><span class="hw-row-route-key"><strong class="hw-route-code">ทล. ${hwEsc(seg.routeCode)}</strong> <span class="hw-section-code">${hwEsc(seg.sectionCode)}</span></span> <div class="sub hw-row-route-name"><span class="hw-row-route-desktop">${hwEsc(sectionName)}</span><span class="hw-row-route-phone">ตอน ${hwEsc(sectionName.replace(/\s+[-–]\s+/g,'-'))}</span>${seg.isReadOnlySample ? ' <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
         <td class="num tabular-nums"><strong class="hw-km-range">${seg.totalRowWidthM!=null ? hwEsc(seg.totalRowWidthM)+' ม.' : '–'}</strong><div class="sub">ซ้าย ${hwEsc(seg.rowWidthLeftM ?? '–')} / ขวา ${hwEsc(seg.rowWidthRightM ?? '–')} ม.</div></td>
         <td class="tabular-nums"><strong class="hw-km-range">${hwEsc(seg.kmStartLabel)} – ${hwEsc(seg.kmEndLabel)}</strong><div class="sub">${hwEsc(pnRowChainage.distanceKm(seg.lengthM))} กม.</div></td>
         <td class="management-column">
          <div class="row-actions hw-pav-actions">
           ${ctx.rowMapDesktop && !seg.isReadOnlySample ? `<button type="button" class="btn hw-btn-sm" data-row-map-edit="${hwEsc(seg.id)}" data-row-map-section="${hwEsc(seg.sectionId)}">แนวเส้น</button>` : ''}
           ${renderIconAction('map','data-hw-map-row',seg.id,{label:'ดูแผนที่'})}
          ${renderIconAction('history','data-hw-audit-entity','row:'+seg.id)}

           ${!isSynthetic && !seg.isReadOnlySample ? renderIconAction('edit','data-hw-edit-row',seg.id)+renderIconAction('delete','data-hw-remove-row',seg.id) : ''}
          </div>
         </td>
        </tr>`;
       }).join('') || '<tr><td colspan="4" class="empty">ไม่พบข้อมูลเขตทางตามเงื่อนไข — ลองปรับตัวกรองความกว้างหรือนำเข้าไฟล์ CSV</td></tr>'}
      </tbody>
     </table>
    </div>
    <div class="table-foot">
     <span>หน้า ${rowPage} / ${rowPages} (${rowSegs.length} ช่วง)</span>
     <div class="actions">
      <button type="button" class="btn" data-hw-page="row:${rowPage - 1}" ${rowPage <= 1 ? 'disabled' : ''}>ก่อนหน้า</button>
      <button type="button" class="btn" data-hw-page="row:${rowPage + 1}" ${rowPage >= rowPages ? 'disabled' : ''}>ถัดไป</button>
     </div>
    </div>
   </section>
  `;

  const mapPane = `
   <section id="hw-row-map-pane" class="card hw-map-pane" aria-label="แผนที่ชั้นข้อมูลเขตทาง">
    <div class="hw-pane-head">
     <div>
      <h2>แผนที่ชั้นข้อมูลเขตทาง (ROW Layer)</h2>
      ${selRow ? `<p class="sub">ทล. ${hwEsc(selRow.routeCode)} ตอน ${hwEsc(selRow.sectionCode)} ${hwEsc(selRow.sideLabel)} (ซ้าย ${selRow.rowWidthLeftM ?? '–'} / ขวา ${selRow.rowWidthRightM ?? '–'} ม.)</p>` : ''}
     </div>
    </div>

    ${hwMapUtilities()}
    <div class="hw-map-stage">
     <div id="hw-longdo-map" class="hw-map-frame" aria-label="แผนที่ Longdo Map แสดงชั้นข้อมูลเขตทาง"></div>
     <div class="hw-row-map-legend-overlay" data-hw-row-map-legend aria-label="สัญลักษณ์ในแผนที่เขตทาง">
 <span><i class="hw-row-legend-symbol is-center" aria-hidden="true"></i>แนวเส้นกลางถนน</span>
 <span><i class="hw-row-legend-symbol is-left" aria-hidden="true"></i>ซ้ายทาง</span>
 <span><i class="hw-row-legend-symbol is-right" aria-hidden="true"></i>ขวาทาง</span></div>
     <div id="hw-longdo-fallback" class="hw-map-fallback" hidden></div>
    </div>
   </section>
  `;

  return filterBar + kpiHTML + mobileToggle + `<div class="hw-split-layout ${mobilePane === 'map' ? 'is-mobile-map' : 'is-mobile-table'} ${mapCollapsed ? 'is-map-collapsed' : ''}" data-hw-row-layout>${tablePane}${mapPane}${hwMapEdgeButton('hw-row-map-pane',mapCollapsed,miniIcon)}</div>`;
 };

 const renderImportReview = () => {
  const impMod = globalThis.__PN_HIGHWAY_IMPORT__ || {};
  const baseMapping = impMod.DEFAULT_IMPORT_MAPPING || { maxFeatures: 25000, fields: {} };
  const overrides = imp.mappingOverrides || {};
  const mappingInput = Object.keys(overrides).length
   ? {
      fields: Object.fromEntries(
       Object.entries(overrides)
        .filter(([, src]) => String(src || '').trim() !== '')
        .map(([k, src]) => [k, { source: String(src).trim() }])
      )
     }
   : undefined;
  const mapValidation = typeof impMod.validateImportMapping === 'function'
   ? impMod.validateImportMapping(mappingInput)
   : { valid: true, errors: [], mapping: baseMapping };

  const kind = imp.kind || 'pavement_xml';
  const rowCsvReading=kind==='row_csv'&&imp.rowCsvReading;
  const isBundle = kind === 'registry_bundle';
  const parsed = imp.parsed || null;
  const normalizedRows = imp.normalizedRows || [];
  const summary = imp.summary || null;
  const activeBatch = imp.activeBatch || null;
  const activeBatchRows = imp.activeBatchRows || [];
  const batches = imp.batches || [];
  const previewFilter = imp.previewFilter || 'all';
  const bundleMerged = imp.bundleMerged || null;
  const sectionOptions = (pavVm.sectionOptions && pavVm.sectionOptions.length) ? pavVm.sectionOptions : (rowVm.sectionOptions || []);
  const fmtKm = globalThis.__PN_HIGHWAY_RULES__?.formatKmPlusFromMetres || (m => (m == null ? '–' : String(m)));

  const displayRows = activeBatch && activeBatchRows.length
   ? activeBatchRows.map(r => ({
      sourceIndex: r.row_no ?? r.rowNo,
      raw: r.raw || {},
      normalized: r.normalized || null,
      errors: Array.isArray(r.errors) ? r.errors : [],
      warnings: Array.isArray(r.warnings) ? r.warnings : [],
      targetId: r.target_id ?? null
     }))
   : normalizedRows;

  const filteredPreviewRows = displayRows.filter(r => {
   if (previewFilter === 'errors') return (r.errors || []).length > 0;
   if (previewFilter === 'warnings') return (r.warnings || []).length > 0;
   if (previewFilter === 'valid') return Boolean(r.normalized) && !(r.errors || []).length;
   return true;
  });

  const validExportRows = displayRows
   .filter(r => r.normalized && !(r.errors || []).length)
   .map(r => r.normalized);

  const fileErrors = summary?.fileErrors || parsed?.errors || [];
  const fileWarnings = summary?.fileWarnings || parsed?.warnings || [];
  const resolvedCols = parsed?.columns || {};
  const unmappedCols = fileWarnings.filter(w => String(w).startsWith('unmapped_column:'));
  const hasParsedOrBatch = isBundle
   ? Boolean(imp.bundleCsvParsed || imp.bundleZipParsed || bundleMerged)
   : Boolean(parsed || activeBatch);

  const step1Html = `
   <section class="card hw-import-card" aria-label="ขั้นตอนที่ 1 เลือกไฟล์และตั้งค่า Mapping">
    <div class="hw-pane-head">
     <div>
      <h2>1. เลือกไฟล์นำเข้า (${isBundle ? 'Roadnet CSV / Shapefile .zip' : 'CSV / GML / XML'})</h2>
      <p class="sub">${isBundle
       ? 'นำเข้าทะเบียนสายทางและตอนควบคุมพร้อมแนวเส้น GeoJSON (WGS84) และรองรับตอนไม่ต่อเนื่อง เช่น ทล.4157 ตอน 0101'
       : 'คำนวณ SHA-256 และตรวจสอบคอลัมน์บังคับแบบเข้มงวด เลือกตอนควบคุมเป้าหมายได้เมื่อไฟล์ตอนเดียวไม่มีคอลัมน์สายทาง/ตอน'}</p>
     </div>
     <div class="actions">
      <button type="button" class="btn hw-btn-sm" data-hw-action="refresh-batches">รีเฟรชชุดนำเข้า</button>
      <button type="button" class="btn hw-btn-sm" data-hw-action="clear-import" ${hasParsedOrBatch||rowCsvReading ? '' : 'disabled'}>ล้างแบบฟอร์ม</button>
     </div>
    </div>

    <div class="hw-import-controls ${isBundle ? 'is-bundle' : 'is-segment'}">
     <label class="field">ประเภทชุดข้อมูลนำเข้า
      <select id="hw-imp-kind">
       <option value="registry_bundle" ${kind === 'registry_bundle' ? 'selected' : ''}>ทะเบียนสายทางและตอนควบคุม — Roadnet CSV / Shapefile .zip</option>
       <option value="pavement_xml" ${kind === 'pavement_xml' ? 'selected' : ''}>บัญชีผิวทาง (XML/GML หรือ CSV)</option>
       <option value="row_csv" ${kind === 'row_csv' ? 'selected' : ''}>เขตทาง (ROW CSV)</option>
      </select>
     </label>
     ${isBundle ? `
      <label class="field">เวอร์ชันชุดข้อมูลอ้างอิง (ไม่บังคับ)
       <input type="text" id="hw-imp-dataset-ver" placeholder="เช่น Roadnet-2569" value="${hwEsc(imp.sourceDatasetVersion || '')}">
      </label>
     ` : `
      <label class="field">ตอนควบคุมเป้าหมาย (สำหรับไฟล์ตอนเดียวที่ไม่มีคอลัมน์สายทาง/ตอน)
       <select id="hw-imp-default-section">
        <option value="">ใช้คอลัมน์สายทาง/ตอนในไฟล์ (ไม่กำหนดตอนเป้าหมาย)</option>
        ${sectionOptions.map(o => `<option value="${hwEsc(o.id)}" ${String(imp.defaultSectionId || '') === String(o.id) ? 'selected' : ''}>${hwEsc(o.label)}</option>`).join('')}
       </select>
      </label>
      ${kind!=='row_csv'?`<label class="field">ฝั่งทางเริ่มต้น (เมื่อไฟล์ไม่ระบุ)
       <select id="hw-imp-default-side">
        <option value="both" ${(imp.defaultSide || 'both') === 'both' ? 'selected' : ''}>ทั้งสองฝั่ง (both)</option>
        <option value="left" ${imp.defaultSide === 'left' ? 'selected' : ''}>ซ้ายทาง (left)</option>
        <option value="right" ${imp.defaultSide === 'right' ? 'selected' : ''}>ขวาทาง (right)</option>
       </select>
      </label>`:''}
      <label class="field">เวอร์ชันชุดข้อมูลอ้างอิง (ไม่บังคับ)
       <input type="text" id="hw-imp-dataset-ver" ${rowCsvReading ? 'disabled' : ''} placeholder="เช่น 2569-Q1" value="${hwEsc(imp.sourceDatasetVersion || '')}">
      </label>
     `}
    </div>

    ${isBundle ? `
     <div class="hw-bundle-pickers">
      <div class="hw-file-drop">
       <label class="hw-file-label" for="hw-imp-bundle-csv">
        <strong>1ก. ไฟล์ทะเบียนตอนควบคุม Roadnet CSV (.csv)</strong>
        <span class="sub">นำเข้าเฉพาะข้อมูลทะเบียน ไม่ต้องแนบแนวเส้น และไม่เปลี่ยนเส้นเดิม คงเลขศูนย์นำหน้า (0042, 0043)</span>
       </label>
       <input type="file" id="hw-imp-bundle-csv" accept=".csv,text/csv">
       ${imp.bundleCsvFileName ? `<div class="hw-file-meta"><span>ไฟล์ CSV: <strong>${hwEsc(imp.bundleCsvFileName)}</strong></span><span>พบ ${hwEsc(imp.bundleCsvParsed?.records?.length ?? 0)} ตอนควบคุม</span></div>` : ''}
      </div>
      <div class="hw-file-drop">
       <label class="hw-file-label" for="hw-imp-bundle-zip">
        <strong>1ข. ไฟล์แนวเส้น Shapefile ZIP (.zip)</strong>
        <span class="sub">นำเข้าแนวเส้นแยกจาก CSV ต้องมี .shp + .dbf + .prj (WGS84 / EPSG:4326) และรองรับ .cpg</span>
       </label>
       <input type="file" id="hw-imp-bundle-zip" accept=".zip,application/zip,application/x-zip-compressed">
       ${imp.bundleZipFileName ? `<div class="hw-file-meta"><span>ไฟล์ ZIP: <strong>${hwEsc(imp.bundleZipFileName)}</strong></span><span>พบ ${hwEsc(imp.bundleZipParsed?.records?.length ?? 0)} ฟีเจอร์ (CRS: ${hwEsc(imp.bundleZipParsed?.crs || 'ไม่ระบุ')}, ${hwEsc(imp.bundleZipParsed?.encoding || 'utf-8')})</span></div>` : ''}
      </div>
     </div>
    ` : `
     <div class="hw-file-drop">
      <label class="hw-file-label" for="hw-import-file">
       <strong>เลือกไฟล์นำเข้า (.csv, .xml, .gml)</strong>
       <span class="sub">รองรับ UTF-8 BOM ภาษาไทย ตัวคั่น , ; Tab และ GML/XML สูงสุด ${hwEsc(mapValidation.mapping?.maxFeatures || 25000)} รายการ</span>
      </label>
      <input type="file" id="hw-import-file" accept=".csv,.xml,.gml,text/csv,application/xml,text/xml">
      ${imp.fileName ? `<div class="hw-file-meta"><span>ไฟล์: <strong>${hwEsc(imp.fileName)}</strong></span><span class="tabular-nums">SHA-256: <code title="${hwEsc(imp.fileSha256 || '')}">${hwEsc((imp.fileSha256 || '').slice(0, 16))}…</code></span></div>` : ''}
     </div>
    `}

    ${rowCsvReading ? '<div class="notice" role="status">กำลังอ่านไฟล์เขตทางใหม่ กรุณารอก่อนพักหรือยืนยันข้อมูล</div>' : ''}
    ${imp.error ? `<div class="notice" role="alert">${hwEsc(imp.error)}</div>` : ''}

    ${isBundle ? '' : `
     <details class="hw-mapping-details" ${fileErrors.length || unmappedCols.length ? 'open' : ''}>
      <summary>ตั้งค่าการจับคู่คอลัมน์ (Mapping Config: ${Object.keys(mapValidation.mapping?.fields || {}).length} ฟิลด์, ${mapValidation.valid ? 'ถูกต้อง' : 'พบข้อผิดพลาด'})</summary>
      <div class="hw-mapping-toolbar">
       <span class="sub">ระบุชื่อคอลัมน์/แท็กต้นทางแบบเจาะจงหากชื่อไม่ตรงกับ Alias เริ่มต้น (เว้นว่างเพื่อใช้ Alias อัตโนมัติ)</span>
       <div class="actions">
        <button type="button" class="btn hw-btn-sm primary" data-hw-action="apply-mapping" ${rowCsvReading ? 'disabled' : ''}>ใช้ Mapping และตรวจไฟล์ใหม่</button>
        <button type="button" class="btn hw-btn-sm" data-hw-action="reset-mapping" ${rowCsvReading ? 'disabled' : ''}>คืนค่าเริ่มต้น</button>
       </div>
      </div>
      <div class="table-scroll">
       <table class="tbl operational-table hw-mapping-table" data-table-owner="highways-mapping">
        <thead>
         <tr>
          <th>ฟิลด์มาตรฐาน</th>
          <th>สถานะ</th>
          <th>ชื่อคอลัมน์กำหนดเอง (Source)</th>
          <th>ผลจับคู่จากไฟล์ล่าสุด</th>
          <th>Alias ที่รองรับ</th>
         </tr>
        </thead>
        <tbody>
         ${Object.entries(mapValidation.mapping?.fields || {}).map(([key, def]) => {
          const matchedCol = resolvedCols[key] || '';
          const isMissingReq = fileErrors.some(e => e === `missing_required_field:${key}`);
          const isAmbig = fileErrors.some(e => e.startsWith(`ambiguous_mapping:${key}:`));
          return `<tr>
           <td><code>${hwEsc(key)}</code></td>
           <td><span class="pill ${def.required ? 'warn' : ''}">${def.required ? 'บังคับ' : 'ทางเลือก'}</span></td>
           <td><input type="text" class="hw-map-input" data-hw-map-source="${hwEsc(key)}" ${rowCsvReading ? 'disabled' : ''} placeholder="อัตโนมัติ" value="${hwEsc(overrides[key] || '')}"></td>
           <td>${isAmbig ? renderPnStatusBadge('danger','กำกวม') : isMissingReq ? renderPnStatusBadge('danger','ไม่พบคอลัมน์') : matchedCol ? `<span class="pill">จับคู่: ${hwEsc(matchedCol)}</span>` : '<span class="sub">–</span>'}</td>
           <td class="sub">${hwEsc((def.aliases || []).slice(0, 6).join(', '))}${(def.aliases || []).length > 6 ? '…' : ''}</td>
          </tr>`;
         }).join('')}
        </tbody>
       </table>
      </div>
     </details>
    `}
   </section>
  `;

  let step2Html = '';
  if (isBundle && bundleMerged) {
   const mRoutes = bundleMerged.routes || [];
   const mSections = bundleMerged.sections || [];
   const mErrors = bundleMerged.errors || [];
   const mWarnings = bundleMerged.warnings || [];
   const withGeomCount = mSections.filter(s => s.hasGeometry).length;
   const totalBundleKm = mSections.reduce((sum, s) => sum + ((s.km_end_m - s.km_start_m) / 1000), 0);
   const secCodeCounts = new Map();
   for (const s of mSections) {
    const k = `${s.route_code}|${s.section_code}`;
    secCodeCounts.set(k, (secCodeCounts.get(k) || 0) + 1);
   }
   step2Html = `
    <section class="card hw-import-card" aria-label="ขั้นตอนที่ 2 พรีวิวสายทางและตอนควบคุม">
     <div class="hw-pane-head">
      <div>
       <h2>2. พรีวิวทะเบียนสายทางและตอนควบคุมก่อนนำเข้า (${mRoutes.length} สายทาง · ${mSections.length} ตอน)</h2>
       <p class="sub">${imp.bundleZipParsed ? 'ตรวจแนวเส้นจาก Shapefile ZIP แยกจากไฟล์ทะเบียน' : 'ตรวจข้อมูลทะเบียนจาก CSV เท่านั้น ไม่แก้ไขแนวเส้นเดิม'}</p>
      </div>
     </div>

     <div class="hw-import-summary-strip">
      <span class="pill">สายทาง ${mRoutes.length} สายทาง</span>
      <span class="pill">ตอนควบคุม ${mSections.length} ตอน</span>
      <span class="pill">มีแนวเส้น GeoJSON ${withGeomCount} ตอน</span>
      <span class="pill tabular-nums">ระยะทางรวม ${totalBundleKm.toFixed(3)} กม.</span>
      <span class="pill ${mErrors.length ? 'danger' : ''}">ข้อผิดพลาด ${mErrors.length}</span>
      <span class="pill ${mWarnings.length ? 'warn' : ''}">คำเตือน ${mWarnings.length}</span>
     </div>

     ${imp.bundleCommitResult ? `
      <div class="hw-alert-box is-success" role="status">
       <strong>นำเข้าทะเบียนทางหลวงสำเร็จ:</strong> บันทึก ${hwEsc(imp.bundleCommitResult.routesCount)} สายทาง, ${hwEsc(imp.bundleCommitResult.sectionsCount)} ตอนควบคุม (มีแนวเส้น ${hwEsc(imp.bundleCommitResult.withGeomCount)} ตอน)
      </div>
     ` : ''}

     ${mErrors.length ? `
      <div class="hw-alert-box is-error" role="alert">
       <strong>พบข้อผิดพลาด (ต้องแก้ไขก่อนนำเข้า)</strong>
       <ul>${mErrors.slice(0, 20).map(e => `<li>${hwEsc(hwIssueLabel(e))}</li>`).join('')}</ul>
      </div>
     ` : ''}

     ${mWarnings.length ? `
      <div class="hw-alert-box is-warn" role="status">
       <strong>คำเตือน (${mWarnings.length})</strong>
       <ul>${mWarnings.slice(0, 15).map(w => `<li>${hwEsc(hwIssueLabel(w))}</li>`).join('')}</ul>
      </div>
     ` : ''}

     <h3 class="hw-subtable-title">สายทางหลวงที่จะบันทึก (${mRoutes.length})</h3>
     <div class="table-scroll">
      <table class="tbl operational-table hw-table" data-table-owner="highways-bundle-routes">
       <thead>
        <tr>
         <th>รหัสสายทาง</th>
         <th>ชื่อสายทางทางการ</th>
         <th>แหล่งที่มา</th>
        </tr>
       </thead>
       <tbody>
        ${mRoutes.slice(0, 60).map(r => `<tr>
         <td><strong>${hwEsc(r.route_code)}</strong></td>
         <td>${hwEsc(r.official_name)}</td>
         <td class="sub">${hwEsc(r.source_system || 'doh_roadnet')}</td>
        </tr>`).join('') || '<tr><td colspan="3" class="empty">ไม่พบสายทาง</td></tr>'}
       </tbody>
      </table>
     </div>
     ${mRoutes.length > 60 ? `<p class="sub">แสดง 60 สายทางแรกจากทั้งหมด ${mRoutes.length} สายทาง</p>` : ''}

     <h3 class="hw-subtable-title">ตอนควบคุมและแนวเส้นที่จะบันทึก (${mSections.length})</h3>
     <div class="table-scroll">
      <table class="tbl operational-table hw-table" data-table-owner="highways-bundle-sections">
       <thead>
        <tr>
         <th>สายทาง</th>
         <th>รหัสตอน</th>
         <th>ชื่อตอนควบคุม</th>
         <th>ช่วง กม. (ระยะทาง)</th>
         <th>แนวเส้น GeoJSON</th>
        </tr>
       </thead>
       <tbody>
        ${mSections.slice(0, 100).map(s => {
         const isDiscontinuous = (secCodeCounts.get(`${s.route_code}|${s.section_code}`) || 0) > 1;
         return `<tr>
          <td><strong>ทล. ${hwEsc(s.route_code)}</strong></td>
          <td><strong>${hwEsc(s.section_code)}</strong>${isDiscontinuous ? '<div class="sub">'+renderPnStatusBadge('warning','ตอนไม่ต่อเนื่อง')+'</div>' : ''}</td>
          <td>${hwEsc(s.section_name)}<div class="sub">${hwEsc([s.origin_name, s.destination_name].filter(Boolean).join(' – ') || '–')}</div></td>
          <td class="tabular-nums"><strong>${hwEsc(fmtKm(s.km_start_m))} – ${hwEsc(fmtKm(s.km_end_m))}</strong><div class="sub">${hwEsc(Number(s.length_km ?? ((s.km_end_m - s.km_start_m) / 1000)).toFixed(3))} กม.</div></td>
          <td>${s.hasGeometry && s.referenceGeom ? `<span class="pill">${hwEsc(s.referenceGeom.type)}</span>` : renderPnStatusBadge('warning','ไม่มีแนวเส้น')}</td>
         </tr>`;
        }).join('') || '<tr><td colspan="5" class="empty">ไม่พบตอนควบคุม</td></tr>'}
       </tbody>
      </table>
     </div>
     ${mSections.length > 100 ? `<p class="sub">แสดง 100 ตอนแรกจากทั้งหมด ${mSections.length} ตอน</p>` : ''}

     <div class="hw-stage-bar">
      <div class="hw-stage-status">
       <span class="sub">${mErrors.length ? 'กรุณาแก้ไขข้อผิดพลาดก่อนยืนยันนำเข้า' : (isSynthetic ? 'โหมด Local Fallback — บันทึกเข้าทะเบียนจำลองในเบราว์เซอร์' : 'พร้อมบันทึกเข้าสู่ฐานข้อมูลทะเบียนทางหลวงจริง (upsertHighwayRouteCloud + upsertHighwaySectionCloud)')}</span>
      </div>
      <div class="actions">
       <button type="button" class="btn primary" data-hw-action="commit-bundle" ${(mErrors.length || (!mRoutes.length && !mSections.length) || imp.busy) ? 'disabled' : ''}>ยืนยันนำเข้าทะเบียนสายทางและตอนควบคุม (${mRoutes.length} สายทาง / ${mSections.length} ตอน)</button>
      </div>
     </div>
    </section>
   `;
  } else if (!isBundle && hasParsedOrBatch) {
   step2Html = `
    <section class="card hw-import-card" aria-label="ขั้นตอนที่ 2 ผลตรวจสอบและข้อผิดพลาด">
     <div class="hw-pane-head">
      <div>
       <h2>2. ผลการตรวจสอบข้อมูลก่อนนำเข้า (${activeBatch ? `ชุด #${hwEsc(activeBatch.id)}` : 'พรีวิวในเบราว์เซอร์'})</h2>
       <p class="sub">${parsed ? `รูปแบบ ${hwEsc(parsed.format.toUpperCase())}${parsed.delimiter ? ` (delimiter "${hwEsc(parsed.delimiter === '\t' ? 'TAB' : parsed.delimiter)}")` : ''}` : ''}${activeBatch ? ` · สถานะ: ${hwEsc(hwBatchStatusMeta(activeBatch.status).label)}` : ''}</p>
      </div>
      <div class="actions">
       <button type="button" class="btn hw-btn-sm" data-hw-export="import-csv" ${validExportRows.length ? '' : 'disabled'}>ส่งออก CSV (ที่ผ่าน)</button>
       <button type="button" class="btn hw-btn-sm" data-hw-export="import-geojson" ${validExportRows.length ? '' : 'disabled'}>ส่งออก GeoJSON</button>
      </div>
     </div>

     ${summary ? `
      <div class="hw-import-summary-strip">
       <span class="pill">ทั้งหมด ${summary.total} แถว</span>
       <span class="pill">ผ่านเกณฑ์ ${summary.valid} แถว</span>
       <span class="pill ${summary.invalid ? 'danger' : ''}">พบข้อผิดพลาด ${summary.invalid} แถว</span>
       <span class="pill">มีแนวเส้น GeoJSON ${summary.withGeometry} แถว</span>
       <span class="pill tabular-nums">ระยะทางที่ผ่าน ${kind==='row_csv'?pnRowChainage.distanceKm(summary.totalLengthM):(summary.totalLengthM/1000).toFixed(3)} กม.</span>
      </div>
     ` : ''}

     ${fileErrors.length ? `
      <div class="hw-alert-box is-error" role="alert">
       <strong>พบข้อผิดพลาดระดับไฟล์ / Mapping (ต้องแก้ไขก่อน Stage)</strong>
       <ul>${fileErrors.map(e => `<li>${hwEsc(hwIssueLabel(e))}</li>`).join('')}</ul>
      </div>
     ` : ''}

     ${fileWarnings.length ? `
      <div class="hw-alert-box is-warn" role="status">
       <strong>คำเตือนระดับไฟล์ / คอลัมน์ที่ไม่ได้จับคู่ (${fileWarnings.length})</strong>
       <ul>${fileWarnings.map(w => `<li>${hwEsc(hwIssueLabel(w))}</li>`).join('')}</ul>
      </div>
     ` : ''}

     <div class="hw-preview-filters" role="group" aria-label="กรองแถวพรีวิว">
      <button type="button" class="btn hw-btn-sm ${previewFilter === 'all' ? 'primary' : ''}" data-hw-imp-filter="all">ทั้งหมด (${displayRows.length})</button>
      <button type="button" class="btn hw-btn-sm ${previewFilter === 'errors' ? 'primary' : ''}" data-hw-imp-filter="errors">มีข้อผิดพลาด (${displayRows.filter(r => (r.errors || []).length).length})</button>
      <button type="button" class="btn hw-btn-sm ${previewFilter === 'warnings' ? 'primary' : ''}" data-hw-imp-filter="warnings">มีคำเตือน (${displayRows.filter(r => (r.warnings || []).length).length})</button>
      <button type="button" class="btn hw-btn-sm ${previewFilter === 'valid' ? 'primary' : ''}" data-hw-imp-filter="valid">พร้อมนำเข้า (${displayRows.filter(r => r.normalized && !(r.errors || []).length).length})</button>
     </div>

     <div class="table-scroll">
      <table class="tbl operational-table hw-table" data-table-owner="highways-import-preview">
       <thead>
        <tr>
         <th class="num">แถว</th>
         <th>สายทาง / ตอน</th>
         <th>ช่วง กม.</th>
         <th>รายละเอียด</th>
         <th>ประเภททาง / ช่องจราจร / สถานะต้นทาง</th>
         <th>แนวเส้น GeoJSON</th>
         <th>ผลตรวจสอบ (Errors / Warnings)</th>
        </tr>
       </thead>
       <tbody>
        ${filteredPreviewRows.slice(0, 100).map(r => {
         const n = r.normalized;
         const errs = r.errors || [];
         const warns = r.warnings || [];
         const rawRoute = n?.route_code ?? r.raw?.route_code ?? r.raw?.['หมายเลขทางหลวง'] ?? '–';
         const rawSec = n?.section_code ?? r.raw?.section_code ?? r.raw?.['ตอนควบคุม'] ?? '–';
         const formatStation=kind==='row_csv'?pnRowChainage.format:fmtKm;
         const kmStr = n ? `${formatStation(n.km_start_m)} – ${formatStation(n.km_end_m)}` : `${r.raw?.km_start ?? r.raw?.['เริ่ม'] ?? r.raw?.['กม. เริ่มต้น'] ?? '–'} – ${r.raw?.km_end ?? r.raw?.['สิ้นสุด'] ?? r.raw?.['กม. สิ้นสุด'] ?? '–'}`;
         const detailText = n
          ? (kind === 'row_csv'
             ? `ซ้าย ${n.row_width_left_m ?? '–'} / ขวา ${n.row_width_right_m ?? '–'} ม. (รวม ${n.row_width_left_m!=null&&n.row_width_right_m!=null ? +(Number(n.row_width_left_m)+Number(n.row_width_right_m)).toFixed(2) : '–'} ม.)`
             : `${n.surface_type || '–'}, กว้างรวม ${n.width_m != null ? `${n.width_m} ม.` : '–'}`)
          : '–';
         const extraColHtml = n
          ? (kind === 'row_csv'
             ? `<div>${n.source_status ? `<span class="pill">${hwEsc(n.source_status)}</span>` : '<span class="sub">–</span>'}</div><div class="sub">${hwEsc(n.legal_reference || n.note || '–')}</div>`
             : `<div>${hwEsc(n.road_type || n.lane || '–')}${n.road_form ? ` · ${hwEsc(n.road_form)}` : ''}</div><div class="sub">ช่อง: ${n.lanes_total != null ? `${hwEsc(n.lanes_total)} (${hwEsc(n.lanes_left ?? '–')}/${hwEsc(n.lanes_right ?? '–')})` : '–'}${n.source_status ? ` · ${hwEsc(n.source_status)}` : ''}</div>`)
          : '<span class="sub">–</span>';
         return `<tr class="${errs.length ? 'hw-row-error' : ''}">
          <td class="num tabular-nums">${hwEsc(r.sourceIndex)}</td>
          <td><strong>${hwEsc(rawRoute)}</strong> / ${hwEsc(rawSec)}${n?.section_id ? `<div class="sub">เชื่อม ${hwEsc(n.section_id)}</div>` : ''}</td>
          <td class="tabular-nums">${hwEsc(kmStr)}</td>
          <td>${hwEsc(detailText)}</td>
          <td>${extraColHtml}</td>
          <td>${n?.geometry ? `<span class="pill">${hwEsc(n.geometry.type)}</span>` : '<span class="sub">ไม่มี</span>'}</td>
          <td>
           ${errs.length ? `<div class="hw-issue-list">${errs.map(e => `<span class="pill danger">${hwEsc(hwIssueLabel(e))}</span>`).join('')}</div>` : '<span class="pill">ผ่านเกณฑ์</span>'}
           ${warns.length ? `<div class="hw-issue-list">${warns.map(w => `<span class="pill warn">${hwEsc(hwIssueLabel(w))}</span>`).join('')}</div>` : ''}
          </td>
         </tr>`;
        }).join('') || '<tr><td colspan="7" class="empty">ไม่มีแถวตามตัวกรองที่เลือก</td></tr>'}
       </tbody>
      </table>
     </div>
     ${filteredPreviewRows.length > 100 ? `<p class="sub">แสดง 100 แถวแรกจากทั้งหมด ${filteredPreviewRows.length} แถว</p>` : ''}

     <div class="hw-stage-bar">
      <div class="hw-stage-status">
       ${activeBatch
        ? `${renderPnStatusBadge(activeBatch.status==='committed'?'success':activeBatch.status==='discarded'?'danger':'warning',hwBatchStatusMeta(activeBatch.status).label)} <span class="sub">นำเข้าสำเร็จ ${activeBatch.committed_count ?? 0}, ข้าม ${activeBatch.skipped_count ?? 0}, ข้อผิดพลาด ${activeBatch.error_count ?? 0}</span>`
        : `<span class="sub">${summary?.canStage ? 'พร้อมส่งเข้าพื้นที่พักข้อมูล (Stage) เพื่อตรวจสอบซ้ำและยืนยันนำเข้า' : 'ไม่สามารถ Stage ได้จนกว่าจะแก้ไขข้อผิดพลาดระดับไฟล์'}</span>`}
      </div>
      <div class="actions">
       <button type="button" class="btn primary" data-hw-action="stage-import" ${(!summary?.canStage || imp.busy || rowCsvReading || activeBatch?.status === 'staged') ? 'disabled' : ''}>1. พักข้อมูล (Stage)</button>
       <button type="button" class="btn primary" data-hw-action="commit-import" ${(!activeBatch || activeBatch.status !== 'staged' || imp.busy || rowCsvReading || imp.blockedRowBatches?.has(activeBatch.id)) ? 'disabled' : ''}>2. ยืนยันนำเข้า (Commit)</button>
       <button type="button" class="btn danger" data-hw-action="discard-import" ${(!activeBatch || activeBatch.status !== 'staged' || imp.busy || rowCsvReading) ? 'disabled' : ''}>ยกเลิกชุดนำเข้า (Discard)</button>
      </div>
     </div>
    </section>
   `;
  }

  const step3Html = `
   <section class="card hw-import-card" aria-label="ประวัติชุดนำเข้าข้อมูลทางหลวง">
    <div class="hw-pane-head">
     <div>
      <h2>3. ประวัติชุดนำเข้า (Import Batches)</h2>
      <p class="sub">${isSynthetic ? 'โหมด Local Fallback — ข้อมูลนำเข้าพักอยู่ในหน่วยความจำเบราว์เซอร์ (ไม่เขียนข้อมูลตัวอย่างลง Supabase)' : 'เชื่อมต่อกับตาราง doh_highway_import_batches บนฐานข้อมูล'}</p>
     </div>
    </div>
    <div class="table-scroll">
     <table class="tbl operational-table hw-table" data-table-owner="highways-import-batches">
      <thead>
       <tr>
        <th>ไฟล์ / SHA-256</th>
        <th>ประเภท</th>
        <th>สถานะ</th>
        <th class="num">แถว / ผ่าน / ข้าม / ผิดพลาด</th>
        <th>เวลาสร้าง</th>
        <th>จัดการ</th>
       </tr>
      </thead>
      <tbody>
       ${batches.map(b => {
        const meta = hwBatchStatusMeta(b.status);
        return `<tr>
         <td><strong>${hwEsc(b.file_name)}</strong><div class="sub"><code>${hwEsc((b.file_sha256 || '').slice(0, 16))}…</code></div></td>
         <td>${hwEsc(b.kind)}</td>
         <td>${renderPnStatusBadge(meta.cls==='danger'?'danger':meta.cls==='warn'?'warning':'success',meta.label)}</td>
         <td class="num tabular-nums">${hwEsc(b.row_count ?? 0)} / ${hwEsc(b.committed_count ?? 0)} / ${hwEsc(b.skipped_count ?? 0)} / ${hwEsc(b.error_count ?? 0)}</td>
         <td class="sub">${hwEsc(hwFormatAuditTime(b.created_at))}</td>
         <td>
          <div class="row-actions">
           <button type="button" class="btn hw-btn-sm" data-hw-open-batch="${hwEsc(b.id)}" ${rowCsvReading ? 'disabled' : ''}>เปิดดู</button>
           ${b.status === 'staged' ? `<button type="button" class="btn hw-btn-sm primary" data-hw-commit-batch="${hwEsc(b.id)}" ${rowCsvReading||imp.blockedRowBatches?.has(b.id) ? 'disabled' : ''}>Commit</button><button type="button" class="btn hw-btn-sm danger" data-hw-discard-batch="${hwEsc(b.id)}" ${rowCsvReading ? 'disabled' : ''}>Discard</button>` : ''}
          </div>
         </td>
        </tr>`;
       }).join('') || '<tr><td colspan="6" class="empty">ยังไม่มีประวัติชุดนำเข้า</td></tr>'}
      </tbody>
     </table>
    </div>
   </section>
  `;

  return step1Html + step2Html + step3Html;
 };

 const renderAuditDrawer = () => {
  const dr = hs.auditDrawer || { open: false };
  if (!dr.open) return '';
  const items = Array.isArray(dr.items) ? dr.items : [];
  return `
   <div class="hw-drawer-backdrop" data-hw-close-audit="true"></div>
   <aside class="hw-audit-drawer" role="dialog" aria-modal="true" aria-labelledby="hw-audit-drawer-title">
    <div class="hw-drawer-head">
     <div>
      <h2 id="hw-audit-drawer-title">${hwEsc(dr.title || 'ประวัติการแก้ไขทะเบียนทางหลวง')}</h2>
     </div>
     <button type="button" class="btn-ghost icon-close" data-hw-close-audit="true" aria-label="ปิดประวัติ">${miniIcon('close')}</button>
    </div>
    <div class="hw-drawer-body" aria-busy="${dr.loading?'true':'false'}">
     ${dr.loading?'<p role="status">กำลังโหลดประวัติ…</p>':''}
     ${dr.error?`<p role="alert">${hwEsc(dr.error)}</p><button type="button" class="btn" data-hw-audit-retry>ลองใหม่</button>`:''}
     ${items.map(item => `
      <article class="hw-audit-entry">
       <header class="hw-audit-entry-head">
        <span class="pill">${hwEsc(hwAuditActionLabel(item.action))}</span>
        <time class="sub">${hwEsc(hwFormatAuditTime(item.changedAt ?? item.changed_at))}</time>
       </header>
       ${hwRenderAuditDiff(item.beforeDoc ?? item.before_doc, item.afterDoc ?? item.after_doc,item.action)}
      </article>
     `).join('') || (!dr.loading&&!dr.error?'<p class="empty">ไม่พบประวัติที่ระบบบันทึกไว้สำหรับรายการนี้</p>':'')}
     ${dr.nextOffset!=null&&!dr.loading&&!dr.error?'<button type="button" class="btn" data-hw-audit-more>ดูรายการก่อนหน้า</button>':''}
    </div>
    <div class="dialog-actions hw-drawer-foot">
     <button type="button" class="btn" data-hw-close-audit="true">ปิด</button>
    </div>
   </aside>
  `;
 };

 const bodyHTML = activeTab === 'routes'
  ? renderRoutesTab()
  : activeTab === 'sections'
   ? renderSectionsTab()
   : activeTab === 'pavement'
    ? renderPavementTab()
    : activeTab === 'row'
     ? renderRowTab()
     : renderSearchTab();

 return header(
  'ทะเบียนทางหลวง',
  'ค้นหาสายทาง ตอนควบคุม บัญชีผิวทาง เขตทาง และแผนที่แนวเส้นทางหลวง'
 )
  + tabsHTML
  + sourceNoticeHTML
  + emptyReadyCardHTML
  + bodyHTML
  + (hs.importDialogOpen?`<dialog class="hw-dataset-import-dialog" data-hw-import-dialog aria-labelledby="hw-dataset-import-title"><div class="dialog-head"><h2 id="hw-dataset-import-title">นำเข้าข้อมูลทะเบียนทางหลวง</h2><button type="button" class="btn pn-icon-action" data-hw-close-import-dialog aria-label="ปิดหน้าต่าง">${miniIcon('close')}</button></div><div class="dialog-body">${renderImportReview()}</div></dialog>`:'')
  + renderAuditDrawer();
};

