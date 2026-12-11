import { createPnOwnerDeviceRoutes } from './pn-owner-device-edge.mjs';
// Supabase service client is endpoint-only, not an open SQL proxy.
import {createOwnerCsvIntake} from './owner-csv-intake.mjs';
import {createPnCsvDbBindings} from './owner-csv-db-bindings.mjs';
import {createPnOwnerAuthorizer,withPnIntakeCors} from './owner-access.mjs';
export function createEdgeCsvHandler({projectRef,origin,rpc,requirePaired=false}){
 const deviceRoute=createPnOwnerDeviceRoutes({projectRef,origin,rpc});
 return async request=>{
  const deviceResponse=await deviceRoute(request);
  if(deviceResponse)return deviceResponse;
  const u=new URL(request.url);
  // Supabase can preserve the named function prefix before the subpath.
  const path=u.pathname.replace(/^\/(?:functions\/v1\/)?(?:pn-owner-csv-intake|pn-owner-device)(?=\/)/,'');
  if(!['/roadnet/csv/review','/roadnet/csv/confirm'].includes(path))return new Response(null,{status:404});
  let ownerDigest=null;
  const authorizeOwner=createPnOwnerAuthorizer({projectRef,lookupActiveInvite:async(digest)=>{
   if(requirePaired&&await rpc('pn2_owner_device_can_use',{p_session:digest})!==true)return null;
   const result=await rpc('pn2_owner_csv_authorize',{p_digest:digest});
   if(result?.projectRef===projectRef)ownerDigest=digest;
   return result;
  }});
  const query=async(sql,args)=>{
   if(!ownerDigest)throw Error('not_authorized');
   if(sql.startsWith('insert into pn_csv_review_draft.review_plan')){
    const [p_review_digest,,p_kind,p_section,p_file_name,p_file_hash,body]=args;
    await rpc('pn2_owner_csv_issue_review',{p_digest:ownerDigest,p_review_digest,p_kind,p_section,p_file_name,p_file_hash,p_payload:JSON.parse(body)});
    return {rows:[]};
   }
   if(sql==='select pn_csv_review_draft.confirm($1,$2) result'){
    const result=await rpc('pn2_owner_csv_apply_review',{p_digest:ownerDigest,p_review_digest:args[0]});
    return {rows:[{result}]};
   }
   let part=null;
   if(sql.includes('doh_highway_control_sections s join public.doh_highway_routes r'))part='chosen_section';
   else if(sql.includes('left join pn_csv_review_draft.row_source m'))part='manual_row';
   else if(sql.includes('left join pn_csv_review_draft.pavement_source m'))part='manual_pavement';
   else if(sql.includes('pn_csv_review_draft.pavement_form_source(to_jsonb(t))'))part='form_pavement';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_routes t where'))part='routes';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_control_sections t where'))part='sections';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_row_segments t where'))part='row';
   else if(sql.startsWith('select to_jsonb(t) doc from public.doh_highway_pavement_segments t where'))part='pavement';
   if(!part)throw Error('unsupported_statement');
   const docs=await rpc('pn2_owner_csv_snapshot',{p_digest:ownerDigest,p_part:part,p_section:args[1]??null});
   if(!Array.isArray(docs))throw Error('invalid_snapshot');
   return {rows:docs.map(doc=>({doc}))};
  };
  const db=createPnCsvDbBindings({db:{query},projectRef});
  const intake=createOwnerCsvIntake({origin,projectRef,authorizeOwner,...db});
  u.pathname=path;u.search='';
  return withPnIntakeCors({origin,intake})(new Request(u,request));
 };
}
