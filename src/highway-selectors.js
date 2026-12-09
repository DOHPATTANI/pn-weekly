// Pure Phase 1 Highway Registry View Model selectors.
// Decouples UI rendering from business rules and supports both snake_case (Postgres) and camelCase (JS) inputs.
// Zero DOM access, zero network calls, zero parameter mutation.

const _resolveHwRules = () => {
 if (globalThis.__PN_HIGHWAY_RULES__) return globalThis.__PN_HIGHWAY_RULES__;
 const norm = val => (val === null || val === undefined ? '' : String(val).normalize('NFKC').trim());
 const searchKey = val => {
  const s = norm(val);
  if (!s) return '';
  return /^0+$/.test(s) ? '0' : s.replace(/^0+(?=\d)/, '');
 };
 const matches = (stored, query) => {
  const q = norm(query);
  if (!q) return true;
  const s = norm(stored);
  if (!s) return false;
  return s.toLowerCase() === q.toLowerCase() || searchKey(s).toLowerCase() === searchKey(q).toLowerCase();
 };
 const parseKm = value => {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'number') return Number.isSafeInteger(value) && value >= 0 ? value : null;
  if (typeof value !== 'string') return null;
  const t = value.normalize('NFKC').trim();
  if (!t) return null;
  const m = t.match(/^(\d+)\+(\d{1,3})$/);
  if (!m) return null;
  const total = Number(m[1]) * 1000 + Number(m[2]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
 };
 const fmtKm = metres => {
  if (metres === null || metres === undefined || metres === '' || typeof metres === 'boolean') return '–';
  const n = Number(metres);
  if (!Number.isFinite(n) || n < 0) return '–';
  const w = Math.round(n);
  return `${Math.floor(w / 1000)}+${String(w % 1000).padStart(3, '0')}`;
 };
 const overlap = (a0, a1, b0, b1) =>
  Number.isFinite(a0) && Number.isFinite(a1) && Number.isFinite(b0) && Number.isFinite(b1) &&
  a1 > a0 && b1 > b0 && a0 < b1 && b0 < a1;
 return {
  validateHighwayConfig: raw => ({
   defaultProvince: norm(raw?.defaultProvince) || 'ปัตตานี',
   defaultOwnerCode: norm(raw?.defaultOwnerCode) || 'DOH',
   pageSize: Number.isInteger(Number(raw?.pageSize)) && Number(raw.pageSize) >= 1 ? Number(raw.pageSize) : 25,
   longdoApiKey: typeof raw?.longdoApiKey === 'string' ? raw.longdoApiKey.trim() : 'f5838f4ecb48ed60d79e6f93d52e5a9a',
   mapCenter: { lon: 101.2508, lat: 6.8691 },
   mapZoom: 10,
   features: { highwayRegistry: true, longdoMap: true, phase2PavementPreview: false, phase2RowPreview: false }
  }),
  normalizeHighwayCodeInput: norm,
  highwayCodeSearchKey: searchKey,
  highwayCodeMatches: matches,
  parseKmMetresStrict: parseKm,
  formatKmPlusFromMetres: fmtKm,
  kmIntervalsOverlap: overlap,
  validateGeoJsonLineGeometry: geom => geom ? { valid: true, geom, hasGeometry: true } : { valid: true, geom: null, hasGeometry: false },
  extractGeoJsonBounds: () => null
 };
};

/** Build read-only Highway Registry workspace view model from live or synthetic data.
 * Never mutates input state, registryData, filters, or config.
 * @param {object} [params]
 * @param {object} [params.state] Live pn-weekly workspace state.
 * @param {object} [params.registryData] Normalized routes, control sections, and audit rows.
 * @param {object} [params.filters] Active UI search and scope filters.
 * @param {string|null} [params.selectedSectionId] Currently selected control section ID.
 * @param {string|null} [params.selectedRouteId] Currently selected route ID.
 * @param {object} [params.config] Optional highway config overrides.
 * @returns {object} Clean presentation view model.
 */
