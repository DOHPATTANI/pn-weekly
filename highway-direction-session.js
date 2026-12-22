const sides = new Set(['left', 'right']);
const owners = new Set(['registry', 'control', 'pavement']);
const scopeKeys = ['ownerType', 'ownerId', 'routeId', 'sectionId', 'side', 'sourceId', 'activationRevision'];
const geometryKey = geometry => JSON.stringify(geometry.coordinates);
function normalize(geometry) {
  const points = geometry?.coordinates;
  if (geometry?.type !== 'LineString' || !Array.isArray(points) || points.length < 2 || points.length > 10000 ||
      !points.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
        Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90) ||
      !points.some(p => p[0] !== points[0][0] || p[1] !== points[0][1])) throw Error('ไม่พบแนวเส้นที่ตรวจสอบได้');
  return {type:'LineString',coordinates:points.map(p => [...p])};
}
function exactScope(a, b) { return scopeKeys.every(key => a?.[key] === b?.[key]); }
function readCurrent(dto, requested) {
  const s = dto?.scope;
  if (dto?.supportsDirectionalLinesV2 !== true || dto.status !== 'ready' || (requested.ownerType === 'pavement' && (dto.supportsPavementDirectionSegmentsV1 !== true || (requested.side==='both' && dto.supportsPavementBidirectionalSegmentsV1!==true))) ||
      !scopeKeys.slice(0, 5).every(key => typeof s?.[key] === 'string' && s[key] === requested[key]) ||
      !s.sourceId || typeof s.sourceId !== 'string' ||
      !Number.isSafeInteger(s.activationRevision) || s.activationRevision < 0 ||
      !Number.isSafeInteger(dto.revision) || dto.revision < 0) throw Error('ตอน ด้าน หรือรุ่นข้อมูลไม่ตรง กรุณาเปิดใหม่');
  return {scope:Object.freeze(Object.fromEntries(scopeKeys.map(key => [key, s[key]]))),revision:dto.revision,hasStoredGeometry:requested.ownerType==='pavement'?dto.hasStoredGeometry===true:dto.revision>1,canWrite:dto.canWrite === true,geometry:normalize(dto.geometry)};
}
export async function openDirectionalLineSession(requested, {read, save, assertCurrent = () => {}}) {
  if (!owners.has(requested?.ownerType) || (!sides.has(requested?.side) && !(requested?.ownerType==='pavement' && requested?.side==='both')) ||
      !['ownerId','routeId','sectionId'].every(key => typeof requested[key] === 'string' && requested[key]) ||
      (requested.ownerType === 'control' && requested.ownerId !== requested.sectionId) ||
      (requested.ownerType === 'registry' && requested.ownerId !== requested.routeId)) throw Error('ขอบเขตแนวเส้นไม่ตรงกับรายการ');
  const request = Object.freeze(Object.fromEntries(scopeKeys.slice(0, 5).map(key => [key, requested[key]])));
  assertCurrent();
  const before = readCurrent(await read(request), request);
  assertCurrent();
  const canEdit = before.canWrite;
  let baseGeometry=before.geometry, pending=baseGeometry, previewToken = null, busy = false, needsReopen = false;
  return Object.freeze({
    scope:before.scope, revision:before.revision, hasStoredGeometry:before.hasStoredGeometry, canEdit,
    geometry:() => normalize(pending),
    useReference(geometry) {
      if(request.ownerType!=='pavement'||before.hasStoredGeometry||busy||pending!==baseGeometry)throw Error('เปลี่ยนได้เฉพาะแนวอ้างอิงเริ่มต้นของบัญชีผิวทาง');
      baseGeometry=normalize(geometry);pending=baseGeometry;
    },
    edit(geometry) {
      if (!canEdit || busy || needsReopen) return false;
      pending = normalize(geometry); previewToken = null; return true;
    },
    preview() {
      assertCurrent();
      if (!canEdit || busy || needsReopen || geometryKey(pending) === geometryKey(baseGeometry)) return null;
      previewToken = Object.freeze({});
      return {token:previewToken,geometry:normalize(pending)};
    },
    async confirm(token) {
      if (!canEdit || busy || needsReopen || !previewToken || previewToken !== token) return null;
      assertCurrent();
      const geometry = normalize(pending);
      previewToken = null; busy = true;
      // Never replay a write whose outcome is unknown; re-open from canonical readback.
      needsReopen = true;
      try {
        const proposedRevision = before.revision + 1;
        const receipt = readCurrent(await save({scope:before.scope,expectedRevision:before.revision,geometry:normalize(geometry),confirmed:true}), request);
        assertCurrent();
        if (!exactScope(receipt.scope,before.scope) || receipt.revision !== proposedRevision ||
            geometryKey(receipt.geometry) !== geometryKey(geometry)) throw Error('ยืนยันผลบันทึกไม่ได้ กรุณาเปิดตรวจอีกครั้ง');
        const reopened = readCurrent(await read(request), request);
        assertCurrent();
        if (!exactScope(reopened.scope,before.scope) || reopened.revision !== receipt.revision ||
            geometryKey(reopened.geometry) !== geometryKey(receipt.geometry)) throw Error('อ่านพิกัดหลังบันทึกไม่ตรง กรุณาเปิดตรวจอีกครั้ง');
        return reopened;
      } finally { busy = false; }
    }
  });
}
