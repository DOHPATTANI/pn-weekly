// A4 Landscape SVG/Canvas report renderer for Pavement General (22 cols) and Roadnet (18 cols).
// Prefix all private symbols with pavRd* to avoid collisions in concatenated highway-controller.js bundle.
// Zero cross-file imports so both standalone ESM and tools.mjs concatenation work identically.

const pavRdWidth = 297 * 96 / 25.4;
const pavRdHeight = 210 * 96 / 25.4;
const pavRdLeft = 20;
const pavRdRight = pavRdWidth - 20;
const pavRdSpan = pavRdRight - pavRdLeft;
const pavRdFont = 'TH SarabunPSK';
const pavRdMeasureSize = 16;

/** Reference font loaded before calling measure(text) for pavement report layouts. */
export const pavementReportFont = pavRdMeasureSize + 'px "' + pavRdFont + '"';

const pavRdEscMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const pavRdEscape = value => String(value ?? '').replace(/[&<>"']/g, c => pavRdEscMap[c]);
const pavRdSegmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });

// Mirror workbook base column widths and logical scale groups (PAVEMENT_COLUMN_WIDTH_GROUPS).
const pavRdGeneralBaseWidths = [
 11.14, 9.71, 28.43, 11.29, 10.43, 10.14, 10.71,
 9.0, 10.0, 8.43, 10.43, 9.43, 8.57, 7.71, 7.14, 7.0, 8.29, 9.14,
 10.14, 7.86, 18.0, 32.29
];
const pavRdGeneralWidthGroups = [[0], [1], [2], [3, 4], [5], [6], [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19], [20], [21]];
const pavRdGeneralSurfaceHeaders = [
 'Conc.', 'AC.', 'Mod.\nAC.', 'Cold\nMix', 'Micro\nSeal', 'Slurry\nSeal',
 'Cape\nSeal', 'D.S.T.', 'S.S.T.', 'P.M.', 'Un.Std.'
];

const pavRdRoadnetBaseWidths = [
 9.5, 9.5, 10.5, 11.5, 6.5, 7.5, 7.5, 24.125, 11.5,
 6.5, 9.5, 9.5, 14.375, 6.5, 10, 10, 10, 21
];
const pavRdRoadnetWidthGroups = [[0, 1], [2, 3], [4, 5, 6], [7, 8], [9, 10], [11, 12], [13], [14, 15, 16], [17]];
const pavRdRoadnetDefaultHeaders = [
 'เริ่ม', 'สิ้นสุด', 'ระยะทาง (กม.)', 'ระยะทางต่อ 2 ช่องจราจร (กม.)',
 'ช่อง', 'ช่องซ้าย', 'ช่องขวา', 'ประเภทฉนวนกั้นกลาง', 'ความกว้างฉนวนกั้นกลาง',
 'Eq', 'ภารกิจ', 'ประเภททาง', 'ลักษณะทาง', 'ผิว',
 'ตำบล', 'อำเภอ', 'จังหวัด', 'หมายเหตุ'
];

const pavRdValidScale = x => typeof x === 'number' && Number.isFinite(x) && x >= 0.8 && x <= 1.5;

const pavRdComputeEdges = (baseWidths, groups, columnScale) => {
 const count = baseWidths.length;
 const scales = Array(count).fill(1);
 if (Array.isArray(columnScale)) {
  if (columnScale.length === count) {
   for (let i = 0; i < count; i++) {
    if (pavRdValidScale(columnScale[i])) scales[i] = columnScale[i];
   }
  } else if (columnScale.length === groups.length) {
   groups.forEach((idxs, gi) => {
    const s = pavRdValidScale(columnScale[gi]) ? columnScale[gi] : 1;
    for (const ci of idxs) scales[ci] = s;
   });
  }
 }
 const widths = baseWidths.map((w, i) => w * scales[i]);
 const total = widths.reduce((a, b) => a + b, 0);
 const edges = [pavRdLeft];
 for (const w of widths) edges.push(edges.at(-1) + (pavRdSpan * w) / total);
 edges[edges.length - 1] = pavRdRight;
 return edges;
};

const pavRdMeasureAt = (measure, text, fontSize) => {
 const str = String(text ?? '');
 if (!str) return 0;
 return measure(str) * (fontSize / pavRdMeasureSize);
};

