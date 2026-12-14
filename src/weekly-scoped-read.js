const fallback=reason=>({status:'use-existing-loader',reason});
const key=({year,funding,reportId,includePaid=false},rev)=>JSON.stringify([year,funding,reportId,includePaid,rev]);
/**
 * Create an opt-in, display-only reader for an exact current weekly draft scope.
 * @param {object} dependencies Injected cache, read, projection and legacy mutation adapters.
 * @param {boolean} [dependencies.enabled=false] Explicit client opt-in; disabled never reads slices.
 * @param {() => boolean} [dependencies.hasCapability] Whether the configured backend supports slices.
 * @param {Function} dependencies.projectAt Project a row with its report-specific display context.
 * @param {Function} dependencies.parsePaymentDate Recover the payment date from a previous note.
 * @param {Function} dependencies.readSlice Fetch a weekly DTO for the requested year, funding, report and paid filter.
 * @param {() => number} dependencies.getCurrentRevision Return the current workspace revision.
 * @param {Function} dependencies.loadCompleteWorkspace Load an explicitly verified complete workspace at a revision.
 * @param {Function} dependencies.runExistingMutation Save using only the complete workspace; never a slice.
 * @param {() => boolean} dependencies.isOnline Report current connectivity for cache and write decisions.
 * @param {object} [dependencies.durableCache] Optional async get/put/clear adapter for view snapshots.
 * @returns {{state: object, open: Function, mutate: Function, invalidate: Function}} Read a cloned view,
 * return a fallback for unsupported, unavailable, stale or offline-missing data, or report a superseded request.
 * Successful reads update the revision-scoped view cache and may persist asynchronously; invalidation
 * clears in-memory views. Mutations clear both caches before delegating, or require a full workspace without writing.
 */
export function createWeeklyViewCache({enabled=false,hasCapability=()=>false,projectAt,parsePaymentDate,readSlice,getCurrentRevision,loadCompleteWorkspace,runExistingMutation,isOnline,durableCache}){
 let generation=0,mutating=false;
 let visible={status:'idle'};
 const cache=new Map();
 const clear=()=>{generation++;cache.clear();visible={status:'idle'};};
 return {
  get state(){return structuredClone(visible);},
  async open(params){
   const request={...params},id=++generation,rev=getCurrentRevision();
   const finish=value=>{if(id!==generation)return {status:'superseded'};visible=structuredClone(value);return structuredClone(value);};
   if(mutating)return finish(fallback('mutation-in-flight'));
   if(!enabled||!hasCapability())return finish(fallback('capability-disabled'));
   if(!Number.isSafeInteger(rev)||request.filtered||request.currentDraft!==true||!request.reportId)return finish(fallback('scope-not-supported'));
   const cacheKey=key(request,rev);
   if(!isOnline()){
    let cached=cache.get(cacheKey);
    if(!cached)try{cached=await durableCache?.get(cacheKey);}catch{}
    if(getCurrentRevision()!==rev)return finish(fallback('stale-revision'));
    if(cached?.revision!==rev||cached.report?.id!==request.reportId||cached.report?.year!==request.year||cached.report?.funding!==request.funding||!Array.isArray(cached.rows)||!cached.totals)return finish(fallback('offline-cache-miss'));
    return finish({status:'cached',view:cached});
   }
   let dto; try{dto=await readSlice(request);}catch{return finish(fallback('reader-unavailable'));}
   if(id!==generation)return {status:'superseded'};
   if(getCurrentRevision()!==rev||dto?.revision!==rev)return finish(fallback('stale-revision'));
   if(dto?.status==='use-existing-locked-report')return finish(fallback('locked-report'));
   if(dto?.version!=='weekly-scope-v2'||dto.status!=='ready'||dto.report?.id!==request.reportId||dto.report?.fiscal_year!==request.year||dto.report?.funding_source!==request.funding||dto.report?.locked!==false||!Array.isArray(dto.rows)||!dto.totals)return finish(fallback('invalid-slice'));
   const report={id:dto.report.id,year:request.year,funding:request.funding,locked:false,start:dto.report.start_date,end:dto.report.end_date,title:dto.report.title,reference:dto.report.reference_date};
   const view={revision:rev,report,totals:dto.totals,rows:dto.rows.map(({nameContext,project,id,entry,previous})=>({p:projectAt({...nameContext,projects:[project]},report,id),e:entry,previous:previous?{...previous,paymentDate:previous.paymentDate||parsePaymentDate(previous.note)}:undefined}))};
   cache.delete(cacheKey);
   cache.set(cacheKey,structuredClone(view));
   if(cache.size>8)cache.delete(cache.keys().next().value);
   // Non-blocking, view-only cache; availability never gates online reads.
   void Promise.resolve().then(()=>id===generation&&durableCache?.put(cacheKey,view)).catch(()=>{});
   return finish({status:'ready',view});
  },
  async mutate(change){
   if(mutating)return {status:'mutation-in-flight'};
   mutating=true;clear();
   try{
   const rev=getCurrentRevision();
   try{await durableCache?.clear();}catch{return {status:'full-workspace-required'};}
   if(getCurrentRevision()!==rev)return {status:'full-workspace-required'};const complete=await loadCompleteWorkspace({revision:rev,online:isOnline()});
   if(complete?.verifiedFullWorkspace!==true||complete.workspace?.revision!==rev||getCurrentRevision()!==rev||!Array.isArray(complete.workspace?.contractors)||!Array.isArray(complete.workspace?.reports))return {status:'full-workspace-required'};
   // This is an injected adapter for the original save path. Never pass view state.
   return await runExistingMutation(complete.workspace,change);
   }finally{clear();mutating=false;}
  },
  invalidate:clear
 };
}
