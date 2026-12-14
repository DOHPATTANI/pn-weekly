export const WEEKLY_SCREEN_MARKER='pn-weekly/weekly-scope-v2';
const args=({funding,year,reportId})=>({requested_funding:funding??null,requested_year:year??null,requested_report:reportId??null});
/** Build the early opt-in screen loader with canonical fallback.
 * @param {object} dependencies Request and shape check helpers.
 * @param {Function} dependencies.request Existing read RPC adapter.
 * @param {Function} dependencies.isWorkspace Validate the legacy workspace response.
 * @returns {Function} Async starter returning an existing workspace or an exact projection.
 */
export function createWeeklyScreenStartup({request,isWorkspace}){
 return async (scope,{enabled=false,ordinaryScope=scope,reusableLegacy=isWorkspace}={})=>{
  const body=args(scope);
  const ordinary=async () => ({kind:'existing',data:await request('pn2_load_screen',args(ordinaryScope))});
  if(!enabled||!scope.funding||!Number.isInteger(scope.year)||!scope.reportId)return ordinary();
  let response;
  try{response=await request('pn2_load_screen',body,{'x-client-info':WEEKLY_SCREEN_MARKER});}
  catch{return ordinary();}
  if(response?.version==='weekly-scope-v2'&&response.status==='ready'){
   const report=response.report;
   if(Number.isSafeInteger(response.revision)&&response.revision>=0&&report?.id===scope.reportId&&
      report.fiscal_year===scope.year&&report.funding_source===scope.funding&&report.locked===false&&
      Array.isArray(response.rows)&&response.totals&&typeof response.totals==='object'&&!Array.isArray(response.totals))
    return {kind:'projected',data:response};
   return ordinary();
  }
  // Old servers ignore display marker and return the canonical single full response.
  if(reusableLegacy(response,scope))return {kind:'existing',data:response};
  return ordinary();
 };
}
