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
 const sRaw = _hwiFold(rawSide);
 const dRaw = _hwiFold(rawDirection);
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
  section_code: Object.freeze({ required: true, aliases: Object.freeze(['section_code', 'sectioncode', 'control_section', 'cs_code', 'section', 'ตอนควบคุม', 'รหัสตอนควบคุม', 'รหัสตอน', 'ตอน']) }),
  km_start: Object.freeze({ required: true, aliases: Object.freeze(['km_start', 'kmstart', 'km_start_m', 'start_km', 'from_km', 'กม.เริ่มต้น', 'กมเริ่มต้น', 'กม.เริ่ม', 'เริ่ม']) }),
  km_end: Object.freeze({ required: true, aliases: Object.freeze(['km_end', 'kmend', 'km_end_m', 'end_km', 'to_km', 'กม.สิ้นสุด', 'กมสิ้นสุด', 'กม.สิ้น', 'สิ้นสุด']) }),
  survey_year: Object.freeze({ required: false, aliases: Object.freeze(['survey_year', 'surveyyear', 'year', 'ปีสำรวจ', 'ปีที่สำรวจ', 'ปีงบประมาณ', 'ปี']) }),
  side: Object.freeze({ required: false, aliases: Object.freeze(['side', 'ฝั่ง', 'ด้าน', 'ฝั่งทาง']) }),
  direction: Object.freeze({ required: false, aliases: Object.freeze(['direction', 'dir', 'ทิศทาง']) }),
  lane: Object.freeze({ required: false, aliases: Object.freeze(['lane', 'lane_no', 'ช่องจราจร']) }),
  surface_type: Object.freeze({ required: false, aliases: Object.freeze(['surface_type', 'surface', 'pavement_type', 'ประเภทผิวทาง', 'ผิวทาง', 'ชนิดผิวทาง', 'ผิว']) }),
  width_m: Object.freeze({ required: false, aliases: Object.freeze(['width_m', 'width', 'ความกว้าง']) }),
  row_width_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_m', 'row_width', 'row', 'เขตทาง', 'ความกว้างเขตทาง']) }),
  row_width_left_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_left_m', 'row_width_left', 'left_row_width', 'width_left_m', 'เขตทางซ้าย', 'ความกว้างเขตทางซ้าย']) }),
  row_width_right_m: Object.freeze({ required: false, aliases: Object.freeze(['row_width_right_m', 'row_width_right', 'right_row_width', 'width_right_m', 'เขตทางขวา', 'ความกว้างเขตทางขวา']) }),
  legal_reference: Object.freeze({ required: false, aliases: Object.freeze(['legal_reference', 'legal_ref', 'decree', 'law_ref', 'อ้างอิงกฎหมาย', 'เอกสารสิทธิ์', 'พรฎ', 'ประกาศ']) }),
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

/** Resolve canonical fields -> source column names against available headers.
 * Never silently guesses when required fields are unmapped or ambiguous.
 * @param {string[]} headers Source column/tag names.
 * @param {object} [mapping] Optional import mapping override.
 * @returns {{ columns: Object<string,string>, errors: string[], warnings: string[] }} Resolved mapping.
 */
