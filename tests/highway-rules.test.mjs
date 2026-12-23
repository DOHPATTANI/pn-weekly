import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Rules from '../src/highway-rules.js';
import { createPhase1SyntheticFixtures } from './fixtures/roadnet-synthetic.mjs';
import * as Selectors from '../src/highway-selectors.js';
import { selectCatalogReferenceMetrics } from '../src/dashboard-selectors.js';
import { DOH_ROAD_TYPES } from '../src/data-rules.js';

test('road manager uses live registry access and blocks only synthetic data', () => {
 for (const [synthetic,expected] of [[false,true],[true,false]]) {
  assert.equal(Rules.canManageHighwayRoadManager({synthetic}),expected);
 }
});

test('DOH_ROAD_TYPES includes ทางหลัก, ทางขนาน, and ทางอื่นๆ', () => {
 assert.deepEqual(DOH_ROAD_TYPES, ['ทางหลัก', 'ทางขนาน', 'ทางอื่นๆ']);
});

test('DEFAULT_HIGHWAY_CONFIG and validateHighwayConfig enforce safe defaults without mutating input', () => {
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.defaultProvince, 'ปัตตานี');
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.defaultOwnerCode, 'DOH');
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.pageSize, 25);
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.features.highwayRegistry, true);
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.features.longdoMap, true);
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.features.phase2PavementPreview, false);
 assert.equal(Rules.DEFAULT_HIGHWAY_CONFIG.features.phase2RowPreview, false);

 const raw = {
  defaultProvince: ' ยะลา ',
  pageSize: -5,
  mapCenter: { lon: 6.86, lat: 101.25 }, // swapped Thailand coords should fall back
  mapZoom: 99,
  features: { highwayRegistry: false, phase2PavementPreview: 'yes' }
 };
 const before = structuredClone(raw);
 const validated = Rules.validateHighwayConfig(raw);

 assert.deepEqual(raw, before);
 assert.equal(validated.defaultProvince, 'ยะลา');
 assert.equal(validated.pageSize, 25);
 assert.deepEqual(validated.mapCenter, Rules.DEFAULT_HIGHWAY_CONFIG.mapCenter);
 assert.equal(validated.mapZoom, 10);
 assert.equal(validated.features.highwayRegistry, false);
 assert.equal(validated.features.phase2PavementPreview, false);

 const emptyKeyCfg = Rules.validateHighwayConfig({ longdoApiKey: '' });
 assert.equal(emptyKeyCfg.longdoApiKey, '');
});

test('code normalization preserves leading zeros, supports fuzzy search, and isolates network owners', () => {
 assert.equal(Rules.normalizeHighwayCodeInput(' ００４３ '), '0043');
 assert.equal(Rules.normalizeHighwayCodeInput(' 0302 '), '0302');
 assert.equal(Rules.normalizeHighwayCodeInput(null), '');

 assert.equal(Rules.highwayCodeSearchKey('0043'), '43');
 assert.equal(Rules.highwayCodeSearchKey('0302'), '302');
 assert.equal(Rules.highwayCodeSearchKey('0000'), '0');
 assert.equal(Rules.highwayCodeSearchKey('0'), '0');
 assert.equal(Rules.highwayCodeSearchKey(''), '');

 assert.equal(Rules.highwayCodeMatches('0043', '43'), true);
 assert.equal(Rules.highwayCodeMatches('0043', '0043'), true);
 assert.equal(Rules.highwayCodeMatches('0302', '302'), true);
 assert.equal(Rules.highwayCodeMatches('0302', '0302'), true);
 assert.equal(Rules.highwayCodeMatches('0043', ''), true);
 assert.equal(Rules.highwayCodeMatches('0043', '0042'), false);
 assert.equal(Rules.highwayCodeMatches('4301', '43'), false);

 // Different network owners with same routeCode never collide
 assert.equal(Rules.isSameNetworkRoute(
  { networkOwnerCode: 'DOH', routeCode: '0043' },
  { networkOwnerCode: 'DOH', routeCode: '0043' }
 ), true);
 assert.equal(Rules.isSameNetworkRoute(
  { networkOwnerCode: 'DOH', routeCode: '0043' },
  { networkOwnerCode: 'DRR', routeCode: '0043' }
 ), false);
 assert.equal(Rules.isSameNetworkRoute(
  { routeCode: '0043' },
  { networkOwnerCode: 'DOH', routeCode: '43' }
 ), false);
});

test('strict KM integer-metre parsing distinguishes 0+000=0 from blank/invalid=null and enforces half-open [start, end)', () => {
 assert.strictEqual(Rules.parseKmMetresStrict('0+000'), 0);
 assert.strictEqual(Rules.parseKmMetresStrict(0), 0);
 assert.strictEqual(Rules.parseKmMetresStrict('94+952'), 94952);
 assert.strictEqual(Rules.parseKmMetresStrict('98+427'), 98427);
 assert.strictEqual(Rules.parseKmMetresStrict('14+050'), 14050);

 for (const bad of ['', '   ', null, undefined, '94+1000', '-1+000', 'abc', '94', '94+12.5', -5, 94.5, NaN, false]) {
  assert.strictEqual(Rules.parseKmMetresStrict(bad), null, `Expected null for ${String(bad)}`);
 }

 assert.equal(Rules.formatKmPlusFromMetres(0), '0+000');
 assert.equal(Rules.formatKmPlusFromMetres(94952), '94+952');
 assert.equal(Rules.formatKmPlusFromMetres(null), '–');
 assert.equal(Rules.formatKmPlusFromMetres(undefined), '–');
 assert.equal(Rules.formatKmPlusFromMetres(''), '–');
 assert.equal(Rules.formatKmPlusFromMetres(-1), '–');

 // Half-open [0, 1000) and [1000, 2000) do NOT overlap at boundary 1000
 assert.equal(Rules.kmIntervalsOverlap(0, 1000, 1000, 2000), false);
 assert.equal(Rules.kmIntervalsOverlap(1000, 2000, 0, 1000), false);
 assert.equal(Rules.kmIntervalsOverlap(0, 1000, 999, 2000), true);
 assert.equal(Rules.kmIntervalsOverlap(94952, 98427, 98427, 100000), false);
 assert.equal(Rules.kmIntervalsOverlap(94952, 98427, 98426, 100000), true);
 assert.equal(Rules.kmIntervalsOverlap(1000, 1000, 0, 2000), false);
});

test('GeoJSON validation accepts Thailand [lon, lat], allows missing null safely, and rejects swapped [lat, lon]', () => {
 assert.deepEqual(Rules.validateGeoJsonLineGeometry(null), { valid: true, geom: null, hasGeometry: false });
 assert.deepEqual(Rules.validateGeoJsonLineGeometry(''), { valid: true, geom: null, hasGeometry: false });
 assert.deepEqual(
  Rules.validateGeoJsonLineGeometry({ type: 'Feature', properties: {}, geometry: null }),
  { valid: true, geom: null, hasGeometry: false }
 );

 const validLine = {
  type: 'LineString',
  coordinates: [[101.25, 6.86], [101.27, 6.87]]
 };
 const resOk = Rules.validateGeoJsonLineGeometry(validLine);
 assert.equal(resOk.valid, true);
 assert.equal(resOk.hasGeometry, true);
 assert.deepEqual(resOk.geom, validLine);

 const validFeature = {
  type: 'Feature',
  properties: { name: 'test' },
  geometry: {
   type: 'MultiLineString',
   coordinates: [[[101.18, 6.84], [101.21, 6.85]]]
  }
 };
 const resFeature = Rules.validateGeoJsonLineGeometry(validFeature);
 assert.equal(resFeature.valid, true);
 assert.equal(resFeature.geom.type, 'MultiLineString');

 // Reject swapped [lat, lon] without auto-swapping
 const swapped = {
  type: 'LineString',
  coordinates: [[6.86, 101.25], [6.87, 101.27]]
 };
 const beforeSwapped = structuredClone(swapped);
 const resSwapped = Rules.validateGeoJsonLineGeometry(swapped);
 assert.equal(resSwapped.valid, false);
 assert.match(resSwapped.error, /สลับแกน|lat, lon/);
 assert.deepEqual(swapped, beforeSwapped);

 // Reject out-of-bounds and Point
 assert.equal(Rules.validateGeoJsonLineGeometry({ type: 'LineString', coordinates: [[10.0, 50.0], [10.1, 50.1]] }).valid, false);
 assert.equal(Rules.validateGeoJsonLineGeometry({ type: 'Point', coordinates: [101.25, 6.86] }).valid, false);
 assert.equal(Rules.validateGeoJsonLineGeometry('{not json').valid, false);

 const bounds = Rules.extractGeoJsonBounds(validLine);
 assert.deepEqual(bounds, { minLon: 101.25, minLat: 6.86, maxLon: 101.27, maxLat: 6.87, points: 2 });
 assert.equal(Rules.extractGeoJsonBounds(null), null);
});

