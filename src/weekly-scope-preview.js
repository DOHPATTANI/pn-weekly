export async function tryWeeklyColdPreview({cloud,getView,readOutbox,mayEdit,validateWorkspace}){
 const params=new URLSearchParams(location.search), id=params.get('preview-report'), fund=params.get('preview-funding');
 const y=Number(params.get('preview-year')), rawRev=params.get('preview-revision');
 if(params.get('weekly-scope-preview')!=='1'||getView()!=='weekly'||!id||id.length>128||!fund||fund.length>64||!Number.isInteger(y)||y<1900||y>2700||!rawRev||!/^\d{1,16}$/.test(rawRev))return null;
 const revision=Number(rawRev),connection=cloud.config(),path=location.pathname;
 if(!Number.isSafeInteger(revision)||!connection||!navigator.onLine)return null;
 const clean=()=>{try{const saved=JSON.parse(localStorage.getItem('pn-weekly-pending-edits')||'[]');return Array.isArray(saved)&&saved.length===0;}catch{return false;}};
 const outboxClean=async()=>!(await readOutbox()).some(j=>j.kind!=='activity');
 if(!clean()||!await outboxClean())return null;
 const context=()=>navigator.onLine&&getView()==='weekly'&&location.pathname===path&&cloud.config()===connection&&clean()?
  {view:'weekly',online:true,connection,reportId:id,funding:fund,year:y,revision,dirty:false}:null;
 const client=new AbortController();
 let candidate,finished=false,full,resolve;
 const chosen=new Promise(done=>{resolve=done;});
 const finish=value=>{if(finished)return;finished=true;client.abort();candidate?.dispose();resolve(value);};
 window.addEventListener('offline',()=>finish(null),{signal:client.signal});
 window.addEventListener('popstate',()=>finish(null),{signal:client.signal});
 document.addEventListener('click',e=>{if(e.target?.closest?.('[data-view],[data-brand-home]'))finish(null);},{capture:true,signal:client.signal});
 const mount=document.createElement('div');document.querySelector('#app').replaceChildren(mount);
 void mountWeeklyReadonlyCandidate({root:mount,readContext:()=>finished?null:context(),
  readProjection:s=>cloud.loadWeeklyProjectionCloud(s),loadFullWorkspace:async()=>{
   if(!context()||!await outboxClean())return null;
   const result=await cloud.loadFullCloud();
   if(!context()||!await outboxClean())return null;
   return result;
  },
  mayEdit,
  installFullWorkspace:d=>{validateWorkspace(d);full=d;return true;},
  openEditor:({projectId})=>finish({workspace:full,projectId,reportId:id,funding:fund,year:y}),
  openExisting:()=>finish(null)
 }).then(value=>{candidate=value;if(finished)value?.dispose();else if(!value)finish(null);},()=>finish(null));
 return chosen;
}


const owns=(now,scope)=>now?.view==='weekly'&&now.online&&now.connection===scope.connection&&
 now.reportId===scope.reportId&&now.year===scope.year&&now.funding===scope.funding&&
 now.revision===scope.revision&&!now.dirty;

/** Opt-in preview only. The existing shell must supply its canonical loader,
 * synchronous validated workspace installer and ordinary unpaid edit opener.
 * This adapter does not own a save method or install projected state. */
async function mountWeeklyReadonlyCandidate({
 root, readContext, readProjection, loadFullWorkspace,
 installFullWorkspace, openEditor, mayEdit, openExisting
}){
 const scope=readContext();
 if(!scope?.connection||!scope.reportId||!Number.isInteger(scope.year)||
    !Number.isSafeInteger(scope.revision)||!owns(scope,scope))return null;
 const current=()=>owns(readContext(),scope);
 let dto;
 try{dto=await readProjection({funding:scope.funding,year:scope.year,reportId:scope.reportId});}
 catch{return null;}
 if(!current()||dto?.version!=='weekly-scope-v2'||dto.status!=='ready'||dto.revision!==scope.revision||
    dto.report?.id!==scope.reportId||dto.report.fiscal_year!==scope.year||
    dto.report.funding_source!==scope.funding||dto.report.locked!==false||!Array.isArray(dto.rows))return null;
 const ids=new Set();
 for(const row of dto.rows){
  if(typeof row?.id!=='string'||!row.id||ids.has(row.id)||!row.entry||!row.project)return null;
  ids.add(row.id);
 }
 let active=true, busy=false, pendingProject;
 const doc=root.ownerDocument;
 const el=(tag,value)=>{const node=doc.createElement(tag);if(value!=null)node.textContent=String(value);return node;};
 const section=el('section');
 section.setAttribute('aria-label','รายสัปดาห์แบบอ่านอย่างเดียว');
 const status=el('p','อ่านอย่างเดียว • การแก้ไขต้องโหลดข้อมูลฉบับเต็ม');
 status.setAttribute('role','status');
 const fallback=el('button','เปิดหน้ารายสัปดาห์แบบเดิม');
 fallback.type='button';
 const list=el('ul');
 list.setAttribute('aria-label','รายการที่แสดง');
 const buttons=[];
 const handoff=createWeeklyEditHandoff({
  readContext:()=>active&&current()?readContext():null,
  loadFullWorkspace,
  installFullWorkspace:(data,ctx)=>active&&current()&&mayEdit(data,ctx.reportId,pendingProject)&&installFullWorkspace(data,ctx)===true,
  openEditor
 });
 function dispose(){active=false;handoff.cancel();section.remove();}
 fallback.onclick=()=>{if(active){dispose();openExisting();}};
 for(const {id,project,entry} of dto.rows){
  const row=el('li'), action=el('div');
  const button=el('button','แก้ไข');button.type='button';
  button.setAttribute('aria-label','แก้ไข '+(project.contract||project.title||id));
  // Paid corrections stay on the existing UI.
  if(entry.payment==='เบิกจ่ายแล้ว'){action.append(el('span','แก้ไขผ่านหน้าเดิม'));}
  else {
   buttons.push(button);
   action.append(button);
   button.onclick=async()=>{
    if(busy||!active||!current())return;
    busy=true;pendingProject=id;
    for(const b of buttons)b.disabled=true;
    status.textContent='กำลังโหลดข้อมูลฉบับเต็ม';
    const result=await handoff.begin(id);
    if(!active)return;
    if(result.status==='editor-opened'){dispose();return;}
    busy=false;
    status.textContent='ยังเปิดแก้ไขไม่ได้ กรุณาเปิดหน้ารายสัปดาห์แบบเดิมแล้วลองอีกครั้ง';
    for(const b of buttons)b.disabled=!current();
   };
  }
  row.append(el('strong',project.contract||project.title||id),el('p','ผลงานสะสม (%) '+(entry.actual??'—')),action);
  list.append(row);
 }
 section.append(status,fallback,list);root.replaceChildren(section);
 return {dispose};
}
