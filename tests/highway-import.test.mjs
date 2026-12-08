import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import * as Import from '../src/highway-import.js';
import * as Rules from '../src/highway-rules.js';
import { selectPavementViewModel } from '../src/highway-selectors.js';

const makeContext = () => {
 const fixtures = Rules.createPhase1SyntheticFixtures();
 return {
  routes: fixtures.routes,
  sections: fixtures.sections,
  surveyYear: 2568
 };
};

test('DEFAULT_IMPORT_MAPPING and validateImportMapping enforce explicit mapping without mutating input or silently guessing', () => {
 assert.equal(Import.HIGHWAY_IMPORT_MAX_FEATURES, 25000);
 assert.equal(Import.DEFAULT_IMPORT_MAPPING.fields.route_code.required, true);
 assert.equal(Import.DEFAULT_IMPORT_MAPPING.fields.section_code.required, true);
 assert.equal(Import.DEFAULT_IMPORT_MAPPING.fields.km_start.required, true);
 assert.equal(Import.DEFAULT_IMPORT_MAPPING.fields.km_end.required, true);

 const custom = {
  maxFeatures: 500,
  fields: {
   route_code: { source: 'สายทาง_กำหนดเอง' },
   surface_type: { aliases: ['ผิวถนน'] }
  }
 };
 const snap = structuredClone(custom);
 const vOk = Import.validateImportMapping(custom);
 assert.deepEqual(custom, snap);
 assert.equal(vOk.valid, true);
 assert.equal(vOk.mapping.maxFeatures, 500);
 assert.equal(vOk.mapping.fields.route_code.source, 'สายทาง_กำหนดเอง');
 assert.equal(vOk.mapping.fields.route_code.required, true);

 const vBad = Import.validateImportMapping({
  maxFeatures: 30000,
  fields: {
   route_code: { aliases: [], source: '' },
   mystery_col: { aliases: ['x'] }
  }
 });
 assert.equal(vBad.valid, false);
 assert(vBad.errors.includes('invalid_max_features'));
 assert(vBad.errors.includes('no_aliases:route_code'));
 assert(vBad.errors.includes('unknown_field:mystery_col'));

 // Unmapped required fields produce errors, never silent guess
 const resMissing = Import.resolveImportColumns(['route_code', 'unknown_1', 'unknown_2']);
 assert(resMissing.errors.includes('missing_required_field:section_code'));
 assert(resMissing.errors.includes('missing_required_field:km_start'));
 assert(resMissing.errors.includes('missing_required_field:km_end'));
 assert(resMissing.warnings.includes('unmapped_column:unknown_1'));

 // Ambiguous column match produces error
 const resAmbiguous = Import.resolveImportColumns(['route_code', 'สายทาง', 'section_code', 'km_start', 'km_end']);
 assert(resAmbiguous.errors.some(e => e.startsWith('ambiguous_mapping:route_code:')));
});

test('parseRowCsv handles UTF-8 BOM, Thai text, RFC4180 quotes/newlines, delimiter autodetect, and malformed CSV', () => {
 const csvComma = '\uFEFFหมายเลขทางหลวง,ตอนควบคุม,กม.เริ่มต้น,กม.สิ้นสุด,ฝั่ง,ความกว้างเขตทางซ้าย,ความกว้างเขตทางขวา,อ้างอิงกฎหมาย,ชื่อตอน\r\n'
  + '0043,0302,0+000,1+250,ซ้าย,20,25,"พรฎ. 2510\n""ฉบับเพิ่มเติม""","มะพร้าวต้นเดียว–ปูยุดบารู"\r\n'
  + '43,0302,94+952,98+427,ขวา,30,30,"ปกติ, ไม่มีหมายเหตุ",ทดสอบ\r\n';
 const pComma = Import.parseRowCsv(csvComma);
 assert.equal(pComma.format, 'csv');
 assert.equal(pComma.delimiter, ',');
 assert.deepEqual(pComma.errors, []);
 assert.equal(pComma.records.length, 2);
 assert.equal(pComma.records[0].fields.route_code, '0043');
 assert.equal(pComma.records[0].fields.km_start, '0+000');
 assert.equal(pComma.records[0].fields.side, 'ซ้าย');
 assert.equal(pComma.records[0].fields.legal_reference, 'พรฎ. 2510\n"ฉบับเพิ่มเติม"');
 assert.equal(pComma.records[0].fields.name, 'มะพร้าวต้นเดียว–ปูยุดบารู');

 // Semicolon delimiter with comma inside quoted header
 const csvSemi = '"route,no";section_code;km_start;km_end\n0042;0100;0+000;2+500\n';
 const pSemi = Import.parseRowCsv(csvSemi, { fields: { route_code: { source: 'route,no' } } });
 assert.equal(pSemi.delimiter, ';');
 assert.deepEqual(pSemi.errors, []);
 assert.equal(pSemi.records[0].fields.route_code, '0042');

 // Tab delimiter
 const csvTab = 'route_code\tsection_code\tkm_start\tkm_end\n0042\t0100\t1+000\t2+000\n';
 const pTab = Import.parseRowCsv(csvTab);
 assert.equal(pTab.delimiter, '\t');
 assert.deepEqual(pTab.errors, []);
 assert.equal(pTab.records[0].fields.km_end, '2+000');

 // Unterminated quote & empty file
 assert(Import.parseRowCsv('route_code,section_code,km_start,km_end\n"0043,0302,0+000,1+000').errors.includes('unterminated_quote'));
 assert(Import.parseRowCsv('\uFEFF   \r\n').errors.includes('empty_file'));
});