test('validateControlSectionInput validates route linkage, KM constraints, direction status, and immutability', () => {
 const routes = [{ id: 'R-43', networkOwnerCode: 'DOH', routeCode: '0043', officialName: 'ทล.43' }];
 const existingSections = [
  { id: 'S-1', routeId: 'R-43', sectionCode: '0302', sectionName: 'ตอนเดิม', kmStartM: 94952, kmEndM: 98427, isActive: true }
 ];
 const input = {
  routeId: 'R-43',
  sectionCode: '0100',
  sectionName: 'ช่วงต้นสาย',
  kmStart: '0+000',
  kmEnd: '5+000',
  kmDirectionStatus: 'ascending',
  referenceGeom: null
 };
 const inputSnapshot = structuredClone(input);
 const ok = Rules.validateControlSectionInput(input, routes, existingSections);
 assert.deepEqual(input, inputSnapshot);
 assert.equal(ok.valid, true);
 assert.strictEqual(ok.normalized.kmStartM, 0);
 assert.strictEqual(ok.normalized.kmEndM, 5000);
 assert.equal(ok.normalized.sectionCode, '0100');

 assert.equal(Rules.validateControlSectionInput({ ...input, routeId: 'MISSING' }, routes, existingSections).valid, false);
 assert.equal(Rules.validateControlSectionInput({ ...input, sectionCode: '' }, routes, existingSections).valid, false);
 assert.equal(Rules.validateControlSectionInput({ ...input, kmStart: '' }, routes, existingSections).valid, false);
 assert.equal(Rules.validateControlSectionInput({ ...input, kmStart: '5+000', kmEnd: '5+000' }, routes, existingSections).valid, false);
 assert.equal(Rules.validateControlSectionInput({ ...input, kmDirectionStatus: 'sideways' }, routes, existingSections).valid, false);
 assert.equal(Rules.validateControlSectionInput({
  ...input,
  referenceGeom: { type: 'LineString', coordinates: [[6.86, 101.25], [6.87, 101.27]] }
 }, routes, existingSections).valid, false);

 // Duplicate active section code on same route rejected
 assert.equal(Rules.validateControlSectionInput({ ...input, sectionCode: '0302' }, routes, existingSections).valid, false);

 // Overlapping KM warns without blocking
 const overlapCheck = Rules.validateControlSectionInput({ ...input, kmStart: '95+000', kmEnd: '99+000' }, routes, existingSections);
 assert.equal(overlapCheck.valid, true);
 assert.equal(overlapCheck.warnings.length, 1);
});

test('createPhase1SyntheticFixtures provides Pattani read-only sample with 0043/0302 and missing-geometry fallback sample', () => {
 const fixtures = createPhase1SyntheticFixtures();
 assert(fixtures.routes.length >= 3);
 assert(fixtures.sections.length >= 3);
 assert(fixtures.routes.every(r => r.sourceSystem === 'synthetic_phase1_sample'));
 assert(fixtures.sections.every(s => s.sourceSystem === 'synthetic_phase1_sample'));

 const s0302 = fixtures.sections.find(s => s.sectionCode === '0302');
 assert(s0302);
 assert.equal(s0302.sectionName, 'มะพร้าวต้นเดียว–ปูยุดบารู');
 assert.equal(s0302.kmStartM, 94952);
 assert.equal(s0302.kmEndM, 98427);
 assert.equal(+( (s0302.kmEndM - s0302.kmStartM) / 1000 ).toFixed(3), 3.475);
 assert.equal(Rules.validateGeoJsonLineGeometry(s0302.referenceGeom).valid, true);

 const missingGeom = fixtures.sections.find(s => s.referenceGeom === null);
 assert(missingGeom, 'Synthetic fixtures must include one section without geometry');

 // Must return fresh copy on every call
 s0302.sectionName = 'mutated';
 assert.equal(createPhase1SyntheticFixtures().sections.find(s => s.sectionCode === '0302').sectionName, 'มะพร้าวต้นเดียว–ปูยุดบารู');
});

test('selectHighwayWorkspaceViewModel supports search, KM/status filters, missing-geometry fallback, and immutability', () => {
 const fixtures = createPhase1SyntheticFixtures();
 const registryData = {
  routes: [
   ...fixtures.routes,
   // Snake-case Postgres row in Yala + inactive route to verify cross-province, snake_case, and status filters
   {
    id: 'HWY-R-YALA-410',
    network_owner_code: 'DOH',
    route_code: '0410',
    official_name: 'สายยะลา – เบตง',
    is_active: true,
    source_system: 'manual'
   }
  ],
  sections: [
   ...fixtures.sections,
   {
    id: 'HWY-S-YALA-0200',
    route_id: 'HWY-R-YALA-410',
    section_code: '0200',
    section_name: 'บันนังสตา–ธารโต',
    km_start_m: 10000,
    km_end_m: 20000,
    bureau_code: 'สทล.18',
    province_name: 'ยะลา',
    reference_geom: null,
    km_direction_status: 'ascending',
    is_active: false
   }
  ],
  audit: fixtures.audit
 };
 const state = {
  contractRegistry: [
   {
    id: 'C-1',
    segments: [{ routeNumber: '43', controlSection: '0302', kmStart: '95+000', kmEnd: '96+000' }]
   }
  ]
 };
 const filters = { query: '43' };
 const snapState = structuredClone(state);
 const snapData = structuredClone(registryData);
 const snapFilters = structuredClone(filters);

 const vm43 = Selectors.selectHighwayWorkspaceViewModel({
  state,
  registryData,
  filters,
  selectedSectionId: 'HWY-S-SAMPLE-0043-0302'
 });

 assert.deepEqual(state, snapState);
 assert.deepEqual(registryData, snapData);
 assert.deepEqual(filters, snapFilters);

 assert.equal(vm43.config.defaultProvince, 'ปัตตานี');
 assert.equal(vm43.filteredSections.length, 1);
 assert.equal(vm43.filteredSections[0].routeCode, '0043');
 assert.equal(vm43.filteredSections[0].sectionCode, '0302');
 assert.equal(vm43.filteredSections[0].kmStartLabel, '94+952');
 assert.equal(vm43.filteredSections[0].kmEndLabel, '98+427');
 assert.equal(vm43.filteredSections[0].lengthKm, 3.475);
 assert.equal(vm43.filteredSections[0].linkedContractCount, 1);
 assert.equal(vm43.selectedSection.id, 'HWY-S-SAMPLE-0043-0302');
 assert.equal(vm43.selectedRoute.id, 'HWY-R-SAMPLE-0043');
 assert.equal(vm43.mapFeatures.length, 1);
 assert.equal(vm43.mapFeatures[0].selected, true);

 // Search '0043' and '0302' and '302' give matching section with preserved leading zeros
 assert.equal(Selectors.selectHighwayWorkspaceViewModel({ registryData, filters: { query: '0043' } }).filteredSections[0].routeCode, '0043');
 assert.equal(Selectors.selectHighwayWorkspaceViewModel({ registryData, filters: { query: '0302' } }).filteredSections[0].sectionCode, '0302');
 assert.equal(Selectors.selectHighwayWorkspaceViewModel({ registryData, filters: { query: '302' } }).filteredSections[0].sectionCode, '0302');

 // Default active status shows 3 active sections (1 missing geometry still in table)
 const vmDefault = Selectors.selectHighwayWorkspaceViewModel({ registryData });
 assert.equal(vmDefault.filteredSections.length, 3);
 assert.equal(vmDefault.mapFeatures.length, 2);
 assert.equal(vmDefault.summaryCounts.missingGeometryCount, 1);
 assert(vmDefault.filteredSections.some(s => s.sectionCode === '0101' && s.hasGeometry === false));

 // All statuses include the inactive section, independent of old location metadata.
 const vmAll = Selectors.selectHighwayWorkspaceViewModel({
  registryData,
  filters: { statusFilter: 'all' }
 });
 assert.equal(vmAll.filteredSections.length, 4);

 // KM half-open boundary filter: [98+427, 100+000) must NOT match 0302 [94952, 98427)
 const vmBoundary = Selectors.selectHighwayWorkspaceViewModel({
  registryData,
  filters: { kmFrom: '98+427', kmTo: '100+000' }
 });
 assert.equal(vmBoundary.filteredSections.length, 0);

 // Overlapping KM [98+426, 100+000) matches 0302
 const vmOverlap = Selectors.selectHighwayWorkspaceViewModel({
  registryData,
  filters: { kmFrom: '98+426', kmTo: '100+000' }
 });
 assert.equal(vmOverlap.filteredSections.length, 1);
 assert.equal(vmOverlap.filteredSections[0].sectionCode, '0302');
});

