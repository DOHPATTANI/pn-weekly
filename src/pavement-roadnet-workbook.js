// Roadnet pavement XLSX workbook builder (18 columns A..R, A4 landscape).
// Prefix all private symbols with pavRn* to avoid collisions in concatenated highway-controller.js bundle.

const pavRnNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const pavRnRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pavRnPkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const pavRnTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
const pavRnPart = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const pavRnBaseWidths = [9.5, 9.5, 10.5, 11.5, 6.5, 7.5, 7.5, 24.125, 11.5, 6.5, 9.5, 9.5, 14.375, 6.5, 10, 10, 10, 21];
const pavRnWidthGroups = [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]];
const pavRnExpandScale = columnScale => {
 const ones = Array(18).fill(1);
 const ok = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;
 if (!Array.isArray(columnScale)) return ones;
 if (columnScale.length === 18 && columnScale.every(ok)) return columnScale.slice();
 if (columnScale.length === pavRnWidthGroups.length && columnScale.every(ok)) {
  const out = ones.slice();
  pavRnWidthGroups.forEach((idxs, gi) => idxs.forEach(ci => { out[ci] = columnScale[gi]; }));
  return out;
 }
 return ones;
};

const pavRnXml = value => String(value ?? '')
 .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
 .replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
const pavRnDoc = text => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text;
const pavRnColLetter = index => String.fromCharCode(65 + index);
const pavRnFmtNum = n => (Number.isFinite(n) ? String(n) : '0');