test('parsePavementGml parses posList/coordinates/LineString/MultiCurve without DOMParser, detects EPSG:4326 axis swap, rejects UTM, and caps 25k features', () => {
 assert.deepEqual(Import.classifyGmlSrs('urn:ogc:def:crs:EPSG::4326'), { crs: 'EPSG:4326', latLon: true, supported: true });
 assert.deepEqual(Import.classifyGmlSrs('http://www.opengis.net/def/crs/EPSG/0/4326'), { crs: 'EPSG:4326', latLon: true, supported: true });
 assert.deepEqual(Import.classifyGmlSrs('EPSG:4326'), { crs: 'EPSG:4326', latLon: false, supported: true });
 assert.deepEqual(Import.classifyGmlSrs('CRS:84'), { crs: 'CRS84', latLon: false, supported: true });
 assert.deepEqual(Import.classifyGmlSrs('EPSG:32647'), { crs: 'EPSG:32647', latLon: false, supported: false });
 assert.deepEqual(Import.classifyGmlSrs('urn:ogc:def:crs:EPSG::32648'), { crs: 'EPSG:32648', latLon: false, supported: false });

 const gml = `<?xml version="1.0" encoding="UTF-8"?>
 <!-- synthetic pavement GML -->
 <gml:FeatureCollection xmlns:gml="http://www.opengis.net/gml/3.2" xmlns:doh="http://doh.go.th/pavement">
  <gml:featureMember>
   <doh:PavementSegment>
    <doh:route_code>0043</doh:route_code>
    <doh:section_code>0302</doh:section_code>
    <doh:survey_year>2568</doh:survey_year>
    <doh:km_start>95+000</doh:km_start>
    <doh:km_end>96+500</doh:km_end>
    <doh:surface_type><![CDATA[AC & Asphalt]]></doh:surface_type>
    <doh:lane/>
    <doh:geom>
     <gml:LineString srsName="urn:ogc:def:crs:EPSG::4326" srsDimension="3">
      <gml:posList>6.8421 101.1824 10 6.8468 101.1965 12</gml:posList>
     </gml:LineString>
    </doh:geom>
   </doh:PavementSegment>
  </gml:featureMember>
  <gml:featureMember>
   <doh:PavementSegment>
    <doh:route_code>0042</doh:route_code>
    <doh:section_code>0100</doh:section_code>
    <doh:survey_year>2568</doh:survey_year>
    <doh:km_start>0+000</doh:km_start>
    <doh:km_end>2+000</doh:km_end>
    <doh:surface_type>Conc.</doh:surface_type>
    <doh:geom>
     <gml:MultiCurve srsName="EPSG:4326">
      <gml:curveMember>
       <gml:Curve>
        <gml:segments>
         <gml:LineStringSegment>
          <gml:posList>101.2508 6.8691 101.2695 6.8645</gml:posList>
         </gml:LineStringSegment>
        </gml:segments>
       </gml:Curve>
      </gml:curveMember>
      <gml:curveMember>
       <gml:LineString>
        <gml:coordinates>101.2695,6.8645,0 101.2892,6.8602,0</gml:coordinates>
       </gml:LineString>
      </gml:curveMember>
     </gml:MultiCurve>
    </doh:geom>
   </doh:PavementSegment>
  </gml:featureMember>
  <gml:featureMember>
   <doh:PavementSegment>
    <doh:route_code>0042</doh:route_code>
    <doh:section_code>0100</doh:section_code>
    <doh:survey_year>2568</doh:survey_year>
    <doh:km_start>2+000</doh:km_start>
    <doh:km_end>3+000</doh:km_end>
    <doh:geom>
     <gml:LineString srsName="EPSG:32647">
      <gml:posList>748000 756000 749000 757000</gml:posList>
     </gml:LineString>
    </doh:geom>
   </doh:PavementSegment>
  </gml:featureMember>
  <gml:featureMember>
   <doh:PavementSegment>
    <doh:route_code>0042</doh:route_code>
    <doh:section_code>0100</doh:section_code>
    <doh:survey_year>2568</doh:survey_year>
    <doh:km_start>3+000</doh:km_start>
    <doh:km_end>4+000</doh:km_end>
    <doh:geom>
     <gml:LineString srsName="EPSG:4326">
      <gml:posList>6.8691 101.2508 6.8645 101.2695</gml:posList>
     </gml:LineString>
    </doh:geom>
   </doh:PavementSegment>
  </gml:featureMember>
 </gml:FeatureCollection>`;

 const parsed = Import.parsePavementGml(gml);
 assert.equal(parsed.format, 'gml');
 assert.deepEqual(parsed.errors, []);
 assert.equal(parsed.records.length, 4);

 // Feature 1: URN EPSG:4326 axis order swapped to [lon, lat] with warning
 assert.deepEqual(parsed.records[0].geometry, {
  type: 'LineString',
  coordinates: [[101.1824, 6.8421], [101.1965, 6.8468]]
 });
 assert.deepEqual(parsed.records[0].geometryWarnings, ['axis_order_swapped']);
 assert.equal(parsed.records[0].fields.surface_type, 'AC & Asphalt');
 assert.equal(parsed.records[0].fields.lane, '');

 // Feature 2: MultiCurve (LineStringSegment + LineString coordinates)
 assert.equal(parsed.records[1].geometry.type, 'MultiLineString');
 assert.equal(parsed.records[1].geometry.coordinates.length, 2);
 assert.deepEqual(parsed.records[1].geometryWarnings, []);

 // Feature 3: UTM EPSG:32647 rejected with unsupported_crs
 assert.equal(parsed.records[2].geometry, null);
 assert.deepEqual(parsed.records[2].geometryErrors, ['unsupported_crs:EPSG:32647']);

 // Feature 4: Legacy EPSG:4326 with swapped coordinates NOT auto-swapped; flagged as error on normalization
 const ctx = makeContext();
 const r4 = Import.normalizeImportRow(parsed.records[3], ctx);
 assert.equal(r4.normalized, null);
 assert(r4.errors.includes('coordinates_swapped_suspected'));

 // DTD / XXE rejection
 const dtdXml = '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><gml:FeatureCollection/>';
 assert(Import.parsePavementGml(dtdXml).errors.includes('xml_dtd_not_allowed'));

 // 25k feature cap enforcement
 const featureChunk = '<gml:featureMember><doh:Seg><doh:route_code>0043</doh:route_code><doh:section_code>0302</doh:section_code><doh:km_start>95+000</doh:km_start><doh:km_end>95+100</doh:km_end></doh:Seg></gml:featureMember>';
 const hugeXml = `<gml:FeatureCollection>${featureChunk.repeat(25001)}</gml:FeatureCollection>`;
 const hugeParsed = Import.parsePavementGml(hugeXml);
 assert.equal(hugeParsed.records.length, 25000);
 assert(hugeParsed.errors.includes('too_many_features:25001>25000'));
});

