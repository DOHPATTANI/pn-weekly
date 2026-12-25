import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { resolveRowReportGroups } from '../src/row-report-sections.js';
import {
 PAVEMENT_SURFACE_COLUMNS,
 PAVEMENT_ROADNET_HEADERS,
 PAVEMENT_REPORT_WIDTH_LABELS,
 PAVEMENT_COLUMN_WIDTH_GROUPS,
 expandPavementColumnScale,
 formatPavementReportDate,
 sanitizeExcelSheetName,
 allocateSurfaceLanes,
 buildPavementRoadnetReportModel,
 buildPavementGeneralReportModel
} from '../src/pavement-report-model.js';
import { buildPavementRoadnetWorkbook } from '../src/pavement-roadnet-workbook.js';
import { buildPavementGeneralWorkbook } from '../src/pavement-general-workbook.js';

const formatStation = m => {
 const whole = Math.floor(m);
 const km = Math.floor(whole / 1000);
 const rem = String(whole % 1000).padStart(3, '0');
 const frac = m - whole;
 return frac > 1e-6 ? `${km}+${rem}.${Math.round(frac * 10)}` : `${km}+${rem}`;
};

const captureZip = files => files;

const sampleDepots = [
 { id: 'depot-kp', name: 'หมวดทางหลวงโคกโพธิ์' },
 { id: 'depot-nj', name: 'หนองจิก' }
];

const sampleSections = [
 {
  id: 'sec-42-201',
  routeId: 'r-42',
  depotId: 'depot-kp',
  routeCode: '0042',
  sectionCode: '0201',
  sectionName: 'นาจวก - ดอนยาง',
  kmStartM: 69759,
  kmEndM: 90000,
  isActive: true
 },
 {
  id: 'sec-43-301',
  routeId: 'r-43',
  depotId: 'depot-kp',
  routeCode: '0043',
  sectionCode: '0301',
  sectionName: 'ปาแด - มะพร้าวต้นเดียว',
  kmStartM: 74397,
  kmEndM: 94952,
  isActive: true
 },
 {
  id: 'sec-43-302',
  routeId: 'r-43',
  depotId: 'depot-nj',
  routeCode: '0043',
  sectionCode: '0302',
  sectionName: 'มะพร้าวต้นเดียว - ปูยุดบารู',
  kmStartM: 94952,
  kmEndM: 98427,
  isActive: true
 }
];

const sampleRows = [
 {
  sectionId: 'sec-42-201',
  kmStartM: 69759,
  kmEndM: 77300,
  lanesTotal: 2,
  lanesLeft: 1,
  lanesRight: 1,
  medianType: 'ไม่มีเกาะกลาง',
  medianWidthM: null,
  eq: '',
  mission: 'ทางบำรุง',
  roadType: 'ทางหลัก',
  roadForm: 'ทางหลัก',
  surfaceType: 'AC.',
  tambon: 'โคกโพธิ์',
  amphoe: 'โคกโพธิ์',
  province: 'ปัตตานี',
  note: ''
 },
 {
  sectionId: 'sec-42-201',
  kmStartM: 77300,
  kmEndM: 78700,
  lanesTotal: 4,
  lanesLeft: 2,
  lanesRight: 2,
  medianType: 'เกาะกลางแบบดินถมยกขึ้น',
  medianWidthM: 1.4,
  eq: 'ไม่มี',
  mission: 'ทางบำรุง',
  roadType: 'ทางหลัก',
  roadForm: 'ทางหลัก',
  surfaceType: 'AC.',
  laneDetails: [
   { lane: 'L1', surface_type: 'Conc.' },
   { lane: 'L2', surface_type: 'AC.' },
   { lane: 'R1', surface_type: 'AC.' },
   { lane: 'R2', surface_type: 'Conc.' }
  ],
  tambon: 'โคกโพธิ์',
  amphoe: 'โคกโพธิ์',
  province: 'ปัตตานี',
  note: 'ทางขนาน (ซ้ายทาง)'
 },
 {
  sectionId: 'sec-43-301',
  kmStartM: 74397,
  kmEndM: 76102,
  lanesTotal: 4,
  lanesLeft: 2,
  lanesRight: 2,
  medianType: 'เกาะกลางแบบสี',
  medianWidthM: 1.6,
  eq: 'ไม่มี',
  mission: 'ทางบำรุง',
  roadType: 'ทางหลัก',
  roadForm: 'ทางหลัก',
  surfaceType: 'Conc.',
  tambon: 'ปาแด',
  amphoe: 'โคกโพธิ์',
  province: 'ปัตตานี',
  note: ''
 },
 {
  sectionId: 'sec-43-302',
  kmStartM: 94952,
  kmEndM: 95152,
  lanesTotal: 4,
  lanesLeft: 2,
  lanesRight: 2,
  medianType: 'เกาะกลางแบบดินถมยกขึ้น',
  medianWidthM: 1.8,
  eq: 'ไม่มี',
  mission: 'ทางบำรุง',
  roadType: 'ทางหลัก',
  roadForm: 'ทางหลัก',
  surfaceType: 'AC.',
  tambon: 'บารู',
  amphoe: 'หนองจิก',
  province: 'ปัตตานี',
  note: 'A & B <test> "q" \'s\''
 }
];