test('Phase 3 suggestControlSectionsForSegment matches 43/0043 + 0302/302 without mutating inputs', () => {
 const fixtures = createPhase1SyntheticFixtures();
 const routesSnap = structuredClone(fixtures.routes);
 const sectionsSnap = structuredClone(fixtures.sections);

 const seg = {
  routeNumber: '43',
  controlSection: '302',
  sectionName: 'ชื่อเดิมที่ผู้ใช้กรอก',
  kmStart: '95+000',
  kmEnd: '98+000',
  direction: 'ขาเข้า',
  routeNote: 'หมายเหตุเดิม'
 };
 const segSnap = structuredClone(seg);

 const res = Rules.suggestControlSectionsForSegment(seg, fixtures.routes, fixtures.sections);
 assert.deepEqual(seg, segSnap);
 assert.deepEqual(fixtures.routes, routesSnap);
 assert.deepEqual(fixtures.sections, sectionsSnap);

 assert.equal(res.status, 'exact');
 assert.equal(res.candidates.length, 1);
 assert.equal(res.bestCandidate.sectionId, 'HWY-S-SAMPLE-0043-0302');
 assert.equal(res.bestCandidate.routeCode, '0043');
 assert.equal(res.bestCandidate.sectionCode, '0302');
 assert.equal(res.bestCandidate.kmStartLabel, '94+952');
 assert.equal(res.bestCandidate.kmEndLabel, '98+427');
 assert.deepEqual(res.warnings, []);

 // Also supports leading zeros, 'ทล.' prefix, full-width digits, and snake_case Postgres rows
 const snakeRoutes = [{ id: 'R-SNK', network_owner_code: 'DOH', route_code: '0043', official_name: 'สาย 43', is_active: true }];
 const snakeSections = [{
  id: 'S-SNK',
  route_id: 'R-SNK',
  section_code: '0302',
  section_name: 'มะพร้าวต้นเดียว–ปูยุดบารู',
  km_start_m: 94952,
  km_end_m: 98427,
  is_active: true
 }];
 const resFullWidth = Rules.suggestControlSectionsForSegment(
  { routeNumber: 'ทล. ００４３', controlSection: '０３０２', kmStart: '94+952', kmEnd: '98+427' },
  snakeRoutes,
  snakeSections
 );
 assert.equal(resFullWidth.status, 'exact');
 assert.equal(resFullWidth.bestCandidate.sectionId, 'S-SNK');
 assert.deepEqual(resFullWidth.warnings, []);

 // Unmatched returns 'none'
 assert.equal(
  Rules.suggestControlSectionsForSegment({ routeNumber: '9999', controlSection: '0100' }, fixtures.routes, fixtures.sections).status,
  'none'
 );
 assert.equal(
  Rules.suggestControlSectionsForSegment({ routeNumber: '', controlSection: '0302' }, fixtures.routes, fixtures.sections).status,
  'none'
 );
});

test('Phase 3 suggestControlSectionsForSegment returns ambiguous on multi-section or multi-owner matches without guessing', () => {
 const routes = [
  { id: 'R-DOH-43', networkOwnerCode: 'DOH', routeCode: '0043', officialName: 'ทล.43 (กรมทางหลวง)', isActive: true },
  { id: 'R-DRR-43', networkOwnerCode: 'DRR', routeCode: '0043', officialName: 'สาย 43 (ทช.)', isActive: true }
 ];
 const sections = [
  { id: 'S-DOH-0301', routeId: 'R-DOH-43', sectionCode: '0301', sectionName: 'ตอน 1', kmStartM: 50000, kmEndM: 94952, isActive: true },
  { id: 'S-DOH-0302', routeId: 'R-DOH-43', sectionCode: '0302', sectionName: 'มะพร้าวต้นเดียว–ปูยุดบารู', kmStartM: 94952, kmEndM: 98427, isActive: true },
  { id: 'S-DRR-0302', routeId: 'R-DRR-43', sectionCode: '0302', sectionName: 'สายรอง 0302', kmStartM: 0, kmEndM: 5000, isActive: true },
  { id: 'S-INACTIVE', routeId: 'R-DOH-43', sectionCode: '0303', sectionName: 'ปิดใช้งาน', kmStartM: 98427, kmEndM: 105000, isActive: false }
 ];

 // Multiple owners both have section 0302 -> ambiguous, never guesses silently
 const multiOwner = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '302', kmStart: '95+000', kmEnd: '96+000' },
  routes,
  sections
 );
 assert.equal(multiOwner.status, 'ambiguous');
 assert.equal(multiOwner.bestCandidate, null);
 assert.equal(multiOwner.candidates.length, 2);
 assert.deepEqual(new Set(multiOwner.candidates.map(c => c.networkOwnerCode)), new Set(['DOH', 'DRR']));
 // Candidate whose KM contains 95+000..96+000 is ordered first while still ambiguous
 assert.equal(multiOwner.candidates[0].sectionId, 'S-DOH-0302');
 assert.equal(multiOwner.candidates[0].kmContained, true);
 assert.equal(multiOwner.candidates[1].kmOutsideSection, true);

 // Multiple active sections on same route when controlSection is omitted (inactive excluded)
 const multiSection = Rules.suggestControlSectionsForSegment(
  { routeNumber: '0043', controlSection: '' },
  [routes[0]],
  sections
 );
 assert.equal(multiSection.status, 'ambiguous');
 assert.equal(multiSection.bestCandidate, null);
 assert.equal(multiSection.candidates.length, 2);
 assert(!multiSection.candidates.some(c => c.sectionId === 'S-INACTIVE'));

 // Multiple matching routes with omitted controlSection even if only one route has a section -> still ambiguous
 const multiRouteOneSection = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '' },
  routes,
  [sections[1]]
 );
 assert.equal(multiRouteOneSection.status, 'ambiguous');
 assert.equal(multiRouteOneSection.bestCandidate, null);
 assert.equal(multiRouteOneSection.candidates.length, 1);
});

