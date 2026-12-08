import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as Import from '../src/highway-import.js';
import * as Rules from '../src/highway-rules.js';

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
