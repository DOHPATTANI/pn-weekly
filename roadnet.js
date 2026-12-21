// Pure Phase 1 Highway Registry rules, configuration validation, KM integer-metre math,
// GeoJSON Thailand-bounds validation, and synthetic read-only fixtures.
// Zero DOM access, zero network calls, zero parameter mutation.

export function canManageHighwayRoadManager({synthetic} = {}) {
 return !synthetic;
}

const ROADNET_SAMPLE_SOURCES=new Set(['synthetic_phase1_sample','synthetic_phase2_sample']);
/** Test explicit source markers, never a real record's name or arbitrary ID.
 * @param {object} row Roadnet row. @returns {boolean} Whether it is a marked sample. */
function isMarkedRoadnetSample(row){
 return row?.isReadOnlySample===true||ROADNET_SAMPLE_SOURCES.has(row?.source_system)||ROADNET_SAMPLE_SOURCES.has(row?.sourceSystem);
}
/** Keep real registry rows and derive only known, non-canonical excluded IDs.
 * @param {object} data Registry response. @returns {object} Filtered registry and explicit exclusions. */
export function filterRoadnetSampleRegistry(data){
 const id=row=>String(row?.id??'');
 const removed=(all,kept)=>{const live=new Set(kept.map(id));return new Set(all.map(id).filter(x=>x&&!live.has(x)));};
 const routes=data.routes.filter(r=>!isMarkedRoadnetSample(r));
 const routeIds=removed(data.routes,routes);
 const sections=data.sections.filter(r=>!isMarkedRoadnetSample(r)&&!routeIds.has(String(r?.routeId??r?.route_id??'')));
 return {registry:{...data,routes,sections,audit:Array.isArray(data.audit)?data.audit:[]},
  excluded:{routeIds,sectionIds:removed(data.sections,sections)}};
}
/** Remove marked samples and their known dependents without rejecting unknown references.
 * @param {object[]} rows Ledger response. @param {object} [excluded] Filtered parent IDs. @returns {object[]} Real rows. */
export function filterRoadnetSampleSegments(rows,excluded){
 return Array.isArray(rows)?rows.filter(r=>!isMarkedRoadnetSample(r)
  &&!excluded?.routeIds.has(String(r?.routeId??r?.route_id??''))
  &&!excluded?.sectionIds.has(String(r?.sectionId??r?.section_id??''))):[];
}

export const DEFAULT_HIGHWAY_CONFIG = Object.freeze({
 defaultProvince: 'ปัตตานี',
 defaultOwnerCode: 'DOH',
 pageSize: 25,
 longdoApiKey: 'f5838f4ecb48ed60d79e6f93d52e5a9a',
 mapCenter: Object.freeze({ lon: 101.2508, lat: 6.8691 }),
 mapZoom: 10,
 features: Object.freeze({
  highwayRegistry: true,
  longdoMap: true,
  phase2PavementPreview: false,
  phase2RowPreview: false
 })
});

const HIGHWAY_TH_BOUNDS = Object.freeze({
 minLon: 96,
 maxLon: 107,
 minLat: 4,
 maxLat: 22
});

const VALID_KM_DIRECTIONS = new Set(['ascending', 'reversed', 'unconfirmed']);

/** Validate and normalize highway workspace configuration without mutating input.
 * @param {object} [raw] Candidate configuration overrides.
 * @returns {object} Validated configuration with safe defaults.
 */
export function validateHighwayConfig(raw) {
 const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
 const rawProvince = typeof src.defaultProvince === 'string' ? src.defaultProvince.normalize('NFKC').trim() : '';
 const rawOwner = typeof src.defaultOwnerCode === 'string' ? src.defaultOwnerCode.normalize('NFKC').trim() : '';

 const parsedPageSize = Number(src.pageSize);
 const pageSize = Number.isInteger(parsedPageSize) && parsedPageSize >= 1 && parsedPageSize <= 200
  ? parsedPageSize
  : DEFAULT_HIGHWAY_CONFIG.pageSize;

 const longdoApiKey = Object.hasOwn(src, 'longdoApiKey') && typeof src.longdoApiKey === 'string'
  ? src.longdoApiKey.trim()
  : DEFAULT_HIGHWAY_CONFIG.longdoApiKey;

 const rawCenter = src.mapCenter && typeof src.mapCenter === 'object' && !Array.isArray(src.mapCenter) ? src.mapCenter : null;
 const lon = rawCenter ? Number(rawCenter.lon) : NaN;
 const lat = rawCenter ? Number(rawCenter.lat) : NaN;
 const centerValid = Number.isFinite(lon) && Number.isFinite(lat)
  && lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90
  && !(lon >= HIGHWAY_TH_BOUNDS.minLat && lon <= HIGHWAY_TH_BOUNDS.maxLat && lat >= HIGHWAY_TH_BOUNDS.minLon && lat <= HIGHWAY_TH_BOUNDS.maxLon);

 const parsedZoom = Number(src.mapZoom);
 const mapZoom = Number.isFinite(parsedZoom) && parsedZoom >= 1 && parsedZoom <= 20
  ? Math.round(parsedZoom)
  : DEFAULT_HIGHWAY_CONFIG.mapZoom;

 const rawFeatures = src.features && typeof src.features === 'object' && !Array.isArray(src.features) ? src.features : {};
 const features = { ...DEFAULT_HIGHWAY_CONFIG.features };
 for (const key of Object.keys(DEFAULT_HIGHWAY_CONFIG.features)) {
  if (typeof rawFeatures[key] === 'boolean') features[key] = rawFeatures[key];
 }

 return {
  defaultProvince: rawProvince || DEFAULT_HIGHWAY_CONFIG.defaultProvince,
  defaultOwnerCode: rawOwner || DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode,
  pageSize,
  longdoApiKey,
  mapCenter: centerValid
   ? { lon, lat }
   : { ...DEFAULT_HIGHWAY_CONFIG.mapCenter },
  mapZoom,
  features
 };
}

/** Normalize route or control-section code while strictly preserving leading zeros.
 * @param {string|number|null|undefined} val Raw code input.
 * @returns {string} NFKC-normalized trimmed string.
 */
export function normalizeHighwayCodeInput(val) {
 if (val === null || val === undefined) return '';
 return String(val).normalize('NFKC').trim();
}

/** Derive fuzzy search key by stripping leading zeros only ('0043' -> '43', '0000' -> '0').
 * Never use this to overwrite stored codes.
 * @param {string|number|null|undefined} val Raw code input.
 * @returns {string} Search key without leading zeros.
 */
export function highwayCodeSearchKey(val) {
 const normalized = normalizeHighwayCodeInput(val);
 if (!normalized) return '';
 if (/^0+$/.test(normalized)) return '0';
 return normalized.replace(/^0+(?=\d)/, '');
}

/** Match a stored highway/section code against a query, ignoring leading zeros on numeric prefixes.
 * Empty query matches all records.
 * @param {string|null|undefined} storedCode Stored canonical code (e.g. '0043', '0302').
 * @param {string|null|undefined} queryCode User query (e.g. '43', '0043', '302').
 * @returns {boolean} True when codes match.
 */
export function highwayCodeMatches(storedCode, queryCode) {
 const q = normalizeHighwayCodeInput(queryCode);
 if (!q) return true;
 const s = normalizeHighwayCodeInput(storedCode);
 if (!s) return false;
 if (s.toLowerCase() === q.toLowerCase()) return true;
 return highwayCodeSearchKey(s).toLowerCase() === highwayCodeSearchKey(q).toLowerCase();
}

/** Compare two route records by (networkOwnerCode, exact normalized routeCode) so different owners never collide.
 * @param {object|null|undefined} a First route.
 * @param {object|null|undefined} b Second route.
 * @returns {boolean} True if both represent the same owner + route code.
 */
export function isSameNetworkRoute(a, b) {
 if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
 const ownerA = (normalizeHighwayCodeInput(a.networkOwnerCode ?? a.network_owner_code) || DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode).toUpperCase();
 const ownerB = (normalizeHighwayCodeInput(b.networkOwnerCode ?? b.network_owner_code) || DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode).toUpperCase();
 const codeA = normalizeHighwayCodeInput(a.routeCode ?? a.route_code);
 const codeB = normalizeHighwayCodeInput(b.routeCode ?? b.route_code);
 if (!codeA || !codeB) return false;
 return ownerA === ownerB && codeA === codeB;
}

/** Strictly parse KM+metre notation ('0+000' -> 0, '94+952' -> 94952) into integer metres.
 * Returns null for blank, null, undefined, negative, >=1000m offset, or malformed values.
 * @param {string|number|null|undefined} value KM input.
 * @returns {number|null} Non-negative integer metres or null.
 */
export function parseKmMetresStrict(value) {
 if (value === null || value === undefined || typeof value === 'boolean') return null;
 if (typeof value === 'number') {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
 }
 if (typeof value !== 'string') return null;
 const text = value.normalize('NFKC').trim();
 if (!text) return null;
 const match = text.match(/^(\d+)\+(\d{1,3})$/);
 if (!match) return null;
 const km = Number(match[1]);
 const offset = Number(match[2]);
 if (!Number.isSafeInteger(km) || !Number.isSafeInteger(offset) || offset < 0 || offset >= 1000) {
  return null;
 }
 const total = km * 1000 + offset;
 return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

/** Format non-negative integer metres into KM+mmm display string (0 -> '0+000', null -> '–').
 * @param {number|string|null|undefined} metres Integer metres.
 * @returns {string} Formatted KM string or '–'.
 */
export function formatKmPlusFromMetres(metres) {
 if (metres === null || metres === undefined || metres === '' || typeof metres === 'boolean') return '–';
 const n = Number(metres);
 if (!Number.isFinite(n) || n < 0) return '–';
 const wholeMetres = Math.round(n);
 const km = Math.floor(wholeMetres / 1000);
 const rem = wholeMetres % 1000;
 return `${km}+${String(rem).padStart(3, '0')}`;
}

/** Half-open interval overlap check for [aStart, aEnd) and [bStart, bEnd).
 * Adjacent intervals like [0, 1000) and [1000, 2000) do NOT overlap (returns false).
 * @param {number} aStart Interval A start (inclusive).
 * @param {number} aEnd Interval A end (exclusive).
 * @param {number} bStart Interval B start (inclusive).
 * @param {number} bEnd Interval B end (exclusive).
 * @returns {boolean} True when intervals overlap.
 */
export function kmIntervalsOverlap(aStart, aEnd, bStart, bEnd) {
 if (
  !Number.isFinite(aStart) || !Number.isFinite(aEnd) ||
  !Number.isFinite(bStart) || !Number.isFinite(bEnd)
 ) {
  return false;
 }
 if (aEnd <= aStart || bEnd <= bStart) return false;
 return aStart < bEnd && bStart < aEnd;
}

function cloneGeoCoordinates(coords) {
 return coords.map(item => Array.isArray(item[0]) ? cloneGeoCoordinates(item) : item.slice());
}

function validateCoordinatePairs(lines) {
 if (!Array.isArray(lines) || !lines.length) {
  return { valid: false, error: 'รูปทรง GeoJSON ต้องมีพิกัดอย่างน้อย 1 เส้นทาง' };
 }
 for (const line of lines) {
  if (!Array.isArray(line) || line.length < 2) {
   return { valid: false, error: 'แต่ละแนวเส้นต้องมีจุดพิกัดอย่างน้อย 2 จุด' };
  }
  for (const pt of line) {
   if (!Array.isArray(pt) || pt.length < 2) {
    return { valid: false, error: 'จุดพิกัด GeoJSON ต้องเป็นอาร์เรย์ [lon, lat]' };
   }
   const lon = pt[0];
   const lat = pt[1];
   if (typeof lon !== 'number' || typeof lat !== 'number' || !Number.isFinite(lon) || !Number.isFinite(lat)) {
    return { valid: false, error: 'พิกัด GeoJSON ต้องเป็นตัวเลขที่ถูกต้อง' };
   }
   if (
    lon >= HIGHWAY_TH_BOUNDS.minLat && lon <= HIGHWAY_TH_BOUNDS.maxLat &&
    lat >= HIGHWAY_TH_BOUNDS.minLon && lat <= HIGHWAY_TH_BOUNDS.maxLon
   ) {
    return {
     valid: false,
     error: 'พบพิกัดสลับแกน [lat, lon] กรุณาใช้ลำดับ [lon, lat] ตามมาตรฐาน GeoJSON (เช่น [101.25, 6.86])'
    };
   }
   if (
    lon < HIGHWAY_TH_BOUNDS.minLon || lon > HIGHWAY_TH_BOUNDS.maxLon ||
    lat < HIGHWAY_TH_BOUNDS.minLat || lat > HIGHWAY_TH_BOUNDS.maxLat
   ) {
    return {
     valid: false,
     error: `พิกัดอยู่นอกขอบเขตประเทศไทย (lon ${HIGHWAY_TH_BOUNDS.minLon}–${HIGHWAY_TH_BOUNDS.maxLon}, lat ${HIGHWAY_TH_BOUNDS.minLat}–${HIGHWAY_TH_BOUNDS.maxLat})`
    };
   }
  }
 }
 return { valid: true };
}

/** Validate GeoJSON LineString / MultiLineString / Feature geometry within Thailand bounds.
 * Accepts null/empty as valid missing geometry. Never auto-swaps swapped lat/lon coordinates.
 * @param {object|string|null|undefined} raw GeoJSON object or JSON string.
 * @returns {{valid:boolean, geom?:object|null, hasGeometry?:boolean, error?:string}} Validation result.
 */
export function validateGeoJsonLineGeometry(raw) {
 if (raw === null || raw === undefined) {
  return { valid: true, geom: null, hasGeometry: false };
 }
 let parsed = raw;
 if (typeof raw === 'string') {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, geom: null, hasGeometry: false };
  try {
   parsed = JSON.parse(trimmed);
  } catch {
   return { valid: false, error: 'รูปแบบ JSON ของ GeoJSON ไม่ถูกต้อง' };
  }
 }
 if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
  return { valid: false, error: 'GeoJSON ต้องเป็นออบเจ็กต์ LineString, MultiLineString หรือ Feature' };
 }

 const unwrapped = parsed.type === 'Feature' ? parsed.geometry : parsed;
 if (unwrapped === null && parsed.type === 'Feature') {
  return { valid: true, geom: null, hasGeometry: false };
 }
 if (!unwrapped || typeof unwrapped !== 'object' || Array.isArray(unwrapped)) {
  return { valid: false, error: 'ไม่พบ geometry ที่ถูกต้องใน GeoJSON Feature' };
 }

 if (unwrapped.type === 'LineString') {
  const check = validateCoordinatePairs([unwrapped.coordinates]);
  if (!check.valid) return check;
  return {
   valid: true,
   geom: { type: 'LineString', coordinates: cloneGeoCoordinates(unwrapped.coordinates) },
   hasGeometry: true
  };
 }

 if (unwrapped.type === 'MultiLineString') {
  const check = validateCoordinatePairs(unwrapped.coordinates);
  if (!check.valid) return check;
  return {
   valid: true,
   geom: { type: 'MultiLineString', coordinates: cloneGeoCoordinates(unwrapped.coordinates) },
   hasGeometry: true
  };
 }

 return {
  valid: false,
  error: `ไม่รองรับชนิด GeoJSON "${String(unwrapped.type || 'unknown')}" (รองรับเฉพาะ LineString / MultiLineString / Feature)`
 };
}

/** Extract geographic bounding box and vertex count from a GeoJSON LineString/MultiLineString/Feature.
 * @param {object|null|undefined} geom GeoJSON geometry or Feature.
 * @returns {{minLon:number, minLat:number, maxLon:number, maxLat:number, points:number}|null} Bounds or null.
 */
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

/** Validate control section input purely without mutating inputs.
 * @param {object} input Candidate control section fields.
 * @param {Array<object>} [existingRoutes] Available highway routes.
 * @param {Array<object>} [existingSections] Existing control sections for duplicate/overlap checks.
 * @returns {{valid:boolean, errors:string[], warnings:string[], error:string, normalized:object|null}} Validation result.
 */
export function validateControlSectionInput(input, existingRoutes = [], existingSections = []) {
 const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
 const errors = [];
 const warnings = [];

 const id = normalizeHighwayCodeInput(src.id);
 const routeId = normalizeHighwayCodeInput(src.routeId ?? src.route_id);
 const sectionCode = normalizeHighwayCodeInput(src.sectionCode ?? src.section_code);
 const sectionName = normalizeHighwayCodeInput(src.sectionName ?? src.section_name);
 const originName = normalizeHighwayCodeInput(src.originName ?? src.origin_name);
 const destinationName = normalizeHighwayCodeInput(src.destinationName ?? src.destination_name);

 const rawKmStart = src.kmStartM ?? src.km_start_m ?? src.kmStart ?? src.km_start;
 const rawKmEnd = src.kmEndM ?? src.km_end_m ?? src.kmEnd ?? src.km_end;
 const kmStartM = parseKmMetresStrict(rawKmStart);
 const kmEndM = parseKmMetresStrict(rawKmEnd);

 const kmDirectionStatus = normalizeHighwayCodeInput(src.kmDirectionStatus ?? src.km_direction_status ?? 'unconfirmed') || 'unconfirmed';

 const routesList = Array.isArray(existingRoutes) ? existingRoutes : [];
 const sectionsList = Array.isArray(existingSections) ? existingSections : [];

 const matchedRoute = routeId ? routesList.find(r => r && r.id === routeId) : null;
 if (!routeId) {
  errors.push('กรุณาเลือกสายทาง (routeId)');
 } else if (!matchedRoute) {
  errors.push('ไม่พบสายทางที่ระบุในทะเบียนสายทาง');
 }

 if (!sectionCode) {
  errors.push('กรุณาระบุรหัสตอนควบคุม');
 }
 if (!sectionName) {
  errors.push('กรุณาระบุชื่อตอนควบคุม');
 }
 if (kmStartM === null) {
  errors.push('กม. เริ่มต้นไม่ถูกต้อง (ใช้รูปแบบเช่น 0+000 หรือ 94+952)');
 }
 if (kmEndM === null) {
  errors.push('กม. สิ้นสุดไม่ถูกต้อง (ใช้รูปแบบเช่น 98+427)');
 }
 if (kmStartM !== null && kmEndM !== null && kmEndM <= kmStartM) {
  errors.push('กม. สิ้นสุดต้องมากกว่า กม. เริ่มต้น');
 }
 if (!VALID_KM_DIRECTIONS.has(kmDirectionStatus)) {
  errors.push('สถานะทิศอ้างอิง กม. ต้องเป็น ascending, reversed หรือ unconfirmed');
 }

 const rawGeom = src.referenceGeom ?? src.reference_geom ?? null;
 const geomResult = validateGeoJsonLineGeometry(rawGeom);
 if (!geomResult.valid) {
  errors.push(geomResult.error || 'ข้อมูล GeoJSON ไม่ถูกต้อง');
 }

 if (routeId && sectionCode) {
  const dupSection = sectionsList.find(s =>
   s &&
   s.id !== id &&
   (s.isActive ?? s.is_active ?? true) !== false &&
   normalizeHighwayCodeInput(s.routeId ?? s.route_id) === routeId &&
   normalizeHighwayCodeInput(s.sectionCode ?? s.section_code) === sectionCode
  );
  if (dupSection) {
   errors.push(`รหัสตอนควบคุม ${sectionCode} ซ้ำในสายทางเดียวกัน`);
  }
 }

 if (routeId && kmStartM !== null && kmEndM !== null && kmEndM > kmStartM) {
  for (const s of sectionsList) {
   if (!s || s.id === id) continue;
   if ((s.isActive ?? s.is_active ?? true) === false) continue;
   if (normalizeHighwayCodeInput(s.routeId ?? s.route_id) !== routeId) continue;
   const sStart = parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
   const sEnd = parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
   if (sStart !== null && sEnd !== null && kmIntervalsOverlap(kmStartM, kmEndM, sStart, sEnd)) {
    warnings.push(`ช่วง กม. ทับซ้อนกับตอนควบคุม ${s.sectionCode ?? s.section_code ?? s.id} (${formatKmPlusFromMetres(sStart)}–${formatKmPlusFromMetres(sEnd)})`);
   }
  }
 }

 const normalized = errors.length === 0 ? {
  ...(id ? { id } : {}),
  routeId,
  sectionCode,
  sectionName,
  originName: originName || null,
  destinationName: destinationName || null,
  kmStartM,
  kmEndM,
  bureauCode: normalizeHighwayCodeInput(src.bureauCode ?? src.bureau_code) || null,
  districtCode: normalizeHighwayCodeInput(src.districtCode ?? src.district_code) || null,
  subdistrictCode: normalizeHighwayCodeInput(src.subdistrictCode ?? src.subdistrict_code) || null,
  provinceName: normalizeHighwayCodeInput(src.provinceName ?? src.province_name) || DEFAULT_HIGHWAY_CONFIG.defaultProvince,
  amphoeName: normalizeHighwayCodeInput(src.amphoeName ?? src.amphoe_name) || null,
  tambonName: normalizeHighwayCodeInput(src.tambonName ?? src.tambon_name) || null,
  referenceGeom: geomResult.hasGeometry ? geomResult.geom : null,
  kmDirectionStatus,
  isActive: (src.isActive ?? src.is_active ?? true) !== false
 } : null;

 return {
  valid: errors.length === 0,
  errors,
  warnings,
  error: errors[0] || '',
  normalized
 };
}


export const HIGHWAY_SEGMENT_LINK_FIELDS = Object.freeze([
 'highwaySectionId',
 'highwayRouteId',
 'highwaySectionLabel',
 'highwayLinkedAt'
]);

function _hwRuleBuildSectionLabel(section, route) {
 const sec = section && typeof section === 'object' ? section : {};
 const rt = route && typeof route === 'object' ? route : {};
 const ownerCode = (normalizeHighwayCodeInput(rt.networkOwnerCode ?? rt.network_owner_code ?? sec.networkOwnerCode ?? sec.network_owner_code) || '').toUpperCase();
 const routeCode = normalizeHighwayCodeInput(rt.routeCode ?? rt.route_code ?? sec.routeCode ?? sec.route_code);
 const sectionCode = normalizeHighwayCodeInput(sec.sectionCode ?? sec.section_code);
 const sectionName = normalizeHighwayCodeInput(sec.sectionName ?? sec.section_name);
 const kmStartM = parseKmMetresStrict(sec.kmStartM ?? sec.km_start_m);
 const kmEndM = parseKmMetresStrict(sec.kmEndM ?? sec.km_end_m);
 const kmSpan = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
  ? `${formatKmPlusFromMetres(kmStartM)}–${formatKmPlusFromMetres(kmEndM)}`
  : '';
 const ownerPrefix = ownerCode && ownerCode !== DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode ? `${ownerCode} · ` : '';
 const base = [
  routeCode ? `ทล.${routeCode}` : '',
  sectionCode ? `ตอน ${sectionCode}` : '',
  sectionName
 ].filter(Boolean).join(' ');
 const head = `${ownerPrefix}${base}`.trim();
 return kmSpan ? `${head}${head ? ' ' : ''}(${kmSpan})` : head;
}

function _hwRuleEvaluateSegmentKm(segment, kmStartM, kmEndM) {
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const hasKmStart = seg.kmStart !== undefined && seg.kmStart !== null && String(seg.kmStart).trim() !== '';
 const hasKmEnd = seg.kmEnd !== undefined && seg.kmEnd !== null && String(seg.kmEnd).trim() !== '';
 const segKmStart = hasKmStart ? parseKmMetresStrict(seg.kmStart) : null;
 const segKmEnd = hasKmEnd ? parseKmMetresStrict(seg.kmEnd) : null;
 const kmReversedOrInvalid = (hasKmStart && segKmStart === null)
  || (hasKmEnd && segKmEnd === null)
  || (segKmStart !== null && segKmEnd !== null && segKmEnd < segKmStart);

 let kmOutsideSection = false;
 let kmContained = false;
 if (!kmReversedOrInvalid && (segKmStart !== null || segKmEnd !== null) && kmStartM !== null && kmEndM !== null && kmEndM > kmStartM) {
  if (segKmStart !== null && segKmEnd !== null) {
   kmOutsideSection = segKmStart === segKmEnd
    ? (segKmStart < kmStartM || segKmStart >= kmEndM)
    : (segKmStart < kmStartM || segKmEnd > kmEndM);
  } else if (segKmStart !== null) {
   kmOutsideSection = segKmStart < kmStartM || segKmStart >= kmEndM;
  } else if (segKmEnd !== null) {
   kmOutsideSection = segKmEnd <= kmStartM || segKmEnd > kmEndM;
  }
  kmContained = !kmOutsideSection;
 }

 const warnings = [];
 if (kmReversedOrInvalid) warnings.push('km_reversed_or_invalid');
 else if (kmOutsideSection) warnings.push('km_outside_section');

 return { kmReversedOrInvalid, kmOutsideSection, kmContained, warnings };
}

/** Suggest matching HDMS control sections for a contract segment (read-first, non-mutating).
 * Normalizes routeNumber (43 <-> 0043) and controlSection (0302 <-> 302) without mutating inputs.
 * Never guesses silently when multiple owners/routes or multiple sections match.
 * @param {object|null|undefined} segment Contract segment fields.
 * @param {Array<object>} [routes] Highway routes list.
 * @param {Array<object>} [sections] Control sections list.
 * @returns {{status:'exact'|'ambiguous'|'none', candidates:Array<object>, bestCandidate:object|null, warnings:string[]}}
 */
