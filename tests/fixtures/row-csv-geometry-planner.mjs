import { clipHighwayReference, kmIntervalsOverlap, tokenizeCsv, validateGeoJsonLineGeometry } from '../../roadnet.js';

// Input to the planner is a normalized scoped preview DTO, not a trusted write payload.
const ROADNET_CSV_SIDES = new Set(['left', 'right', 'both']);
const ROADNET_CSV_KINDS = new Set(['row', 'pavement']);
const hasText = value => value !== undefined && value !== null && String(value).trim() !== '';
const stableScope = item => [item?.routeId, item?.sectionId, item?.kind, item?.roadPart];
const sameScope = (a,b) => stableScope(a).every((part,i) => part === stableScope(b)[i]);
const validSpan = item => Number.isSafeInteger(item?.startM) && Number.isSafeInteger(item?.endM)
 && item.startM >= 0 && item.endM > item.startM && ROADNET_CSV_SIDES.has(item.side);
const identityKey = item => JSON.stringify([...stableScope(item), item.side, item.startM, item.endM]);
const sidesMeet = (a,b) => a===b || a==='both' || b==='both';
const spansMeet = (a,b) => sameScope(a,b) && sidesMeet(a.side,b.side)
 && kmIntervalsOverlap(a.startM,a.endM,b.startM,b.endM);
const sameGeometry = (a,b) => JSON.stringify(a??null)===JSON.stringify(b??null);

function existingGeometry(row) {
 const result=validateGeoJsonLineGeometry(row?.geometry);
 if(!result.valid)throw Error('invalid-existing-geometry');
 return result.geom;
}

function proposedGeometry(row, reference) {
 if(hasText(row.geometry)){
  const result=validateGeoJsonLineGeometry(row.geometry);
  if(!result.valid||!result.hasGeometry)throw Error('invalid-supplied-geometry');
  return {line:result.geom,source:'supplied',sourceRevision:null};
 }
 // A registered centerline is never silently reused for a parallel road or an individual side.
 if(!reference||!sameScope(row,reference)||row.side!==reference.side
  ||!['ascending','reversed'].includes(reference.direction)||!hasText(reference.revision)
  ||!validSpan(reference)||row.startM<reference.startM||row.endM>reference.endM){
  throw Error('verified-reference-required');
 }
 const result=validateGeoJsonLineGeometry(reference.geometry);
 if(!result.valid||!result.hasGeometry)throw Error('verified-reference-required');
 if(row.startM===reference.startM&&row.endM===reference.endM)
  return {line:result.geom,source:'registered-exact-range',sourceRevision:reference.revision};
 // The endpoints must be explicitly calibrated against this exact revision.
 // Linear interpolation between the full section endpoints is not an official station.
 const verifiedAt=station=>{
  const matches=(Array.isArray(reference.stations)?reference.stations:[])
   .filter(point=>point?.stationM===station&&point.referenceRevision===reference.revision);
  return matches.length===1?matches[0].coordinate:null;
 };
 const coordinates=clipHighwayReference(result.geom,verifiedAt(row.startM),verifiedAt(row.endM));
 if(!coordinates)throw Error('station-calibration-required');
 return {line:{type:'LineString',coordinates},source:'registered-calibrated-range',sourceRevision:reference.revision};
}

/**
 * Classify a normalized pavement/ROW geometry preview using identity, never CSV order.
 * A changed range needs an explicit previous span; overlap alone is not identity.
 * Returned previews are not write authorization: future persistence must recheck expected revisions and overlap atomically.
 */
