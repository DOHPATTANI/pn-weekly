// The weekly page shares the shell's scope and save handlers but is fetched only when needed.
let weeklyPageRequest,weeklyPageFailed=false,weeklyPageRenderers,weeklyLifecycleSaveFeedback;

function loadWeeklyPage(getBindings,onReady){
 if(PN_PAGES.weekly||weeklyPageRequest||weeklyPageFailed)return;
 weeklyPageRequest=import('./weekly-page.js').then(({createWeeklyPage,createWeeklyRenderers,createWeeklyLifecycleSaveFeedback})=>{
  weeklyPageRenderers=createWeeklyRenderers(getBindings);weeklyLifecycleSaveFeedback=createWeeklyLifecycleSaveFeedback;
  PN_PAGES.weekly=createWeeklyPage(getBindings);
 }).catch(()=>{weeklyPageFailed=true;}).finally(()=>{
  weeklyPageRequest=undefined;
  onReady();
 });
}
