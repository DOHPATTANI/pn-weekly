const RAD=Math.PI/180,EARTH=6371008.8;
const fmt=n=>Number.isFinite(n)?n.toLocaleString('th-TH',{maximumFractionDigits:1}):'–';
const station=n=>Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function pastedPoint(value){
 const t=String(value).trim();
 const m=t.match(/^(?:https:\/\/(?:(?:www\.)?google\.[a-z.]+\/maps\/(?:[^?#]*?@|\?q=)))?(-?\d+(?:\.\d+)?)[, ]+(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?z(?:[/?#].*)?)?$/);
 const point=m&&[Number(m[2]),Number(m[1])];
 if(!valid(point)) throw Error('ใส่ละติจูด, ลองจิจูด หรือคัดลอกลิงก์พิกัดแบบเต็ม');
 return point;
}
export function rowAreaDraft(axis,row,shared={}){
 const {line,anchors}=axis;
 const provisional=axis.mode==='provisional-registry';
 if(!Array.isArray(line)||line.length<2||!line.every(valid)||!Array.isArray(anchors)||anchors.length<2)throw Error('ไม่มีแนวกึ่งกลางพร้อมหลัก กม. ที่ตรวจแล้ว');
 const origin=line[0],scale=[EARTH*RAD*Math.cos(origin[1]*RAD),EARTH*RAD];
 const project=p=>p.map((v,i)=>(v-origin[i])*scale[i]), unproject=p=>p.map((v,i)=>v/scale[i]+origin[i]);
 const points=line.map(project), cum=[0];
 for(let i=1;i<points.length;i++)cum.push(cum[i-1]+distance(points[i-1],points[i]));
 if(!anchors.every((a,i)=>Number.isSafeInteger(a.km)&&Number.isInteger(a.index)&&a.index>=0&&a.index<points.length&&(!i||(a.km>anchors[i-1].km&&cum[a.index]>cum[anchors[i-1].index]))))throw Error('หลัก กม. ยังไม่ผ่านการตรวจลำดับ');
 if(provisional&&(axis.direction!=='ascending'||anchors.length!==2||anchors[0].index!==0||anchors[1].index!==points.length-1))throw Error('แนวทะเบียนนี้ยังไม่พร้อมใช้เป็นร่างประมาณการ');
 if([row.start,row.end].some(value=>Number.isFinite(value)&&!Number.isInteger(value)))throw Error('ร่างพื้นที่บนแผนที่ยังไม่รองรับหลัก กม. แบบทศนิยม กรุณาดูหรือแก้ไขในตารางเขตทาง');
 if(!Number.isSafeInteger(row.start)||!Number.isSafeInteger(row.end)||row.start>=row.end||row.start<anchors[0].km||row.end>anchors.at(-1).km)throw Error('ช่วง กม. อยู่นอกหลักอ้างอิงที่ตรวจแล้ว');
 const along=km=>{
  const end=anchors.findIndex(a=>a.km>=km);
  if(anchors[end].km===km)return cum[anchors[end].index];
  const a=anchors[end-1],b=anchors[end];
  return cum[a.index]+(km-a.km)/(b.km-a.km)*(cum[b.index]-cum[a.index]);
 };
 const at=d=>{
  const i=cum.findIndex(x=>x>=d);
  if(cum[i]===d)return points[i];
  const ratio=(d-cum[i-1])/(cum[i]-cum[i-1]);
  return points[i].map((x,j)=>points[i-1][j]+(x-points[i-1][j])*ratio);
 };
 const from=along(row.start),to=along(row.end),defaults=[from,to].map(d=>unproject(at(d)));
 const endpoints=[shared[row.start]??defaults[0],shared[row.end]??defaults[1]].map(p=>p.slice());
 const pathFor=ends=>{
  if(!ends.every(valid)) throw Error('พิกัดร่างไม่ถูกต้อง');
  const path=[project(ends[0]),...points.filter((_,i)=>cum[i]>from&&cum[i]<to),project(ends[1])].filter((p,i,a)=>!i||distance(p,a[i-1])>0.02);
  if(path.length<2||distance(path[0],path.at(-1))<0.02)throw Error('ปลายทั้งสองจุดต้องไม่ซ้อนกัน');
  return path;
 };
 const measure=(ends,side)=>{
  const path=pathFor(ends);
  if(!['left','right','both'].includes(row.side))throw Error('ไม่พบข้อมูลฝั่งทาง');
  if(row.side!=='both'&&row.side!==side)return {status:'outside'};
  const width=row[side];
  if(width==null)return {status:'unknown'};
  if(!Number.isFinite(width)||width<0)throw Error('ความกว้างไม่ถูกต้อง');
  if(width===0)return {status:'estimate',width,area:0};
  if(!ends.every((p,i)=>distance(project(p),project(defaults[i]))<=0.25))return {status:'unverified',width};
  const length=path.slice(1).reduce((n,p,i)=>n+distance(p,path[i]),0);
  // Estimate strip area from calibrated length × recorded width, not an authoritative parcel polygon.
  return {status:'estimate',width,area:length*width};
 };
 return {endpoints,defaults,project,unproject,pathFor,measure};
}
export function createRowAreaPilot({getLedger,getAxis}){
 const sections=new Map(), saved=new Map(), ledgers=()=>getLedger();
 const signed=(rows,axis)=>JSON.stringify([axis,rows.map(({id,start,end,side,left,right,revision})=>[id,start,end,side,left,right,revision])]);
 function read(id){
  const row=ledgers().find(r=>r.id===id);
  if(!row)throw Error('ไม่พบรายการเขตทาง');
  const axis=getAxis(row.section), rows=ledgers().filter(r=>r.section===row.section);
  if(!axis)throw Error('ไม่มีแนวอ้างอิงที่ตรวจแล้ว');
  const shared=sections.get(row.section)??{revision:0,points:{}};
  const draft=rowAreaDraft(axis,row,shared.points);
  const snapshot=saved.get(id);
  const token=JSON.stringify([signed(rows,axis),shared.revision]);
  return {row,rows,draft,snapshot,token,shared,needsReview:!!snapshot&&(!same(snapshot.ledger,[row.start,row.end,row.side,row.left,row.right,row.revision,axis])||!same(snapshot.endpoints,draft.endpoints)),axis};
 }
 function preview(id,token,endpoints){
  const x=read(id);
  if(x.token!==token)throw Error('ข้อมูลเขตทางเปลี่ยน ต้องตรวจร่างใหม่');
  const results=Object.fromEntries(['left','right'].map(s=>[s,x.draft.measure(endpoints,s)]));
  const stations=[x.row.start,x.row.end].filter((_,i)=>!same(endpoints[i],x.draft.endpoints[i]));
  const affected=x.rows.filter(r=>r.id!==id&&stations.some(k=>r.start===k||r.end===k)).map(r=>r.id);
  return {results,affected};
 }
 function save(id,token,endpoints){
  const x=read(id);
  if(x.axis.mode==='provisional-registry')throw Error('ร่างประมาณการจากแนวทะเบียนยังไม่อนุญาตให้บันทึก');
  const next=preview(id,token,endpoints),points={...x.shared.points};
  [x.row.start,x.row.end].forEach((k,i)=>points[k]=endpoints[i].slice());
  const snapshot={endpoints:structuredClone(endpoints),results:next.results,ledger:[x.row.start,x.row.end,x.row.side,x.row.left,x.row.right,x.row.revision,structuredClone(x.axis)]};
  sections.set(x.row.section,{revision:x.shared.revision+1,points});
  saved.set(id,snapshot);
  return next;
 }
 return {read,preview,save};
}
export function openRowProvisionalPreview({getRows,getAxis,id,opener,readDraft,saveDraft}){
 const model=createRowAreaPilot({getLedger:getRows,getAxis});
 const record=model.read(id);
 if(record.axis.mode!=='provisional-registry')throw Error('ไม่พบแนวอ้างอิงชั่วคราว');
 const pilot={preview:model.preview};
 const provisional=true;
 let endpoints=structuredClone(record.draft.endpoints), preview=null, baseline=null, expected=null, busy=false, touched=false;
 const focused=document.activeElement, dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','row-area-title');
 dialog.style.cssText='width:min(45rem, calc(100% - 1.25rem));max-height:90vh;padding:1rem;box-sizing:border-box';
 dialog.innerHTML=`<h2 id="row-area-title">ร่างพื้นที่เขตทาง</h2>
 <p data-station></p><p data-axis-notice></p>
 <svg role="group" aria-label="จุดร่างแนวกึ่งกลาง" viewBox="0 0 320 110" style="width:100%;touch-action:none;background:#edf4f7">
 <polyline fill="none" stroke="#365776" stroke-width="3"/><circle data-point="0" cx="0" cy="0" r="11" fill="#105d66"/><circle data-point="1" cx="0" cy="0" r="11" fill="#703988"/>
 </svg>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(2,minmax(0,1fr))">
 <label>จุด A <input style="width:100%;box-sizing:border-box" data-coordinate="0" aria-label="พิกัดจุด A" placeholder="ละติจูด, ลองจิจูด"></label>
 <label>จุด B <input style="width:100%;box-sizing:border-box" data-coordinate="1" aria-label="พิกัดจุด B" placeholder="ละติจูด, ลองจิจูด"></label>
 </div>
 <p role="status"></p><p role="alert"></p>
 <div aria-label="เปรียบเทียบพื้นที่" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem">
 <section><h3>ซ้ายทาง</h3><p data-side="left"></p></section><section><h3>ขวาทาง</h3><p data-side="right"></p></section></div>
 <div data-row-area-footer role="group" aria-label="คำสั่งร่างเขตทาง" style="display:flex;justify-content:flex-end;gap:.4rem;flex-wrap:wrap"><button class="btn" data-cancel>ยกเลิก</button><button class="btn" data-preview>ดูตัวอย่าง</button><button class="btn primary" data-save disabled>ยังไม่เปิดบันทึกร่าง</button></div>`;
 const q=s=>dialog.querySelector(s),svg=q('svg'),alert=q('[role=alert]'),status=q('[role=status]'),save=q('[data-save]');
 q('[data-axis-notice]').textContent=provisional
  ? 'ร่างประมาณการเท่านั้น · ใช้แนวเส้นเดียวจากทะเบียน PN Weekly รุ่น '+record.axis.revision+' จุด A/B วางตามสัดส่วนระหว่างต้น–ปลาย ไม่ใช่ตำแหน่งหลัก กม. ที่รังวัด · ไม่ใช้เป็นแนวเขตตามกฎหมาย · บันทึกได้เฉพาะร่างพิกัดเมื่อฐานรองรับ'
  : 'ประมาณการพื้นที่จากแนวอ้างอิงและความกว้างในบัญชี ไม่ใช่ผลรังวัด';
 q('[data-station]').textContent='กม. '+station(record.row.start)+' – '+station(record.row.end)+' (ไม่เปลี่ยนในร่างนี้)';
 const [a,b]=record.draft.defaults.map(record.draft.project),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1,u=[dx/length,dy/length],v=[-u[1],u[0]],factor=240/length;
 const screen=p=>[40+factor*((p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]),55-factor*((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])];
 const unscreen=([x,y])=>record.draft.unproject([a[0]+(x-40)/factor*u[0]+(55-y)/factor*v[0],a[1]+(x-40)/factor*u[1]+(55-y)/factor*v[1]]);
 function paint(){
  q('polyline').setAttribute('points',record.draft.pathFor(endpoints).map(p=>screen(p).join(',')).join(' '));
  endpoints.forEach((p,i)=>{const [x,y]=screen(record.draft.project(p));const el=q('[data-point="'+i+'"]');el.setAttribute('cx',x);el.setAttribute('cy',y);});
 }
 function inputs(){
  endpoints.forEach((p,i)=>q('[data-coordinate="'+i+'"]').value=[p[1],p[0]].map(n=>Number(n.toFixed(8))).join(', '));
 }
 const description=n=>!n?'ยังไม่มีร่างที่บันทึก':n.status==='outside'?'ไม่ครอบคลุมฝั่งนี้':n.status==='unknown'?'ไม่ทราบความกว้าง':n.status==='unverified'?'พิกัดร่างยังไม่ยืนยัน ไม่คำนวณพื้นที่':fmt(n.width)+' ม. · ประมาณ '+fmt(n.area)+' ตร.ม.';
 function compare(){
  for(const side of ['left','right']) q('[data-side="'+side+'"]').textContent='เดิม: '+description(baseline?.results[side])+' | ร่าง: '+(preview?description(preview.results[side]):'รอดูตัวอย่าง');
 }
 function clear(){
  touched=true;preview=null;save.disabled=true; compare();
  status.textContent=record.needsReview?'ข้อมูลเดิมเปลี่ยน ต้องตรวจใหม่ พื้นที่เดิมไม่ถูกแทนที่':'เปลี่ยนได้เฉพาะร่าง';
 }
 function prepare(){
  alert.textContent='';
  try{
   if([...dialog.querySelectorAll('[data-coordinate]')].some(el=>el.dataset.changed)){
    endpoints=endpoints.map((p,i)=>{const el=q('[data-coordinate="'+i+'"]');return el.dataset.changed?pastedPoint(el.value):p;});
   }
   touched=true;preview=pilot.preview(id,record.token,endpoints);paint();compare();save.disabled=!expected||!saveDraft;
   status.textContent=(expected?'พร้อมบันทึกเฉพาะร่างพิกัด':'ดูร่างประมาณการเท่านั้น ฐานยังไม่เปิดบันทึกร่าง')+(preview.affected.length?' · จุดร่วมเกี่ยวข้อง '+preview.affected.length+' รายการ แต่จะไม่แก้แถวข้างเคียง':'');
  }catch(e){clear();alert.textContent=e.message;}
 }
 let index=null,oldPoint=null;
 svg.onpointerdown=e=>{if(busy||!e.target.hasAttribute('data-point'))return;index=Number(e.target.dataset.point);oldPoint=endpoints[index];svg.setPointerCapture(e.pointerId);};
 svg.onpointermove=e=>{
  if(index==null)return;
  const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
  const p=pt.matrixTransform(svg.getScreenCTM().inverse());
  const next=unscreen([Math.min(309,Math.max(11,p.x)),Math.min(99,Math.max(11,p.y))]);
  if(!valid(next))return;
  const before=endpoints[index];endpoints[index]=next;
  try{paint();}catch{endpoints[index]=before;return;}
  q('[data-coordinate="'+index+'"]').value=[next[1],next[0]].join(', ');
  delete q('[data-coordinate="'+index+'"]').dataset.changed;
  clear();
 };
 svg.onpointerup=()=>{index=null;oldPoint=null;};
 svg.onpointercancel=()=>{if(index!=null){endpoints[index]=oldPoint;inputs();paint();clear();}index=null;oldPoint=null;};
 for(const el of dialog.querySelectorAll('[data-coordinate]'))el.oninput=()=>{el.dataset.changed='1';clear();};
 const cancel=q('[data-cancel]'),previewButton=q('[data-preview]');
 const controls=[cancel,previewButton,...dialog.querySelectorAll('[data-coordinate]')];
 const setBusy=value=>{busy=value;dialog.toggleAttribute('aria-busy',value);controls.forEach(el=>el.disabled=value);save.disabled=value||!preview||!expected||!saveDraft;};
 const basisMatches=(proof)=>{
  const b=proof?.expected?.basis,r=record.row;
  return proof?.supportsRowEndpointDraftV1===true&&proof.status==='ready'&&
    Number.isSafeInteger(proof.expected?.draftRevision)&&proof.expected.draftRevision>=0&&
    b?.sectionId===r.section&&b.sourceSystem==='doh_roadnet'&&b.sourceGeometryRevision===record.axis.revision&&
    b.kmStartM===r.start&&b.kmEndM===r.end&&b.side===r.side&&b.leftWidthM===r.left&&b.rightWidthM===r.right;
 };
 async function restore(){
  if(!readDraft||!saveDraft)return;
  try{
   const proof=await readDraft();
   if(!dialog.open||!basisMatches(proof))return;
   expected=proof.expected;save.textContent='บันทึกร่าง';save.disabled=!preview;
   if(proof.draft?.status==='needs-review'){status.textContent='ข้อมูลบัญชีเปลี่ยน ร่างเก่ายังไม่ถูกนำมาใช้ กรุณาตรวจร่างใหม่';return;}
   if(proof.draft?.status!=='provisional'||!Array.isArray(proof.draft.coordinates)||proof.draft.coordinates.length!==2||!proof.draft.coordinates.every(valid))return;
   baseline=pilot.preview(id,record.token,proof.draft.coordinates);
   if(!touched){endpoints=structuredClone(proof.draft.coordinates);inputs();paint();status.textContent='เปิดร่างพิกัดที่บันทึกไว้ ไม่ใช่ผลรังวัด';}
   compare();
  }catch{ /* Unsupported or stale readers leave this view safely preview-only. */ }
 }
 previewButton.onclick=()=>{if(!busy)prepare();};
 cancel.onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 save.onclick=async()=>{
  if(busy||!expected||!preview||!saveDraft||!readDraft)return;
  const proposed=structuredClone(endpoints),proof=expected;
  alert.textContent='';status.textContent='กำลังบันทึกร่างพิกัด…';setBusy(true);
  try{
   pilot.preview(id,record.token,proposed);
   const receipt=await saveDraft(proof,proposed),rev=receipt?.expected?.draftRevision;
   if(!basisMatches(receipt)||![proof.draftRevision,proof.draftRevision+1].includes(rev))throw Error('ยังไม่ได้รับการยืนยันร่าง');
   const reopened=await readDraft();
   if(!basisMatches(reopened)||reopened.expected.draftRevision!==rev||reopened.draft?.status!=='provisional'||
      reopened.draft.revision!==rev||!same(reopened.draft.coordinates,proposed))throw Error('ยังตรวจยืนยันร่างไม่ได้');
   expected=reopened.expected;baseline=preview;compare();status.textContent='บันทึกร่างและตรวจยืนยันแล้ว ไม่ได้แก้ทะเบียนหรือพื้นที่จริง';
  }catch{
   expected=null;save.textContent='เปิดร่างใหม่ก่อนบันทึก';status.textContent='';
   alert.textContent='ยังยืนยันการบันทึกร่างไม่ได้ หรือข้อมูลเปลี่ยน กรุณาเปิดใหม่ก่อนลองอีกครั้ง';
  }finally{if(dialog.open)setBusy(false);}
 };
 dialog.addEventListener('close',()=>{dialog.remove();(opener??focused)?.focus();},{once:true});
 inputs();paint();clear();touched=false;document.body.append(dialog);dialog.showModal();void restore();
}
