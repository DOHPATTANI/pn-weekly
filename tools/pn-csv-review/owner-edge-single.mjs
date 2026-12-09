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

const HIGHWAY_IMPORT_TH_BOUNDS = Object.freeze({ minLon: 97.0, maxLon: 106.0, minLat: 5.0, maxLat: 21.0 });
const HIGHWAY_IMPORT_MAX_FEATURES = 25000;

/** Canonical fields -> candidate source aliases (Thai/English).
 * Real agency files may vary; aliases are candidates only and unmapped required fields produce errors, never silent guesses. */
const DEFAULT_IMPORT_MAPPING = Object.freeze({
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
function validateImportMapping(raw) {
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
function resolveImportColumns(headers, mapping, options) {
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
function tokenizeCsv(text, delimiter) {
 const s = String(text ?? '').replace(/^\uFEFF/, '');
 const d = delimiter || _hwiDetectDelimiter(s);
 const rows = [];
 let row = [];
 let field = '';
 let q = false;
 for (let i = 0; i < s.length; i++) {
  const ch = s[i];
  if (q) {
   if (ch === '"') {
    if (s[i + 1] === '"') { field += '"'; i++; } else q = false;
   } else field += ch;
  } else if (ch === '"' && field === '') q = true;
  else if (ch === d) { row.push(field); field = ''; }
  else if (ch === '\n' || ch === '\r') {
   if (ch === '\r' && s[i + 1] === '\n') i++;
   row.push(field); rows.push(row); row = []; field = '';
  } else field += ch;
 }
 if (field !== '' || row.length) { row.push(field); rows.push(row); }
 return { delimiter: d, rows: rows.filter(r => !(r.length === 1 && r[0].trim() === '')), unterminatedQuote: q };
}

/** Parse ROW or segment CSV text with BOM strip, UTF-8 Thai support, RFC4180 quotes, and delimiter autodetect.
 * @param {string} text CSV text.
 * @param {object} [mapping] Optional mapping configuration.
 * @param {object} [options] Optional context defaults ({ defaultSectionId?, defaultRouteCode?, defaultSectionCode?, delimiter? }).
 * @returns {{ format: 'csv', delimiter: string, headers: string[], columns: object, records: object[], errors: string[], warnings: string[] }}
 */
function parseRowCsv(text, mapping, options) {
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
function classifyGmlSrs(srsName) {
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
function parsePavementGml(text, mapping) {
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
function validateImportGeometry(geom) {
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
function normalizeImportRow(record, context = {}) {
 const f = (record && record.fields) || {};
 const errors = [...((record && record.geometryErrors) || [])];
 const warnings = [...((record && record.geometryWarnings) || [])];

 const kmStartRaw = _hwiNorm(f.km_start);
 const kmEndRaw = _hwiNorm(f.km_end);
 const kmStart = _hwiParseKm(kmStartRaw);
 const kmEnd = _hwiParseKm(kmEndRaw);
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
   length_m: kmEnd - kmStart,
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
function normalizeImportBatch(parsed, context = {}) {
 const seen = new Map();
 return ((parsed && parsed.records) || []).map(rec => {
  const r = normalizeImportRow(rec, context);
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
function summarizeImportBatch(results, parsed = null) {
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
async function sha256Hex(text) {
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
function parseRegistryCsv(text) {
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
async function parseShapefileZip(arrayBuffer) {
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
function mergeRegistrySources(csvRecords, shpRecords) {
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
  const districtLabel = c?.district_name || s?.district_name || c?.district_code || s?.district_code || null;
  const depotLabel = c?.depot_name || s?.depot_name || c?.depot_code || s?.depot_code || null;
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
   district_code: districtLabel,
   subdistrict_code: depotLabel,
   province_name: 'ปัตตานี',
   km_direction_status: 'unconfirmed',
   valid_from: c?.proclaim_date || s?.proclaim_date || null,
   is_active: true,
   source_system: 'doh_roadnet',
   source_record_id: s?.source_record_id || `${c?.district_code || '313'}/${routeCode}/${sectionCode}/${kmStartM}-${kmEndM}`,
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

const SEGMENT_EXPORT_COLUMNS = Object.freeze([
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
function buildSegmentsCsv(rows, columns = SEGMENT_EXPORT_COLUMNS) {
 const lines = [columns.join(',')];
 for (const r of rows || []) {
  const rec = _hwiRowToExportRecord(r);
  lines.push(columns.map(c => _hwiCsvCell(rec[c])).join(','));
 }
 return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// Only the displayed fields from published ledger rows; never from import staging.
function buildVisibleHighwaySegmentsCsv(rows, kind) {
 const common = ['route_code', 'section_code', 'km_start', 'km_end', 'length_m', 'side'];
 if (kind === 'pavement') {
  return buildSegmentsCsv(rows, [...common, 'survey_year', 'lane', 'surface_type', 'width_m']);
 }
 if (kind === 'row') {
  return buildSegmentsCsv(rows, [...common, 'row_width_left_m', 'row_width_right_m', 'legal_reference']);
 }
 throw new TypeError('Unsupported highway ledger export');
}

/** Build a GeoJSON FeatureCollection from segment rows (rows without geometry get geometry: null).
 * @param {Array<object>} rows Normalized or DB segment rows.
 * @returns {{ type: 'FeatureCollection', features: Array<object> }} GeoJSON FeatureCollection.
 */
function buildSegmentsGeoJson(rows) {
 return {
  type: 'FeatureCollection',
  features: (rows || []).map(r => {
   const rec = _hwiRowToExportRecord(r);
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

// Share Phase 2 import helpers across concatenated app.js and direct ES module imports without duplicate symbols.
globalThis.__PN_HIGHWAY_IMPORT__ = Object.freeze({
 HIGHWAY_IMPORT_TH_BOUNDS,
 HIGHWAY_IMPORT_MAX_FEATURES,
 DEFAULT_IMPORT_MAPPING,
 validateImportMapping,
 resolveImportColumns,
 tokenizeCsv,
 parseRowCsv,
 parseRegistryCsv,
 parseShapefileZip,
 mergeRegistrySources,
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

// Roadnet3 CSV-only preview. Never turn this projection into a legacy full-row upsert.
const pnText = value => typeof value === 'string' ? value.normalize('NFC').trim() : '';
const pnNonblank = value => {const t=pnText(value); return t && t!=='-' ? t : null;};
const pnCode = value => /^\d{1,12}$/.test(String(value??'').trim()) ? String(value).trim().replace(/^0+(?=\d)/,'') : null;
const pnMeter = value => {
 if (typeof value==='string' && !/^\d+$/.test(value.trim())) return null;
 if (typeof value!=='number' && typeof value!=='string') return null;
 const n=Number(value);return Number.isInteger(n)&&n>=0&&n<=2147483647?n:null;
};
const pnOwner = value => String(value??'').trim().toUpperCase();
const pnCmpText = (field,value) => {
 const t=pnNonblank(value);
 return field==='section_name'&&t ? t.replace(/\s*[-–—]\s*/g,' - ').replace(/\s+/g,' ') : t;
};
const pnOld = (record,snake,camel) => Object.hasOwn(record,snake)?[true,record[snake]]:Object.hasOwn(record,camel)?[true,record[camel]]:[false,null];
const pnClosed = record => record.is_active===false||record.isActive===false;
const pnIsoDate = value => {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const d=new Date(value+'T00:00:00.000Z');
 return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10)===value;
};

function planPnRegistryCsv(parsed, registry) {
 const fields=[
  ['section_name','sectionName','ชื่อตอนควบคุม'],
  ['district_code','districtCode','แขวงทางหลวง'],
  ['subdistrict_code','subdistrictCode','หมวดทางหลวง'],
  ['valid_from','validFrom','วันที่ประกาศ']
 ];
 const errors=[...(parsed?.errors??[])];
 if (!Array.isArray(parsed?.records)||!parsed.records.length) errors.push('ไม่พบรายการในไฟล์ทะเบียน');
 if (!Array.isArray(registry?.routes)||!Array.isArray(registry?.sections)) errors.push('ไม่ได้โหลดทะเบียนเดิมครบ');
 const owner='DOH';
 const byRoute=new Map();
 for(const r of registry?.routes??[]){
  if(pnOwner(r.network_owner_code??r.networkOwnerCode)!==owner) continue;
  const code=pnCode(r.route_code??r.routeCode);
  if(!code)continue;
  const a=byRoute.get(code)??[];a.push(r);byRoute.set(code,a);
 }
 const sections=new Map();
 for(const s of registry?.sections??[]){
  const routeId=s.route_id??s.routeId;
  const lo=pnMeter(s.km_start_m??s.kmStartM),hi=pnMeter(s.km_end_m??s.kmEndM);
  const code=pnCode(s.section_code??s.sectionCode);
  if(!routeId)continue;
  const a=sections.get(routeId)??[];a.push({record:s,lo,hi,code});sections.set(routeId,a);
 }
 const idx=new Map(),plans=[], routeAdds=new Map();
 for(const src of parsed?.records??[]){
  const routeCode=pnText(src.route_code),sectionCode=pnText(src.section_code),name=pnNonblank(src.section_name);
  const route=pnCode(routeCode),section=pnCode(sectionCode),start=pnMeter(src.km_start_m),end=pnMeter(src.km_end_m);
  const row={sourceIndex:src.sourceIndex,owner,routeCode,sectionCode,start,end,status:'conflict',sectionId:null,routeId:null,changes:[],values:null,expected:null,reason:null};
  const reject=reason=>{row.status='conflict';row.reason=reason;return row;};
  let state;
  if(src.errors?.length||!route||!section||!name||start===null||end===null||start>=end)
   state=reject('รหัสสาย รหัสตอน หรือช่วง กม. ใน CSV ไม่ถูกต้อง');
  else{
   const list=idx.get(route)??[];list.push(row);idx.set(route,list);
   const r=byRoute.get(route)??[];
   if(r.length>1||r.length===1&&!r[0].id) state=reject('ทะเบียนเดิมมีสายทางตรงกันไม่เพียงหนึ่งรหัส');
   else if(r.length===1&&pnClosed(r[0])) {row.status='protected';row.reason='สายทางเดิมถูกปิดใช้งาน';state=row;}
   else {
    row.routeId=r[0]?.id??null;
    const oldSections=sections.get(row.routeId)??[];
    const intersects=oldSections.filter(s=>s.lo===null||s.hi===null||s.code===null||(s.lo<end&&start<s.hi));
    const exact=intersects.find(s=>s.code===section&&s.lo===start&&s.hi===end);
    if(intersects.length>1||intersects.length===1&&!exact||exact&&!exact.record.id)
     state=reject('ช่วง กม. ทับกับทะเบียนเดิมหรือจับคู่ตอนเดิมไม่ได้');
    else if(exact&&pnClosed(exact.record)){row.sectionId=exact.record.id;row.status='protected';row.reason='ตอนควบคุมเดิมถูกปิดใช้งาน';state=row;}
    else {
     const old=exact?.record;
     row.sectionId=old?.id??null;
     const propose={section_name:[name]};
     // Existing Roadnet merge stores the readable district/depot label in these legacy columns.
     // If the existing row uses the numeric source code and both code/name were supplied, keep its representation.
     const district=[pnNonblank(src.district_name),pnNonblank(src.district_code)].filter(Boolean);
     const depot=[pnNonblank(src.depot_name),pnNonblank(src.depot_code)].filter(Boolean);
     if(district.length)propose.district_code=district;
     if(depot.length)propose.subdistrict_code=depot;
     if(pnNonblank(src.proclaim_date)){
      if(!pnIsoDate(src.proclaim_date))state=reject('วันที่ประกาศใน CSV ไม่ใช่วันที่จริง');
      else propose.valid_from=[src.proclaim_date];
     }
     if(!state){
      const changes=[],values={},expected={};
      for(const [field,alias,label] of fields){
       const choices=propose[field];
       if(!choices)continue;
       const [known,oldValue]=old?pnOld(old,field,alias):[true,null];
       if(!known){state=reject('ไม่ได้โหลดค่าเดิมของ '+label);break;}
       const previous=pnCmpText(field,oldValue);
       if(choices.some(v=>pnCmpText(field,v)===previous||
          (['district_code','subdistrict_code'].includes(field)&&pnCode(v)!==null&&pnCode(v)===pnCode(previous)))) continue;
       const next=(['district_code','subdistrict_code'].includes(field)&&pnCode(previous)!==null
            ? (choices.find(v=>pnCode(v)!==null)??choices[0]) : choices[0]);
       changes.push({field,label,oldValue:oldValue??null,newValue:next});
       values[field]=next;
       if(old)expected[field]=oldValue??null;
      }
      if(!state){
       row.status=old?(changes.length?'changed':'unchanged'):'added';
       row.changes=changes;
       row.values=old?values:{section_code:sectionCode,km_start_m:start,km_end_m:end,...values};
       row.expected=old?expected:null;
       state=row;
       if(!r.length&&!routeAdds.has(route))
        routeAdds.set(route,{network_owner_code:owner,route_code:routeCode,official_name:'ทางหลวงแผ่นดินหมายเลข '+routeCode});
      }
     }
    }
   }
  }
  plans.push(state);
 }
 // Any overlaps in a CSV route, including duplicate identical rows, block the affected rows; adjacent windows are valid.
 for(const list of idx.values()){
  list.sort((a,b)=>a.start-b.start||a.end-b.end);
  let far=null;
  for(const row of list){
   if(far&&row.start<far.end){
    for(const p of [far,row]){p.status='conflict';p.reason='ช่วง กม. ในไฟล์ซ้ำหรือทับกัน';p.changes=[];p.values=null;p.expected=null;}
   }
   if(!far||row.end>far.end)far=row;
  }
 }
 const counts={added:0,changed:0,unchanged:0,protected:0,conflict:0};
 for(const row of plans)counts[row.status]++;
 const canApply=!errors.length&&!counts.conflict&&counts.added+counts.changed>0;
 const newRoutes=[...routeAdds.entries()].filter(([code])=>plans.some(p=>p.status==='added'&&!p.routeId&&pnCode(p.routeCode)===code)).map(([,r])=>r);
 return {rows:plans,newRoutes,counts,errors,canApply};
}

// Diff canonical PN Weekly Phase 2 segment CSV input. No I/O.
const PROFILES={
 pavement:{fields:['surface_type','width_m','geometry'],required:['surface_type'],numeric:['width_m']},
 row:{fields:['row_width_left_m','row_width_right_m','legal_reference','geometry'],required:[],numeric:['row_width_left_m','row_width_right_m']}
};
const own=(o,k)=>Object.hasOwn(o,k);
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validInt=(v,max)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=max
 ||typeof v==='string'&&/^\d{1,10}$/.test(v)&&Number(v)<=max;
const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
function identity(kind,r) {
 if(!isObject(r)||typeof r.section_id!=='string'||!r.section_id.trim()||r.section_id.trim()!==r.section_id||
  !validInt(r.km_start_m,2147483647)||!validInt(r.km_end_m,2147483647)||Number(r.km_end_m)<=Number(r.km_start_m)||
  !['both','left','right'].includes(r.side))throw Error('invalid_identity');
 const n={section_id:r.section_id,km_start_m:Number(r.km_start_m),km_end_m:Number(r.km_end_m),side:r.side};
 if(kind==='pavement'){
  if(!validInt(r.survey_year,2700)||Number(r.survey_year)<1900||typeof r.lane!=='string'||!r.lane.trim()||r.lane.trim()!==r.lane) throw Error('invalid_pavement_scope');
  n.survey_year=Number(r.survey_year);n.lane=r.lane;
 }
 return n;
}
const key=i=>JSON.stringify([i.section_id,i.survey_year??null,i.side,i.lane??null,i.km_start_m,i.km_end_m]);
const group=i=>JSON.stringify([i.section_id,i.survey_year??null]);
const intersects=(a,b)=>a.km_start_m<b.km_end_m&&b.km_start_m<a.km_end_m&&
 (a.side===b.side||a.side==='both'||b.side==='both')&&
 (a.lane===b.lane||a.lane==='all'||b.lane==='all');
function fieldValue(profile, field, value, source) {
 if(value===null){
  if(profile.required.includes(field))throw Error('required_field:'+field);
  return null;
 }
 if(profile.numeric.includes(field)){
  if(typeof value!=='number'&&typeof value!=='string')throw Error('bad_numeric:'+field);
  const m=/^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(String(value));
  if(!m)throw Error('bad_numeric:'+field);
  const cents=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'));
  if(field==='width_m'&&cents===0)throw Error('bad_numeric:'+field);
  return cents/100;
 }
 if(field==='geometry'){
  if(!isObject(value)||!['LineString','MultiLineString'].includes(value.type)||!Array.isArray(value.coordinates))throw Error('bad_geometry');
  return structuredClone(value);
 }
 if(typeof value!=='string'||value.length>4000||value.includes(String.fromCharCode(0)))throw Error('bad_text:'+field);
 if(!value.trim()&&source==='csv')throw Error('ambiguous_blank:'+field);
 if(profile.required.includes(field)&&!value.trim())throw Error('required_field:'+field);
 return value;
}
/**
 * Existing rows must be complete canonical snapshots of requested active scope.
 * Incoming rows: {row_no,normalized,providedFields?}; optional blanks are missing by
 * default, not clears. Explicit null in providedFields means clear. Use the actual
 * mapped CSV cells to build providedFields: normalized null is sometimes synthesized.
 * Without providedFields, own non-null/non-blank normalized fields are present.
 * Payload carries every field consumed by the legacy exact updater to preserve absent values.
 */
function diffPhase2Csv(kind,incoming,existing) {
 const profile=PROFILES[kind];
 if(!profile||!Array.isArray(incoming)||!Array.isArray(existing)||incoming.length>1000)throw Error('invalid_diff_input');
 const old=new Map(),byGroup=new Map(),seenGroups=new Map();
 const errors=[],rows=[];
 const add=(m,k,v)=>{const group=m.get(k);if(group)group.push(v);else m.set(k,[v]);};
 for(const r of existing){
  if(r?.is_active===false)continue;
  try{
   const id=identity(kind,r);
   if(typeof r.id!=='string'||!r.id)throw Error('missing_snapshot_id');
   const saved={id, record:r};
   add(old,key(id),saved);add(byGroup,group(id),saved);
  }catch(err){errors.push({code:'invalid_existing',detail:err.message});}
 }
 for(const [idx,r] of incoming.entries()){
  const rowNo=r?.row_no??r?.sourceIndex??idx+1;
  try{
   if(r?.errors?.length||r?.warnings?.length)throw Error('invalid_source_row');
   const n=r?.normalized??r,id=identity(kind,n);
   const inputMatches=seenGroups.get(group(id))??[];
   if(inputMatches.some(saved=>intersects(saved,id)))throw Error('incoming_overlap_or_duplicate');
   add(seenGroups,group(id),id);
   const exact=old.get(key(id))??[];
   if(exact.length>1)throw Error('multiple_existing_matches');
   const overlaps=(byGroup.get(group(id))??[]).filter(o=>key(id)!==key(o.id)&&intersects(id,o.id));
   if(overlaps.length)throw Error('existing_nonexact_overlap');
   const hasExplicit=r&&own(r,'providedFields');
   const supplied=hasExplicit?r.providedFields:profile.fields.filter(f=>own(n,f)&&n[f]!==null&&(typeof n[f]!=='string'||n[f].trim()));
   if(!Array.isArray(supplied)||new Set(supplied).size!==supplied.length||supplied.some(f=>!profile.fields.includes(f)||!own(n,f)))throw Error('invalid_provided_fields');
   const current=exact[0]?.record??null;
   const values={},original={},changes=[];
   for(const field of profile.fields){
    if(current){
     if(!own(current,field))throw Error('incomplete_snapshot:'+field);
     original[field]=fieldValue(profile,field,current[field],'database');
    }
    if(supplied.includes(field)) values[field]=fieldValue(profile,field,n[field],'csv');
    else if(current) values[field]=original[field];
    else if(profile.required.includes(field)) throw Error('required_field:'+field);
    else values[field]=null;
    if(current?stable(original[field])!==stable(values[field]):values[field]!==null){
     changes.push({field,old:current?original[field]:null,new:values[field]});
    }
   }
   if(kind==='row'&&(values.row_width_left_m===null&&values.row_width_right_m===null))throw Error('missing_row_width');
   rows.push({row_no:rowNo,status:current?(changes.length?'changed':'equal'):'new',identity:id,changes,
    expected:current?{id:current.id,fields:original,updated_at:current.updated_at??null,geometry_revision:current.geometry_revision??null}:null,
    normalized:{...id,...values}});
  }catch(err){errors.push({row_no:rowNo,code:err.message});}
 }
 const counts={equal:0,new:0,changed:0,blocked:errors.length};
 for(const r of rows)counts[r.status]++;
 return {rows,errors,counts,actionable:errors.length?[]:rows.filter(r=>r.status!=='equal')};
}
// Browser-side review state only. The writer still has to recheck authorization
// and apply the exact reviewed changes transactionally in the database.
function mapCsvDiffForReview(target, result) {
 const phase1=target==='registry';
 const stateMap={added:'new',new:'new',changed:'changed',unchanged:'unchanged',protected:'conflict',conflict:'conflict'};
 const rows=Array.isArray(result?.rows) ? result.rows.map(record=>{
  const id=record.identity??{};
  const label=record.label??(phase1
   ? ['ทล.',id.routeCode??id.route_code??id.route,'ตอน',id.sectionCode??id.section_code??id.section].filter(x=>x!=null).join(' ')
   : `แถว ${record.row_no??'–'}`);
  const status=stateMap[record.status];
  if(!status)throw Error('สถานะผลตรวจไม่ถูกต้อง');
  return {status,label,reason:record.reason??record.error,summary:record.summary,changes:(record.changes??[]).map(d=>({
   field:d.field,label:d.label,before:Object.hasOwn(d,'oldValue')?d.oldValue:d.old,after:Object.hasOwn(d,'newValue')?d.newValue:d.new,
  }))};
 }) : [];
 const seen=new Set(rows.filter(r=>r.status==='conflict').map(r=>String(r.reason)));
 for(const error of result?.errors??[]) {
  const reason=typeof error==='string'?error:error.message??error.reason??String(error.code??'ข้อมูลขัดกัน');
  if(!seen.has(reason)){rows.push({status:'conflict',label:'ไฟล์ CSV',reason});seen.add(reason);}
 }
 return rows;
}
function makeCsvReviewSession({ getReview, commitReview }) {
 let current=null,seq=0;
 async function loadReview(request, refresh=false){
  current=null;
  const ticket=++seq;
  const frozenRequest=structuredClone(request);
  const next=await getReview(structuredClone(frozenRequest));
  if(ticket!==seq)return null;
  if(!next||!Array.isArray(next.rows))throw Error('ไม่พบผลตรวจไฟล์');
  const locked=structuredClone(next);
  current={id:ticket,data:locked,request:frozenRequest,submitting:false};
  return { id:ticket, review:structuredClone(locked), showUpdatedPopup:refresh,
   canConfirm:typeof commitReview==='function'&&typeof locked.reviewToken==='string'&&locked.reviewToken.length>0&&
    !locked.rows.some(r=>r.status==='conflict')&&locked.rows.some(r=>r.status==='new'||r.status==='changed') };
 }
 return {
  clear(){seq++;current=null;},
  preview(request){return loadReview(request);},
  async confirm(id){
   const x=current;
   if(!x||x.id!==id||x.submitting||typeof commitReview!=='function'||!x.data.reviewToken||
    x.data.rows.some(r=>r.status==='conflict')||!x.data.rows.some(r=>r.status==='new'||r.status==='changed'))
    throw Error('กรุณาตรวจไฟล์ล่าสุดก่อนยืนยัน');
   x.submitting=true;
   try{
    // Stale is a structured result from the trusted writer, never an arbitrary error.
    const reply=await commitReview({reviewToken:x.data.reviewToken});
    if(reply?.status==='stale'){
     // Keep the selected CSV, show fresh values, and let the owner decide.
     // Never resubmit or reopen an obsolete popup after clear/new file.
     if(current!==x)return null;
     const preview=await loadReview(x.request,true);
     if(!preview)return null;
     return {status:'needs_confirmation',...preview};
    }
    return reply;
   }finally{
    if(current===x){current=null;seq++;}
   }
  }
 };
}
// A PN Weekly invite is an explicit, expiring credential, not a public API key.
const tokenSyntax=/^[A-Za-z0-9_-]{43}$/;
const sha=async secret=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))),v=>v.toString(16).padStart(2,'0')).join('');
function createPnOwnerAuthorizer({projectRef,lookupActiveInvite}){
 if(typeof lookupActiveInvite!=='function'||!projectRef)throw Error('missing_invite_store');
 return async request=>{
  const raw=request.headers.get('authorization')??'';
  const m=/^Bearer ([A-Za-z0-9_-]+)$/.exec(raw);
  if(!m||!tokenSyntax.test(m[1]))return null;
  const invite=await lookupActiveInvite(await sha(m[1]),projectRef);
  if(invite?.projectRef!==projectRef||typeof invite.id!=='string'||invite.id.length<8||
    invite.permission!=='roadnet:import'||!Number.isFinite(invite.expiresMs)||invite.expiresMs<=Date.now()||invite.revoked)return null;
  return {id:invite.id,projectRef,permission:invite.permission};
 };
}
function takePnOwnerInvite(location,history){
 const m=/^#pn-import=([A-Za-z0-9_-]{43})$/.exec(location.hash??'');
 if(!m)return null;
 history.replaceState(history.state,'',location.pathname+location.search);
 return m[1];
}
function withPnIntakeCors({origin,intake}){
 return async request=>{
  const authorizedOrigin=request.headers.get('origin')===origin;
  const u=new URL(request.url);
  const intakePath=['/roadnet/csv/review','/roadnet/csv/confirm'].includes(u.pathname);
  if(request.method==='OPTIONS'){
   if(!intakePath||!authorizedOrigin||request.headers.get('access-control-request-method')!=='POST')return new Response(null,{status:403});
   return new Response(null,{status:204,headers:{'access-control-allow-origin':origin,
    'access-control-allow-methods':'POST','access-control-allow-headers':'authorization, content-type',
    'access-control-max-age':'300','vary':'Origin'}});
  }
  const reply=await intake(request);
  if(authorizedOrigin&&intakePath){
   reply.headers.set('access-control-allow-origin',origin);reply.headers.append('vary','Origin');
  }
  return reply;
 };
}
// Production must bind an independently authorized PN-only owner transport and a
// transactional store. This module does not create grants or establish identity.
const tableKinds=new Set(['registry','pavement','row']);
const deny=(status,code)=>new Response(JSON.stringify({code}),{
 status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
});
function json(value){
 return new Response(JSON.stringify(value),{
  headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}
 });
}
async function readBody(request,maxBytes){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw Error('bad_content_type');
 const hinted=request.headers.get('content-length');
 if(hinted!==null&&(!/^\d+$/.test(hinted)||Number(hinted)>maxBytes))throw Error('body_limit');
 const reader=request.body?.getReader();
 if(!reader)throw Error('empty_body');
 try{
  const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  while(true){const part=await reader.read();if(part.done)break;
   bytes+=part.value.byteLength;if(bytes>maxBytes){await reader.cancel();throw Error('body_limit');}
   text+=decoder.decode(part.value,{stream:true});
  }
  const value=JSON.parse(text+decoder.decode());
  if(!value||Array.isArray(value)||typeof value!=='object')throw Error('bad_payload');
  return value;
 }finally{reader.releaseLock();}
}
function createOwnerCsvIntake({ origin, projectRef, authorizeOwner, buildReview, planStore, maxBytes=1024*1024 }){
 if(new URL(origin).origin!==origin||!projectRef||typeof authorizeOwner!=='function'||typeof buildReview!=='function'
   ||typeof planStore?.issue!=='function'||typeof planStore?.consumeAndApply!=='function')throw Error('missing_trusted_binding');
 return async request=>{
  const path=new URL(request.url).pathname;
  if(request.method!=='POST'||!['/roadnet/csv/review','/roadnet/csv/confirm'].includes(path))return deny(404,'not_found');
  if(request.headers.get('origin')!==origin)return deny(403,'not_authorized');
  let actor;
  try{actor=await authorizeOwner(request)}catch{return deny(403,'not_authorized');}
  if(actor?.projectRef!==projectRef||actor?.permission!=='roadnet:import'||typeof actor.id!=='string'||!actor.id)return deny(403,'not_authorized');
  let body;
  try{body=await readBody(request,path.endsWith('/confirm')?1024:maxBytes)}catch(e){return deny(e.message==='body_limit'?413:400,'invalid_request');}
  try{
   if(path.endsWith('/review')){
    if(!tableKinds.has(body.kind)||typeof body.csv!=='string'||!body.csv.trim())return deny(400,'invalid_request');
    // Computed on the trusted server from the uploaded bytes and canonical snapshot.
    const review=await buildReview(actor,body);
    if(!review||!Array.isArray(review.publicRows)||typeof review.actionable!=='boolean')throw Error('invalid_review_contract');
    const token=review.actionable?await planStore.issue({actorId:actor.id,projectRef,confirmedPlan:review.confirmedPlan}):null;
    return json({rows:review.publicRows,reviewToken:token});
   }
   if(Object.keys(body).length!==1||typeof body.reviewToken!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(body.reviewToken))
    return deny(400,'invalid_request');
   // Store must atomically bind one-use token + actor/project to the saved plan
   // and its transactional compare-and-apply. Never accept replacement rows here.
   const result=await planStore.consumeAndApply({actorId:actor.id,projectRef,token:body.reviewToken});
   if(result?.status==='stale')return json({status:'stale'});
   if(result?.status!=='saved'||!Number.isSafeInteger(result.committed)||result.committed<0)return deny(409,'review_not_available');
   return json({status:'saved',committed:result.committed});
  }catch{return deny(503,'intake_unavailable');}
 };
}
// Expects a private database adapter behind the independently authorized owner transport.
const workspace='00000000-0000-0000-0000-000000000001';
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const nonce=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const labels={surface_type:'ชนิดผิวทาง',width_m:'ความกว้าง (ม.)',row_width_left_m:'เขตทางซ้าย (ม.)',row_width_right_m:'เขตทางขวา (ม.)',legal_reference:'เอกสารอ้างอิง',geometry:'แนวเส้น'};
function createPnCsvDbBindings({db,projectRef}){
 if(typeof db?.query!=='function'||!projectRef)throw Error('missing_private_database');
 const fetchDocs=async(sql,params)=>(await db.query(sql,params)).rows.map(x=>x.doc);
 const scoped=given=>{if(given!==projectRef)throw Error('project_mismatch');};
 const parseBlocked=reason=>({publicRows:[{status:'conflict',label:'ไฟล์ CSV',reason}],actionable:false});
 return {
  async buildReview(actor,input){
   scoped(actor.projectRef);
   const fileName=String(input.fileName??'import.csv').split(/[\\/]/).pop().slice(0,160);
   if(!fileName||!input.csv||typeof input.csv!=='string')return parseBlocked('ไม่พบไฟล์ CSV');
   if(input.kind==='registry'){
    const parsed=parseRegistryCsv(input.csv);
    const [routes,sections]=await Promise.all([
     fetchDocs('select to_jsonb(t) doc from public.doh_highway_routes t where workspace_id=$1',[workspace]),
     fetchDocs('select to_jsonb(t) doc from public.doh_highway_control_sections t where workspace_id=$1',[workspace]),
    ]);
    const plan=planPnRegistryCsv(parsed,{routes,sections});
    const publicRows=mapCsvDiffForReview('registry',{...plan,rows:plan.rows.map(r=>({...r,label:`ทล.${r.routeCode} ตอน ${r.sectionCode} · ${r.start}–${r.end} ม.`}))});
    return {publicRows,actionable:plan.canApply,confirmedPlan:{kind:'registry',fileName,fileHash:await hash(input.csv),sectionId:null,
     rows:plan.rows.filter(r=>r.status==='added'||r.status==='changed')}};
   }
   if(!['row','pavement'].includes(input.kind)||typeof input.sectionId!=='string')return parseBlocked('กรุณาเลือกตอนควบคุมในทะเบียน');
   const matches=await fetchDocs('select to_jsonb(s)||jsonb_build_object(\'route_code\',r.route_code) doc from public.doh_highway_control_sections s join public.doh_highway_routes r on r.id=s.route_id and r.workspace_id=s.workspace_id where s.workspace_id=$1 and s.id=$2 and s.is_active and r.is_active and r.network_owner_code=\'DOH\'',[workspace,input.sectionId]);
   if(matches.length!==1)return parseBlocked('ไม่พบตอนควบคุมที่เปิดใช้งาน');
   const section=matches[0],o={defaultSectionId:section.id,defaultRouteCode:section.route_code,defaultSectionCode:section.section_code};
   const year=Number(input.surveyYear);
   if(input.kind==='pavement'&&(!Number.isInteger(year)||year<1900||year>2700))return parseBlocked('กรุณาระบุปีสำรวจ');
   const raw=parseRowCsv(input.csv,undefined,o);
   if(raw.errors.length||!raw.records.length)return parseBlocked('หัวคอลัมน์ CSV ไม่ครบหรือรูปแบบไม่ถูกต้อง');
   const mapped=normalizeImportBatch(raw,{sections:matches,routes:[{id:section.route_id,route_code:section.route_code}],surveyYear:year||2569,defaultSurveyYear:year||2569,defaultSide:'both',...o});
   const fields=input.kind==='row'?['row_width_left_m','row_width_right_m','legal_reference']:['surface_type','width_m'];
   const checked=mapped.map((item,i)=>{
    const src=raw.records[i]?.fields??{},n=item.normalized;
    if(!n||n.section_id!==section.id||(input.kind==='pavement'&&Number(n.survey_year)!==year))return {...item,errors:['scope_mismatch']};
    const supplied=fields.filter(key=>{
     const value=String(src[key]??'').trim();
     return value&&!/^[-–—]$/.test(value);
    });
    const rowTotal=String(src.row_width_m??'').trim();
    if(input.kind==='row'&&rowTotal&&!/^[-–—]$/.test(rowTotal)&&(!supplied.includes('row_width_left_m')||!supplied.includes('row_width_right_m')||
      Math.round(Number(rowTotal)*100)!==Math.round((Number(n.row_width_left_m)+Number(n.row_width_right_m))*100)))return {...item,errors:['width_total_mismatch']};
    return {...item,warnings:(item.warnings??[]).filter(w=>w!=='geometry_missing'),normalized:{...n,lane:src.lane&&String(src.lane).trim()!=='-'?String(src.lane).trim():'all'},providedFields:supplied};
   });
   const table=input.kind==='row'?'doh_highway_row_segments':'doh_highway_pavement_segments';
   const previous=await fetchDocs('select to_jsonb(t) doc from public.'+table+' t where workspace_id=$1 and section_id=$2',[workspace,section.id]);
   const plan=diffPhase2Csv(input.kind,checked,previous);
   const publicRows=mapCsvDiffForReview(input.kind,{...plan,rows:plan.rows.map(r=>({...r,changes:r.changes?.map(d=>({...d,label:labels[d.field]??d.field}))}))});
   const omitted=['lanes_total','lanes_left','lanes_right','median_type','median_width_m','road_type','tambon_name','amphoe_name','province_name'].filter(k=>raw.records.some(r=>{const q=String(r.fields[k]??'').trim();return q&&!/^[-–—]$/.test(q)}));
   // Do not lose values by silently claiming the current production projection supports them.
   if(omitted.length)return parseBlocked('ไฟล์มีคอลัมน์ที่ทะเบียนยังเก็บไม่ได้ เช่น จำนวนช่องจราจร เกาะกลาง หรือพื้นที่');
   return {publicRows,actionable:plan.actionable.length>0,confirmedPlan:{kind:input.kind,sectionId:section.id,fileName,fileHash:await hash(input.csv),rows:plan.actionable}};
  },
  planStore:{
   async issue({actorId,projectRef:given,confirmedPlan:p}){
    scoped(given);if(!Array.isArray(p?.rows)||p.rows.length<1||p.rows.length>500)throw Error('invalid_plan');
    const token=nonce();const digest=await hash(token);
    await db.query("insert into pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at) values($1,$2,$3,$4,$5,$6,$7::jsonb,clock_timestamp()+interval '10 minutes')",
     [digest,actorId,p.kind,p.sectionId,p.fileName,p.fileHash,JSON.stringify(p.rows)]);return token;
   },
   async consumeAndApply({actorId,projectRef:given,token}){
    scoped(given);
    const result=await db.query('select pn_csv_review_draft.confirm($1,$2) result',[await hash(token),actorId]);
    return result.rows[0]?.result;
   }
  }
 };
}
// Supabase service client is endpoint-only, not an open SQL proxy.
function createEdgeCsvHandler({projectRef,origin,rpc}){
 return async request=>{
  const u=new URL(request.url);
  // Supabase can preserve the named function prefix before the subpath.
  const path=u.pathname.replace(/^\/(?:functions\/v1\/)?pn-owner-csv-intake(?=\/)/,'');
  if(!['/roadnet/csv/review','/roadnet/csv/confirm'].includes(path))return new Response(null,{status:404});
  let ownerDigest=null;
  const authorizeOwner=createPnOwnerAuthorizer({projectRef,lookupActiveInvite:async(digest)=>{
   const result=await rpc('pn2_owner_csv_authorize',{p_digest:digest});
   if(result?.projectRef===projectRef)ownerDigest=digest;
   return result;
  }});
  const query=async(sql,args)=>{
   if(!ownerDigest)throw Error('not_authorized');
   if(sql.startsWith('insert into pn_csv_review_draft.review_plan')){
    const [p_review_digest,,p_kind,p_section,p_file_name,p_file_hash,body]=args;
    await rpc('pn2_owner_csv_issue_review',{p_digest:ownerDigest,p_review_digest,p_kind,p_section,p_file_name,p_file_hash,p_payload:JSON.parse(body)});
    return {rows:[]};
   }
   if(sql==='select pn_csv_review_draft.confirm($1,$2) result'){
    const result=await rpc('pn2_owner_csv_apply_review',{p_digest:ownerDigest,p_review_digest:args[0]});
    return {rows:[{result}]};
   }
   let part=null;
   if(sql.includes('doh_highway_control_sections s join public.doh_highway_routes r'))part='chosen_section';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_routes t where'))part='routes';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_control_sections t where'))part='sections';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_row_segments t where'))part='row';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_pavement_segments t where'))part='pavement';
   if(!part)throw Error('unsupported_statement');
   const docs=await rpc('pn2_owner_csv_snapshot',{p_digest:ownerDigest,p_part:part,p_section:args[1]??null});
   if(!Array.isArray(docs))throw Error('invalid_snapshot');
   return {rows:docs.map(doc=>({doc}))};
  };
  const db=createPnCsvDbBindings({db:{query},projectRef});
  const intake=createOwnerCsvIntake({origin,projectRef,authorizeOwner,...db});
  u.pathname=path;u.search='';
  return withPnIntakeCors({origin,intake})(new Request(u,request));
 };
}

{
const projectRef='iiuearxdsbilcpsfzhyp';
const origin='https://dohpattani.github.io';
const endpoint='https://'+projectRef+'.supabase.co';
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const configured=Deno.env.get('SUPABASE_URL')===endpoint&&!!key;
const allowed=new Set(['pn2_owner_csv_authorize','pn2_owner_csv_snapshot','pn2_owner_csv_issue_review','pn2_owner_csv_apply_review']);
const state=configured?createEdgeCsvHandler({projectRef,origin,rpc:async(name,args)=>{
 if(!allowed.has(name))throw Error('not_an_intake_command');
 const response=await fetch(endpoint+'/rest/v1/rpc/'+name,{method:'POST',
  headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(args),
  signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok)throw Error('intake_database_unavailable');
 const result=await response.text();
 return result.length?JSON.parse(result):null;
}}):null;
Deno.serve(req=>state?state(req):new Response('Unavailable',{status:503,headers:{'cache-control':'no-store'}}));

}