export function selectHighwayWorkspaceViewModel({
 state = {},
 registryData = {},
 filters = {},
 selectedSectionId = null,
 selectedRouteId = null,
 config = undefined,
 isSyntheticFallback = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];
 const rawAudit = Array.isArray(registryData?.audit) ? registryData.audit : [];
 const contracts = Array.isArray(state?.contractRegistry) ? state.contractRegistry.filter(c => !c?.deletedAt) : [];

 const normalizedRoutes = rawRoutes
  .filter(Boolean)
  .map(r => {
   const routeCode = rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code);
   const networkOwnerCode = (rules.normalizeHighwayCodeInput(r.networkOwnerCode ?? r.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase();
   const aliases = Array.isArray(r.aliases) ? r.aliases.map(a => rules.normalizeHighwayCodeInput(a)).filter(Boolean) : [];
   return {
    id: String(r.id || ''),
    networkOwnerCode,
    routeCode,
    routeSearchKey: rules.highwayCodeSearchKey(routeCode),
    officialName: rules.normalizeHighwayCodeInput(r.officialName ?? r.official_name),
    highwayClass: rules.normalizeHighwayCodeInput(r.highwayClass ?? r.highway_class) || 'ทางหลวงแผ่นดิน',
    aliases,
    isActive: (r.isActive ?? r.is_active ?? true) !== false,
    validFrom: r.validFrom ?? r.valid_from ?? null,
    validTo: r.validTo ?? r.valid_to ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(r.sourceSystem ?? r.source_system) || 'manual',
    sourceDatasetVersion: r.sourceDatasetVersion ?? r.source_dataset_version ?? null,
    sourceRecordId: r.sourceRecordId ?? r.source_record_id ?? null,
    sourceUpdatedAt: r.sourceUpdatedAt ?? r.source_updated_at ?? null,
    importBatchId: r.importBatchId ?? r.import_batch_id ?? null,
    createdAt: r.createdAt ?? r.created_at ?? null,
    updatedAt: r.updatedAt ?? r.updated_at ?? null,
    isReadOnlySample: Boolean(r.isReadOnlySample || (r.sourceSystem ?? r.source_system) === 'synthetic_phase1_sample')
   };
  });

 const routeById = new Map(normalizedRoutes.map(r => [r.id, r]));

 const normalizedSections = rawSections
  .filter(Boolean)
  .map(s => {
   const routeId = String(s.routeId ?? s.route_id ?? '');
   const parentRoute = routeById.get(routeId) || null;
   const routeCode = parentRoute?.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code);
   const networkOwnerCode = parentRoute?.networkOwnerCode || (rules.normalizeHighwayCodeInput(s.networkOwnerCode ?? s.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase();
   const sectionCode = rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code);
   const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
   const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
   const lengthM = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? kmEndM - kmStartM : 0;
   const rawGeom = s.referenceGeom ?? s.reference_geom ?? null;
   const geomCheck = rules.validateGeoJsonLineGeometry(rawGeom);
   const hasGeometry = Boolean(geomCheck.valid && geomCheck.hasGeometry && geomCheck.geom);
   const bounds = hasGeometry ? rules.extractGeoJsonBounds(geomCheck.geom) : null;
   const linkedContractCount = contracts.filter(c =>
    (c.segments || []).some(seg =>
     rules.highwayCodeMatches(seg?.routeNumber, routeCode) &&
     rules.highwayCodeMatches(seg?.controlSection, sectionCode)
    )
   ).length;

   return {
    id: String(s.id || ''),
    routeId,
    networkOwnerCode,
    routeCode,
    routeSearchKey: rules.highwayCodeSearchKey(routeCode),
    officialName: parentRoute?.officialName || rules.normalizeHighwayCodeInput(s.officialName ?? s.official_name),
    sectionCode,
    sectionSearchKey: rules.highwayCodeSearchKey(sectionCode),
    sectionName: rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name),
    originName: rules.normalizeHighwayCodeInput(s.originName ?? s.origin_name) || '',
    destinationName: rules.normalizeHighwayCodeInput(s.destinationName ?? s.destination_name) || '',
    kmStartM,
    kmEndM,
    kmStartLabel: rules.formatKmPlusFromMetres(kmStartM),
    kmEndLabel: rules.formatKmPlusFromMetres(kmEndM),
    lengthM,
    lengthKm: +(lengthM / 1000).toFixed(3),
    bureauCode: rules.normalizeHighwayCodeInput(s.bureauCode ?? s.bureau_code) || '',
    districtCode: rules.normalizeHighwayCodeInput(s.districtCode ?? s.district_code) || '',
    subdistrictCode: rules.normalizeHighwayCodeInput(s.subdistrictCode ?? s.subdistrict_code) || '',
    provinceName: rules.normalizeHighwayCodeInput(s.provinceName ?? s.province_name) || resolvedConfig.defaultProvince,
    amphoeName: rules.normalizeHighwayCodeInput(s.amphoeName ?? s.amphoe_name) || '',
    tambonName: rules.normalizeHighwayCodeInput(s.tambonName ?? s.tambon_name) || '',
    referenceGeom: hasGeometry ? geomCheck.geom : null,
    hasGeometry,
    geometryValid: Boolean(geomCheck.valid),
    geometryError: geomCheck.valid ? '' : (geomCheck.error || ''),
    bounds,
    kmDirectionStatus: rules.normalizeHighwayCodeInput(s.kmDirectionStatus ?? s.km_direction_status) || 'unconfirmed',
    geometryRevision: Number(s.geometryRevision ?? s.geometry_revision) || 1,
    isActive: (s.isActive ?? s.is_active ?? true) !== false,
    validFrom: s.validFrom ?? s.valid_from ?? null,
    validTo: s.validTo ?? s.valid_to ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(s.sourceSystem ?? s.source_system) || parentRoute?.sourceSystem || 'manual',
    sourceDatasetVersion: s.sourceDatasetVersion ?? s.source_dataset_version ?? null,
    sourceRecordId: s.sourceRecordId ?? s.source_record_id ?? null,
    sourceUpdatedAt: s.sourceUpdatedAt ?? s.source_updated_at ?? null,
    importBatchId: s.importBatchId ?? s.import_batch_id ?? null,
    createdAt: s.createdAt ?? s.created_at ?? null,
    updatedAt: s.updatedAt ?? s.updated_at ?? null,
    linkedContractCount,
    isReadOnlySample: Boolean(s.isReadOnlySample || (s.sourceSystem ?? s.source_system) === 'synthetic_phase1_sample')
   };
  });

 // Enrich routes with aggregate section counts/lengths (read-only)
 const routesWithStats = normalizedRoutes
  .map(r => {
   const ownedSections = normalizedSections.filter(s => s.routeId === r.id);
   const activeOwned = ownedSections.filter(s => s.isActive);
   const totalLengthM = activeOwned.reduce((sum, s) => sum + s.lengthM, 0);
   return {
    ...r,
    sectionCount: ownedSections.length,
    activeSectionCount: activeOwned.length,
    totalLengthKm: +(totalLengthM / 1000).toFixed(3)
   };
  })
  .sort((a, b) =>
   a.networkOwnerCode.localeCompare(b.networkOwnerCode, 'th') ||
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true })
  );

 const filterObj = filters && typeof filters === 'object' ? filters : {};
 const rawQuery = rules.normalizeHighwayCodeInput(filterObj.query ?? filterObj.search);
 const queryLower = rawQuery.toLocaleLowerCase('th');
 const codeToken = rawQuery.replace(/^ทล\.?\s*/u, '').trim();

 const hasExplicitProvince = Object.hasOwn(filterObj, 'province') || Object.hasOwn(filterObj, 'provinceName');
 const rawProvince = hasExplicitProvince
  ? rules.normalizeHighwayCodeInput(filterObj.province ?? filterObj.provinceName)
  : resolvedConfig.defaultProvince;
 const provinceFilter = (!rawProvince || rawProvince === 'all' || rawProvince === '*') ? '' : rawProvince;

 const rawBureau = rules.normalizeHighwayCodeInput(filterObj.bureauCode ?? filterObj.bureau);
 const bureauFilter = (!rawBureau || rawBureau === 'all') ? '' : rawBureau;

 const rawRouteId = rules.normalizeHighwayCodeInput(filterObj.routeId);
 const routeIdFilter = (!rawRouteId || rawRouteId === 'all') ? '' : rawRouteId;

 const rawStatus = rules.normalizeHighwayCodeInput(filterObj.statusFilter ?? filterObj.status) || 'active';
 const statusFilter = ['active', 'inactive', 'all'].includes(rawStatus) ? rawStatus : 'active';

 const kmFromM = rules.parseKmMetresStrict(filterObj.kmFrom);
 const kmToM = rules.parseKmMetresStrict(filterObj.kmTo);

 const sectionMatchesStatus = item =>
  statusFilter === 'all' ? true : statusFilter === 'active' ? item.isActive : !item.isActive;

 const sectionMatchesKm = s => {
  if (kmFromM === null && kmToM === null) return true;
  if (s.kmStartM === null || s.kmEndM === null) return false;
  if (kmFromM !== null && kmToM !== null) {
   if (kmToM === kmFromM) return s.kmStartM <= kmFromM && kmFromM < s.kmEndM;
   const lo = Math.min(kmFromM, kmToM);
   const hi = Math.max(kmFromM, kmToM);
   return rules.kmIntervalsOverlap(s.kmStartM, s.kmEndM, lo, hi);
  }
  if (kmFromM !== null) return s.kmEndM > kmFromM;
  return s.kmStartM < kmToM;
 };

 const sectionMatchesQuery = s => {
  if (!rawQuery) return true;
  if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
   return true;
  }
  const haystack = [
   s.networkOwnerCode,
   s.routeCode,
   s.routeSearchKey,
   s.officialName,
   s.sectionCode,
   s.sectionSearchKey,
   s.sectionName,
   s.originName,
   s.destinationName,
   s.provinceName,
   s.amphoeName,
   s.tambonName,
   s.bureauCode,
   s.districtCode,
   s.subdistrictCode
  ].join(' ').toLocaleLowerCase('th');
  return haystack.includes(queryLower);
 };

 const filteredSections = normalizedSections
  .filter(s =>
   sectionMatchesStatus(s) &&
   (!provinceFilter || s.provinceName === provinceFilter) &&
   (!bureauFilter || s.bureauCode === bureauFilter) &&
   (!routeIdFilter || s.routeId === routeIdFilter) &&
   sectionMatchesKm(s) &&
   sectionMatchesQuery(s)
  )
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
  );

 const filteredSectionRouteIds = new Set(filteredSections.map(s => s.routeId));
 const hasSectionOnlyFilter = Boolean(bureauFilter || kmFromM !== null || kmToM !== null);

 const routeMatchesQuery = r => {
  if (!rawQuery) return true;
  if (filteredSectionRouteIds.has(r.id)) return true;
  if (codeToken && rules.highwayCodeMatches(r.routeCode, codeToken)) return true;
  const haystack = [
   r.networkOwnerCode,
   r.routeCode,
   r.routeSearchKey,
   r.officialName,
   r.highwayClass,
   ...r.aliases
  ].join(' ').toLocaleLowerCase('th');
  return haystack.includes(queryLower);
 };

 const filteredRoutes = routesWithStats.filter(r => {
  if (!sectionMatchesStatus(r)) return false;
  if (routeIdFilter && r.id !== routeIdFilter) return false;
  if (!routeMatchesQuery(r)) return false;
  if (hasSectionOnlyFilter) return filteredSectionRouteIds.has(r.id);
  if (provinceFilter && r.sectionCount > 0 && !filteredSectionRouteIds.has(r.id)) {
   const routeSectionsInStatus = normalizedSections.filter(s => s.routeId === r.id && sectionMatchesStatus(s));
   if (routeSectionsInStatus.length > 0) return false;
  }
  return true;
 });

 const activeFilteredCount = filteredSections.filter(s => s.isActive).length;
 const inactiveFilteredCount = filteredSections.length - activeFilteredCount;
 const totalLengthM = filteredSections.reduce((sum, s) => sum + s.lengthM, 0);
 const totalLengthKm = +(totalLengthM / 1000).toFixed(3);
 const withGeometryCount = filteredSections.filter(s => s.hasGeometry && s.geometryValid).length;
 const missingGeometryCount = filteredSections.length - withGeometryCount;

 const summaryMetrics = [
  {
   tone: 'forest',
   label: 'สายทางในขอบเขต',
   value: `${filteredRoutes.length} สายทาง`,
   detail: `ทั้งหมด ${routesWithStats.length} สายทางในทะเบียน`,
   ratio: routesWithStats.length ? (filteredRoutes.length / routesWithStats.length) * 100 : 0
  },
  {
   tone: 'blue',
   label: 'ตอนควบคุมที่แสดง',
   value: `${filteredSections.length} ตอน`,
   detail: `ใช้งาน ${activeFilteredCount} ตอน · ปิดใช้งาน ${inactiveFilteredCount} ตอน`,
   ratio: normalizedSections.length ? (filteredSections.length / normalizedSections.length) * 100 : 0
  },
  {
   tone: 'green',
   label: 'ระยะทางรวม (กม.)',
   value: `${totalLengthKm.toLocaleString('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} กม.`,
   detail: 'คำนวณจากช่วง กม. [start, end) ระดับเมตร',
   ratio: filteredSections.length ? 100 : 0
  },
  {
   tone: 'amber',
   label: 'แนวเส้นแผนที่ (GeoJSON)',
   value: `${withGeometryCount} / ${filteredSections.length}`,
   detail: missingGeometryCount
    ? `ไม่มีแนวเส้น ${missingGeometryCount} ตอน (แสดงตารางต่อเนื่อง)`
    : 'มีแนวเส้นแผนที่ครบทุกตอนที่แสดง',
   ratio: filteredSections.length ? (withGeometryCount / filteredSections.length) * 100 : 0
  }
 ];

 const summaryCounts = {
  routeCount: filteredRoutes.length,
  totalRouteCount: routesWithStats.length,
  sectionCount: filteredSections.length,
  totalSectionCount: normalizedSections.length,
  activeSectionCount: activeFilteredCount,
  inactiveSectionCount: inactiveFilteredCount,
  totalLengthKm,
  withGeometryCount,
  missingGeometryCount
 };

 const routeOptions = routesWithStats.map(r => ({
  id: r.id,
  networkOwnerCode: r.networkOwnerCode,
  routeCode: r.routeCode,
  officialName: r.officialName,
  isActive: r.isActive,
  label: `${r.networkOwnerCode !== 'DOH' ? r.networkOwnerCode + ' · ' : ''}ทล.${r.routeCode} · ${r.officialName}`
 }));

 const provinceSet = new Set(normalizedSections.map(s => s.provinceName).filter(Boolean));
 if (resolvedConfig.defaultProvince) provinceSet.add(resolvedConfig.defaultProvince);
 const provinceOptions = [...provinceSet].sort((a, b) => a.localeCompare(b, 'th'));

 const bureauOptions = [...new Set(normalizedSections.map(s => s.bureauCode).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'th', { numeric: true }));

 const resolvedSelectedSectionId = selectedSectionId ? String(selectedSectionId) : '';
 const selectedSection = resolvedSelectedSectionId
  ? (filteredSections.find(s => s.id === resolvedSelectedSectionId) ||
     normalizedSections.find(s => s.id === resolvedSelectedSectionId) ||
     null)
  : null;

 const resolvedSelectedRouteId = selectedRouteId ? String(selectedRouteId) : '';
 const selectedRoute = resolvedSelectedRouteId
  ? (filteredRoutes.find(r => r.id === resolvedSelectedRouteId) ||
     routesWithStats.find(r => r.id === resolvedSelectedRouteId) ||
     null)
  : (selectedSection ? (routesWithStats.find(r => r.id === selectedSection.routeId) || null) : null);

 const mapFeatures = filteredSections
  .filter(s => s.hasGeometry && s.geometryValid)
  .map(s => ({
   id: s.id,
   routeId: s.routeId,
   routeCode: s.routeCode,
   sectionCode: s.sectionCode,
   sectionName: s.sectionName,
   kmStartLabel: s.kmStartLabel,
   kmEndLabel: s.kmEndLabel,
   lengthKm: s.lengthKm,
   geometryRevision: s.geometryRevision,
   kmDirectionStatus: s.kmDirectionStatus,
   sourceSystem: s.sourceSystem,
   referenceGeom: s.referenceGeom,
   geometry: s.referenceGeom,
   bounds: s.bounds,
   selected: selectedSection?.id === s.id
  }));

 const auditRows = rawAudit
  .filter(Boolean)
  .map(entry => ({
   id: entry.id ?? null,
   entityKind: rules.normalizeHighwayCodeInput(entry.entityKind ?? entry.entity_kind),
   entityId: String(entry.entityId ?? entry.entity_id ?? ''),
   action: rules.normalizeHighwayCodeInput(entry.action),
   beforeDoc: entry.beforeDoc ?? entry.before_doc ?? null,
   afterDoc: entry.afterDoc ?? entry.after_doc ?? null,
   changedAt: entry.changedAt ?? entry.changed_at ?? entry.at ?? ''
  }))
  .sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));

 const resolvedIsSynthetic = typeof isSyntheticFallback === 'boolean'
  ? isSyntheticFallback
  : (normalizedRoutes.some(r => r.isReadOnlySample) || normalizedSections.some(s => s.isReadOnlySample));

 return {
  config: resolvedConfig,
  isSyntheticFallback: resolvedIsSynthetic,
  summaryMetrics,
  summaryCounts,
  routeOptions,
  provinceOptions,
  bureauOptions,
  filteredRoutes,
  filteredSections,
  selectedSection,
  selectedRoute,
  mapFeatures,
  auditRows
 };
}

