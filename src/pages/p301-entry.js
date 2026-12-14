// P.3-01 asset registry renderer load only on this route.
let p301PageRequest,p301PageFailed=false;
function loadP301Page(getBindings,onReady){
 if(PN_PAGES.p301||p301PageRequest||p301PageFailed)return;
 p301PageRequest=import('./p301-page.js').then(({createP301Page})=>{
  PN_PAGES.p301=createP301Page(getBindings);
 }).catch(()=>{p301PageFailed=true;}).finally(()=>{
  p301PageRequest=undefined;
  onReady();
 });
}