const asOf = new Date('2026-12-25T00:30:00Z'); // 07:30 Asia/Bangkok -> 25-12-2569
const deps = { formatStation, resolveSections: resolveRowReportGroups };

const getXmlValues = (xml, tag) => Array.from(xml.matchAll(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'g')), m => m[1]);
const getCellXml = (xml, ref) => {
 const m = xml.match(new RegExp(`<c r="${ref}"[^>]*/>|<c r="${ref}"[^>]*>[\\s\\S]*?</c>`));
 return m ? m[0] : '';
};

test('formatPavementReportDate converts to Buddhist Era in Asia/Bangkok', () => {
 const d = formatPavementReportDate('2026-12-24T18:30:00Z'); // 2026-12-25 01:30 Bangkok
 assert.deepEqual(d, {
  day: '25',
  month: '12',
  beYear: '2569',
  dmyDash: '25-12-2569',
  dmySlash: '25/12/2569'
 });
 assert.throws(() => formatPavementReportDate(null));
 assert.throws(() => formatPavementReportDate('invalid-date'));
});

test('sanitizeExcelSheetName strips forbidden chars, caps at 31 chars, and deduplicates', () => {
 const used = new Set();
 const s1 = sanitizeExcelSheetName('A\\B/C?D*E[F]G:H', used);
 assert.equal(s1, 'A B C D E F G H');
 const longName = 'หมวดทางหลวงชื่อยาวมากๆเกินสามสิบเอ็ดตัวอักษรแน่นอน';
 const s2 = sanitizeExcelSheetName(longName, used);
 const s3 = sanitizeExcelSheetName(longName, used);
 assert.ok(s2.length <= 31);
 assert.ok(s3.length <= 31);
 assert.notEqual(s2, s3);
 assert.ok(s3.endsWith(' (2)'));
});

test('PAVEMENT headers and width labels contract', () => {
 assert.equal(PAVEMENT_SURFACE_COLUMNS.length, 11);
 assert.deepEqual(
  PAVEMENT_SURFACE_COLUMNS.map(c => c.label),
  ['Conc.', 'AC.', 'Mod. AC.', 'Cold Mix', 'Micro Seal', 'Slurry Seal', 'Cape Seal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std. P.M.']
 );
 assert.equal(PAVEMENT_ROADNET_HEADERS.length, 18);
 assert.equal(PAVEMENT_ROADNET_HEADERS[0], 'เริ่ม');
 assert.equal(PAVEMENT_ROADNET_HEADERS[17], 'หมายเหตุ');
 assert.equal(PAVEMENT_REPORT_WIDTH_LABELS.general.length, 9);
 assert.equal(PAVEMENT_REPORT_WIDTH_LABELS.roadnet.length, 9);
 assert.equal(PAVEMENT_COLUMN_WIDTH_GROUPS.general.flat().length, 22);
 assert.equal(PAVEMENT_COLUMN_WIDTH_GROUPS.roadnet.flat().length, 18);
});

