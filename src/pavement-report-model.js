// Pavement report shared model for XLSX workbooks and A4 landscape preview/image renderers.
// Pure functions only — no DOM, no storage, no network calls.

/** Ordered 11 surface columns corresponding to Excel columns H..R (2-lane equivalent km). */
export const PAVEMENT_SURFACE_COLUMNS = [
 { key: 'conc', col: 'H', label: 'Conc.', headerTop: 'Conc.', headerBottom: '', asphaltic: false },
 { key: 'ac', col: 'I', label: 'AC.', headerTop: 'AC.', headerBottom: '', asphaltic: true },
 { key: 'mod_ac', col: 'J', label: 'Mod. AC.', headerTop: 'Mod.  AC.', headerBottom: '', asphaltic: true },
 { key: 'cold_mix', col: 'K', label: 'Cold Mix', headerTop: 'Cold  Mix', headerBottom: '', asphaltic: true },
 { key: 'micro_seal', col: 'L', label: 'Micro Seal', headerTop: 'Micro  Seal', headerBottom: '', asphaltic: true },
 { key: 'slurry_seal', col: 'M', label: 'Slurry Seal', headerTop: 'Slurry  Seal', headerBottom: '', asphaltic: true },
 { key: 'cape_seal', col: 'N', label: 'Cape Seal', headerTop: 'Cape  Seal', headerBottom: '', asphaltic: true },
 { key: 'dst', col: 'O', label: 'D.S.T.', headerTop: 'D.S.T.', headerBottom: '', asphaltic: true },
 { key: 'sst', col: 'P', label: 'S.S.T.', headerTop: 'S.S.T.', headerBottom: '', asphaltic: true },
 { key: 'pm', col: 'Q', label: 'P.M.', headerTop: 'P.M.', headerBottom: '', asphaltic: true },
 { key: 'unstd_pm', col: 'R', label: 'Un.Std. P.M.', headerTop: 'Un.Std.', headerBottom: 'P.M.', asphaltic: true }
];

/** Extra surface column T (S.A.) shown alongside H..R, excluded from asphalt total (S) and U total. */
export const PAVEMENT_SA_COLUMN = { key: 'sa', col: 'T', label: 'S.A.' };

/** Exact 18 headers for the Roadnet pavement report (columns A..R). */
export const PAVEMENT_ROADNET_HEADERS = [
 'เริ่ม',
 'สิ้นสุด',
 'ระยะทาง (กม.)',
 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
 'ช่อง',
 'ช่องซ้าย',
 'ช่องขวา',
 'ประเภทฉนวนกั้นกลาง',
 'ความกว้างฉนวนกั้นกลาง',
 'Eq',
 'ภารกิจ',
 'ประเภททาง',
 'ลักษณะทาง',
 'ผิว',
 'ตำบล',
 'อำเภอ',
 'จังหวัด',
 'หมายเหตุ'
];

/** Shared editable width-group labels used by both report settings UI and renderers/workbooks. */
export const PAVEMENT_REPORT_WIDTH_LABELS = {
 general: [
  'ทางหลวง',
  'ตอนควบคุม',
  'ชื่อตอน',
  'เริ่ม–สิ้นสุด กม.',
  'ระยะทางจริง',
  'จำนวนช่อง',
  'ชนิดผิวทาง (H–T)',
  'รวมเทียบ 2 ช่อง',
  'หมายเหตุ'
 ],
 roadnet: [
  'เริ่ม–สิ้นสุด',
  'ระยะทาง/2ช่อง',
  'ช่องจราจร',
  'เกาะกลาง',
  'Eq/ภารกิจ',
  'ประเภท/ลักษณะ',
  'ผิวทาง',
  'พื้นที่ (ต./อ./จ.)',
  'หมายเหตุ'
 ]
};

export const PAVEMENT_GENERAL_WIDTH_LABELS = PAVEMENT_REPORT_WIDTH_LABELS.general;
export const PAVEMENT_ROADNET_WIDTH_LABELS = PAVEMENT_REPORT_WIDTH_LABELS.roadnet;