export function resolveImportColumns(headers, mapping) {
 const validation = validateImportMapping(mapping);
 const m = validation.mapping;
 const folded = (headers || []).map(h => ({ raw: h, f: _hwiFold(h) }));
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
  if (unique.length > 1) errors.push(`ambiguous_mapping:${key}:${unique.join('|')}`);
  else if (unique.length === 1) columns[key] = unique[0];
  else if (def.required) errors.push(`missing_required_field:${key}`);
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
export function tokenizeCsv(text, delimiter) {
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
 * @returns {{ format: 'csv', delimiter: string, headers: string[], columns: object, records: object[], errors: string[], warnings: string[] }}
 */
export function parseRowCsv(text, mapping) {
 const validation = validateImportMapping(mapping);
 const m = validation.mapping;
 const explicitDelimiter = mapping && typeof mapping.delimiter === 'string' && [',', ';', '\t'].includes(mapping.delimiter)
  ? mapping.delimiter
  : undefined;
 const { delimiter, rows, unterminatedQuote } = tokenizeCsv(text, explicitDelimiter);
 const errors = [...validation.errors];
 const warnings = [];
 if (unterminatedQuote) errors.push('unterminated_quote');
 if (!rows.length) {
  return { format: 'csv', delimiter, headers: [], columns: {}, records: [], errors: [...errors, 'empty_file'], warnings };
 }
 const headers = rows[0].map(h => _hwiNorm(h));
 const res = resolveImportColumns(headers, m);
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

/** Normalize one parsed record against the control section registry without mutating inputs.
 * @param {object} record Record from parseRowCsv or parsePavementGml.
 * @param {object} [context] Registry context: { sections, routes?, surveyYear?, defaultSide? }.
 * @returns {{ normalized: object|null, errors: string[], warnings: string[] }} Normalization outcome.
 */
export function normalizeImportRow(record, context = {}) {
 const f = (record && record.fields) || {};
 const errors = [...((record && record.geometryErrors) || [])];
 const warnings = [...((record && record.geometryWarnings) || [])];
 const routeCode = _hwiNorm(f.route_code);
 const sectionCode = _hwiNorm(f.section_code);
 if (!routeCode) errors.push('route_code_blank');
 if (!sectionCode) errors.push('section_code_blank');

 const kmStartRaw = _hwiNorm(f.km_start);
 const kmEndRaw = _hwiNorm(f.km_end);
 const kmStart = _hwiParseKm(kmStartRaw);
 const kmEnd = _hwiParseKm(kmEndRaw);
 if (!kmStartRaw) errors.push('km_start_blank'); else if (kmStart === null) errors.push('km_start_invalid');
 if (!kmEndRaw) errors.push('km_end_blank'); else if (kmEnd === null) errors.push('km_end_invalid');
 if (kmStart !== null && kmEnd !== null && kmEnd <= kmStart) errors.push('km_range_invalid');

 let sectionId = null;
 let matchedSection = null;
 if (routeCode && sectionCode) {
  const routes = Array.isArray(context.routes) ? context.routes : [];
  const routeById = new Map(routes.filter(Boolean).map(r => [r.id, r.route_code ?? r.routeCode ?? '']));
  const sections = Array.isArray(context.sections) ? context.sections : [];
  const allHits = sections.filter(s => {
   if (!s) return false;
   const sRoute = s.route_code ?? s.routeCode ?? routeById.get(s.route_id ?? s.routeId) ?? '';
   const sSection = s.section_code ?? s.sectionCode ?? '';
   return _hwiCodeEq(sRoute, routeCode) && _hwiCodeEq(sSection, sectionCode);
  });
  const activeHits = allHits.filter(s => (s.is_active ?? s.isActive ?? true) !== false);
  if (activeHits.length === 1) {
   matchedSection = activeHits[0];
   sectionId = matchedSection.id ?? null;
  } else if (activeHits.length > 1) {
   errors.push('section_ambiguous');
  } else if (allHits.length > 0) {
   errors.push('section_inactive');
  } else {
   errors.push('section_unmatched');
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
 } else if (_hwiNorm(f.geometry)) {
  const v = validateImportGeometry(f.geometry);
  errors.push(...v.errors);
  geometry = v.geometry;
 } else if ([f.start_lat, f.start_lon, f.end_lat, f.end_lon].every(x => _hwiNorm(x) !== '')) {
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
  const t = _hwiNorm(v);
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
 };
 const width = nonNegNum(f.width_m);
 const rowWidth = nonNegNum(f.row_width_m);
 const rowWidthLeft = nonNegNum(f.row_width_left_m);
 const rowWidthRight = nonNegNum(f.row_width_right_m);
 if (Number.isNaN(width)) errors.push('width_invalid');
 if (Number.isNaN(rowWidth)) errors.push('row_width_invalid');
 if (Number.isNaN(rowWidthLeft)) errors.push('row_width_left_invalid');
 if (Number.isNaN(rowWidthRight)) errors.push('row_width_right_invalid');

 const sideRes = _hwiNormalizeSide(f.side, f.direction, context.defaultSide || 'both');
 if (sideRes.invalid) errors.push('side_invalid');

 let surveyYear = null;
 const rawYear = _hwiNorm(f.survey_year);
 if (rawYear) {
  const y = Number(rawYear);
  if (!Number.isInteger(y) || y < 1900 || y > 2700) errors.push('survey_year_invalid');
  else surveyYear = y;
 } else if (context.surveyYear !== undefined && context.surveyYear !== null && context.surveyYear !== '') {
  const y = Number(context.surveyYear);
  if (Number.isInteger(y) && y >= 1900 && y <= 2700) surveyYear = y;
 }

 const resolvedRowLeft = rowWidthLeft !== null
  ? rowWidthLeft
  : (rowWidthRight === null && rowWidth !== null && sideRes.value === 'left' ? rowWidth : null);
 const resolvedRowRight = rowWidthRight !== null
  ? rowWidthRight
  : (rowWidthLeft === null && rowWidth !== null && sideRes.value === 'right' ? rowWidth : null);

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
   direction: _hwiNorm(f.direction) || null,
   lane: _hwiNorm(f.lane) || null,
   surface_type: _hwiNorm(f.surface_type) || null,
   width_m: width,
   row_width_m: rowWidth,
   row_width_left_m: resolvedRowLeft,
   row_width_right_m: resolvedRowRight,
   legal_reference: _hwiNorm(f.legal_reference) || null,
   name: _hwiNorm(f.name) || null,
   geometry
  },
  errors,
  warnings
 };
}

/** Normalize all parsed records and detect intra-batch duplicates (same section, year, side, direction, lane, KM range).
 * @param {object} parsed Output of parseRowCsv or parsePavementGml.
 * @param {object} [context] Registry context: { sections, routes?, surveyYear?, defaultSide? }.
 * @returns {Array<{ sourceIndex: number, raw: object, normalized: object|null, errors: string[], warnings: string[] }>}
 */
export function normalizeImportBatch(parsed, context = {}) {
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
export function buildSegmentsCsv(rows) {
 const lines = [SEGMENT_EXPORT_COLUMNS.join(',')];
 for (const r of rows || []) {
  const rec = _hwiRowToExportRecord(r);
  lines.push(SEGMENT_EXPORT_COLUMNS.map(c => _hwiCsvCell(rec[c])).join(','));
 }
 return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/** Build a GeoJSON FeatureCollection from segment rows (rows without geometry get geometry: null).
 * @param {Array<object>} rows Normalized or DB segment rows.
 * @returns {{ type: 'FeatureCollection', features: Array<object> }} GeoJSON FeatureCollection.
 */
export function buildSegmentsGeoJson(rows) {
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