/** Classify surface_type string into semantic token tone for UI pills and map layers.
 * @param {string|null|undefined} surfaceType Raw surface_type text (e.g. 'AC.', 'Conc.', 'DST.').
 * @returns {{ tone: 'ac'|'conc'|'dst'|'other', label: string, tokenVar: string, fallbackHex: string }}
 */
export function classifySurfaceTone(surfaceType) {
 const raw = String(surfaceType ?? '').normalize('NFKC').trim();
 const u = raw.toUpperCase();
 if (!raw) {
  return { tone: 'other', label: 'ไม่ระบุผิวทาง', tokenVar: '--hw-surf-other-fg', fallbackHex: '#047857' };
 }
 if (u.includes('CONC') || u.includes('JRCP') || u.includes('CRCP') || u.includes('PCC') || u.includes('คอนกรีต')) {
  return { tone: 'conc', label: raw, tokenVar: '--hw-surf-conc-fg', fallbackHex: '#475569' };
 }
 if (u.includes('DST') || u.includes('DBST') || u.includes('SBST') || u.includes('SLURRY') || u.includes('CHIP') || u.includes('SURFACE')) {
  return { tone: 'dst', label: raw, tokenVar: '--hw-surf-dst-fg', fallbackHex: '#b45309' };
 }
 if (u === 'AC' || u.startsWith('AC.') || u.includes('ASPHALT') || u.includes('PMA') || u.includes('ลาดยาง') || u.includes('แอสฟัลต์')) {
  return { tone: 'ac', label: raw, tokenVar: '--hw-surf-ac-fg', fallbackHex: '#1d4ed8' };
 }
 return { tone: 'other', label: raw, tokenVar: '--hw-surf-other-fg', fallbackHex: '#047857' };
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

function _hwSelBuildSectionJoinMap(registryData, rules) {
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];
 const routeById = new Map();
 for (const r of rawRoutes) {
  if (!r || !r.id) continue;
  routeById.set(String(r.id), {
   id: String(r.id),
   routeCode: rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code),
   officialName: rules.normalizeHighwayCodeInput(r.officialName ?? r.official_name)
  });
 }
 const sectionById = new Map();
 const sectionOptions = [];
 for (const s of rawSections) {
  if (!s || !s.id) continue;
  const routeId = String(s.routeId ?? s.route_id ?? '');
  const route = routeById.get(routeId);
  const routeCode = route?.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code);
  const sectionCode = rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code);
  const sectionName = rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name);
  const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  const joined = {
   id: String(s.id),
   routeId,
   routeCode,
   sectionCode,
   sectionName,
   kmStartM,
   kmEndM,
   kmRangeLabel,
   isActive: (s.isActive ?? s.is_active ?? true) !== false,
   isReadOnlySample: Boolean(s.isReadOnlySample || (s.sourceSystem ?? s.source_system) === 'synthetic_phase1_sample'),
   kmDirectionStatus: s.kmDirectionStatus ?? s.km_direction_status ?? 'unconfirmed',
   registryLine: s.referenceGeom ?? s.reference_geom ?? null
  };
  sectionById.set(joined.id, joined);
  sectionOptions.push({
   id: joined.id,
   routeCode,
   sectionCode,
   sectionName,
   kmStartM,
   kmEndM,
   kmRangeLabel,
   isActive: joined.isActive,
   label: `ทล.${routeCode || '–'} ตอน ${sectionCode || '–'} · ${sectionName || '–'}${kmRangeLabel ? ` (${kmRangeLabel})` : ''}`
  });
 }
 sectionOptions.sort((a, b) =>
  a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
  a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
  (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
 );
 return { sectionById, sectionOptions };
}

