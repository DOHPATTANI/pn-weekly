// P.3-01 asset registry renderer load only on this route.
let p301PageRequest,p301PageFailed=false;
function loadP301Page(getBindings,onReady){
 if(PN_PAGES.p301||p301PageRequest||p301PageFailed)return;
 p301PageRequest=import('./p301-page.js').then(({createP301Page,createP301Detail,createP301ScopePreview})=>{
  PN_PAGES.p301=createP301Page(getBindings);
  PN_PAGES.p301Detail=createP301Detail(getBindings);PN_PAGES.bindP301ScopePreview=createP301ScopePreview(getBindings);
 }).catch(()=>{p301PageFailed=true;}).finally(()=>{
  p301PageRequest=undefined;
  onReady();
 });
}
