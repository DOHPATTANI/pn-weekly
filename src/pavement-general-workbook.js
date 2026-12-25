// General (มาตรฐาน) pavement XLSX workbook builder (22 columns A..V, 3-row merged header, A4 landscape).
// Prefix all private symbols with pavGn* to avoid collisions in concatenated highway-controller.js bundle.

const pavGnNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const pavGnRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pavGnPkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const pavGnTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
const pavGnPart = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

// Template-matched column widths for A..V (22 columns).
const pavGnBaseWidths = [
 11.14, 9.71, 28.43, 11.29, 10.43, 10.14, 10.71,
 9.0, 10.0, 8.43, 10.43, 9.43, 8.57, 7.71, 7.14, 7.0, 8.29, 9.14,
 10.14, 7.86, 18.0, 32.29
];

const pavGnHeaderMerges = [
 'A2:V2', 'A3:V3',
 'A5:A7', 'B5:B7', 'C5:C7',
 'D5:E5', 'D6:D7', 'E6:E7',
 'F5:F7', 'G5:G7',
 'H5:T5',
 'H6:H7', 'I6:I7', 'J6:J7', 'K6:K7', 'L6:L7', 'M6:M7', 'N6:N7', 'O6:O7', 'P6:P7', 'Q6:Q7',
 'S6:S7', 'T6:T7',
 'U5:U7', 'V5:V7'
];
const pavGnSurfaceTopHeaders = [
 'Conc.', 'AC.', 'Mod.  AC.', 'Cold  Mix', 'Micro  Seal', 'Slurry  Seal',
 'Cape  Seal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std.'
];
const pavGnWidthGroups = [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]];
const pavGnExpandScale = columnScale => {
 const ones = Array(22).fill(1);
 const ok = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;
 if (!Array.isArray(columnScale)) return ones;
 if (columnScale.length === 22 && columnScale.every(ok)) return columnScale.slice();
 if (columnScale.length === pavGnWidthGroups.length && columnScale.every(ok)) {
  const out = ones.slice();
  pavGnWidthGroups.forEach((idxs, gi) => idxs.forEach(ci => { out[ci] = columnScale[gi]; }));
  return out;
 }
 return ones;
};

const pavGnXml = value => String(value ?? '')
 .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
 .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
const pavGnDoc = text => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text;
const pavGnColLetter = index => String.fromCharCode(65 + index);
const pavGnFmtNum = n => (Number.isFinite(n) ? String(n) : '0');

function pavGnStyles() {
 const font = (name, size, bold = false) =>
  `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF000000"/><name val="${name}"/><family val="2"/></font>`;
 const fonts = [
  font('Arial', 10, false),         // 0
  font('TH SarabunPSK', 16, false), // 1
  font('TH SarabunPSK', 16, true),  // 2
  font('TH SarabunPSK', 18, true)   // 3
 ];
 const borderDef = edges =>
  '<border>' + ['left', 'right', 'top', 'bottom', 'diagonal']
   .map(edge => (edges.includes(edge[0]) ? `<${edge} style="thin"><color auto="1"/></${edge}>` : `<${edge}/>`))
   .join('') + '</border>';
 const borders = [borderDef(''), borderDef('lrtb'), borderDef('lrt'), borderDef('lrb'), borderDef('tb')];
 const numFmts = '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.000"/></numFmts>';
 // [fontId, borderId, horizontal, vertical, wrapText, numFmtId]
 const xfDefs = [
  [0, 0, '', '', false, 0],             // 0 default
  [3, 0, 'center', 'center', false, 0], // 1 title
  [2, 0, 'center', 'center', false, 0], // 2 subtitle
  [2, 1, 'center', 'center', true, 0],  // 3 header boxed
  [2, 2, 'center', 'center', true, 0],  // 4 header R6 (Un.Std.)
  [2, 3, 'center', 'center', true, 0],  // 5 header R7 (P.M.)
  [1, 1, 'center', 'center', false, 0], // 6 body center text
  [1, 1, 'left', 'center', true, 0],    // 7 body left text (section name / note)
  [1, 1, 'right', 'center', false, 164],// 8 body km 0.000
  [1, 1, 'center', 'center', false, 0], // 9 body integer (lanes)
  [2, 1, 'right', 'center', false, 164],// 10 subtotal / grand km 0.000
  [2, 1, 'center', 'center', true, 0],  // 11 subtotal / grand label
  [2, 1, 'left', 'center', true, 0]     // 12 total label left
 ];
 const xfs = xfDefs.map(([f, b, h, v, w, fmt]) =>
  `<xf numFmtId="${fmt}" fontId="${f}" fillId="0" borderId="${b}" xfId="0"${f ? ' applyFont="1"' : ''}${b ? ' applyBorder="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}${h ? ` applyAlignment="1"><alignment horizontal="${h}"${v ? ` vertical="${v}"` : ''}${w ? ' wrapText="1"' : ''}/></xf>` : '/>'}`
 );
 return pavGnDoc(
  `<styleSheet xmlns="${pavGnNs}">${numFmts}<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  `<borders count="${borders.length}">${borders.join('')}</borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 );
}

