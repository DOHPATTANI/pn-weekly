// Asset-history diagram and page renderer load only on this route.
let assetHistoryPageRequest,assetHistoryPageFailed=false;
function loadAssetHistoryPage(getBindings,onReady){
 if(PN_PAGES.assetHistory||assetHistoryPageRequest||assetHistoryPageFailed)return;
 assetHistoryPageRequest=import('./asset-history-page.js').then(({createAssetHistoryPage,createAssetHistoryDetail})=>{
  PN_PAGES.assetHistory=createAssetHistoryPage(getBindings);
  PN_PAGES.assetHistoryDetail=createAssetHistoryDetail(getBindings);
 }).catch(()=>{assetHistoryPageFailed=true;}).finally(()=>{
  assetHistoryPageRequest=undefined;
  onReady();
 });
}