// Public map view only. Station slices are approximate along the registry centreline,
// not surveyed pavement/ROW boundaries. Never infer direction from coordinate order.
function _hwSelRegistrySlices(sectionById, rules, segments) {
 const distance = (a,b) => {
  const k=Math.PI/180, dy=(b[1]-a[1])*k, dx=(b[0]-a[0])*k;
  const h=Math.sin(dy/2)**2+Math.cos(a[1]*k)*Math.cos(b[1]*k)*Math.sin(dx/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));
 };
 const info=new Map(), byRoute=new Map(), maxGap=30;
 const routeIds=new Set((Array.isArray(segments)?segments:[]).filter(Boolean)
  .map(seg=>sectionById.get(String(seg.sectionId??seg.section_id??''))?.routeId).filter(Boolean));
 for(const sec of sectionById.values()){
  if(!sec.isActive||sec.isReadOnlySample||!routeIds.has(sec.routeId))continue;
  const {valid,geom}=rules.validateGeoJsonLineGeometry(sec.registryLine);
  // Reject multipart until its topology and station direction can be verified.
  if(!valid||geom?.type!=='LineString'||!(sec.kmEndM>sec.kmStartM))continue;
  const points=geom.coordinates, stations=[0];
  for(let i=1;i<points.length;i++) stations.push(stations[i-1]+distance(points[i-1],points[i]));
  const metres=stations.at(-1);
  if(!Number.isFinite(metres)||metres<=0)continue;
  const entry={sec,points,stations,metres};
  info.set(sec.id,entry);
  if(!byRoute.has(sec.routeId))byRoute.set(sec.routeId,[]);
  byRoute.get(sec.routeId).push(entry);
 }
 const reverseBySection=new Map();
 for(const {sec,points} of info.values()){
  const start=points[0],end=points.at(-1), signs=new Set();
  for(const n of byRoute.get(sec.routeId)){
   if(n.sec.id===sec.id)continue;
   const previous=n.sec.kmEndM===sec.kmStartM, next=n.sec.kmStartM===sec.kmEndM;
   if(previous===next)continue;
   const edge=[n.points[0],n.points.at(-1)];
   const nearStart=Math.min(...edge.map(p=>distance(start,p)))<=maxGap;
   const nearEnd=Math.min(...edge.map(p=>distance(end,p)))<=maxGap;
   if(nearStart!==nearEnd)signs.add(previous?nearEnd:nearStart);
  }
  const verified=sec.kmDirectionStatus==='reversed'?true:sec.kmDirectionStatus==='ascending'?false:null;
  if(verified!==null)signs.add(verified);
  if(signs.size===1)reverseBySection.set(sec.id,[...signs][0]);
 }
 return (id,kmStartM,kmEndM)=>{
  const entry=info.get(id);
  if(!entry||kmStartM===null||kmEndM===null||kmEndM<=kmStartM)return null;
  const {sec,points,stations,metres}=entry;
  if(kmStartM<sec.kmStartM||kmEndM>sec.kmEndM)return null;
  if(kmStartM===sec.kmStartM&&kmEndM===sec.kmEndM)
   return {geom:{type:'LineString',coordinates:points},source:'registry'};
  if(!reverseBySection.has(id))return null;
  const officialLength=sec.kmEndM-sec.kmStartM;
  // Avoid slicing a simplified, truncated or otherwise incompatible reference line.
  if(Math.abs(metres-officialLength)>Math.max(50,officialLength*.12))return null;
  let a=(kmStartM-sec.kmStartM)*metres/officialLength, b=(kmEndM-sec.kmStartM)*metres/officialLength;
  if(reverseBySection.get(id))[a,b]=[metres-b,metres-a];
  const at=d=>{
   if(d<=0)return points[0]; if(d>=metres)return points.at(-1);
   const i=stations.findIndex(s=>s>=d);
   if(stations[i]===d)return points[i];
   const p=points[i-1], q=points[i], f=(d-stations[i-1])/(stations[i]-stations[i-1]);
   return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];
  };
  const coordinates=[at(a),...points.filter((_,i)=>stations[i]>a&&stations[i]<b),at(b)];
  return {geom:{type:'LineString',coordinates},source:'registry-estimate'};
 };
}

function _hwSelSideLabel(side) {
 const s = String(side || 'both').toLowerCase();
 if (s === 'left') return 'ซ้ายทาง';
 if (s === 'right') return 'ขวาทาง';
 return 'ทั้งสองฝั่ง';
}

function _hwSelNumOrNull(val) {
 if (val === null || val === undefined || val === '' || val === '-') return null;
 const n = Number(val);
 return Number.isFinite(n) ? n : null;
}

/** Build read-only Phase 2 Pavement Segments (บัญชีผิวทาง) view model.
 * Never mutates inputs.
 * @param {object} [params]
 * @returns {object}
 */
