/** Create fresh non-production Phase 1 synthetic & read-only sample dataset for Pattani.
 * Marked with sourceSystem: 'synthetic_phase1_sample'. Always returns a fresh copy.
 * @returns {{routes:Array<object>, sections:Array<object>, audit:Array<object>}} Sample registry payload.
 */
export function createPhase1SyntheticFixtures() {
 const sourceSystem = 'synthetic_phase1_sample';
 const routes = [
  {
   id: 'HWY-R-SAMPLE-0043',
   networkOwnerCode: 'DOH',
   routeCode: '0043',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 43 (สายหาดใหญ่ – ปัตตานี ตัวอย่าง Phase 1)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.43', '43'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-R-SAMPLE-0042',
   networkOwnerCode: 'DOH',
   routeCode: '0042',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 42 (สายคลองแงะ – ปัตตานี – นราธิวาส ตัวอย่าง)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.42', '42'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-R-SAMPLE-0410',
   networkOwnerCode: 'DOH',
   routeCode: '0410',
   officialName: 'ทางหลวงแผ่นดินหมายเลข 410 (สายปัตตานี – ยะลา ตัวอย่าง)',
   highwayClass: 'ทางหลวงแผ่นดิน',
   aliases: ['ทล.410', '410'],
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  }
 ];

 const sections = [
  {
   id: 'HWY-S-SAMPLE-0043-0302',
   routeId: 'HWY-R-SAMPLE-0043',
   sectionCode: '0302',
   sectionName: 'มะพร้าวต้นเดียว–ปูยุดบารู',
   originName: 'มะพร้าวต้นเดียว',
   destinationName: 'ปูยุดบารู',
   kmStartM: 94952,
   kmEndM: 98427,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.หนองจิก',
   provinceName: 'ปัตตานี',
   amphoeName: 'หนองจิก–เมืองปัตตานี',
   tambonName: 'ลิปะสะโง–ปูยุด',
   referenceGeom: {
    type: 'LineString',
    coordinates: [
     [101.1824, 6.8421],
     [101.1965, 6.8468],
     [101.2112, 6.8519]
    ]
   },
   kmDirectionStatus: 'ascending',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-S-SAMPLE-0042-0100',
   routeId: 'HWY-R-SAMPLE-0042',
   sectionCode: '0100',
   sectionName: 'แยกดอนรัก–ยะหริ่ง (ตัวอย่างสังเคราะห์)',
   originName: 'แยกดอนรัก',
   destinationName: 'ยะหริ่ง',
   kmStartM: 0,
   kmEndM: 4500,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.เมืองปัตตานี',
   provinceName: 'ปัตตานี',
   amphoeName: 'เมืองปัตตานี',
   tambonName: 'บานา',
   referenceGeom: {
    type: 'LineString',
    coordinates: [
     [101.2508, 6.8691],
     [101.2695, 6.8645],
     [101.2892, 6.8602]
    ]
   },
   kmDirectionStatus: 'ascending',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  },
  {
   id: 'HWY-S-SAMPLE-0410-0101',
   routeId: 'HWY-R-SAMPLE-0410',
   sectionCode: '0101',
   sectionName: 'ปัตตานี–ยะรัง (ตัวอย่างไม่มีแนวเส้น GeoJSON)',
   originName: 'ปัตตานี',
   destinationName: 'ยะรัง',
   kmStartM: 1000,
   kmEndM: 6250,
   bureauCode: 'สทล.18',
   districtCode: 'ขท.ปัตตานี',
   subdistrictCode: 'มท.ยะรัง',
   provinceName: 'ปัตตานี',
   amphoeName: 'ยะรัง',
   tambonName: 'ยะรัง',
   referenceGeom: null,
   kmDirectionStatus: 'unconfirmed',
   geometryRevision: 1,
   isActive: true,
   sourceSystem,
   sourceDatasetVersion: 'phase1-sample-2026',
   isReadOnlySample: true
  }
 ];

 const audit = [
  {
   id: 'SAMPLE-AUDIT-1',
   entityKind: 'section',
   entityId: 'HWY-S-SAMPLE-0043-0302',
   action: 'sample_fixture_loaded',
   changedAt: '2026-12-01T00:00:00Z',
   afterDoc: {
    routeCode: '0043',
    sectionCode: '0302',
    sectionName: 'มะพร้าวต้นเดียว–ปูยุดบารู',
    kmStartM: 94952,
    kmEndM: 98427,
    sourceSystem
   }
  }
 ];

 return { routes, sections, audit };
}

/** Create fresh non-production Phase 2 synthetic & read-only pavement and ROW segments for Pattani.
 * Linked to Phase 1 synthetic sections and marked sourceSystem: 'synthetic_phase2_sample'.
 * Never written to live database.
 * @returns {{ pavement: Array<object>, row: Array<object>, batches: Array<object> }}
 */
