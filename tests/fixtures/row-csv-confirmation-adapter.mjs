// Fixture-only preview/confirm handoff. Not imported by the app or an RPC.
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {planRightOfWayCsvGeometryPreview} from '../../roadnet.js';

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