test('all 6 filename cases (general/roadnet x depot/single/all)', () => {
 const singleRow = [sampleRows[0]];
 const kpRows = sampleRows.filter(r => r.sectionId !== 'sec-43-302');

 // Roadnet
 const rnDepot = buildPavementRoadnetReportModel({ rows: singleRow, sections: sampleSections, depots: sampleDepots, depotName: 'หมวดทางหลวงโคกโพธิ์', asOf }, deps);
 assert.equal(rnDepot.filenameStem, 'บัญชีลักษณะผิวทาง__หมวดทางหลวงโคกโพธิ์_ข้อมูล_ณ_วันที่_25-12-2569');
 assert.equal(rnDepot.scope, 'depot'); // prioritized even with 1 section!

 const rnSingle = buildPavementRoadnetReportModel({ rows: singleRow, sections: sampleSections, depots: sampleDepots, depotName: '', asOf }, deps);
 assert.equal(rnSingle.filenameStem, 'บัญชีลักษณะผิวทาง_ทล.0042_0201_ข้อมูล_ณ_วันที่_25-12-2569');

 const rnAll = buildPavementRoadnetReportModel({ rows: sampleRows, sections: sampleSections, depots: sampleDepots, depotName: '', asOf }, deps);
 assert.equal(rnAll.filenameStem, 'บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_25-12-2569');
 assert.equal(rnAll.sheets.length, 3);
 assert.deepEqual(rnAll.sheets.map(s => s.sheetName), ['0042 0201', '0043 0301', '0043 0302']);

 // General
 const gnDepot = buildPavementGeneralReportModel({ rows: kpRows, sections: sampleSections, depots: sampleDepots, depotName: 'โคกโพธิ์', asOf }, deps);
 assert.equal(gnDepot.filenameStem, 'บัญชีรายละเอียดลักษณะผิวทาง_หมวดทางหลวงโคกโพธิ์_ข้อมูล_ณ_วันที่_25-12-2569');
 assert.deepEqual(gnDepot.sheets.map(s => s.sheetName), ['หมวดทางหลวงโคกโพธิ์']);

 const gnSingle = buildPavementGeneralReportModel({ rows: singleRow, sections: sampleSections, depots: sampleDepots, depotName: '', asOf }, deps);
 assert.equal(gnSingle.filenameStem, 'บัญชีรายละเอียดลักษณะผิวทาง_ทล.0042_0201_ข้อมูล_ณ_วันที่_25-12-2569');
 assert.deepEqual(gnSingle.sheets.map(s => s.sheetName), ['0042 0201']);

 const gnAll = buildPavementGeneralReportModel({ rows: sampleRows, sections: sampleSections, depots: sampleDepots, depotName: '', asOf }, deps);
 assert.equal(gnAll.filenameStem, 'บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_25-12-2569');
 assert.deepEqual(gnAll.sheets.map(s => s.sheetName), ['หมวดทางหลวงโคกโพธิ์', 'หมวดทางหลวงหนองจิก']);
});

test('allocateSurfaceLanes handles mixed lane_details, single surface, S.A., partial lanes, and unknown fallback', () => {
 // Mixed Conc. + AC. (4 lanes, 1.400 km -> 1.400 each)
 const mixed = allocateSurfaceLanes(sampleRows[1]);
 assert.equal(mixed.mode, 'lane_details');
 assert.equal(mixed.distanceKm, 1.4);
 assert.equal(mixed.byKey.conc, 1.4);
 assert.equal(mixed.byKey.ac, 1.4);
 assert.equal(mixed.asphaltTotalKm, 1.4); // excludes Conc.
 assert.equal(mixed.total2LaneKm, 2.8);
 assert.equal(mixed.warnings.length, 0);

 // S.A. excluded from asphaltTotalKm and total2LaneKm
 const sa = allocateSurfaceLanes({ kmStartM: 0, kmEndM: 2000, lanesTotal: 2, surfaceType: 'S.A.' });
 assert.equal(sa.saKm, 2);
 assert.equal(sa.asphaltTotalKm, 0);
 assert.equal(sa.total2LaneKm, 0);

 // Unknown surface maps to Un.Std. P.M. with warning (never dropped)
 const unk = allocateSurfaceLanes({ kmStartM: 0, kmEndM: 1000, lanesTotal: 2, surfaceType: 'MysteryMix' });
 assert.equal(unk.byKey.unstd_pm, 1);
 assert.equal(unk.asphaltTotalKm, 1);
 assert.equal(unk.total2LaneKm, 1);
 assert.ok(unk.warnings.length > 0);

 // Partial lane_details supplements remainder from surfaceType
 const partial = allocateSurfaceLanes({
  kmStartM: 0,
  kmEndM: 1000,
  lanesTotal: 4,
  surfaceType: 'AC.',
  laneDetails: [{ lane: 'L1', surface_type: 'Conc.' }]
 });
 assert.equal(partial.byKey.conc, 0.5);
 assert.equal(partial.byKey.ac, 1.5);
 assert.equal(partial.total2LaneKm, 2);
 assert.ok(partial.warnings.length > 0);
});