test('normalizeImportRow and normalizeImportBatch validate KM edge cases, section linking, widths, duplicates, and immutability', () => {
 const ctx = makeContext();
 const ctxSnap = structuredClone(ctx);

 const csv = [
  'route_code,section_code,survey_year,km_start,km_end,side,lane,surface_type,width_m,row_width_left_m,row_width_right_m,start_lat,start_lon,end_lat,end_lon',
  '43,302,2568,95+000,96+000,ซ้าย,1,AC.,3.5,,,6.8421,101.1824,6.8468,101.1965', // valid via route/section fuzzy 43/302 + lat/lon fallback
  '42,0100,2568,0+000,1+000,both,,Conc.,7.0,20,25,,,,', // valid 0+000 = 0 metres (missing geom warning)
  '42,0100,2568,0+000,1+000,both,,Conc.,7.0,20,25,,,,', // duplicate of row 2
  '42,0100,2568,0+000,1+000,left,,Conc.,3.5,20,,,,,', // distinct side -> NOT duplicate
  '42,0100,2569,0+000,1+000,both,,AC.,7.0,,,,,,', // distinct survey_year -> NOT duplicate
  '43,0302,2568,,96+000,both,,AC.,3.5,,,,,,', // blank km_start
  '43,0302,2568,96+000,95+000,both,,AC.,3.5,,,,,,', // km_end <= km_start
  '43,0302,2568,94+1000,96+000,both,,AC.,3.5,,,,,,', // invalid offset >= 1000
  '9999,0100,2568,0+000,1+000,both,,AC.,3.5,,,,,,', // unmatched section
  '43,0302,2568,95+000,96+000,both,,AC.,-2,-1,-3,,,,' // negative widths
 ].join('\n');

 const parsed = Import.parseRowCsv(csv);
 const parsedSnap = structuredClone(parsed);
 const batch = Import.normalizeImportBatch(parsed, ctx);

 assert.deepEqual(ctx, ctxSnap);
 assert.deepEqual(parsed, parsedSnap);
 assert.equal(batch.length, 10);

 // Row 1: linked to HWY-S-SAMPLE-0043-0302 with LineString from start/end lat/lon
 assert.equal(batch[0].normalized.section_id, 'HWY-S-SAMPLE-0043-0302');
 assert.equal(batch[0].normalized.km_start_m, 95000);
 assert.equal(batch[0].normalized.km_end_m, 96000);
 assert.equal(batch[0].normalized.length_m, 1000);
 assert.equal(batch[0].normalized.side, 'left');
 assert.deepEqual(batch[0].normalized.geometry, {
  type: 'LineString',
  coordinates: [[101.1824, 6.8421], [101.1965, 6.8468]]
 });
 assert.deepEqual(batch[0].errors, []);

 // Row 2: 0+000 -> 0 metres + geometry_missing warning
 assert.strictEqual(batch[1].normalized.km_start_m, 0);
 assert.equal(batch[1].normalized.section_id, 'HWY-S-SAMPLE-0042-0100');
 assert(batch[1].warnings.includes('geometry_missing'));

 // Row 3: duplicate of row 2
 assert.equal(batch[2].normalized, null);
 assert.deepEqual(batch[2].errors, ['duplicate_row:2']);

 // Row 4 & 5: different side / survey_year not duplicates
 assert.ok(batch[3].normalized);
 assert.ok(batch[4].normalized);

 // Row 6..10: error checks
 assert(batch[5].errors.includes('km_start_blank'));
 assert(batch[6].errors.includes('km_range_invalid'));
 assert(batch[7].errors.includes('km_start_invalid'));
 assert(batch[8].errors.includes('section_unmatched'));
 assert(batch[9].errors.includes('width_invalid'));
 assert(batch[9].errors.includes('row_width_left_invalid'));
 assert(batch[9].errors.includes('row_width_right_invalid'));

 const summary = Import.summarizeImportBatch(batch, parsed);
 assert.equal(summary.total, 10);
 assert.equal(summary.valid, 4);
 assert.equal(summary.invalid, 6);
 assert.equal(summary.withGeometry, 1);
 assert.equal(summary.totalLengthM, 4000);
 assert.equal(summary.canStage, true);
 assert.equal(summary.hasValidRows, true);
 assert.equal(summary.canCommit, false);
});

