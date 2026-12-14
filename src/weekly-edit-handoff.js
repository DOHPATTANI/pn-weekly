const shape=['projects','reports','contractRegistry','contractors','workNames'];
const fail=reason=>({status:'full-workspace-required',reason});
const same=(a,b)=>!!a&&!!b&&a.connection===b.connection&&a.reportId===b.reportId&&a.funding===b.funding&&a.year===b.year&&a.revision===b.revision;

/**
 * Own the first edit click after a read-only weekly projection.
 * Never send a projection to a writer. Install a verified canonical workspace
 * synchronously, then open the original editor. An action is not a save command.
 * `begin(projectId)` resolves asynchronously with the outcome. Concurrent calls in
 * the same scope share the first intent's promise; they do not switch projects.
 * `installFullWorkspace(data, scope)` must return literal `true` synchronously
 * after installation. A promise or any other value leaves the editor closed.
 * @param {object} callbacks Host integration for the current weekly screen.
 * @param {() => ({connection: object,reportId:string,funding:string,year:number,revision:number,online:boolean}|null)} callbacks.readContext Current scope; its connection identity must stay stable.
 * @param {() => Promise<object>} callbacks.loadFullWorkspace Reads the canonical workspace, not a projection.
 * @param {(data:object,scope:object) => boolean} callbacks.installFullWorkspace Installs synchronously and returns literal true on success.
 * @param {(target:{reportId:string,projectId:string,revision:number}) => void} callbacks.openEditor Opens the original editor; must not save.
 * @returns {{begin:(projectId:string)=>Promise<object>,cancel:()=>void}} Edit trigger and pending-intent cancellation.
 */
export function createWeeklyEditHandoff({readContext,loadFullWorkspace,installFullWorkspace,openEditor}){
 let pending=null, generation=0;
 /** @param {string} projectId Canonical project to open. @returns {Promise<object>} First pending intent's result for the same scope; never saves. */
 function begin(projectId){
  const current=readContext();
  // Capture scalar scope values; the host may mutate its context object in place.
  const scope=current?{...current}:current;
  if(!scope?.connection||!scope.reportId||!scope.funding||!Number.isSafeInteger(scope.year)||
     !Number.isSafeInteger(scope.revision)||typeof projectId!=='string'||!projectId)
    return Promise.resolve(fail('missing-scope'));
  if(!scope.online)return Promise.resolve(fail('offline'));
  if(pending&&same(scope,pending.scope))return pending.promise;
  const request={scope,generation,projectId,promise:null};
  const stillCurrent=()=>request===pending&&generation===request.generation&&same(scope,readContext())&&readContext().online===true;
  pending=request;
  request.promise=Promise.resolve().then(async()=>{
   try{
    const d=await loadFullWorkspace();
    if(!stillCurrent())return fail('superseded');
    if(!d||d.version==='weekly-scope-v2'||d.loadedScope||d.referenceDeferred||
       d.revision!==scope.revision||shape.some(k=>!Array.isArray(d[k])))return fail('invalid-full-workspace');
    const report=d.reports.find(r=>r.id===scope.reportId&&r.year===scope.year&&(r.funding||'DOH')===scope.funding);
    if(!report||report.locked!==false||!report.entries||!Object.prototype.hasOwnProperty.call(report.entries,projectId)||
       !d.projects.some(p=>p.id===projectId&&p.year===scope.year&&(p.funding||'DOH')===scope.funding))return fail('invalid-edit-target');
    if(installFullWorkspace(d,scope)!==true)return fail('workspace-not-installed');
    if(!stillCurrent())return fail('superseded');
    openEditor({reportId:scope.reportId,projectId,revision:scope.revision});
    return {status:'editor-opened',projectId};
   }catch{return fail('full-workspace-load-failed');}
   finally{if(pending===request)pending=null;}
  });
  return request.promise;
 }
 return {begin,cancel(){generation++;pending=null;}};
}
