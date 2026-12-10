// Staged transport for canonical writers. Existing public reads and telemetry
// continue on the current route. The real deployment switch is not mounted.
const PN_REGISTRY_OWNER_WRITES=Object.freeze({
 route:'pn2_highway_upsert_route',
 section:'pn2_highway_upsert_control_section',
 active:'pn2_highway_toggle_active',
});
const PN_CANONICAL_OWNER_WRITES=new Set([
 'pn2_patch_workspace','pn2_save_workspace','pn2_save_entry','pn2_amend_report_delta',
 'pn2_import_workspace','pn2_import_changes',...Object.values(PN_REGISTRY_OWNER_WRITES),
 'pn2_highway_stage_import','pn2_highway_commit_import','pn2_highway_discard_import',
 'pn2_highway_registry_csv_status','pn2_highway_review_registry_csv','pn2_highway_confirm_registry_csv',
]);
export function registryOwnerCommand(kind,value){
 if(typeof kind!=='string'||!Object.hasOwn(PN_REGISTRY_OWNER_WRITES,kind))throw Error('ไม่รองรับคำสั่งทะเบียนนี้');
 return [PN_REGISTRY_OWNER_WRITES[kind],kind==='active'?value:{payload:value}];
}
export const isPnCanonicalOwnerWrite=action=>PN_CANONICAL_OWNER_WRITES.has(action);
export function createPnOwnerTransport({enabled=false, client, legacyRequest}) {
 if(typeof legacyRequest!=='function'||(enabled===true&&typeof client?.rpc!=='function'))
  throw Error('Invalid PN owner transport configuration');
 return async (action,args)=>{
  if(enabled!==true||!PN_CANONICAL_OWNER_WRITES.has(action))return legacyRequest(action,args);
  // The SDK attaches its session JWT. The database verifies the owner
  // on each operation. A rejection must never retry via the old writer.
  const {data,error}=await client.rpc('pn2_site_owner_write',{p_action:action,p_arguments:args});
  if(error){
   const failure=Error(error.code==='42501'?'ยืนยันสิทธิ์เจ้าของก่อนบันทึก':error.message||'ยังบันทึกไม่ได้');
   failure.code=error.code;failure.status=error.code==='42501'?403:undefined;throw failure;
  }
  return data;
 };
}