test('sha256Hex matches Node crypto SHA-256 for Thai UTF-8 text', async () => {
 const sample = 'ทางหลวงหมายเลข 0043 ตอนควบคุม 0302 มะพร้าวต้นเดียว–ปูยุดบารู';
 const expected = createHash('sha256').update(sample, 'utf8').digest('hex');
 assert.equal(await Import.sha256Hex(sample), expected);
 assert.equal(expected.length, 64);
});

test('buildSegmentsCsv and buildSegmentsGeoJson format 0+000 KM, include UTF-8 BOM, neutralize formula injection, and support camelCase/snake_case', () => {
 const rows = [
  {
   section_id: 'HWY-S-SAMPLE-0042-0100',
   route_code: '0042',
   section_code: '0100',
   survey_year: 2568,
   km_start_m: 0,
   km_end_m: 1250,
   side: 'both',
   surface_type: 'AC.',
   width_m: 7,
   name: '=CMD("calc")',
   geometry: { type: 'LineString', coordinates: [[101.2508, 6.8691], [101.2695, 6.8645]] }
  },
  {
   sectionId: 'HWY-S-SAMPLE-0410-0101',
   routeCode: '0410',
   sectionCode: '0101',
   kmStartM: 1000,
   kmEndM: 2500,
   side: 'left',
   rowWidthLeftM: 20,
   legalReference: 'พรฎ. 2520',
   geometry: null
  }
 ];
 const snap = structuredClone(rows);

 const csv = Import.buildSegmentsCsv(rows);
 assert.equal(csv.charCodeAt(0), 0xFEFF);
 assert(csv.includes('0+000,1+250,1250'));
 assert(csv.includes("'=CMD(\"\"calc\"\")"));
 assert(csv.includes('1+000,2+500,1500'));
 assert(csv.includes('พรฎ. 2520'));

 const fc = Import.buildSegmentsGeoJson(rows);
 assert.equal(fc.type, 'FeatureCollection');
 assert.equal(fc.features.length, 2);
 assert.equal(fc.features[0].properties.km_start, '0+000');
 assert.equal(fc.features[0].properties.km_end, '1+250');
 assert.equal(fc.features[0].properties.km_start_m, 0);
 assert.equal(fc.features[0].geometry.type, 'LineString');
 assert.equal(fc.features[1].geometry, null);
 assert.equal(fc.features[1].properties.row_width_left_m, 20);

 // Mutating exported GeoJSON does not mutate input rows
 fc.features[0].geometry.coordinates[0][0] = 99.9;
 assert.deepEqual(rows, snap);
});

// --- Self-contained helpers to build minimal valid Shapefile (.shp/.dbf/.prj/.cpg) + ZIP buffers ---
function encodeCp874Test(str) {
 const out = [];
 for (const ch of str) {
  const code = ch.charCodeAt(0);
  if (code < 0x80) out.push(code);
  else if (code >= 0x0E01 && code <= 0x0E5B) out.push(code - 0x0D60);
  else out.push(0x3F);
 }
 return Uint8Array.from(out);
}

function buildMinimalDbf(fields, rows, encoding = 'utf8') {
 const enc = s => (encoding === 'cp874' ? encodeCp874Test(s) : Buffer.from(s, 'utf8'));
 const headerLen = 32 + fields.length * 32 + 1;
 const recLen = 1 + fields.reduce((s, f) => s + f.len, 0);
 const buf = Buffer.alloc(headerLen + rows.length * recLen, 0x20);
 buf[0] = 0x03;
 buf[1] = 126; buf[2] = 12; buf[3] = 8;
 buf.writeUInt32LE(rows.length, 4);
 buf.writeUInt16LE(headerLen, 8);
 buf.writeUInt16LE(recLen, 10);
 buf[29] = encoding === 'cp874' ? 0x7A : 0x00;
 fields.forEach((f, idx) => {
  const off = 32 + idx * 32;
  Buffer.from(f.name, 'ascii').copy(buf, off, 0, Math.min(11, f.name.length));
  buf[off + 11] = (f.type || 'C').charCodeAt(0);
  buf[off + 16] = f.len;
 });
 buf[32 + fields.length * 32] = 0x0D;
 rows.forEach((row, rIdx) => {
  const recOff = headerLen + rIdx * recLen;
  buf[recOff] = 0x20;
  let colOff = recOff + 1;
  for (const f of fields) {
   const b = enc(String(row[f.name] ?? ''));
   Buffer.from(b).copy(buf, colOff, 0, Math.min(f.len, b.length));
   colOff += f.len;
  }
 });
 return buf;
}

function buildMinimalShp(features, shapeType = 3) {
 const chunks = [];
 let totalWords = 50;
 features.forEach((feat, idx) => {
  const parts = feat.parts;
  const allPts = parts.flat();
  const isZorM = shapeType === 13 || shapeType === 23;
  const extraBytes = isZorM ? (16 + allPts.length * 8) * (shapeType === 13 ? 2 : 1) : 0;
  const contentBytes = 4 + 32 + 4 + 4 + parts.length * 4 + allPts.length * 16 + extraBytes;
  const recBuf = Buffer.alloc(8 + contentBytes);
  recBuf.writeInt32BE(idx + 1, 0);
  recBuf.writeInt32BE(contentBytes / 2, 4);
  recBuf.writeInt32LE(shapeType, 8);
  const xs = allPts.map(p => p[0]);
  const ys = allPts.map(p => p[1]);
  recBuf.writeDoubleLE(Math.min(...xs), 12);
  recBuf.writeDoubleLE(Math.min(...ys), 20);
  recBuf.writeDoubleLE(Math.max(...xs), 28);
  recBuf.writeDoubleLE(Math.max(...ys), 36);
  recBuf.writeInt32LE(parts.length, 44);
  recBuf.writeInt32LE(allPts.length, 48);
  let ptIdx = 0;
  parts.forEach((part, pIdx) => {
   recBuf.writeInt32LE(ptIdx, 52 + pIdx * 4);
   ptIdx += part.length;
  });
  let ptsPos = 52 + parts.length * 4;
  for (const [lon, lat] of allPts) {
   recBuf.writeDoubleLE(lon, ptsPos);
   recBuf.writeDoubleLE(lat, ptsPos + 8);
   ptsPos += 16;
  }
  chunks.push(recBuf);
  totalWords += 4 + contentBytes / 2;
 });
 const hdr = Buffer.alloc(100);
 hdr.writeInt32BE(9994, 0);
 hdr.writeInt32BE(totalWords, 24);
 hdr.writeInt32LE(1000, 28);
 hdr.writeInt32LE(shapeType, 32);
 return Buffer.concat([hdr, ...chunks]);
}