const pavRdFittedSize = (measure, text, colWidth, baseSize, pad = 5) => {
 const str = String(text ?? '');
 if (!str) return baseSize;
 const measured = pavRdMeasureAt(measure, str, baseSize);
 const avail = Math.max(1, colWidth - pad);
 if (measured <= avail) return baseSize;
 return Math.max(7, (baseSize * avail) / measured);
};

const pavRdWrapText = (value, maxWidth, fontSize, measure) => {
 const raw = String(value ?? '');
 if (!raw) return [''];
 const limit = Math.max(1, maxWidth);
 const lines = [];
 for (const paragraph of raw.split(/\r?\n/u)) {
  let line = '';
  const tokens = paragraph.split(/(\s+)/u).filter(Boolean);
  for (const token of tokens) {
   if (/^\s+$/u.test(token)) {
    if (line && pavRdMeasureAt(measure, line + token, fontSize) <= limit) line += token;
    else if (line) { lines.push(line.trimEnd()); line = ''; }
    continue;
   }
   if (line && pavRdMeasureAt(measure, line + token, fontSize) <= limit) { line += token; continue; }
   if (line) { lines.push(line.trimEnd()); line = ''; }
   if (pavRdMeasureAt(measure, token, fontSize) <= limit) { line = token; continue; }
   for (const { segment } of pavRdSegmenter.segment(token)) {
    const next = line ? line + segment : segment.trimStart();
    if (line && pavRdMeasureAt(measure, next, fontSize) > limit) {
     lines.push(line.trimEnd());
     line = segment.trimStart();
    } else {
     line = next;
    }
   }
  }
  lines.push(line.trimEnd());
 }
 return lines.length ? lines : [''];
};

const pavRdFmtKm = value => (typeof value === 'number' && Number.isFinite(value) ? value.toFixed(3) : '');
const pavRdFmtKmNonZero = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value.toFixed(3) : '');
const pavRdFmtIntOrBlank = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? String(value) : '');
const pavRdFmtDash = value => {
 if (value == null) return '-';
 const s = String(value).trim();
 return s === '' ? '-' : s;
};
const pavRdFmtMedianWidth = value => {
 if (value === '-' || value == null || value === '') return '-';
 return typeof value === 'number' && Number.isFinite(value) ? String(value) : String(value);
};

const pavRdMakeCanvasOps = commands => ({
 text(value, x, y, size, align = 'center', bold = false) {
  if (value !== '' && value != null) {
   commands.push({ type: 'text', text: String(value), x, y, size, align, bold });
  }
 },
 line(x, y, x2, y2) {
  commands.push({ type: 'line', x, y, x2, y2 });
 }
});

/**
 * Lay out the General (มาตรฐาน) 22-column pavement report onto A4 landscape pages.
 * Repeats the 3-row merged header (A5:V7 structure) on every page and preserves subtotals and totals.
 * @param {object} model Output of buildPavementGeneralReportModel
 * @param {(text: string) => number} measure Width measurer using pavementReportFont
 * @param {number[]} [columnScale=[]] 9-group or 22-column scale factors in [0.8..1.5]
 * @returns {{ pages: Array<{ width: number, height: number, commands: object[] }> }}
 */