export function planRoadnetCsvGeometryChanges({scope, rows=[], existing=[], reference=null}={}){
 if(!scope||!ROADNET_CSV_KINDS.has(scope.kind)||!hasText(scope.routeId)||!hasText(scope.sectionId)
  ||!hasText(scope.roadPart)||!Number.isSafeInteger(scope.startM)||!Number.isSafeInteger(scope.endM)
  ||scope.startM<0||scope.endM<=scope.startM||!Array.isArray(rows)||!Array.isArray(existing))
  throw Error('invalid-import-scope');
 if(rows.length>5000)throw Error('import-row-limit');
 const current=existing.filter(r=>r?.active!==false&&sameScope(r,scope));
 // Fail the scope rather than classifying rows as inserts when the source identity data is incomplete.
 if(current.some(r=>!validSpan(r)||!hasText(r.id)))throw Error('invalid-active-source-row');
 const targets=rows.filter(r=>sameScope(r,scope)&&validSpan(r)&&r.startM>=scope.startM&&r.endM<=scope.endM);
 const targetCounts=new Map(), priorCounts=new Map();
 for(const row of targets){
  const key=identityKey(row);
  targetCounts.set(key,(targetCounts.get(key)??0)+1);
  if(!row.previous||validSpan(row.previous)){
   const slot=row.previous?{...row,startM:row.previous.startM,endM:row.previous.endM,side:row.previous.side}:row;
   const priorKey=identityKey(slot);
   priorCounts.set(priorKey,(priorCounts.get(priorKey)??0)+1);
  }
 }
 return rows.map((row,index)=>{
  const rowNumber=index+2;
  const issue=reason=>({rowNumber,status:'conflict',reason});
  if(!sameScope(row,scope))return issue('wrong-import-scope');
  if(!validSpan(row)||row.startM<scope.startM||row.endM>scope.endM)return issue('invalid-segment-range');
  if(targetCounts.get(identityKey(row))!==1||targets.some(other=>other!==row&&spansMeet(row,other)))
   return issue('overlapping-csv-rows');
  let previousSlot=row;
  if(row.previous){
   if(!validSpan(row.previous)||row.previous.startM<scope.startM||row.previous.endM>scope.endM)
    return issue('invalid-previous-range');
   if(row.previous.side!==row.side)return issue('previous-side-mismatch');
   // Only take declared span/side from CSV, never override the chosen dataset or road identity.
   previousSlot={...row,startM:row.previous.startM,endM:row.previous.endM,side:row.previous.side};
  }
  const matches=current.filter(r=>identityKey(r)===identityKey(previousSlot));
  if(matches.length>1)return issue('ambiguous-existing-match');
  if(matches.length&&priorCounts.get(identityKey(previousSlot))!==1)return issue('duplicate-previous-match');
  const prior=matches[0];
  if(row.previous&&!prior)return issue('missing-explicit-match');
  if(current.some(other=>other!==prior&&spansMeet(row,other)))return issue('overlapping-existing-range');
  const moving=prior&&identityKey(row)!==identityKey(prior);
  try{
   const before=existingGeometry(prior);
   if(prior&&!moving&&!hasText(row.geometry))return {
    rowNumber,status:'unchanged',rowId:prior.id,oldGeometry:before,newGeometry:before,source:'unchanged'
   };
   const after=proposedGeometry(row,reference);
   if(prior&&!moving&&sameGeometry(before,after.line))return {
    rowNumber,status:'unchanged',rowId:prior.id,oldGeometry:before,newGeometry:before,source:'unchanged'
   };
   if(prior&&(!hasText(prior.updatedAt)||!Number.isSafeInteger(prior.geometryRevision)||prior.geometryRevision<0))
    return issue('missing-existing-revision');
   return {
    rowNumber,status:prior?'replace':'insert',rowId:prior?.id??null,
    expectedUpdatedAt:prior?.updatedAt??null,expectedGeometryRevision:prior?.geometryRevision??null,
    oldGeometry:before,newGeometry:after.line,source:after.source,referenceRevision:after.sourceRevision,
    ...(moving?{previousRange:{startM:prior.startM,endM:prior.endM,side:prior.side}}:{}),
    range:{startM:row.startM,endM:row.endM,side:row.side}
   };
  }catch(error){return issue(error.message);}
 });
}