/** Zero-based column index mapping for each editable width group (22 general cols, 18 roadnet cols). */
export const PAVEMENT_COLUMN_WIDTH_GROUPS = {
 general: [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]],
 roadnet: [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]]
};

const pavSurfaceAliasMap = new Map([
 ['conc', 0], ['concrete', 0], ['con', 0], ['pcc', 0], ['rcp', 0], ['คอนกรีต', 0], ['ผิวคอนกรีต', 0],
 ['ac', 1], ['asphalt', 1], ['asphaltconcrete', 1], ['แอสฟัลต์', 1], ['แอสฟัลต์คอนกรีต', 1],
 ['modac', 2], ['modifiedac', 2], ['modifiedasphalt', 2], ['pma', 2], ['polymermodifiedasphalt', 2],
 ['coldmix', 3], ['cm', 3],
 ['microseal', 4], ['microsurfacing', 4], ['ms', 4],
 ['slurryseal', 5], ['ss', 5],
 ['capeseal', 6], ['cs', 6],
 ['dst', 7], ['doublesurfacetreatment', 7],
 ['sst', 8], ['singlesurfacetreatment', 8],
 ['pm', 9], ['penetrationmacadam', 9],
 ['unstdpm', 10], ['unstandardpm', 10], ['unstd', 10],
 ['sa', -1], ['surfaceapplication', -1], ['soilaggregate', -1]
]);

const pavRound3 = n => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
const pavFiniteNonNeg = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const pavStationPattern = /^\d+\+\d{3}(?:\.\d{1,2})?$/;
const pavFileUnsafePattern = /[\\/:*?"<>|\u0000-\u001f]/g;
const pavSheetUnsafePattern = /[\\/?*\[\]:\u0000-\u001f]/g;

const pavCleanText = v => {
 if (v == null) return '';
 return String(v).trim();
};
const pavDashIfEmpty = v => {
 const s = pavCleanText(v);
 return s === '' ? '-' : s;
};
const pavStripDepotPrefix = v => pavCleanText(v).replace(/^หมวดทางหลวง\s*/, '').trim();
const pavSafeFilePart = v => pavCleanText(v).replace(pavFileUnsafePattern, '_');

const pavValidScale = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;

/**
 * Expand grouped (9) or per-column (22/18) scale ratios into a full per-column array clamped to valid range.
 * @param {'general'|'roadnet'} kind
 * @param {number[]|undefined} columnScale
 * @returns {number[]}
 */
export function expandPavementColumnScale(kind, columnScale) {
 const groups = PAVEMENT_COLUMN_WIDTH_GROUPS[kind];
 const colCount = kind === 'general' ? 22 : 18;
 const ones = Array(colCount).fill(1);
 if (!Array.isArray(columnScale) || !groups) return ones;
 if (columnScale.length === colCount && columnScale.every(pavValidScale)) {
  return columnScale.slice();
 }
 if (columnScale.length === groups.length && columnScale.every(pavValidScale)) {
  const out = ones.slice();
  groups.forEach((indices, gi) => {
   for (const ci of indices) out[ci] = columnScale[gi];
  });
  return out;
 }
 return ones;
}

const pavOptionalNumber = v => {
 if (v == null || v === '' || v === '-') return null;
 const n = Number(v);
 return Number.isFinite(n) && n >= 0 ? n : null;
};

const pavRequiredStation = (value, formatStation) => {
 if (!pavFiniteNonNeg(value)) throw new Error('ข้อมูลหลักกิโลเมตรบัญชีผิวทางไม่สมบูรณ์');
 const label = formatStation(value);
 if (!pavStationPattern.test(label)) throw new Error('ข้อมูลหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
 return label;
};

const pavNormalizeSurfaceToken = raw => pavCleanText(raw).toLowerCase().replace(/[\s._-]+/g, '');

const pavMatchSurfaceColumn = raw => {
 const token = pavNormalizeSurfaceToken(raw);
 if (!token) return { colIndex: 10, meta: PAVEMENT_SURFACE_COLUMNS[10], isSa: false, unknown: true, raw: '' };
 if (pavSurfaceAliasMap.has(token)) {
  const idx = pavSurfaceAliasMap.get(token);
  if (idx === -1) return { colIndex: -1, meta: PAVEMENT_SA_COLUMN, isSa: true, unknown: false, raw: pavCleanText(raw) };
  return { colIndex: idx, meta: PAVEMENT_SURFACE_COLUMNS[idx], isSa: false, unknown: false, raw: pavCleanText(raw) };
 }
 // Fallback to Un.Std. P.M. (R) so distance is never silently dropped.
 return { colIndex: 10, meta: PAVEMENT_SURFACE_COLUMNS[10], isSa: false, unknown: true, raw: pavCleanText(raw) };
};

/**
 * Format report date in Asia/Bangkok timezone using Buddhist Era (Gregorian + 543).
 * @param {Date|string|number} asOf
 * @returns {{ day: string, month: string, beYear: string, dmyDash: string, dmySlash: string }}
 */
export function formatPavementReportDate(asOf) {
 if (asOf == null) throw new Error('วันที่ออกรายงานไม่ถูกต้อง');
 const date = asOf instanceof Date ? asOf : new Date(asOf);
 if (!Number.isFinite(+date)) throw new Error('วันที่ออกรายงานไม่ถูกต้อง');
 const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-GB', {
   timeZone: 'Asia/Bangkok',
   calendar: 'gregory',
   day: '2-digit',
   month: '2-digit',
   year: 'numeric'
  }).formatToParts(date).map(p => [p.type, p.value])
 );
 const beYear = String(+parts.year + 543);
 return {
  day: parts.day,
  month: parts.month,
  beYear,
  dmyDash: `${parts.day}-${parts.month}-${beYear}`,
  dmySlash: `${parts.day}/${parts.month}/${beYear}`
 };
}