function buildMinimalZip(entries, method = 0) {
 const localParts = [];
 const cdParts = [];
 let offset = 0;
 for (const [name, rawData] of Object.entries(entries)) {
  const nameBuf = Buffer.from(name, 'utf8');
  const rawBuf = Buffer.isBuffer(rawData) ? rawData : Buffer.from(rawData, 'utf8');
  const compBuf = method === 8 ? deflateRawSync(rawBuf) : rawBuf;

  const lfh = Buffer.alloc(30);
  lfh.writeUInt32LE(0x04034b50, 0);
  lfh.writeUInt16LE(20, 4);
  lfh.writeUInt16LE(0x0800, 6);
  lfh.writeUInt16LE(method, 8);
  lfh.writeUInt32LE(compBuf.length, 18);
  lfh.writeUInt32LE(rawBuf.length, 22);
  lfh.writeUInt16LE(nameBuf.length, 26);
  localParts.push(lfh, nameBuf, compBuf);

  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0x0800, 8);
  cd.writeUInt16LE(method, 10);
  cd.writeUInt32LE(compBuf.length, 20);
  cd.writeUInt32LE(rawBuf.length, 24);
  cd.writeUInt16LE(nameBuf.length, 28);
  cd.writeUInt32LE(offset, 42);
  cdParts.push(cd, nameBuf);

  offset += lfh.length + nameBuf.length + compBuf.length;
 }
 const cdBuf = Buffer.concat(cdParts);
 const eocd = Buffer.alloc(22);
 eocd.writeUInt32LE(0x06054b50, 0);
 const count = Object.keys(entries).length;
 eocd.writeUInt16LE(count, 8);
 eocd.writeUInt16LE(count, 10);
 eocd.writeUInt32LE(cdBuf.length, 12);
 eocd.writeUInt32LE(offset, 16);
 return Buffer.concat([...localParts, cdBuf, eocd]);
}

test('parseRowCsv and normalizeImportBatch support real DOH pavement & ROW CSV headers, trailing commas, "-" nulls, derived lanes, and explicit context defaults', () => {
 const sections = [{
  id: 'SEC-0042-0201',
  route_code: '0042',
  section_code: '0201',
  km_start_m: 69759,
  km_end_m: 90000,
  is_active: true
 }];
 const routes = [{ id: 'RT-0042', route_code: '0042' }];

 // Real DOH pavement CSV schema (no route/section columns; '-' placeholders; main + frontage lanes at same KM)
 const pavCsv = '\uFEFF' + [
  'เริ่ม,สิ้นสุด,ระยะทาง (กม.),ระยะทางต่อ 2 ช่องจราจร (กม.),ช่อง,ช่องซ้าย,ช่องขวา,ประเภทฉนวนกั้นกลาง,ความกว้างฉนวนกั้นกลาง,Eq,ภารกิจ,ประเภททาง,ลักษณะทาง,ผิว,ตำบล,อำเภอ,จังหวัด,หมายเหตุ,',
  '69+759,77+300,7.541,7.541,2,1,1,ไม่มีเกาะกลาง,-,"ไม่มี",ทางบำรุง,ทางหลัก,ทางหลัก,"AC.",โคกโพธิ์,โคกโพธิ์,ปัตตานี,-,',
  '69+759,77+300,7.541,7.541,2,1,1,ไม่มีเกาะกลาง,-,"ไม่มี",ทางบำรุง,ทางขนาน,ทางขนาน,"AC.",โคกโพธิ์,โคกโพธิ์,ปัตตานี,-,'
 ].join('\r\n');

 // Without explicit defaultSectionId/defaultRouteCode -> missing_required_field errors (never guessed from filename!)
 const pavNoDefault = Import.parseRowCsv(pavCsv);
 assert(pavNoDefault.errors.includes('missing_required_field:route_code'));
 assert(pavNoDefault.errors.includes('missing_required_field:section_code'));
 assert(!pavNoDefault.headers.includes(''));

 // With explicit defaultSectionId + defaultSurveyYear
 const pavParsed = Import.parseRowCsv(pavCsv, { defaultSectionId: 'SEC-0042-0201' });
 assert.deepEqual(pavParsed.errors, []);
 assert.deepEqual(pavParsed.warnings, []);
 const pavNorm = Import.normalizeImportBatch(pavParsed, {
  routes,
  sections,
  defaultSectionId: 'SEC-0042-0201',
  defaultSurveyYear: 2569
 });
 assert.equal(pavNorm.length, 2);
 assert.deepEqual(pavNorm[0].errors, []);
 assert.deepEqual(pavNorm[1].errors, []);
 assert.equal(pavNorm[0].normalized.section_id, 'SEC-0042-0201');
 assert.equal(pavNorm[0].normalized.route_code, '0042');
 assert.equal(pavNorm[0].normalized.section_code, '0201');
 assert.equal(pavNorm[0].normalized.survey_year, 2569);
 assert.strictEqual(pavNorm[0].normalized.width_m, null);
 assert.strictEqual(pavNorm[0].normalized.median_width_m, null);
 assert.strictEqual(pavNorm[0].normalized.note, null);
 assert.equal(pavNorm[0].normalized.lane, 'ทางหลัก');
 assert.equal(pavNorm[1].normalized.lane, 'ทางขนาน');
 assert.equal(pavNorm[0].normalized.km_start_m, 69759);
 assert.equal(pavNorm[0].normalized.km_end_m, 77300);

 // Real DOH ROW CSV schema
 const rowCsv = '\uFEFF' + [
  '"กม. เริ่มต้น","กม. สิ้นสุด","ความกว้างเขตทางทั้งหมด","ความกว้างของเขตทางซ้าย","ความกว้างของเขตทางขวา","หลักฐานอ้างอิง","สถานะ","หมายเหตุ"',
  '69+759,69+811,40.00,20.00,20.00,, เดิม,  ',
  '69+811,75+011,60.00,30.00,30.00,- , เดิม, - '
 ].join('\n');
 const rowParsed = Import.parseRowCsv(rowCsv, { defaultRouteCode: '0042', defaultSectionCode: '0201' });
 assert.deepEqual(rowParsed.errors, []);
 assert.deepEqual(rowParsed.warnings, []);
 const rowNorm = Import.normalizeImportBatch(rowParsed, {
  routes,
  sections,
  defaultRouteCode: '0042',
  defaultSectionCode: '0201'
 });
 assert.equal(rowNorm.length, 2);
 assert.deepEqual(rowNorm[0].errors, []);
 assert.deepEqual(rowNorm[1].errors, []);
 assert.equal(rowNorm[0].normalized.row_width_m, 40);
 assert.equal(rowNorm[0].normalized.row_width_left_m, 20);
 assert.equal(rowNorm[0].normalized.row_width_right_m, 20);
 assert.strictEqual(rowNorm[0].normalized.legal_reference, null);
 assert.equal(rowNorm[0].normalized.source_status, 'เดิม');
 assert.strictEqual(rowNorm[1].normalized.legal_reference, null);
 assert.strictEqual(rowNorm[1].normalized.note, null);
});