test('Phase 3 suggestControlSectionsForSegment emits non-blocking km_outside_section and km_reversed_or_invalid warnings', () => {
 const fixtures = createPhase1SyntheticFixtures();

 // Exceeds section end 98+427 -> km_outside_section warning, still exact match
 const overEnd = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '96+000', kmEnd: '99+000' },
  fixtures.routes,
  fixtures.sections
 );
 assert.equal(overEnd.status, 'exact');
 assert.equal(overEnd.bestCandidate.sectionId, 'HWY-S-SAMPLE-0043-0302');
 assert.deepEqual(overEnd.warnings, ['km_outside_section']);

 // Below section start 94+952 -> km_outside_section warning
 const beforeStart = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '94+000', kmEnd: '96+000' },
  fixtures.routes,
  fixtures.sections
 );
 assert.deepEqual(beforeStart.warnings, ['km_outside_section']);

 // Point KM at half-open upper bound 98+427 is outside [94952, 98427)
 const atExclusiveEnd = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '98+427', kmEnd: '98+427' },
  fixtures.routes,
  fixtures.sections
 );
 assert.deepEqual(atExclusiveEnd.warnings, ['km_outside_section']);

 // Point KM inside [94952, 98427) has no warning
 const pointInside = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '95+000', kmEnd: '95+000' },
  fixtures.routes,
  fixtures.sections
 );
 assert.deepEqual(pointInside.warnings, []);

 // Reversed KM or malformed KM -> km_reversed_or_invalid
 const reversed = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '98+000', kmEnd: '95+000' },
  fixtures.routes,
  fixtures.sections
 );
 assert.equal(reversed.status, 'exact');
 assert.deepEqual(reversed.warnings, ['km_reversed_or_invalid']);

 const malformed = Rules.suggestControlSectionsForSegment(
  { routeNumber: '43', controlSection: '0302', kmStart: '94+1000', kmEnd: '96+000' },
  fixtures.routes,
  fixtures.sections
 );
 assert.deepEqual(malformed.warnings, ['km_reversed_or_invalid']);
});

test('Phase 3 computeReversibleSectionLink and unlinkReversibleSection preserve original segment text fields cleanly', () => {
 const fixtures = createPhase1SyntheticFixtures();
 const route = fixtures.routes[0];
 const section = fixtures.sections[0];
 const original = {
  routeNumber: '43',
  controlSection: '302',
  sectionName: 'ชื่อเดิมตามสัญญา ปน.1/2569',
  kmStart: '95+100',
  kmEnd: '99+000',
  direction: 'ขาเข้าปัตตานี',
  routeNote: 'ข้อความหมายเหตุเดิม',
  highway: 'legacy-highway-field'
 };
 const origSnap = structuredClone(original);

 const linked = Rules.computeReversibleSectionLink(original, section, route, {
  linkedAt: '2026-12-08T00:00:00.000Z'
 });
 assert.deepEqual(original, origSnap);

 // Original user text fields remain 100% untouched
 assert.equal(linked.routeNumber, '43');
 assert.equal(linked.controlSection, '302');
 assert.equal(linked.sectionName, 'ชื่อเดิมตามสัญญา ปน.1/2569');
 assert.equal(linked.kmStart, '95+100');
 assert.equal(linked.kmEnd, '99+000');
 assert.equal(linked.direction, 'ขาเข้าปัตตานี');
 assert.equal(linked.routeNote, 'ข้อความหมายเหตุเดิม');
 assert.equal(linked.highway, 'legacy-highway-field');

 // Link fields populated
 assert.equal(linked.highwaySectionId, 'HWY-S-SAMPLE-0043-0302');
 assert.equal(linked.highwayRouteId, 'HWY-R-SAMPLE-0043');
 assert.equal(linked.highwaySectionLabel, 'ทล.0043 ตอน 0302 มะพร้าวต้นเดียว–ปูยุดบารู (94+952–98+427)');
 assert.equal(linked.highwayLinkedAt, '2026-12-08T00:00:00.000Z');

 // Unlink clears only highway* link fields cleanly
 const linkedSnap = structuredClone(linked);
 const unlinked = Rules.unlinkReversibleSection(linked);
 assert.deepEqual(linked, linkedSnap);
 assert.deepEqual(unlinked, original);
 for (const key of Rules.HIGHWAY_SEGMENT_LINK_FIELDS) {
  assert.equal(Object.hasOwn(unlinked, key), false);
 }

 assert.throws(() => Rules.computeReversibleSectionLink(original, null, route), /section\.id/);
});

test('Phase 3 formatSegmentLinkSummary and selectAssetHighwayContext produce read-only summaries without mutation', () => {
 const fixtures = createPhase1SyntheticFixtures();
 const route = fixtures.routes[0];
 const section = fixtures.sections[0];

 const unlinkedSummary = Selectors.formatSegmentLinkSummary({ routeNumber: '43', controlSection: '0302' });
 assert.equal(unlinkedSummary.linked, false);
 assert.equal(unlinkedSummary.badgeText, '');

 const linked = Rules.computeReversibleSectionLink(
  { routeNumber: '43', controlSection: '302', kmStart: '95+000', kmEnd: '99+500' },
  section,
  route,
  { linkedAt: '2026-12-08T00:00:00.000Z' }
 );
 const withSection = Selectors.formatSegmentLinkSummary(linked, section, route);
 assert.equal(withSection.linked, true);
 assert.equal(withSection.sectionId, 'HWY-S-SAMPLE-0043-0302');
 assert.equal(withSection.kmRangeLabel, '94+952–98+427');
 assert.equal(withSection.lengthKm, 3.475);
 assert.match(withSection.badgeText, /^เชื่อมทะเบียน: ทล\.0043 ตอน 0302/);
 assert.match(withSection.detailText, /94\+952–98\+427/);
 assert.deepEqual(withSection.warnings, ['km_outside_section']);

 // Fallback when section/route lookup not yet loaded
 const withoutSection = Selectors.formatSegmentLinkSummary(linked);
 assert.equal(withoutSection.linked, true);
 assert.equal(withoutSection.badgeText, `เชื่อมทะเบียน: ${linked.highwaySectionLabel}`);
 assert.deepEqual(withoutSection.warnings, []);

 // Asset History matches the PN Weekly control section without generating a source badge.
 const ctxExact = Selectors.selectAssetHighwayContext(
  { routeNumber: '43', controlSection: '302' },
  { routes: fixtures.routes, sections: fixtures.sections }
 );
 assert.equal(ctxExact.matched, true);
 assert.equal(ctxExact.status, 'exact');
 assert.equal(ctxExact.sectionId, 'HWY-S-SAMPLE-0043-0302');
 assert.match(ctxExact.section.label, /ทล\.0043 ตอน 0302/);

 const ctxNone = Selectors.selectAssetHighwayContext(
  { routeNumber: '9999', controlSection: '0100' },
  { routes: fixtures.routes, sections: fixtures.sections }
 );
 assert.equal(ctxNone.matched, false);
 assert.equal(ctxNone.section, null);
});


// Line preview never rewrites referenced geometry or treats partial right-of-way as full width.
test('preview route colors are stable across reorder, unique, and reject duplicate explicit colors', () => {
 const routes = Array.from({length: 39}, (_, i) => 'route-' + i);
 const colors = Rules.assignHighwayPreviewColors(routes, new Map([['route-0', '#224466']]));
 assert.equal(colors.get('route-0'), '#224466');
 assert.equal(new Set(colors.values()).size, routes.length);
 assert.deepEqual(colors, Rules.assignHighwayPreviewColors([...routes].reverse(), new Map([['route-0', '#224466']])));
 assert.throws(() => Rules.assignHighwayPreviewColors(['a','b'], new Map([['a','#aabbcc'],['b','#AABBCC']])), RangeError);
});

test('preview segment width distinguishes measured pavement, full right-of-way and unknown side', () => {
 assert.deepEqual(Rules.highwayPreviewSegmentWidth({widthM: 7}, 'pavement'), {widthM: 7});
 assert.deepEqual(Rules.highwayPreviewSegmentWidth({rowWidthLeftM: 18, rowWidthRightM: 23}, 'row'), {widthM: 41, leftM: 18, rightM: 23});
 assert.equal(Rules.highwayPreviewSegmentWidth({rowWidthLeftM: 18, totalRowWidthM: 18}, 'row'), null);
 assert.equal(Rules.highwayPreviewSegmentWidth({widthM: 0}, 'pavement'), null);
});

