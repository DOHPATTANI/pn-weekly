// Fixture-only preview/confirm handoff. Not imported by the app or an RPC.
import {createHash,randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {planRightOfWayCsvGeometryPreview} from './row-csv-geometry-planner.mjs';

const eligible=new Set(['insert','replace','update-fields']);
const claimKeys=['route_id','section_id','route_code','network_owner_code','section_code',
 'expected_route_updated_at','expected_section_updated_at','expected_reference_revision'];

function snapshot(csv,input){
 const {scope,routeCode,sectionCode,existing,reference,proof}=structuredClone(input);
 if(scope?.kind!=='row'||scope.roadPart!=='section-ledger'||!proof||proof.route_id!==scope.routeId||
    proof.section_id!==scope.sectionId||proof.route_code!==routeCode||proof.section_code!==sectionCode||
    claimKeys.some(key=>proof[key]==null||proof[key]===''))throw Error('preview scope proof mismatch');
 const claims=Object.fromEntries(claimKeys.map(key=>[key,proof[key]]));
 const rows=planRightOfWayCsvGeometryPreview(csv,{scope,routeCode,sectionCode,existing,reference});
 return {scope,claims,rows};
}
const seat=(list)=>Array.isArray(list)&&Array.from(list).every(Number.isSafeInteger)&&new Set(list).size===list.length;

function mapRow(row,claims){
 const range=row.range;
 const payload={...claims,action:row.status==='insert'?'insert':row.previousRange?'remap':'replace',
  side:range.side,km_start_m:range.startM,km_end_m:range.endM,
  ...(row.rowId!=null?{row_id:row.rowId,expected_updated_at:row.expectedUpdatedAt,expected_geometry_revision:row.expectedGeometryRevision}:{})};
 if(row.previousRange){payload.previous_km_start_m=row.previousRange.startM;payload.previous_km_end_m=row.previousRange.endM;}
 if(row.status==='update-fields'){
  payload.geometry_source='preserve_existing';
 }else if(row.source==='supplied'&&row.newGeometry){
  payload.geometry_source='supplied_geojson';
  payload.geometry=structuredClone(row.newGeometry);
 }else if(row.source==='registered-exact-range'&&row.referenceRevision===claims.expected_reference_revision){
  payload.geometry_source='registered_full_line';
 }else throw Error('not an atomic-fixture geometry source');
 const properties={widthLeftM:'row_width_left_m',widthRightM:'row_width_right_m',legalReference:'legal_reference'};
 for(const {field,after} of row.changes??[]){
  if(!Object.hasOwn(properties,field))throw Error('unexpected preview property');
  payload[properties[field]]=after;
 }
 return payload;
}

export function makeRowCsvConfirmationFixture({readScope,commitRows}){
 // A fixture instance corresponds to one review surface. Only its current preview
 // is usable; returned DTOs are copies, not mutable authorization.
 let active,sequence=0;
 const publish=(csv,shot)=>{
  active={csv,shot,id:randomUUID()};
  return {id:active.id,rows:structuredClone(shot.rows),scope:structuredClone(shot.scope)};
 };
 return {
  async preview(csv){
   const generation=++sequence;
   active=null;
   const shot=snapshot(csv,await readScope());
   if(sequence!==generation)throw Error('preview superseded');
   return publish(csv,shot);
  },
  async confirm(claim){
   if(!claim||Object.keys(claim).sort().join('|')!=='previewId|remapRows|selectedRows'||!active||claim.previewId!==active.id)
    throw Error('unknown or consumed preview');
   const {selectedRows,remapRows}=claim;
   if(!seat(selectedRows)||selectedRows.length<1||selectedRows.length>250||!seat(remapRows))
    throw Error('invalid selection');
   const stage=active,generation=sequence;
   const rows=selectedRows.map(n=>stage.shot.rows.find(row=>row.rowNumber===n));
   if(rows.some(row=>!row||!eligible.has(row.status)))throw Error('row not actionable in preview');
   const required=rows.filter(row=>row.previousRange).map(row=>row.rowNumber).sort((a,b)=>a-b);
   if(!isDeepStrictEqual(required,[...remapRows].sort((a,b)=>a-b)))throw Error('explicit remap confirmation required');
   // Claim the token before work so a repeated click cannot race the first.
   active=null;
   const fresh=snapshot(stage.csv,await readScope());
   if(sequence!==generation)throw Error('preview superseded');
   if(!isDeepStrictEqual(stage.shot,fresh))return {status:'stale',preview:publish(stage.csv,fresh)};
   // SQL takes revision locks again. Never auto-retry a stale transaction.
   const result=await commitRows(rows.map(row=>mapRow(row,stage.shot.claims)));
   return {status:'committed',result};
  }
 };
}

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/;
const ordered=value=>Array.isArray(value)?value.map(ordered):
 value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])])):value;
