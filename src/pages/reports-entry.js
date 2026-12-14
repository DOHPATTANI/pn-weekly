// Report archive renderer load only on this route.
let reportsPageRequest,reportsPageFailed=false;
function loadReportsPage(getBindings,onReady){
 if(PN_PAGES.reports||reportsPageRequest||reportsPageFailed)return;
 reportsPageRequest=import('./reports-page.js').then(({createReportsPage})=>{
  PN_PAGES.reports=createReportsPage(getBindings);
 }).catch(()=>{reportsPageFailed=true;}).finally(()=>{
  reportsPageRequest=undefined;
  onReady();
 });
}
