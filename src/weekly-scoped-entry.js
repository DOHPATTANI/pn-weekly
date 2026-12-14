// An early-entry coordinator. It does not construct or mutate workspace state.
export async function startWeeklyScopedEntry({
 view, enabled=false, getCapability, createReader, showProjection, startExisting
}){
 let fullStart;
 const handOff=(reason,action)=>fullStart??=Promise.resolve().then(()=>startExisting({reason,action}));
 if(!enabled||view!=='weekly')return handOff('existing-route');
 let capability,reader,projection;
 try{
  capability=await getCapability();
  if(capability?.version!=='weekly-scope-v2'||!Number.isSafeInteger(capability.revision)||!capability.scope?.reportId||
     !Number.isInteger(capability.scope.year)||!capability.scope.funding||capability.scope.currentDraft!==true||capability.scope.filtered)
   return handOff('missing-or-unsupported-capability');
  reader=createReader(capability);
  projection=await reader.open(capability.scope);
 }catch{return handOff('scoped-read-failed');}
 if(!['ready','cached'].includes(projection?.status))return handOff(projection?.reason||'scoped-read-failed');
 try{
  await showProjection(projection.view,{firstAction:action=>{
   reader.invalidate();
   // The view-only feature never invokes any write itself. Pass intent to the
   // existing adapter, which loads verified full state before offering the action.
   return handOff('user-action-needs-full-workspace',action);
  }});
 }catch{return handOff('scoped-render-failed');}
 return {status:'view-only',revision:projection.view.revision};
}