const pavGnTextCell = (r, c, value, style) => {
 const ref = `${pavGnColLetter(c)}${r}`;
 if (value === '' || value == null) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${pavGnXml(value)}</t></is></c>`;
};

const pavGnNumCell = (r, c, value, style) => {
 const ref = `${pavGnColLetter(c)}${r}`;
 if (value == null || value === '' || typeof value !== 'number' || !Number.isFinite(value)) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}"><v>${pavGnFmtNum(value)}</v></c>`;
};

const pavGnFormulaCell = (r, c, formula, cachedValue, style) =>
 `<c r="${pavGnColLetter(c)}${r}" s="${style}"><f>${pavGnXml(formula)}</f><v>${pavGnFmtNum(cachedValue)}</v></c>`;

const pavGnEmptyRowCells = (r, style) => Array.from({ length: 22 }, (_, c) => pavGnTextCell(r, c, '', style)).join('');

const pavGnSumRefsFormula = (colLetter, rowNums) =>
 rowNums.length ? rowNums.map(rn => `${colLetter}${rn}`).join('+') : '0';

function pavGnBuildSheetXml(sheetData, isFirst, colScales) {
 const colsXml = pavGnBaseWidths
  .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${(w * (colScales[i] ?? 1)).toFixed(3)}" customWidth="1"/>`)
  .join('');

 const rowsXml = [];
 rowsXml.push(`<row r="1" ht="10" customHeight="1">${pavGnEmptyRowCells(1, 0)}</row>`);
 rowsXml.push(`<row r="2" ht="28" customHeight="1">${pavGnTextCell(2, 0, sheetData.title, 1)}</row>`);
 rowsXml.push(`<row r="3" ht="24" customHeight="1">${pavGnTextCell(3, 0, sheetData.subtitle, 2)}</row>`);
 rowsXml.push(`<row r="4" ht="10" customHeight="1">${pavGnEmptyRowCells(4, 0)}</row>`);

 // 3-row merged header A5:V7
 const r5 = Array(22).fill('').map((_, c) => pavGnTextCell(5, c, '', 3));
 r5[0] = pavGnTextCell(5, 0, 'ทางหลวงหมายเลข', 3);
 r5[1] = pavGnTextCell(5, 1, 'หมายเลขควบคุม', 3);
 r5[2] = pavGnTextCell(5, 2, 'ตอน', 3);
 r5[3] = pavGnTextCell(5, 3, 'ระหว่าง', 3);
 r5[5] = pavGnTextCell(5, 5, 'ระยะทางจริง  (กม.)', 3);
 r5[6] = pavGnTextCell(5, 6, 'จำนวนช่องจราจร', 3);
 r5[7] = pavGnTextCell(5, 7, 'ชนิดผิวทางต่อ  2  ช่องจราจร', 3);
 r5[20] = pavGnTextCell(5, 20, 'รวมระยะทางต่อ  2  ช่องจราจร', 3);
 r5[21] = pavGnTextCell(5, 21, 'หมายเหตุ', 3);
 rowsXml.push(`<row r="5" ht="26" customHeight="1">${r5.join('')}</row>`);

 const r6 = Array(22).fill('').map((_, c) => pavGnTextCell(6, c, '', c === 17 ? 4 : 3));
 r6[3] = pavGnTextCell(6, 3, 'กม.', 3);
 r6[4] = pavGnTextCell(6, 4, 'กม.', 3);
 pavGnSurfaceTopHeaders.forEach((label, idx) => {
  r6[7 + idx] = pavGnTextCell(6, 7 + idx, label, idx === 10 ? 4 : 3);
 });
 r6[18] = pavGnTextCell(6, 18, 'รวมผิวลาดยาง', 3);
 r6[19] = pavGnTextCell(6, 19, 'S.A.', 3);
 rowsXml.push(`<row r="6" ht="24" customHeight="1">${r6.join('')}</row>`);

 const r7 = Array(22).fill('').map((_, c) => pavGnTextCell(7, c, '', c === 17 ? 5 : 3));
 r7[17] = pavGnTextCell(7, 17, 'P.M.', 5);
 rowsXml.push(`<row r="7" ht="22" customHeight="1">${r7.join('')}</row>`);

 let cursor = 8;
 const subtotalRows = [];
 const maintenanceRowNums = [];

 for (const block of sheetData.sectionBlocks) {
  if (!block.rows.length) continue;
  const blockStart = cursor;
  block.rows.forEach((row, idx) => {
   const r = cursor++;
   const isFirstInBlock = idx === 0;
   if (!row.mission || row.mission === 'ทางบำรุง') maintenanceRowNums.push(r);

   const rowCells = Array(22).fill('').map((_, c) => pavGnTextCell(r, c, '', 6));
   rowCells[0] = pavGnTextCell(r, 0, isFirstInBlock ? block.routeCode : '', 6);
   rowCells[1] = pavGnTextCell(r, 1, isFirstInBlock ? block.sectionCode : '', 6);
   rowCells[2] = pavGnTextCell(r, 2, isFirstInBlock ? block.sectionName : '', 7);
   rowCells[3] = pavGnTextCell(r, 3, row.kmStartLabel, 6);
   rowCells[4] = pavGnTextCell(r, 4, row.kmEndLabel, 6);
   rowCells[5] = pavGnFormulaCell(r, 5, `ROUND(SUBSTITUTE(E${r},"+",".")-SUBSTITUTE(D${r},"+","."),3)`, row.distanceKm, 8);
   rowCells[6] = row.lanesTotal > 0 ? pavGnNumCell(r, 6, row.lanesTotal, 9) : pavGnTextCell(r, 6, '', 9);

   for (const alloc of row.surfaceAllocations) {
    const colIdx = alloc.isSa ? 19 : 7 + alloc.colIndex;
    const shareExpr = row.laneMode === 'single' ? `G${r}/2` : `${alloc.laneCount}/2`;
    rowCells[colIdx] = pavGnFormulaCell(r, colIdx, `ROUND(F${r}*${shareExpr},3)`, alloc.distanceKm, 8);
   }
   for (let c = 7; c <= 17; c++) {
    if (rowCells[c].includes('s="6"')) rowCells[c] = pavGnTextCell(r, c, '', 8);
   }
   if (rowCells[19].includes('s="6"')) rowCells[19] = pavGnTextCell(r, 19, '', 8);

   rowCells[18] = pavGnFormulaCell(r, 18, `ROUND(SUM(I${r}:R${r}),3)`, row.asphaltTotalKm, 8);
   rowCells[20] = pavGnFormulaCell(r, 20, `ROUND(SUM(H${r}:R${r}),3)`, row.total2LaneKm, 8);
   rowCells[21] = pavGnTextCell(r, 21, row.note, 7);

   rowsXml.push(`<row r="${r}" ht="21.75" customHeight="1">${rowCells.join('')}</row>`);
  });

  const blockEnd = cursor - 1;
  const subRow = cursor++;
  subtotalRows.push(subRow);
  const sub = block.subtotal;
  const subCells = Array(22).fill('').map((_, c) => pavGnTextCell(subRow, c, '', 11));
  subCells[5] = pavGnFormulaCell(subRow, 5, `SUM(F${blockStart}:F${blockEnd})`, sub.distanceKm, 10);
  for (let i = 0; i < 11; i++) {
   const col = 7 + i;
   if (sub.surfaceByCol[i] > 0) {
    const letter = pavGnColLetter(col);
    subCells[col] = pavGnFormulaCell(subRow, col, `SUM(${letter}${blockStart}:${letter}${blockEnd})`, sub.surfaceByCol[i], 10);
   } else {
    subCells[col] = pavGnTextCell(subRow, col, '', 10);
   }
  }
  subCells[18] = pavGnFormulaCell(subRow, 18, `SUM(S${blockStart}:S${blockEnd})`, sub.asphaltTotalKm, 10);
  if (sub.saKm > 0) {
   subCells[19] = pavGnFormulaCell(subRow, 19, `SUM(T${blockStart}:T${blockEnd})`, sub.saKm, 10);
  } else {
   subCells[19] = pavGnTextCell(subRow, 19, '', 10);
  }
  subCells[20] = pavGnFormulaCell(subRow, 20, `SUM(U${blockStart}:U${blockEnd})`, sub.total2LaneKm, 10);
  rowsXml.push(`<row r="${subRow}" ht="22" customHeight="1">${subCells.join('')}</row>`);

  // Blank separator row between section blocks (and before summary totals).
  const sepRow = cursor++;
  rowsXml.push(`<row r="${sepRow}" ht="12" customHeight="1">${pavGnEmptyRowCells(sepRow, 0)}</row>`);
 }

 const buildSummaryRow = (r, label, totalObj, targetRowNums) => {
  const cells = Array(22).fill('').map((_, c) => pavGnTextCell(r, c, '', 11));
  cells[2] = pavGnTextCell(r, 2, label, 12);
  cells[5] = pavGnFormulaCell(r, 5, pavGnSumRefsFormula('F', targetRowNums), totalObj.distanceKm, 10);
  for (let i = 0; i < 11; i++) {
   const col = 7 + i;
   if (totalObj.surfaceByCol[i] > 0) {
    cells[col] = pavGnFormulaCell(r, col, pavGnSumRefsFormula(pavGnColLetter(col), targetRowNums), totalObj.surfaceByCol[i], 10);
   } else {
    cells[col] = pavGnTextCell(r, col, '', 10);
   }
  }
  cells[18] = pavGnFormulaCell(r, 18, pavGnSumRefsFormula('S', targetRowNums), totalObj.asphaltTotalKm, 10);
  if (totalObj.saKm > 0) {
   cells[19] = pavGnFormulaCell(r, 19, pavGnSumRefsFormula('T', targetRowNums), totalObj.saKm, 10);
  } else {
   cells[19] = pavGnTextCell(r, 19, '', 10);
  }
  cells[20] = pavGnFormulaCell(r, 20, pavGnSumRefsFormula('U', targetRowNums), totalObj.total2LaneKm, 10);
  return `<row r="${r}" ht="23" customHeight="1">${cells.join('')}</row>`;
 };

 const maintRow = cursor++;
 const maintRefs = sheetData.allMaintenance ? subtotalRows : maintenanceRowNums;
 rowsXml.push(buildSummaryRow(maintRow, 'รวมทางบำรุง', sheetData.maintenanceTotal, maintRefs));

 const grandRow = cursor++;
 rowsXml.push(buildSummaryRow(grandRow, 'รวมระยะทางควบคุมทั้งสิ้น', sheetData.grandTotal, subtotalRows));

 return pavGnDoc(
  `<worksheet xmlns="${pavGnNs}">` +
  `<dimension ref="A1:V${grandRow}"/>` +
  `<sheetViews><sheetView workbookViewId="0"${isFirst ? ' tabSelected="1"' : ''}/></sheetViews>` +
  '<sheetFormatPr defaultRowHeight="21"/>' +
  `<cols>${colsXml}</cols>` +
  `<sheetData>${rowsXml.join('')}</sheetData>` +
  `<mergeCells count="${pavGnHeaderMerges.length}">${pavGnHeaderMerges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` +
  '<printOptions horizontalCentered="1"/>' +
  '<pageMargins left="0.15" right="0.15" top="0.2" bottom="0.2" header="0.1" footer="0.1"/>' +
  '<pageSetup paperSize="9" scale="54" orientation="landscape"/>' +
  '</worksheet>'
 );
}

