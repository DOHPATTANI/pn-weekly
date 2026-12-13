// Load the contract registry only when its route is requested.
let projectsPageRequest,projectsPageFailed=false,projectsPageRenderers;
function loadProjectsPage(getBindings,onReady){
 if(PN_PAGES.projects||projectsPageRequest||projectsPageFailed)return;
 projectsPageRequest=import('./projects-page.js').then(({createProjectsPage,createProjectsRenderers})=>{
  projectsPageRenderers=createProjectsRenderers(getBindings);
  PN_PAGES.projects=createProjectsPage(getBindings);
 }).catch(()=>{projectsPageFailed=true;}).finally(()=>{
  projectsPageRequest=undefined;
  onReady();
 });
}