export function selectPavementViewModel({
 registryData = {},
 pavementSegments = [],
 filters = {},
 selectedSegmentId = null,
 config = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const { sectionById, sectionOptions } = _hwSelBuildSectionJoinMap(registryData, rules);
 const registrySlice = _hwSelRegistrySlices(sectionById, rules, pavementSegments);

 const normalizedSegments = (Array.isArray(pavementSegments) ? pavementSegments : [])
  .filter(Boolean)
  .map((seg, idx) => {
   const sectionId = String(seg.sectionId ?? seg.section_id ?? '');
   const sec = sectionById.get(sectionId) || null;
   const routeCode = rules.normalizeHighwayCodeInput(seg.routeCode ?? seg.route_code) || sec?.routeCode || '';
   const sectionCode = rules.normalizeHighwayCodeInput(seg.sectionCode ?? seg.section_code) || sec?.sectionCode || '';
   const sectionName = rules.normalizeHighwayCodeInput(seg.sectionName ?? seg.section_name) || sec?.sectionName || '';
   const kmStartM = rules.parseKmMetresStrict(seg.kmStartM ?? seg.km_start_m);
   const kmEndM = rules.parseKmMetresStrict(seg.kmEndM ?? seg.km_end_m);
   const lengthM = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? kmEndM - kmStartM : (Number(seg.length_m ?? seg.lengthM) || 0);
   const surveyYear = seg.surveyYear ?? seg.survey_year ?? null;
   const side = rules.normalizeHighwayCodeInput(seg.side).toLowerCase() || 'both';
   const lane = rules.normalizeHighwayCodeInput(seg.lane) || 'all';
   const roadType = rules.normalizeHighwayCodeInput(seg.roadType ?? seg.road_type) || (lane !== 'all' ? lane : '');
   const roadForm = rules.normalizeHighwayCodeInput(seg.roadForm ?? seg.road_form);
   const lanesTotal = _hwSelNumOrNull(seg.lanesTotal ?? seg.lanes_total);
   const lanesLeft = _hwSelNumOrNull(seg.lanesLeft ?? seg.lanes_left);
   const lanesRight = _hwSelNumOrNull(seg.lanesRight ?? seg.lanes_right);
   const medianType = rules.normalizeHighwayCodeInput(seg.medianType ?? seg.median_type);
   const medianWidthM = _hwSelNumOrNull(seg.medianWidthM ?? seg.median_width_m);
   const sourceStatus = rules.normalizeHighwayCodeInput(seg.sourceStatus ?? seg.source_status);
   const note = rules.normalizeHighwayCodeInput(seg.note);
   const surfaceType = rules.normalizeHighwayCodeInput(seg.surfaceType ?? seg.surface_type);
   const surfaceInfo = classifySurfaceTone(surfaceType);
   const widthM = _hwSelNumOrNull(seg.widthM ?? seg.width_m);
   const rawGeom = seg.geometry ?? seg.referenceGeom ?? seg.reference_geom ?? null;
   const reference = !seg.isReadOnlySample && (seg.sourceSystem ?? seg.source_system) !== 'synthetic_phase2_sample'
    ? registrySlice(sectionId,kmStartM,kmEndM) : null;
   const geomCheck = rules.validateGeoJsonLineGeometry(rawGeom);
   const geom = reference?.geom || (geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null);
   const hasGeometry = Boolean(geom);
   const bounds = hasGeometry ? rules.extractGeoJsonBounds(geom) : null;
   const id = String(seg.id || `PAV-${sectionId}-${kmStartM ?? idx}-${idx}`);
   return {
    id,
    sectionId,
    section_id: sectionId,
    routeCode,
    route_code: routeCode,
    sectionCode,
    section_code: sectionCode,
    sectionName,
    section_name: sectionName,
    surveyYear: surveyYear !== null && surveyYear !== '' ? Number(surveyYear) : null,
    survey_year: surveyYear !== null && surveyYear !== '' ? Number(surveyYear) : null,
    side,
    sideLabel: _hwSelSideLabel(side),
    lane,
    roadType,
    roadForm,
    lanesTotal,
    lanesLeft,
    lanesRight,
    medianType,
    medianWidthM,
    sourceStatus,
    note,
    tambon: seg.tambon ?? seg.tambonName ?? seg.tambon_name ?? seg.subdistrictName ?? seg.subdistrict_name ?? '',
    amphoe: seg.amphoe ?? seg.amphoeName ?? seg.amphoe_name ?? seg.districtName ?? seg.district_name ?? '',
    province: seg.province ?? seg.provinceName ?? seg.province_name ?? '',
    surfaceType: surfaceType || 'ไม่ระบุ',
    surface_type: surfaceType || null,
    surfaceTone: surfaceInfo.tone,
    surfaceTokenVar: surfaceInfo.tokenVar,
    surfaceFallbackHex: surfaceInfo.fallbackHex,
    widthM,
    width_m: widthM,
    kmStartM,
    km_start_m: kmStartM,
    kmEndM,
    km_end_m: kmEndM,
    kmStartLabel: rules.formatKmPlusFromMetres(kmStartM),
    kmEndLabel: rules.formatKmPlusFromMetres(kmEndM),
    lengthM,
    length_m: lengthM,
    lengthKm: +(lengthM / 1000).toFixed(3),
    geometry: geom,
    referenceGeom: geom,
    geometrySource: reference?.source ?? (hasGeometry ? 'segment' : null),
    recordedGeometry: geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null,
    hasGeometry,
    bounds,
    geometryRevision: Number(seg.geometryRevision ?? seg.geometry_revision) || 1,
    sourceBatchId: seg.sourceBatchId ?? seg.source_batch_id ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(seg.sourceSystem ?? seg.source_system) || 'manual',
    isActive: (seg.isActive ?? seg.is_active ?? true) !== false,
    isReadOnlySample: Boolean(seg.isReadOnlySample || (seg.sourceSystem ?? seg.source_system) === 'synthetic_phase2_sample')
   };
  })
  .filter(s => s.isActive);

 const surveyYearOptions = [...new Set(normalizedSegments.map(s => s.surveyYear).filter(y => Number.isInteger(y)))]
  .sort((a, b) => b - a);
 const surfaceOptions = [...new Set(normalizedSegments.map(s => s.surfaceType).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'th'));

 const f = filters && typeof filters === 'object' ? filters : {};
 const fSectionId = rules.normalizeHighwayCodeInput(f.sectionId);
 const fYear = f.surveyYear !== undefined && f.surveyYear !== null && String(f.surveyYear).trim() !== '' ? Number(f.surveyYear) : null;
 const fSurface = rules.normalizeHighwayCodeInput(f.surfaceType);
 const fSide = rules.normalizeHighwayCodeInput(f.side).toLowerCase();
 const fQuery = rules.normalizeHighwayCodeInput(f.query);
 const queryLower = fQuery.toLocaleLowerCase('th');
 const codeToken = fQuery.replace(/^ทล\.?\s*/u, '').trim();

 const filteredSegments = normalizedSegments
  .filter(s => {
   if (fSectionId && f.sectionId !== 'all' && s.sectionId !== fSectionId) return false;
   if (fYear !== null && Number.isFinite(fYear) && s.surveyYear !== fYear) return false;
   if (fSurface && fSurface !== 'all' && s.surfaceType.toLowerCase() !== fSurface.toLowerCase()) return false;
   if (fSide && fSide !== 'all' && s.side !== fSide) return false;
   if (fQuery) {
    if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
     return true;
    }
    const hay = [s.routeCode, s.sectionCode, s.sectionName, s.surfaceType, s.lane, s.sideLabel, String(s.surveyYear || '')]
     .join(' ')
     .toLocaleLowerCase('th');
    if (!hay.includes(queryLower)) return false;
   }
   return true;
  })
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (b.surveyYear ?? 0) - (a.surveyYear ?? 0) ||
   (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
  );

 const totalLengthM = filteredSegments.reduce((sum, s) => sum + (s.lengthM || 0), 0);
 const totalLengthKm = +(totalLengthM / 1000).toFixed(3);
 const withGeometryCount = filteredSegments.filter(s => s.hasGeometry).length;
 const surfaceCounts = { ac: 0, conc: 0, dst: 0, other: 0 };
 for (const s of filteredSegments) surfaceCounts[s.surfaceTone] = (surfaceCounts[s.surfaceTone] || 0) + 1;

 const summaryMetrics = [
  {
   tone: 'forest',
   label: 'ช่วงผิวทางที่แสดง',
   value: `${filteredSegments.length} ช่วง`,
   detail: `ทั้งหมด ${normalizedSegments.length} ช่วงในฐานข้อมูล`
  },
  {
   tone: 'green',
   label: 'ระยะทางรวมผิวทาง',
   value: `${totalLengthKm.toLocaleString('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} กม.`,
   detail: `AC ${surfaceCounts.ac} · Conc ${surfaceCounts.conc} · DST ${surfaceCounts.dst}`
  },
  {
   tone: 'blue',
   label: 'ปีสำรวจล่าสุด',
   value: surveyYearOptions.length ? `พ.ศ. ${surveyYearOptions[0]}` : '–',
   detail: `${surveyYearOptions.length} ปีสำรวจที่มีข้อมูล`
  },
  {
   tone: 'amber',
   label: 'แนวเส้นแผนที่ผิวทาง',
   value: `${withGeometryCount} / ${filteredSegments.length}`,
   detail: `${filteredSegments.filter(s => s.geometrySource?.startsWith('registry')).length} ช่วงอ้างอิงทะเบียน · ไม่พบแนวเส้น ${filteredSegments.length - withGeometryCount} ช่วง`
  }
 ];

 const resolvedSelectedId = selectedSegmentId ? String(selectedSegmentId) : '';
 const selectedSegment = resolvedSelectedId
  ? (filteredSegments.find(s => s.id === resolvedSelectedId) || normalizedSegments.find(s => s.id === resolvedSelectedId) || null)
  : null;

 const mapFeatures = filteredSegments
  .filter(s => s.hasGeometry)
  .map(s => ({
   ...s,
   layerKind: 'pavement',
   selected: selectedSegment?.id === s.id
  }));

 return {
  config: resolvedConfig,
  sectionOptions,
  surveyYearOptions,
  surfaceOptions,
  summaryMetrics,
  surfaceCounts,
  filteredSegments,
  selectedSegment,
  mapFeatures
 };
}