test('parseRegistryCsv preserves leading zeros, handles trailing commas, and keeps discontinuous sections separate', () => {
 const regCsv = '\uFEFF' + [
  'District Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark',
  '313,"ขท.ปัตตานี",0042,0201,31303,"หมวดทางหลวงโคกโพธิ์","นาจวก - ดอนยาง",69+759,90+000,20.241,2019-06-18,"",',
  '313,"ขท.ปัตตานี",0409,0100,31303,"หมวดทางหลวงโคกโพธิ์","นาเกตุ - ป่าพ้อ",0+000,18+013,18.013,2013-11-29,"-",',
  '313,"ขท.ปัตตานี",4157,0101,31305,"หมวดทางหลวงสายบุรี","ละหาร - บางเก่า",0+000,2+185,2.185,2019-06-18,"",',
  '313,"ขท.ปัตตานี",4157,0101,31305,"หมวดทางหลวงสายบุรี","ละหาร - บางเก่า",5+385,10+500,5.115,2019-06-18,"",'
 ].join('\r\n');
 const parsed = Import.parseRegistryCsv(regCsv);
 assert.deepEqual(parsed.errors, []);
 assert.deepEqual(parsed.warnings, []);
 assert.equal(parsed.records.length, 4);
 assert.equal(parsed.records[0].route_code, '0042');
 assert.equal(parsed.records[0].section_code, '0201');
 assert.equal(parsed.records[0].km_start_m, 69759);
 assert.equal(parsed.records[0].km_end_m, 90000);
 assert.equal(parsed.records[0].origin_name, 'นาจวก');
 assert.equal(parsed.records[0].destination_name, 'ดอนยาง');
 assert.equal(parsed.records[1].route_code, '0409');
 assert.strictEqual(parsed.records[1].remark, null);
 assert.equal(parsed.records[2].km_start_m, 0);
 assert.equal(parsed.records[2].km_end_m, 2185);
 assert.equal(parsed.records[3].km_start_m, 5385);
 assert.equal(parsed.records[3].km_end_m, 10500);
});