test('Roadnet workbook XML: headers, merges, formulas, cached values, blanks, escaping, and columnScale', () => {
 const model = buildPavementRoadnetReportModel({ rows: sampleRows, sections: sampleSections, depots: sampleDepots, asOf }, deps);
 const customScale = [1.2, 1.0, 0.9, 1.1, 1.0, 1.0, 1.0, 1.3, 1.5];
 const { blob: files, filename, sheetNames } = buildPavementRoadnetWorkbook(model, { zip: captureZip, columnScale: customScale });
 assert.equal(filename, 'บัญชีลักษณะผิวทาง_ข้อมูล_ณ_วันที่_25-12-2569.xlsx');
 assert.equal(sheetNames.length, 3);

 const s1 = files['xl/worksheets/sheet1.xml'];
 assert.ok(s1.includes('orientation="landscape"'));
 assert.ok(s1.includes('<mergeCell ref="A1:R1"/>'));
 assert.ok(s1.includes('<mergeCell ref="A2:R2"/>'));
 assert.ok(s1.includes('<mergeCell ref="A3:R3"/>'));
 assert.ok(s1.includes('<mergeCell ref="A4:R4"/>'));
 assert.ok(s1.includes('<mergeCell ref="A8:B8"/>'));
 assert.ok(s1.includes('ข้อมูลบัญชีลักษณะผิวทาง  ตามบัญชี Roadnet'));
 assert.ok(s1.includes('ทางหลวงหมายเลข 0042 0201  ตอน นาจวก - ดอนยาง ระหว่าง กม.69+759 - กม.90+000'));
 assert.ok(s1.includes('0.000') || files['xl/styles.xml'].includes('formatCode="0.000"'));
 assert.ok(files['xl/styles.xml'].includes('TH SarabunPSK'));

 // Verify all 18 headers appear in row 5
 for (const h of PAVEMENT_ROADNET_HEADERS) assert.ok(s1.includes(h), `missing header ${h}`);

 // Blank medianWidthM, eq, note render as '-'
 assert.ok(getCellXml(s1, 'I6').includes('>-<'));
 assert.ok(getCellXml(s1, 'J6').includes('>-<'));
 assert.ok(getCellXml(s1, 'R6').includes('>-<'));
 // Verbatim note preserved
 assert.ok(getCellXml(s1, 'R7').includes('ทางขนาน (ซ้ายทาง)'));

 // Formulas & cached values
 assert.ok(getCellXml(s1, 'C6').includes('ROUND(SUBSTITUTE(B6,&quot;+&quot;,&quot;.&quot;)-SUBSTITUTE(A6,&quot;+&quot;,&quot;.&quot;),3)'));
 assert.ok(getCellXml(s1, 'C6').includes('<v>7.541</v>'));
 assert.ok(getCellXml(s1, 'D6').includes('ROUND(C6*E6/2,3)'));
 assert.ok(getCellXml(s1, 'D6').includes('<v>7.541</v>'));
 assert.ok(getCellXml(s1, 'D7').includes('<v>2.8</v>'));
 assert.ok(getCellXml(s1, 'C8').includes('SUM(C6:C7)'));
 assert.ok(getCellXml(s1, 'C8').includes('<v>8.941</v>'));
 assert.ok(getCellXml(s1, 'D8').includes('SUM(D6:D7)'));
 assert.ok(getCellXml(s1, 'D8').includes('<v>10.341</v>'));

 // XML escaping on sheet 3 note
 const s3 = files['xl/worksheets/sheet3.xml'];
 assert.ok(s3.includes('A &amp; B &lt;test&gt; &quot;q&quot; &apos;s&apos;'));

 // Scaled col widths applied (col 1 scaled 1.2x vs default 9.5 -> 11.400)
 assert.ok(s1.includes('min="1" max="1" width="11.400"'));
 assert.ok(s1.includes('min="18" max="18" width="31.500"'));
});

