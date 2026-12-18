// Bind page dependencies at render time, after the app has initialized.
let highwayPageRequest, highwayPageError;
function loadHighwayPage(onReady){
 if(PN_PAGES.highways||highwayPageRequest||highwayPageError)return;
 highwayPageRequest=import('./highway-page.js').then(({createHighwayPage,createHighwayRowDetail})=>{
  PN_PAGES.highways=createHighwayPage(getHighwayPageBindings);
  PN_PAGES.highwayRowDetail=createHighwayRowDetail(getHighwayPageBindings);
 }).catch(()=>{highwayPageError=true;}).finally(()=>{
  highwayPageRequest=undefined;
  onReady();
 });
}
const getHighwayPageBindings=()=>({ PN_PAVEMENT_FORM_ENABLED,
  canManageHighwayRoadManager, esc, formatControlSectionOption, formatKmPlusFromMetres, pavementTablePresentation,
  highwayPavementDisplayColors, highwayRouteDisplayStyles, highwaySectionDisplayColors, selectHighwayWorkspaceViewModel,
  renderIconAction, selectPavementViewModel, selectRowViewModel, viewToPath, visibleHighwayLineStyles, selectControlSectionTwoLaneDistance, controlSectionTwoLaneCoverageLabel
});