const hash=value=>createHash('sha256').update(JSON.stringify(ordered(value))).digest('hex');

function prepareDurable(csv,input){
 const shot=snapshot(csv,input);
 const doc={csv,shot,candidates:shot.rows.filter(row=>eligible.has(row.status)).map(row=>({
  rowNumber:row.rowNumber,payload:mapRow(row,shot.claims)
 }))};
 const scopeHash=hash(shot.scope),requestHash=hash({scope:shot.scope,csv}),previewHash=hash({requestHash,shot});
 return {handle:randomUUID(),scopeHash,requestHash,previewHash,doc};
}

const stageParams=x=>[x.handle,x.scopeHash,x.requestHash,x.previewHash,JSON.stringify(x.doc)];
const presentation=x=>({
 handle:x.handle,scopeHash:x.scopeHash,requestHash:x.requestHash,previewHash:x.previewHash,
 scope:structuredClone(x.doc.shot.scope),rows:structuredClone(x.doc.shot.rows)
});

/**
 * Disposable fixture adapter: two independent instances share only the DB.
 * Scope reads are trusted fixture inputs. No process-local authorization cache,
 * runtime imports, or real endpoints.
 */
export function makeDurableRowCsvConfirmationFixture({db,readScope}){
 const readClaim=async claim=>{
  if(!claim||Object.keys(claim).sort().join('|')!=='handle|previewHash|remapRows|requestHash|scopeHash|selectedRows'||
   !UUID.test(claim.handle??'')||![claim.scopeHash,claim.requestHash,claim.previewHash].every(x=>HASH.test(x??'')))
   throw Error('preview binding mismatch');
  const {handle,scopeHash,requestHash,previewHash,selectedRows,remapRows}=structuredClone(claim);
  if(!seat(selectedRows)||selectedRows.length<1||selectedRows.length>250||!seat(remapRows)||remapRows.length>250)
   throw Error('invalid grouped selection');
  const params=[handle,scopeHash,requestHash,previewHash,JSON.stringify(selectedRows),JSON.stringify(remapRows)];
  const {rows:[stored]}=await db.query(
   'select stage, receipt is not null as committed, expires_at>clock_timestamp() and superseded_at is null as usable from pn_row_csv_test.preview_stage where handle=$1::uuid and scope_hash=$2 and request_hash=$3 and preview_hash=$4',
   params.slice(0,4));
  if(!stored)throw Error('preview binding mismatch');
  if(!stored.usable)throw Error('preview expired or superseded');
  return {stored,params};
 };
 const confirmAtomic=async params=>(await db.query(
  'select pn_row_csv_test.confirm_preview($1::uuid,$2,$3,$4,$5::jsonb,$6::jsonb) as result',params)).rows[0].result;
 return {
  async preview(csv){
   const stage=prepareDurable(csv,await readScope());
   await db.query('select pn_row_csv_test.stage_preview($1::uuid,$2,$3,$4,$5::jsonb)',stageParams(stage));
   return presentation(stage);
  },
  async confirm(claim){
   const {stored,params}=await readClaim(claim);
   // For a known receipt, do not hit mutable current inputs or run writes again.
   if(stored.committed)return confirmAtomic(params);
   const fresh=prepareDurable(stored.stage.csv,await readScope());
   if(fresh.previewHash!==params[3]){
    await db.query('select pn_row_csv_test.rotate_preview($1::uuid,$2,$3::uuid,$4,$5,$6,$7::jsonb)',
     [params[0],params[3],...stageParams(fresh)]);
    return {status:'stale',preview:presentation(fresh)};
   }
   // Revision/overlap checks remain inside the same transaction as issuance of the receipt.
   return confirmAtomic(params);
  }
 };
}