/**
 * Sanitize an Excel worksheet name: strip forbidden chars, cap at 31 chars, deduplicate via usedSet.
 * @param {string} name
 * @param {Set<string>} [usedSet]
 * @returns {string}
 */
export function sanitizeExcelSheetName(name, usedSet) {
 let base = pavCleanText(name).replace(pavSheetUnsafePattern, ' ').replace(/\s+/g, ' ').replace(/^'+|'+$/g, '').trim();
 if (!base) base = 'Sheet';
 let candidate = base.slice(0, 31).trim() || 'Sheet';
 if (usedSet) {
  let suffix = 2;
  while (usedSet.has(candidate)) {
   const tail = ` (${suffix++})`;
   candidate = base.slice(0, Math.max(1, 31 - tail.length)).trim() + tail;
  }
  usedSet.add(candidate);
 }
 return candidate;
}

const pavResolveDepotLabel = (section, depots = []) => {
 const direct = pavStripDepotPrefix(section?.depotName ?? section?.depot_name);
 if (direct) return 'หมวดทางหลวง' + direct;
 const depotId = pavCleanText(section?.depotId ?? section?.depot_id);
 if (depotId && Array.isArray(depots)) {
  const found = depots.find(d => pavCleanText(d?.id ?? d?.depotId ?? d?.depot_id) === depotId);
  const name = pavStripDepotPrefix(found?.name ?? found?.depotName ?? found?.depot_name ?? found?.label);
  if (name) return 'หมวดทางหลวง' + name;
 }
 return '';
};

const pavResolveRowLanes = row => {
 const left = pavOptionalNumber(row?.lanesLeft ?? row?.lanes_left);
 const right = pavOptionalNumber(row?.lanesRight ?? row?.lanes_right);
 const explicitTotal = pavOptionalNumber(row?.lanesTotal ?? row?.lanes_total);
 let total = explicitTotal;
 if (total == null && (left != null || right != null)) {
  total = (left ?? 0) + (right ?? 0);
 }
 return { left, right, total };
};