function pavRnStyles() {
 const font = (name, size, bold = false) =>
  `<font>${bold ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF000000"/><name val="${name}"/><family val="2"/></font>`;
 const fonts = [
  font('Tahoma', 11, false),       // 0
  font('TH SarabunPSK', 14, false), // 1
  font('TH SarabunPSK', 14, true),  // 2
  font('TH SarabunPSK', 16, true)   // 3
 ];
 const borderDef = edges =>
  '<border>' + ['left', 'right', 'top', 'bottom', 'diagonal']
   .map(edge => (edges.includes(edge[0]) ? `<${edge} style="thin"><color auto="1"/></${edge}>` : `<${edge}/>`))
   .join('') + '</border>';
 const borders = [borderDef(''), borderDef('lrtb')];
 const numFmts = '<numFmts count="2"><numFmt numFmtId="164" formatCode="0.000"/><numFmt numFmtId="165" formatCode="0.00"/></numFmts>';
 // [fontId, borderId, horizontal, vertical, wrapText, numFmtId]
 const xfDefs = [
  [0, 0, '', '', false, 0],            // 0 default
  [3, 0, 'center', 'center', false, 0], // 1 title
  [2, 0, 'center', 'center', false, 0], // 2 subtitle
  [2, 1, 'center', 'center', true, 0],  // 3 header
  [1, 1, 'center', 'center', true, 0],  // 4 body center text
  [1, 1, 'left', 'center', true, 0],    // 5 body left text
  [1, 1, 'right', 'center', false, 164],// 6 body km 0.000
  [1, 1, 'center', 'center', false, 165],// 7 body median width 0.00
  [1, 1, 'center', 'center', false, 0], // 8 body integer/dash
  [2, 1, 'center', 'center', false, 0], // 9 total label
  [2, 1, 'right', 'center', false, 164] // 10 total km 0.000
 ];
 const xfs = xfDefs.map(([f, b, h, v, w, fmt]) =>
  `<xf numFmtId="${fmt}" fontId="${f}" fillId="0" borderId="${b}" xfId="0"${f ? ' applyFont="1"' : ''}${b ? ' applyBorder="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}${h ? ` applyAlignment="1"><alignment horizontal="${h}"${v ? ` vertical="${v}"` : ''}${w ? ' wrapText="1"' : ''}/></xf>` : '/>'}`
 );
 return pavRnDoc(
  `<styleSheet xmlns="${pavRnNs}">${numFmts}<fonts count="${fonts.length}">${fonts.join('')}</fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  `<borders count="${borders.length}">${borders.join('')}</borders>` +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 );
}

const pavRnTextCell = (r, c, value, style) => {
 const ref = `${pavRnColLetter(c)}${r}`;
 if (value === '' || value == null) return `<c r="${ref}" s="${style}"/>`;
 return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${pavRnXml(value)}</t></is></c>`;
};

const pavRnNumCell = (r, c, value, style) => {
 const ref = `${pavRnColLetter(c)}${r}`;
 if (value === '' || value == null || typeof value !== 'number' || !Number.isFinite(value)) {
  return pavRnTextCell(r, c, value ?? '-', style);
 }
 return `<c r="${ref}" s="${style}"><v>${pavRnFmtNum(value)}</v></c>`;
};

const pavRnFormulaCell = (r, c, formula, cachedValue, style) =>
 `<c r="${pavRnColLetter(c)}${r}" s="${style}"><f>${pavRnXml(formula)}</f><v>${pavRnFmtNum(cachedValue)}</v></c>`;

function pavRnBuildSheetXml(sheetData, isFirst, colScales) {
 const colsXml = pavRnBaseWidths
  .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${(w * (colScales[i] ?? 1)).toFixed(3)}" customWidth="1"/>`)
  .join('');

 const rowsXml = [];
 const blankStyledRow = (r, style = 0, ht = null) =>
  `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${Array.from({ length: 18 }, (_, c) => pavRnTextCell(r, c, '', style)).join('')}</row>`;

 rowsXml.push(blankStyledRow(1, 0, 12));
 rowsXml.push(`<row r="2" ht="24" customHeight="1">${pavRnTextCell(2, 0, sheetData.title, 1)}</row>`);
 rowsXml.push(`<row r="3" ht="22" customHeight="1">${pavRnTextCell(3, 0, sheetData.subtitle, 2)}</row>`);
 rowsXml.push(blankStyledRow(4, 0, 10));

 const headerCells = sheetData.headers.map((h, c) => pavRnTextCell(5, c, h, 3)).join('');
 rowsXml.push(`<row r="5" ht="57.75" customHeight="1">${headerCells}</row>`);

 const dataStart = 6;
 sheetData.rows.forEach((row, idx) => {
  const r = dataStart + idx;
  const distFormula = `ROUND(SUBSTITUTE(B${r},"+",".")-SUBSTITUTE(A${r},"+","."),3)`;
  const twoLaneFormula = `ROUND(C${r}*E${r}/2,3)`;
  const cells = [
   pavRnTextCell(r, 0, row.kmStartLabel, 4),
   pavRnTextCell(r, 1, row.kmEndLabel, 4),
   pavRnFormulaCell(r, 2, distFormula, row.distanceKm, 6),
   pavRnFormulaCell(r, 3, twoLaneFormula, row.twoLaneKm, 6),
   row.lanesTotal == null ? pavRnTextCell(r, 4, '-', 8) : pavRnNumCell(r, 4, row.lanesTotal, 8),
   row.lanesLeft == null ? pavRnTextCell(r, 5, '-', 8) : pavRnNumCell(r, 5, row.lanesLeft, 8),
   row.lanesRight == null ? pavRnTextCell(r, 6, '-', 8) : pavRnNumCell(r, 6, row.lanesRight, 8),
   pavRnTextCell(r, 7, row.medianType, 5),
   typeof row.medianWidth === 'number' ? pavRnNumCell(r, 8, row.medianWidth, 7) : pavRnTextCell(r, 8, row.medianWidth, 4),
   pavRnTextCell(r, 9, row.eq, 4),
   pavRnTextCell(r, 10, row.mission, 4),
   pavRnTextCell(r, 11, row.roadType, 4),
   pavRnTextCell(r, 12, row.roadForm, 4),
   pavRnTextCell(r, 13, row.surfaceType, 4),
   pavRnTextCell(r, 14, row.tambon, 4),
   pavRnTextCell(r, 15, row.amphoe, 4),
   pavRnTextCell(r, 16, row.province, 4),
   pavRnTextCell(r, 17, row.note, 5)
  ];
  rowsXml.push(`<row r="${r}" ht="21.75" customHeight="1">${cells.join('')}</row>`);
 });

 const dataEnd = dataStart + sheetData.rows.length - 1;
 const totalRow = Math.max(dataStart, dataEnd + 1);
 const totalDistFormula = sheetData.rows.length ? `SUM(C${dataStart}:C${dataEnd})` : '0';
 const totalTwoLaneFormula = sheetData.rows.length ? `SUM(D${dataStart}:D${dataEnd})` : '0';
 const totalCells = [
  pavRnTextCell(totalRow, 0, 'รวม', 9),
  pavRnTextCell(totalRow, 1, '', 9),
  pavRnFormulaCell(totalRow, 2, totalDistFormula, sheetData.totalDistanceKm, 10),
  pavRnFormulaCell(totalRow, 3, totalTwoLaneFormula, sheetData.totalTwoLaneKm, 10),
  ...Array.from({ length: 14 }, (_, i) => pavRnTextCell(totalRow, 4 + i, '', 9))
 ];
 rowsXml.push(`<row r="${totalRow}" ht="22" customHeight="1">${totalCells.join('')}</row>`);

 const merges = ['A1:R1', 'A2:R2', 'A3:R3', 'A4:R4', `A${totalRow}:B${totalRow}`];
 return pavRnDoc(
  `<worksheet xmlns="${pavRnNs}">` +
  `<dimension ref="A1:R${totalRow}"/>` +
  `<sheetViews><sheetView workbookViewId="0"${isFirst ? ' tabSelected="1"' : ''}/></sheetViews>` +
  '<sheetFormatPr defaultRowHeight="21"/>' +
  `<cols>${colsXml}</cols>` +
  `<sheetData>${rowsXml.join('')}</sheetData>` +
  `<mergeCells count="${merges.length}">${merges.map(ref => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` +
  '<printOptions horizontalCentered="1"/>' +
  '<pageMargins left="0.2" right="0.2" top="0.25" bottom="0.25" header="0.15" footer="0.15"/>' +
  '<pageSetup paperSize="9" scale="72" orientation="landscape"/>' +
  '</worksheet>'
 );
}

/**
 * Build the Roadnet pavement XLSX workbook from a model returned by `buildPavementRoadnetReportModel`.
 * @param {object} model
 * @param {{ zip: (files: Record<string, string>) => any, columnScale?: number[] }} options
 * @returns {{ blob: any, filename: string, sheetNames: string[] }}
 */
export function buildPavementRoadnetWorkbook(model, { zip, columnScale } = {}) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่มีข้อมูลรายงานบัญชีลักษณะผิวทาง (Roadnet) สำหรับส่งออก');
 }
 const colScales = pavRnExpandScale(columnScale);
 const sheetNames = model.sheets.map(s => s.sheetName);
 const rel = (id, kind, target) => `<Relationship Id="rId${id}" Type="${pavRnRel}/${kind}" Target="${target}"/>`;
 const override = (path, type) => `<Override PartName="/${path}" ContentType="${pavRnPart}${type}+xml"/>`;

 const files = {
  '[Content_Types].xml': pavRnDoc(
   `<Types xmlns="${pavRnTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
   '<Default Extension="xml" ContentType="application/xml"/>' +
   override('xl/workbook.xml', 'sheet.main') +
   override('xl/styles.xml', 'styles') +
   model.sheets.map((_, i) => override(`xl/worksheets/sheet${i + 1}.xml`, 'worksheet')).join('') +
   '</Types>'
  ),
  '_rels/.rels': pavRnDoc(`<Relationships xmlns="${pavRnPkg}">${rel(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`),
  'xl/workbook.xml': pavRnDoc(
   `<workbook xmlns="${pavRnNs}" xmlns:r="${pavRnRel}"><bookViews><workbookView activeTab="0"/></bookViews>` +
   `<sheets>${model.sheets.map((s, i) => `<sheet name="${pavRnXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>` +
   '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'
  ),
  'xl/_rels/workbook.xml.rels': pavRnDoc(
   `<Relationships xmlns="${pavRnPkg}">` +
   model.sheets.map((_, i) => rel(i + 1, 'worksheet', `worksheets/sheet${i + 1}.xml`)).join('') +
   rel(model.sheets.length + 1, 'styles', 'styles.xml') +
   '</Relationships>'
  ),
  'xl/styles.xml': pavRnStyles()
 };

 model.sheets.forEach((s, i) => {
  files[`xl/worksheets/sheet${i + 1}.xml`] = pavRnBuildSheetXml(s, i === 0, colScales);
 });

 return { blob: zip(files), filename: `${model.filenameStem}.xlsx`, sheetNames };
}