export function layoutPavementGeneralReport(model, measure, columnScale = []) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 }
 const edges = pavRdComputeEdges(pavRdGeneralBaseWidths, pavRdGeneralWidthGroups, columnScale);
 const center = i => (edges[i] + edges[i + 1]) / 2;
 const colW = i => edges[i + 1] - edges[i];

 const titleY = 34;
 const subtitleY = 54;
 const tableTop = 64;
 const headerH = 54; // 3 rows x 18px
 const headRow1End = tableTop + 18;
 const headRow2End = tableTop + 36;
 const headBottom = tableTop + headerH;
 const bodyBottom = pavRdHeight - 28;
 const bodySize = 11.5;
 const headerSize = 11;
 const lineStep = 14;
 const minRowH = 20;
 const sepH = 8;

 const drawHeader = (ops, sheet) => {
  ops.text(sheet.title, pavRdWidth / 2, titleY, 18, 'center', true);
  ops.text(sheet.subtitle, pavRdWidth / 2, subtitleY, 14, 'center', true);

  // Outer horizontal borders and merged header band lines
  ops.line(edges[0], tableTop, edges[22], tableTop);
  ops.line(edges[3], headRow1End, edges[5], headRow1End);
  ops.line(edges[7], headRow1End, edges[20], headRow1End);
  ops.line(edges[0], headBottom, edges[22], headBottom);

  // Vertical header dividers matching merged spans A5:V7
  for (let i = 0; i <= 22; i++) {
   const startY = i === 4 || (i >= 8 && i <= 19) ? headRow1End : tableTop;
   ops.line(edges[i], startY, edges[i], headBottom);
  }

  // Helper to center wrapped lines inside a header cell box
  const boxLabel = (label, xLeft, xRight, yTop, yBottom, size = headerSize) => {
   const lines = label.includes('\n') ? label.split('\n') : pavRdWrapText(label, xRight - xLeft - 4, size, measure);
   const startY = (yTop + yBottom) / 2 - ((lines.length - 1) * (size + 1)) / 2 + size * 0.34;
   const cx = (xLeft + xRight) / 2;
   lines.forEach((ln, idx) => {
    const fs = pavRdFittedSize(measure, ln, xRight - xLeft, size, 3);
    ops.text(ln, cx, startY + idx * (size + 1), fs, 'center', true);
   });
  };

  boxLabel('ทางหลวง\nหมายเลข', edges[0], edges[1], tableTop, headBottom);
  boxLabel('หมายเลข\nควบคุม', edges[1], edges[2], tableTop, headBottom);
  boxLabel('ตอน', edges[2], edges[3], tableTop, headBottom);
  boxLabel('ระหว่าง', edges[3], edges[5], tableTop, headRow1End);
  boxLabel('กม.', edges[3], edges[4], headRow1End, headBottom);
  boxLabel('กม.', edges[4], edges[5], headRow1End, headBottom);
  boxLabel('ระยะทางจริง\n(กม.)', edges[5], edges[6], tableTop, headBottom);
  boxLabel('จำนวน\nช่องจราจร', edges[6], edges[7], tableTop, headBottom);
  boxLabel('ชนิดผิวทางต่อ 2 ช่องจราจร', edges[7], edges[20], tableTop, headRow1End);

  pavRdGeneralSurfaceHeaders.forEach((label, idx) => {
   if (idx === 10) {
    // R6: Un.Std., R7: P.M. (matching Excel template R6/R7)
    boxLabel('Un.Std.', edges[17], edges[18], headRow1End, headRow2End, 10.5);
    boxLabel('P.M.', edges[17], edges[18], headRow2End, headBottom, 10.5);
   } else {
    boxLabel(label, edges[7 + idx], edges[8 + idx], headRow1End, headBottom, 10.5);
   }
  });

  boxLabel('รวมผิว\nลาดยาง', edges[18], edges[19], headRow1End, headBottom, 10.5);
  boxLabel('S.A.', edges[19], edges[20], headRow1End, headBottom, 10.5);
  boxLabel('รวมระยะทางต่อ\n2 ช่องจราจร', edges[20], edges[21], tableTop, headBottom, 10.5);
  boxLabel('หมายเหตุ', edges[21], edges[22], tableTop, headBottom);
 };

 const drawFullGridRowLines = (ops, yTop, yBottom) => {
  ops.line(edges[0], yBottom, edges[22], yBottom);
  for (let i = 0; i <= 22; i++) ops.line(edges[i], yTop, edges[i], yBottom);
 };

 const drawTotalRow = (ops, yTop, rowH, label, totalObj) => {
  const baseline = yTop + rowH / 2 + bodySize * 0.34;
  if (label) {
   const fs = pavRdFittedSize(measure, label, colW(2), bodySize, 6);
   ops.text(label, edges[2] + 4, baseline, fs, 'left', true);
  }
  const fTxt = pavRdFmtKm(totalObj.distanceKm);
  ops.text(fTxt, edges[6] - 3, baseline, pavRdFittedSize(measure, fTxt, colW(5), bodySize, 4), 'right', true);
  for (let i = 0; i < 11; i++) {
   const txt = pavRdFmtKmNonZero(totalObj.surfaceByCol[i]);
   if (txt) {
    ops.text(txt, edges[8 + i] - 2.5, baseline, pavRdFittedSize(measure, txt, colW(7 + i), bodySize, 3), 'right', true);
   }
  }
  const sTxt = pavRdFmtKm(totalObj.asphaltTotalKm);
  ops.text(sTxt, edges[19] - 2.5, baseline, pavRdFittedSize(measure, sTxt, colW(18), bodySize, 3), 'right', true);
  const tTxt = pavRdFmtKmNonZero(totalObj.saKm);
  if (tTxt) {
   ops.text(tTxt, edges[20] - 2.5, baseline, pavRdFittedSize(measure, tTxt, colW(19), bodySize, 3), 'right', true);
  }
  const uTxt = pavRdFmtKm(totalObj.total2LaneKm);
  ops.text(uTxt, edges[21] - 3, baseline, pavRdFittedSize(measure, uTxt, colW(20), bodySize, 4), 'right', true);
  drawFullGridRowLines(ops, yTop, yTop + rowH);
 };

 const pages = [];
 for (const sheet of model.sheets) {
  const nonEmptyBlocks = (sheet.sectionBlocks || []).filter(b => Array.isArray(b.rows) && b.rows.length > 0);
  if (!nonEmptyBlocks.length) continue;

  let cur = null;
  const openPage = () => {
   const commands = [];
   const ops = pavRdMakeCanvasOps(commands);
   drawHeader(ops, sheet);
   cur = { commands, ops, y: headBottom, hasRows: false };
   pages.push(cur);
  };
  openPage();

  for (let bi = 0; bi < nonEmptyBlocks.length; bi++) {
   const block = nonEmptyBlocks[bi];
   if (bi > 0 && cur.hasRows) {
    if (cur.y + sepH + minRowH > bodyBottom) {
     openPage();
    } else {
     cur.y += sepH;
     // Draw top rule for the next block after the blank gap
     cur.ops.line(edges[0], cur.y, edges[22], cur.y);
    }
   }

   let showSectionHeader = true;
   for (let ri = 0; ri < block.rows.length; ri++) {
    const row = block.rows[ri];
    const isContinued = ri > 0 && showSectionHeader;
    const secNameText = showSectionHeader ? block.sectionName + (isContinued ? ' (ต่อ)' : '') : '';
    const nameLines = secNameText ? pavRdWrapText(secNameText, colW(2) - 8, bodySize, measure) : [''];
    const noteLines = row.note ? pavRdWrapText(row.note, colW(21) - 8, bodySize, measure) : [''];
    const rowH = Math.max(minRowH, Math.max(nameLines.length, noteLines.length) * lineStep + 6);

    if (cur.y + rowH > bodyBottom && cur.hasRows) {
     openPage();
     const contLines = ri > 0 ? pavRdWrapText(block.sectionName + ' (ต่อ)', colW(2) - 8, bodySize, measure) : nameLines;
     const contH = Math.max(minRowH, Math.max(contLines.length, noteLines.length) * lineStep + 6);
     if (cur.y + contH > bodyBottom) throw new Error('ข้อมูลในแถวบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
     drawDataRow(cur.ops, cur.y, contH, block, row, contLines, noteLines, true);
     cur.y += contH;
     cur.hasRows = true;
     showSectionHeader = false;
     continue;
    }
    if (cur.y + rowH > bodyBottom) throw new Error('ข้อมูลในแถวบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
    drawDataRow(cur.ops, cur.y, rowH, block, row, nameLines, noteLines, showSectionHeader);
    cur.y += rowH;
    cur.hasRows = true;
    showSectionHeader = false;
   }

   // Subtotal row for the section block
   if (cur.y + minRowH > bodyBottom) openPage();
   drawTotalRow(cur.ops, cur.y, minRowH, `รวมตอน ${block.sectionCode}`, block.subtotal);
   cur.y += minRowH;
  }

  // Final maintenance & grand totals kept together when possible
  const summaryH = minRowH * 2;
  if (cur.y + sepH + summaryH > bodyBottom) {
   openPage();
  } else {
   cur.y += sepH;
   cur.ops.line(edges[0], cur.y, edges[22], cur.y);
  }
  drawTotalRow(cur.ops, cur.y, minRowH, 'รวมทางบำรุง', sheet.maintenanceTotal);
  cur.y += minRowH;
  drawTotalRow(cur.ops, cur.y, minRowH, 'รวมระยะทางควบคุมทั้งสิ้น', sheet.grandTotal);
  cur.y += minRowH;
 }

 function drawDataRow(ops, yTop, rowH, block, row, nameLines, noteLines, showHeader) {
  const baseline = yTop + Math.min(rowH / 2 + bodySize * 0.34, 14.5);
  if (showHeader) {
   ops.text(block.routeCode, center(0), baseline, pavRdFittedSize(measure, block.routeCode, colW(0), bodySize, 3), 'center');
   ops.text(block.sectionCode, center(1), baseline, pavRdFittedSize(measure, block.sectionCode, colW(1), bodySize, 3), 'center');
   nameLines.forEach((ln, idx) => {
    const y = nameLines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
    ops.text(ln, edges[2] + 4, y, pavRdFittedSize(measure, ln, colW(2), bodySize, 6), 'left');
   });
  }
  ops.text(row.kmStartLabel, center(3), baseline, pavRdFittedSize(measure, row.kmStartLabel, colW(3), bodySize, 3), 'center');
  ops.text(row.kmEndLabel, center(4), baseline, pavRdFittedSize(measure, row.kmEndLabel, colW(4), bodySize, 3), 'center');
  const fTxt = pavRdFmtKm(row.distanceKm);
  ops.text(fTxt, edges[6] - 3, baseline, pavRdFittedSize(measure, fTxt, colW(5), bodySize, 4), 'right');
  const gTxt = pavRdFmtIntOrBlank(row.lanesTotal);
  if (gTxt) ops.text(gTxt, center(6), baseline, pavRdFittedSize(measure, gTxt, colW(6), bodySize, 3), 'center');

  for (let i = 0; i < 11; i++) {
   const txt = pavRdFmtKmNonZero(row.surfaceByCol[i]);
   if (txt) {
    ops.text(txt, edges[8 + i] - 2.5, baseline, pavRdFittedSize(measure, txt, colW(7 + i), bodySize, 3), 'right');
   }
  }
  const sTxt = pavRdFmtKm(row.asphaltTotalKm);
  ops.text(sTxt, edges[19] - 2.5, baseline, pavRdFittedSize(measure, sTxt, colW(18), bodySize, 3), 'right');
  const tTxt = pavRdFmtKmNonZero(row.saKm);
  if (tTxt) {
   ops.text(tTxt, edges[20] - 2.5, baseline, pavRdFittedSize(measure, tTxt, colW(19), bodySize, 3), 'right');
  }
  const uTxt = pavRdFmtKm(row.total2LaneKm);
  ops.text(uTxt, edges[21] - 3, baseline, pavRdFittedSize(measure, uTxt, colW(20), bodySize, 4), 'right');

  noteLines.forEach((ln, idx) => {
   if (!ln) return;
   const y = noteLines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
   ops.text(ln, edges[21] + 4, y, pavRdFittedSize(measure, ln, colW(21), bodySize, 6), 'left');
  });
  drawFullGridRowLines(ops, yTop, yTop + rowH);
 }

 if (!pages.length) throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 const total = pages.length;
 const dateFooter = model.dateLabel ? `ข้อมูล ณ วันที่ ${model.dateLabel}` : '';
 return {
  pages: pages.map((p, i) => {
   p.ops.text(`หน้าที่ ${i + 1}/${total}`, pavRdRight, 20, 12, 'right', false);
   if (dateFooter) p.ops.text(dateFooter, pavRdRight, pavRdHeight - 12, 11, 'right', false);
   return { width: pavRdWidth, height: pavRdHeight, commands: p.commands };
  })
 };
}

/**
 * Lay out the Roadnet 18-column pavement report onto A4 landscape pages (1+ page per control section).
 * Displays '-' for blank fields and renders the 'รวม' row summing columns C and D.
 * @param {object} model Output of buildPavementRoadnetReportModel
 * @param {(text: string) => number} measure Width measurer using pavementReportFont
 * @param {number[]} [columnScale=[]] 9-group or 18-column scale factors in [0.8..1.5]
 * @returns {{ pages: Array<{ width: number, height: number, commands: object[] }> }}
 */
export function layoutPavementRoadnetReport(model, measure, columnScale = []) {
 if (!model || !Array.isArray(model.sheets) || !model.sheets.length) {
  throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 }
 const edges = pavRdComputeEdges(pavRdRoadnetBaseWidths, pavRdRoadnetWidthGroups, columnScale);
 const center = i => (edges[i] + edges[i + 1]) / 2;
 const colW = i => edges[i + 1] - edges[i];

 const bodySize = 11.5;
 const headerSize = 11;
 const lineStep = 14.5;
 const headerLineStep = 13.5;
 const minRowH = 21;
 const bodyBottom = pavRdHeight - 28;
 // Alignment per column index A..R: C,D right; H,J,K,L,M,O,P,Q,R left; rest center.
 const leftCols = new Set([7, 17]);
 const rightCols = new Set([2, 3]);

 const pages = [];
 for (const sheet of model.sheets) {
  const headers = Array.isArray(sheet.headers) && sheet.headers.length === 18 ? sheet.headers : pavRdRoadnetDefaultHeaders;
  const wrappedHeaders = headers.map((label, i) => pavRdWrapText(label, colW(i) - 6, headerSize, measure));
  const headerH = Math.max(38, Math.max(...wrappedHeaders.map(lines => lines.length)) * headerLineStep + 10);
  const subtitleLines = pavRdWrapText(sheet.subtitle, pavRdSpan - 12, 14, measure);
  const tableTop = Math.max(66, 48 + subtitleLines.length * 18 + 6);
  const headBottom = tableTop + headerH;
  if (headBottom + minRowH > bodyBottom) {
   throw new Error('หัวรายงานบัญชีผิวทางยาวเกินพื้นที่หน้ากระดาษ');
  }

  const drawHeader = (ops, continued) => {
   ops.text(sheet.title + (continued ? ' (ต่อ)' : ''), pavRdWidth / 2, 32, 18, 'center', true);
   subtitleLines.forEach((ln, idx) => {
    ops.text(ln, pavRdWidth / 2, 52 + idx * 18, 14, 'center', true);
   });
   ops.line(edges[0], tableTop, edges[18], tableTop);
   ops.line(edges[0], headBottom, edges[18], headBottom);
   for (let i = 0; i <= 18; i++) ops.line(edges[i], tableTop, edges[i], headBottom);
   wrappedHeaders.forEach((lines, i) => {
    const startY = tableTop + headerH / 2 - ((lines.length - 1) * headerLineStep) / 2 + headerSize * 0.34;
    lines.forEach((ln, idx) => {
     const fs = pavRdFittedSize(measure, ln, colW(i), headerSize, 3);
     ops.text(ln, center(i), startY + idx * headerLineStep, fs, 'center', true);
    });
   });
  };

  const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
  const formattedRows = rows.map(r => [
   pavRdFmtDash(r.kmStartLabel),
   pavRdFmtDash(r.kmEndLabel),
   pavRdFmtKm(r.distanceKm),
   pavRdFmtKm(r.twoLaneKm),
   pavRdFmtIntOrBlank(r.lanesTotal) || '-',
   pavRdFmtIntOrBlank(r.lanesLeft) || '-',
   pavRdFmtIntOrBlank(r.lanesRight) || '-',
   pavRdFmtDash(r.medianType),
   pavRdFmtMedianWidth(r.medianWidth),
   pavRdFmtDash(r.eq),
   pavRdFmtDash(r.mission),
   pavRdFmtDash(r.roadType),
   pavRdFmtDash(r.roadForm),
   pavRdFmtDash(r.surfaceType),
   pavRdFmtDash(r.tambon),
   pavRdFmtDash(r.amphoe),
   pavRdFmtDash(r.province),
   pavRdFmtDash(r.note)
  ]);

  let cur = null;
  const openPage = continued => {
   const commands = [];
   const ops = pavRdMakeCanvasOps(commands);
   drawHeader(ops, continued);
   cur = { commands, ops, y: headBottom, hasRows: false };
   pages.push(cur);
  };
  openPage(false);

  for (let ri = 0; ri < formattedRows.length; ri++) {
   const vals = formattedRows[ri];
   const wrapped = vals.map((v, ci) =>
    leftCols.has(ci) ? pavRdWrapText(v, colW(ci) - 8, bodySize, measure) : [v]
   );
   const rowH = Math.max(minRowH, Math.max(...wrapped.map(ls => ls.length)) * lineStep + 6);
   if (cur.y + rowH > bodyBottom && cur.hasRows) {
    openPage(true);
   }
   if (cur.y + rowH > bodyBottom) throw new Error('ข้อมูลในแถว Roadnet ยาวเกินพื้นที่หน้ากระดาษ');

   const yTop = cur.y;
   const yBottom = yTop + rowH;
   wrapped.forEach((lines, ci) => {
    lines.forEach((ln, idx) => {
     if (!ln) return;
     const y = lines.length === 1 ? yTop + rowH / 2 + bodySize * 0.34 : yTop + 13 + idx * lineStep;
     if (rightCols.has(ci)) {
      opsText(ln, edges[ci + 1] - 3, y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 4), 'right');
     } else if (leftCols.has(ci)) {
      opsText(ln, edges[ci] + 4, y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 6), 'left');
     } else {
      opsText(ln, center(ci), y, pavRdFittedSize(measure, ln, colW(ci), bodySize, 4), 'center');
     }
    });
   });
   function opsText(txt, x, y, fs, align) {
    cur.ops.text(txt, x, y, fs, align, false);
   }
   cur.ops.line(edges[0], yBottom, edges[18], yBottom);
   for (let i = 0; i <= 18; i++) cur.ops.line(edges[i], yTop, edges[i], yBottom);
   cur.y = yBottom;
   cur.hasRows = true;
  }

  // Total row ("รวม") merging A..B, summing C and D.
  if (cur.y + minRowH > bodyBottom && cur.hasRows) openPage(true);
  const tyTop = cur.y;
  const tyBot = tyTop + minRowH;
  const tyBase = tyTop + minRowH / 2 + bodySize * 0.34;
  cur.ops.text('รวม', (edges[0] + edges[2]) / 2, tyBase, bodySize, 'center', true);
  const cTot = pavRdFmtKm(sheet.totalDistanceKm);
  const dTot = pavRdFmtKm(sheet.totalTwoLaneKm);
  cur.ops.text(cTot, edges[3] - 3, tyBase, pavRdFittedSize(measure, cTot, colW(2), bodySize, 4), 'right', true);
  cur.ops.text(dTot, edges[4] - 3, tyBase, pavRdFittedSize(measure, dTot, colW(3), bodySize, 4), 'right', true);
  cur.ops.line(edges[0], tyBot, edges[18], tyBot);
  for (let i = 0; i <= 18; i++) {
   if (i === 1) continue; // A:B merged for "รวม"
   cur.ops.line(edges[i], tyTop, edges[i], tyBot);
  }
  cur.y = tyBot;
 }

 if (!pages.length) throw new Error('ไม่พบรายการบัญชีผิวทางตามตัวกรอง');
 const total = pages.length;
 const dateFooter = model.dateLabel ? `ข้อมูล ณ วันที่ ${model.dateLabel}` : '';
 return {
  pages: pages.map((p, i) => {
   p.ops.text(`หน้าที่ ${i + 1}/${total}`, pavRdRight, 20, 12, 'right', false);
   if (dateFooter) p.ops.text(dateFooter, pavRdRight, pavRdHeight - 12, 11, 'right', false);
   return { width: pavRdWidth, height: pavRdHeight, commands: p.commands };
  })
 };
}