export function suggestControlSectionsForSegment(segment, routes = [], sections = []) {
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const rawRoute = normalizeHighwayCodeInput(seg.routeNumber ?? seg.highway ?? seg.roadNo);
 const routeQuery = rawRoute.replace(/^ทล\.?\s*/u, '').trim();
 const rawSection = normalizeHighwayCodeInput(seg.controlSection ?? seg.control);
 const sectionQuery = rawSection.replace(/^ตอน(?:ควบคุม)?\s*/u, '').trim();

 const kmBaseCheck = _hwRuleEvaluateSegmentKm(seg, null, null);
 const baseWarnings = [...kmBaseCheck.warnings];

 if (!routeQuery) {
  return {
   status: 'none',
   candidates: [],
   bestCandidate: null,
   warnings: baseWarnings
  };
 }

 const normalizedRoutes = (Array.isArray(routes) ? routes : [])
  .filter(r => r && typeof r === 'object')
  .map(r => ({
   id: normalizeHighwayCodeInput(r.id),
   networkOwnerCode: (normalizeHighwayCodeInput(r.networkOwnerCode ?? r.network_owner_code) || DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode).toUpperCase(),
   routeCode: normalizeHighwayCodeInput(r.routeCode ?? r.route_code),
   officialName: normalizeHighwayCodeInput(r.officialName ?? r.official_name),
   highwayClass: normalizeHighwayCodeInput(r.highwayClass ?? r.highway_class) || 'ทางหลวงแผ่นดิน',
   isActive: (r.isActive ?? r.is_active ?? true) !== false
  }));

 const routeById = new Map();
 for (const r of normalizedRoutes) {
  if (r.id) routeById.set(r.id, r);
 }

 const matchedRoutes = normalizedRoutes.filter(r => r.isActive && highwayCodeMatches(r.routeCode, routeQuery));

 const rawSections = Array.isArray(sections) ? sections : [];
 const candidates = [];
 for (const s of rawSections) {
  if (!s || typeof s !== 'object') continue;
  if ((s.isActive ?? s.is_active ?? true) === false) continue;

  const routeId = normalizeHighwayCodeInput(s.routeId ?? s.route_id);
  const parentRoute = routeId ? (routeById.get(routeId) || null) : null;
  if (parentRoute && !parentRoute.isActive) continue;

  const routeCode = parentRoute?.routeCode || normalizeHighwayCodeInput(s.routeCode ?? s.route_code);
  if (!routeCode || !highwayCodeMatches(routeCode, routeQuery)) continue;

  const sectionCode = normalizeHighwayCodeInput(s.sectionCode ?? s.section_code);
  if (sectionQuery && !highwayCodeMatches(sectionCode, sectionQuery)) continue;

  const networkOwnerCode = parentRoute?.networkOwnerCode
   || (normalizeHighwayCodeInput(s.networkOwnerCode ?? s.network_owner_code) || DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode).toUpperCase();
  const officialName = parentRoute?.officialName || normalizeHighwayCodeInput(s.officialName ?? s.official_name);
  const sectionName = normalizeHighwayCodeInput(s.sectionName ?? s.section_name);
  const originName = normalizeHighwayCodeInput(s.originName ?? s.origin_name);
  const destinationName = normalizeHighwayCodeInput(s.destinationName ?? s.destination_name);
  const kmStartM = parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
  const kmEndM = parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
  const kmEval = _hwRuleEvaluateSegmentKm(seg, kmStartM, kmEndM);
  const sectionId = normalizeHighwayCodeInput(s.id ?? s.sectionId);
  const label = _hwRuleBuildSectionLabel({
   routeCode,
   networkOwnerCode,
   sectionCode,
   sectionName,
   kmStartM,
   kmEndM
  }, parentRoute);

  candidates.push({
   id: sectionId,
   sectionId,
   routeId,
   networkOwnerCode,
   routeCode,
   officialName,
   sectionCode,
   sectionName,
   originName,
   destinationName,
   kmStartM,
   kmEndM,
   kmStartLabel: formatKmPlusFromMetres(kmStartM),
   kmEndLabel: formatKmPlusFromMetres(kmEndM),
   lengthKm: kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? +((kmEndM - kmStartM) / 1000).toFixed(3) : 0,
   bureauCode: normalizeHighwayCodeInput(s.bureauCode ?? s.bureau_code),
   districtCode: normalizeHighwayCodeInput(s.districtCode ?? s.district_code),
   subdistrictCode: normalizeHighwayCodeInput(s.subdistrictCode ?? s.subdistrict_code),
   provinceName: normalizeHighwayCodeInput(s.provinceName ?? s.province_name) || DEFAULT_HIGHWAY_CONFIG.defaultProvince,
   amphoeName: normalizeHighwayCodeInput(s.amphoeName ?? s.amphoe_name),
   tambonName: normalizeHighwayCodeInput(s.tambonName ?? s.tambon_name),
   kmDirectionStatus: normalizeHighwayCodeInput(s.kmDirectionStatus ?? s.km_direction_status) || 'unconfirmed',
   hasGeometry: Boolean(s.referenceGeom ?? s.reference_geom ?? s.hasGeometry),
   label,
   kmOutsideSection: kmEval.kmOutsideSection,
   kmContained: kmEval.kmContained,
   warnings: kmEval.warnings,
   route: parentRoute ? { ...parentRoute } : null
  });
 }

 candidates.sort((a, b) =>
  Number(b.kmContained) - Number(a.kmContained) ||
  a.networkOwnerCode.localeCompare(b.networkOwnerCode, 'th') ||
  a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
  a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
  (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
 );

 const distinctRouteMatchCount = matchedRoutes.length || new Set(
  candidates.map(c => c.routeId || `${c.networkOwnerCode}:${c.routeCode}`)
 ).size;

 let status = 'none';
 let bestCandidate = null;
 if (candidates.length === 0) {
  status = 'none';
 } else if (candidates.length > 1 || (distinctRouteMatchCount > 1 && !sectionQuery)) {
  status = 'ambiguous';
 } else {
  status = 'exact';
  bestCandidate = candidates[0];
 }

 const warnings = [...baseWarnings];
 if (!kmBaseCheck.kmReversedOrInvalid) {
  if (bestCandidate && bestCandidate.kmOutsideSection) {
   warnings.push('km_outside_section');
  } else if (status === 'ambiguous' && candidates.length > 0 && candidates.every(c => c.kmOutsideSection)) {
   warnings.push('km_outside_section');
  }
 }

 return {
  status,
  candidates,
  bestCandidate,
  warnings: [...new Set(warnings)]
 };
}

/** Return a new segment copy linked to an official HDMS control section without mutating or overwriting original text fields.
 * @param {object|null|undefined} segment Existing contract segment.
 * @param {object} section Selected control section (or suggestion candidate).
 * @param {object|null} [route] Optional parent highway route.
 * @param {{linkedAt?:string}} [options] Optional deterministic timestamp override.
 * @returns {object} New segment object with highway* link metadata.
 */
export function computeReversibleSectionLink(segment, section, route = null, options = {}) {
 const sec = section && typeof section === 'object' ? section : null;
 const sectionId = normalizeHighwayCodeInput(sec?.id ?? sec?.sectionId);
 if (!sectionId) {
  throw new Error('ต้องระบุตอนควบคุมจากทะเบียนทางหลวง (section.id)');
 }
 const rt = route && typeof route === 'object' ? route : (sec.route && typeof sec.route === 'object' ? sec.route : null);
 const routeId = normalizeHighwayCodeInput(rt?.id ?? sec.routeId ?? sec.route_id);
 const label = _hwRuleBuildSectionLabel(sec, rt) || normalizeHighwayCodeInput(sec.label) || sectionId;
 const linkedAt = normalizeHighwayCodeInput(options?.linkedAt) || new Date().toISOString();
 const base = segment && typeof segment === 'object' && !Array.isArray(segment) ? { ...segment } : {};

 return {
  ...base,
  highwaySectionId: sectionId,
  highwayRouteId: routeId,
  highwaySectionLabel: label,
  highwayLinkedAt: linkedAt
 };
}

/** Return a new segment copy with only highway* HDMS link fields removed, preserving all original text fields.
 * @param {object|null|undefined} segment Existing contract segment.
 * @returns {object} New unlinked segment object.
 */
export function unlinkReversibleSection(segment) {
 const base = segment && typeof segment === 'object' && !Array.isArray(segment) ? { ...segment } : {};
 const out = {};
 for (const [key, val] of Object.entries(base)) {
  if (HIGHWAY_SEGMENT_LINK_FIELDS.includes(key) || /^highway(?:Section|Route|Linked)/.test(key)) {
   continue;
  }
  out[key] = val;
 }
 return out;
}

// Share rules cleanly across concatenated app.js and direct ES module imports without creating duplicate symbols.
globalThis.__PN_HIGHWAY_RULES__ = Object.freeze({
 DEFAULT_HIGHWAY_CONFIG,
 validateHighwayConfig,
 normalizeHighwayCodeInput,
 highwayCodeSearchKey,
 highwayCodeMatches,
 isSameNetworkRoute,
 parseKmMetresStrict,
 formatKmPlusFromMetres,
 kmIntervalsOverlap,
 validateGeoJsonLineGeometry,
 extractGeoJsonBounds,
 validateControlSectionInput,
 HIGHWAY_SEGMENT_LINK_FIELDS,
 suggestControlSectionsForSegment,
 computeReversibleSectionLink,
 unlinkReversibleSection
});


// PN Weekly route previews; never write the source geometry or kilometer fields.
export function assignHighwayPreviewColors(routeIds, overrides = new Map()) {
 const ids = [...new Set(routeIds.filter(id => typeof id === 'string' && id))].sort();
 const colors = new Map(), used = new Set();
 for (const id of ids) {
  if (!overrides.has(id)) continue;
  const color = String(overrides.get(id)).toLowerCase();
  if (!/^#[a-f0-9]{6}$/.test(color) || used.has(color)) throw new RangeError('สีสายทางไม่ถูกต้องหรือซ้ำกัน');
  colors.set(id, color);
  used.add(color);
 }
 let slot = 0;
 for (const id of ids) {
  if (colors.has(id)) continue;
  let color;
  do {
   if (slot >= 360) {
    // Use a permutation of the RGB space after the first, visually spaced palette.
    color = '#' + (((slot++ - 360) * 28979) % 0x1000000).toString(16).padStart(6, '0');
    continue;
   }
   const hue = (slot++ * 137) % 360;
   const rgb = [0, 8, 4].map(offset => {
    const k = (offset + hue / 30) % 12;
    return Math.round(255 * (.48 - .34 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
   });
   color = '#' + rgb.join('');
  } while (used.has(color));
  colors.set(id, color);
  used.add(color);
 }
 return colors;
}

export function highwayPreviewSegmentWidth(feature, basis) {
 const positive = value => typeof value === 'number' && Number.isFinite(value) && value > 0;
 if (basis === 'pavement') return positive(feature?.widthM) ? {widthM: feature.widthM} : null;
 if (basis !== 'row') return null;
 const leftM = feature?.rowWidthLeftM, rightM = feature?.rowWidthRightM;
 // totalRowWidthM can be a single-side fallback in existing summaries.
 return positive(leftM) && positive(rightM) ? {widthM: leftM + rightM, leftM, rightM} : null;
}

export function editHighwayLinePreview(raw, {action, lineIndex = 0, index, point} = {}) {
 const source = validateGeoJsonLineGeometry(raw);
 if (!source.valid || !source.hasGeometry) return null;
 const geom = source.geom;
 const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
 const line = Number.isInteger(lineIndex) && lines[lineIndex];
 if (!line || !Number.isInteger(index) || index < 0) return null;
 if (action === 'insert' && index <= line.length && Array.isArray(point)) line.splice(index, 0, point);
 else if (action === 'move' && index < line.length && Array.isArray(point)) line[index] = point;
 else if (action === 'remove' && index < line.length && line.length > 2) line.splice(index, 1);
 else return null;
 const checked = validateGeoJsonLineGeometry(geom);
 return checked.valid ? checked.geom : null;
}

export function measureHighwayPreviewMetres(raw) {
 const source = validateGeoJsonLineGeometry(raw);
 if (!source.valid || !source.hasGeometry) return null;
 const {type, coordinates} = source.geom;
 const lines = type === 'LineString' ? [coordinates] : coordinates;
 const rad = deg => deg * Math.PI / 180;
 let total = 0;
 // Same segment-distance formula as HDMS line-edit; disconnected lines do not add a gap.
 for (const line of lines) for (let i = 1; i < line.length; i++) {
  const [lon1, lat1] = line[i - 1], [lon2, lat2] = line[i];
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  total += 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
 }
 return total;
}

function highwayStylePreviewForRegistry(hs) {
 const ids = (hs.registryData?.routes ?? []).map(route => String(route.id ?? ''));
 const edits = hs.previewLineStyles ?? new Map();
 const overrides = new Map([...edits].map(([id, style]) => [id, style.color]));
 return new Map([...assignHighwayPreviewColors(ids, overrides)].map(([id, color]) => [
  id, edits.get(id) ?? {color, width: 4, borderColor: '#20262a', borderWidth: 0}
 ]));
}

function visibleHighwayLineStyles(hs) {
 return hs.previewAutoLineColors !== false ? highwayStylePreviewForRegistry(hs) : hs.previewLineStyles ?? null;
}

function highwayRouteDisplayStyles(hs) {
 const routes = hs.registryData?.routes ?? [];
 const sameNumber = route => String(route.routeCode ?? route.route_code ?? route.id ?? '').trim().replace(/^0+(?=\d)/, '');
 const colors = assignHighwayPreviewColors(routes.map(sameNumber));
 return new Map(routes.map(route => [String(route.id), {color:colors.get(sameNumber(route)),width:4,borderWidth:0}]));
}

function highwaySectionDisplayColors(hs) {
 return assignHighwayPreviewColors((hs.registryData?.sections || []).map(section => String(section.id ?? '')).filter(Boolean));
}

function highwayPavementAdmin(seg) {
 const clean = (value, prefix) => {
  const text = String(value ?? '').normalize('NFC').trim().replace(prefix, '').trim().replace(/\s+/g, ' ');
  return /^(?:[-–—]+|ไม่ระบุ.*|(?:tambon|amphoe|province)\s*\d+|\d+)$/i.test(text) ? '' : text;
 };
 const tambon = clean(seg?.tambon || seg?.tambonName || seg?.tambon_name || seg?.subdistrictName || seg?.subdistrict_name, /^(?:ตำบล|ต\.)\s*/);
 const amphoe = clean(seg?.amphoe || seg?.amphoeName || seg?.amphoe_name || seg?.districtName || seg?.district_name, /^(?:อำเภอ|อ\.)\s*/);
 const province = clean(seg?.province || seg?.provinceName || seg?.province_name, /^(?:จังหวัด|จ\.)\s*/);
 // Only merge names across sections if both parent names are known.
 const scope = province && amphoe ? [province, amphoe] : [province, amphoe, String(seg?.sectionId ?? seg?.section_id ?? seg?.id ?? '')];
 return { tambon, amphoe, province, key: tambon ? JSON.stringify([...scope, tambon]) : '' };
}

function highwayPavementDisplayColors(hs) {
 const entries = (hs.pavementSegments || []).filter(seg => seg && seg.isActive !== false && seg.is_active !== false)
  .map(seg => [String(seg.id ?? ''), highwayPavementAdmin(seg).key]);
 const colors = assignHighwayPreviewColors(entries.map(([, key]) => key).filter(Boolean));
 return new Map(entries.map(([id, key]) => [id, colors.get(key) ?? '#536572']));
}

function parseHighwayLineStyle(color, width, borderColor, borderWidth) {
 const validHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
 if (!validHex(color) || !validHex(borderColor) || width == null || borderWidth == null || width === '' || borderWidth === '') return null;
 width = Number(width);
 borderWidth = Number(borderWidth);
 if (!Number.isInteger(width) || width < 1 || width > 14 ||
     !Number.isInteger(borderWidth) || borderWidth < 0 || borderWidth > 5) return null;
 return {color: color.toLowerCase(), width, borderColor: borderColor.toLowerCase(), borderWidth};
}

// Read-only construction layer: only draw ranges whose endpoints are proven by the registry.
export function selectConstructionMapOverlays({records = [], year, funding, registry = {}, projectKm = null} = {}) {
 const overlays = [], unresolved = [], seen = new Set();
 if (!Number.isInteger(Number(year)) || Number(year) <= 0 || !funding || typeof projectKm !== 'function') return {overlays, unresolved};
 const routes = Array.isArray(registry.routes) ? registry.routes : [];
 const sections = Array.isArray(registry.sections) ? registry.sections : [];
 const bySection = new Map(sections.map(section => [String(section?.id ?? ''), section]));
 for (const record of records) {
  if (!record?.id || !record.contract || record.deletedAt || Number(record.year) !== Number(year) ||
      (record.funding || 'DOH') !== funding) continue;
  for (const segment of record.segments || []) {
   const report = reason => unresolved.push({id: record.id, contract: record.contract, reason});
   const a = projectKm(segment?.kmStart), b = projectKm(segment?.kmEnd);
   if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) { report('missing-range'); continue; }
   // Related segments often travel against increasing km, so preserve the recorded labels but compare a normalized interval.
   const start = Math.min(a,b), end = Math.max(a,b);
   const declared = normalizeHighwayCodeInput(segment.highwaySectionId);
   const match = suggestControlSectionsForSegment({routeNumber: segment.routeNumber, controlSection: segment.controlSection}, routes, sections);
   const linkedCandidates = declared ? match.candidates.filter(c => c.sectionId === declared) : match.candidates;
   if (linkedCandidates.length !== 1) { report(linkedCandidates.length ? 'ambiguous-section' : 'missing-section'); continue; }
   const candidate = linkedCandidates[0];
   if (segment.highwayRouteId && String(segment.highwayRouteId) !== candidate.routeId) { report('stale-link'); continue; }
   if (candidate.kmStartM === null || candidate.kmEndM === null ||
       start < candidate.kmStartM || end > candidate.kmEndM) { report('outside-section'); continue; }
   // Official end stations are enough only for the full section. Partial sections need verified intermediate station coordinates.
   if (start !== candidate.kmStartM || end !== candidate.kmEndM) { report('station-calibration-required'); continue; }
   const section = bySection.get(candidate.sectionId);
   if (!section || (section.sourceSystem ?? section.source_system) === 'synthetic_phase1_sample') { report('no-reference-geometry'); continue; }
   const reference = validateGeoJsonLineGeometry(section.referenceGeom ?? section.reference_geom);
   if (!reference.valid || !reference.hasGeometry) { report('no-reference-geometry'); continue; }
   const key = JSON.stringify([record.id, candidate.sectionId, start, end]);
   if (seen.has(key)) continue;
   seen.add(key);
   overlays.push({
    id: key, projectId: record.id, referenceSectionId: candidate.sectionId, contract: String(record.contract), title: String(record.title || ''),
    year: Number(year), funding, routeCode: candidate.routeCode, sectionCode: candidate.sectionCode,
    kmStartLabel: formatKmPlusFromMetres(a), kmEndLabel: formatKmPlusFromMetres(b), referenceGeom: reference.geom
   });
  }
 }
 return {overlays, unresolved};
}
// Pure Phase 2 Highway segment import: configurable field mapping, RFC4180 CSV parser,
// DOMParser-free minimal GML tokenizer, row normalization against a section registry,
// batch summary, SHA-256 hashing, and CSV/GeoJSON exports.
// Zero DOM access, zero network calls, zero parameter mutation, no imports (bundled by concatenation).
// Private helpers are prefixed `_hwi` to avoid global collisions.

const _hwiNorm = v => (
 v === null || v === undefined
  ? ''
  : String(v)
   .replace(/\u3000/g, ' ')
   .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
   .normalize('NFC')
   .trim()
);
const _hwiFold = v => _hwiNorm(v).normalize('NFKC').toLowerCase().replace(/[\s_\-.]+/g, '');
const _hwiCodeKey = v => {
 const n = _hwiNorm(v).toLowerCase();
 if (!n) return '';
 if (/^0+$/.test(n)) return '0';
 return n.replace(/^0+(?=\d)/, '');
};
const _hwiCodeEq = (a, b) => !!_hwiNorm(a) && _hwiCodeKey(a) === _hwiCodeKey(b);

const _hwiNullDash = v => {
 const t = _hwiNorm(v);
 return !t || t === '-' ? null : t;
};

// ROW alone accepts hundredths of a metre. Keep exact scaled integers until final conversion.
export const pnRowChainage = (()=>{
 const scaled=value=>{
  if(typeof value!=='number'&&typeof value!=='string')return null;
  const text=String(value).normalize('NFKC').trim();
  const match=/^(?:(\d+)\+(\d{1,3})|(\d+))(?:\.(\d{1,2}))?$/.exec(text);
  if(!match)return null;
  const whole=match[1]===undefined?Number(match[3]):Number(match[1])*1000+Number(match[2]);
  const cents=whole*100+Number((match[4]||'').padEnd(2,'0'));
  return Number.isSafeInteger(cents)?cents:null;
 };
 const parse=value=>{const n=scaled(value);return n===null?null:n/100;};
 const format=value=>{
  const n=scaled(value);if(n===null)return '–';
  const whole=Math.floor(n/100),fraction=n%100;
  return Math.floor(whole/1000)+'+'+String(whole%1000).padStart(3,'0')+
   (fraction?'.'+String(fraction).padStart(2,'0').replace(/0$/,''):'');
 };
 const metres=(start,end)=>{const a=scaled(start),b=scaled(end);return a===null||b===null||b<a?null:(b-a)/100;};
 const distanceKm=length=>(length/1000).toFixed(5).replace(/0{1,2}$/,'');
 return Object.freeze({parse,format,metres,distanceKm});
})();

function _hwiParseKm(value) {
 if (value === null || value === undefined || typeof value === 'boolean') return null;
 if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
 const text = _hwiNorm(value);
 if (!text) return null;
 const m = text.match(/^(\d+)\+(\d{1,3})$/);
 if (m) {
  const total = Number(m[1]) * 1000 + Number(m[2]);
  return Number.isSafeInteger(total) ? total : null;
 }
 if (/^\d+$/.test(text)) {
  const n = Number(text);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
 }
 return null;
}

/** Format integer metres as KM+mmm ('0+000'); null/invalid -> ''.
 * @param {number|null|undefined} metres Integer metres.
 * @returns {string} Formatted KM+mmm string or ''.
 */
function _hwiFmtKm(metres) {
 if (metres === null || metres === undefined || metres === '' || typeof metres === 'boolean') return '';
 const n = Number(metres);
 if (!Number.isFinite(n) || n < 0) return '';
 const w = Math.round(n);
 return `${Math.floor(w / 1000)}+${String(w % 1000).padStart(3, '0')}`;
}

function _hwiNormalizeSide(rawSide, rawDirection, defaultSide = 'both') {
 const sRaw = _hwiNorm(rawSide) === '-' ? '' : _hwiFold(rawSide);
 const dRaw = _hwiNorm(rawDirection) === '-' ? '' : _hwiFold(rawDirection);
 const mapToken = tok => {
  if (!tok) return null;
  if (['left', 'l', 'lt', 'ซ้าย', 'ซ้ายทาง', 'ฝั่งซ้าย', 'ด้านซ้าย'].includes(tok)) return 'left';
  if (['right', 'r', 'rt', 'ขวา', 'ขวาทาง', 'ฝั่งขวา', 'ด้านขวา'].includes(tok)) return 'right';
  if (['both', 'all', 'ltrt', 'l+r', 'lt+rt', 'ทั้งสอง', 'ทั้งสองฝั่ง', 'ทั้งหมด', 'คู่'].includes(tok)) return 'both';
  return undefined;
 };
 if (sRaw) {
  const mapped = mapToken(sRaw);
  return mapped === undefined ? { value: null, invalid: true } : { value: mapped, invalid: false };
 }
 if (dRaw) {
  const mapped = mapToken(dRaw);
  if (mapped) return { value: mapped, invalid: false };
 }
 return { value: defaultSide || 'both', invalid: false };
}

export const HIGHWAY_IMPORT_TH_BOUNDS = Object.freeze({ minLon: 97.0, maxLon: 106.0, minLat: 5.0, maxLat: 21.0 });
export const HIGHWAY_IMPORT_MAX_FEATURES = 25000;

/** Canonical fields -> candidate source aliases (Thai/English).
 * Real agency files may vary; aliases are candidates only and unmapped required fields produce errors, never silent guesses. */
export const DEFAULT_IMPORT_MAPPING = Object.freeze({
 version: 1,
 maxFeatures: HIGHWAY_IMPORT_MAX_FEATURES,
 featureElements: Object.freeze(['featureMember', 'member']),
 fields: Object.freeze({
  route_code: Object.freeze({ required: true, aliases: Object.freeze(['route_code', 'routecode', 'route', 'route_no', 'highway_no', 'hw_no', 'road_no', 'หมายเลขทางหลวง', 'ทางหลวง', 'สายทาง', 'รหัสสายทาง', 'สายทางหลวง']) }),
  section_code: Object.freeze({ required: true, aliases: Object.freeze(['section_code', 'sectioncode', 'control_section', 'cs_code', 'cs_no', 'section', 'ตอนควบคุม', 'รหัสตอนควบคุม', 'รหัสตอน', 'ตอน']) }),
  km_start: Object.freeze({ required: true, aliases: Object.freeze(['km_start', 'kmstart', 'km_start_m', 'start_km', 'from_km', 'กม.เริ่มต้น', 'กม. เริ่มต้น', 'กมเริ่มต้น', 'กม.เริ่ม', 'เริ่ม']) }),
  km_end: Object.freeze({ required: true, aliases: Object.freeze(['km_end', 'kmend', 'km_end_m', 'end_km', 'to_km', 'กม.สิ้นสุด', 'กม. สิ้นสุด', 'กมสิ้นสุด', 'กม.สิ้น', 'สิ้นสุด']) }),
  survey_year: Object.freeze({ required: false, aliases: Object.freeze(['survey_year', 'surveyyear', 'year', 'ปีสำรวจ', 'ปีที่สำรวจ', 'ปีงบประมาณ', 'ปี']) }),
  side: Object.freeze({ required: false, aliases: Object.freeze(['side', 'ฝั่ง', 'ด้าน', 'ฝั่งทาง']) }),
  direction: Object.freeze({ required: false, aliases: Object.freeze(['direction', 'dir', 'ทิศทาง']) }),
  lane: Object.freeze({ required: false, aliases: Object.freeze(['lane', 'lane_no', 'ช่องจราจร']) }),
  road_type: Object.freeze({ required: false, aliases: Object.freeze(['road_type', 'roadtype', 'ประเภททาง']) }),
  road_form: Object.freeze({ required: false, aliases: Object.freeze(['road_form', 'roadform', 'ลักษณะทาง']) }),
  lanes_total: Object.freeze({ required: false, aliases: Object.freeze(['lanes_total', 'lane_count', 'จำนวนช่องจราจร', 'ช่อง']) }),
  lanes_left: Object.freeze({ required: false, aliases: Object.freeze(['lanes_left', 'left_lanes', 'ช่องซ้าย']) }),
  lanes_right: Object.freeze({ required: false, aliases: Object.freeze(['lanes_right', 'right_lanes', 'ช่องขวา']) }),
  median_type: Object.freeze({ required: false, aliases: Object.freeze(['median_type', 'ประเภทฉนวนกั้นกลาง', 'ประเภทเกาะกลาง']) }),
  median_width_m: Object.freeze({ required: false, aliases: Object.freeze(['median_width_m', 'ความกว้างฉนวนกั้นกลาง', 'ความกว้างเกาะกลาง']) }),
  eq: Object.freeze({ required: false, aliases: Object.freeze(['eq']) }),
  mission: Object.freeze({ required: false, aliases: Object.freeze(['mission', 'ภารกิจ']) }),
  distance_km: Object.freeze({ required: false, aliases: Object.freeze(['distance_km', 'ระยะทาง (กม.)', 'ระยะทาง(กม.)', 'ระยะทาง กม.']) }),
  two_lane_distance_km: Object.freeze({ required: false, aliases: Object.freeze(['two_lane_distance_km', 'ระยะทางต่อ 2 ช่องจราจร (กม.)', 'ระยะทางต่อ2ช่องจราจร(กม.)']) }),
  surface_type: Object.freeze({ required: false, aliases: Object.freeze(['surface_type', 'surface', 'pavement_type', 'ประเภทผิวทาง', 'ผิวทาง', 'ชนิดผิวทาง', 'ผิว']) }),
  width_m: Object.freeze({ required: false, aliases: Object.freeze(['width_m', 'width', 'ความกว้าง']) }),
  row_width_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_m', 'row_width', 'row', 'เขตทาง', 'ความกว้างเขตทาง', 'ความกว้างเขตทางทั้งหมด']) }),
  row_width_left_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_left_m', 'row_width_left', 'left_row_width', 'width_left_m', 'เขตทางซ้าย', 'ความกว้างเขตทางซ้าย', 'ความกว้างของเขตทางซ้าย']) }),
  row_width_right_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_right_m', 'row_width_right', 'right_row_width', 'width_right_m', 'เขตทางขวา', 'ความกว้างเขตทางขวา', 'ความกว้างของเขตทางขวา']) }),
  legal_reference: Object.freeze({ required: false, aliases: Object.freeze(['legal_reference', 'legal_ref', 'decree', 'law_ref', 'อ้างอิงกฎหมาย', 'เอกสารสิทธิ์', 'หลักฐานอ้างอิง', 'พรฎ', 'ประกาศ']) }),
  source_status: Object.freeze({ required: false, aliases: Object.freeze(['source_status', 'status', 'สถานะ']) }),
  note: Object.freeze({ required: false, aliases: Object.freeze(['note', 'remark', 'remarks', 'หมายเหตุ']) }),
  tambon_name: Object.freeze({ required: false, aliases: Object.freeze(['tambon_name', 'tambon', 'ตำบล']) }),
  amphoe_name: Object.freeze({ required: false, aliases: Object.freeze(['amphoe_name', 'amphoe', 'อำเภอ']) }),
  province_name: Object.freeze({ required: false, aliases: Object.freeze(['province_name', 'province', 'จังหวัด']) }),
  name: Object.freeze({ required: false, aliases: Object.freeze(['name', 'section_name', 'ชื่อตอน', 'ชื่อสายทาง']) }),
  geometry: Object.freeze({ required: false, aliases: Object.freeze(['geometry', 'geojson', 'geom', 'wkt_geojson']) }),
  start_lat: Object.freeze({ required: false, aliases: Object.freeze(['start_lat', 'lat_start', 'ละติจูดเริ่มต้น']) }),
  start_lon: Object.freeze({ required: false, aliases: Object.freeze(['start_lon', 'lon_start', 'start_lng', 'ลองจิจูดเริ่มต้น']) }),
  end_lat: Object.freeze({ required: false, aliases: Object.freeze(['end_lat', 'lat_end', 'ละติจูดสิ้นสุด']) }),
  end_lon: Object.freeze({ required: false, aliases: Object.freeze(['end_lon', 'lon_end', 'end_lng', 'ลองจิจูดสิ้นสุด']) })
 })
});

/** Validate and merge a mapping configuration without mutating input.
 * @param {object} [raw] Candidate mapping override.
 * @returns {{ valid: boolean, errors: string[], mapping: object }} Validation result and normalized mapping.
 */
export function validateImportMapping(raw) {
 const errors = [];
 const base = DEFAULT_IMPORT_MAPPING;
 if (raw !== undefined && raw !== null && (typeof raw !== 'object' || Array.isArray(raw))) {
  errors.push('invalid_mapping');
 }
 const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
 let maxFeatures = Number(src.maxFeatures ?? base.maxFeatures);
 if (!Number.isSafeInteger(maxFeatures) || maxFeatures < 1 || maxFeatures > HIGHWAY_IMPORT_MAX_FEATURES) {
  errors.push('invalid_max_features');
  maxFeatures = base.maxFeatures;
 }
 const featureElements = Array.isArray(src.featureElements) && src.featureElements.length
  ? src.featureElements.map(_hwiNorm).filter(Boolean)
  : [...base.featureElements];
 if (!featureElements.length) errors.push('invalid_feature_elements');
 const fields = {};
 const srcFields = src.fields && typeof src.fields === 'object' && !Array.isArray(src.fields) ? src.fields : {};
 for (const [key, def] of Object.entries(base.fields)) {
  const o = srcFields[key];
  const aliases = o && Array.isArray(o.aliases) ? o.aliases.map(_hwiNorm).filter(Boolean) : [...def.aliases];
  const source = o && o.source !== undefined && o.source !== null ? _hwiNorm(o.source) : '';
  if (!aliases.length && !source) errors.push(`no_aliases:${key}`);
  fields[key] = { required: def.required || !!(o && o.required), aliases, source };
 }
 for (const key of Object.keys(srcFields)) {
  if (!Object.hasOwn(base.fields, key)) errors.push(`unknown_field:${key}`);
 }
 return {
  valid: errors.length === 0,
  errors,
  mapping: {
   version: 1,
   maxFeatures,
   featureElements: featureElements.length ? featureElements : [...base.featureElements],
   fields
  }
 };
}

function _hwiHasExplicitSectionContext(opts) {
 if (!opts || typeof opts !== 'object') return false;
 if (_hwiNorm(opts.defaultSectionId)) return true;
 if (_hwiNorm(opts.defaultRouteCode) && _hwiNorm(opts.defaultSectionCode)) return true;
 return false;
}

/** Resolve canonical fields -> source column names against available headers.
 * Never silently guesses when required fields are unmapped or ambiguous.
 * @param {string[]} headers Source column/tag names.
 * @param {object} [mapping] Optional import mapping override.
 * @param {object} [options] Optional context defaults ({ defaultSectionId?, defaultRouteCode?, defaultSectionCode? }).
 * @returns {{ columns: Object<string,string>, errors: string[], warnings: string[] }} Resolved mapping.
 */
export function resolveImportColumns(headers, mapping, options) {
 const validation = validateImportMapping(mapping);
 const m = validation.mapping;
 const hasDefaultSection = _hwiHasExplicitSectionContext(options) || _hwiHasExplicitSectionContext(mapping);
 const hasDefaultRoute = Boolean(_hwiNorm(options?.defaultRouteCode ?? mapping?.defaultRouteCode) || _hwiNorm(options?.defaultSectionId ?? mapping?.defaultSectionId));
 const folded = (headers || []).map(h => ({ raw: h, f: _hwiFold(h) })).filter(h => h.raw !== '');
 const columns = {};
 const errors = [...validation.errors];
 const warnings = [];
 for (const [key, def] of Object.entries(m.fields)) {
  let hits;
  if (def.source) {
   hits = folded.filter(h => h.raw === def.source || h.f === _hwiFold(def.source));
  } else {
   const set = new Set(def.aliases.map(_hwiFold));
   hits = folded.filter(h => set.has(h.f));
  }
  const unique = [...new Set(hits.map(h => h.raw))];
  const isRequired = def.required && !(
   (key === 'route_code' && hasDefaultRoute) ||
   (key === 'section_code' && hasDefaultSection)
  );
  if (unique.length > 1) errors.push(`ambiguous_mapping:${key}:${unique.join('|')}`);
  else if (unique.length === 1) columns[key] = unique[0];
  else if (isRequired) errors.push(`missing_required_field:${key}`);
  else if (def.source) warnings.push(`missing_mapped_field:${key}`);
 }
 const used = new Set(Object.values(columns));
 for (const h of headers || []) {
  if (h !== '' && !used.has(h)) warnings.push(`unmapped_column:${h}`);
 }
 return { columns, errors, warnings };
}

function _hwiDetectDelimiter(text) {
 const firstLine = text.split(/\r?\n/, 1)[0] || '';
 let best = ',';
 let bestCount = -1;
 for (const d of [',', ';', '\t']) {
  let count = 0;
  let q = false;
  for (const ch of firstLine) {
   if (ch === '"') q = !q;
   else if (!q && ch === d) count++;
  }
  if (count > bestCount) { best = d; bestCount = count; }
 }
 return best;
}

/** RFC4180 CSV tokenizer with UTF-8 BOM stripping and delimiter autodetection.
 * @param {string} text Raw CSV text.
 * @param {string} [delimiter] Optional explicit delimiter (',' | ';' | '\t').
 * @returns {{ delimiter: string, rows: string[][], unterminatedQuote: boolean }} Tokenized rows.
 */
export function tokenizeCsv(text, delimiter, {withLineNumbers=false}={}) {
 const s = String(text ?? '').replace(/^\uFEFF/, '');
 const d = delimiter || _hwiDetectDelimiter(s);
 const rows = [], lineNumbers = [];
 let row = [], line = 1, startLine = 1;
 const keepRow=()=>{if(!(row.length===1&&row[0].trim()==='')){rows.push(row);if(withLineNumbers)lineNumbers.push(startLine);}};
 let field = '';
 let q = false;
 for (let i = 0; i < s.length; i++) {
  const ch = s[i];
  if(withLineNumbers&&(ch==='\n'||(ch==='\r'&&(q?s[i+1]!=='\n':true))))line++;
  if (q) {
   if (ch === '"') {
    if (s[i + 1] === '"') { field += '"'; i++; } else q = false;
   } else field += ch;
  } else if (ch === '"' && field === '') q = true;
  else if (ch === d) { row.push(field); field = ''; }
  else if (ch === '\n' || ch === '\r') {
   if (ch === '\r' && s[i + 1] === '\n') i++;
   row.push(field); keepRow(); row = []; field = ''; startLine=line;
  } else field += ch;
 }
 if (field !== '' || row.length) { row.push(field); keepRow(); }
 return { delimiter: d, rows, unterminatedQuote: q, ...(withLineNumbers?{lineNumbers}:{}) };
}

/** Parse ROW or segment CSV text with BOM strip, UTF-8 Thai support, RFC4180 quotes, and delimiter autodetect.
 * @param {string} text CSV text.
 * @param {object} [mapping] Optional mapping configuration.
 * @param {object} [options] Optional context defaults ({ defaultSectionId?, defaultRouteCode?, defaultSectionCode?, delimiter? }).
 * @returns {{ format: 'csv', delimiter: string, headers: string[], columns: object, records: object[], errors: string[], warnings: string[] }}
 */
export function parseRowCsv(text, mapping, options) {
 const validation = validateImportMapping(mapping);
 const m = validation.mapping;
 const rawDel = options?.delimiter ?? mapping?.delimiter;
 const explicitDelimiter = typeof rawDel === 'string' && [',', ';', '\t'].includes(rawDel)
  ? rawDel
  : undefined;
 const { delimiter, rows, unterminatedQuote } = tokenizeCsv(text, explicitDelimiter);
 const errors = [...validation.errors];
 const warnings = [];
 if (unterminatedQuote) errors.push('unterminated_quote');
 if (!rows.length) {
  return { format: 'csv', delimiter, headers: [], columns: {}, records: [], errors: [...errors, 'empty_file'], warnings };
 }
 const headers = rows[0].map(h => _hwiNorm(h));
 while (headers.length && headers[headers.length - 1] === '') headers.pop();
 const res = resolveImportColumns(headers, mapping, options);
 for (const e of res.errors) if (!errors.includes(e)) errors.push(e);
 warnings.push(...res.warnings);
 const data = rows.slice(1);
 if (data.length > m.maxFeatures) errors.push(`too_many_features:${data.length}>${m.maxFeatures}`);
 const records = data.slice(0, m.maxFeatures).map((cells, idx) => {
  const raw = {};
  headers.forEach((h, i) => { raw[h] = cells[i] ?? ''; });
  const fields = {};
  for (const [key, col] of Object.entries(res.columns)) fields[key] = raw[col] ?? '';
  return { sourceIndex: idx + 1, fields, raw, geometry: null, geometryWarnings: [], geometryErrors: [] };
 });
 return { format: 'csv', delimiter, headers, columns: res.columns, records, errors, warnings };
}

function _hwiDecodeXml(s) {
 return String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

/** Classify a GML srsName into CRS and axis order metadata.
 * URN / OGC URI EPSG:4326 indicates lat,lon axis order; EPSG:32647/32648 UTM is rejected as unsupported_crs.
 * @param {string} srsName Raw srsName attribute value.
 * @returns {{ crs: string, latLon: boolean, supported: boolean }} CRS classification.
 */
export function classifyGmlSrs(srsName) {
 const s = _hwiNorm(srsName);
 if (!s) return { crs: '', latLon: false, supported: true };
 if (/CRS:?84/i.test(s)) return { crs: 'CRS84', latLon: false, supported: true };
 const m = s.match(/EPSG(?::+|\/\d+\/|#|\.xml#)?:?(\d{4,5})\b/i) || s.match(/(\d{4,5})\s*$/);
 const code = m ? m[1] : '';
 if (code === '4326') {
  const latLon = /urn:ogc:def:crs|opengis\.net\/def\/crs/i.test(s);
  return { crs: 'EPSG:4326', latLon, supported: true };
 }
 return { crs: code ? `EPSG:${code}` : s, latLon: false, supported: false };
}

function _hwiParsePosText(text, kind, dim) {
 const t = _hwiNorm(_hwiDecodeXml(text));
 if (!t) return [];
 if (kind === 'coordinates') {
  return t.split(/\s+/).map(tuple => tuple.split(',').map(Number).slice(0, 2));
 }
 const nums = t.split(/\s+/).map(Number);
 const step = Number.isInteger(dim) && dim >= 2 ? dim : 2;
 const out = [];
 for (let i = 0; i + 1 < nums.length; i += step) out.push([nums[i], nums[i + 1]]);
 return out;
}

function _hwiExtractLinePoints(body, dim) {
 const pl = body.match(/<(?:[\w-]+:)?posList\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?posList>/);
 const co = body.match(/<(?:[\w-]+:)?coordinates\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?coordinates>/);
 if (pl) return _hwiParsePosText(pl[1], 'posList', dim);
 if (co) return _hwiParsePosText(co[1], 'coordinates', dim);
 const pts = [];
 const posRe = /<(?:[\w-]+:)?pos\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?pos>/g;
 let p;
 while ((p = posRe.exec(body))) pts.push(..._hwiParsePosText(p[1], 'posList', dim));
 return pts;
}

function _hwiParseGeometryXml(xml, docSrs) {
 const errors = [];
 const warnings = [];
 const srsMatch = xml.match(/srsName\s*=\s*"([^"]*)"/) || xml.match(/srsName\s*=\s*'([^']*)'/);
 const srs = classifyGmlSrs(srsMatch ? srsMatch[1] : docSrs);
 if (!srs.supported) return { geometry: null, errors: [`unsupported_crs:${srs.crs}`], warnings };
 const dimMatch = xml.match(/srsDimension\s*=\s*["'](\d+)["']/);
 const parsedDim = dimMatch ? Number(dimMatch[1]) : 2;
 const dim = Number.isInteger(parsedDim) && parsedDim >= 2 ? parsedDim : 2;
 const lines = [];
 const lsRe = /<(?:[\w-]+:)?(?:LineString|LineStringSegment)\b(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?(?<!\/)>([\s\S]*?)<\/(?:[\w-]+:)?(?:LineString|LineStringSegment)>/g;
 let ls;
 while ((ls = lsRe.exec(xml))) {
  lines.push(_hwiExtractLinePoints(ls[1], dim));
 }
 if (!lines.length) {
  const curveRe = /<(?:[\w-]+:)?Curve\b(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?(?<!\/)>([\s\S]*?)<\/(?:[\w-]+:)?Curve>/g;
  let cv;
  while ((cv = curveRe.exec(xml))) {
   const pts = _hwiExtractLinePoints(cv[1], dim);
   if (pts.length) lines.push(pts);
  }
 }
 if (!lines.length) return { geometry: null, errors, warnings };
 let coords = lines;
 if (srs.latLon) {
  coords = lines.map(l => l.map(([a, b]) => [b, a]));
  warnings.push('axis_order_swapped');
 }
 const geometry = coords.length === 1
  ? { type: 'LineString', coordinates: coords[0] }
  : { type: 'MultiLineString', coordinates: coords };
 return { geometry, errors, warnings };
}

/** Parse pavement GML/XML text without DOMParser (Node and browser compatible).
 * Handles gml:posList, gml:coordinates, gml:pos, LineString, LineStringSegment, MultiCurve, Curve.
 * @param {string} text Raw GML/XML text.
 * @param {object} [mapping] Optional mapping configuration.
 * @returns {{ format: 'gml', delimiter: null, headers: string[], columns: object, records: object[], errors: string[], warnings: string[] }}
 */
export function parsePavementGml(text, mapping) {
 const validation = validateImportMapping(mapping);
 const m = validation.mapping;
 const rawText = String(text ?? '').replace(/^\uFEFF/, '');
 const errors = [...validation.errors];
 const warnings = [];
 if (/<!(?:DOCTYPE|ENTITY)\b/i.test(rawText)) {
  return { format: 'gml', delimiter: null, headers: [], columns: {}, records: [], errors: [...errors, 'xml_dtd_not_allowed'], warnings };
 }
 const xml = rawText.replace(/<!--[\s\S]*?-->/g, '');
 const rootSrs = (xml.match(/<(?:[\w-]+:)?(?:boundedBy|Envelope|FeatureCollection)\b[^>]*srsName\s*=\s*["']([^"']*)["']/) || [])[1] || '';
 const names = m.featureElements.map(n => n.replace(/[^\w-]/g, '')).filter(Boolean).join('|');
 const featRe = new RegExp(`<((?:[\\w-]+:)?(?:${names}))\\b(?:\\s+(?:[^>"']|"[^"]*"|'[^']*')*)?(?<!\\/)>([\\s\\S]*?)<\\/\\1>`, 'g');
 const geomRe = /<((?:[\w-]+:)?(?:MultiCurve|MultiLineString|Curve|LineString|LineStringSegment))\b(?:[\s\S]*?<\/\1>|(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?\/>)/g;
 const propRe = /<(?:[\w-]+:)?([^\s/>:]+)\b(?:\s+(?:[^>"']|"[^"]*"|'[^']*')*)?(?:\/>|>((?:<!\[CDATA\[[\s\S]*?\]\]>|[^<])*)<\/(?:[\w-]+:)?\1>)/g;
 const records = [];
 const headerSet = new Set();
 let f;
 let total = 0;
 while ((f = featRe.exec(xml))) {
  total++;
  if (records.length >= m.maxFeatures) continue;
  const body = f[2];
  geomRe.lastIndex = 0;
  const geomMatch = geomRe.exec(body);
  const props = geomMatch ? body.replace(geomRe, '') : body;
  const raw = {};
  propRe.lastIndex = 0;
  let p;
  while ((p = propRe.exec(props))) {
   const k = _hwiNorm(p[1]);
   if (k && !(k in raw)) {
    raw[k] = _hwiNorm(_hwiDecodeXml(p[2] ?? ''));
    headerSet.add(k);
   }
  }
  const g = geomMatch ? _hwiParseGeometryXml(geomMatch[0], rootSrs) : { geometry: null, errors: [], warnings: [] };
  records.push({ sourceIndex: total, fields: {}, raw, geometry: g.geometry, geometryWarnings: g.warnings, geometryErrors: g.errors });
 }
 if (!total) errors.push('no_features');
 if (total > m.maxFeatures) errors.push(`too_many_features:${total}>${m.maxFeatures}`);
 const headers = [...headerSet];
 const res = resolveImportColumns(headers, m);
 if (total) {
  for (const e of res.errors) if (!errors.includes(e)) errors.push(e);
 }
 warnings.push(...res.warnings);
 const out = records.map(r => {
  const fields = {};
  for (const [key, col] of Object.entries(res.columns)) fields[key] = r.raw[col] ?? '';
  return { ...r, fields };
 });
 return { format: 'gml', delimiter: null, headers, columns: res.columns, records: out, errors, warnings };
}

function _hwiInTh(lon, lat) {
 const b = HIGHWAY_IMPORT_TH_BOUNDS;
 return lon >= b.minLon && lon <= b.maxLon && lat >= b.minLat && lat <= b.maxLat;
}

/** Validate a GeoJSON LineString/MultiLineString/Feature within Thailand bounds.
 * Detects swapped [lat, lon] as an error without silent auto-fixing, and never mutates input.
 * @param {object|string|null|undefined} geom GeoJSON object or JSON string.
 * @returns {{ geometry: object|null, errors: string[], warnings: string[] }} Validation result.
 */
export function validateImportGeometry(geom) {
 if (geom === null || geom === undefined || geom === '') return { geometry: null, errors: [], warnings: [] };
 let g = geom;
 if (typeof g === 'string') {
  try { g = JSON.parse(g); } catch { return { geometry: null, errors: ['geometry_invalid_json'], warnings: [] }; }
 }
 if (g && g.type === 'Feature') {
  if (g.geometry === null) return { geometry: null, errors: [], warnings: [] };
  g = g.geometry;
 }
 if (!g || (g.type !== 'LineString' && g.type !== 'MultiLineString') || !Array.isArray(g.coordinates)) {
  return { geometry: null, errors: ['geometry_unsupported_type'], warnings: [] };
 }
 const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
 if (!lines.length) return { geometry: null, errors: ['geometry_too_few_points'], warnings: [] };
 const errors = [];
 for (const line of lines) {
  if (!Array.isArray(line) || line.length < 2) { errors.push('geometry_too_few_points'); break; }
  for (const pt of line) {
   const [lon, lat] = Array.isArray(pt) ? pt.map(Number) : [NaN, NaN];
   if (!Number.isFinite(lon) || !Number.isFinite(lat)) { errors.push('geometry_non_numeric'); break; }
   if (!_hwiInTh(lon, lat)) {
    if (Math.abs(lon) > 180 || Math.abs(lat) > 90) {
     errors.push(_hwiInTh(lat, lon) ? 'coordinates_swapped_suspected' : 'geometry_projected_or_out_of_range');
    } else {
     errors.push(_hwiInTh(lat, lon) ? 'coordinates_swapped_suspected' : 'geometry_outside_thailand');
    }
    break;
   }
  }
  if (errors.length) break;
 }
 if (errors.length) return { geometry: null, errors, warnings: [] };
 const clone = lines.map(l => l.map(pt => [Number(pt[0]), Number(pt[1])]));
 return {
  geometry: g.type === 'LineString'
   ? { type: 'LineString', coordinates: clone[0] }
   : { type: 'MultiLineString', coordinates: clone },
  errors: [],
  warnings: []
 };
}

function _hwiValidateGeomWithBounds(geom, bounds) {
 if (geom === null || geom === undefined || geom === '') return { geometry: null, errors: [], warnings: [] };
 let g = geom;
 if (typeof g === 'string') {
  try { g = JSON.parse(g); } catch { return { geometry: null, errors: ['geometry_invalid_json'], warnings: [] }; }
 }
 if (g && g.type === 'Feature') {
  if (g.geometry === null) return { geometry: null, errors: [], warnings: [] };
  g = g.geometry;
 }
 if (!g || (g.type !== 'LineString' && g.type !== 'MultiLineString') || !Array.isArray(g.coordinates)) {
  return { geometry: null, errors: ['geometry_unsupported_type'], warnings: [] };
 }
 const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
 if (!lines.length) return { geometry: null, errors: ['geometry_too_few_points'], warnings: [] };
 const inB = (lon, lat) => lon >= bounds.minLon && lon <= bounds.maxLon && lat >= bounds.minLat && lat <= bounds.maxLat;
 const errors = [];
 for (const line of lines) {
  if (!Array.isArray(line) || line.length < 2) { errors.push('geometry_too_few_points'); break; }
  for (const pt of line) {
   const [lon, lat] = Array.isArray(pt) ? pt.map(Number) : [NaN, NaN];
   if (!Number.isFinite(lon) || !Number.isFinite(lat)) { errors.push('geometry_non_numeric'); break; }
   if (!inB(lon, lat)) {
    if (Math.abs(lon) > 180 || Math.abs(lat) > 90) {
     errors.push(inB(lat, lon) ? 'coordinates_swapped_suspected' : 'geometry_projected_or_out_of_range');
    } else {
     errors.push(inB(lat, lon) ? 'coordinates_swapped_suspected' : 'geometry_outside_thailand');
    }
    break;
   }
  }
  if (errors.length) break;
 }
 if (errors.length) return { geometry: null, errors, warnings: [] };
 const clone = lines.map(l => l.map(pt => [Number(pt[0]), Number(pt[1])]));
 return {
  geometry: g.type === 'LineString'
   ? { type: 'LineString', coordinates: clone[0] }
   : { type: 'MultiLineString', coordinates: clone },
  errors: [],
  warnings: []
 };
}

/** Normalize one parsed record against the control section registry without mutating inputs.
 * @param {object} record Record from parseRowCsv or parsePavementGml.
 * @param {object} [context] Registry context: { sections, routes?, surveyYear?, defaultSurveyYear?, defaultSide?, defaultSectionId?, defaultRouteCode?, defaultSectionCode? }.
 * @returns {{ normalized: object|null, errors: string[], warnings: string[] }} Normalization outcome.
 */
export function normalizeImportRow(record, context = {}) {
 const f = (record && record.fields) || {};
 const errors = [...((record && record.geometryErrors) || [])];
 const warnings = [...((record && record.geometryWarnings) || [])];

 const kmStartRaw = _hwiNorm(f.km_start);
 const kmEndRaw = _hwiNorm(f.km_end);
 const parseStation = context.rowCsvAggregate ? pnRowChainage.parse : _hwiParseKm;
 const kmStart = parseStation(kmStartRaw);
 const kmEnd = parseStation(kmEndRaw);
 if (!kmStartRaw) errors.push('km_start_blank'); else if (kmStart === null) errors.push('km_start_invalid');
 if (!kmEndRaw) errors.push('km_end_blank'); else if (kmEnd === null) errors.push('km_end_invalid');
 if (kmStart !== null && kmEnd !== null && kmEnd <= kmStart) errors.push('km_range_invalid');

 const routes = Array.isArray(context.routes) ? context.routes : [];
 const routeById = new Map(routes.filter(Boolean).map(r => [r.id, r.route_code ?? r.routeCode ?? '']));
 const sections = Array.isArray(context.sections) ? context.sections : [];

 const rawRouteCode = _hwiNorm(f.route_code);
 const rawSectionCode = _hwiNorm(f.section_code);
 const defaultSectionId = _hwiNorm(context.defaultSectionId);
 const defaultRouteCode = _hwiNorm(context.defaultRouteCode);
 const defaultSectionCode = _hwiNorm(context.defaultSectionCode);

 let routeCode = rawRouteCode || defaultRouteCode;
 let sectionCode = rawSectionCode || defaultSectionCode;
 let sectionId = null;
 let matchedSection = null;

 if (!rawRouteCode && !rawSectionCode && defaultSectionId) {
  const targetSec = sections.find(s => s && _hwiNorm(s.id ?? s.sectionId) === defaultSectionId);
  if (targetSec) {
   routeCode = _hwiNorm(targetSec.route_code ?? targetSec.routeCode ?? routeById.get(targetSec.route_id ?? targetSec.routeId)) || routeCode;
   sectionCode = _hwiNorm(targetSec.section_code ?? targetSec.sectionCode) || sectionCode;
   if ((targetSec.is_active ?? targetSec.isActive ?? true) === false) {
    errors.push('section_inactive');
   } else {
    matchedSection = targetSec;
    sectionId = targetSec.id ?? targetSec.sectionId ?? null;
   }
  } else {
   errors.push('section_unmatched');
  }
 } else {
  if (!routeCode) errors.push('route_code_blank');
  if (!sectionCode) errors.push('section_code_blank');
  if (routeCode && sectionCode) {
   const allHits = sections.filter(s => {
    if (!s) return false;
    const sRoute = s.route_code ?? s.routeCode ?? routeById.get(s.route_id ?? s.routeId) ?? '';
    const sSection = s.section_code ?? s.sectionCode ?? '';
    return _hwiCodeEq(sRoute, routeCode) && _hwiCodeEq(sSection, sectionCode);
   });
   const activeHits = allHits.filter(s => (s.is_active ?? s.isActive ?? true) !== false);
   if (activeHits.length === 1) {
    matchedSection = activeHits[0];
    sectionId = matchedSection.id ?? matchedSection.sectionId ?? null;
   } else if (activeHits.length > 1) {
    // Disambiguate discontinuous segments (e.g. 4157 0101 [0,2185) vs [5385,10500)) only if KM range fits exactly one active piece.
    const kmHits = (kmStart !== null && kmEnd !== null && kmEnd > kmStart)
     ? activeHits.filter(s => {
        const secStart = _hwiParseKm(s.km_start_m ?? s.kmStartM);
        const secEnd = _hwiParseKm(s.km_end_m ?? s.kmEndM);
        return secStart !== null && secEnd !== null && kmStart >= secStart && kmEnd <= secEnd;
       })
     : [];
    if (kmHits.length === 1) {
     matchedSection = kmHits[0];
     sectionId = matchedSection.id ?? matchedSection.sectionId ?? null;
    } else {
     errors.push('section_ambiguous');
    }
   } else if (allHits.length > 0) {
    errors.push('section_inactive');
   } else {
    errors.push('section_unmatched');
   }
  }
 }

 if (matchedSection && kmStart !== null && kmEnd !== null && kmEnd > kmStart) {
  const secStart = _hwiParseKm(matchedSection.km_start_m ?? matchedSection.kmStartM);
  const secEnd = _hwiParseKm(matchedSection.km_end_m ?? matchedSection.kmEndM);
  if (secStart !== null && secEnd !== null && (kmStart < secStart || kmEnd > secEnd)) {
   warnings.push('km_outside_section_bounds');
  }
 }

 let geometry = null;
 if (record && record.geometry) {
  const v = validateImportGeometry(record.geometry);
  errors.push(...v.errors);
  geometry = v.geometry;
 } else if (_hwiNullDash(f.geometry)) {
  const v = validateImportGeometry(f.geometry);
  errors.push(...v.errors);
  geometry = v.geometry;
 } else if ([f.start_lat, f.start_lon, f.end_lat, f.end_lon].every(x => _hwiNullDash(x) !== null)) {
  const v = validateImportGeometry({
   type: 'LineString',
   coordinates: [[Number(f.start_lon), Number(f.start_lat)], [Number(f.end_lon), Number(f.end_lat)]]
  });
  errors.push(...v.errors);
  geometry = v.geometry;
 } else if (!(record && Array.isArray(record.geometryErrors) && record.geometryErrors.length)) {
  warnings.push('geometry_missing');
 }

 const nonNegNum = v => {
  const t = _hwiNullDash(v);
  if (t === null) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
 };
 const width = nonNegNum(f.width_m);
 const rowWidth = nonNegNum(f.row_width_m);
 const rowWidthLeft = nonNegNum(f.row_width_left_m);
 const rowWidthRight = nonNegNum(f.row_width_right_m);
 const medianWidth = nonNegNum(f.median_width_m);
 const distanceKm = nonNegNum(f.distance_km);
 const twoLaneDistanceKm = nonNegNum(f.two_lane_distance_km);
 const lanesTotal = nonNegNum(f.lanes_total);
 const lanesLeft = nonNegNum(f.lanes_left);
 const lanesRight = nonNegNum(f.lanes_right);
 if (Number.isNaN(width)) errors.push('width_invalid');
 if (Number.isNaN(rowWidth)) errors.push('row_width_invalid');
 if (Number.isNaN(rowWidthLeft)) errors.push('row_width_left_invalid');
 if (Number.isNaN(rowWidthRight)) errors.push('row_width_right_invalid');
 if (Number.isNaN(medianWidth)) errors.push('median_width_invalid');
 if (Number.isNaN(distanceKm)) errors.push('distance_km_invalid');
 if (Number.isNaN(twoLaneDistanceKm)) errors.push('two_lane_distance_km_invalid');
 if (Number.isNaN(lanesTotal)) errors.push('lanes_total_invalid');
 if (Number.isNaN(lanesLeft)) errors.push('lanes_left_invalid');
 if (Number.isNaN(lanesRight)) errors.push('lanes_right_invalid');

 const sideRes = _hwiNormalizeSide(f.side, f.direction, context.defaultSide || 'both');
 if (sideRes.invalid) errors.push('side_invalid');

 let surveyYear = null;
 const rawYear = _hwiNullDash(f.survey_year);
 const ctxYear = context.defaultSurveyYear ?? context.surveyYear;
 if (rawYear !== null) {
  const y = Number(rawYear);
  if (!Number.isInteger(y) || y < 1900 || y > 2700) errors.push('survey_year_invalid');
  else surveyYear = y;
 } else if (ctxYear !== undefined && ctxYear !== null && String(ctxYear).trim() !== '') {
  const y = Number(ctxYear);
  if (!Number.isInteger(y) || y < 1900 || y > 2700) errors.push('survey_year_invalid');
  else surveyYear = y;
 }

 const resolvedRowLeft = rowWidthLeft !== null
  ? rowWidthLeft
  : (rowWidthRight === null && rowWidth !== null && sideRes.value === 'left' ? rowWidth : null);
 const resolvedRowRight = rowWidthRight !== null
  ? rowWidthRight
  : (rowWidthLeft === null && rowWidth !== null && sideRes.value === 'right' ? rowWidth : null);

 const roadType = _hwiNullDash(f.road_type);
 const roadForm = _hwiNullDash(f.road_form);
 const explicitLane = _hwiNullDash(f.lane);
 const derivedLane = explicitLane || roadType || null;

 if (errors.length) return { normalized: null, errors, warnings };
 return {
  normalized: {
   source_index: record.sourceIndex ?? null,
   section_id: sectionId,
   route_code: routeCode,
   section_code: sectionCode,
   survey_year: surveyYear,
   km_start_m: kmStart,
   km_end_m: kmEnd,
   length_m: context.rowCsvAggregate ? pnRowChainage.metres(kmStart,kmEnd) : kmEnd - kmStart,
   side: sideRes.value,
   direction: _hwiNullDash(f.direction),
   lane: derivedLane,
   road_type: roadType,
   road_form: roadForm,
   lanes_total: lanesTotal,
   lanes_left: lanesLeft,
   lanes_right: lanesRight,
   median_type: _hwiNullDash(f.median_type),
   median_width_m: medianWidth,
   eq: _hwiNullDash(f.eq),
   mission: _hwiNullDash(f.mission),
   distance_km: distanceKm,
   two_lane_distance_km: twoLaneDistanceKm,
   tambon_name: _hwiNullDash(f.tambon_name),
   amphoe_name: _hwiNullDash(f.amphoe_name),
   province_name: _hwiNullDash(f.province_name),
   surface_type: _hwiNullDash(f.surface_type),
   width_m: width,
   row_width_m: rowWidth,
   row_width_left_m: resolvedRowLeft,
   row_width_right_m: resolvedRowRight,
   legal_reference: _hwiNullDash(f.legal_reference),
   source_status: _hwiNullDash(f.source_status),
   note: _hwiNullDash(f.note),
   name: _hwiNullDash(f.name),
   geometry
  },
  errors,
  warnings
 };
}

/** Normalize all parsed records and detect intra-batch duplicates (same section, year, side, direction, lane, KM range).
 * @param {object} parsed Output of parseRowCsv or parsePavementGml.
 * @param {object} [context] Registry context: { sections, routes?, surveyYear?, defaultSurveyYear?, defaultSide?, defaultSectionId?, defaultRouteCode?, defaultSectionCode? }.
 * @returns {Array<{ sourceIndex: number, raw: object, normalized: object|null, errors: string[], warnings: string[] }>}
 */
export function normalizeImportBatch(parsed, context = {}) {
 const seen = new Map();
 return ((parsed && parsed.records) || []).map(rec => {
  const r = normalizeImportRow(rec, context.rowCsvAggregate?{...context,defaultSide:'both'}:context);
  if(context.rowCsvAggregate){
   const f=rec.fields??{};
   if([f.side,f.direction].some(v=>_hwiNullDash(v)&&_hwiNormalizeSide(v,null).value!=='both'))r.errors.push('row_csv_split_side');
   if(_hwiNullDash(f.legal_reference))r.errors.push('row_csv_legacy_legal');
   if(r.normalized){
    const n=r.normalized,left=n.row_width_left_m,right=n.row_width_right_m;
    const km=_hwiNullDash(f.distance_km);
    const metres=_hwiNullDash(Object.entries(rec.raw??{}).find(([key])=>_hwiNorm(key).toLowerCase()==='length_m')?.[1]);
    if((km!=null&&(!/^\d+(?:\.\d{1,5})?$/.test(km)||Math.round(Number(km)*100000)!==Math.round(n.length_m*100)))||
       (metres!=null&&(!/^\d+(?:\.\d{1,2})?$/.test(metres)||pnRowChainage.parse(metres)!==n.length_m)))r.errors.push('row_csv_distance_conflict');
    if(left!=null&&right!=null&&n.row_width_m!=null&&Math.abs(left+right-n.row_width_m)>1e-6)r.errors.push('row_csv_total_conflict');
    r.normalized={section_id:n.section_id,route_code:n.route_code,section_code:n.section_code,km_start_m:n.km_start_m,
     km_end_m:n.km_end_m,length_m:n.length_m,row_width_left_m:left,row_width_right_m:right};
   }
   if(r.errors.length)r.normalized=null;
  }
  const raw = rec && rec.raw && typeof rec.raw === 'object' ? { ...rec.raw } : {};
  if (r.normalized) {
   const n = r.normalized;
   const key = `${n.section_id ?? `${n.route_code}/${n.section_code}`}|${n.survey_year ?? ''}|${n.side ?? ''}|${n.direction ?? ''}|${n.lane ?? ''}|${n.km_start_m}|${n.km_end_m}`;
   if (seen.has(key)) {
    return { sourceIndex: rec.sourceIndex, raw, normalized: null, errors: [`duplicate_row:${seen.get(key)}`], warnings: r.warnings };
   }
   seen.set(key, rec.sourceIndex);
  }
  return { sourceIndex: rec.sourceIndex, raw, ...r };
 });
}

/** Summarize normalized import batch results and file-level issues.
 * @param {Array<object>} results Output of normalizeImportBatch.
 * @param {object|null} [parsed] Optional parser output for fileErrors/fileWarnings.
 * @returns {object} Batch summary metrics and gate booleans.
 */
export function summarizeImportBatch(results, parsed = null) {
 const list = Array.isArray(results) ? results : [];
 const errorCounts = {};
 const warningCounts = {};
 const bump = (o, code) => { const k = String(code).split(':')[0]; o[k] = (o[k] || 0) + 1; };
 let valid = 0;
 let totalLength = 0;
 let withGeometry = 0;
 for (const r of list) {
  (r.errors || []).forEach(e => bump(errorCounts, e));
  (r.warnings || []).forEach(w => bump(warningCounts, w));
  if (r.normalized) {
   valid++;
   totalLength += r.normalized.length_m;
   if (r.normalized.geometry) withGeometry++;
  }
 }
 const fileErrors = parsed ? [...(parsed.errors || [])] : [];
 const fileWarnings = parsed ? [...(parsed.warnings || [])] : [];
 return {
  total: list.length,
  valid,
  invalid: list.length - valid,
  withGeometry,
  totalLengthM: totalLength,
  errorCounts,
  warningCounts,
  fileErrors,
  fileWarnings,
  canStage: fileErrors.length === 0 && list.length > 0,
  hasValidRows: fileErrors.length === 0 && valid > 0,
  canCommit: fileErrors.length === 0 && valid > 0 && valid === list.length
 };
}

/** Compute lowercase SHA-256 hex digest of UTF-8 text via globalThis.crypto.subtle.
 * @param {string} text Input text.
 * @returns {Promise<string>} 64-character lowercase hex digest.
 */
export async function sha256Hex(text) {
 const subtle = globalThis.crypto && globalThis.crypto.subtle;
 if (!subtle) throw new Error('crypto_subtle_unavailable');
 const buf = await subtle.digest('SHA-256', new TextEncoder().encode(String(text ?? '')));
 return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const _hwiSplitSectionEndpoints = desc => {
 const text = _hwiNullDash(desc);
 if (!text) return { origin_name: null, destination_name: null };
 const m = text.match(/^(.+?)\s+[-–]\s+(.+)$/);
 if (m) return { origin_name: _hwiNorm(m[1]) || null, destination_name: _hwiNorm(m[2]) || null };
 return { origin_name: null, destination_name: null };
};

const _hwiRegistryCsvAliases = Object.freeze({
 district_code: Object.freeze(['district code', 'district_code', 'districtcode']),
 district_name: Object.freeze(['district name', 'district_name', 'districtname', 'แขวงทางหลวง']),
 route_code: Object.freeze(['road no.', 'road no', 'road_no', 'road_code', 'route_code', 'หมายเลขทางหลวง']),
 section_code: Object.freeze(['cs no.', 'cs no', 'cs_no', 'cs_code', 'section_code', 'ตอนควบคุม']),
 depot_code: Object.freeze(['depot code', 'depot_code', 'depotcode']),
 depot_name: Object.freeze(['depot name', 'depot_name', 'depotname', 'หมวดทางหลวง']),
 section_name: Object.freeze(['description', 'section_name', 'name', 'ชื่อตอน']),
 km_start: Object.freeze(['start', 'km_start', 'km_start_m', 'กม.เริ่มต้น']),
 km_end: Object.freeze(['end', 'km_end', 'km_end_m', 'กม.สิ้นสุด']),
 length_km: Object.freeze(['length', 'length_km', 'ระยะทาง']),
 proclaim_date: Object.freeze(['proclaim date', 'proclaim_date', 'proclaim_d']),
 remark: Object.freeze(['remark', 'note', 'หมายเหตุ'])
});

/** Parse DOH Roadnet Section Registry CSV (e.g. roadnet_section_(4).csv).
 * Preserves leading zeros ('0042', '0043', '0409') and discontinuous sections (e.g. 4157 0101).
 * @param {string} text Raw CSV text.
 * @returns {{ format: 'registry_csv', delimiter: string, headers: string[], columns: object, records: Array<object>, errors: string[], warnings: string[] }}
 */
export function parseRegistryCsv(text) {
 const { delimiter, rows, unterminatedQuote } = tokenizeCsv(text);
 const errors = [];
 const warnings = [];
 if (unterminatedQuote) errors.push('unterminated_quote');
 if (!rows.length) {
  return { format: 'registry_csv', delimiter, headers: [], columns: {}, records: [], errors: [...errors, 'empty_file'], warnings };
 }
 const headers = rows[0].map(h => _hwiNorm(h));
 while (headers.length && headers[headers.length - 1] === '') headers.pop();

 const foldedHeaders = headers.map(h => ({ raw: h, f: _hwiFold(h) })).filter(h => h.raw !== '');
 const columns = {};
 for (const [key, aliases] of Object.entries(_hwiRegistryCsvAliases)) {
  const set = new Set(aliases.map(_hwiFold));
  const hits = [...new Set(foldedHeaders.filter(h => set.has(h.f)).map(h => h.raw))];
  if (hits.length > 1) errors.push(`ambiguous_mapping:${key}:${hits.join('|')}`);
  else if (hits.length === 1) columns[key] = hits[0];
 }
 for (const req of ['route_code', 'section_code', 'section_name', 'km_start', 'km_end']) {
  if (!columns[req]) errors.push(`missing_required_field:${req}`);
 }
 const usedCols = new Set(Object.values(columns));
 for (const h of headers) {
  if (h !== '' && !usedCols.has(h)) warnings.push(`unmapped_column:${h}`);
 }

 const dataRows = rows.slice(1);
 if (dataRows.length > HIGHWAY_IMPORT_MAX_FEATURES) {
  errors.push(`too_many_features:${dataRows.length}>${HIGHWAY_IMPORT_MAX_FEATURES}`);
 }
 const records = dataRows.slice(0, HIGHWAY_IMPORT_MAX_FEATURES).map((cells, idx) => {
  const raw = {};
  headers.forEach((h, i) => { raw[h] = _hwiNorm(cells[i] ?? ''); });
  const get = key => (columns[key] ? raw[columns[key]] ?? '' : '');
  const rowErrors = [];
  const rowWarnings = [];

  const routeCode = _hwiNorm(get('route_code'));
  const sectionCode = _hwiNorm(get('section_code'));
  const sectionName = _hwiNullDash(get('section_name')) || '';
  if (!routeCode) rowErrors.push('route_code_blank');
  if (!sectionCode) rowErrors.push('section_code_blank');
  if (!sectionName) rowErrors.push('section_name_blank');

  const kmStartRaw = _hwiNorm(get('km_start'));
  const kmEndRaw = _hwiNorm(get('km_end'));
  const kmStartM = _hwiParseKm(kmStartRaw);
  const kmEndM = _hwiParseKm(kmEndRaw);
  if (!kmStartRaw) rowErrors.push('km_start_blank'); else if (kmStartM === null) rowErrors.push('km_start_invalid');
  if (!kmEndRaw) rowErrors.push('km_end_blank'); else if (kmEndM === null) rowErrors.push('km_end_invalid');
  if (kmStartM !== null && kmEndM !== null && kmEndM <= kmStartM) rowErrors.push('km_range_invalid');

  const rawLen = _hwiNullDash(get('length_km'));
  const parsedLen = rawLen !== null ? Number(rawLen) : (kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? +((kmEndM - kmStartM) / 1000).toFixed(3) : null);
  const lengthKm = parsedLen !== null && Number.isFinite(parsedLen) && parsedLen >= 0 ? parsedLen : null;
  if (rawLen !== null && lengthKm === null) rowWarnings.push('length_km_invalid');

  const rawDate = _hwiNullDash(get('proclaim_date'));
  const proclaimDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const endpoints = _hwiSplitSectionEndpoints(sectionName);

  return {
   sourceIndex: idx + 1,
   route_code: routeCode,
   section_code: sectionCode,
   section_name: sectionName,
   origin_name: endpoints.origin_name,
   destination_name: endpoints.destination_name,
   km_start_m: kmStartM,
   km_end_m: kmEndM,
   length_km: lengthKm,
   district_code: _hwiNullDash(get('district_code')),
   district_name: _hwiNullDash(get('district_name')),
   depot_code: _hwiNullDash(get('depot_code')),
   depot_name: _hwiNullDash(get('depot_name')),
   proclaim_date: proclaimDate,
   remark: _hwiNullDash(get('remark')),
   raw,
   errors: rowErrors,
   warnings: rowWarnings
  };
 });

 return { format: 'registry_csv', delimiter, headers, columns, records, errors, warnings };
}

function _hwiToBytes(input) {
 if (input instanceof Uint8Array) return input;
 if (input instanceof ArrayBuffer) return new Uint8Array(input);
 if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
 return null;
}

function _hwiDecodeCp874(bytes) {
 const specials = {
  0x80: 0x20AC, 0x85: 0x2026, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201C, 0x94: 0x201D, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014
 };
 let out = '';
 for (let i = 0; i < bytes.length; i++) {
  const b = bytes[i];
  if (b < 0x80) out += String.fromCharCode(b);
  else if ((b >= 0xA1 && b <= 0xDA) || (b >= 0xDF && b <= 0xFB)) out += String.fromCharCode(b + 0x0D60);
  else if (specials[b]) out += String.fromCharCode(specials[b]);
  else out += '\uFFFD';
 }
 return out;
}

function _hwiDecodeDbfText(bytes, encodingHint) {
 const hint = String(encodingHint || '').trim().toLowerCase();
 if (hint && /874|tis[-_]?620/.test(hint)) {
  return _hwiDecodeCp874(bytes);
 }
 if (hint && /utf[-_]?8/.test(hint)) {
  return new TextDecoder('utf-8').decode(bytes);
 }
 try {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
 } catch {
  return _hwiDecodeCp874(bytes);
 }
}

async function _hwiInflateRaw(compressedBytes) {
 if (typeof globalThis.DecompressionStream === 'function') {
  const ds = new globalThis.DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const writePromise = writer.write(compressedBytes).then(() => writer.close());
  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
   const { done, value } = await reader.read();
   if (done) break;
   if (value && value.length) {
    chunks.push(value);
    total += value.length;
   }
  }
  await writePromise;
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
 }
 if (typeof process !== 'undefined' && process.versions && process.versions.node) {
  const zlib = await import('node:zlib');
  return new Uint8Array(zlib.inflateRawSync(compressedBytes));
 }
 throw new Error('deflate_unsupported');
}

async function _hwiUnzipEntries(bytes) {
 if (!bytes || bytes.length < 22) return { entries: null, errors: ['zip_invalid_format'] };
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 const minOff = Math.max(0, bytes.length - 65557);
 let eocdOff = -1;
 for (let i = bytes.length - 22; i >= minOff; i--) {
  if (view.getUint32(i, true) === 0x06054b50) {
   const commentLen = view.getUint16(i + 20, true);
   if (i + 22 + commentLen <= bytes.length) { eocdOff = i; break; }
  }
 }
 if (eocdOff < 0) return { entries: null, errors: ['zip_invalid_format'] };

 const entryCount = view.getUint16(eocdOff + 10, true);
 const cdSize = view.getUint32(eocdOff + 12, true);
 const cdOffset = view.getUint32(eocdOff + 16, true);
 if (cdOffset + cdSize > bytes.length) return { entries: null, errors: ['zip_invalid_format'] };

 const utf8Dec = new TextDecoder('utf-8');
 const entries = new Map();
 const errors = [];
 let pos = cdOffset;
 for (let idx = 0; idx < entryCount && pos + 46 <= bytes.length; idx++) {
  if (view.getUint32(pos, true) !== 0x02014b50) {
   errors.push('zip_invalid_central_directory');
   break;
  }
  const flags = view.getUint16(pos + 8, true);
  const method = view.getUint16(pos + 10, true);
  const compSize = view.getUint32(pos + 20, true);
  const nameLen = view.getUint16(pos + 28, true);
  const extraLen = view.getUint16(pos + 30, true);
  const commentLen = view.getUint16(pos + 32, true);
  const lfhOffset = view.getUint32(pos + 42, true);

  const nameBytes = bytes.subarray(pos + 46, pos + 46 + nameLen);
  const name = ((flags & 0x0800) ? utf8Dec.decode(nameBytes) : _hwiDecodeDbfText(nameBytes, '')).replace(/\\/g, '/');
  pos += 46 + nameLen + extraLen + commentLen;

  if (!name || name.endsWith('/') || name.startsWith('__MACOSX/')) continue;
  if (lfhOffset + 30 > bytes.length || view.getUint32(lfhOffset, true) !== 0x04034b50) {
   errors.push(`zip_invalid_entry:${name}`);
   continue;
  }
  const lfhNameLen = view.getUint16(lfhOffset + 26, true);
  const lfhExtraLen = view.getUint16(lfhOffset + 28, true);
  const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
  const dataEnd = dataStart + compSize;
  if (dataEnd > bytes.length) {
   errors.push(`zip_truncated_entry:${name}`);
   continue;
  }
  const slice = bytes.subarray(dataStart, dataEnd);
  if (method === 0) {
   entries.set(name, slice.slice());
  } else if (method === 8) {
   try {
    entries.set(name, await _hwiInflateRaw(slice));
   } catch {
    errors.push(`zip_inflate_failed:${name}`);
   }
  } else {
   errors.push(`zip_unsupported_compression:${method}:${name}`);
  }
 }
 return { entries, errors };
}

function _hwiParsePrjWkt(prjText) {
 const raw = _hwiNorm(prjText);
 if (!raw) return { crs: '', supported: true, missing: true };
 const isProjected = /^\s*PROJCS\s*\[/i.test(raw) || /PROJECTION\s*\[/i.test(raw) || /\bUTM\b/i.test(raw) || /UNIT\s*\[\s*"(?:Meter|Metre|m)"/i.test(raw);
 const epsgMatch = raw.match(/AUTHORITY\s*\[\s*"EPSG"\s*,\s*"?(\d{4,5})"?\s*\]/i);
 const zoneMatch = raw.match(/UTM[_ ]Zone[_ ](\d+[NS]?)/i);
 if (isProjected) {
  const code = epsgMatch ? `EPSG:${epsgMatch[1]}` : (zoneMatch ? `UTM_${zoneMatch[1]}` : 'PROJCS');
  return { crs: code, supported: false, missing: false };
 }
 if (/GCS_WGS_1984|WGS[_ ]1984|D_WGS_1984|CRS:?84/i.test(raw) || (epsgMatch && epsgMatch[1] === '4326')) {
  return { crs: epsgMatch ? `EPSG:${epsgMatch[1]}` : 'GCS_WGS_1984', supported: true, missing: false };
 }
 const geogcsMatch = raw.match(/^\s*GEOGCS\s*\[\s*"([^"]+)"/i);
 return { crs: epsgMatch ? `EPSG:${epsgMatch[1]}` : (geogcsMatch ? geogcsMatch[1] : raw.slice(0, 48)), supported: false, missing: false };
}

function _hwiParseDbf(dbfBytes, cpgText) {
 if (!dbfBytes || dbfBytes.length < 33) return { fields: [], records: [], encoding: 'utf-8', errors: ['dbf_invalid_format'] };
 const view = new DataView(dbfBytes.buffer, dbfBytes.byteOffset, dbfBytes.byteLength);
 const numRecords = view.getUint32(4, true);
 const headerLength = view.getUint16(8, true);
 const recordLength = view.getUint16(10, true);
 const ldid = dbfBytes[29];
 if (headerLength < 33 || headerLength > dbfBytes.length || recordLength < 1) {
  return { fields: [], records: [], encoding: 'utf-8', errors: ['dbf_invalid_header'] };
 }
 let encodingHint = _hwiNorm(cpgText);
 if (!encodingHint && ldid === 0x7A) encodingHint = 'cp874';

 const fields = [];
 for (let pos = 32; pos + 32 <= headerLength && dbfBytes[pos] !== 0x0D; pos += 32) {
  let nameEnd = pos;
  while (nameEnd < pos + 11 && dbfBytes[nameEnd] !== 0) nameEnd++;
  const name = new TextDecoder('ascii').decode(dbfBytes.subarray(pos, nameEnd)).trim();
  const type = String.fromCharCode(dbfBytes[pos + 11]);
  const length = dbfBytes[pos + 16];
  fields.push({ name, type, length });
 }

 const records = [];
 for (let i = 0; i < numRecords; i++) {
  const off = headerLength + i * recordLength;
  if (off + recordLength > dbfBytes.length) break;
  const deleted = dbfBytes[off] === 0x2A;
  let p = off + 1;
  const row = {};
  for (const f of fields) {
   const slice = dbfBytes.subarray(p, Math.min(p + f.length, off + recordLength));
   let zeroAt = slice.indexOf(0);
   const trimmedBytes = zeroAt >= 0 ? slice.subarray(0, zeroAt) : slice;
   let val = _hwiDecodeDbfText(trimmedBytes, encodingHint).trim();
   if (f.type === 'D' && /^\d{8}$/.test(val)) {
    val = `${val.slice(0, 4)}-${val.slice(4, 6)}-${val.slice(6, 8)}`;
   }
   row[f.name] = val;
   p += f.length;
  }
  records.push({ deleted, row });
 }
 const resolvedEnc = encodingHint && /874|tis[-_]?620/i.test(encodingHint) ? 'cp874' : 'utf-8';
 return { fields: fields.map(f => f.name), records, encoding: resolvedEnc, errors: [] };
}

function _hwiParseShp(shpBytes) {
 if (!shpBytes || shpBytes.length < 100) return { shapeType: 0, records: [], errors: ['shp_invalid_format'] };
 const view = new DataView(shpBytes.buffer, shpBytes.byteOffset, shpBytes.byteLength);
 if (view.getInt32(0, false) !== 9994) return { shapeType: 0, records: [], errors: ['shp_invalid_file_code'] };
 const fileShapeType = view.getInt32(32, true);
 const records = [];
 const errors = [];
 let pos = 100;
 while (pos + 8 <= shpBytes.length) {
  const recNum = view.getInt32(pos, false);
  const contentWords = view.getInt32(pos + 4, false);
  const contentLen = contentWords * 2;
  const bodyOff = pos + 8;
  if (contentLen < 4 || bodyOff + contentLen > shpBytes.length) {
   errors.push(`shp_truncated_record:${recNum}`);
   break;
  }
  const stype = view.getInt32(bodyOff, true);
  if (stype === 0) {
   records.push({ recordNumber: recNum, geometry: null, errors: [], warnings: ['geometry_missing'] });
  } else if (stype === 3 || stype === 13 || stype === 23) {
   if (contentLen < 44) {
    records.push({ recordNumber: recNum, geometry: null, errors: ['shp_invalid_polyline'], warnings: [] });
   } else {
    const numParts = view.getInt32(bodyOff + 36, true);
    const numPoints = view.getInt32(bodyOff + 40, true);
    const partsOff = bodyOff + 44;
    const ptsOff = partsOff + numParts * 4;
    if (numParts < 1 || numPoints < 2 || ptsOff + numPoints * 16 > bodyOff + contentLen) {
     records.push({ recordNumber: recNum, geometry: null, errors: ['shp_invalid_polyline_parts'], warnings: [] });
    } else {
     const parts = [];
     for (let p = 0; p < numParts; p++) parts.push(view.getInt32(partsOff + p * 4, true));
     const lines = [];
     for (let p = 0; p < numParts; p++) {
      const startIdx = parts[p];
      const endIdx = p + 1 < numParts ? parts[p + 1] : numPoints;
      const line = [];
      for (let j = startIdx; j < endIdx && j < numPoints; j++) {
       const ptOff = ptsOff + j * 16;
       const lon = view.getFloat64(ptOff, true);
       const lat = view.getFloat64(ptOff + 8, true);
       line.push([lon, lat]);
      }
      if (line.length) lines.push(line);
     }
     const rawGeom = lines.length === 1
      ? { type: 'LineString', coordinates: lines[0] }
      : { type: 'MultiLineString', coordinates: lines };
     const checked = _hwiValidateGeomWithBounds(rawGeom, { minLon: 96, maxLon: 107, minLat: 4, maxLat: 22 });
     records.push({ recordNumber: recNum, geometry: checked.geometry, errors: checked.errors, warnings: checked.warnings });
    }
   }
  } else {
   records.push({ recordNumber: recNum, geometry: null, errors: [`unsupported_shape_type:${stype}`], warnings: [] });
  }
  pos = bodyOff + contentLen;
 }
 return { shapeType: fileShapeType, records, errors };
}

/** Parse a zipped ESRI Shapefile (.shp Type 3/13/23 PolyLine, .dbf UTF-8/CP874, .cpg, .prj WGS84) in pure zero-dep JS.
 * Supports compression 0 (store) and 8 (deflate) via DecompressionStream('deflate-raw') or node:zlib fallback.
 * @param {ArrayBuffer|Uint8Array} arrayBuffer Binary ZIP buffer.
 * @returns {Promise<{ format: 'shapefile_zip', crs: string, encoding: string, headers: string[], records: Array<object>, errors: string[], warnings: string[] }>}
 */
export async function parseShapefileZip(arrayBuffer) {
 const bytes = _hwiToBytes(arrayBuffer);
 if (!bytes) {
  return { format: 'shapefile_zip', crs: '', encoding: 'utf-8', headers: [], records: [], errors: ['zip_invalid_input'], warnings: [] };
 }
 const unzipped = await _hwiUnzipEntries(bytes);
 const errors = [...(unzipped.errors || [])];
 const warnings = [];
 if (!unzipped.entries) {
  return { format: 'shapefile_zip', crs: '', encoding: 'utf-8', headers: [], records: [], errors, warnings };
 }

 const findByExt = ext => {
  const re = new RegExp(`\\.${ext}$`, 'i');
  for (const [name, buf] of unzipped.entries.entries()) {
   if (re.test(name)) return { name, buf };
  }
  return null;
 };
 const shpEntry = findByExt('shp');
 const dbfEntry = findByExt('dbf');
 const prjEntry = findByExt('prj');
 const cpgEntry = findByExt('cpg');

 if (!shpEntry) errors.push('missing_shp_file');
 if (!dbfEntry) errors.push('missing_dbf_file');

 let crs = '';
 if (prjEntry) {
  const prjInfo = _hwiParsePrjWkt(new TextDecoder('utf-8').decode(prjEntry.buf));
  crs = prjInfo.crs;
  if (!prjInfo.supported) errors.push(`unsupported_crs:${prjInfo.crs}`);
 } else {
  warnings.push('missing_prj_file');
 }

 const cpgText = cpgEntry ? new TextDecoder('utf-8').decode(cpgEntry.buf) : '';
 const dbf = dbfEntry ? _hwiParseDbf(dbfEntry.buf, cpgText) : { fields: [], records: [], encoding: 'utf-8', errors: [] };
 const shp = shpEntry ? _hwiParseShp(shpEntry.buf) : { shapeType: 0, records: [], errors: [] };
 errors.push(...dbf.errors, ...shp.errors);

 if (dbf.records.length && shp.records.length && dbf.records.length !== shp.records.length) {
  errors.push(`dbf_shp_count_mismatch:${dbf.records.length}!=${shp.records.length}`);
 }

 const count = Math.min(dbf.records.length, shp.records.length, HIGHWAY_IMPORT_MAX_FEATURES);
 if (Math.max(dbf.records.length, shp.records.length) > HIGHWAY_IMPORT_MAX_FEATURES) {
  errors.push(`too_many_features:${Math.max(dbf.records.length, shp.records.length)}>${HIGHWAY_IMPORT_MAX_FEATURES}`);
 }

 const records = [];
 for (let i = 0; i < count; i++) {
  const dRec = dbf.records[i];
  const sRec = shp.records[i];
  if (dRec.deleted) continue;
  const r = dRec.row;
  const routeCode = _hwiNorm(r.road_code ?? r.ROAD_CODE ?? r.route_code ?? r.ROUTE_CODE ?? '');
  const sectionCode = _hwiNorm(r.code ?? r.CODE ?? r.section_code ?? r.SECTION_CODE ?? r.cs_code ?? '');
  const roadName = _hwiNullDash(r.road_name ?? r.ROAD_NAME);
  const sectionName = _hwiNullDash(r.name ?? r.NAME ?? r.section_name ?? r.SECTION_NAME) || '';
  const kmStartM = _hwiParseKm(r.km_start ?? r.KM_START);
  const kmEndM = _hwiParseKm(r.km_end ?? r.KM_END);
  const recErrors = [...sRec.errors];
  const recWarnings = [...sRec.warnings];
  if (!routeCode) recErrors.push('route_code_blank');
  if (!sectionCode) recErrors.push('section_code_blank');
  if (kmStartM === null) recErrors.push('km_start_invalid');
  if (kmEndM === null) recErrors.push('km_end_invalid');
  if (kmStartM !== null && kmEndM !== null && kmEndM <= kmStartM) recErrors.push('km_range_invalid');

  const rawDate = _hwiNullDash(r.proclaim_d ?? r.PROCLAIM_D ?? r.proclaim_date);
  const proclaimDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const endpoints = _hwiSplitSectionEndpoints(sectionName);

  records.push({
   sourceIndex: i + 1,
   route_code: routeCode,
   section_code: sectionCode,
   road_name: roadName,
   road_id: _hwiNullDash(r.road_id ?? r.ROAD_ID),
   section_name: sectionName,
   origin_name: endpoints.origin_name,
   destination_name: endpoints.destination_name,
   km_start_m: kmStartM,
   km_end_m: kmEndM,
   district_code: _hwiNullDash(r.district_c ?? r.DISTRICT_C ?? r.district_code),
   district_name: _hwiNullDash(r.district_n ?? r.DISTRICT_N ?? r.district_name),
   depot_code: _hwiNullDash(r.depot_code ?? r.DEPOT_CODE),
   depot_name: _hwiNullDash(r.depot_name ?? r.DEPOT_NAME),
   proclaim_date: proclaimDate,
   remark: _hwiNullDash(r.remark ?? r.REMARK),
   source_record_id: _hwiNullDash(r.gid ?? r.section_gi ?? r.section_id),
   geometry: sRec.geometry,
   geometryErrors: [...sRec.errors],
   geometryWarnings: [...sRec.warnings],
   errors: recErrors,
   warnings: recWarnings,
   raw: r
  });
 }

 return {
  format: 'shapefile_zip',
  crs,
  encoding: dbf.encoding,
  headers: dbf.fields,
  records,
  errors,
  warnings
 };
}

/** Merge Roadnet Registry CSV records and Shapefile ZIP records by (route_code, section_code, km_start_m, km_end_m).
 * Keeps discontinuous segments separate (e.g. 4157 0101 [0,2185) and [5385,10500)) and extracts official road_name & referenceGeom.
 * @param {Array<object>|object|null} csvRecords Array of records or output object from parseRegistryCsv.
 * @param {Array<object>|object|null} shpRecords Array of records or output object from parseShapefileZip.
 * @returns {{ routes: Array<object>, sections: Array<object>, warnings: string[], errors: string[] }}
 */
export function mergeRegistrySources(csvRecords, shpRecords) {
 const csvObj = csvRecords && !Array.isArray(csvRecords) && Array.isArray(csvRecords.records) ? csvRecords : null;
 const shpObj = shpRecords && !Array.isArray(shpRecords) && Array.isArray(shpRecords.records) ? shpRecords : null;
 const csvList = csvObj ? csvObj.records : (Array.isArray(csvRecords) ? csvRecords : []);
 const shpList = shpObj ? shpObj.records : (Array.isArray(shpRecords) ? shpRecords : []);

 const errors = [...((csvObj && csvObj.errors) || []), ...((shpObj && shpObj.errors) || [])];
 const warnings = [...((csvObj && csvObj.warnings) || []), ...((shpObj && shpObj.warnings) || [])];

 const makeKey = r => {
  const rc = _hwiCodeKey(r?.route_code);
  const sc = _hwiCodeKey(r?.section_code);
  const ks = Number.isInteger(r?.km_start_m) ? r.km_start_m : 'na';
  const ke = Number.isInteger(r?.km_end_m) ? r.km_end_m : 'na';
  return `${rc}|${sc}|${ks}|${ke}`;
 };

 const csvByKey = new Map();
 for (const r of csvList) {
  if (!r) continue;
  for (const e of r.errors || []) errors.push(`csv_row_${r.sourceIndex ?? '?'}:${e}`);
  const k = makeKey(r);
  if (csvByKey.has(k)) warnings.push(`duplicate_csv_section:${r.route_code}/${r.section_code}@${r.km_start_m}-${r.km_end_m}`);
  else csvByKey.set(k, r);
 }

 const shpByKey = new Map();
 for (const r of shpList) {
  if (!r) continue;
  for (const e of r.errors || []) errors.push(`shp_row_${r.sourceIndex ?? '?'}:${e}`);
  const k = makeKey(r);
  if (shpByKey.has(k)) warnings.push(`duplicate_shp_section:${r.route_code}/${r.section_code}@${r.km_start_m}-${r.km_end_m}`);
  else shpByKey.set(k, r);
 }

 const allKeys = [...new Set([...csvByKey.keys(), ...shpByKey.keys()])];
 const routeMap = new Map();
 const sections = [];

 for (const k of allKeys) {
  const c = csvByKey.get(k) || null;
  const s = shpByKey.get(k) || null;
  if (c && shpList.length && !s) {
   warnings.push(`missing_shapefile_geometry:${c.route_code}/${c.section_code}@${c.km_start_m}-${c.km_end_m}`);
  } else if (s && csvList.length && !c) {
   warnings.push(`shapefile_only_section:${s.route_code}/${s.section_code}@${s.km_start_m}-${s.km_end_m}`);
  }

  const routeCode = _hwiNorm(c?.route_code || s?.route_code);
  const sectionCode = _hwiNorm(c?.section_code || s?.section_code);
  const sectionName = _hwiNorm(c?.section_name || s?.section_name);
  const kmStartM = c?.km_start_m ?? s?.km_start_m ?? null;
  const kmEndM = c?.km_end_m ?? s?.km_end_m ?? null;
  if (!routeCode || !sectionCode || !sectionName || kmStartM === null || kmEndM === null || kmEndM <= kmStartM) {
   continue;
  }

  const routeKey = _hwiCodeKey(routeCode);
  const roadName = _hwiNullDash(s?.road_name);
  if (!routeMap.has(routeKey)) {
   const stripped = _hwiCodeKey(routeCode);
   const aliases = [...new Set([`ทล.${routeCode}`, ...(stripped && stripped !== routeCode ? [stripped, `ทล.${stripped}`] : [])])];
   routeMap.set(routeKey, {
    network_owner_code: 'DOH',
    route_code: routeCode,
    official_name: roadName || `ทางหลวงแผ่นดินหมายเลข ${routeCode}`,
    highway_class: 'ทางหลวงแผ่นดิน',
    aliases,
    is_active: true,
    source_system: 'doh_roadnet',
    source_record_id: s?.road_id || null
   });
  } else if (roadName) {
   const existingRoute = routeMap.get(routeKey);
   if (existingRoute.official_name.startsWith('ทางหลวงแผ่นดินหมายเลข ')) {
    existingRoute.official_name = roadName;
   }
   if (!existingRoute.source_record_id && s?.road_id) {
    existingRoute.source_record_id = s.road_id;
   }
  }

  const endpoints = _hwiSplitSectionEndpoints(sectionName);
  const originName = c?.origin_name || s?.origin_name || endpoints.origin_name;
  const destinationName = c?.destination_name || s?.destination_name || endpoints.destination_name;
  const districtCode = c?.district_code || s?.district_code || null;
  const depotCode = c?.depot_code || s?.depot_code || null;
  const referenceGeom = s?.geometry ? JSON.parse(JSON.stringify(s.geometry)) : null;

  sections.push({
   route_code: routeCode,
   section_code: sectionCode,
   section_name: sectionName,
   origin_name: originName,
   destination_name: destinationName,
   km_start_m: kmStartM,
   km_end_m: kmEndM,
   length_km: c?.length_km ?? +((kmEndM - kmStartM) / 1000).toFixed(3),
   district_code: districtCode,
   district_name: c?.district_name || s?.district_name || null,
   subdistrict_code: depotCode,
   depot_name: c?.depot_name || s?.depot_name || null,
   province_name: 'ปัตตานี',
   km_direction_status: 'unconfirmed',
   valid_from: c?.proclaim_date || s?.proclaim_date || null,
   is_active: true,
   source_system: 'doh_roadnet',
   source_record_id: s?.source_record_id || (districtCode ? `${districtCode}/${routeCode}/${sectionCode}/${kmStartM}-${kmEndM}` : null),
   referenceGeom,
   hasGeometry: Boolean(referenceGeom)
  });
 }

 const routes = [...routeMap.values()].sort((a, b) =>
  a.route_code.localeCompare(b.route_code, 'en', { numeric: true })
 );
 sections.sort((a, b) =>
  a.route_code.localeCompare(b.route_code, 'en', { numeric: true }) ||
  a.section_code.localeCompare(b.section_code, 'en', { numeric: true }) ||
  a.km_start_m - b.km_start_m
 );

 for (const rt of routes) {
  if (rt.official_name === `ทางหลวงแผ่นดินหมายเลข ${rt.route_code}` && shpList.length) {
   warnings.push(`route_official_name_fallback:${rt.route_code}`);
  }
 }

 return {
  routes,
  sections,
  warnings: [...new Set(warnings)],
  errors: [...new Set(errors)]
 };
}

const _hwiCsvCell = v => {
 let s = v === null || v === undefined ? '' : String(v);
 if (s !== '' && s !== '-' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
 return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const _hwiPick = (row, snake, camel) => {
 if (!row || typeof row !== 'object') return null;
 if (row[snake] !== undefined && row[snake] !== null) return row[snake];
 if (camel && row[camel] !== undefined && row[camel] !== null) return row[camel];
 return null;
};

export const SEGMENT_EXPORT_COLUMNS = Object.freeze([
 'section_id', 'route_code', 'section_code', 'survey_year',
 'km_start', 'km_end', 'length_m', 'side', 'direction', 'lane',
 'surface_type', 'width_m', 'row_width_m', 'row_width_left_m', 'row_width_right_m',
 'legal_reference', 'name'
]);

function _hwiRowToExportRecord(r) {
 const kmStartM = _hwiPick(r, 'km_start_m', 'kmStartM');
 const kmEndM = _hwiPick(r, 'km_end_m', 'kmEndM');
 const rawLen = _hwiPick(r, 'length_m', 'lengthM');
 const lengthM = rawLen !== null
  ? rawLen
  : (Number.isFinite(Number(kmStartM)) && Number.isFinite(Number(kmEndM)) ? Number(kmEndM) - Number(kmStartM) : null);
 return {
  section_id: _hwiPick(r, 'section_id', 'sectionId'),
  route_code: _hwiPick(r, 'route_code', 'routeCode'),
  section_code: _hwiPick(r, 'section_code', 'sectionCode'),
  survey_year: _hwiPick(r, 'survey_year', 'surveyYear'),
  km_start: _hwiFmtKm(kmStartM),
  km_end: _hwiFmtKm(kmEndM),
  km_start_m: kmStartM,
  km_end_m: kmEndM,
  length_m: lengthM,
  side: _hwiPick(r, 'side', 'side'),
  direction: _hwiPick(r, 'direction', 'direction'),
  lane: _hwiPick(r, 'lane', 'lane'),
  surface_type: _hwiPick(r, 'surface_type', 'surfaceType'),
  width_m: _hwiPick(r, 'width_m', 'widthM'),
  row_width_m: _hwiPick(r, 'row_width_m', 'rowWidthM'),
  row_width_left_m: _hwiPick(r, 'row_width_left_m', 'rowWidthLeftM'),
  row_width_right_m: _hwiPick(r, 'row_width_right_m', 'rowWidthRightM'),
  legal_reference: _hwiPick(r, 'legal_reference', 'legalReference'),
  name: _hwiPick(r, 'name', 'name')
 };
}

/** Build UTF-8 BOM CSV of segments with 0+000 KM format and formula-injection neutralization.
 * @param {Array<object>} rows Normalized or DB segment rows.
 * @returns {string} CSV text starting with UTF-8 BOM.
 */
export function buildSegmentsCsv(rows, columns = SEGMENT_EXPORT_COLUMNS) {
 const lines = [columns.join(',')];
 for (const r of rows || []) {
  const rec = _hwiRowToExportRecord(r);
  lines.push(columns.map(c => _hwiCsvCell(rec[c])).join(','));
 }
 return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/** Public registry exchange CSV: one row per visible control section; no hidden IDs, notes, source payload or geometry. */
export function buildVisibleHighwayRegistryCsv(routes, sections) {
 const real=row=>row&&!row.isReadOnlySample&&(row.source_system??row.sourceSystem)!=='synthetic_phase1_sample';
 const codes=new Map((routes??[]).filter(real).map(route=>[String(route.id??''),_hwiNorm(_hwiPick(route,'route_code','routeCode'))]).filter(([id,code])=>id&&code));
 const lines=['Road No.,CS No.,Description,Start,End,Length'];
 for(const section of (sections??[]).filter(real)){
  const routeCode=codes.get(String(_hwiPick(section,'route_id','routeId')??''));
  const sectionCode=_hwiNorm(_hwiPick(section,'section_code','sectionCode'));
  const name=_hwiNorm(_hwiPick(section,'section_name','sectionName'));
  const start=_hwiPick(section,'km_start_m','kmStartM'),end=_hwiPick(section,'km_end_m','kmEndM');
  if(!routeCode||!sectionCode||!name||start==null||end==null||!Number.isInteger(Number(start))||!Number.isInteger(Number(end))||Number(start)<0||Number(end)<=Number(start))continue;
  const length=((Number(end)-Number(start))/1000).toFixed(3);
  lines.push([routeCode,sectionCode,name,_hwiFmtKm(start),_hwiFmtKm(end),length].map(_hwiCsvCell).join(','));
 }
 return {csv:'\uFEFF'+lines.join('\r\n')+'\r\n',count:lines.length-1};
}

// Only the displayed fields from published ledger rows; never from import staging.
const PN_PAV_CSV_SIDE_HEADERS=['side','direction','ฝั่ง','ด้าน','ฝั่งทาง'];
const PN_PAV_CSV_SIDE_MESSAGE='ไฟล์ผิวทางแบบแยกฝั่งหรือระบุฝั่งไม่ถูกต้อง ต้องรวมข้อมูลช่องซ้ายและขวาเป็นแถวเดียวก่อนนำเข้า';
const PN_PAV_CSV_LEGACY_MESSAGE='มีข้อมูลผิวทางเดิมแยกฝั่งในช่วงนี้ ต้องตรวจและรวมรายการก่อนนำเข้า';
function isAggregatePavementSide(value) {
 return value==null||(typeof value==='string'&&['','both'].includes(value.trim().toLowerCase()));
}
export function assertAggregatePavementCsvSide(row) {
 if(PN_PAV_CSV_SIDE_HEADERS.some(key=>!isAggregatePavementSide(row[key])))throw Error(PN_PAV_CSV_SIDE_MESSAGE);
}
export function assertNoLegacyPavementOverlap(row,segments) {
 const value=(seg,key)=>_hwiPick(seg,key,key.replace(/_([a-z])/g,(_,c)=>c.toUpperCase()));
 if((segments??[]).some(seg=>seg&&!seg.isReadOnlySample&&(seg.is_active??seg.isActive)!==false&&
  !isAggregatePavementSide(seg.side)&&String(value(seg,'section_id'))===String(row.section_id)&&
  Number(value(seg,'survey_year'))===Number(row.survey_year)&&(seg.lane||'all')===(row.lane||'all')&&
  Number(value(seg,'km_start_m'))<row.km_end_m&&row.km_start_m<Number(value(seg,'km_end_m'))))
  throw Error(PN_PAV_CSV_LEGACY_MESSAGE);
}
function assertAggregatePavementExport(row) {
 if(!isAggregatePavementSide(row.side))throw Error('ส่งออก CSV บัญชีผิวทางไม่ได้: ยังมีรายการแยกฝั่ง กรุณารวมข้อมูลซ้ายและขวาก่อนส่งออก');
}
export function buildVisibleHighwaySegmentsCsv(rows, kind) {
 const common = ['route_code', 'section_code', 'km_start', 'km_end', 'length_m', 'side'];
 if (kind === 'pavement') {
  for(const row of rows??[])if(row)assertAggregatePavementExport(row);
  return buildSegmentsCsv(rows, [...common.filter(key=>key!=='side'), 'survey_year', 'lane', 'surface_type', 'width_m']);
 }
 if (kind === 'row') {
  const columns=['route_code','section_code','km_start','km_end','distance_km','row_width_m','row_width_left_m','row_width_right_m'];
  const lines=[columns.join(',')];
  for(const row of rows||[]){
   if(row?.side&&_hwiNormalizeSide(row.side,null).value!=='both')throw Error('พบข้อมูลเขตทางเดิมแยกฝั่ง กรุณาตรวจทะเบียนก่อนส่งออก CSV แบบรวม');
   const rec=_hwiRowToExportRecord(row);
   const length=pnRowChainage.metres(rec.km_start_m,rec.km_end_m);
   if(!(length>0))throw Error('ส่งออกบัญชีเขตทางไม่ได้: ช่วง กม. ไม่ถูกต้อง');
   rec.km_start=pnRowChainage.format(rec.km_start_m);rec.km_end=pnRowChainage.format(rec.km_end_m);
   rec.distance_km=pnRowChainage.distanceKm(length);
   if(rec.row_width_left_m!=null&&rec.row_width_left_m!==''&&rec.row_width_right_m!=null&&rec.row_width_right_m!=='')
    rec.row_width_m=+(Number(rec.row_width_left_m)+Number(rec.row_width_right_m)).toFixed(2);
   lines.push(columns.map(key=>_hwiCsvCell(rec[key])).join(','));
  }
  return '\uFEFF'+lines.join('\r\n')+'\r\n';
 }
 throw new TypeError('Unsupported highway ledger export');
}

const PN_PAV_CSV_LANE_KEYS=Object.freeze(['l1','l2','l3','l4','r1','r2','r3','r4']);
const PN_PAV_CSV_DETAILS=Object.freeze([
 'lanes_left','lanes_right','median_type','median_width_m','eq','mission',
 'road_type','road_form','tambon_name','amphoe_name','province_name','note'
]);
const PN_PAV_CSV_KEYS=Object.freeze([
 'route_code','section_code','km_start','km_end','distance_km','two_lane_distance_km','lanes_total',
 ...PN_PAV_CSV_DETAILS,...PN_PAV_CSV_LANE_KEYS.flatMap(lane=>[lane+'_surface_type',lane+'_shoulder_type'])
]);
export function buildPavementExchangeCsv(rows){
 const lines=[PN_PAV_CSV_KEYS.join(',')];
 const camel=key=>key.replace(/_([a-z])/g,(_,c)=>c.toUpperCase());
 for(const row of rows||[]){
  if(!row||row.isReadOnlySample||(row.sourceSystem??row.source_system)==='synthetic_phase2_sample')continue;
  assertAggregatePavementExport(row);
  const rec=_hwiRowToExportRecord(row);
  for(const key of PN_PAV_CSV_DETAILS)rec[key]=_hwiPick(row,key,camel(key));
  rec.province_name??=row.province;rec.amphoe_name??=row.amphoe;rec.tambon_name??=row.tambon;
  const count=rec.lanes_left!=null&&rec.lanes_right!=null?Number(rec.lanes_left)+Number(rec.lanes_right):null;
  const known=count=>/^[0-4]$/.test(String(count??'').trim());
  rec.lanes_total=known(rec.lanes_left)&&known(rec.lanes_right)?count:null;
  const metres=Number(rec.length_m);
  rec.distance_km=Number.isFinite(metres)&&metres>0?(metres/1000).toFixed(3):null;
  rec.two_lane_distance_km=Number.isInteger(count)&&count>0&&rec.distance_km!==null?(Math.round(metres*count/2)/1000).toFixed(3):null;
  for(const lane of row.lane_details??row.laneDetails??[]){
   const key=String(lane?.lane??'').toLowerCase();
   if(!PN_PAV_CSV_LANE_KEYS.includes(key))continue;
   rec[key+'_surface_type']=_hwiPick(lane,'surface_type','surfaceType');
   rec[key+'_shoulder_type']=_hwiPick(lane,'shoulder_type','shoulderType');
  }
  lines.push(PN_PAV_CSV_KEYS.map(key=>_hwiCsvCell(rec[key])).join(','));
 }
 return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
export function readPavementExchangeCsv(text){
 return _hwiReadPavementRows(text).map(({raw})=>raw);
}
function _hwiReadPavementRows(text,{manual=false,physical=false}={}){
 const {rows,unterminatedQuote,lineNumbers}=tokenizeCsv(text,undefined,{withLineNumbers:physical});
 if(unterminatedQuote||rows.length<2)throw Error('รูปแบบ CSV ไม่ถูกต้องหรือไม่มีข้อมูล');
 const headers=rows[0].map(key=>key.trim().toLowerCase());
 const identityAbsent=!headers.includes('route_code')&&!headers.includes('section_code');
 if(new Set(headers).size!==headers.length||!['km_start','km_end'].every(key=>headers.includes(key))||
    (!(manual&&identityAbsent)&&!['route_code','section_code'].every(key=>headers.includes(key))))
  throw Error('หัวตาราง CSV ไม่ตรงกับรูปแบบบัญชีผิวทาง');
 return rows.slice(1).map((cols,index)=>{
  const lineNo=lineNumbers?.[index+1]??index+2;
  if(cols.length!==headers.length)throw Error('จำนวนคอลัมน์ผิดในแถว '+lineNo);
  const raw=Object.fromEntries(headers.map((key,i)=>[key,cols[i]]));
  const lane_details=PN_PAV_CSV_LANE_KEYS.map(key=>({
   lane:key.toUpperCase(),surface_type:raw[key+'_surface_type']||null,shoulder_type:raw[key+'_shoulder_type']||null
  })).filter(lane=>lane.surface_type||lane.shoulder_type);
  return {lineNo,raw:{...raw,lane_details}};
 });
}

export function inspectPavementCsvScope(input){
 const {rows,unterminatedQuote}=tokenizeCsv(input);
 if(unterminatedQuote||rows.length<2)throw Error('รูปแบบ CSV ไม่ถูกต้องหรือไม่มีข้อมูล');
 const headers=rows[0].map(key=>key.trim().toLowerCase());
 const identity=headers.map((key,index)=>['route_code','section_code'].includes(key)?index:-1).filter(i=>i>=0);
 return {hasIdentity:identity.length>0,hasExplicitIdentity:rows.slice(1).some(row=>identity.some(i=>row[i]?.trim()))};
}
export function isPavementExchangeCsv(input){
 const {rows}=tokenizeCsv(input);
 return (rows[0]??[]).some(value=>/^(lanes_total|lanes_left|lanes_right|median_type|province_name|[lr][1-4]_(surface|shoulder)_type)$/i.test(value.trim()));
}
const _hwiPavCode=value=>String(value??'').normalize('NFKC').trim().replace(/^0+(?=\d)/,'');
const _hwiPavField=(row,key)=>_hwiPick(row,key,key.replace(/_([a-z])/g,(_,c)=>c.toUpperCase()));
const _hwiPavStation=value=>{
 const m=String(value??'').normalize('NFKC').trim().match(/^(\d+)\+(\d{1,3})$/);
 return m?Number(m[1])*1000+Number(m[2]):NaN;
};
export function planPavementExchangeCsv(input, section, route, segments, fallbackYear){
 return _hwiPlanPavementRows(_hwiReadPavementRows(input),section,route,segments,fallbackYear);
}
function _hwiPlanPavementRows(inputRows,section,route,segments,fallbackYear,existingOnly=false){
 const code=_hwiPavCode,val=_hwiPavField,km=_hwiPavStation;
 const rows=[], reviewRows=[];
 const ids=Array.isArray(segments)?segments:[];
 const sectionId=String(section?.id??'');
 const lo=Number(val(section,'km_start_m')),hi=Number(val(section,'km_end_m'));
 if(!sectionId||!code(val(route,'route_code'))||!code(val(section,'section_code'))||!(hi>lo))throw Error('ไม่พบขอบเขตตอนควบคุมที่เลือก');
 const text=(value,max)=>{
  const result=String(value??'').replace(/^'(?=[=+@\-\t\r])/,'').trim();
  if(result.length>max)throw Error('ข้อความยาวเกินกำหนด');
  return result||null;
 };
 const roadClass=value=>{
  const key=_hwiNorm(value).toLowerCase();
  if(['ทางหลัก','main','mainline','main road'].includes(key))return 'main';
  if(['ทางขนาน','ทางคู่ขนาน','parallel','parallel road','frontage','frontage road'].includes(key))return 'parallel';
  return key;
 };
 const typeOf=row=>{
  const explicit=roadClass(val(row,'road_type'));
  const legacy=[roadClass(val(row,'road_form')),roadClass(row.lane)];
  return explicit||(legacy.includes('parallel')?'parallel':'');
 };
 const duplicates=new Map();
 for(const {raw} of inputRows){
  if(code(raw.route_code)!==code(val(route,'route_code'))||code(raw.section_code)!==code(val(section,'section_code')))continue;
  try{assertAggregatePavementCsvSide(raw);}catch{continue;}
  const key=[km(raw.km_start),km(raw.km_end)].join('|');
  const types=duplicates.get(key)??new Map(), type=typeOf(raw);
  types.set(type,(types.get(type)||0)+1);
  duplicates.set(key,types);
 }
 for(const {lineNo,raw} of inputRows){
  const label='แถว '+lineNo;
  const issue=existingOnly?{row_no:lineNo,section_id:sectionId}:{};
  try{
   if(code(raw.route_code)!==code(val(route,'route_code'))||code(raw.section_code)!==code(val(section,'section_code')))throw Error('สายทางหรือตอนควบคุมไม่ตรงกับปลายทาง');
   const start=km(raw.km_start),end=km(raw.km_end);
   if(!(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=lo&&end<=hi&&end>start))throw Error('ช่วง กม. ไม่ถูกต้องหรืออยู่นอกตอนควบคุม');
   assertAggregatePavementCsvSide(raw);
   const key=[start,end].join('|'),type=typeOf(raw),types=duplicates.get(key);
   if(types.get(type)>1||(types.has('')&&types.size>1))throw Error('ช่วง กม. และประเภททางซ้ำหรือระบุไม่ครบในไฟล์');
   const scoped=ids.filter(s=>!s?.isReadOnlySample&&(s.is_active??s.isActive)!==false&&String(val(s,'section_id'))===sectionId&&
    Number(val(s,'km_start_m'))===start&&Number(val(s,'km_end_m'))===end);
   if(scoped.some(s=>!isAggregatePavementSide(s.side)))throw Error(PN_PAV_CSV_LEGACY_MESSAGE);
   const matches=type?scoped.filter(s=>(typeOf(s)||'main')===type):scoped;
   if(matches.length>1)throw Error('พบข้อมูลเดิมหลายรายการในช่วงเดียวกัน ไม่สามารถเลือกรายการที่จะเขียนทับ');
   const legacyLaneOverlaps=type==='parallel'&&ids.some(s=>!s?.isReadOnlySample&&(s.is_active??s.isActive)!==false&&
    String(val(s,'section_id'))===sectionId&&Number(val(s,'survey_year'))===Number(fallbackYear)&&
    (s.lane||'all')==='all'&&Number(val(s,'km_start_m'))<end&&start<Number(val(s,'km_end_m')));
   if(!matches.length&&(legacyLaneOverlaps||scoped.length))
    throw Error('ยังเพิ่มแถวแยกตามประเภททางจาก CSV ในช่วงนี้ไม่ได้ ระบบไม่เขียนทับแถวประเภทอื่น');
   const existing=matches[0], details={};
   if(existingOnly&&!existing)throw Error('ไม่พบรายการผิวทางเดิมที่ตรงช่วงนี้ ระบบจะไม่นำเข้าเป็นรายการใหม่');
   assertNoLegacyPavementOverlap({section_id:sectionId,survey_year:val(existing,'survey_year')??fallbackYear,lane:existing?.lane||'all',km_start_m:start,km_end_m:end},ids);
   for(const field of PN_PAV_CSV_DETAILS){
    const value=text(raw[field],field==='note'?300:80);
    if(value==null)continue;
    if(field==='lanes_left'||field==='lanes_right'){
     if(!/^[0-4]$/.test(value))throw Error('จำนวนช่องจราจรแต่ละฝั่งต้องเป็น 0–4');
     details[field]=Number(value);
    }else if(field==='median_width_m'){
     const n=Number(value);
     if(!/^\d{1,4}(?:\.\d{1,3})?$/.test(value)||!Number.isFinite(n)||n<0||n>1000)throw Error('ความกว้างเกาะกลางไม่ถูกต้อง');
     details[field]=n;
    }else details[field]=value;
   }
   const laneCount=field=>{
    const value=details[field]??val(existing,field);
    return /^[0-4]$/.test(String(value??'').trim())?Number(value):null;
   };
   const explicitTotal=text(raw.lanes_total,8);
   if(explicitTotal!==null){
    const left=laneCount('lanes_left'),right=laneCount('lanes_right');
    if(!/^[0-8]$/.test(explicitTotal)||left===null||right===null||Number(explicitTotal)!==left+right)
     throw Error('จำนวนช่องจราจรรวมต้องตรงกับผลรวมของจำนวนช่องซ้ายและขวา');
   }
   // A blank column leaves the old count untouched; only explicit zero means no lane.
   if((!existing||'lanes_left' in details||'lanes_right' in details)&&
      !['lanes_left','lanes_right'].some(field=>laneCount(field)>0))
    throw Error('ต้องมีช่องจราจรอย่างน้อย 1 ช่องในฝั่งใดฝั่งหนึ่ง');
   if(raw.lane_details.length){
    const oldLanes=val(existing,'lane_details')??[];
    if(!Array.isArray(oldLanes)||oldLanes.some(l=>!l||!(/^[LR][1-4]$/).test(String(l.lane))||String(l.surface_type??'').length>60||String(l.shoulder_type??'').length>60))throw Error('รายละเอียดช่องเดิมไม่ตรงกับรูปแบบใหม่ กรุณาตรวจด้วยตนเอง');
    const all=new Map(oldLanes.map(lane=>[String(lane.lane),{...lane}]));
    for(const lane of raw.lane_details){
     const field=lane.lane.startsWith('L')?'lanes_left':'lanes_right';
     const count=laneCount(field);
     if(count===null||count<Number(lane.lane.slice(1)))throw Error('รายละเอียดช่องจราจรเกินจำนวนช่องที่ระบุ');
     const current=all.get(lane.lane)??{lane:lane.lane};
     if(lane.surface_type)current.surface_type=text(lane.surface_type,60);
     if(lane.shoulder_type)current.shoulder_type=text(lane.shoulder_type,60);
     all.set(lane.lane,current);
    }
    details.lane_details=[...all.values()].sort((a,b)=>a.lane.localeCompare(b.lane));
   }
   const changes=Object.entries(details).flatMap(([field,after])=>{
    const publicNoteColumn=Object.hasOwn(existing??{},'pavement_csv_note')||Object.hasOwn(existing??{},'pavementCsvNote');
    const before=(existingOnly&&field==='note'&&publicNoteColumn?val(existing,'pavement_csv_note'):val(existing,field))??null;
    const same=field==='lane_details'?JSON.stringify(before)===JSON.stringify(after):String(before??'')===String(after);
    return same?[]:[{field,before,after}];
   });
   if(existing&&!changes.length){reviewRows.push({status:'unchanged',label,...issue});continue;}
   const year=Number(val(existing,'survey_year')??fallbackYear), revision=val(existing,'updated_at');
   if(!Number.isInteger(year)||year<1900||year>2700||(existing&&(!existing.id||!revision)))throw Error('ตรวจสอบรุ่นข้อมูลเดิมไม่ได้');
   const normalized={section_id:sectionId,survey_year:year,lane:existing?.lane||'all',
    surface_type:val(existing,'surface_type')||'AC.',width_m:val(existing,'width_m'),km_start_m:start,km_end_m:end,
    pavement_details_v2:existingOnly?Object.fromEntries(changes.map(c=>[c.field,c.after])):details,pavement_expected_id:existing?.id??null,pavement_expected_updated_at:revision??null};
   rows.push({row_no:lineNo,raw,normalized,errors:[],warnings:[]});
   reviewRows.push({status:existing?'changed':'new',label,...issue,changes:existing?changes:[{field:'km',label:'ช่วง กม.',before:null,after:raw.km_start+' – '+raw.km_end},...changes]});
  }catch(e){reviewRows.push({status:'conflict',label,...issue,reason:e.message});}
 }
 return {rows,reviewRows};
}

/** Compare a returned depot file against authoritative existing pavement rows. No data mutation. */
export function planPavementDepotReviewCsv(input,{routes=[],sections=[],segments=[],fallbackYear,depotId='',manualSectionId=''}={}){
 const val=_hwiPavField,code=_hwiPavCode,km=_hwiPavStation;
 const active=row=>row&&!row.isReadOnlySample&&(row.is_active??row.isActive)!==false;
 const activeRoutes=new Map(routes.filter(r=>active(r)&&r.id!=null).map(r=>[String(r.id),r]));
 const byId=new Map(),byCode=new Map(),bySegments=new Map(),groups=new Map();
 for(const section of sections.filter(active)){
  const id=String(section.id??''),route=activeRoutes.get(String(val(section,'route_id')));
  const rc=val(route,'route_code'),sc=val(section,'section_code');
  const lo=Number(val(section,'km_start_m')),hi=Number(val(section,'km_end_m'));
  if(!id||!code(rc)||!code(sc)||!(hi>lo))continue;
  const item={id,section,route,lo,hi}, key=code(rc)+'|'+code(sc);
  byId.set(id,item);
  const group=byCode.get(key)??[];group.push(item);byCode.set(key,group);
 }
 for(const segment of segments.filter(active)){
  const id=String(val(segment,'section_id')),group=bySegments.get(id)??[];
  group.push(segment);bySegments.set(id,group);
 }
 const rows=[],reviewRows=[];
 for(const {lineNo,raw} of _hwiReadPavementRows(input,{manual:Boolean(manualSectionId),physical:true})){
  const rc=code(raw.route_code),sc=code(raw.section_code),start=km(raw.km_start),end=km(raw.km_end);
  const issue={row_no:lineNo,label:'แถว '+lineNo};
  const conflict=reason=>reviewRows.push({status:'conflict',...issue,reason});
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<=start){conflict('ช่วง กม. ไม่ถูกต้อง');continue;}
  if(Boolean(rc)!==Boolean(sc)){conflict('ต้องระบุทั้งเลขทางหลวงและรหัสตอนควบคุม หรือเว้นทั้งคู่สำหรับไฟล์เดิม');continue;}
  const manual=byId.get(String(manualSectionId));
  const candidates=rc&&sc?(byCode.get(rc+'|'+sc)??[]):(manual?[manual]:[]);
  const contained=candidates.filter(item=>item.lo<=start&&end<=item.hi);
  if(contained.length!==1){
   conflict(contained.length?'พบตอนควบคุมที่ตรงกันมากกว่าหนึ่งตอน':'ไม่พบตอนควบคุมที่ตรงกับสายทาง รหัสตอน และช่วง กม.');
   continue;
  }
  const item=contained[0],assignedDepot=String(val(item.section,'depot_id')??'');
  if(depotId&&(depotId==='unassigned'?Boolean(assignedDepot):assignedDepot!==String(depotId))){
   conflict('แถวนี้อยู่นอกหมวดทางหลวงที่เลือก');continue;
  }
  const group=groups.get(item.id)??{item,inputRows:[]};
  group.inputRows.push({lineNo,raw:rc?raw:{...raw,route_code:val(item.route,'route_code'),section_code:val(item.section,'section_code')}});
  groups.set(item.id,group);
 }
 for(const {item,inputRows} of groups.values()){
  const result=_hwiPlanPavementRows(inputRows,item.section,item.route,bySegments.get(item.id)??[],fallbackYear,true);
  rows.push(...result.rows);reviewRows.push(...result.reviewRows);
 }
 const inFileOrder=(a,b)=>a.row_no-b.row_no;
 return {rows:rows.sort(inFileOrder),reviewRows:reviewRows.sort(inFileOrder)};
}

/** Build a GeoJSON FeatureCollection from segment rows (rows without geometry get geometry: null).
 * @param {Array<object>} rows Normalized or DB segment rows.
 * @returns {{ type: 'FeatureCollection', features: Array<object> }} GeoJSON FeatureCollection.
 */
/**
 * Export visible pavement fields; never include the private general note.
 * @param {object[]} rows Published pavement segments.
 * @returns {string} CSV with the approved pavement-specific note only.
 */
export function buildPavementPublicExportCsv(rows){
 return buildPavementExchangeCsv((rows||[]).map(row=>row?{...row,note:row.pavement_csv_note??null}:row));
}

export function buildSegmentsGeoJson(rows, { rowDecimal = false } = {}) {
 return {
  type: 'FeatureCollection',
  features: (rows || []).map(r => {
   const rec = _hwiRowToExportRecord(r);
   if(rowDecimal){
    rec.km_start=pnRowChainage.format(rec.km_start_m);rec.km_end=pnRowChainage.format(rec.km_end_m);
    rec.length_m=pnRowChainage.metres(rec.km_start_m,rec.km_end_m);
   }
   const properties = {};
   for (const c of SEGMENT_EXPORT_COLUMNS) properties[c] = rec[c] ?? null;
   properties.km_start_m = rec.km_start_m ?? null;
   properties.km_end_m = rec.km_end_m ?? null;
   const rawGeom = r && (r.geometry ?? r.geom ?? null);
   const unwrapped = rawGeom && rawGeom.type === 'Feature' ? rawGeom.geometry : rawGeom;
   const g = unwrapped ? JSON.parse(JSON.stringify(unwrapped)) : null;
   return { type: 'Feature', geometry: g, properties };
  })
 };
}

// PostgreSQL numeric(8,2) rounds half up for nonnegative widths; compare scaled metres.
const _hwiRowWidthCents=value=>{
 const text=_hwiNullDash(value);
 if(text===null)return null;
 const bits=/^(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(text);
 if(!bits)return NaN;
 const whole=Number(bits[1]??0), fraction=bits[2]??bits[3]??'';
 const cents=whole*100+Number(fraction.slice(0,2).padEnd(2,'0'))+(Number(fraction[2])>=5?1:0);
 return Number.isSafeInteger(cents)&&cents<=99999999?cents:NaN;
};

/** Review normalized ROW CSV rows against complete, authoritative registry and ledger snapshots.
 * Returns changed updates only, with expected persisted identity kept separately from the patch.
 * A caller must prove an atomic update-only CAS that checks this expected identity before writing.
 */
export function planRowDepotReviewCsv(normalizedRows,{routes=[],sections=[],segments=[],depotId=''}={}){
 if(!Array.isArray(normalizedRows)||normalizedRows.length>2000)throw Error('ไฟล์เขตทางรองรับไม่เกิน 2,000 แถว');
 const val=_hwiPavField, parse=pnRowChainage.parse;
 const active=x=>x&&!x.isReadOnlySample&&(x.is_active??x.isActive)!==false;
 const liveRoutes=new Map(routes.filter(active).map(r=>[String(r.id),r]));
 const official=new Map(), bySegment=new Map(), incoming=new Map(), duplicates=new Set();
 const station=(a,b)=>a!==null&&b!==null&&a>=0&&a<b&&b<=2147483647;
 const intersects=(x,y)=>x.start<y.end&&y.start<x.end;
 const add=(map,key,item)=>{const list=map.get(key)??[];list.push(item);map.set(key,list);};
 for(const row of sections.filter(active)){
  const route=liveRoutes.get(String(val(row,'route_id')));
  const routeCode=val(route,'route_code'),sectionCode=val(row,'section_code');
  const id=String(row.id??''),start=parse(val(row,'km_start_m')),end=parse(val(row,'km_end_m'));
  if(id&&routeCode&&sectionCode&&station(start,end))
   add(official,_hwiCodeKey(routeCode)+'|'+_hwiCodeKey(sectionCode),{id,row,start,end});
 }
 for(const row of segments.filter(active)){
  const start=parse(val(row,'km_start_m')),end=parse(val(row,'km_end_m')),id=String(val(row,'section_id')??'');
  if(id)add(bySegment,id,{row,start,end,valid:station(start,end)});
 }
 const records=normalizedRows.map((entry,index)=>{
  const rowNo=entry?.row_no??entry?.sourceIndex??index+1;
  const source=entry?.normalized, id=String(val(source,'section_id')??'');
  const start=parse(val(source,'km_start_m')),end=parse(val(source,'km_end_m'));
  const boundsOk=Boolean(id)&&station(start,end);
  const item={entry,rowNo,source,id,start,end,boundsOk};
  if(boundsOk)add(incoming,id,item);
  for(const error of entry?.errors??[]){
   const original=/^duplicate_row:(\d+)$/.exec(String(error));
   if(original)duplicates.add(Number(original[1]));
  }
  return item;
 });
 const rows=[],reviewRows=[];
 for(const item of records){
  const {rowNo,entry,source,id,start,end,boundsOk}=item;
  const warnings=[...(entry?.warnings??[])];
  const line={row_no:rowNo,label:'แถว '+rowNo,...(id?{section_id:id}:{})};
  const conflict=(reason,errors=[])=>reviewRows.push({status:'conflict',...line,reason,errors,warnings});
  if(duplicates.has(Number(rowNo))){conflict('พบรายการเขตทางซ้ำในไฟล์');continue;}
  if(entry?.errors?.length){conflict('แถวนี้ไม่ผ่านการตรวจข้อมูลในไฟล์',[...entry.errors]);continue;}
  if(!boundsOk){conflict('ไม่พบช่วง กม. เขตทางที่ถูกต้อง');continue;}
  const routeCode=val(source,'route_code'),sectionCode=val(source,'section_code');
  const covered=(official.get(_hwiCodeKey(routeCode)+'|'+_hwiCodeKey(sectionCode))??[])
   .filter(row=>row.start<=start&&end<=row.end);
  if(covered.length!==1||covered[0].id!==id){
   conflict(covered.length>1?'พบตอนควบคุมที่ตรงกันมากกว่าหนึ่งตอน':'ไม่พบตอนควบคุมที่ตรงกับสายทาง รหัสตอน และช่วง กม.');
   continue;
  }
  const assigned=String(val(covered[0].row,'depot_id')??'');
  if(depotId&&(depotId==='unassigned'?Boolean(assigned):assigned!==String(depotId))){
   conflict('แถวนี้อยู่นอกหมวดทางหลวงที่เลือก');continue;
  }
  const sameFile=(incoming.get(id)??[]).filter(other=>other!==item&&intersects(item,other));
  if(sameFile.length){
   conflict(sameFile.some(row=>row.start===start&&row.end===end)?'พบรายการเขตทางซ้ำในไฟล์':'ช่วง กม. ทับซ้อนกับแถวอื่นในไฟล์');
   continue;
  }
  const stored=bySegment.get(id)??[];
  if(stored.some(row=>!row.valid)){
   conflict('ช่วง กม. ของข้อมูลเขตทางเดิมในตอนนี้ไม่สมบูรณ์');continue;
  }
  const hits=stored.filter(row=>intersects(item,row));
  if(hits.some(({row})=>[row.side,row.direction].some(value=>_hwiNullDash(value)&&_hwiNormalizeSide(value,null).value!=='both'))){
   conflict('พบข้อมูลเขตทางเดิมแบบแยกฝั่ง ระบบจะไม่เขียนทับ');continue;
  }
  if(hits.length!==1||hits[0].start!==start||hits[0].end!==end){
   conflict(hits.length?'ช่วง กม. ทับซ้อนหรือมีรายการเขตทางเดิมซ้ำ':'ไม่พบรายการเขตทางเดิมที่ตรงช่วงนี้ ระบบจะไม่นำเข้าเป็นรายการใหม่');
   continue;
  }
  const old=hits[0].row;
  const persistedId=String(old.id??'');
  if(!persistedId){conflict('ตรวจสอบรหัสรายการเขตทางเดิมไม่ได้');continue;}
  const fields=['row_width_left_m','row_width_right_m'],changes=[];
  let invalid=false;
  for(const field of fields){
   const provided=_hwiRowWidthCents(val(source,field));
   if(provided===null)continue;
   const incumbent=_hwiRowWidthCents(val(old,field));
   if(Number.isNaN(provided)||Number.isNaN(incumbent)){invalid=true;break;}
   if(provided!==incumbent)changes.push({field,before:incumbent===null?null:incumbent/100,after:provided/100});
  }
  if(invalid){conflict('ความกว้างเขตทางไม่ถูกต้องหรือเกินช่วงที่จัดเก็บได้');continue;}
  if(!changes.length){reviewRows.push({status:'unchanged',...line,warnings});continue;}
  const updated=val(old,'updated_at'), version=val(old,'row_edit_version_v1');
  if((version!=null&&(typeof version!=='string'||!(/^[a-f0-9]{64}$/.test(version))))||
    !(typeof updated==='string'&&Number.isFinite(Date.parse(updated)))){
   conflict('ตรวจสอบรุ่นข้อมูลเขตทางเดิมไม่ได้');continue;
  }
  const patch=Object.fromEntries(changes.map(({field,after})=>[field,after]));
  rows.push({row_no:rowNo,normalized:{section_id:id,km_start_m:start,km_end_m:end,...patch},
   expected:{id:persistedId,updated_at:updated,...(version?{row_edit_version_v1:version}:{})},errors:[],warnings});
  reviewRows.push({status:'changed',...line,changes,warnings});
 }
 return {rows,reviewRows};
}

// Share Phase 2 import helpers across concatenated app.js and direct ES module imports without duplicate symbols.
globalThis.__PN_HIGHWAY_IMPORT__ = Object.freeze({
 HIGHWAY_IMPORT_TH_BOUNDS,
 HIGHWAY_IMPORT_MAX_FEATURES,
 pnRowChainage,
 DEFAULT_IMPORT_MAPPING,
 validateImportMapping,
 resolveImportColumns,
 tokenizeCsv,
 parseRowCsv,
 parseRegistryCsv,
 parseShapefileZip,
 mergeRegistrySources,
 planRowDepotReviewCsv,
 classifyGmlSrs,
 parsePavementGml,
 validateImportGeometry,
 normalizeImportRow,
 normalizeImportBatch,
 summarizeImportBatch,
 sha256Hex,
 SEGMENT_EXPORT_COLUMNS,
 buildSegmentsCsv,
 buildSegmentsGeoJson
});
// Preview only: do not pass these plans into the full registry upsert writer.

const fields=['road no.','cs no.','description','start','end','length'];
const codeKey=value=>highwayCodeSearchKey(value).toLowerCase();
const nameForExport=value=>String(value??'').normalize('NFKC').trim().normalize('NFC');
const active=row=>row?.id&&(row.is_active??row.isActive)===true
 && !row.isReadOnlySample && (row.source_system??row.sourceSystem)!=='synthetic_phase1_sample';
const add=(index,key,value)=>{
 if(!index.has(key))index.set(key,[]);
 index.get(key).push(value);
};
const matchKey=(route,section,start,end)=>JSON.stringify([route,section,start,end]);

/**
 * Review the visible control-section exchange CSV against the complete current registry.
 * Only Description is editable. Route code, control code and both bounds together
 * identify the existing row; Length is a consistency check and is never a patch.
 */
export function planControlSectionCsvReview(text, registry, {depotId=''}={}) {
 const result={fileErrors:[],reviewRows:[],rows:[]};
 const fail=(code,message)=>{
  result.fileErrors.push({code,message});
  return result;
 };
 if(typeof text!=='string'||text.length>2_000_000)return fail('file_size','ไฟล์ CSV ไม่ถูกต้องหรือใหญ่เกินกำหนด');
 const {rows,unterminatedQuote}=tokenizeCsv(text);
 if(unterminatedQuote)return fail('invalid_csv','ไฟล์ CSV มีเครื่องหมายคำพูดไม่ครบ');
 if(rows.length<2)return fail('empty_csv','ไม่พบแถวข้อมูลในไฟล์ CSV');
 if(rows.length>25001)return fail('too_many_rows','ไฟล์ CSV มีข้อมูลเกิน 25,000 แถว');
 const headers=rows[0].map(h=>h.normalize('NFKC').trim().toLowerCase());
 if(headers.length!==fields.length||new Set(headers).size!==fields.length||!fields.every(h=>headers.includes(h))) {
  return fail('unexpected_headers','ต้องใช้ CSV ตอนควบคุมที่มี Road No., CS No., Description, Start, End และ Length เท่านั้น');
 }
 if(!Array.isArray(registry?.routes)||!Array.isArray(registry?.sections)){
  return fail('registry_unavailable','ยังไม่มีทะเบียนล่าสุดสำหรับตรวจไฟล์');
 }
 const wantedDepot=typeof depotId==='string'?depotId.trim():'';
 const knownDepots=new Set(Array.isArray(registry.depots)?registry.depots.map(x=>x?.id).filter(Boolean):[]);
 if((depotId&&!wantedDepot)||wantedDepot&&(registry.depot_assignment_v1!==true||!Array.isArray(registry.depots)
     ||wantedDepot!=='unassigned'&&!knownDepots.has(wantedDepot))){
  return fail('depot_unavailable','ตรวจสอบหมวดทางหลวงที่เลือกไม่ได้ กรุณาโหลดทะเบียนใหม่');
 }
 const routes=new Map(), sections=new Map(), spans=new Map();
 for(const route of registry.routes.filter(active)){
  const code=codeKey(route.route_code??route.routeCode);
  if(code)add(routes,code,route);
 }
 for(const section of registry.sections.filter(active)){
  const routeId=section.route_id??section.routeId;
  const code=codeKey(section.section_code??section.sectionCode);
  const start=parseKmMetresStrict(section.km_start_m??section.kmStartM);
  const end=parseKmMetresStrict(section.km_end_m??section.kmEndM);
  if(!routeId||!code||start===null||end===null||end<=start)continue;
  const entry={section,start,end};
  add(sections,JSON.stringify([routeId,code]),entry);
  add(spans,matchKey(routeId,code,start,end),entry);
 }
 const [routeCol,sectionCol,nameCol,startCol,endCol,lengthCol]=fields.map(h=>headers.indexOf(h));
 const keys=new Map();
 const records=rows.slice(1).map((cells,i)=>{
  const routeCode=(cells[routeCol]??'').trim(),sectionCode=(cells[sectionCol]??'').trim();
  const start=parseKmMetresStrict(cells[startCol]),end=parseKmMetresStrict(cells[endCol]);
  const validKey=routeCode&&sectionCode&&start!==null&&end!==null&&end>start;
  const key=validKey?matchKey(codeKey(routeCode),codeKey(sectionCode),start,end):null;
  if(key)keys.set(key,(keys.get(key)??0)+1);
  return { cells,number:i+2,routeCode,sectionCode,start,end,key };
 });
 for(const {cells,number,routeCode,sectionCode,start,end,key} of records){
  const row={row_no:number,label:'แถว '+number,route_code:routeCode,section_code:sectionCode,km_start_m:start,km_end_m:end};
  const conflict=(code,reason)=>result.reviewRows.push({...row,status:'conflict',code,reason});
  if(cells.length!==fields.length){conflict('invalid_column_count','จำนวนคอลัมน์ในแถวไม่ตรงกับหัวตาราง');continue;}
  if(!key){conflict('missing_identity','ต้องระบุสายทาง ตอนควบคุม และช่วง กม. ที่ถูกต้อง');continue;}
  if(keys.get(key)!==1){conflict('duplicate_identity','พบช่วงสายทางและตอนควบคุมซ้ำในไฟล์');continue;}
  const routeMatches=routes.get(codeKey(routeCode))??[];
  if(routeMatches.length!==1){
   conflict('route_not_unique',routeMatches.length?'พบสายทางใช้งานรหัสเดียวกันหลายรายการ':'ไม่พบสายทางที่ใช้งาน');
   continue;
  }
  const route=routeMatches[0],sectionKey=codeKey(sectionCode);
  const exact=spans.get(matchKey(route.id,sectionKey,start,end))??[];
  if(exact.length!==1){
   const hasSection=sections.has(JSON.stringify([route.id,sectionKey]));
   if(exact.length)conflict('section_ambiguous','พบหลายตอนที่รหัสและช่วง กม. ตรงกัน');
   else if(hasSection)conflict('station_mismatch','ช่วง กม. ไม่ตรงกับทะเบียนเดิม ระบบจะไม่ย้ายช่วงหรือสร้างตอนใหม่');
   else conflict('section_not_found','ไม่พบตอนควบคุมที่ใช้งาน');
   continue;
  }
  const {section}=exact[0];
  const depot=section.depot_id??section.depotId??null;
  if(wantedDepot&&(wantedDepot==='unassigned'?depot!==null:depot!==wantedDepot)){
   conflict('wrong_depot','ตอนควบคุมไม่อยู่ในหมวดที่เลือก');
   continue;
  }
  const length=cells[lengthCol].normalize('NFKC').trim();
  if(length){
   const parts=/^(\d+)(?:\.(\d{1,3}))?$/.exec(length);
   const metres=parts?Number(parts[1])*1000+Number((parts[2]??'').padEnd(3,'0')):NaN;
   if(metres!==end-start){conflict('length_mismatch','ระยะทางไม่ตรงกับช่วง กม. ระบบจะไม่แก้ค่าคำนวณ');continue;}
  }
  const before=section.section_name??section.sectionName;
  if(typeof before!=='string'||!before.trim()){
   conflict('missing_current_name','ตรวจชื่อเดิมไม่ได้ กรุณาโหลดทะเบียนใหม่');
   continue;
  }
  const after=cells[nameCol].trim(),exported=nameForExport(before);
  const sheetQuoted=/^[=+@-]/.test(exported)&&exported!=='-'?"'"+exported:exported;
  row.route_code=route.route_code??route.routeCode;
  row.section_code=section.section_code??section.sectionCode;
  row.section_id=section.id;
  row.depot_id=depot;
  if(!after||after===before||after===exported||after===sheetQuoted){
   result.reviewRows.push({...row,status:'unchanged'});continue;
  }
  if(after.length>300||/[\u0000-\u001f\u007f]/.test(after)){
   conflict('invalid_name','ชื่อตอนต้องอยู่บรรทัดเดียวและไม่เกิน 300 ตัวอักษร');
   continue;
  }
  const updatedAt=section.updated_at??section.updatedAt;
  if(typeof updatedAt!=='string'||!Number.isFinite(Date.parse(updatedAt))){
   conflict('missing_revision','ตรวจรุ่นข้อมูลเดิมไม่ได้ กรุณาโหลดทะเบียนใหม่');
   continue;
  }
  result.reviewRows.push({...row,status:'changed',changes:[{field:'section_name',label:'ชื่อตอนควบคุม',before,after}]});
  result.rows.push({row_no:number,
   expected:{section_id:section.id,route_id:route.id,route_code:row.route_code,section_code:row.section_code,
    km_start_m:start,km_end_m:end,depot_id:depot,updated_at:updatedAt,section_name:before},
   patch:{section_name:after}});
 }
 return result;
}
// Pure Phase 1 Highway Registry View Model selectors.
// Decouples UI rendering from business rules and supports both snake_case (Postgres) and camelCase (JS) inputs.
// Zero DOM access, zero network calls, zero parameter mutation.

const _resolveHwRules = () => {
 if (globalThis.__PN_HIGHWAY_RULES__) return globalThis.__PN_HIGHWAY_RULES__;
 const norm = val => (val === null || val === undefined ? '' : String(val).normalize('NFKC').trim());
 const searchKey = val => {
  const s = norm(val);
  if (!s) return '';
  return /^0+$/.test(s) ? '0' : s.replace(/^0+(?=\d)/, '');
 };
 const matches = (stored, query) => {
  const q = norm(query);
  if (!q) return true;
  const s = norm(stored);
  if (!s) return false;
  return s.toLowerCase() === q.toLowerCase() || searchKey(s).toLowerCase() === searchKey(q).toLowerCase();
 };
 const parseKm = value => {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const t = value.normalize('NFKC').trim();
  if (!t) return null;
  const m = t.match(/^(\d+)\+(\d{1,3})$/);
  if (!m) return null;
  const total = Number(m[1]) * 1000 + Number(m[2]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
 };
 const fmtKm = metres => {
  if (metres === null || metres === undefined || metres === '' || typeof metres === 'boolean') return '–';
  const n = Number(metres);
  if (!Number.isFinite(n) || n < 0) return '–';
  const w = Math.round(n);
  return `${Math.floor(w / 1000)}+${String(w % 1000).padStart(3, '0')}`;
 };
 const overlap = (a0, a1, b0, b1) =>
  Number.isFinite(a0) && Number.isFinite(a1) && Number.isFinite(b0) && Number.isFinite(b1) &&
  a1 > a0 && b1 > b0 && a0 < b1 && b0 < a1;
 return {
  validateHighwayConfig: raw => ({
   defaultProvince: norm(raw?.defaultProvince) || 'ปัตตานี',
   defaultOwnerCode: norm(raw?.defaultOwnerCode) || 'DOH',
   pageSize: Number.isInteger(Number(raw?.pageSize)) && Number(raw.pageSize) >= 1 ? Number(raw.pageSize) : 25,
   longdoApiKey: typeof raw?.longdoApiKey === 'string' ? raw.longdoApiKey.trim() : 'f5838f4ecb48ed60d79e6f93d52e5a9a',
   mapCenter: { lon: 101.2508, lat: 6.8691 },
   mapZoom: 10,
   features: { highwayRegistry: true, longdoMap: true, phase2PavementPreview: false, phase2RowPreview: false }
  }),
  normalizeHighwayCodeInput: norm,
  highwayCodeSearchKey: searchKey,
  highwayCodeMatches: matches,
  parseKmMetresStrict: parseKm,
  formatKmPlusFromMetres: fmtKm,
  kmIntervalsOverlap: overlap,
  validateGeoJsonLineGeometry: geom => geom ? { valid: true, geom, hasGeometry: true } : { valid: true, geom: null, hasGeometry: false },
  extractGeoJsonBounds: () => null
 };
};

// Depot membership always comes from the registered control-section ID.
function _hwSelDepotMatches(registry, depotId) {
 if (!depotId || registry?.depot_assignment_v1 !== true) return () => true;
 const ids = new Set((registry.depots ?? []).filter(Boolean).map(depot => String(depot.id)));
 const sections = new Map((registry.sections ?? []).filter(Boolean).map(section => [
  String(section.id), String(section.depot_id ?? '')
 ]));
 return id => {
  if (!sections.has(String(id))) return false;
  const assigned = sections.get(String(id));
  return depotId === 'unassigned' ? !ids.has(assigned) : ids.has(assigned) && assigned === depotId;
 };
}

/** Build read-only Highway Registry workspace view model from live or synthetic data.
 * Never mutates input state, registryData, filters, or config.
 * @param {object} [params]
 * @param {object} [params.state] Live pn-weekly workspace state.
 * @param {object} [params.registryData] Normalized routes, control sections, and audit rows.
 * @param {object} [params.filters] Active UI search and scope filters.
 * @param {string|null} [params.selectedSectionId] Currently selected control section ID.
 * @param {string|null} [params.selectedRouteId] Currently selected route ID.
 * @param {object} [params.config] Optional highway config overrides.
 * @returns {object} Clean presentation view model.
 */
export function selectHighwayWorkspaceViewModel({
 state = {},
 registryData = {},
 filters = {},
 selectedSectionId = null,
 selectedRouteId = null,
 config = undefined,
 isSyntheticFallback = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];
 const rawAudit = Array.isArray(registryData?.audit) ? registryData.audit : [];
 const contracts = Array.isArray(state?.contractRegistry) ? state.contractRegistry.filter(c => !c?.deletedAt) : [];

 const normalizedRoutes = rawRoutes
  .filter(Boolean)
  .map(r => {
   const routeCode = rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code);
   const networkOwnerCode = (rules.normalizeHighwayCodeInput(r.networkOwnerCode ?? r.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase();
   const aliases = Array.isArray(r.aliases) ? r.aliases.map(a => rules.normalizeHighwayCodeInput(a)).filter(Boolean) : [];
   return {
    id: String(r.id || ''),
    networkOwnerCode,
    routeCode,
    routeSearchKey: rules.highwayCodeSearchKey(routeCode),
    officialName: rules.normalizeHighwayCodeInput(r.officialName ?? r.official_name),
    highwayClass: rules.normalizeHighwayCodeInput(r.highwayClass ?? r.highway_class) || 'ทางหลวงแผ่นดิน',
    aliases,
    isActive: (r.isActive ?? r.is_active ?? true) !== false,
    validFrom: r.validFrom ?? r.valid_from ?? null,
    validTo: r.validTo ?? r.valid_to ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(r.sourceSystem ?? r.source_system) || 'manual',
    sourceDatasetVersion: r.sourceDatasetVersion ?? r.source_dataset_version ?? null,
    sourceRecordId: r.sourceRecordId ?? r.source_record_id ?? null,
    sourceUpdatedAt: r.sourceUpdatedAt ?? r.source_updated_at ?? null,
    importBatchId: r.importBatchId ?? r.import_batch_id ?? null,
    createdAt: r.createdAt ?? r.created_at ?? null,
    updatedAt: r.updatedAt ?? r.updated_at ?? null,
    isReadOnlySample: Boolean(r.isReadOnlySample || (r.sourceSystem ?? r.source_system) === 'synthetic_phase1_sample')
   };
  });

 const routeById = new Map(normalizedRoutes.map(r => [r.id, r]));

 const normalizedSections = rawSections
  .filter(Boolean)
  .map(s => {
   const routeId = String(s.routeId ?? s.route_id ?? '');
   const parentRoute = routeById.get(routeId) || null;
   const routeCode = parentRoute?.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code);
   const networkOwnerCode = parentRoute?.networkOwnerCode || (rules.normalizeHighwayCodeInput(s.networkOwnerCode ?? s.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase();
   const sectionCode = rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code);
   const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
   const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
   const lengthM = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? kmEndM - kmStartM : 0;
   const rawGeom = s.referenceGeom ?? s.reference_geom ?? null;
   const geomCheck = rules.validateGeoJsonLineGeometry(rawGeom);
   const hasGeometry = Boolean(geomCheck.valid && geomCheck.hasGeometry && geomCheck.geom);
   const bounds = hasGeometry ? rules.extractGeoJsonBounds(geomCheck.geom) : null;
   const linkedContractCount = contracts.filter(c =>
    (c.segments || []).some(seg =>
     rules.highwayCodeMatches(seg?.routeNumber, routeCode) &&
     rules.highwayCodeMatches(seg?.controlSection, sectionCode)
    )
   ).length;

   return {
    id: String(s.id || ''),
    routeId,
    networkOwnerCode,
    routeCode,
    routeSearchKey: rules.highwayCodeSearchKey(routeCode),
    officialName: parentRoute?.officialName || rules.normalizeHighwayCodeInput(s.officialName ?? s.official_name),
    sectionCode,
    sectionSearchKey: rules.highwayCodeSearchKey(sectionCode),
    sectionName: rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name),
    originName: rules.normalizeHighwayCodeInput(s.originName ?? s.origin_name) || '',
    destinationName: rules.normalizeHighwayCodeInput(s.destinationName ?? s.destination_name) || '',
    kmStartM,
    kmEndM,
    kmStartLabel: rules.formatKmPlusFromMetres(kmStartM),
    kmEndLabel: rules.formatKmPlusFromMetres(kmEndM),
    lengthM,
    lengthKm: +(lengthM / 1000).toFixed(3),
    bureauCode: rules.normalizeHighwayCodeInput(s.bureauCode ?? s.bureau_code) || '',
    districtCode: rules.normalizeHighwayCodeInput(s.districtCode ?? s.district_code) || '',
    subdistrictCode: rules.normalizeHighwayCodeInput(s.subdistrictCode ?? s.subdistrict_code) || '',
    provinceName: rules.normalizeHighwayCodeInput(s.provinceName ?? s.province_name) || resolvedConfig.defaultProvince,
    amphoeName: rules.normalizeHighwayCodeInput(s.amphoeName ?? s.amphoe_name) || '',
    tambonName: rules.normalizeHighwayCodeInput(s.tambonName ?? s.tambon_name) || '',
    referenceGeom: hasGeometry ? geomCheck.geom : null,
    hasGeometry,
    geometryValid: Boolean(geomCheck.valid),
    geometryError: geomCheck.valid ? '' : (geomCheck.error || ''),
    bounds,
    kmDirectionStatus: rules.normalizeHighwayCodeInput(s.kmDirectionStatus ?? s.km_direction_status) || 'unconfirmed',
    geometryRevision: Number(s.geometryRevision ?? s.geometry_revision) || 1,
    isActive: (s.isActive ?? s.is_active ?? true) !== false,
    validFrom: s.validFrom ?? s.valid_from ?? null,
    validTo: s.validTo ?? s.valid_to ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(s.sourceSystem ?? s.source_system) || parentRoute?.sourceSystem || 'manual',
    sourceDatasetVersion: s.sourceDatasetVersion ?? s.source_dataset_version ?? null,
    sourceRecordId: s.sourceRecordId ?? s.source_record_id ?? null,
    sourceUpdatedAt: s.sourceUpdatedAt ?? s.source_updated_at ?? null,
    importBatchId: s.importBatchId ?? s.import_batch_id ?? null,
    createdAt: s.createdAt ?? s.created_at ?? null,
    updatedAt: s.updatedAt ?? s.updated_at ?? null,
    linkedContractCount,
    isReadOnlySample: Boolean(s.isReadOnlySample || (s.sourceSystem ?? s.source_system) === 'synthetic_phase1_sample')
   };
  });

 // Enrich routes with aggregate section counts/lengths (read-only)
 const routesWithStats = normalizedRoutes
  .map(r => {
   const ownedSections = normalizedSections.filter(s => s.routeId === r.id);
   const activeOwned = ownedSections.filter(s => s.isActive);
   const totalLengthM = activeOwned.reduce((sum, s) => sum + s.lengthM, 0);
   return {
    ...r,
    sectionCount: ownedSections.length,
    activeSectionCount: activeOwned.length,
    totalLengthKm: +(totalLengthM / 1000).toFixed(3)
   };
  })
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true })
  );

 const filterObj = filters && typeof filters === 'object' ? filters : {};
 const rawQuery = rules.normalizeHighwayCodeInput(filterObj.query ?? filterObj.search);
 const queryLower = rawQuery.toLocaleLowerCase('th');
 const codeToken = rawQuery.replace(/^ทล\.?\s*/u, '').trim();

 const rawRouteId = rules.normalizeHighwayCodeInput(filterObj.routeId);
 const routeIdFilter = (!rawRouteId || rawRouteId === 'all') ? '' : rawRouteId;

 const rawStatus = rules.normalizeHighwayCodeInput(filterObj.statusFilter ?? filterObj.status) || 'active';
 const statusFilter = ['active', 'inactive', 'all'].includes(rawStatus) ? rawStatus : 'active';

 const kmFromM = rules.parseKmMetresStrict(filterObj.kmFrom);
 const kmToM = rules.parseKmMetresStrict(filterObj.kmTo);

 const matchesDepot = _hwSelDepotMatches(registryData, filterObj.depotId);
 const sectionMatchesStatus = item =>
  statusFilter === 'all' ? true : statusFilter === 'active' ? item.isActive : !item.isActive;

 const sectionMatchesKm = s => {
  if (kmFromM === null && kmToM === null) return true;
  if (s.kmStartM === null || s.kmEndM === null) return false;
  if (kmFromM !== null && kmToM !== null) {
   if (kmToM === kmFromM) return s.kmStartM <= kmFromM && kmFromM < s.kmEndM;
   const lo = Math.min(kmFromM, kmToM);
   const hi = Math.max(kmFromM, kmToM);
   return rules.kmIntervalsOverlap(s.kmStartM, s.kmEndM, lo, hi);
  }
  if (kmFromM !== null) return s.kmEndM > kmFromM;
  return s.kmStartM < kmToM;
 };

 const sectionMatchesQuery = s => {
  if (!rawQuery) return true;
  if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
   return true;
  }
  const haystack = [
   s.routeCode, s.routeSearchKey, s.officialName, s.sectionCode, s.sectionSearchKey,
   s.sectionName, s.originName, s.destinationName
  ].join(' ').toLocaleLowerCase('th');
  return haystack.includes(queryLower);
 };

 const filteredSections = normalizedSections
  .filter(s =>
   sectionMatchesStatus(s) && matchesDepot(s.id) &&
   (!routeIdFilter || s.routeId === routeIdFilter) &&
   sectionMatchesKm(s) &&
   sectionMatchesQuery(s)
  )
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
  );

 const filteredSectionRouteIds = new Set(filteredSections.map(s => s.routeId));
 const hasSectionOnlyFilter = Boolean(kmFromM !== null || kmToM !== null || (filterObj.depotId && registryData?.depot_assignment_v1 === true));

 const routeMatchesQuery = r => {
  if (!rawQuery) return true;
  if (filteredSectionRouteIds.has(r.id)) return true;
  if (codeToken && rules.highwayCodeMatches(r.routeCode, codeToken)) return true;
  const haystack = [
   r.routeCode,
   r.routeSearchKey,
   r.officialName,
   ...r.aliases
  ].join(' ').toLocaleLowerCase('th');
  return haystack.includes(queryLower);
 };

 const filteredRoutes = routesWithStats.filter(r => {
  if (!sectionMatchesStatus(r)) return false;
  if (routeIdFilter && r.id !== routeIdFilter) return false;
  if (!routeMatchesQuery(r)) return false;
  if (hasSectionOnlyFilter) return filteredSectionRouteIds.has(r.id);
  return true;
 });

 const activeFilteredCount = filteredSections.filter(s => s.isActive).length;
 const inactiveFilteredCount = filteredSections.length - activeFilteredCount;
 const totalLengthM = filteredSections.reduce((sum, s) => sum + s.lengthM, 0);
 const totalLengthKm = +(totalLengthM / 1000).toFixed(3);
 const withGeometryCount = filteredSections.filter(s => s.hasGeometry && s.geometryValid).length;
 const missingGeometryCount = filteredSections.length - withGeometryCount;

 const summaryMetrics = [
  {
   tone: 'forest',
   label: 'สายทางในขอบเขต',
   value: `${filteredRoutes.length} สายทาง`,
   detail: `ทั้งหมด ${routesWithStats.length} สายทางในทะเบียน`,
   ratio: routesWithStats.length ? (filteredRoutes.length / routesWithStats.length) * 100 : 0
  },
  {
   tone: 'blue',
   label: 'ตอนควบคุมที่แสดง',
   value: `${filteredSections.length} ตอน`,
   detail: `ใช้งาน ${activeFilteredCount} ตอน · ปิดใช้งาน ${inactiveFilteredCount} ตอน`,
   ratio: normalizedSections.length ? (filteredSections.length / normalizedSections.length) * 100 : 0
  },
  {
   tone: 'green',
   label: 'ระยะทางรวม (กม.)',
   value: `${totalLengthKm.toLocaleString('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} กม.`,
   detail: 'คำนวณจากช่วง กม. [start, end) ระดับเมตร',
   ratio: filteredSections.length ? 100 : 0
  },
  {
   tone: 'amber',
   label: 'แนวเส้นแผนที่ (GeoJSON)',
   value: `${withGeometryCount} / ${filteredSections.length}`,
   detail: missingGeometryCount
    ? `ไม่มีแนวเส้น ${missingGeometryCount} ตอน (แสดงตารางต่อเนื่อง)`
    : 'มีแนวเส้นแผนที่ครบทุกตอนที่แสดง',
   ratio: filteredSections.length ? (withGeometryCount / filteredSections.length) * 100 : 0
  }
 ];

 const summaryCounts = {
  routeCount: filteredRoutes.length,
  totalRouteCount: routesWithStats.length,
  sectionCount: filteredSections.length,
  totalSectionCount: normalizedSections.length,
  activeSectionCount: activeFilteredCount,
  inactiveSectionCount: inactiveFilteredCount,
  totalLengthKm,
  withGeometryCount,
  missingGeometryCount
 };

 const routeOptions = routesWithStats.map(r => ({
  id: r.id,
  networkOwnerCode: r.networkOwnerCode,
  routeCode: r.routeCode,
  officialName: r.officialName,
  isActive: r.isActive,
  label: `ทล.${r.routeCode} · ${r.officialName}`
 }));

 const resolvedSelectedSectionId = selectedSectionId ? String(selectedSectionId) : '';
 const selectedSection = resolvedSelectedSectionId
  ? (filteredSections.find(s => s.id === resolvedSelectedSectionId) ||
     normalizedSections.find(s => s.id === resolvedSelectedSectionId) ||
     null)
  : null;

 const resolvedSelectedRouteId = selectedRouteId ? String(selectedRouteId) : '';
 const selectedRoute = resolvedSelectedRouteId
  ? (filteredRoutes.find(r => r.id === resolvedSelectedRouteId) ||
     routesWithStats.find(r => r.id === resolvedSelectedRouteId) ||
     null)
  : (selectedSection ? (routesWithStats.find(r => r.id === selectedSection.routeId) || null) : null);

 const mapFeatures = filteredSections
  .filter(s => s.hasGeometry && s.geometryValid)
  .map(s => ({
   id: s.id,
   routeId: s.routeId,
   routeCode: s.routeCode,
   sectionCode: s.sectionCode,
   sectionName: s.sectionName,
   kmStartLabel: s.kmStartLabel,
   kmEndLabel: s.kmEndLabel,
   lengthKm: s.lengthKm,
   geometryRevision: s.geometryRevision,
   kmDirectionStatus: s.kmDirectionStatus,
   sourceSystem: s.sourceSystem,
   referenceGeom: s.referenceGeom,
   geometry: s.referenceGeom,
   bounds: s.bounds,
   selected: selectedSection?.id === s.id
  }));

 const auditRows = rawAudit
  .filter(Boolean)
  .map(entry => ({
   id: entry.id ?? null,
   entityKind: rules.normalizeHighwayCodeInput(entry.entityKind ?? entry.entity_kind),
   entityId: String(entry.entityId ?? entry.entity_id ?? ''),
   action: rules.normalizeHighwayCodeInput(entry.action),
   beforeDoc: entry.beforeDoc ?? entry.before_doc ?? null,
   afterDoc: entry.afterDoc ?? entry.after_doc ?? null,
   changedAt: entry.changedAt ?? entry.changed_at ?? entry.at ?? ''
  }))
  .sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));

 const resolvedIsSynthetic = typeof isSyntheticFallback === 'boolean'
  ? isSyntheticFallback
  : (normalizedRoutes.some(r => r.isReadOnlySample) || normalizedSections.some(s => s.isReadOnlySample));

 return {
  config: resolvedConfig,
  isSyntheticFallback: resolvedIsSynthetic,
  summaryMetrics,
  summaryCounts,
  routeOptions,
  filteredRoutes,
  filteredSections,
  selectedSection,
  selectedRoute,
  mapFeatures,
  auditRows
 };
}

/** Classify surface_type string into semantic token tone for UI pills and map layers.
 * @param {string|null|undefined} surfaceType Raw surface_type text (e.g. 'AC.', 'Conc.', 'DST.').
 * @returns {{ tone: 'ac'|'conc'|'dst'|'other', label: string, tokenVar: string, fallbackHex: string }}
 */
export function classifySurfaceTone(surfaceType) {
 const raw = String(surfaceType ?? '').normalize('NFKC').trim();
 const u = raw.toUpperCase();
 if (!raw) {
  return { tone: 'other', label: 'ไม่ระบุผิวทาง', tokenVar: '--hw-surf-other-fg', fallbackHex: '#047857' };
 }
 if (u.includes('CONC') || u.includes('JRCP') || u.includes('CRCP') || u.includes('PCC') || u.includes('คอนกรีต')) {
  return { tone: 'conc', label: raw, tokenVar: '--hw-surf-conc-fg', fallbackHex: '#475569' };
 }
 if (u.includes('DST') || u.includes('DBST') || u.includes('SBST') || u.includes('SLURRY') || u.includes('CHIP') || u.includes('SURFACE')) {
  return { tone: 'dst', label: raw, tokenVar: '--hw-surf-dst-fg', fallbackHex: '#b45309' };
 }
 if (u === 'AC' || u.startsWith('AC.') || u.includes('ASPHALT') || u.includes('PMA') || u.includes('ลาดยาง') || u.includes('แอสฟัลต์')) {
  return { tone: 'ac', label: raw, tokenVar: '--hw-surf-ac-fg', fallbackHex: '#1d4ed8' };
 }
 return { tone: 'other', label: raw, tokenVar: '--hw-surf-other-fg', fallbackHex: '#047857' };
}


function _hwSelBuildSectionJoinMap(registryData, rules) {
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];
 const routeById = new Map();
 for (const r of rawRoutes) {
  if (!r || !r.id) continue;
  routeById.set(String(r.id), {
   id: String(r.id),
   routeCode: rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code),
   officialName: rules.normalizeHighwayCodeInput(r.officialName ?? r.official_name)
  });
 }
 const sectionById = new Map();
 const sectionOptions = [];
 for (const s of rawSections) {
  if (!s || !s.id) continue;
  const routeId = String(s.routeId ?? s.route_id ?? '');
  const route = routeById.get(routeId);
  const routeCode = route?.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code);
  const sectionCode = rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code);
  const sectionName = rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name);
  const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  const joined = {
   id: String(s.id),
   routeId,
   routeCode,
   sectionCode,
   sectionName,
   kmStartM,
   kmEndM,
   kmRangeLabel,
   isActive: (s.isActive ?? s.is_active ?? true) !== false,
   isReadOnlySample: Boolean(s.isReadOnlySample || (s.sourceSystem ?? s.source_system) === 'synthetic_phase1_sample'),
   kmDirectionStatus: s.kmDirectionStatus ?? s.km_direction_status ?? 'unconfirmed',
   registryLine: s.referenceGeom ?? s.reference_geom ?? null
  };
  sectionById.set(joined.id, joined);
  sectionOptions.push({
   id: joined.id,
   routeCode,
   sectionCode,
   sectionName,
   kmStartM,
   kmEndM,
   kmRangeLabel,
   isActive: joined.isActive,
   label: formatControlSectionOption(joined)
  });
 }
 sectionOptions.sort((a, b) =>
  a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
  a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
  (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
 );
 return { sectionById, sectionOptions };
}

// Public map view only. Station slices are approximate along the registry centreline,
// not surveyed pavement/ROW boundaries. Never infer direction from coordinate order.
function _hwSelRegistrySlices(sectionById, rules, segments) {
 const distance = (a,b) => {
  const k=Math.PI/180, dy=(b[1]-a[1])*k, dx=(b[0]-a[0])*k;
  const h=Math.sin(dy/2)**2+Math.cos(a[1]*k)*Math.cos(b[1]*k)*Math.sin(dx/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
 };
 const info=new Map(), byRoute=new Map(), maxGap=30;
 const routeIds=new Set((Array.isArray(segments)?segments:[]).filter(Boolean)
  .map(seg=>sectionById.get(String(seg.sectionId??seg.section_id??''))?.routeId).filter(Boolean));
 for(const sec of sectionById.values()){
  if(!sec.isActive||sec.isReadOnlySample||!routeIds.has(sec.routeId))continue;
  const {valid,geom}=rules.validateGeoJsonLineGeometry(sec.registryLine);
  // Reject multipart until its topology and station direction can be verified.
  if(!valid||geom?.type!=='LineString'||!(sec.kmEndM>sec.kmStartM))continue;
  const points=geom.coordinates, stations=[0];
  for(let i=1;i<points.length;i++) stations.push(stations[i-1]+distance(points[i-1],points[i]));
  const metres=stations.at(-1);
  if(!Number.isFinite(metres)||metres<=0)continue;
  const entry={sec,points,stations,metres};
  info.set(sec.id,entry);
  if(!byRoute.has(sec.routeId))byRoute.set(sec.routeId,[]);
  byRoute.get(sec.routeId).push(entry);
 }
 const reverseBySection=new Map();
 for(const {sec,points} of info.values()){
  const start=points[0],end=points.at(-1), signs=new Set();
  for(const n of byRoute.get(sec.routeId)){
   if(n.sec.id===sec.id)continue;
   const previous=n.sec.kmEndM===sec.kmStartM, next=n.sec.kmStartM===sec.kmEndM;
   if(previous===next)continue;
   const edge=[n.points[0],n.points.at(-1)];
   const nearStart=Math.min(...edge.map(p=>distance(start,p)))<=maxGap;
   const nearEnd=Math.min(...edge.map(p=>distance(end,p)))<=maxGap;
   if(nearStart!==nearEnd)signs.add(previous?nearEnd:nearStart);
  }
  const verified=sec.kmDirectionStatus==='reversed'?true:sec.kmDirectionStatus==='ascending'?false:null;
  if(verified!==null)signs.add(verified);
  if(signs.size===1)reverseBySection.set(sec.id,[...signs][0]);
 }
 return (id,kmStartM,kmEndM)=>{
  const entry=info.get(id);
  if(!entry||kmStartM===null||kmEndM===null||kmEndM<=kmStartM)return null;
  const {sec,points,stations,metres}=entry;
  if(kmStartM<sec.kmStartM||kmEndM>sec.kmEndM)return null;
  if(kmStartM===sec.kmStartM&&kmEndM===sec.kmEndM)
   return {geom:{type:'LineString',coordinates:points},source:'registry',axisReverse:reverseBySection.get(id)};
  if(!reverseBySection.has(id))return null;
  const officialLength=sec.kmEndM-sec.kmStartM;
  // Avoid slicing a simplified, truncated or otherwise incompatible reference line.
  if(Math.abs(metres-officialLength)>Math.max(50,officialLength*.12))return null;
  let a=(kmStartM-sec.kmStartM)*metres/officialLength, b=(kmEndM-sec.kmStartM)*metres/officialLength;
  if(reverseBySection.get(id))[a,b]=[metres-b,metres-a];
  const at=d=>{
   if(d<=0)return points[0]; if(d>=metres)return points.at(-1);
   const i=stations.findIndex(s=>s>=d);
   if(stations[i]===d)return points[i];
   const p=points[i-1], q=points[i], f=(d-stations[i-1])/(stations[i]-stations[i-1]);
   return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];
  };
  const coordinates=[at(a),...points.filter((_,i)=>stations[i]>a&&stations[i]<b),at(b)];
  return {geom:{type:'LineString',coordinates},source:'registry-estimate',axisReverse:reverseBySection.get(id)};
 };
}

function _hwSelSideLabel(side) {
 const s = String(side || 'both').toLowerCase();
 if (s === 'left') return 'ซ้ายทาง';
 if (s === 'right') return 'ขวาทาง';
 return 'ทั้งสองฝั่ง';
}

function _hwSelNumOrNull(val) {
 if (val === null || val === undefined || val === '' || val === '-') return null;
 const n = Number(val);
 return Number.isFinite(n) ? n : null;
}

function _hwSelLedgerSegment(seg, idx, prefix, sectionById, registrySlice, rules) {
 const sectionId = String(seg.sectionId ?? seg.section_id ?? '');
 const sec = sectionById.get(sectionId) || null;
 // Ledger receipts can carry historical labels; current registry fields are authoritative when the ID matches.
 const routeCode = sec?.routeCode || rules.normalizeHighwayCodeInput(seg.routeCode ?? seg.route_code);
 const sectionCode = sec?.sectionCode || rules.normalizeHighwayCodeInput(seg.sectionCode ?? seg.section_code);
 const sectionName = sec?.sectionName ?? rules.normalizeHighwayCodeInput(seg.sectionName ?? seg.section_name);
 const rowChainage=prefix==='ROW'?globalThis.__PN_HIGHWAY_IMPORT__?.pnRowChainage:null;
 const parseStation=rowChainage?.parse??rules.parseKmMetresStrict;
 const kmStartM = parseStation(seg.kmStartM ?? seg.km_start_m);
 const kmEndM = parseStation(seg.kmEndM ?? seg.km_end_m);
 const lengthM = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? (rowChainage?.metres(kmStartM,kmEndM)??kmEndM-kmStartM) : (Number(seg.length_m ?? seg.lengthM) || 0);
 const side = rules.normalizeHighwayCodeInput(seg.side).toLowerCase() || 'both';
 const sourceStatus = rules.normalizeHighwayCodeInput(seg.sourceStatus ?? seg.source_status);
 const note = rules.normalizeHighwayCodeInput(seg.note);
 const rawGeom = seg.geometry ?? seg.referenceGeom ?? seg.reference_geom ?? null;
 const reference = !seg.isReadOnlySample && (seg.sourceSystem ?? seg.source_system) !== 'synthetic_phase2_sample'
  ? registrySlice(sectionId,kmStartM,kmEndM) : null;
 const geomCheck = rules.validateGeoJsonLineGeometry(rawGeom);
 const geom = reference?.geom || (geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null);
 const hasGeometry = Boolean(geom);
 const bounds = hasGeometry ? rules.extractGeoJsonBounds(geom) : null;
 const id = String(seg.id || `${prefix}-${sectionId}-${kmStartM ?? idx}-${idx}`);
 return {
  identity: {
   id,
   sectionId,
   section_id: sectionId,
   routeCode,
   route_code: routeCode,
   sectionCode,
   section_code: sectionCode,
   sectionName,
   section_name: sectionName,
  },
  side, sourceStatus, note,
  rowAxisReverse: reference?.axisReverse ?? null,
  position: {
   kmStartM,
   km_start_m: kmStartM,
   kmEndM,
   km_end_m: kmEndM,
   kmStartLabel: (rowChainage?.format??rules.formatKmPlusFromMetres)(kmStartM),
   kmEndLabel: (rowChainage?.format??rules.formatKmPlusFromMetres)(kmEndM),
   lengthM,
   length_m: lengthM,
   lengthKm: +(lengthM / 1000).toFixed(rowChainage?5:3),
   geometry: geom,
   referenceGeom: geom,
   geometrySource: reference?.source ?? (hasGeometry ? 'segment' : null),
   recordedGeometry: geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null,
   hasGeometry,
   bounds,
   geometryRevision: Number(seg.geometryRevision ?? seg.geometry_revision) || 1,
   sourceBatchId: seg.sourceBatchId ?? seg.source_batch_id ?? null,
   sourceSystem: rules.normalizeHighwayCodeInput(seg.sourceSystem ?? seg.source_system) || 'manual',
   isActive: (seg.isActive ?? seg.is_active ?? true) !== false,
   isReadOnlySample: Boolean(seg.isReadOnlySample || (seg.sourceSystem ?? seg.source_system) === 'synthetic_phase2_sample')
  }
 };
}

/** Build read-only Phase 2 Pavement Segments (บัญชีผิวทาง) view model.
 * Never mutates inputs.
 * @param {object} [params]
 * @returns {object}
 */
export function selectPavementViewModel({
 registryData = {},
 pavementSegments = [],
 filters = {},
 selectedSegmentId = null,
 config = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const { sectionById, sectionOptions } = _hwSelBuildSectionJoinMap(registryData, rules);
 const registrySlice = _hwSelRegistrySlices(sectionById, rules, pavementSegments);

 const normalizedSegments = (Array.isArray(pavementSegments) ? pavementSegments : [])
  .filter(Boolean)
  .map((seg, idx) => {
   const { identity, side, sourceStatus, note, position } = _hwSelLedgerSegment(seg, idx, 'PAV', sectionById, registrySlice, rules);
   const surveyYear = seg.surveyYear ?? seg.survey_year ?? null;
   const lane = rules.normalizeHighwayCodeInput(seg.lane) || 'all';
   const roadType = rules.normalizeHighwayCodeInput(seg.roadType ?? seg.road_type) || (lane !== 'all' ? lane : '');
   const roadForm = rules.normalizeHighwayCodeInput(seg.roadForm ?? seg.road_form);
   const lanesTotal = _hwSelNumOrNull(seg.lanesTotal ?? seg.lanes_total);
   const count = value=>/^[0-4]$/.test(String(value??'').trim()) ? Number(value) : null;
   const lanesLeft = count(seg.lanesLeft ?? seg.lanes_left);
   const lanesRight = count(seg.lanesRight ?? seg.lanes_right);
   const medianType = rules.normalizeHighwayCodeInput(seg.medianType ?? seg.median_type);
   const medianWidthM = _hwSelNumOrNull(seg.medianWidthM ?? seg.median_width_m);
   const surfaceType = rules.normalizeHighwayCodeInput(seg.surfaceType ?? seg.surface_type);
   const surfaceInfo = classifySurfaceTone(surfaceType);
   const widthM = _hwSelNumOrNull(seg.widthM ?? seg.width_m);
   return {
    ...identity,
    surveyYear: surveyYear !== null && surveyYear !== '' ? Number(surveyYear) : null,
    survey_year: surveyYear !== null && surveyYear !== '' ? Number(surveyYear) : null,
    side,
    sideLabel: _hwSelSideLabel(side),
    lane,
    roadType,
    roadForm,
    lanesTotal,
    lanesLeft,
    lanesRight,
    laneDetails: seg.laneDetails ?? seg.lane_details ?? [],
    medianType,
    medianWidthM,
    sourceStatus,
    note,
    tambon: seg.tambon ?? seg.tambonName ?? seg.tambon_name ?? seg.subdistrictName ?? seg.subdistrict_name ?? '',
    amphoe: seg.amphoe ?? seg.amphoeName ?? seg.amphoe_name ?? seg.districtName ?? seg.district_name ?? '',
    province: seg.province ?? seg.provinceName ?? seg.province_name ?? '',
    surfaceType: surfaceType || 'ไม่ระบุ',
    surface_type: surfaceType || null,
    surfaceTone: surfaceInfo.tone,
    surfaceTokenVar: surfaceInfo.tokenVar,
    surfaceFallbackHex: surfaceInfo.fallbackHex,
    widthM,
    width_m: widthM,
    ...position
   };
  })
  .filter(s => s.isActive);

 const surveyYearOptions = [...new Set(normalizedSegments.map(s => s.surveyYear).filter(y => Number.isInteger(y)))]
  .sort((a, b) => b - a);
 const surfaceOptions = [...new Set(normalizedSegments.map(s => s.surfaceType).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'th'));

 const f = filters && typeof filters === 'object' ? filters : {};
 const matchesDepot = _hwSelDepotMatches(registryData, f.depotId);
 const fSectionId = rules.normalizeHighwayCodeInput(f.sectionId);
 const fYear = f.surveyYear !== undefined && f.surveyYear !== null && String(f.surveyYear).trim() !== '' ? Number(f.surveyYear) : null;
 const fSurface = rules.normalizeHighwayCodeInput(f.surfaceType);
 const fQuery = rules.normalizeHighwayCodeInput(f.query);
 const queryLower = fQuery.toLocaleLowerCase('th');
 const codeToken = fQuery.replace(/^ทล\.?\s*/u, '').trim();

 const filteredSegments = normalizedSegments
  .filter(s => {
   if (!matchesDepot(s.sectionId)) return false;
   if (fSectionId && f.sectionId !== 'all' && s.sectionId !== fSectionId) return false;
   if (fYear !== null && Number.isFinite(fYear) && s.surveyYear !== fYear) return false;
   if (fSurface && fSurface !== 'all' && s.surfaceType.toLowerCase() !== fSurface.toLowerCase()) return false;
   if (fQuery) {
    if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
     return true;
    }
    const hay = [s.routeCode, s.sectionCode, s.sectionName, s.surfaceType, s.lane, String(s.surveyYear || '')]
     .join(' ')
     .toLocaleLowerCase('th');
    if (!hay.includes(queryLower)) return false;
   }
   return true;
  })
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (a.kmStartM ?? Infinity) - (b.kmStartM ?? Infinity) ||
   (a.kmEndM ?? Infinity) - (b.kmEndM ?? Infinity) ||
   (b.surveyYear ?? 0) - (a.surveyYear ?? 0) ||
   a.id.localeCompare(b.id, 'en', { numeric: true })
  );

 const totalLengthM = filteredSegments.reduce((sum, s) => sum + (s.lengthM || 0), 0);
 const surfaceCounts = { ac: 0, conc: 0, dst: 0, other: 0 };
 for (const s of filteredSegments) surfaceCounts[s.surfaceTone] = (surfaceCounts[s.surfaceTone] || 0) + 1;

 const sumKm = metres => (metres / 1000).toLocaleString('th-TH',{minimumFractionDigits:3,maximumFractionDigits:3})+' กม.';
 let equivalentM=0, counted=0;
 for(const row of filteredSegments){
  const lanes=row.lanesTotal>0?row.lanesTotal:(row.lanesLeft!==null&&row.lanesRight!==null?row.lanesLeft+row.lanesRight:0);
  if(Number.isInteger(lanes)&&lanes>0&&row.lengthM>0){equivalentM+=row.lengthM*lanes/2;counted++;}
 }
 const summaryMetrics = [
  {tone:'green',label:'ระยะทางรวม',value:sumKm(totalLengthM),detail:`รวมจาก ${filteredSegments.length} ช่วงตามตัวกรอง`},
  {tone:'blue',label:'ระยะทางเทียบ 2 ช่องจราจร',value:counted?sumKm(equivalentM):'–',detail:`มีข้อมูลจำนวนช่อง ${counted} จาก ${filteredSegments.length} ช่วง`},
 ];
 const resolvedSelectedId = selectedSegmentId ? String(selectedSegmentId) : '';
 const selectedSegment = resolvedSelectedId
  ? (filteredSegments.find(s => s.id === resolvedSelectedId) || normalizedSegments.find(s => s.id === resolvedSelectedId) || null)
  : null;

 const mapFeatures = filteredSegments
  .filter(s => s.hasGeometry
   && /^(?:ทางหลัก|main|main road|mainline)$/i.test(s.roadType)
   && !/(?:ทางขนาน|ทางคู่ขนาน|ทางกลับรถ|ทางอื่น|^frontage(?: road)?$|^parallel(?: road)?$|u[- ]?turn)/i.test(s.roadForm))
  .map(s => ({
   ...s,
   layerKind: 'pavement',
   selected: selectedSegment?.id === s.id
  }));

 return {
  config: resolvedConfig,
  sectionOptions,
  surveyYearOptions,
  surfaceOptions,
  summaryMetrics,
  surfaceCounts,
  filteredSegments,
  selectedSegment,
  mapFeatures
 };
}

/** Build read-only Phase 2 Right-of-Way Segments (เขตทาง) view model.
 * Never mutates inputs.
 * @param {object} [params]
 * @returns {object}
 */
export function selectRowViewModel({
 registryData = {},
 rowSegments = [],
 filters = {},
 selectedSegmentId = null,
 config = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const { sectionById, sectionOptions } = _hwSelBuildSectionJoinMap(registryData, rules);
 const registrySlice = _hwSelRegistrySlices(sectionById, rules, rowSegments);

 const normalizedSegments = (Array.isArray(rowSegments) ? rowSegments : [])
  .filter(Boolean)
  .map((seg, idx) => {
   const { identity, side, sourceStatus, note, position, rowAxisReverse } = _hwSelLedgerSegment(seg, idx, 'ROW', sectionById, registrySlice, rules);
   const rowWidthLeftM = _hwSelNumOrNull(seg.rowWidthLeftM ?? seg.row_width_left_m);
   const rowWidthRightM = _hwSelNumOrNull(seg.rowWidthRightM ?? seg.row_width_right_m);
   const rowWidthM = _hwSelNumOrNull(seg.rowWidthM ?? seg.row_width_m);
   const widthCandidates = [rowWidthLeftM, rowWidthRightM].filter(v => v !== null);
   const maxRowWidthM = widthCandidates.length ? Math.max(...widthCandidates) : rowWidthM;
   const minRowWidthM = widthCandidates.length ? Math.min(...widthCandidates) : rowWidthM;
   const totalRowWidthM = (rowWidthLeftM !== null && rowWidthRightM !== null)
    ? +(rowWidthLeftM + rowWidthRightM).toFixed(2)
    : rowWidthM;
   const legalReference = rules.normalizeHighwayCodeInput(seg.legalReference ?? seg.legal_reference);
   const colorTokenVar = side === 'left' ? '--hw-row-left-fg' : side === 'right' ? '--hw-row-right-fg' : '--hw-row-both-fg';
   return {
    ...identity,
    side,
    sideLabel: _hwSelSideLabel(side),
    colorTokenVar,
    rowWidthM,
    row_width_m: rowWidthM,
    rowWidthLeftM,
    row_width_left_m: rowWidthLeftM,
    rowWidthRightM,
    row_width_right_m: rowWidthRightM,
    maxRowWidthM,
    minRowWidthM,
    totalRowWidthM,
    legalReference,
    legal_reference: legalReference || null,
    sourceStatus,
    note,
    rowAxisReverse,
    ...position
   };
  })
  .filter(s => s.isActive);

 const f = filters && typeof filters === 'object' ? filters : {};
 const matchesDepot = _hwSelDepotMatches(registryData, f.depotId);
 const fSectionId = rules.normalizeHighwayCodeInput(f.sectionId);
 const wMinRaw = String(f.widthMin ?? '').trim();
 const wMaxRaw = String(f.widthMax ?? '').trim();
 const wMin = wMinRaw !== '' && Number.isFinite(Number(wMinRaw)) ? Number(wMinRaw) : null;
 const wMax = wMaxRaw !== '' && Number.isFinite(Number(wMaxRaw)) ? Number(wMaxRaw) : null;
 const fQuery = rules.normalizeHighwayCodeInput(f.query);
 const queryLower = fQuery.toLocaleLowerCase('th');
 const codeToken = fQuery.replace(/^ทล\.?\s*/u, '').trim();

 const filteredSegments = normalizedSegments
  .filter(s => {
   if (!matchesDepot(s.sectionId)) return false;
   if (fSectionId && f.sectionId !== 'all' && s.sectionId !== fSectionId) return false;
   if (wMin !== null) {
    if (s.maxRowWidthM === null || s.maxRowWidthM < wMin) return false;
   }
   if (wMax !== null) {
    if (s.minRowWidthM === null || s.minRowWidthM > wMax) return false;
   }
   if (fQuery) {
    if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
     return true;
    }
    const hay = [s.routeCode, s.sectionCode, s.sectionName]
     .join(' ')
     .toLocaleLowerCase('th');
    if (!hay.includes(queryLower)) return false;
   }
   return true;
  })
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
  );

 const totalLengthM = filteredSegments.reduce((sum, s) => sum + (s.lengthM || 0), 0);
 const totalLengthKm = +(totalLengthM / 1000).toFixed(3);
 const withGeometryCount = filteredSegments.filter(s => s.hasGeometry).length;
 const allWidths = filteredSegments.flatMap(s => [s.rowWidthLeftM, s.rowWidthRightM].filter(v => v !== null));
 const widthSummary = allWidths.length
  ? `${Math.min(...allWidths)}–${Math.max(...allWidths)} ม.`
  : '–';

 const summaryMetrics = [
  {
   tone: 'forest',
   label: 'ช่วงเขตทางที่แสดง',
   value: `${filteredSegments.length} ช่วง`,
   detail: `ทั้งหมด ${normalizedSegments.length} ช่วงในฐานข้อมูล`
  },
  {
   tone: 'green',
   label: 'ระยะทางรวมเขตทาง',
   value: `${totalLengthKm.toLocaleString('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} กม.`,
   detail: 'คำนวณจากช่วง กม. [start, end)'
  },
  {
   tone: 'blue',
   label: 'ช่วงความกว้างเขตทาง',
   value: widthSummary,
   detail: 'วัดจากแนวศูนย์กลาง (ซ้าย / ขวา)'
  },
  {
   tone: 'amber',
   label: 'แนวเส้นแผนที่เขตทาง',
   value: `${withGeometryCount} / ${filteredSegments.length}`,
   detail: `${filteredSegments.filter(s => s.geometrySource?.startsWith('registry')).length} ช่วงอ้างอิงทะเบียน · ไม่พบแนวเส้น ${filteredSegments.length - withGeometryCount} ช่วง`
  }
 ];

 const resolvedSelectedId = selectedSegmentId ? String(selectedSegmentId) : '';
 const selectedSegment = resolvedSelectedId
  ? (filteredSegments.find(s => s.id === resolvedSelectedId) || normalizedSegments.find(s => s.id === resolvedSelectedId) || null)
  : null;

 const mapFeatures = filteredSegments
  .filter(s => s.hasGeometry)
  .map(s => ({
   ...s,
   layerKind: 'row',
   selected: selectedSegment?.id === s.id
  }));

 return {
  config: resolvedConfig,
  sectionOptions,
  summaryMetrics,
  filteredSegments,
  selectedSegment,
  mapFeatures
 };
}

function _hwSelCheckKmAgainstSection(segment, kmStartM, kmEndM, rules) {
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const hasKmStart = seg.kmStart !== undefined && seg.kmStart !== null && String(seg.kmStart).trim() !== '';
 const hasKmEnd = seg.kmEnd !== undefined && seg.kmEnd !== null && String(seg.kmEnd).trim() !== '';
 const segKmStart = hasKmStart ? rules.parseKmMetresStrict(seg.kmStart) : null;
 const segKmEnd = hasKmEnd ? rules.parseKmMetresStrict(seg.kmEnd) : null;
 if (
  (hasKmStart && segKmStart === null) ||
  (hasKmEnd && segKmEnd === null) ||
  (segKmStart !== null && segKmEnd !== null && segKmEnd < segKmStart)
 ) {
  return ['km_reversed_or_invalid'];
 }
 if ((segKmStart !== null || segKmEnd !== null) && kmStartM !== null && kmEndM !== null && kmEndM > kmStartM) {
  let outside = false;
  if (segKmStart !== null && segKmEnd !== null) {
   outside = segKmStart === segKmEnd
    ? (segKmStart < kmStartM || segKmStart >= kmEndM)
    : (segKmStart < kmStartM || segKmEnd > kmEndM);
  } else if (segKmStart !== null) {
   outside = segKmStart < kmStartM || segKmStart >= kmEndM;
  } else if (segKmEnd !== null) {
   outside = segKmEnd <= kmStartM || segKmEnd > kmEndM;
  }
  if (outside) return ['km_outside_section'];
 }
 return [];
}

/** Build read-only badge and tooltip summary for a contract segment's optional HDMS link.
 * Never mutates inputs; works even when section/route lookup objects are not yet loaded.
 * @param {object|null|undefined} segment Contract segment record.
 * @param {object|null} [section] Optional matched HDMS control section record.
 * @param {object|null} [route] Optional matched HDMS route record.
 * @returns {{linked:boolean, sectionId:string, routeId:string, ownerCode:string, routeCode:string, sectionCode:string, sectionName:string, kmRangeLabel:string, lengthKm:number|null, linkedAt:string, label:string, badgeText:string, detailText:string, warnings:string[]}}
 */
export function formatSegmentLinkSummary(segment, section = null, route = null) {
 const rules = _resolveHwRules();
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const sectionId = rules.normalizeHighwayCodeInput(seg.highwaySectionId);
 if (!sectionId) {
  return {
   linked: false,
   sectionId: '',
   routeId: '',
   ownerCode: '',
   routeCode: '',
   sectionCode: '',
   sectionName: '',
   kmRangeLabel: '',
   lengthKm: null,
   linkedAt: '',
   label: '',
   badgeText: '',
   detailText: '',
   warnings: []
  };
 }

 const sec = section && typeof section === 'object' ? section : null;
 const rt = route && typeof route === 'object' ? route : (sec?.route && typeof sec.route === 'object' ? sec.route : null);
 const routeId = rules.normalizeHighwayCodeInput(seg.highwayRouteId || sec?.routeId || sec?.route_id || rt?.id);
 const linkedAt = rules.normalizeHighwayCodeInput(seg.highwayLinkedAt);

 if (sec) {
  const ownerCode = (rules.normalizeHighwayCodeInput(rt?.networkOwnerCode ?? rt?.network_owner_code ?? sec.networkOwnerCode ?? sec.network_owner_code) || 'DOH').toUpperCase();
  const routeCode = rules.normalizeHighwayCodeInput(rt?.routeCode ?? rt?.route_code ?? sec.routeCode ?? sec.route_code);
  const sectionCode = rules.normalizeHighwayCodeInput(sec.sectionCode ?? sec.section_code);
  const sectionName = rules.normalizeHighwayCodeInput(sec.sectionName ?? sec.section_name);
  const kmStartM = rules.parseKmMetresStrict(sec.kmStartM ?? sec.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(sec.kmEndM ?? sec.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  const lengthKm = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? +((kmEndM - kmStartM) / 1000).toFixed(3)
   : null;
  const ownerPrefix = ownerCode && ownerCode !== 'DOH' ? `${ownerCode} · ` : '';
  const baseLabel = [
   routeCode ? `ทล.${routeCode}` : '',
   sectionCode ? `ตอน ${sectionCode}` : '',
   sectionName
  ].filter(Boolean).join(' ');
  const computedLabel = kmRangeLabel
   ? `${ownerPrefix}${baseLabel}${baseLabel ? ' ' : ''}(${kmRangeLabel})`
   : `${ownerPrefix}${baseLabel}`.trim();
  const label = computedLabel || rules.normalizeHighwayCodeInput(seg.highwaySectionLabel) || sectionId;
  const warnings = _hwSelCheckKmAgainstSection(seg, kmStartM, kmEndM, rules);
  const detailText = kmRangeLabel
   ? `ช่วง กม. ทะเบียน ${kmRangeLabel}${lengthKm !== null ? ` · ${lengthKm.toFixed(3)} กม.` : ''}`
   : '';

  return {
   linked: true,
   sectionId,
   routeId,
   ownerCode,
   routeCode,
   sectionCode,
   sectionName,
   kmRangeLabel,
   lengthKm,
   linkedAt,
   label,
   badgeText: `เชื่อมทะเบียน: ${label}`,
   detailText,
   warnings
  };
 }

 const label = rules.normalizeHighwayCodeInput(seg.highwaySectionLabel) || sectionId;
 return {
  linked: true,
  sectionId,
  routeId,
  ownerCode: '',
  routeCode: '',
  sectionCode: '',
  sectionName: '',
  kmRangeLabel: '',
  lengthKm: null,
  linkedAt,
  label,
  badgeText: `เชื่อมทะเบียน: ${label}`,
  detailText: linkedAt ? `เชื่อมเมื่อ ${linkedAt.slice(0, 10)}` : '',
  warnings: []
 };
}

/** Match the PN Weekly registry control section for an asset-history route/control selection.
 * Never mutates inputs.
 * @param {object|null|undefined} asset Selected asset ({ routeNumber, controlSection, sectionName }).
 * @param {object} [registryData] Highway registry { routes, sections }.
 * @returns {{matched:boolean, status:'exact'|'ambiguous'|'none', section:object|null, candidates:Array<object>, routeId:string, sectionId:string}}
 */
export function selectAssetHighwayContext(asset, registryData = {}) {
 const rules = _resolveHwRules();
 const routeNumber = rules.normalizeHighwayCodeInput(asset?.routeNumber);
 const controlSection = rules.normalizeHighwayCodeInput(asset?.controlSection);
 if (!routeNumber || typeof rules.suggestControlSectionsForSegment !== 'function') {
  return {
   matched: false,
   status: 'none',
   section: null,
   candidates: [],
   routeId: '',
   sectionId: ''
  };
 }

 const res = rules.suggestControlSectionsForSegment(
  { routeNumber, controlSection },
  Array.isArray(registryData?.routes) ? registryData.routes : [],
  Array.isArray(registryData?.sections) ? registryData.sections : []
 );
 if (res.status === 'exact' && res.bestCandidate) {
  const c = res.bestCandidate;
  return {
   matched: true,
   status: 'exact',
   section: c,
   candidates: res.candidates,
   routeId: c.routeId,
   sectionId: c.sectionId
  };
 }
 if (res.status === 'ambiguous' && res.candidates.length) {
  return {
   matched: false,
   status: 'ambiguous',
   section: null,
   candidates: res.candidates,
   routeId: '',
   sectionId: ''
  };
 }
 return {
  matched: false,
  status: 'none',
  section: null,
  candidates: [],
  routeId: '',
  sectionId: ''
 };
}

/** Project active control sections joined with active routes for Master Catalog display and CSV export.
 * Preserves leading zeros on route/section codes, supports both camelCase and snake_case inputs, and never mutates input.
 * @param {object} [registryData] Highway registry `{ routes, sections }`.
 * @returns {Array<{id:string, routeId:string, networkOwnerCode:string, routeNumber:string, controlSection:string, sectionName:string, kmStartM:number|null, kmEndM:number|null, kmRangeLabel:string, provinceName:string, districtCode:string, kmDirectionStatus:string}>}
 */
// One label for control-section pickers; this never changes the stored option value.
export function formatControlSectionOption(section, routeCode = section.routeNumber ?? section.routeCode ?? section.route_code) {
 const rules = _resolveHwRules();
 const code = rules.normalizeHighwayCodeInput(section.controlSection ?? section.sectionCode ?? section.section_code);
 const name = rules.normalizeHighwayCodeInput(section.sectionName ?? section.section_name).replace(/^ตอน\s+/u, '');
 const start = rules.parseKmMetresStrict(section.kmStartM ?? section.km_start_m);
 const end = rules.parseKmMetresStrict(section.kmEndM ?? section.km_end_m);
 const stations = start !== null && end !== null && end > start
  ? ' ระหว่าง กม.' + rules.formatKmPlusFromMetres(start) + ' - กม.' + rules.formatKmPlusFromMetres(end) : '';
 const route = rules.normalizeHighwayCodeInput(routeCode);
 return (route ? 'ทล.' + route : '') + (code ? (route ? '  ' : '') + code : '') + (name ? ' ตอน ' + name : '') + stations;
}

export function selectSyncedRoadCatalogRows(registryData = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig();
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];

 const activeRouteById = new Map();
 for (const r of rawRoutes) {
  if (!r || r.id === undefined || r.id === null || r.id === '') continue;
  if ((r.isActive ?? r.is_active ?? true) === false) continue;
  const id = String(r.id);
  activeRouteById.set(id, {
   id,
   networkOwnerCode: (rules.normalizeHighwayCodeInput(r.networkOwnerCode ?? r.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase(),
   routeCode: rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code)
  });
 }

 const rows = [];
 for (const s of rawSections) {
  if (!s || s.id === undefined || s.id === null || s.id === '') continue;
  if ((s.isActive ?? s.is_active ?? true) === false) continue;
  const routeId = String(s.routeId ?? s.route_id ?? '');
  const parentRoute = activeRouteById.get(routeId);
  if (!parentRoute) continue;
  const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  rows.push({
   id: String(s.id),
   routeId,
   networkOwnerCode: parentRoute.networkOwnerCode,
   routeNumber: parentRoute.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code),
   controlSection: rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code),
   sectionName: rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name),
   kmStartM,
   kmEndM,
   kmRangeLabel,
   provinceName: rules.normalizeHighwayCodeInput(s.provinceName ?? s.province_name) || resolvedConfig.defaultProvince,
   districtCode: rules.normalizeHighwayCodeInput(s.districtCode ?? s.district_code) || '',
   kmDirectionStatus: rules.normalizeHighwayCodeInput(s.kmDirectionStatus ?? s.km_direction_status) || 'unconfirmed'
  });
 }

 return rows.sort((a, b) =>
  a.routeNumber.localeCompare(b.routeNumber, 'th', { numeric: true }) ||
  a.controlSection.localeCompare(b.controlSection, 'th', { numeric: true }) ||
  (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
 );
}

// The register and Asset History share these cells; actions belong to the register only.
export const pavementTablePresentation = Object.freeze({
 laneLabel(lane, withSide=true) {
  const key=/^([LR])([1-9]\d*)$/.exec(lane);
  return (key&&withSide?(key[1]==='L'?'ซ้ายทาง ':'ขวาทาง '):'')+'ช่อง '+(key?key[2]:lane);
 },
 headings: Object.freeze(['สายทาง / ตอนควบคุม','ช่วง กม.','ชนิดผิวทาง / ช่องจราจร','ช่องจราจร','พื้นที่']),
 cells(seg, esc, showRecordedDetails=false) {
  const admin=highwayPavementAdmin(seg);
  const area=[admin.province && 'จ.' + admin.province,admin.amphoe && 'อ.' + admin.amphoe,admin.tambon && 'ต.' + admin.tambon].filter(Boolean).join(' · ');
  const {lanesLeft,lanesRight}=seg;
  const known=count=>Number.isInteger(count)&&count>=0&&count<=4;
  const total=known(lanesLeft)&&known(lanesRight) ? lanesLeft+lanesRight : null;
  const laneInfo=[lanesLeft!=null && 'ซ้าย '+lanesLeft,lanesRight!=null && 'ขวา '+lanesRight,
   ...new Set([seg.roadType,seg.roadForm].filter(Boolean))].filter(Boolean).join(' · ');
  const laneDetails=seg.laneDetails??seg.lane_details;
  const lanes=Array.isArray(laneDetails)?laneDetails:[];
  const laneGroups=[['L','ซ้ายทาง',lanesLeft],['R','ขวาทาง',lanesRight]].map(([side,label,count])=>{
   if(count===0)return '';
   const entries=new Map(), laneCode=new RegExp('^'+side+'[1-9][0-9]*$');
   for(const item of lanes){
    const value=item?.surface_type??item?.surfaceType;
    if(laneCode.test(item?.lane)&&value)entries.set(item.lane,[...new Set([...(entries.get(item.lane)??[]),value])]);
   }
   const recorded=[...entries].filter(([,values])=>values.length===1).sort(([a],[b])=>+a.slice(1)-+b.slice(1));
   return recorded.length ? `<div class="hw-pav-lanes"><span class="hw-pav-lane-side">${label}</span><ul aria-label="${label}">${recorded.map(([key,[surface]])=>
    `<li class="hw-pav-lane-chip" aria-label="${pavementTablePresentation.laneLabel(key)} (${key}): ${esc(surface)}"><span>${key}</span><strong>${esc(surface)}</strong></li>`
   ).join('')}</ul></div>` : '';
  }).join('');
  const width=seg.widthM==null?'':`ผิวทาง ${{left:'ซ้าย',right:'ขวา',both:'รวม'}[seg.side]??'ไม่ระบุฝั่ง'} ${seg.widthM} ม.`;
  const median=[seg.medianType,seg.medianWidthM==null?'':`${seg.medianWidthM} ม.`].filter(Boolean).join(' · ');
  const extras=showRecordedDetails?[width,median].filter(Boolean).join(' · '):'';
  return `<td class="hw-pav-route"><div class="hw-pav-heading"><strong>ทล. ${esc(seg.routeCode)} · ${esc(seg.sectionCode)}</strong></div><div class="sub">${esc(seg.sectionName || '–')}${seg.isReadOnlySample ? ' · <span class="hw-sample-tag">ตัวอย่าง</span>' : ''}</div></td>
   <td class="tabular-nums hw-pav-chain"><strong>${esc(seg.kmStartLabel)} – ${esc(seg.kmEndLabel)}</strong><div class="sub">ระยะทาง ${esc(seg.lengthKm.toFixed(3))} กม.</div></td>
   <td class="hw-pav-surface"><strong class="hw-pav-lane-count">จำนวนช่องจราจร</strong><div class="sub hw-pav-lane-summary">${esc(laneInfo)}</div>${laneGroups}${extras ? `<div class="sub">${esc(extras)}</div>` : ''}</td>
   <td class="tabular-nums hw-pav-total"><strong>${esc(total ?? '–')}</strong></td>
   <td class="hw-pav-location">${esc(area || '–')}</td>`;
 }
});

// PN Weekly reference geometry draft core (no storage or provider calls).
const pnReferenceDraftCore = (() => {
const MAX_POINTS = 300;
const MAX_HISTORY = 30;
const pointOk = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) < 85;
const samePoint = (a,b) => a[0]===b[0] && a[1]===b[1];
const lineOk = line => Array.isArray(line) && line.length >= 2 && line.length <= MAX_POINTS && Array.from(line).every((p,i)=>pointOk(p) && (!i || !samePoint(line[i-1],p)));
const snapshot = (points,mode) => Object.freeze({points:points===null ? null : Object.freeze(points.map(p=>Object.freeze(p.slice()))),mode});
const state = (scope,baseline,current,past=[],future=[]) => Object.freeze({scope,baseline,current,past:Object.freeze(past),future:Object.freeze(future)});
const sameLine = (a,b)=>a===b || (a!==null && b!==null && a.length===b.length && a.every((p,i)=>samePoint(p,b[i])));
function createReferenceDraft(scope,points=null){if(typeof scope!=='string'||!scope.trim()||(points!==null&&!lineOk(points))) return null; const initial=snapshot(points,'loaded'); return state(scope,initial,initial);}
function applyReferenceDraft(draft,action,clipReference){const fail=reason=>({ok:false,draft,reason}); if(!draft||action?.scope!==draft.scope)return fail('scope_mismatch'); const {scope,baseline,current,past,future}=draft; const ok=d=>({ok:true,draft:d,changed:d!==draft}); const change=next=>sameLine(current.points,next.points)&&current.mode===next.mode?ok(draft):ok(state(scope,baseline,next,[...past,current].slice(-MAX_HISTORY))); if(action.type==='undo')return past.length?ok(state(scope,baseline,past.at(-1),past.slice(0,-1),[current,...future])):ok(draft); if(action.type==='redo')return future.length?ok(state(scope,baseline,future[0],[...past,current],future.slice(1))):ok(draft); if(action.type==='restore')return change(baseline); if(action.type==='calculate'){if(action.referenceScope!==scope||!pointOk(action.start)||!pointOk(action.end)||samePoint(action.start,action.end)||typeof clipReference!=='function')return fail('invalid_reference');let points;try{points=clipReference(action.geometry,action.start.slice(),action.end.slice());}catch{return fail('no_reference_match');}if(!lineOk(points))return fail('no_reference_match');return change(snapshot(points,'reference'));}const points=current.points;if(!points)return fail('missing_line');const {index,point}=action;if(!Number.isInteger(index))return fail('invalid_index');let next=points.slice();if(action.type==='midpoint'){if(index<0||index>=points.length-1)return fail('invalid_index');next.splice(index+1,0,points[index].map((v,i)=>(v+points[index+1][i])/2));}else{if(index<0||index>=points.length)return fail('invalid_index');if(action.type==='insert'){if(index===0)return fail('protected_anchor');next.splice(index,0,point);}else if(index===0||index===points.length-1)return fail('protected_anchor');else if(action.type==='move'){if(pointOk(point)&&samePoint(point,points[index]))return ok(draft);next[index]=point;}else if(action.type==='remove')next.splice(index,1);else return fail('invalid_action');}if(!lineOk(next))return fail('invalid_line');return change(snapshot(next,'manual'));}
 return {createReferenceDraft,applyReferenceDraft};
})();
export const createReferenceDraft = pnReferenceDraftCore.createReferenceDraft;
export const applyReferenceDraft = pnReferenceDraftCore.applyReferenceDraft;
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
  const detail = `${item.kmStartLabel || ''} – ${item.kmEndLabel || ''} · ปี ${item.surveyYear || '–'} · ${item.sideLabel || ''}${item.widthM != null ? ` (${item.widthM} ม.)` : ''}`;
  return { color, accentHex, width: item.selected ? 5 : 4, title, detail };
 }
 if (mode === 'row') {
  const fallback = item.side === 'left' ? '#1d4ed8' : item.side === 'right' ? '#b45309' : '#0f766e';
  const color = resolveMapTokenColor(handle.container, item.colorTokenVar || '--hw-row-both-fg', fallback);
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


export function highwayLineMidpoint(lines) {
 // Display midpoint along the drawn length; never treat gaps between parts as road.
 const edges = [];
 let total = 0;
 for (const line of lines) for (let i = 1; i < line.length; i++) {
  const a = line[i - 1], b = line[i];
  const length = Math.hypot((b.lon - a.lon) * Math.cos((a.lat + b.lat) * Math.PI / 360), b.lat - a.lat);
  if (length > 0) { edges.push({a, b, length}); total += length; }
 }
 let remaining = total / 2;
 for (const {a, b, length} of edges) {
  if (remaining <= length) {
   const fraction = remaining / length;
   return {lon: a.lon + (b.lon - a.lon) * fraction, lat: a.lat + (b.lat - a.lat) * fraction};
  }
  remaining -= length;
 }
 return null;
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

function highwayRenderRowWidths(longdo,handle,item,lines,selected) {
 // Draw widths for all visible ranges, but only the selected range gets both labels.
 if(item.rowAxisReverse!==true&&item.rowAxisReverse!==false)return;
 const directed=lines.map(line=>item.rowAxisReverse?line.slice().reverse():line);
 const labelLine=directed.reduce((a,b)=>b.length>a.length?b:a,[]);
 const widths=[['left',item.rowWidthLeftM,'ซ้าย','#1d4f97','rgba(79,148,240,.30)'],
  ['right',item.rowWidthRightM,'ขวา','#664000','rgba(255,192,59,.32)']];
 const add=(overlay)=>{handle.map.Overlays.add(overlay);handle.overlays.push(overlay);};
 for(const [side,width,title,ink,fill] of widths){
  if(item.side&&item.side!=='both'&&item.side!==side)continue;
  for(const line of directed){
   const band=highwayRowWidthBand(line,width,side);
   if(!band?.ring||!longdo.Polygon)continue;
   const polygon=new longdo.Polygon(band.ring,{lineWidth:selected?2:1,lineColor:ink,fillColor:fill,clickable:false});
   add(polygon);
  }
  if(!selected||!longdo.Marker)continue;
  const band=highwayRowWidthBand(labelLine,width,side);
  if(!band?.anchor)continue;
  const number=band.width.toLocaleString('th-TH',{maximumFractionDigits:3});
  const html=`<span class="hw-row-side-width" data-hw-row-width="${side}" style="--hw-side-ink:${ink}">${title} ${number} ม.</span>`;
  add(new longdo.Marker(band.anchor,{icon:{html,offset:{x:0,y:side==='left'?17:-17}},clickable:false,weight:210}));
 }
}

const HIGHWAY_LAYER_LABELS=new Set(['แผนที่','ดาวเทียม','จราจร','อื่นๆ','อื่น ๆ']);
function markHighwayLayerChoices(container) {
 const selector='button,[role="button"],a,span,div';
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
    handle.syncReferencePreview = bindHighwayReferencePreview(handle, longdo);
    handle.syncReferenceEditor = bindHighwayReferenceEditor(handle, longdo);
    try {
     map.zoomRange?.({ min: 5, max: 20 });
     map.location?.({ lon: Number(handle.center?.lon) || 101.2508, lat: Number(handle.center?.lat) || 6.8691 }, true);
     map.zoom?.(Number(handle.zoom) || 10, true);
    } catch {}
    const labelEvents = ['Zoom','Location','Drop','Resize','Rotate','Pitch'].map(name => longdo.EventName?.[name] ?? name.toLowerCase());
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

export {
  highwayStylePreviewForRegistry, visibleHighwayLineStyles, highwayRouteDisplayStyles, highwaySectionDisplayColors, highwayPavementAdmin,
  highwayPavementDisplayColors, parseHighwayLineStyle
};