test('line edits are immutable, preserve other parts and measure length without joining gaps', () => {
 const before = {type: 'MultiLineString', coordinates: [[[101.2, 6.8],[101.21, 6.8]], [[101.5, 6.8],[101.51, 6.8]]]};
 const changed = Rules.editHighwayLinePreview(before, {action:'insert', lineIndex:0, index:1, point:[101.205, 6.805]});
 assert.deepEqual(before.coordinates[0], [[101.2, 6.8],[101.21, 6.8]]);
 assert.deepEqual(changed.coordinates[1], before.coordinates[1]);
 const base = Rules.measureHighwayPreviewMetres(before);
 assert.ok(base > 2100 && base < 2300);
 assert.ok(Rules.measureHighwayPreviewMetres(changed) > base);
 assert.equal(Rules.editHighwayLinePreview(before, {action:'move', index:0, point:[6.8, 101.2]}), null);
 assert.equal(Rules.editHighwayLinePreview(before, {action:'remove', index:0}), null);
});

test('route colors stay unique when the registry exceeds the initial palette', () => {
 const routes = Array.from({length: 500}, (_, i) => 'route-' + i);
 assert.equal(new Set(Rules.assignHighwayPreviewColors(routes).values()).size, routes.length);
});

test('construction overlays honor year and funding; exact whole sections only, preserving original geometry', () => {
 const line = {type:'LineString', coordinates:[[101.2,6.8],[101.21,6.8]]};
 const registry = {routes:[{id:'route',routeCode:'0042',networkOwnerCode:'DOH'}],sections:[
  {id:'section',routeId:'route',sectionCode:'0201',kmStartM:10000,kmEndM:12000,referenceGeom:line}
 ]};
 const seg = {routeNumber:'42',controlSection:'201',kmStart:'12+000',kmEnd:'10+000'};
 const record = {id:'PN-1',contract:'ปน.1/2569',title:'ปรับปรุงทาง',year:2569,funding:'DOH',segments:[seg,seg,{...seg,kmEnd:'11+000'}]};
 const result = Rules.selectConstructionMapOverlays({
  records:[record,{...record,id:'p2',funding:'PROVINCE'},{...record,id:'p3',year:2570},{...record,id:'p4',deletedAt:'2026-01-01'}],
  year:2569,funding:'DOH',registry,projectKm:Rules.parseKmMetresStrict
 });
 assert.equal(result.overlays.length,1);
 assert.equal(result.overlays[0].contract,'ปน.1/2569');
 assert.equal(result.overlays[0].kmStartLabel,'12+000');
 assert.deepEqual(result.overlays[0].referenceGeom,line);
 assert.notEqual(result.overlays[0].referenceGeom,line);
 assert.deepEqual(result.unresolved.map(x=>x.reason),['station-calibration-required']);
 const ambiguous = {...registry,sections:[...registry.sections,{...registry.sections[0],id:'other'}]};
 const scope = {year:2569,funding:'DOH',registry:ambiguous,projectKm:Rules.parseKmMetresStrict};
 assert.equal(Rules.selectConstructionMapOverlays({...scope,records:[{...record,segments:[seg]}]}).overlays.length,0);
 assert.equal(Rules.selectConstructionMapOverlays({...scope,records:[{...record,segments:[{...seg,highwaySectionId:'section'}]}]}).overlays.length,1);
});
test('selectSyncedRoadCatalogRows joins active sections with active routes, preserves leading zeros and discontinuous sections, and sorts cleanly', () => {
 const registryData = {
  routes: [
   { id: 'R-4157', network_owner_code: 'DOH', route_code: '4157', official_name: 'สาย 4157', is_active: true },
   { id: 'R-0042', network_owner_code: 'doh', route_code: '0042', official_name: 'สาย 42', is_active: true },
   { id: 'R-INACTIVE', network_owner_code: 'DOH', route_code: '0409', official_name: 'สายปิดใช้งาน', is_active: false }
  ],
  sections: [
   {
    id: 'S-4157-B',
    route_id: 'R-4157',
    section_code: '0101',
    section_name: 'ช่วงที่ 2 (ขาดตอน)',
    km_start_m: 12000,
    km_end_m: 15500,
    province_name: 'ปัตตานี',
    district_code: '9401',
    km_direction_status: 'ascending',
    is_active: true
   },
   {
    id: 'S-4157-A',
    route_id: 'R-4157',
    section_code: '0101',
    section_name: 'ช่วงที่ 1 (ขาดตอน)',
    km_start_m: 0,
    km_end_m: 4250,
    province_name: 'ปัตตานี',
    district_code: '9401',
    km_direction_status: 'ascending',
    is_active: true
   },
   {
    id: 'S-0042-0201',
    route_id: 'R-0042',
    section_code: '0201',
    section_name: 'ดอนรัก–ยะหริ่ง',
    km_start_m: 94952,
    km_end_m: 102500,
    province_name: 'ปัตตานี',
    district_code: '9409',
    km_direction_status: 'reversed',
    is_active: true
   },
   {
    id: 'S-0042-INACTIVE',
    route_id: 'R-0042',
    section_code: '0202',
    section_name: 'ตอนปิดใช้งาน',
    km_start_m: 102500,
    km_end_m: 110000,
    is_active: false
   },
   {
    id: 'S-ORPHAN-ROUTE-INACTIVE',
    route_id: 'R-INACTIVE',
    section_code: '0100',
    section_name: 'อยู่บนสายทางที่ปิดใช้งาน',
    km_start_m: 0,
    km_end_m: 3000,
    is_active: true
   }
  ]
 };
 const snap = structuredClone(registryData);
 const rows = Selectors.selectSyncedRoadCatalogRows(registryData);

 assert.deepEqual(registryData, snap);
 assert.equal(rows.length, 3);
 assert.deepEqual(
  rows.map(r => ({ id: r.id, routeNumber: r.routeNumber, controlSection: r.controlSection, kmStartM: r.kmStartM })),
  [
   { id: 'S-0042-0201', routeNumber: '0042', controlSection: '0201', kmStartM: 94952 },
   { id: 'S-4157-A', routeNumber: '4157', controlSection: '0101', kmStartM: 0 },
   { id: 'S-4157-B', routeNumber: '4157', controlSection: '0101', kmStartM: 12000 }
  ]
 );
 assert.deepEqual(rows[0], {
  id: 'S-0042-0201',
  routeId: 'R-0042',
  networkOwnerCode: 'DOH',
  routeNumber: '0042',
  controlSection: '0201',
  sectionName: 'ดอนรัก–ยะหริ่ง',
  kmStartM: 94952,
  kmEndM: 102500,
  kmRangeLabel: '94+952–102+500',
  provinceName: 'ปัตตานี',
  districtCode: '9409',
  kmDirectionStatus: 'reversed'
 });
 assert.equal(rows[1].kmRangeLabel, '0+000–4+250');
 assert.deepEqual(Selectors.selectSyncedRoadCatalogRows({}), []);
 assert.deepEqual(Selectors.selectSyncedRoadCatalogRows(null), []);
});

test('selectCatalogReferenceMetrics counts active sections from registryData and falls back to legacy roadSections only when omitted', () => {
 const state = {
  contractors: [{ id: 'c1' }],
  supervisors: [{ id: 's1' }],
  workCodes: [{ id: 'wc1' }],
  budgetAccounts: [{ id: 'b1' }],
  settings: {
   roadSections: [
    { id: 'legacy-1', routeNumber: '42', controlSection: '0100' },
    { id: 'legacy-2', routeNumber: '43', controlSection: '0302' }
   ]
  }
 };

 // Omitted or null -> falls back to legacy state.settings.roadSections
 assert.equal(selectCatalogReferenceMetrics(state)[2].value, '2 ตอน');
 assert.equal(selectCatalogReferenceMetrics(state, null)[2].value, '2 ตอน');

 // Registry provided -> counts active sections (excluding inactive sections and sections on inactive routes)
 const registryData = {
  routes: [
   { id: 'R1', route_code: '0042', is_active: true },
   { id: 'R2', route_code: '0409', is_active: false }
  ],
  sections: [
   { id: 'S1', route_id: 'R1', section_code: '0201', is_active: true },
   { id: 'S2', route_id: 'R1', section_code: '0202', is_active: true },
   { id: 'S3', route_id: 'R1', section_code: '0203', is_active: true },
   { id: 'S4', route_id: 'R1', section_code: '0204', is_active: false },
   { id: 'S5', route_id: 'R2', section_code: '0100', is_active: true }
  ]
 };
 assert.equal(selectCatalogReferenceMetrics(state, registryData)[2].value, '3 ตอน');

 // Empty registry explicitly passed -> 0 ตอน (does not leak stale legacy roadSections)
 assert.equal(selectCatalogReferenceMetrics(state, { routes: [], sections: [] })[2].value, '0 ตอน');
});



