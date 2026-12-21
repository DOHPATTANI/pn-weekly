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