/**
 * Build the General (มาตรฐาน) pavement XLSX workbook from a model returned by `buildPavementGeneralReportModel`.
 * @param {object} model
 * @param {{ zip: (files: Record<string, string>) => any, columnScale?: number[] }} options
 * @returns {{ blob: any, filename: string, sheetNames: string[] }}
 */
export function buildPavementGeneralWorkbook(model, { zip, columnScale } = {}) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่มีข้อมูลรายงานบัญชีรายละเอียดลักษณะผิวทางสำหรับส่งออก');
 }
 const colScales = pavGnExpandScale(columnScale);
 const sheetNames = model.sheets.map(s => s.sheetName);
 const rel = (id, kind, target) => `<Relationship Id="rId${id}" Type="${pavGnRel}/${kind}" Target="${target}"/>`;
 const override = (path, type) => `<Override PartName="/${path}" ContentType="${pavGnPart}${type}+xml"/>`;

 const files = {
  '[Content_Types].xml': pavGnDoc(
   `<Types xmlns="${pavGnTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
   '<Default Extension="xml" ContentType="application/xml"/>' +
   override('xl/workbook.xml', 'sheet.main') +
   override('xl/styles.xml', 'styles') +
   model.sheets.map((_, i) => override(`xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('') +
   '</Types>'
  ),
  '_rels/.rels': pavGnDoc(`<Relationships xmlns="${pavGnPkg}">${rel(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
  'xl/workbook.xml': pavGnDoc(
   `<workbook xmlns="${pavGnNs}" xmlns:r="${pavGnRel}"><bookViews><workbookView activeTab="0"/></bookViews>` +
   `<sheets>${model.sheets.map((s, i) => `<sheet name="${pavGnXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
   '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
  ),
  'xl/_rels/workbook.xml.rels': pavGnDoc(
   `<Relationships xmlns="${pavGnPkg}">` +
   model.sheets.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join('') +
   rel(model.sheets.length + 1, 'styles', 'styles.xml') +
   '</Relationships>'
  ),
  'xl/styles.xml': pavGnStyles()
 };

 model.sheets.forEach((s, i) => {
  files[`xl/worksheets/sheet${i + 1}.xml`] = pavGnBuildSheetXml(s, i === 0, colScales);
 });

 return { blob: zip(files), filename: `${model.filenameStem}.xlsx`, sheetNames };
}