test('configured Roadnet read paths do not include or fall back to synthetic records', async () => {
 for(const name of ['app.js','src/highway-controller.js','roadnet.js']){
  const source=readFileSync(new URL('../'+name,import.meta.url),'utf8');
  assert.doesNotMatch(source,/HWY-(?:R|S|PAV|ROW)-SAMPLE-|createPhase[12]Synthetic(?:Fixtures|Segments)/);
 }
 // Run the actual factory: a detached source fragment loses controller-local
 // rollout, registry-token and connection bindings and can report a false load error.
 const {createHighwayController}=await import('../src/highway-controller.js');
 const markedRoute={id:'fixture-route',source_system:'synthetic_phase1_sample'};
 const markedSection={id:'fixture-section',route_id:markedRoute.id};
 for(const deferRowReads of [false,true]) for(const [online,configured,answer,expected] of [
  [true,true,'ok','real'],[true,true,'empty','empty'],[true,true,'sample-only','empty'],
  [true,true,'bad','error'],[true,true,'throw','error'],[false,true,'ok','error'],[true,false,'ok','error'],
 ]){
  const label=JSON.stringify({deferRowReads,online,configured,answer});
  const config=configured?Object.freeze({url:'https://fixture.supabase.co',key:'fixture-only'}):null;
  const reads=[];
  let calls=0,failedRefresh=false;
  const cloud={config:()=>config,async loadHighwayRegistryCloud(){
   calls++;
   if(failedRefresh||answer==='throw')throw Error('offline');
   if(answer==='bad')return null;
   return {routes:answer==='ok'?[{id:'real'},markedRoute]:answer==='sample-only'?[markedRoute]:[],
    sections:answer==='empty'?[]:[markedSection]};
  },async loadHighwaySegmentsCloud({kind}){
   reads.push(kind);
   const segments=[
    ...(answer==='ok'?[{id:kind+'-fixture'}]:[]),
    {id:kind+'-marked',sourceSystem:'synthetic_phase2_sample'},
    {id:kind+'-orphan',section_id:markedSection.id},
   ].filter(row=>answer!=='empty'||row.sourceSystem);
   return deferRowReads?{kind,section_id:null,segments}:{segments};
  }};
  const host={online,cloud,view:'elsewhere',render(){},cloudMode:configured,DEFAULT_HIGHWAY_CONFIG:Rules.DEFAULT_HIGHWAY_CONFIG,
   filterRoadnetSampleRegistry:Rules.filterRoadnetSampleRegistry,filterRoadnetSampleSegments:Rules.filterRoadnetSampleSegments};
  const controller=deferRowReads?createHighwayController(host,{deferRowReads:true}):createHighwayController(host);
  const state=controller.highwayState;
  state.tab='row'; // Exercise both ledger reads, not merely the admission guard.
  await controller.loadHighwayRegistry();
  assert.equal(state.error?'error':state.registryData.routes.length?'real':'empty',expected,label+': '+state.error);
  assert.equal(calls,online&&configured?1:0,label);
  assert.deepEqual(reads,expected==='error'?[]:['pavement','row'],label);
  assert.deepEqual(state.registryData.sections,[],label);
  assert.equal(state.isSyntheticFallback,false,label);
  if(expected==='real'){
   assert.deepEqual(state.registryData.routes,[{id:'real'}]);
   assert.deepEqual(state.pavementSegments,[{id:'pavement-fixture'}]);
   assert.deepEqual(state.rowSegments,[{id:'row-fixture'}]);
   const snapshot=structuredClone([state.registryData,state.pavementSegments,state.rowSegments]);
   failedRefresh=true;
   await controller.loadHighwayRegistry(true);
   assert.match(state.error,/offline/);
   assert.deepEqual([state.registryData,state.pavementSegments,state.rowSegments],snapshot,label);
  }else{
   assert.deepEqual(state.registryData.routes,[],label);
   assert.deepEqual(state.pavementSegments,[],label);
   assert.deepEqual(state.rowSegments,[],label);
  }
 }
});

test('pavement and right-of-way keep their own ordered fields with shared geometry and identity', () => {
 const geometry={type:'LineString', coordinates:[[101,6.7],[101.01,6.7]]};
 const registryData={
  routes:[{id:'r',route_code:'0042'}],
  sections:[{id:'s',route_id:'r',section_code:'0201',section_name:'ช่วงทดสอบ',km_start_m:1000,km_end_m:1500}]
 };
 const laneDetails=[{lane:'L1',surface_type:'AC.',shoulder_type:'Conc.'}];
 const segment={section_id:'s',kmStartM:'1+000',km_end_m:1500,side:'LEFT',geometry,surface_type:'AC',
  row_width_left_m:4,row_width_right_m:6,legal_reference:'QA-ROW',lane_details:laneDetails,
  tambon_name:'บ่อทอง',amphoe_name:'หนองจิก',province_name:'ปัตตานี',note:'สังเกต'};
 const pavement=Selectors.selectPavementViewModel({registryData,pavementSegments:[segment]}).filteredSegments[0];
 const row=Selectors.selectRowViewModel({registryData,rowSegments:[segment]}).filteredSegments[0];
 for (const item of [pavement,row]) {
  assert.deepEqual([item.routeCode,item.sectionCode,item.side,item.kmStartLabel,item.kmEndLabel,item.lengthM],['0042','0201','left','1+000','1+500',500]);
  assert.deepEqual(Object.keys(item).slice(0,9),['id','sectionId','section_id','routeCode','route_code','sectionCode','section_code','sectionName','section_name']);
  assert.deepEqual(Object.keys(item).slice(-10),['referenceGeom','geometrySource','recordedGeometry','hasGeometry','bounds','geometryRevision','sourceBatchId','sourceSystem','isActive','isReadOnlySample']);
  assert.deepEqual(item.geometry,geometry);
  assert.deepEqual(item.recordedGeometry,geometry);
  assert.equal(item.geometrySource,'segment');
  assert.equal(item.note,'สังเกต');
 }
 assert.equal(pavement.id,'PAV-s-1000-0');
 assert.equal(pavement.surfaceTone,'ac');
 assert.deepEqual(pavement.laneDetails,laneDetails);
 assert.deepEqual([pavement.tambon,pavement.amphoe,pavement.province],['บ่อทอง','หนองจิก','ปัตตานี']);
 assert.equal(row.id,'ROW-s-1000-0');
 assert.equal(row.totalRowWidthM,10);
 assert.equal(row.legalReference,'QA-ROW');
});