/** Existing documentImageBlobs() consumes the same physical A4 landscape pages as iframe print. */
export function pavementImageDocument(layout) {
 return layout;
}

/** Render A4 landscape SVG pages isolated with .pavement-report-paper so portrait ROW print CSS does not collide. */
export function pavementReportHTML({ pages }) {
 const css = '<style>@page pavementLandscapePage{size:A4 landscape;margin:0}.pavement-report-paper{display:block;width:297mm;height:210mm;background:#fff;color:#000;flex:none}.pavement-report-paper svg{display:block;width:100%;height:100%}@media print{body.p301-print-body:has(.pavement-report-paper){page:pavementLandscapePage;margin:0;padding:0}.pavement-report-paper{break-inside:avoid}.pavement-report-paper+.pavement-report-paper{break-before:page}}</style>';
 return css + pages.map(({ width, height, commands }, i) =>
  `<section class="pavement-report-paper" aria-label="หน้าที่ ${i + 1}/${pages.length}"><svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" font-family="${pavRdFont}" fill="currentColor">${commands.map(c =>
   c.type === 'line'
    ? `<line x1="${c.x}" y1="${c.y}" x2="${c.x2}" y2="${c.y2}" stroke="currentColor" stroke-width=".7"/>`
    : `<text x="${c.x}" y="${c.y}" font-size="${c.size}" font-weight="${c.bold ? 700 : 400}" text-anchor="${c.align === 'left' ? 'start' : c.align === 'right' ? 'end' : 'middle'}">${pavRdEscape(c.text)}</text>`
  ).join('')}</svg></section>`
 ).join('');
}
