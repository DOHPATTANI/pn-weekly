// Asset-history diagram and page renderer load only on this route.
let assetHistoryPageRequest,assetHistoryPageFailed=false;
function loadAssetHistoryPage(getBindings,onReady){
 if(PN_PAGES.assetHistory||assetHistoryPageRequest||assetHistoryPageFailed)return;
 assetHistoryPageRequest=import('./asset-history-page.js').then(({createAssetHistoryPage,createAssetHistoryDetail,createMaintenanceTools,createAssetHistoryChoiceLifecycle})=>{
  PN_PAGES.assetHistory=createAssetHistoryPage(getBindings);
  PN_PAGES.assetHistoryDetail=createAssetHistoryDetail(getBindings);PN_PAGES.assetHistoryPrint=createMaintenanceTools(getBindings);PN_PAGES.assetHistoryChoices=createAssetHistoryChoiceLifecycle();
 }).catch(()=>{assetHistoryPageFailed=true;}).finally(()=>{
  assetHistoryPageRequest=undefined;
  onReady();
 });
}