export function createPhase2SyntheticSegments() {
 const sourceSystem = 'synthetic_phase2_sample';
 const pavement = [
  {
   id: 'HWY-PAV-SAMPLE-0043-0302-1',
   section_id: 'HWY-S-SAMPLE-0043-0302',
   route_code: '0043',
   section_code: '0302',
   section_name: 'มะพร้าวต้นเดียว–ปูยุดบารู',
   survey_year: 2568,
   side: 'left',
   lane: '1',
   surface_type: 'AC.',
   width_m: 3.5,
   km_start_m: 94952,
   km_end_m: 96700,
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.1824, 6.8421],
     [101.1965, 6.8468]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-PAV-SAMPLE-0043-0302-2',
   section_id: 'HWY-S-SAMPLE-0043-0302',
   route_code: '0043',
   section_code: '0302',
   section_name: 'มะพร้าวต้นเดียว–ปูยุดบารู',
   survey_year: 2568,
   side: 'right',
   lane: '1',
   surface_type: 'Conc.',
   width_m: 3.5,
   km_start_m: 96700,
   km_end_m: 98427,
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.1965, 6.8468],
     [101.2112, 6.8519]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-PAV-SAMPLE-0042-0100-1',
   section_id: 'HWY-S-SAMPLE-0042-0100',
   route_code: '0042',
   section_code: '0100',
   section_name: 'แยกดอนรัก–ยะหริ่ง (ตัวอย่างสังเคราะห์)',
   survey_year: 2568,
   side: 'both',
   lane: 'all',
   surface_type: 'DST.',
   width_m: 7.0,
   km_start_m: 0,
   km_end_m: 2500,
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.2508, 6.8691],
     [101.2695, 6.8645]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-PAV-SAMPLE-0410-0101-1',
   section_id: 'HWY-S-SAMPLE-0410-0101',
   route_code: '0410',
   section_code: '0101',
   section_name: 'ปัตตานี–ยะรัง (ตัวอย่างไม่มีแนวเส้น GeoJSON)',
   survey_year: 2567,
   side: 'both',
   lane: 'all',
   surface_type: 'AC.',
   width_m: 7.0,
   km_start_m: 1000,
   km_end_m: 3500,
   geometry: null,
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  }
 ];

 const row = [
  {
   id: 'HWY-ROW-SAMPLE-0043-0302-1',
   section_id: 'HWY-S-SAMPLE-0043-0302',
   route_code: '0043',
   section_code: '0302',
   section_name: 'มะพร้าวต้นเดียว–ปูยุดบารู',
   side: 'both',
   km_start_m: 94952,
   km_end_m: 98427,
   row_width_left_m: 30,
   row_width_right_m: 30,
   legal_reference: 'พ.ร.ฎ. กำหนดเขตทางหลวง พ.ศ. 2510 (ตัวอย่าง)',
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.1824, 6.8421],
     [101.1965, 6.8468],
     [101.2112, 6.8519]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-ROW-SAMPLE-0042-0100-1',
   section_id: 'HWY-S-SAMPLE-0042-0100',
   route_code: '0042',
   section_code: '0100',
   section_name: 'แยกดอนรัก–ยะหริ่ง (ตัวอย่างสังเคราะห์)',
   side: 'left',
   km_start_m: 0,
   km_end_m: 2500,
   row_width_left_m: 20,
   row_width_right_m: null,
   legal_reference: 'ประกาศ ทล. ปน. 2545 (ตัวอย่างฝั่งซ้าย)',
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.2508, 6.8691],
     [101.2695, 6.8645]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-ROW-SAMPLE-0042-0100-2',
   section_id: 'HWY-S-SAMPLE-0042-0100',
   route_code: '0042',
   section_code: '0100',
   section_name: 'แยกดอนรัก–ยะหริ่ง (ตัวอย่างสังเคราะห์)',
   side: 'right',
   km_start_m: 2500,
   km_end_m: 4500,
   row_width_left_m: null,
   row_width_right_m: 25,
   legal_reference: 'ประกาศ ทล. ปน. 2545 (ตัวอย่างฝั่งขวา)',
   geometry: {
    type: 'LineString',
    coordinates: [
     [101.2695, 6.8645],
     [101.2892, 6.8602]
    ]
   },
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  },
  {
   id: 'HWY-ROW-SAMPLE-0410-0101-1',
   section_id: 'HWY-S-SAMPLE-0410-0101',
   route_code: '0410',
   section_code: '0101',
   section_name: 'ปัตตานี–ยะรัง (ตัวอย่างไม่มีแนวเส้น GeoJSON)',
   side: 'both',
   km_start_m: 1000,
   km_end_m: 4000,
   row_width_left_m: 15,
   row_width_right_m: 15,
   legal_reference: 'ทะเบียนเขตทางตัวอย่าง (ไม่มี GeoJSON)',
   geometry: null,
   geometry_revision: 1,
   is_active: true,
   source_system: sourceSystem,
   isReadOnlySample: true
  }
 ];

 return { pavement, row, batches: [] };
}