/**
 * Allocate equivalent 2-lane distances per surface column (H..R plus T=S.A.) for a pavement segment.
 * Prefers `laneDetails`/`lane_details` (each lane = distanceKm * 1/2), falling back to `surfaceType` * totalLanes/2.
 * Never silently drops distance: unknown surfaces map to Un.Std. P.M. (R) with a warning.
 * @param {object} row
 * @returns {{
 *   mode: 'lane_details'|'single',
 *   distanceKm: number,
 *   lanesTotal: number,
 *   allocations: Array<{ colIndex: number, key: string, col: string, label: string, isSa: boolean, laneCount: number, distanceKm: number }>,
 *   byCol: number[],
 *   byKey: Record<string, number>,
 *   saKm: number,
 *   asphaltTotalKm: number,
 *   total2LaneKm: number,
 *   warnings: string[]
 * }}
 */
export function allocateSurfaceLanes(row) {
 const kmStartM = row?.kmStartM ?? row?.km_start_m;
 const kmEndM = row?.kmEndM ?? row?.km_end_m;
 let distanceKm = 0;
 if (pavFiniteNonNeg(kmStartM) && pavFiniteNonNeg(kmEndM) && kmEndM > kmStartM) {
  distanceKm = pavRound3((kmEndM - kmStartM) / 1000);
 } else {
  const rawKm = pavOptionalNumber(row?.distanceKm ?? row?.distance_km);
  distanceKm = rawKm != null ? pavRound3(rawKm) : 0;
 }
 const { total: parsedTotal } = pavResolveRowLanes(row);
 const laneDetailsRaw = row?.laneDetails ?? row?.lane_details;
 const activeLanes = Array.isArray(laneDetailsRaw)
  ? laneDetailsRaw.filter(l => pavCleanText(l?.surface_type ?? l?.surfaceType) !== '')
  : [];
 const warnings = [];
 const laneCounts = Array(11).fill(0);
 let saLaneCount = 0;
 let mode = 'single';
 let lanesTotal = parsedTotal ?? 0;

 const addLaneCount = (rawSurface, count) => {
  if (!(count > 0)) return;
  const match = pavMatchSurfaceColumn(rawSurface);
  if (match.unknown) {
   warnings.push(`ไม่พบชนิดผิวทาง "${match.raw || '(ว่าง)'}" — จัดเข้า Un.Std. P.M. (R)`);
  }
  if (match.isSa) saLaneCount += count;
  else laneCounts[match.colIndex] += count;
 };

 if (activeLanes.length > 0) {
  mode = 'lane_details';
  for (const lane of activeLanes) {
   addLaneCount(lane?.surface_type ?? lane?.surfaceType, 1);
  }
  if (parsedTotal != null && parsedTotal > activeLanes.length) {
   const remainder = parsedTotal - activeLanes.length;
   addLaneCount(row?.surfaceType ?? row?.surface_type, remainder);
   warnings.push(`ข้อมูลรายช่องมี ${activeLanes.length}/${parsedTotal} ช่อง — เติมส่วนที่เหลือด้วยชนิดผิวทางรวม`);
   lanesTotal = parsedTotal;
  } else {
   lanesTotal = Math.max(parsedTotal ?? 0, activeLanes.length);
  }
 } else {
  const effectiveLanes = parsedTotal ?? 0;
  lanesTotal = effectiveLanes;
  if (effectiveLanes > 0) {
   addLaneCount(row?.surfaceType ?? row?.surface_type, effectiveLanes);
  }
 }

 const byCol = laneCounts.map(count => (count > 0 ? pavRound3((distanceKm * count) / 2) : 0));
 const saKm = saLaneCount > 0 ? pavRound3((distanceKm * saLaneCount) / 2) : 0;
 const byKey = {};
 const allocations = [];

 PAVEMENT_SURFACE_COLUMNS.forEach((meta, colIndex) => {
  byKey[meta.key] = byCol[colIndex];
  if (laneCounts[colIndex] > 0) {
   allocations.push({
    colIndex,
    key: meta.key,
    col: meta.col,
    label: meta.label,
    isSa: false,
    laneCount: laneCounts[colIndex],
    distanceKm: byCol[colIndex]
   });
  }
 });
 byKey.sa = saKm;
 if (saLaneCount > 0) {
  allocations.push({
   colIndex: -1,
   key: PAVEMENT_SA_COLUMN.key,
   col: PAVEMENT_SA_COLUMN.col,
   label: PAVEMENT_SA_COLUMN.label,
   isSa: true,
   laneCount: saLaneCount,
   distanceKm: saKm
  });
 }

 const asphaltTotalKm = pavRound3(byCol.slice(1).reduce((sum, v) => sum + v, 0));
 const total2LaneKm = pavRound3(byCol.reduce((sum, v) => sum + v, 0));

 return {
  mode,
  distanceKm,
  lanesTotal,
  allocations,
  byCol,
  byKey,
  saKm,
  asphaltTotalKm,
  total2LaneKm,
  warnings
 };
}