// Accept the visible ROW export shape plus explicit optional remap/geometry columns.
// This adapter reads and compares only; callers must use revision-checked persistence.
export function planRightOfWayCsvGeometryPreview(input,{scope,routeCode,sectionCode,existing=[],reference=null}={}){
 if(!scope||scope.kind!=='row'||typeof input!=='string'||new TextEncoder().encode(input).length>400000)
  throw Error('invalid-row-csv');
 const {rows,unterminatedQuote}=tokenizeCsv(input);
 if(unterminatedQuote||rows.length<2)throw Error('invalid-row-csv');
 const hdr=rows[0].map(v=>String(v??'').trim().toLowerCase());
 if(new Set(hdr).size!==hdr.length||!['route_code','section_code','km_start','km_end'].every(k=>hdr.includes(k)))
  throw Error('invalid-row-csv-header');
 const normalizeCode=v=>String(v??'').normalize('NFKC').trim().replace(/^0+(?=\d)/,'');
 const km=v=>{
  const p=String(v??'').normalize('NFKC').trim().match(/^(\d+)\+(\d{1,3})$/);
  return p?Number(p[1])*1000+Number(p[2]):NaN;
 };
 const numeric=v=>{
  const t=String(v??'').trim();
  if(!t)return undefined;
  if(!/^\d{1,4}(?:\.\d{1,2})?$/.test(t)||Number(t)>1000)throw Error('invalid-row-width');
  return Number(t);
 };
 const nonBlank=(v,max=200)=>{
  const t=String(v??'').trim();
  if(t.length>max)throw Error('row-field-too-long');
  return t||undefined;
 };
 const expectedRoute=normalizeCode(routeCode),expectedSection=normalizeCode(sectionCode);
 if(!expectedRoute||!expectedSection)throw Error('invalid-import-scope');
 const decoded=rows.slice(1).map((cells,i)=>{
  const raw=Object.fromEntries(hdr.map((name,j)=>[name,cells[j]??'']));
  const rowNumber=i+2;
  const same=normalizeCode(raw.route_code)===expectedRoute&&normalizeCode(raw.section_code)===expectedSection;
  const side=String(raw.side||'both').trim().toLowerCase();
  const prevStart=hasText(raw.previous_km_start),prevEnd=hasText(raw.previous_km_end);
  if(prevStart!==prevEnd||(!prevStart&&hasText(raw.previous_side)))
   return {rowNumber,issue:'invalid-previous-range'};
  try{
   if(cells.length!==hdr.length)throw Error('row-column-count-mismatch');
   const properties=Object.fromEntries(Object.entries({
    widthLeftM:numeric(raw.row_width_left_m),
    widthRightM:numeric(raw.row_width_right_m),
    legalReference:nonBlank(raw.legal_reference)
   }).filter(([,v])=>v!==undefined));
   if(hasText(raw.row_width_m)){
    const total=numeric(raw.row_width_m);
    if(properties.widthLeftM!==undefined&&properties.widthRightM!==undefined&&
      Math.round((properties.widthLeftM+properties.widthRightM)*100)!==Math.round(total*100))
     throw Error('row-total-width-mismatch');
    // Display-only exported total is not authoritative when one or both sides are blank.
   }
   const item={...scope,sectionId:same?scope.sectionId:null,startM:km(raw.km_start),endM:km(raw.km_end),side,
    ...(prevStart?{previous:{startM:km(raw.previous_km_start),endM:km(raw.previous_km_end),side:String(raw.previous_side||side).trim().toLowerCase()}}:{}),
    ...(hasText(raw.geometry_geojson)?{geometry:raw.geometry_geojson}:{})};
   return {rowNumber,properties,item};
  }catch(e){return {rowNumber,issue:e.message};}
 });
 const items=decoded.filter(x=>x.item);
 const planned=planRoadnetCsvGeometryChanges({scope,rows:items.map(x=>x.item),existing,reference});
 let cursor=0;
 return decoded.map(item=>{
  if(item.issue)return {rowNumber:item.rowNumber,status:'conflict',reason:item.issue};
  const r={...planned[cursor++],rowNumber:item.rowNumber};
  if(r.status==='conflict')return r;
  const old=existing.find(e=>e.id===r.rowId&&sameScope(e,scope))??null;
  const changes=Object.entries(item.properties).flatMap(([field,after])=>{
   const before=old?.[field]??null;
   return before===after?[]:[{field,before,after}];
  });
  if(r.status==='unchanged'&&changes.length){
   if(!old||!hasText(old.updatedAt)||!Number.isSafeInteger(old.geometryRevision)||old.geometryRevision<0)
    return {rowNumber:item.rowNumber,status:'conflict',reason:'missing-existing-revision'};
   return {...r,status:'update-fields',expectedUpdatedAt:old.updatedAt,expectedGeometryRevision:old.geometryRevision,
    range:{startM:old.startM,endM:old.endM,side:old.side},changes,properties:item.properties};
  }
  return {...r,changes,properties:item.properties};
 });
}