test('parseShapefileZip reads store & deflate ZIPs, UTF-8 & CP874 DBF, Type 3/13/23 PolyLine, WGS84/UTM PRJ, and validates bounds', async () => {
 const wgs84Prj = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
 const utmPrj = 'PROJCS["WGS_1984_UTM_Zone_47N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],UNIT["Meter",1.0]]';

 const dbfFields = [
  { name: 'road_code', len: 10 },
  { name: 'code', len: 10 },
  { name: 'road_name', len: 120 },
  { name: 'name', len: 100 },
  { name: 'km_start', len: 10 },
  { name: 'km_end', len: 10 },
  { name: 'district_n', len: 60 },
  { name: 'depot_name', len: 80 },
  { name: 'proclaim_d', len: 12 }
 ];
 const dbfRows = [
  {
   road_code: '0042', code: '0201',
   road_name: 'คลองแงะ - จุดผ่านแดนถาวรสุไหงโก-ลก',
   name: 'นาจวก - ดอนยาง', km_start: '69759', km_end: '90000',
   district_n: 'ขท.ปัตตานี', depot_name: 'หมวดทางหลวงโคกโพธิ์', proclaim_d: '2019-06-18'
  },
  {
   road_code: '4157', code: '0101',
   road_name: 'ละหาร - ปะนาเระ',
   name: 'ละหาร - บางเก่า', km_start: '0', km_end: '2185',
   district_n: 'ขท.ปัตตานี', depot_name: 'หมวดทางหลวงสายบุรี', proclaim_d: '2019-06-18'
  },
  {
   road_code: '4157', code: '0101',
   road_name: 'ละหาร - ปะนาเระ',
   name: 'ละหาร - บางเก่า', km_start: '5385', km_end: '10500',
   district_n: 'ขท.ปัตตานี', depot_name: 'หมวดทางหลวงสายบุรี', proclaim_d: '2019-06-18'
  }
 ];

 const shpBuf = buildMinimalShp([
  { parts: [[[101.11, 6.72], [101.18, 6.78]]] },
  { parts: [[[101.55, 6.82], [101.56, 6.83]], [[101.57, 6.83], [101.58, 6.84]]] },
  { parts: [[[101.60, 6.84], [101.62, 6.85]]] }
 ], 3);

 // Deflate ZIP with UTF-8 DBF + WGS84 PRJ
 const zipDeflate = buildMinimalZip({
  'road.shp': shpBuf,
  'road.dbf': buildMinimalDbf(dbfFields, dbfRows, 'utf8'),
  'road.prj': wgs84Prj,
  'road.cpg': 'UTF-8'
 }, 8);

 const parsedDeflate = await Import.parseShapefileZip(zipDeflate);
 assert.deepEqual(parsedDeflate.errors, []);
 assert.equal(parsedDeflate.crs, 'GCS_WGS_1984');
 assert.equal(parsedDeflate.encoding, 'utf-8');
 assert.equal(parsedDeflate.records.length, 3);
 assert.equal(parsedDeflate.records[0].route_code, '0042');
 assert.equal(parsedDeflate.records[0].road_name, 'คลองแงะ - จุดผ่านแดนถาวรสุไหงโก-ลก');
 assert.equal(parsedDeflate.records[0].geometry.type, 'LineString');
 assert.equal(parsedDeflate.records[1].geometry.type, 'MultiLineString');

 // Store ZIP with CP874 DBF + PolyLineZ (Type 13) + no .cpg fallback
 const zipCp874 = buildMinimalZip({
  'cp874.shp': buildMinimalShp([{ parts: [[[101.11, 6.72], [101.18, 6.78]]] }], 13),
  'cp874.dbf': buildMinimalDbf(dbfFields, [dbfRows[0]], 'cp874'),
  'cp874.prj': wgs84Prj
 }, 0);
 const parsedCp874 = await Import.parseShapefileZip(zipCp874);
 assert.deepEqual(parsedCp874.errors, []);
 assert.equal(parsedCp874.records[0].section_name, 'นาจวก - ดอนยาง');
 assert.equal(parsedCp874.records[0].geometry.type, 'LineString');

 // UTM .prj rejection
 const zipUtm = buildMinimalZip({
  'utm.shp': buildMinimalShp([{ parts: [[[101.11, 6.72], [101.18, 6.78]]] }], 3),
  'utm.dbf': buildMinimalDbf(dbfFields, [dbfRows[0]], 'utf8'),
  'utm.prj': utmPrj
 }, 0);
 const parsedUtm = await Import.parseShapefileZip(zipUtm);
 assert(parsedUtm.errors.some(e => e.startsWith('unsupported_crs:')));

 // Swapped coordinates [lat, lon] inside .shp flagged as geometryErrors
 const zipSwapped = buildMinimalZip({
  'swap.shp': buildMinimalShp([{ parts: [[[6.72, 101.11], [6.78, 101.18]]] }], 3),
  'swap.dbf': buildMinimalDbf(dbfFields, [dbfRows[0]], 'utf8'),
  'swap.prj': wgs84Prj
 }, 0);
 const parsedSwapped = await Import.parseShapefileZip(zipSwapped);
 assert.equal(parsedSwapped.records[0].geometry, null);
 assert(parsedSwapped.records[0].geometryErrors.includes('coordinates_swapped_suspected'));
});