test('General workbook XML: 3-row header, lane-share formulas, first-row-only labels, subtotals, maintenance & grand totals', () => {
 const model = buildPavementGeneralReportModel({ rows: sampleRows, sections: sampleSections, depots: sampleDepots, asOf }, deps);
 const { blob: files, filename, sheetNames } = buildPavementGeneralWorkbook(model, { zip: captureZip, columnScale: [1, 1, 1.2, 1, 1, 1, 1, 1, 1.1] });
 assert.equal(filename, 'บัญชีรายละเอียดลักษณะผิวทาง_ข้อมูล_ณ_วันที่_25-12-2569.xlsx');
 assert.deepEqual(sheetNames, ['หมวดทางหลวงโคกโพธิ์', 'หมวดทางหลวงหนองจิก']);

 const s1 = files['xl/worksheets/sheet1.xml'];
 assert.ok(s1.includes('orientation="landscape"'));
 for (const m of ['A2:V2', 'A3:V3', 'A5:A7', 'B5:B7', 'C5:C7', 'D5:E5', 'D6:D7', 'E6:E7', 'F5:F7', 'G5:G7', 'H5:T5', 'S6:S7', 'T6:T7', 'U5:U7', 'V5:V7']) {
  assert.ok(s1.includes(`<mergeCell ref="${m}"/>`), `missing merge ${m}`);
 }
 assert.ok(getCellXml(s1, 'R6').includes('Un.Std.'));
 assert.ok(getCellXml(s1, 'R7').includes('P.M.'));
 assert.ok(getCellXml(s1, 'S6').includes('รวมผิวลาดยาง'));
 assert.ok(getCellXml(s1, 'T6').includes('S.A.'));

 // First row of block 1 has route/section/name; second row leaves A,B,C blank
 assert.ok(getCellXml(s1, 'A8').includes('0042'));
 assert.ok(getCellXml(s1, 'B8').includes('0201'));
 assert.ok(getCellXml(s1, 'C8').includes('นาจวก - ดอนยาง'));
 assert.equal(getCellXml(s1, 'A9'), '<c r="A9" s="6"/>');
 assert.equal(getCellXml(s1, 'B9'), '<c r="B9" s="6"/>');
 assert.equal(getCellXml(s1, 'C9'), '<c r="C9" s="7"/>');

 // Empty note stays empty (NOT '-') in General; verbatim note preserved
 assert.equal(getCellXml(s1, 'V8'), '<c r="V8" s="7"/>');
 assert.ok(getCellXml(s1, 'V9').includes('ทางขนาน (ซ้ายทาง)'));

 // Single surface uses G<r>/2; mixed lane_details uses <count>/2
 assert.ok(getCellXml(s1, 'I8').includes('ROUND(F8*G8/2,3)'));
 assert.ok(getCellXml(s1, 'I8').includes('<v>7.541</v>'));
 assert.ok(getCellXml(s1, 'H9').includes('ROUND(F9*2/2,3)'));
 assert.ok(getCellXml(s1, 'H9').includes('<v>1.4</v>'));
 assert.ok(getCellXml(s1, 'I9').includes('ROUND(F9*2/2,3)'));
 assert.ok(getCellXml(s1, 'I9').includes('<v>1.4</v>'));
 assert.ok(getCellXml(s1, 'S9').includes('ROUND(SUM(I9:R9),3)'));
 assert.ok(getCellXml(s1, 'S9').includes('<v>1.4</v>'));
 assert.ok(getCellXml(s1, 'U9').includes('ROUND(SUM(H9:R9),3)'));
 assert.ok(getCellXml(s1, 'U9').includes('<v>2.8</v>'));

 // Block 1 subtotal row (R10): F=8.941, H=1.4, I=8.941, S=8.941, U=10.341
 assert.ok(getCellXml(s1, 'F10').includes('SUM(F8:F9)'));
 assert.ok(getCellXml(s1, 'F10').includes('<v>8.941</v>'));
 assert.ok(getCellXml(s1, 'H10').includes('<v>1.4</v>'));
 assert.ok(getCellXml(s1, 'I10').includes('<v>8.941</v>'));
 assert.ok(getCellXml(s1, 'U10').includes('<v>10.341</v>'));

 // Block 2 starts at R12 (R11 is blank separator), subtotal R13
 assert.ok(getCellXml(s1, 'A12').includes('0043'));
 assert.ok(getCellXml(s1, 'H12').includes('<v>3.41</v>'));
 assert.ok(getCellXml(s1, 'F13').includes('SUM(F12:F12)'));
 // Blank separator R14, รวมทางบำรุง R15, รวมระยะทางควบคุมทั้งสิ้น R16
 assert.ok(getCellXml(s1, 'C15').includes('รวมทางบำรุง'));
 assert.ok(getCellXml(s1, 'F15').includes('F10+F13'));
 assert.ok(getCellXml(s1, 'F15').includes('<v>10.646</v>'));
 assert.ok(getCellXml(s1, 'C16').includes('รวมระยะทางควบคุมทั้งสิ้น'));
 assert.ok(getCellXml(s1, 'H16').includes('<v>4.81</v>'));
 assert.ok(getCellXml(s1, 'I16').includes('<v>8.941</v>'));
 assert.ok(getCellXml(s1, 'S16').includes('<v>8.941</v>'));
 assert.ok(getCellXml(s1, 'U16').includes('<v>13.751</v>'));

 // Column scale applied to col 3 (C: 28.43 * 1.2 = 34.116)
 assert.ok(s1.includes('min="3" max="3" width="34.116"'));
});