test('right-of-way follows the current registry label via its section ID without changing details or geometry', () => {
 const geometry={type:'LineString',coordinates:[[101,6.7],[101.01,6.7]]};
 const record={id:'row-s',section_id:'s',route_code:'0077',section_code:'0999',section_name:'Copied title',
  km_start_m:1000,km_end_m:1500,side:'both',row_width_left_m:8,row_width_right_m:9,legal_reference:'QA-ROW',geometry};
 const options={rowSegments:[record],filters:{sectionId:'s'},selectedSegmentId:'row-s'};
 const read=(official_name,section_name)=>Selectors.selectRowViewModel({...options,registryData:{
  routes:[{id:'r',route_code:'0042',official_name}],
  sections:[{id:'s',route_id:'r',section_code:'0201',section_name,km_start_m:1000,km_end_m:1500}]
 }});
 const before=read('Initial route','Initial section'), after=read('Renamed route','Renamed section');
 assert.equal(after.filteredSegments.length,1);
 assert.deepEqual([after.selectedSegment.id,after.selectedSegment.sectionId,after.selectedSegment.routeCode,after.selectedSegment.sectionCode,after.selectedSegment.sectionName],
  ['row-s','s','0042','0201','Renamed section']);
 assert.deepEqual(after.selectedSegment,{...before.selectedSegment,sectionName:'Renamed section',section_name:'Renamed section'});
 assert.deepEqual(after.selectedSegment.recordedGeometry,geometry);
 assert.deepEqual([after.selectedSegment.totalRowWidthM,after.selectedSegment.legalReference],[17,'QA-ROW']);
 assert.equal(record.section_name,'Copied title');
 const unmatched=Selectors.selectRowViewModel(options).filteredSegments[0];
 assert.equal(unmatched.sectionName,'Copied title');
});
test('ROW map gets known orientation without changing centreline or pavement identity', () => {
 const record={id:'row',section_id:'s',km_start_m:1000,km_end_m:1500,side:'both',row_width_left_m:15,row_width_right_m:25};
 const reference_geom={type:'LineString',coordinates:[[101.0045,6.7],[101,6.7]]};
 const read=(km_direction_status,segment=record)=>Selectors.selectRowViewModel({
  registryData:{routes:[{id:'r',route_code:'0042'}],sections:[{
   id:'s',route_id:'r',section_code:'0201',km_start_m:1000,km_end_m:1500,reference_geom,km_direction_status
  }]},rowSegments:[segment],selectedSegmentId:record.id
 }).mapFeatures[0];
 const full=read('reversed');
 assert.equal(full.rowAxisReverse,true);
 assert.deepEqual(full.geometry,reference_geom);
 assert.deepEqual([full.rowWidthLeftM,full.rowWidthRightM],[15,25]);
 assert.equal(read('ascending').rowAxisReverse,false);
 assert.equal(read('unconfirmed').rowAxisReverse,null);
 const part=read('reversed',{...record,km_start_m:1250});
 assert.equal(part.geometrySource,'registry-estimate');
 assert.equal(part.rowAxisReverse,true);
 assert.ok(part.geometry.coordinates[0][0]>part.geometry.coordinates.at(-1)[0]);
});

test('pavement sorts restored segments by station before year or insertion order', () => {
 const registryData={routes:[{id:'r',route_code:'0042'}],sections:[{id:'s',route_id:'r',section_code:'0201',km_start_m:69590,km_end_m:80000}]};
 const row=(id,km_start_m,km_end_m,survey_year)=>({id,section_id:'s',km_start_m,km_end_m,survey_year,side:'both',surface_type:'AC.'});
 const before=row('first',69590,77300,2568), after=row('last',77811,78000,2568), restored=row('restored',77300,77811,2569);
 const select=pavementSegments=>Selectors.selectPavementViewModel({registryData,pavementSegments,filters:{sectionId:'s'}}).filteredSegments.map(x=>x.id);
 assert.deepEqual(select([after,before]),['first','last']);
 assert.deepEqual(select([after,before,restored]),['first','restored','last']);
 assert.deepEqual(select([restored,before,after]),['first','restored','last']);
});

test('pavement map keeps confirmed main lines while retaining every active ledger row', () => {
 const line={type:'LineString',coordinates:[[101.25,6.8691],[101.251,6.8701]]};
 const otherLine={type:'LineString',coordinates:[[101.25,6.8705],[101.251,6.8715]]};
 const registryData={routes:[{id:'r',route_code:'0042'}],sections:[
  {id:'s',route_id:'r',section_code:'0201',km_start_m:69759,km_end_m:77300,km_direction_status:'ascending',reference_geom:line}
 ]};
 const main={id:'main',section_id:'s',km_start_m:69759,km_end_m:77300,geometry:otherLine,road_type:'ทางหลัก',surface_type:'AC.',side:'both'};
 const pavementSegments=[
  main,
  {...main,id:'frontage',road_type:'ทางขนาน',surface_type:'Conc.'},
  {...main,id:'parallel',road_type:'parallel road'},
  {...main,id:'uturn',road_form:'จุด U-turn'},
  {...main,id:'other',road_type:'ทางอื่นๆ'},
  {...main,id:'ambiguous',road_type:'',road_form:'ทางหลัก',lane:'L1'},
  {...main,id:'missing-line',geometry:null,section_id:'no-reference'},
  {...main,id:'legacy-main',road_type:undefined,lane:' ＭＡＩＮ ＲＯＡＤ '},
 ];
 const vm=Selectors.selectPavementViewModel({registryData,pavementSegments,selectedSegmentId:'frontage'});
 assert.equal(vm.filteredSegments.length,8);
 assert.equal(vm.selectedSegment.id,'frontage');
 assert.deepEqual(vm.mapFeatures.map(s=>s.id),['legacy-main','main']);
 assert.ok(vm.mapFeatures.every(s=>s.selected===false&&s.geometrySource==='registry'));
 assert.deepEqual(vm.mapFeatures.find(s=>s.id==='main').geometry,line);
 assert.deepEqual(Selectors.selectPavementViewModel({registryData,pavementSegments:[pavementSegments[1]]}).mapFeatures,[]);
});

test('retired route and section metadata cannot hide registry records or match search',()=>{
 const registryData={routes:[{id:'r',route_code:'0042',official_name:'Official route',aliases:['Official alias'],network_owner_code:'Retired Owner Fixture',highway_class:'Retired Class Fixture'}],sections:[{id:'s',route_id:'r',section_code:'0201',section_name:'Official section',km_start_m:100,km_end_m:200,province_name:'Retired Province Fixture',bureau_code:'Retired Bureau Fixture',district_code:'Retired District Fixture',subdistrict_code:'Retired Depot Fixture',amphoe_name:'Retired Amphoe Fixture',tambon_name:'Retired Tambon Fixture',valid_from:'2026-01-01',valid_to:'2026-12-31'}]};
 const view=filters=>Selectors.selectHighwayWorkspaceViewModel({registryData,filters});
 assert.equal(view({province:'legacy scope',bureauCode:'legacy scope'}).filteredSections[0].id,'s');
 assert.ok(!('validFrom' in view({}).filteredSections[0]));
 assert.ok(!('validTo' in view({}).filteredSections[0]));
 assert.equal(view({}).routeOptions[0].label,'ทล.0042 · Official route');
 for(const query of ['Retired Owner Fixture','Retired Class Fixture','Retired Province Fixture','Retired Bureau Fixture','Retired District Fixture','Retired Depot Fixture','Retired Amphoe Fixture','Retired Tambon Fixture','2026-01-01','2026-12-31']){
  assert.equal(view({query}).filteredRoutes.length,0,query);assert.equal(view({query}).filteredSections.length,0,query);
 }
 for(const query of ['0042','0201','Official route','Official section'])assert.equal(view({query}).filteredSections.length,1,query);
 assert.equal(view({query:'Official alias'}).filteredRoutes.length,1);
 assert.equal(view({kmFrom:'0+200',kmTo:'0+300'}).filteredSections.length,0);
});