test('mergeRegistrySources merges CSV + Shapefile preserving leading zeros, discontinuous sections, official road_name, and referenceGeom', async () => {
 const regCsv = '\uFEFF' + [
  'District Code,District Name,Road No.,CS No.,Depot Code,Depot Name,Description,Start,End,Length,Proclaim Date,Remark',
  '313,"ขท.ปัตตานี",0042,0201,31303,"หมวดทางหลวงโคกโพธิ์","นาจวก - ดอนยาง",69+759,90+000,20.241,2019-06-18,"",',
  '313,"ขท.ปัตตานี",4157,0101,31305,"หมวดทางหลวงสายบุรี","ละหาร - บางเก่า",0+000,2+185,2.185,2019-06-18,"",',
  '313,"ขท.ปัตตานี",4157,0101,31305,"หมวดทางหลวงสายบุรี","ละหาร - บางเก่า",5+385,10+500,5.115,2019-06-18,"",'
 ].join('\n');
 const csvParsed = Import.parseRegistryCsv(regCsv);

 const wgs84Prj = 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
 const dbfFields = [
  { name: 'road_code', len: 10 },
  { name: 'code', len: 10 },
  { name: 'road_name', len: 80 },
  { name: 'name', len: 60 },
  { name: 'km_start', len: 10 },
  { name: 'km_end', len: 10 }
 ];
 const dbfRows = [
  { road_code: '0042', code: '0201', road_name: 'คลองแงะ - สุไหงโก-ลก', name: 'นาจวก - ดอนยาง', km_start: '69759', km_end: '90000' },
  { road_code: '4157', code: '0101', road_name: 'ละหาร - ปะนาเระ', name: 'ละหาร - บางเก่า', km_start: '0', km_end: '2185' },
  { road_code: '4157', code: '0101', road_name: 'ละหาร - ปะนาเระ', name: 'ละหาร - บางเก่า', km_start: '5385', km_end: '10500' }
 ];
 const zipBuf = buildMinimalZip({
  'net.shp': buildMinimalShp([
   { parts: [[[101.11, 6.72], [101.18, 6.78]]] },
   { parts: [[[101.55, 6.82], [101.56, 6.83]]] },
   { parts: [[[101.60, 6.84], [101.62, 6.85]]] }
  ], 3),
  'net.dbf': buildMinimalDbf(dbfFields, dbfRows, 'utf8'),
  'net.prj': wgs84Prj,
  'net.cpg': 'UTF-8'
 }, 8);
 const shpParsed = await Import.parseShapefileZip(zipBuf);

 const merged = Import.mergeRegistrySources(csvParsed, shpParsed);
 assert.deepEqual(merged.errors, []);
 assert.deepEqual(merged.warnings, []);
 assert.equal(merged.routes.length, 2);
 assert.equal(merged.routes[0].route_code, '0042');
 assert.equal(merged.routes[0].official_name, 'คลองแงะ - สุไหงโก-ลก');
 assert.equal(merged.routes[1].route_code, '4157');
 assert.equal(merged.routes[1].official_name, 'ละหาร - ปะนาเระ');

 assert.equal(merged.sections.length, 3);
 assert.equal(merged.sections[1].route_code, '4157');
 assert.equal(merged.sections[1].km_start_m, 0);
 assert.equal(merged.sections[1].km_end_m, 2185);
 assert.equal(merged.sections[2].km_start_m, 5385);
 assert.equal(merged.sections[2].km_end_m, 10500);
 assert.ok(merged.sections[0].referenceGeom);
 assert.ok(merged.sections[1].referenceGeom);
 assert.ok(merged.sections[2].referenceGeom);

 // Discontinuous section matching in normalizeImportBatch resolves by KM interval
 const ctxSections = merged.sections.map((s, idx) => ({ ...s, id: `SEC-${idx}` }));
 const segCsv = 'route_code,section_code,km_start,km_end,surface_type\n4157,0101,0+500,1+500,AC.\n4157,0101,6+000,7+000,AC.\n';
 const segBatch = Import.normalizeImportBatch(Import.parseRowCsv(segCsv), { routes: merged.routes, sections: ctxSections, defaultSurveyYear: 2569 });
 assert.equal(segBatch[0].normalized.section_id, 'SEC-1');
 assert.equal(segBatch[1].normalized.section_id, 'SEC-2');
});


test('pavement CSV retains recorded inventory metadata without changing legacy CSV or GeoJSON', () => {
 const keys = ['section_name', 'distance_km', 'two_lane_distance_km', 'lanes_total', 'lanes_left',
  'lanes_right', 'median_type', 'median_width_m', 'eq', 'mission', 'road_type', 'road_form',
  'tambon_name', 'amphoe_name', 'province_name', 'source_status', 'note'];
 const raw = {
  id: 'sample', section_id: 'section', route_code: '0042', section_code: '0201', km_start_m: 69759, km_end_m: 77300,
  section_name: 'ชื่อตอน', distanceKm: 7.541, two_lane_distance_km: 7.541, lanes_total: 2, lanes_left: 0,
  lanesRight: 2, median_type: '', median_width_m: 0, eq: '001', mission: 'ภารกิจ', road_type: 'ทางหลัก',
  road_form: 'ลักษณะทาง', tambon_name: 'ตำบล', amphoeName: 'อำเภอ', province_name: 'จังหวัด',
  source_status: 'ตรวจแล้ว', note: '=test, "quoted"',
 };
 const rows = selectPavementViewModel({ pavementSegments: [raw] }).filteredSegments;
 const csv = Import.buildSegmentsCsv(rows, { pavement: true });
 assert.ok(csv.startsWith('\uFEFF'));
 const [headers, values] = Import.tokenizeCsv(csv.replace(/^\uFEFF/, ''), ',').rows;
 assert.deepEqual(headers.slice(-keys.length), keys);
 const row = Object.fromEntries(headers.map((name, index) => [name, values[index]]));
 assert.deepEqual([row.km_start, row.km_end, row.side, row.lane, row.surface_type, row.direction],
  ['69+759', '77+300', '', '', '', '']);
 assert.deepEqual(keys.map(key => row[key]), [
  'ชื่อตอน', '7.541', '7.541', '2', '0', '2', '', '0', '001', 'ภารกิจ', 'ทางหลัก', 'ลักษณะทาง',
  'ตำบล', 'อำเภอ', 'จังหวัด', 'ตรวจแล้ว', '\'=test, "quoted"',
 ]);
 assert.ok(!row.lane_surfaces);
 assert.deepEqual(Import.tokenizeCsv(Import.buildSegmentsCsv(rows).replace(/^\uFEFF/, ''), ',').rows[0],
  Import.SEGMENT_EXPORT_COLUMNS);
 const props = Import.buildSegmentsGeoJson(rows).features[0].properties;
 assert.equal(props.side, 'both'); // unchanged presentation default; not written to pavement CSV
 assert.ok(!Object.hasOwn(props, 'lanes_left'));
});