/** Build read-only Phase 2 Right-of-Way Segments (เขตทาง) view model.
 * Never mutates inputs.
 * @param {object} [params]
 * @returns {object}
 */
export function selectRowViewModel({
 registryData = {},
 rowSegments = [],
 filters = {},
 selectedSegmentId = null,
 config = undefined
} = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig(config);
 const { sectionById, sectionOptions } = _hwSelBuildSectionJoinMap(registryData, rules);
 const registrySlice = _hwSelRegistrySlices(sectionById, rules, rowSegments);

 const normalizedSegments = (Array.isArray(rowSegments) ? rowSegments : [])
  .filter(Boolean)
  .map((seg, idx) => {
   const sectionId = String(seg.sectionId ?? seg.section_id ?? '');
   const sec = sectionById.get(sectionId) || null;
   const routeCode = rules.normalizeHighwayCodeInput(seg.routeCode ?? seg.route_code) || sec?.routeCode || '';
   const sectionCode = rules.normalizeHighwayCodeInput(seg.sectionCode ?? seg.section_code) || sec?.sectionCode || '';
   const sectionName = rules.normalizeHighwayCodeInput(seg.sectionName ?? seg.section_name) || sec?.sectionName || '';
   const kmStartM = rules.parseKmMetresStrict(seg.kmStartM ?? seg.km_start_m);
   const kmEndM = rules.parseKmMetresStrict(seg.kmEndM ?? seg.km_end_m);
   const lengthM = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM ? kmEndM - kmStartM : (Number(seg.length_m ?? seg.lengthM) || 0);
   const side = rules.normalizeHighwayCodeInput(seg.side).toLowerCase() || 'both';
   const rowWidthLeftM = _hwSelNumOrNull(seg.rowWidthLeftM ?? seg.row_width_left_m);
   const rowWidthRightM = _hwSelNumOrNull(seg.rowWidthRightM ?? seg.row_width_right_m);
   const rowWidthM = _hwSelNumOrNull(seg.rowWidthM ?? seg.row_width_m);
   const widthCandidates = [rowWidthLeftM, rowWidthRightM].filter(v => v !== null);
   const maxRowWidthM = widthCandidates.length ? Math.max(...widthCandidates) : rowWidthM;
   const minRowWidthM = widthCandidates.length ? Math.min(...widthCandidates) : rowWidthM;
   const totalRowWidthM = (rowWidthLeftM !== null && rowWidthRightM !== null)
    ? +(rowWidthLeftM + rowWidthRightM).toFixed(2)
    : (rowWidthM ?? maxRowWidthM);
   const legalReference = rules.normalizeHighwayCodeInput(seg.legalReference ?? seg.legal_reference);
   const sourceStatus = rules.normalizeHighwayCodeInput(seg.sourceStatus ?? seg.source_status);
   const note = rules.normalizeHighwayCodeInput(seg.note);
   const rawGeom = seg.geometry ?? seg.referenceGeom ?? seg.reference_geom ?? null;
   const reference = !seg.isReadOnlySample && (seg.sourceSystem ?? seg.source_system) !== 'synthetic_phase2_sample'
    ? registrySlice(sectionId,kmStartM,kmEndM) : null;
   const geomCheck = rules.validateGeoJsonLineGeometry(rawGeom);
   const geom = reference?.geom || (geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null);
   const hasGeometry = Boolean(geom);
   const bounds = hasGeometry ? rules.extractGeoJsonBounds(geom) : null;
   const id = String(seg.id || `ROW-${sectionId}-${kmStartM ?? idx}-${idx}`);
   const colorTokenVar = side === 'left' ? '--hw-row-left-fg' : side === 'right' ? '--hw-row-right-fg' : '--hw-row-both-fg';
   return {
    id,
    sectionId,
    section_id: sectionId,
    routeCode,
    route_code: routeCode,
    sectionCode,
    section_code: sectionCode,
    sectionName,
    section_name: sectionName,
    side,
    sideLabel: _hwSelSideLabel(side),
    colorTokenVar,
    rowWidthM,
    row_width_m: rowWidthM,
    rowWidthLeftM,
    row_width_left_m: rowWidthLeftM,
    rowWidthRightM,
    row_width_right_m: rowWidthRightM,
    maxRowWidthM,
    minRowWidthM,
    totalRowWidthM,
    legalReference,
    legal_reference: legalReference || null,
    sourceStatus,
    note,
    kmStartM,
    km_start_m: kmStartM,
    kmEndM,
    km_end_m: kmEndM,
    kmStartLabel: rules.formatKmPlusFromMetres(kmStartM),
    kmEndLabel: rules.formatKmPlusFromMetres(kmEndM),
    lengthM,
    length_m: lengthM,
    lengthKm: +(lengthM / 1000).toFixed(3),
    geometry: geom,
    referenceGeom: geom,
    geometrySource: reference?.source ?? (hasGeometry ? 'segment' : null),
    recordedGeometry: geomCheck.valid && geomCheck.hasGeometry ? geomCheck.geom : null,
    hasGeometry,
    bounds,
    geometryRevision: Number(seg.geometryRevision ?? seg.geometry_revision) || 1,
    sourceBatchId: seg.sourceBatchId ?? seg.source_batch_id ?? null,
    sourceSystem: rules.normalizeHighwayCodeInput(seg.sourceSystem ?? seg.source_system) || 'manual',
    isActive: (seg.isActive ?? seg.is_active ?? true) !== false,
    isReadOnlySample: Boolean(seg.isReadOnlySample || (seg.sourceSystem ?? seg.source_system) === 'synthetic_phase2_sample')
   };
  })
  .filter(s => s.isActive);

 const f = filters && typeof filters === 'object' ? filters : {};
 const fSectionId = rules.normalizeHighwayCodeInput(f.sectionId);
 const fSide = rules.normalizeHighwayCodeInput(f.side).toLowerCase();
 const wMinRaw = String(f.widthMin ?? '').trim();
 const wMaxRaw = String(f.widthMax ?? '').trim();
 const wMin = wMinRaw !== '' && Number.isFinite(Number(wMinRaw)) ? Number(wMinRaw) : null;
 const wMax = wMaxRaw !== '' && Number.isFinite(Number(wMaxRaw)) ? Number(wMaxRaw) : null;
 const fQuery = rules.normalizeHighwayCodeInput(f.query);
 const queryLower = fQuery.toLocaleLowerCase('th');
 const codeToken = fQuery.replace(/^ทล\.?\s*/u, '').trim();

 const filteredSegments = normalizedSegments
  .filter(s => {
   if (fSectionId && f.sectionId !== 'all' && s.sectionId !== fSectionId) return false;
   if (fSide && fSide !== 'all' && s.side !== fSide) return false;
   if (wMin !== null) {
    if (s.maxRowWidthM === null || s.maxRowWidthM < wMin) return false;
   }
   if (wMax !== null) {
    if (s.minRowWidthM === null || s.minRowWidthM > wMax) return false;
   }
   if (fQuery) {
    if (codeToken && (rules.highwayCodeMatches(s.routeCode, codeToken) || rules.highwayCodeMatches(s.sectionCode, codeToken))) {
     return true;
    }
    const hay = [s.routeCode, s.sectionCode, s.sectionName, s.sideLabel, s.legalReference]
     .join(' ')
     .toLocaleLowerCase('th');
    if (!hay.includes(queryLower)) return false;
   }
   return true;
  })
  .sort((a, b) =>
   a.routeCode.localeCompare(b.routeCode, 'th', { numeric: true }) ||
   a.sectionCode.localeCompare(b.sectionCode, 'th', { numeric: true }) ||
   (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
  );

 const totalLengthM = filteredSegments.reduce((sum, s) => sum + (s.lengthM || 0), 0);
 const totalLengthKm = +(totalLengthM / 1000).toFixed(3);
 const withGeometryCount = filteredSegments.filter(s => s.hasGeometry).length;
 const allWidths = filteredSegments.flatMap(s => [s.rowWidthLeftM, s.rowWidthRightM].filter(v => v !== null));
 const widthSummary = allWidths.length
  ? `${Math.min(...allWidths)}–${Math.max(...allWidths)} ม.`
  : '–';

 const summaryMetrics = [
  {
   tone: 'forest',
   label: 'ช่วงเขตทางที่แสดง',
   value: `${filteredSegments.length} ช่วง`,
   detail: `ทั้งหมด ${normalizedSegments.length} ช่วงในฐานข้อมูล`
  },
  {
   tone: 'green',
   label: 'ระยะทางรวมเขตทาง',
   value: `${totalLengthKm.toLocaleString('th-TH', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} กม.`,
   detail: 'คำนวณจากช่วง กม. [start, end)'
  },
  {
   tone: 'blue',
   label: 'ช่วงความกว้างเขตทาง',
   value: widthSummary,
   detail: 'วัดจากแนวศูนย์กลาง (ซ้าย / ขวา)'
  },
  {
   tone: 'amber',
   label: 'แนวเส้นแผนที่เขตทาง',
   value: `${withGeometryCount} / ${filteredSegments.length}`,
   detail: `${filteredSegments.filter(s => s.geometrySource?.startsWith('registry')).length} ช่วงอ้างอิงทะเบียน · ไม่พบแนวเส้น ${filteredSegments.length - withGeometryCount} ช่วง`
  }
 ];

 const resolvedSelectedId = selectedSegmentId ? String(selectedSegmentId) : '';
 const selectedSegment = resolvedSelectedId
  ? (filteredSegments.find(s => s.id === resolvedSelectedId) || normalizedSegments.find(s => s.id === resolvedSelectedId) || null)
  : null;

 const mapFeatures = filteredSegments
  .filter(s => s.hasGeometry)
  .map(s => ({
   ...s,
   layerKind: 'row',
   selected: selectedSegment?.id === s.id
  }));

 return {
  config: resolvedConfig,
  sectionOptions,
  summaryMetrics,
  filteredSegments,
  selectedSegment,
  mapFeatures
 };
}

function _hwSelCheckKmAgainstSection(segment, kmStartM, kmEndM, rules) {
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const hasKmStart = seg.kmStart !== undefined && seg.kmStart !== null && String(seg.kmStart).trim() !== '';
 const hasKmEnd = seg.kmEnd !== undefined && seg.kmEnd !== null && String(seg.kmEnd).trim() !== '';
 const segKmStart = hasKmStart ? rules.parseKmMetresStrict(seg.kmStart) : null;
 const segKmEnd = hasKmEnd ? rules.parseKmMetresStrict(seg.kmEnd) : null;
 if (
  (hasKmStart && segKmStart === null) ||
  (hasKmEnd && segKmEnd === null) ||
  (segKmStart !== null && segKmEnd !== null && segKmEnd < segKmStart)
 ) {
  return ['km_reversed_or_invalid'];
 }
 if ((segKmStart !== null || segKmEnd !== null) && kmStartM !== null && kmEndM !== null && kmEndM > kmStartM) {
  let outside = false;
  if (segKmStart !== null && segKmEnd !== null) {
   outside = segKmStart === segKmEnd
    ? (segKmStart < kmStartM || segKmStart >= kmEndM)
    : (segKmStart < kmStartM || segKmEnd > kmEndM);
  } else if (segKmStart !== null) {
   outside = segKmStart < kmStartM || segKmStart >= kmEndM;
  } else if (segKmEnd !== null) {
   outside = segKmEnd <= kmStartM || segKmEnd > kmEndM;
  }
  if (outside) return ['km_outside_section'];
 }
 return [];
}

/** Build read-only badge and tooltip summary for a contract segment's optional HDMS link.
 * Never mutates inputs; works even when section/route lookup objects are not yet loaded.
 * @param {object|null|undefined} segment Contract segment record.
 * @param {object|null} [section] Optional matched HDMS control section record.
 * @param {object|null} [route] Optional matched HDMS route record.
 * @returns {{linked:boolean, sectionId:string, routeId:string, ownerCode:string, routeCode:string, sectionCode:string, sectionName:string, kmRangeLabel:string, lengthKm:number|null, linkedAt:string, label:string, badgeText:string, detailText:string, warnings:string[]}}
 */
export function formatSegmentLinkSummary(segment, section = null, route = null) {
 const rules = _resolveHwRules();
 const seg = segment && typeof segment === 'object' && !Array.isArray(segment) ? segment : {};
 const sectionId = rules.normalizeHighwayCodeInput(seg.highwaySectionId);
 if (!sectionId) {
  return {
   linked: false,
   sectionId: '',
   routeId: '',
   ownerCode: '',
   routeCode: '',
   sectionCode: '',
   sectionName: '',
   kmRangeLabel: '',
   lengthKm: null,
   linkedAt: '',
   label: '',
   badgeText: '',
   detailText: '',
   warnings: []
  };
 }

 const sec = section && typeof section === 'object' ? section : null;
 const rt = route && typeof route === 'object' ? route : (sec?.route && typeof sec.route === 'object' ? sec.route : null);
 const routeId = rules.normalizeHighwayCodeInput(seg.highwayRouteId || sec?.routeId || sec?.route_id || rt?.id);
 const linkedAt = rules.normalizeHighwayCodeInput(seg.highwayLinkedAt);

 if (sec) {
  const ownerCode = (rules.normalizeHighwayCodeInput(rt?.networkOwnerCode ?? rt?.network_owner_code ?? sec.networkOwnerCode ?? sec.network_owner_code) || 'DOH').toUpperCase();
  const routeCode = rules.normalizeHighwayCodeInput(rt?.routeCode ?? rt?.route_code ?? sec.routeCode ?? sec.route_code);
  const sectionCode = rules.normalizeHighwayCodeInput(sec.sectionCode ?? sec.section_code);
  const sectionName = rules.normalizeHighwayCodeInput(sec.sectionName ?? sec.section_name);
  const kmStartM = rules.parseKmMetresStrict(sec.kmStartM ?? sec.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(sec.kmEndM ?? sec.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  const lengthKm = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? +((kmEndM - kmStartM) / 1000).toFixed(3)
   : null;
  const ownerPrefix = ownerCode && ownerCode !== 'DOH' ? `${ownerCode} · ` : '';
  const baseLabel = [
   routeCode ? `ทล.${routeCode}` : '',
   sectionCode ? `ตอน ${sectionCode}` : '',
   sectionName
  ].filter(Boolean).join(' ');
  const computedLabel = kmRangeLabel
   ? `${ownerPrefix}${baseLabel}${baseLabel ? ' ' : ''}(${kmRangeLabel})`
   : `${ownerPrefix}${baseLabel}`.trim();
  const label = computedLabel || rules.normalizeHighwayCodeInput(seg.highwaySectionLabel) || sectionId;
  const warnings = _hwSelCheckKmAgainstSection(seg, kmStartM, kmEndM, rules);
  const detailText = kmRangeLabel
   ? `ช่วง กม. ทะเบียน ${kmRangeLabel}${lengthKm !== null ? ` · ${lengthKm.toFixed(3)} กม.` : ''}`
   : '';

  return {
   linked: true,
   sectionId,
   routeId,
   ownerCode,
   routeCode,
   sectionCode,
   sectionName,
   kmRangeLabel,
   lengthKm,
   linkedAt,
   label,
   badgeText: `เชื่อมทะเบียน: ${label}`,
   detailText,
   warnings
  };
 }

 const label = rules.normalizeHighwayCodeInput(seg.highwaySectionLabel) || sectionId;
 return {
  linked: true,
  sectionId,
  routeId,
  ownerCode: '',
  routeCode: '',
  sectionCode: '',
  sectionName: '',
  kmRangeLabel: '',
  lengthKm: null,
  linkedAt,
  label,
  badgeText: `เชื่อมทะเบียน: ${label}`,
  detailText: linkedAt ? `เชื่อมเมื่อ ${linkedAt.slice(0, 10)}` : '',
  warnings: []
 };
}

/** Build read-only HDMS registry context chip metadata for an asset-history route/control selection.
 * Never mutates inputs.
 * @param {object|null|undefined} asset Selected asset ({ routeNumber, controlSection, sectionName }).
 * @param {object} [registryData] Highway registry { routes, sections }.
 * @returns {{matched:boolean, status:'exact'|'ambiguous'|'none', section:object|null, candidates:Array<object>, chipText:string, routeId:string, sectionId:string}}
 */
export function selectAssetHighwayContext(asset, registryData = {}) {
 const rules = _resolveHwRules();
 const routeNumber = rules.normalizeHighwayCodeInput(asset?.routeNumber);
 const controlSection = rules.normalizeHighwayCodeInput(asset?.controlSection);
 if (!routeNumber || typeof rules.suggestControlSectionsForSegment !== 'function') {
  return {
   matched: false,
   status: 'none',
   section: null,
   candidates: [],
   chipText: '',
   routeId: '',
   sectionId: ''
  };
 }

 const res = rules.suggestControlSectionsForSegment(
  { routeNumber, controlSection },
  Array.isArray(registryData?.routes) ? registryData.routes : [],
  Array.isArray(registryData?.sections) ? registryData.sections : []
 );
 if (res.status === 'exact' && res.bestCandidate) {
  const c = res.bestCandidate;
  const chipText = `ทะเบียน HDMS: ${c.label}${c.lengthKm ? ` · ${c.lengthKm.toFixed(3)} กม.` : ''}${c.provinceName ? ` (${c.provinceName})` : ''}`;
  return {
   matched: true,
   status: 'exact',
   section: c,
   candidates: res.candidates,
   chipText,
   routeId: c.routeId,
   sectionId: c.sectionId
  };
 }
 if (res.status === 'ambiguous' && res.candidates.length) {
  return {
   matched: false,
   status: 'ambiguous',
   section: null,
   candidates: res.candidates,
   chipText: `ทะเบียน HDMS: พบ ${res.candidates.length} ตอนควบคุมที่ตรงกัน`,
   routeId: '',
   sectionId: ''
  };
 }
 return {
  matched: false,
  status: 'none',
  section: null,
  candidates: [],
  chipText: '',
  routeId: '',
  sectionId: ''
 };
}

/** Project active control sections joined with active routes for Master Catalog display and CSV export.
 * Preserves leading zeros on route/section codes, supports both camelCase and snake_case inputs, and never mutates input.
 * @param {object} [registryData] Highway registry `{ routes, sections }`.
 * @returns {Array<{id:string, routeId:string, networkOwnerCode:string, routeNumber:string, controlSection:string, sectionName:string, kmStartM:number|null, kmEndM:number|null, kmRangeLabel:string, provinceName:string, districtCode:string, kmDirectionStatus:string}>}
 */
export function selectSyncedRoadCatalogRows(registryData = {}) {
 const rules = _resolveHwRules();
 const resolvedConfig = rules.validateHighwayConfig();
 const rawRoutes = Array.isArray(registryData?.routes) ? registryData.routes : [];
 const rawSections = Array.isArray(registryData?.sections) ? registryData.sections : [];

 const activeRouteById = new Map();
 for (const r of rawRoutes) {
  if (!r || r.id === undefined || r.id === null || r.id === '') continue;
  if ((r.isActive ?? r.is_active ?? true) === false) continue;
  const id = String(r.id);
  activeRouteById.set(id, {
   id,
   networkOwnerCode: (rules.normalizeHighwayCodeInput(r.networkOwnerCode ?? r.network_owner_code) || resolvedConfig.defaultOwnerCode).toUpperCase(),
   routeCode: rules.normalizeHighwayCodeInput(r.routeCode ?? r.route_code)
  });
 }

 const rows = [];
 for (const s of rawSections) {
  if (!s || s.id === undefined || s.id === null || s.id === '') continue;
  if ((s.isActive ?? s.is_active ?? true) === false) continue;
  const routeId = String(s.routeId ?? s.route_id ?? '');
  const parentRoute = activeRouteById.get(routeId);
  if (!parentRoute) continue;
  const kmStartM = rules.parseKmMetresStrict(s.kmStartM ?? s.km_start_m);
  const kmEndM = rules.parseKmMetresStrict(s.kmEndM ?? s.km_end_m);
  const kmRangeLabel = kmStartM !== null && kmEndM !== null && kmEndM > kmStartM
   ? `${rules.formatKmPlusFromMetres(kmStartM)}–${rules.formatKmPlusFromMetres(kmEndM)}`
   : '';
  rows.push({
   id: String(s.id),
   routeId,
   networkOwnerCode: parentRoute.networkOwnerCode,
   routeNumber: parentRoute.routeCode || rules.normalizeHighwayCodeInput(s.routeCode ?? s.route_code),
   controlSection: rules.normalizeHighwayCodeInput(s.sectionCode ?? s.section_code),
   sectionName: rules.normalizeHighwayCodeInput(s.sectionName ?? s.section_name),
   kmStartM,
   kmEndM,
   kmRangeLabel,
   provinceName: rules.normalizeHighwayCodeInput(s.provinceName ?? s.province_name) || resolvedConfig.defaultProvince,
   districtCode: rules.normalizeHighwayCodeInput(s.districtCode ?? s.district_code) || '',
   kmDirectionStatus: rules.normalizeHighwayCodeInput(s.kmDirectionStatus ?? s.km_direction_status) || 'unconfirmed'
  });
 }

 return rows.sort((a, b) =>
  a.routeNumber.localeCompare(b.routeNumber, 'th', { numeric: true }) ||
  a.controlSection.localeCompare(b.controlSection, 'th', { numeric: true }) ||
  (a.kmStartM ?? 0) - (b.kmStartM ?? 0)
 );
}