const pavSumTotals = rows => {
 const surfaceByCol = Array(11).fill(0);
 let distanceKm = 0;
 let asphaltTotalKm = 0;
 let saKm = 0;
 let total2LaneKm = 0;
 for (const r of rows) {
  distanceKm += r.distanceKm;
  asphaltTotalKm += r.asphaltTotalKm;
  saKm += r.saKm;
  total2LaneKm += r.total2LaneKm;
  for (let i = 0; i < 11; i++) surfaceByCol[i] += r.surfaceByCol[i];
 }
 return {
  distanceKm: pavRound3(distanceKm),
  surfaceByCol: surfaceByCol.map(pavRound3),
  asphaltTotalKm: pavRound3(asphaltTotalKm),
  saKm: pavRound3(saKm),
  total2LaneKm: pavRound3(total2LaneKm)
 };
};

const pavIsMaintenanceRow = row => !row.mission || row.mission === 'ทางบำรุง';

/**
 * Build the Roadnet-format pavement report model (18 columns A..R, 1 sheet per logical control section).
 * @param {{ rows: object[], sections: object[], depots?: object[], depotName?: string, asOf: Date|string|number, sectionId?: string, sectionIds?: string[]|null }} input
 * @param {{ formatStation: (m: number) => string, resolveSections: Function }} deps
 */
