import {createWeeklyEditHandoff} from './weekly-edit-handoff.js';

const owns=(now,scope)=>now?.view==='weekly'&&now.online&&now.connection===scope.connection&&
 now.reportId===scope.reportId&&now.year===scope.year&&now.funding===scope.funding&&
 now.revision===scope.revision&&!now.dirty;

/** Opt-in preview only. The existing shell must supply its canonical loader,
 * synchronous validated workspace installer and ordinary unpaid edit opener.
 * This adapter does not own a save method or install projected state. */
export async function mountWeeklyReadonlyCandidate({
 root, enabled=false, readContext, readProjection, loadFullWorkspace,
 installFullWorkspace, openEditor, mayEdit, openExisting
}){
 const scope=readContext();
 if(!enabled||!scope?.connection||!scope.reportId||!Number.isInteger(scope.year)||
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
 const table=el('table');
 const head=el('thead'), cols=el('tr');
 for(const title of ['สัญญา','ผลงานสะสม (%)','ดำเนินการ']){const th=el('th',title);th.scope='col';cols.append(th);}
 head.append(cols);table.append(head);
 const body=el('tbody');table.append(body);
 const buttons=[];
 const handoff=createWeeklyEditHandoff({
  readContext:()=>active&&current()?readContext():null,
  loadFullWorkspace,
  installFullWorkspace:(data,ctx)=>active&&current()&&mayEdit(data,ctx.reportId,pendingProject)&&installFullWorkspace(data,ctx)===true,
  openEditor:args=>openEditor(args)
 });
 function dispose(){active=false;handoff.cancel();section.remove();}
 fallback.onclick=()=>{if(active&&current()){dispose();openExisting();}};
 for(const {id,project,entry} of dto.rows){
  const tr=el('tr'), action=el('td');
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
  tr.append(el('td',project.contract||project.title||id),el('td',entry.actual??'—'),action);
  body.append(tr);
 }
 section.append(status,fallback,table);root.replaceChildren(section);
 return {dispose};
}