test('columnScale validation rejects out-of-range values and falls back to 1', () => {
 assert.deepEqual(expandPavementColumnScale('roadnet', [0.7, 1, 1, 1, 1, 1, 1, 1, 1]), Array(18).fill(1));
 assert.deepEqual(expandPavementColumnScale('general', [1.6, 1, 1, 1, 1, 1, 1, 1, 1]), Array(22).fill(1));
 assert.equal(expandPavementColumnScale('general', Array(9).fill(1.25))[7], 1.25);
 assert.equal(expandPavementColumnScale('roadnet', Array(18).fill(0.9))[17], 0.9);
});

test('mixed mission separates รวมทางบำรุง from รวมระยะทางควบคุมทั้งสิ้น', () => {
 const rows = [
  sampleRows[0],
  { ...sampleRows[1], mission: 'ทางพิเศษ' }
 ];
 const model = buildPavementGeneralReportModel({ rows, sections: sampleSections, depots: sampleDepots, asOf }, deps);
 assert.equal(model.sheets[0].allMaintenance, false);
 assert.equal(model.sheets[0].maintenanceTotal.distanceKm, 7.541);
 assert.equal(model.sheets[0].grandTotal.distanceKm, 8.941);
 const { blob: files } = buildPavementGeneralWorkbook(model, { zip: captureZip });
 const s1 = files['xl/worksheets/sheet1.xml'];
 assert.ok(getCellXml(s1, 'F12').includes('<v>7.541</v>'));
 assert.ok(getCellXml(s1, 'F13').includes('<v>8.941</v>'));
});

test('no top-level name collisions when concatenated with existing row report modules', async () => {
 const files = [
  'src/row-roadnet-workbook.js',
  'src/row-general-workbook.js',
  'src/row-general-report-renderer.js',
  'src/pavement-report-model.js',
  'src/pavement-roadnet-workbook.js',
  'src/pavement-general-workbook.js'
 ];
 const seen = new Map();
 const declRe = /^(?:export\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm;
 for (const rel of files) {
  const src = await fs.readFile(new URL(`../${rel}`, import.meta.url), 'utf8');
  assert.doesNotMatch(src, /^import\s/m, `${rel} must not contain import statements (concatenated bundle)`);
  for (const m of src.matchAll(declRe)) {
   const name = m[1];
   assert.ok(!seen.has(name), `Top-level collision "${name}" between ${seen.get(name)} and ${rel}`);
   seen.set(name, rel);
  }
 }
});