test('logical ledger section selection expands only verified physical ranges and exports retain the separate records',()=>{
 const routes=[{id:'route-1',route_code:'0088',official_name:'ทางทดสอบ'},{id:'route-2',route_code:'0089',official_name:'ทางอื่น'}];
 const mkSection=(id,start,end,extra={})=>({id,route_id:'route-1',section_code:'0102',section_name:'ตอนทดสอบ',
  km_start_m:start,km_end_m:end,depot_id:'depot-a',km_direction_status:'ascending',is_active:true,
  reference_geom:{type:'LineString',coordinates:[[101+start/100000,6.7],[101+end/100000,6.7]]},...extra});
 const registryData={routes,sections:[mkSection('near',0,2185),mkSection('far',5385,10500),
  mkSection('unrelated',0,250,{route_id:'route-2',depot_id:'depot-b'})],
  depot_assignment_v1:true,depots:[{id:'depot-a'},{id:'depot-b'}]};
 const ledgers=registryData.sections.map(s=>({id:'ledger-'+s.id,section_id:s.id,km_start_m:s.km_start_m,km_end_m:s.km_end_m,
  road_type:'ทางหลัก',surface_type:s.id==='far'?'Concrete':'AC',lanes_left:1,lanes_right:1,row_width_left_m:0,row_width_right_m:s.id==='far'?30:20,
  geometry:s.reference_geom,is_active:true}));
 ledgers.push({id:'orphan',section_id:'no-canonical-parent',route_code:'0088',section_code:'0102',
  section_name:'ตอนทดสอบ',km_start_m:2300,km_end_m:5000,is_active:true});
 ledgers.push({...ledgers[0],id:'gap',km_start_m:3000,km_end_m:3300},
  {...ledgers[0],id:'straddles',km_start_m:2100,km_end_m:2200});
 const models=[
  (filters,registry=registryData)=>Selectors.selectPavementViewModel({registryData:registry,pavementSegments:ledgers,filters}),
  (filters,registry=registryData)=>Selectors.selectRowViewModel({registryData:registry,rowSegments:ledgers,filters})
 ];
 const physical=['near','far','unrelated'];
 for(const model of models){
  const start=model({});
  const [choice,regular]=start.sectionFilterOptions;
  assert.deepEqual(start.sectionOptions.map(s=>s.id),physical);
  assert.equal(start.sectionFilterOptions.length,2);
  assert.match(choice.label,/0088 0102.*0\+000.+2\+185.*5\+385.+10\+500/);
  assert.equal(regular.id,'unrelated');
  const scoped=model({sectionId:choice.id,depotId:'depot-a'});
  assert.deepEqual(scoped.selectedSectionIds,['near','far']);
  assert.match(scoped.sectionScopeWarning,/ไม่รวม 2 รายการ/);
  assert.deepEqual(scoped.filteredSegments.map(s=>s.sectionId),['near','far']);
  assert.deepEqual(scoped.mapFeatures.map(s=>s.sectionId),['near','far']);
  assert.ok(scoped.summaryMetrics.some(m=>m.value==='7.300 กม.'));
  assert.deepEqual(model({sectionId:choice.id,depotId:'depot-b'}).filteredSegments,[]);
  assert.deepEqual(model({sectionId:'near'}).filteredSegments.map(s=>s.id),['ledger-near','straddles','gap']);
  assert.ok(model({sectionId:'near'}).sectionFilterOptions.some(s=>s.id==='near'));
  const typed=model({query:'ทล.0088 / 0102'});
  assert.deepEqual(typed.filteredSegments.map(s=>s.sectionId),['near','far']);
  assert.match(typed.sectionScopeWarning,/ไม่รวม 2 รายการ/);
  assert.deepEqual(model({query:'0089 0102'}).filteredSegments.map(s=>s.id),['ledger-unrelated']);
  const partial=model({sectionId:choice.id,widthMin:25,surfaceType:'Concrete',depotId:'depot-a'});
  assert.deepEqual(partial.filteredSegments.map(s=>s.sectionId),['far']);
  assert.equal(partial.sectionScopeWarning,'');
  for(const changed of [{section_name:'ชื่อไทยต่างกัน'},{depot_id:'depot-b'},{km_start_m:2100},{is_active:false}]){
   const conflict={...registryData,sections:[registryData.sections[0],{...registryData.sections[1],...changed},registryData.sections[2]]};
   const stale=model({sectionId:choice.id},conflict);
   assert.deepEqual(stale.selectedSectionIds,[]);
   assert.deepEqual(stale.filteredSegments,[]);
   if(changed.is_active!==false){
    const conflictTyped=model({query:'0088 0102',depotId:'depot-a'},conflict);
    assert.deepEqual(conflictTyped.filteredSegments,[]);
    assert.match(conflictTyped.sectionScopeWarning,/ข้อมูลขัดแย้ง/);
   }
   assert.equal(stale.sectionFilterOptions.filter(s=>s.id.startsWith('logical-section:')).length,1); // only stale label
  }
  for(const missing of [{depot_id:''},{route_id:''}]){
   const unverified={...registryData,sections:registryData.sections.map((s,i)=>i<2?{
    ...s,route_code:'0088',...missing}:s)};
   assert.ok(model({},unverified).sectionFilterOptions.every(s=>!s.id.startsWith('logical-section:')));
   assert.deepEqual(model({sectionId:choice.id},unverified).filteredSegments,[]);
  }
 }
 const ws=filters=>Selectors.selectHighwayWorkspaceViewModel({registryData,filters});
 const exact=ws({query:'ทล.0088 / 0102',depotId:'depot-a'});
 assert.deepEqual(exact.filteredRoutes.map(r=>r.id),['route-1']);
 assert.deepEqual(exact.filteredSections.map(s=>s.id),['near','far']);
 assert.deepEqual(exact.mapFeatures.map(s=>s.geometry),registryData.sections.slice(0,2).map(s=>s.reference_geom));
 assert.equal(exact.summaryCounts.totalLengthKm,7.3);
 assert.deepEqual(ws({query:'0088 0102',kmFrom:'3+000',kmTo:'4+000'}).filteredSections,[]);
 assert.equal(ws({query:'0089'}).filteredSections[0].id,'unrelated');
 const conflicting={...registryData,sections:[registryData.sections[0],{...registryData.sections[1],section_name:'ชื่อไม่ตรง'},registryData.sections[2]]};
 const invalid=Selectors.selectHighwayWorkspaceViewModel({registryData:conflicting,filters:{query:'0088 0102'}});
 assert.deepEqual(invalid.filteredSections,[]);
 assert.deepEqual(invalid.filteredRoutes,[]);
 assert.match(invalid.sectionScopeWarning,/ข้อมูลขัดแย้ง/);
});

test('new highway facets use recorded depot membership, Pattani geography, counts and interval overlap',()=>{
 const routes=[{id:'a',route_code:'0042',official_name:'สายหนึ่ง'},{id:'b',route_code:'0043',official_name:'สายสอง'}];
 const sections=[{id:'a1',route_id:'a',section_code:'0201',section_name:'ตอนหนึ่ง',km_start_m:0,km_end_m:1000,depot_id:'d1',is_active:true},{id:'a2',route_id:'a',section_code:'0202',section_name:'ตอนปิด',km_start_m:1000,km_end_m:2000,depot_id:'d2',is_active:false},{id:'b1',route_id:'b',section_code:'0301',section_name:'ตอนสอง',km_start_m:0,km_end_m:1000,depot_id:'d2',is_active:true}];
 const registryData={routes,sections,depot_assignment_v1:true,depots:[{id:'d1'},{id:'d2'}]};
 const pav=[{id:'p1',section_id:'a1',km_start_m:0,km_end_m:100,road_type:'ทางหลัก',lanes_left:1,lanes_right:1,province_name:'ปัตตานี',amphoe_name:'โคกโพธิ์',tambon_name:'ทุ่งพลา',is_active:true},{id:'p2',section_id:'b1',km_start_m:0,km_end_m:100,road_type:'ทางขนาน',lanes_left:0,lanes_right:0,province_name:'ปัตตานี',amphoe_name:'เมืองปัตตานี',tambon_name:'สะบารัง',is_active:true},{id:'p3',section_id:'b1',km_start_m:100,km_end_m:200,lane:'ทางขนาน',province_name:'ยะลา',amphoe_name:'เมืองปัตตานี',tambon_name:'สะบารัง',is_active:true}];
 const reg=filters=>Selectors.selectHighwayWorkspaceViewModel({registryData,sectionAreaRows:pav,filters});
 assert.deepEqual(reg({depotId:'d2',routeDepotActiveOnly:true,status:'all'}).filteredRoutes.map(r=>r.id),['b']);
 assert.deepEqual(reg({sectionArea:{province:'ปัตตานี',amphoe:'โคกโพธิ์'}}).filteredSections.map(r=>r.id),['a1']);
 const model=filters=>Selectors.selectPavementViewModel({registryData,pavementSegments:pav,filters});
 assert.deepEqual(model({roadType:'ทางขนาน',lanesTotal:'0',amphoe:'เมืองปัตตานี'}).filteredSegments.map(r=>r.id),['p2']);
 assert.deepEqual(model({}).areaOptions.province,['ปัตตานี']);
 assert.ok(model({}).laneTotalOptions.includes('0'));
 const row=filters=>Selectors.selectRowViewModel({registryData,rowSegments:pav,filters});
 assert.deepEqual(row({kmFrom:'0+100',kmTo:'0+200'}).filteredSegments.map(r=>r.id),['p3']);
 assert.equal(row({kmFrom:'ไม่ใช่ กม.'}).filteredSegments.length,0);
});
