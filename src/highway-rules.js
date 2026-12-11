// Pure Phase 1 Highway Registry rules, configuration validation, KM integer-metre math,
// GeoJSON Thailand-bounds validation, and synthetic read-only fixtures.
// Zero DOM access, zero network calls, zero parameter mutation.

export function canManageHighwayRoadManager({readOnly,ownerAuthorized,synthetic}) {
 return !synthetic && (!readOnly || ownerAuthorized === true);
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

/** Create fresh non-production Phase 1 synthetic & read-only sample dataset for Pattani.
 * Marked with sourceSystem: 'synthetic_phase1_sample'. Always returns a fresh copy.
 * @returns {{routes:Array<object>, sections:Array<object>, audit:Array<object>}} Sample registry payload.
 */
export function createPhase1SyntheticFixtures() {
 const sourceSystem = 'synthetic_phase1_sample';
 const routes = [
  {
   id: 'HWY-R-SAMPLE-0043',
   networkOwnerCode: 'DOH',
   routeCode: '0043',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 43 (สายหาดใหญ่ – ปัตตานี ตัวอย่าง Phase 1)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.43', '43'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-R-SAMPLE-0042',
   networkOwnerCode: 'DOH',
   routeCode: '0042',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 42 (สายคลองแงะ – ปัตตานี – นราธิวาส ตัวอย่าง)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.42', '42'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-R-SAMPLE-0410',
   networkOwnerCode: 'DOH',
   routeCode: '0410',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 410 (สายปัตตานี – ยะลา ตัวอย่าง)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.410', '410'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  }
 ];

 const sections = [
  {
   id: 'HWY-S-SAMPLE-0043-0302',
   routeId: 'HWY-R-SAMPLE-0043',
   sectionCode: '0302',
   sectionName: 'มะพร้าวต้นเดียว–ปูยุดบารู',
   originName: 'มะพร้าวต้นเดียว',
   destinationName: 'ปูยุดบารู',
   kmStartM: 94952,
   kmEndM: 98427,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.หนองจิก',
   provinceName: 'ปัตตานี',
   amphoeName: 'หนองจิก–เมืองปัตตานี',
   tambonName: 'ลิปะสะโง–ปูยุด',
   referenceGeom: {
    type: 'LineString',
    coordinates: [
     [101.1824, 6.8421],
     [101.1965, 6.8468],
     [101.2112, 6.8519]
    ]
   },
   kmDirectionStatus: 'ascending',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-S-SAMPLE-0042-0100',
   routeId: 'HWY-R-SAMPLE-0042',
   sectionCode: '0100',
   sectionName: 'แยกดอนรัก–ยะหริ่ง (ตัวอย่างสังเคราะห์)',
   originName: 'แยกดอนรัก',
   destinationName: 'ยะหริ่ง',
   kmStartM: 0,
   kmEndM: 4500,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.เมืองปัตตานี',
   provinceName: 'ปัตตานี',
   amphoeName: 'เมืองปัตตานี',
   tambonName: 'บานา',
   referenceGeom: {
    type: 'LineString',
    coordinates: [
     [101.2508, 6.8691],
     [101.2695, 6.8645],
     [101.2892, 6.8602]
    ]
   },
   kmDirectionStatus: 'ascending',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-S-SAMPLE-0410-0101',
   routeId: 'HWY-R-SAMPLE-0410',
   sectionCode: '0101',
   sectionName: 'ปัตตานี–ยะรัง (ตัวอย่างไม่มีแนวเส้น GeoJSON)',
   originName: 'ปัตตานี',
   destinationName: 'ยะรัง',
   kmStartM: 1000,
   kmEndM: 6250,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.ยะรัง',
   provinceName: 'ปัตตานี',
   amphoeName: 'ยะรัง',
   tambonName: 'ยะรัง',
   referenceGeom: null,
   kmDirectionStatus: 'unconfirmed',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  }
 ];

 const audit = [
  {
   id: 'SAMPLE-AUDIT-1',
   entityKind: 'section',
   entityId: 'HWY-S-SAMPLE-0043-0302',
   action: 'sample_fixture_loaded',
   changedAt: '2026-12-01T00:00:00Z',
   afterDoc: {
    routeCode: '0043',
    sectionCode: '0302',
    sectionName: 'มะพร้าวต้นเดียว–ปูยุดบารู',
    kmStartM: 94952,
    kmEndM: 98427,
    sourceSystem
   }
  }
 ];

 return { routes, sections, audit };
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
 createPhase1SyntheticFixtures,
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