export function buildPavementRoadnetReportModel(
 { rows, sections, depots = [], depotName = '', asOf, sectionId = '', sectionIds = null },
 { formatStation, resolveSections }
) {
 const ordered = resolveSections({ rows, sections, sectionId, sectionIds });
 const dateInfo = formatPavementReportDate(asOf);
 const rawDepot = pavStripDepotPrefix(depotName);
 const scope = rawDepot ? 'depot' : ordered.length === 1 ? 'section' : 'all';
 const filenameStem = rawDepot
  ? `บัญชีลักษณะผิวทาง__หมวดทางหลวง${pavSafeFilePart(rawDepot)}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
  : ordered.length === 1
   ? `บัญชีลักษณะผิวทาง_ทล.${ordered[0].section.routeCode}_${ordered[0].section.sectionCode}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
   : `บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`;

 const usedSheets = new Set();
 const sheets = ordered.map(({ section: s, ranges, items }) => {
  const sheetName = sanitizeExcelSheetName(`${s.routeCode} ${s.sectionCode}`, usedSheets);
  const bounds = ranges
   .map(r => `กม.${pavRequiredStation(r.start, formatStation)} - กม.${pavRequiredStation(r.end, formatStation)}`)
   .join(' และ ');
  const mappedRows = items.map(item => {
   const kmStartLabel = pavRequiredStation(item.kmStartM, formatStation);
   const kmEndLabel = pavRequiredStation(item.kmEndM, formatStation);
   if (item.kmStartM >= item.kmEndM) throw new Error('ข้อมูลช่วงหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
   const distanceKm = pavRound3((item.kmEndM - item.kmStartM) / 1000);
   const { left, right, total } = pavResolveRowLanes(item);
   const twoLaneKm = total != null ? pavRound3((distanceKm * total) / 2) : 0;
   const medianWidthNum = pavOptionalNumber(item.medianWidthM ?? item.median_width_m);
   const noteText = pavCleanText(item.note);
   return {
    kmStartM: item.kmStartM,
    kmEndM: item.kmEndM,
    kmStartLabel,
    kmEndLabel,
    distanceKm,
    twoLaneKm,
    lanesTotal: total,
    lanesLeft: left,
    lanesRight: right,
    medianType: pavDashIfEmpty(item.medianType ?? item.median_type),
    medianWidth: medianWidthNum != null ? medianWidthNum : '-',
    eq: pavDashIfEmpty(item.eq),
    mission: pavDashIfEmpty(item.mission),
    roadType: pavDashIfEmpty(item.roadType ?? item.road_type),
    roadForm: pavDashIfEmpty(item.roadForm ?? item.road_form),
    surfaceType: pavDashIfEmpty(item.surfaceType ?? item.surface_type),
    tambon: pavDashIfEmpty(item.tambon ?? item.tambonName ?? item.tambon_name ?? item.subdistrictName ?? item.subdistrict_name),
    amphoe: pavDashIfEmpty(item.amphoe ?? item.amphoeName ?? item.amphoe_name ?? item.districtName ?? item.district_name),
    province: pavDashIfEmpty(item.province ?? item.provinceName ?? item.province_name),
    note: noteText === '' ? '-' : noteText
   };
  });
  const totalDistanceKm = pavRound3(mappedRows.reduce((acc, r) => acc + r.distanceKm, 0));
  const totalTwoLaneKm = pavRound3(mappedRows.reduce((acc, r) => acc + r.twoLaneKm, 0));
  return {
   sheetName,
   routeCode: String(s.routeCode),
   sectionCode: String(s.sectionCode),
   sectionName: String(s.sectionName),
   depotLabel: pavResolveDepotLabel(s, depots),
   title: 'ข้อมูลบัญชีลักษณะผิวทาง  ตามบัญชี Roadnet',
   subtitle: `ทางหลวงหมายเลข ${s.routeCode} ${s.sectionCode}  ตอน ${s.sectionName} ระหว่าง ${bounds}`,
   bounds,
   headers: PAVEMENT_ROADNET_HEADERS,
   rows: mappedRows,
   totalDistanceKm,
   totalTwoLaneKm
  };
 });

 return {
  kind: 'roadnet',
  filenameStem,
  dateLabel: dateInfo.dmySlash,
  dateDash: dateInfo.dmyDash,
  scope,
  depotName: rawDepot ? 'หมวดทางหลวง' + rawDepot : '',
  sheets
 };
}

/**
 * Build the General (มาตรฐาน) pavement report model (22 columns A..V, grouped by depot or single section).
 * @param {{ rows: object[], sections: object[], depots?: object[], depotName?: string, asOf: Date|string|number, sectionId?: string, sectionIds?: string[]|null }} input
 * @param {{ formatStation: (m: number) => string, resolveSections: Function }} deps
 */
export function buildPavementGeneralReportModel(
 { rows, sections, depots = [], depotName = '', asOf, sectionId = '', sectionIds = null },
 { formatStation, resolveSections }
) {
 const ordered = resolveSections({ rows, sections, sectionId, sectionIds });
 const dateInfo = formatPavementReportDate(asOf);
 const rawDepot = pavStripDepotPrefix(depotName);
 const depotFull = rawDepot ? 'หมวดทางหลวง' + rawDepot : '';
 const scope = rawDepot ? 'depot' : ordered.length === 1 ? 'section' : 'all';
 const filenameStem = rawDepot
  ? `บัญชีรายละเอียดลักษณะผิวทาง_หมวดทางหลวง${pavSafeFilePart(rawDepot)}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
  : ordered.length === 1
   ? `บัญชีรายละเอียดลักษณะผิวทาง_ทล.${ordered[0].section.routeCode}_${ordered[0].section.sectionCode}_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`
   : `บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_${dateInfo.dmyDash}`;

 const sheetBuckets = [];
 if (depotFull) {
  sheetBuckets.push({ label: depotFull, subtitleOwner: depotFull, groups: ordered });
 } else if (ordered.length === 1) {
  const s = ordered[0].section;
  const owner = pavResolveDepotLabel(s, depots) || 'แขวงทางหลวงปัตตานี';
  sheetBuckets.push({ label: `${s.routeCode} ${s.sectionCode}`, subtitleOwner: owner, groups: ordered });
 } else {
  const byDepot = new Map();
  for (const g of ordered) {
   const label = pavResolveDepotLabel(g.section, depots) || 'ไม่ระบุหมวดทางหลวง';
   if (!byDepot.has(label)) byDepot.set(label, []);
   byDepot.get(label).push(g);
  }
  for (const [label, groups] of byDepot.entries()) {
   const subtitleOwner = label === 'ไม่ระบุหมวดทางหลวง' ? 'แขวงทางหลวงปัตตานี' : label;
   sheetBuckets.push({ label, subtitleOwner, groups });
  }
 }

 const usedSheets = new Set();
 const allWarnings = [];
 const sheets = sheetBuckets.map(bucket => {
  const sheetName = sanitizeExcelSheetName(bucket.label, usedSheets);
  const sectionBlocks = bucket.groups.map(({ section: s, items }) => {
   const blockRows = items.map(item => {
    const kmStartLabel = pavRequiredStation(item.kmStartM, formatStation);
    const kmEndLabel = pavRequiredStation(item.kmEndM, formatStation);
    if (item.kmStartM >= item.kmEndM) throw new Error('ข้อมูลช่วงหลักกิโลเมตรบัญชีผิวทางไม่ถูกต้อง');
    const alloc = allocateSurfaceLanes(item);
    for (const w of alloc.warnings) allWarnings.push(`${s.routeCode} ${s.sectionCode} (${kmStartLabel}-${kmEndLabel}): ${w}`);
    return {
     kmStartM: item.kmStartM,
     kmEndM: item.kmEndM,
     kmStartLabel,
     kmEndLabel,
     distanceKm: alloc.distanceKm,
     lanesTotal: alloc.lanesTotal,
     surfaceByCol: alloc.byCol,
     surfaceByKey: alloc.byKey,
     surfaceAllocations: alloc.allocations,
     asphaltTotalKm: alloc.asphaltTotalKm,
     saKm: alloc.saKm,
     total2LaneKm: alloc.total2LaneKm,
     note: pavCleanText(item.note),
     mission: pavCleanText(item.mission),
     laneMode: alloc.mode,
     warnings: alloc.warnings
    };
   });
   return {
    routeCode: String(s.routeCode),
    sectionCode: String(s.sectionCode),
    sectionName: String(s.sectionName),
    rows: blockRows,
    subtotal: pavSumTotals(blockRows)
   };
  });

  const allSheetRows = sectionBlocks.flatMap(b => b.rows);
  const maintenanceRows = allSheetRows.filter(pavIsMaintenanceRow);
  const maintenanceTotal = pavSumTotals(maintenanceRows);
  const grandTotal = pavSumTotals(allSheetRows);
  const allMaintenance = maintenanceRows.length === allSheetRows.length;

  return {
   sheetName,
   depotLabel: bucket.label,
   title: 'บัญชีรายละเอียดลักษณะผิวทาง',
   subtitle: `ทางหลวงอยู่ในความรับผิดชอบ${bucket.subtitleOwner}`,
   sectionBlocks,
   maintenanceTotal,
   grandTotal,
   allMaintenance
  };
 });

 return {
  kind: 'general',
  filenameStem,
  dateLabel: dateInfo.dmySlash,
  dateDash: dateInfo.dmyDash,
  scope,
  depotName: depotFull,
  surfaceColumns: PAVEMENT_SURFACE_COLUMNS,
  sheets,
  warnings: allWarnings
 };
}
