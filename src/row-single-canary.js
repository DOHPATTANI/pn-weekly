import {clipHighwayReference,mountHighwayRowDraftMap} from './roadnet.js';
const RAD=Math.PI/180,EARTH=6371008.8;
const fmt=n=>Number.isFinite(n)?n.toLocaleString('th-TH',{maximumFractionDigits:1}):'–';
const station=n=>Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const roundedPath=points=>points.map(p=>p.map(n=>+n.toFixed(8)));
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function pastedPoint(value){
 const t=String(value).trim();
 const m=t.match(/^(?:https:\/\/(?:(?:www\.)?google\.[a-z.]+\/maps\/(?:[^?#]*?@|\?q=)))?(-?\d+(?:\.\d+)?)[, ]+(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?z(?:[/?#].*)?)?$/);
 const point=m&&[Number(m[2]),Number(m[1])];
 if(!valid(point)) throw Error('ใส่ละติจูด, ลองจิจูด หรือคัดลอกลิงก์พิกัดแบบเต็ม');
 return point;
}
// Server verifies every witness and connecting edge; this UI check only gives immediate feedback.
export function rowWidthWitness(nominal,path,limits){
 const scaleY=EARTH*RAD,scaleX=scaleY*Math.cos(nominal[0][1]*RAD),segments=[],exact=new Map();
 const box=Math.max(limits.left,limits.right),wireEpsilon=.002; // 8 decimal degree wire precision, not a movement allowance.
 let distanceAlong=0;
 for(let i=0;i<nominal.length-1;i++){
  const a=nominal[i],b=nominal[i+1],dx=(b[0]-a[0])*scaleX,dy=(b[1]-a[1])*scaleY,length=Math.hypot(dx,dy);
  if(length<=wireEpsilon)return null;
  segments.push({a,dx,dy,length,start:distanceAlong,
   minX:Math.min(a[0],b[0])-box/scaleX,maxX:Math.max(a[0],b[0])+box/scaleX,
   minY:Math.min(a[1],b[1])-box/scaleY,maxY:Math.max(a[1],b[1])+box/scaleY});
  distanceAlong+=length;
  if(!exact.has(b.join(',')))exact.set(b.join(','),[]);
  exact.get(b.join(',')).push(i);
 }
 let prior=-Infinity,from=0;
 const witness=[],moved=[];
 for(let index=0;index<path.length;index++){
  const p=path[index],last=index===path.length-1,fixed=index===0?0:last?segments.length-1:null;
  const evaluate=i=>{
   const seg=segments[i],x=(p[0]-seg.a[0])*scaleX,y=(p[1]-seg.a[1])*scaleY;
   const along=(x*seg.dx+y*seg.dy)/seg.length,lateral=(seg.dx*y-seg.dy*x)/seg.length;
   const limit=lateral>=0?limits.left:limits.right;
   // Only forgive round-off in station; do not widen the user's side-width envelope.
   if(along < -wireEpsilon||along>seg.length+wireEpsilon||
      (fixed!==null&&Math.abs(along-(last?seg.length:0))>wireEpsilon))return null;
   const t=fixed!==null?(last?1:0):Math.max(0,Math.min(1,along/seg.length));
   const onAxis=[+(seg.a[0]+seg.dx/scaleX*t).toFixed(8),+(seg.a[1]+seg.dy/scaleY*t).toFixed(8)];
   if((limit===0&&!same(p,onAxis))||(Math.abs(lateral)>wireEpsilon&&Math.abs(lateral)>limit))return null;
   const meter=seg.start+t*seg.length;
   return meter>prior+wireEpsilon?{i,t,meter,lateral:Math.abs(lateral)}:null;
  };
  let best=fixed===null?null:evaluate(fixed);
  if(fixed===null){
   const known=exact.get(p.join(','));
   const candidates=known??segments.keys();
   for(const i of candidates){
    if(i<from)continue;
    const seg=segments[i];
    if(p[0]<seg.minX||p[0]>seg.maxX||p[1]<seg.minY||p[1]>seg.maxY)continue;
    const candidate=evaluate(i);
    if(candidate&&(!best||candidate.lateral<best.lateral))best=candidate;
   }
  }
  if(!best)return null;
  from=best.i;prior=best.meter;witness.push([best.i,+best.t.toFixed(10)]);moved.push(best.lateral>wireEpsilon);
 }
 return {witness,changedEdges:moved.slice(1).reduce((n,v,i)=>n+Number(v||moved[i]),0)};
}
export function rowVerifiedWidthChoice(basis,row){
 if(basis?.status!=='available'||!Array.isArray(basis.intervals))return {state:basis?.status==='scope-too-large'?'scope-too-large':basis?.status==='ambiguous'?'conflict':'unverified'};
 const matches=basis.intervals.filter(p=>p?.kmStartM===row.start&&p.kmEndM===row.end&&(p.side===row.side||p.side==='both'));
 const overlapping=basis.intervals.filter(p=>p&&p.kmStartM<row.end&&row.start<p.kmEndM&&
   (row.side==='both'||p.side===row.side||p.side==='both'));
 if(overlapping.length>1)return {state:'conflict'};
 if(matches.length!==1||overlapping.length!==1)return {state:'disjoint'};
 const proof=matches[0];
 return typeof proof.id==='string'&&proof.id.length?{state:'verified',proof}:{state:'unverified'};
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
 const nominal=()=>roundedPath([defaults[0],...line.filter((_,i)=>cum[i]>from&&cum[i]<to),defaults[1]]);
 return {endpoints,defaults,project,unproject,pathFor,measure,nominal};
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
export function openRowProvisionalPreview({getRows,getAxis,id,opener,mapApiKey,desktopNative=false,readRecord,saveRecord,sectionOnly=false,onSaved,onVerifyReference}){
 const model=createRowAreaPilot({getLedger:getRows,getAxis});
 let record=model.read(id);
 if(record.axis.mode!=='provisional-registry')throw Error('ไม่พบแนวอ้างอิงชั่วคราว');
 const published=record.row;
 const stationStart=record.axis.anchors[0].km,stationEnd=record.axis.anchors.at(-1).km;
 const provisional=true;
 let key=sectionOnly?null:id, recordedWidths=null, verifiedBasis=null, legalReference='', mode='road', draftLine=null, history=[], future=[], confirming=false, endpoints=structuredClone(record.draft.endpoints), preview=null, baseline=null, expected=null, busy=false, touched=false;
 const focused=document.activeElement, dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','row-area-title');
 dialog.style.cssText='width:min(45rem, calc(100% - 1.25rem));max-height:90vh;padding:1rem;box-sizing:border-box';
 dialog.innerHTML=`<h2 id="row-area-title">${sectionOnly?'เพิ่มช่วงเขตทาง':'จัดการแผนที่เขตทาง'}</h2>
 <p data-station></p><p data-axis-notice></p>
 <fieldset data-row-ledger-fields style="margin:.6rem 0"><legend>ข้อมูลที่จะบันทึกลงบัญชีเขตทาง</legend>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(2,minmax(0,1fr))">
 <label>กม.ต้น <input data-row-form="start" inputmode="decimal" required></label>
 <label>กม.ปลาย <input data-row-form="end" inputmode="decimal" required></label>
 <label>ฝั่งทาง <select data-row-form="side"><option value="both">ทั้งสองฝั่ง</option><option value="left">ซ้ายทาง</option><option value="right">ขวาทาง</option></select></label>
 <label>เอกสารอ้างอิง <input data-row-form="legal" maxlength="1000"></label>
 <label>ความกว้างซ้าย (ม.) <input data-row-form="left" type="number" min="0" max="10000" step=".01"></label>
 <label>ความกว้างขวา (ม.) <input data-row-form="right" type="number" min="0" max="10000" step=".01"></label>
 </div>
 <button type="button" class="btn" data-row-apply-stations>โหลดแนวตามช่วง กม.</button>
 </fieldset>
 <div data-row-basemap aria-label="แผนที่ถนนและแนวอ้างอิงเดิม" style="position:relative;width:100%;height:clamp(240px,42vh,390px)" hidden></div>
 <p data-row-map-status role="status" aria-live="polite"></p>
 <div data-row-map-tools style="display:flex;gap:.4rem;flex-wrap:wrap;margin:.4rem 0" hidden>
 <button type="button" class="btn" data-row-fit="draft">ซูมช่วง A–B</button><button type="button" class="btn" data-row-fit="full">ดูแนวเดิมทั้งตอน</button></div>
 <svg role="group" aria-label="จุดร่างแนวกึ่งกลาง" viewBox="0 0 320 110" style="width:100%;touch-action:none;background:#edf4f7">
 <polyline fill="none" stroke="#365776" stroke-width="3"/><circle data-point="0" cx="0" cy="0" r="11" fill="#105d66"/><circle data-point="1" cx="0" cy="0" r="11" fill="#703988"/>
 </svg>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(2,minmax(0,1fr))">
 <label>จุด A <input style="width:100%;box-sizing:border-box" data-coordinate="0" aria-label="พิกัดจุด A" placeholder="ละติจูด, ลองจิจูด"></label>
 <label>จุด B <input style="width:100%;box-sizing:border-box" data-coordinate="1" aria-label="พิกัดจุด B" placeholder="ละติจูด, ลองจิจูด"></label>
 </div>
 <fieldset style="margin:.6rem 0"><legend>เครื่องมือปรับแนวเขตทาง (ไม่แก้แนวทะเบียน)</legend>
 <label><input type="radio" name="row-mode" value="road" checked> ตามแนวทะเบียน</label>
 <label><input type="radio" name="row-mode" value="free"> วาด/แก้ไขอิสระ</label>
 <p>โหมดตามแนวทะเบียนใช้เส้นของตอนนี้ ไม่ใช่ระบบนำทาง</p>
 <div data-row-free hidden>
 <label>ลำดับจุดภายใน <input type="number" min="2" step="1" value="2" data-row-vertex></label>
 <label>พิกัดจุดดัด <input data-row-bend placeholder="ละติจูด, ลองจิจูด หรือใช้จุดกึ่งกลางแผนที่"></label>
 <button type="button" class="btn" data-row-edit="insert">เพิ่มก่อนจุดที่เลือก</button>
 <button type="button" class="btn" data-row-edit="move">ย้ายจุด</button>
 <button type="button" class="btn" data-row-edit="remove">ลบจุด</button>
 <label>ลำดับสุดท้ายที่จะตัด <input type="number" min="2" step="1" data-row-cut-end placeholder="ถ้าเว้นว่าง ให้ตัดเฉพาะจุดที่เลือก"></label>
 <button type="button" class="btn" data-row-edit="cut">ตัดช่วงจุดดัด</button>
 <button type="button" class="btn" data-row-edit="undo">ย้อนการแก้แนว</button>
 <button type="button" class="btn" data-row-edit="redo">ทำการแก้แนวซ้ำ</button>
 </div>
 </fieldset>
 ${sectionOnly?'<p>หากยังไม่มีข้อมูลความกว้างเขตทาง กรุณากรอกจากข้อมูลจริงก่อนบันทึก</p>':''}
 <p data-row-width-status></p>
 <details data-row-width-help hidden><summary>วิธีตรวจหลักฐานความกว้าง</summary>
 <p>ใช้บัญชีเขตทางหรือไฟล์ที่ตรวจยืนยันแล้ว ให้ตรงตอนควบคุม ช่วง กม. ต้น–ปลาย และฝั่งทางที่กำลังแก้ ต้องเหลือหลักฐานที่ตรงเพียงชุดเดียว</p>
 <p>การพิมพ์ตัวเลขในฟอร์มเป็นข้อมูลบัญชี ไม่ได้ยืนยันหลักฐาน หากยังไม่มีชุดที่ตรง ให้บันทึกตามแนวทะเบียนได้โดยไม่ขยับแนว หรือนำหลักฐานให้ตรวจแยก แล้วกดตรวจหลักฐานล่าสุด</p></details>
 <button type="button" class="btn" data-row-refresh-width hidden>ตรวจหลักฐานล่าสุด</button>
 <p role="status"></p><p role="alert"></p><button type="button" class="btn" data-row-verify-reference hidden>ตรวจแนวอ้างอิงของตอนนี้</button>
 <div aria-label="เปรียบเทียบพื้นที่" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem">
 <section><h3>ซ้ายทาง</h3><p data-side="left"></p></section><section><h3>ขวาทาง</h3><p data-side="right"></p></section></div>
 <div data-row-area-footer role="group" aria-label="คำสั่งร่างเขตทาง" style="display:flex;justify-content:flex-end;gap:.4rem;flex-wrap:wrap"><button class="btn" data-cancel>ยกเลิก</button><button class="btn" data-preview>ดูตัวอย่าง</button><button class="btn primary" data-save disabled>ยังไม่เปิดบันทึกบัญชี</button><button class="btn primary" data-confirm-save hidden>ยืนยันบันทึกบัญชีเขตทาง</button></div>`;
 const q=s=>dialog.querySelector(s),svg=q('svg'),alert=q('[role=alert]'),status=q('p[role=status]:not([data-row-map-status])'),save=q('[data-save]');
 q('[data-axis-notice]').textContent=provisional
  ? 'ร่างประมาณการเท่านั้น · ใช้แนวเส้นเดียวจากทะเบียน PN Weekly รุ่น '+record.axis.revision+' จุด A/B วางตามสัดส่วนระหว่างต้น–ปลาย ไม่ใช่ตำแหน่งหลัก กม. ที่รังวัด · ไม่ใช้เป็นแนวเขตตามกฎหมาย · เมื่อยืนยันจะบันทึกเส้นและข้อมูลช่วงในบัญชีเขตทาง ไม่แก้แนวทะเบียน'
  : 'ประมาณการพื้นที่จากแนวอ้างอิงและความกว้างในบัญชี ไม่ใช่ผลรังวัด';
 const formField=k=>q('[data-row-form="'+k+'"]');
 function fillLedger(row){
  for(const k of ['start','end','side','left','right'])formField(k).value=(k==='start'||k==='end'?station(row[k]):row[k])??'';
  formField('legal').value=legalReference;
  q('[data-station]').textContent='ตอนควบคุม กม. '+station(stationStart)+' – '+station(stationEnd)+' · แนวทะเบียนไม่ถูกแก้';
 }
 fillLedger(record.row);
 const readKm=value=>{
  const match=value.trim().match(/^(\d+)\+(\d{1,3})$/);
  return match?Number(match[1])*1000+Number(match[2]):/^\d+$/.test(value.trim())?Number(value):NaN;
 };
 function ledgerValues(){
  const start=readKm(formField('start').value),end=readKm(formField('end').value),side=formField('side').value;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<stationStart||end>stationEnd||start>=end)throw Error('ระบุช่วง กม. ต้น–ปลายภายในตอนควบคุม');
  const w=k=>formField(k).value.trim()===''?null:Number(formField(k).value);
  const left=side==='right'?null:w('left'),right=side==='left'?null:w('right');
  for(const n of [left,right])if(n!==null&&(!Number.isFinite(n)||n<0||n>10000||Math.abs(n*100-Math.round(n*100))>1e-6))throw Error('ความกว้างต้องเป็นตัวเลข 0–10,000 เมตร ไม่เกิน 2 ตำแหน่ง');
  return {...record.row,start,end,side,left,right};
 }
 function installLedger(next,{resetGeometry=false}={}){
  const changed=next.start!==record.row.start||next.end!==record.row.end;
  record={...record,row:next,draft:rowAreaDraft(record.axis,next)};
  if(changed||resetGeometry){draftLine=null;history=[];future=[];endpoints=structuredClone(record.draft.defaults);inputs();paint();basemap?.sync();}
  return changed;
 }
 function changeSideFields(){
  formField('left').disabled=busy||formField('side').value==='right';
  formField('right').disabled=busy||formField('side').value==='left';
 }
 let basemap;
 const axes=()=>{const [a,b]=record.draft.defaults.map(record.draft.project),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1,u=[dx/length,dy/length];return {a,u,v:[-u[1],u[0]],factor:240/length};};
 const screen=p=>{const {a,u,v,factor}=axes();return [40+factor*((p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]),55-factor*((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])];};
 const unscreen=([x,y])=>{const {a,u,v,factor}=axes();return record.draft.unproject([a[0]+(x-40)/factor*u[0]+(55-y)/factor*v[0],a[1]+(x-40)/factor*u[1]+(55-y)/factor*v[1]]);};
 function paint(){
  q('polyline').setAttribute('points',activeLine().map(record.draft.project).map(p=>screen(p).join(',')).join(' '));
  endpoints.forEach((p,i)=>{const [x,y]=screen(record.draft.project(p));const el=q('[data-point="'+i+'"]');el.setAttribute('cx',x);el.setAttribute('cy',y);});
 }
 function inputs(){
  endpoints.forEach((p,i)=>q('[data-coordinate="'+i+'"]').value=[p[1],p[0]].map(n=>Number(n.toFixed(8))).join(', '));
 }
 const confirm=q('[data-confirm-save]'),verifyRef=q('[data-row-verify-reference]');
 verifyRef.onclick=()=>{if(!busy&&onVerifyReference){dialog.close();setTimeout(onVerifyReference,0);}};
 const beyond=message=>{
  alert.textContent=message||'แนวที่แก้เกินกรอบความกว้างจริง หรือออกนอกช่วง กม. กรุณาตรวจและยืนยันแนวอ้างอิงของตอนนี้ก่อนบันทึก';
  verifyRef.hidden=!onVerifyReference;
 };
 const widthHelp=q('[data-row-width-help]'),widthRefresh=q('[data-row-refresh-width]'),widthStatus=q('[data-row-width-status]');
 const widthNotice={
  unverified:'ยังไม่มีหลักฐานความกว้างที่ยืนยันสำหรับปรับแนว ใช้แนวทะเบียนบันทึกได้',
  disjoint:'ไม่พบหลักฐานความกว้างที่ตรงช่วง กม. และฝั่งที่เลือก แนวที่ขยับยังบันทึกไม่ได้',
  conflict:'หลักฐานความกว้างทับซ้อนกัน ต้องตรวจให้เหลือหลักฐานที่ใช้ได้เพียงชุดเดียวก่อนปรับแนว',
  'scope-too-large':'ยังคัดหลักฐานของตอนนี้ไม่ได้ครบ ต้องตรวจชุดหลักฐานก่อนปรับแนว'
 };
 function showWidth(row){
  const match=rowVerifiedWidthChoice(verifiedBasis,row),p=match.proof;
  widthStatus.textContent=p?'หลักฐานความกว้างตรงช่วง กม. และฝั่งที่เลือก · ซ้าย '+fmt(p.leftWidthM)+' ม. / ขวา '+fmt(p.rightWidthM)+' ม.':
   expected?widthNotice[match.state]:'ยังไม่ได้ยืนยันหลักฐานความกว้างจากระบบ';
  widthHelp.hidden=Boolean(p);
  widthRefresh.hidden=Boolean(p)||!readRecord;
  return match;
 }
 widthRefresh.onclick=async()=>{
  if(busy||!readRecord)return;
  setBusy(true);
  try{
   const proof=await readRecord(key);if(!dialog.open)return;
   touched=true;clear();
   if(basisMatches(proof)){applyProof(proof);status.textContent='ตรวจข้อมูลล่าสุดแล้ว กรุณาดูตัวอย่างใหม่';}
   else{expected=null;verifiedBasis=null;showWidth(record.row);status.textContent='ยังเปิดข้อมูลอ้างอิงล่าสุดไม่ได้ ระบบไม่ได้บันทึก';}
  }
  catch{status.textContent='ยังอ่านหลักฐานล่าสุดไม่ได้ ระบบไม่ได้บันทึก';}
  finally{if(dialog.open)setBusy(false);}
 };
 const boundsFor=(row,verified)=>{
  const side=(r,k)=>r&&(r.side==='both'||r.side===k)&&Number.isFinite(r[k])?r[k]:0;
  const limits={side:verified.side,left:verified.leftWidthM,right:verified.rightWidthM};
  return Object.fromEntries(['left','right'].map(k=>[k,key?Math.min(side(row,k),side(recordedWidths,k),side(limits,k)):Math.min(side(row,k),side(limits,k))]));
 };
 function resetConfirm(){confirming=false;confirm.hidden=true;save.hidden=false;}
 const widthComplete=r=>(r.side==='right'||r.left!==null)&&(r.side==='left'||r.right!==null)&&((r.left??0)>0||(r.right??0)>0);
 const canSave=()=>!!(expected&&saveRecord&&preview?.payload);
 const description=n=>!n?'ยังไม่มีร่างที่บันทึก':n.status==='outside'?'ไม่ครอบคลุมฝั่งนี้':n.status==='unknown'?'ไม่ทราบความกว้าง':n.status==='unverified'?'พิกัดร่างยังไม่ยืนยัน ไม่คำนวณพื้นที่':fmt(n.width)+' ม. · ประมาณ '+fmt(n.area)+' ตร.ม.';
 function compare(){
  for(const side of ['left','right']) q('[data-side="'+side+'"]').textContent='เดิม: '+description(baseline?.results[side])+' | ร่าง: '+(preview?description(preview.results[side]):'รอดูตัวอย่าง');
 }
 function clear(){
  resetConfirm();verifyRef.hidden=true;touched=true;preview=null;save.disabled=true; compare();
  status.textContent=record.needsReview?'ข้อมูลเดิมเปลี่ยน ต้องตรวจใหม่ พื้นที่เดิมไม่ถูกแทนที่':'เปลี่ยนได้เฉพาะร่าง';
 }
 const originalLine=()=>same(endpoints,record.draft.defaults)?record.draft.nominal():record.draft.pathFor(endpoints).map(record.draft.unproject);
 const activeLine=()=>draftLine?[endpoints[0],...draftLine.slice(1,-1),endpoints[1]]:originalLine();
 const selectedVertex=()=>Number(q('[data-row-vertex]').value)-1;
 function updateLine(next){
  if(next.length<2||next.length>20000||!next.every(valid)||next.some((p,i)=>i&&same(p,next[i-1])))throw Error('แนวร่างต้องมีอย่างน้อยสองจุดที่ไม่ซ้ำกัน');
  history.push({line:structuredClone(draftLine),points:structuredClone(endpoints)});if(history.length>30)history.shift();future=[];
  draftLine=next;endpoints=[next[0],next.at(-1)];inputs();clear();paint();basemap?.sync();
 }
 function showMode(next){
  mode=next;q('[data-row-free]').hidden=mode!=='free';draftLine=null;history=[];future=[];clear();basemap?.sync();
 }
 for(const setting of dialog.querySelectorAll('[name=row-mode]'))setting.onchange=()=>showMode(setting.value);
 for(const b of dialog.querySelectorAll('[data-row-edit]'))b.onclick=()=>{
  alert.textContent='';
  try{
   if(b.dataset.rowEdit==='undo'||b.dataset.rowEdit==='redo'){
    const undo=b.dataset.rowEdit==='undo',from=undo?history:future,to=undo?future:history;
    const prev=from.pop();if(!prev)return;
    to.push({line:structuredClone(draftLine),points:structuredClone(endpoints)});
    draftLine=prev.line;endpoints=prev.points;inputs();clear();paint();basemap?.sync();return;
   }
   const pts=activeLine().map(p=>p.slice()),i=selectedVertex(),op=b.dataset.rowEdit;
   if(!Number.isInteger(i)||i<1||i>=pts.length-(op==='insert'?0:1))throw Error('เลือกลำดับภายในแนวร่าง ห้ามลบจุดต้นหรือจุดปลาย');
   if(op==='remove')pts.splice(i,1);
   else if(op==='cut'){
    const value=q('[data-row-cut-end]').value.trim(),end=value?Number(value)-1:i;
    if(!Number.isInteger(end)||end<i||end>=pts.length-1)throw Error('ช่วงที่ตัดต้องอยู่ภายในแนว และไม่รวมจุด A หรือ B');
    pts.splice(i,end-i+1);
   }
   else{
    const value=q('[data-row-bend]').value.trim(),point=value?pastedPoint(value):basemap?.center?.();
    if(!point)throw Error('ระบุพิกัดจุดดัด หรือเลื่อนจุดกึ่งกลางแผนที่ถนน');
    pts.splice(i,op==='move'?1:0,point);
   }
   updateLine(pts);
  }catch(e){alert.textContent=e.message;}
 };
 q('[data-row-vertex]').oninput=()=>basemap?.sync();
 for(const input of dialog.querySelectorAll('[data-row-form]'))input.oninput=()=>{
  changeSideFields();clear();
  try{showWidth(ledgerValues());}catch{widthStatus.textContent='กรอกช่วง กม. และเลือกฝั่งก่อนตรวจหลักฐานความกว้าง';}
 };
 q('[data-row-apply-stations]').onclick=()=>{
  try{const next=ledgerValues();installLedger(next,{resetGeometry:true});clear();showWidth(next);alert.textContent='';}
  catch(e){alert.textContent=e.message;}
 };
 const mapRequiredMessage='แผนที่ถนนยังไม่พร้อม ระบบยังไม่ได้บันทึกแนวที่แก้ เมื่อแผนที่พร้อมให้ดูตัวอย่างใหม่';
 const certifyManual=manual=>{
  if(!manual||(desktopNative&&basemap?.certifySpatial?.()))return true;
  clear();alert.textContent=mapRequiredMessage;return false;
 };
 function prepare(){
  alert.textContent='';verifyRef.hidden=true;
  try{
   if(installLedger(ledgerValues())){clear();status.textContent='โหลดแนวตามช่วง กม. ใหม่แล้ว ตรวจจุด A/B และกดดูตัวอย่างอีกครั้ง';return;}
   if([...dialog.querySelectorAll('[data-coordinate]')].some(el=>el.dataset.changed)){
    endpoints=endpoints.map((p,i)=>{const el=q('[data-coordinate="'+i+'"]');return el.dataset.changed?pastedPoint(el.value):p;});
   }
   if(mode==='road'&&!same(endpoints,record.draft.defaults)){
    const clipped=clipHighwayReference({type:'LineString',coordinates:record.axis.line},...endpoints);
    if(!clipped)throw Error('ตามแนวถนนไม่ได้: เลื่อน A/B ให้ชิดแนวทะเบียน หรือเลือกวาด/แก้ไขอิสระ');
    draftLine=clipped;endpoints=[clipped[0],clipped.at(-1)];inputs();
   }
   if(mode==='free'&&draftLine){draftLine=[endpoints[0],...draftLine.slice(1,-1),endpoints[1]];}
   const results=Object.fromEntries(['left','right'].map(side=>[side,record.draft.measure(endpoints,side)]));
   const affected=getRows().filter(r=>r.id!==id&&[record.row.start,record.row.end].some((km,i)=>
    (km===r.start||km===r.end)&&!same(endpoints[i],record.draft.defaults[i])));
   resetConfirm();touched=true;preview={results,affected};
   const r=record.row, path=roundedPath(activeLine()),nominal=record.draft.nominal();
   if(path.length<2||path.length>20000||!path.every(valid)||path.some((p,i)=>i&&same(p,path[i-1])))throw Error('แนวเขตทางไม่สมบูรณ์');
   const edited=!same(path,nominal);
   if(!certifyManual(edited))return;
   const match=showWidth(r), manual=edited&&match.proof?rowWidthWitness(nominal,path,boundsFor(r,match.proof)):null;
   if(edited)for(const side of ['left','right']){
    const item=results[side];if(item?.width>0)results[side]={status:'unverified',width:item.width};
   }
   if(!widthComplete(r))alert.textContent='ยังไม่มีข้อมูลความกว้างเขตทางครบตามฝั่ง กรุณากรอกค่าจริงก่อนบันทึก';
   else if(edited&&!match.proof)alert.textContent=widthNotice[match.state];
   else if(edited&&((r.left??0)>(match.proof.leftWidthM??0)||(r.right??0)>(match.proof.rightWidthM??0)))
    beyond('ความกว้างจริงที่กรอกเกินกรอบหลักฐานที่ยืนยัน หากต้องแก้ตัวเลขบัญชีอย่างเดียว ให้คืนแนวทะเบียนและตรวจตัวอย่างใหม่');
   else if(edited&&!manual)beyond();
   else if(manual?.changedEdges>512)alert.textContent='แนวนี้เปลี่ยนมากเกินกว่าจะตรวจในครั้งเดียว (เกิน 512 ช่วงเส้นที่แก้) กรุณาลดจำนวนจุดที่เลื่อนแล้วตรวจใหม่ ระบบยังไม่ได้บันทึก';
   else {preview.widthBasisId=manual?match.proof.id:null;preview.payload={km_start_m:r.start,km_end_m:r.end,side:r.side,row_width_left_m:r.left,row_width_right_m:r.right,
     legal_reference:formField('legal').value.trim(),geometry:{type:'LineString',coordinates:path},...(manual?{path_witness:manual.witness}:{})};}
   paint();basemap?.sync();compare();save.disabled=!canSave();
   status.textContent=(canSave()?(edited?'พร้อมส่งแนวที่ปรับให้ระบบตรวจกรอบอีกครั้ง':'พร้อมยืนยันบันทึกบัญชีเขตทาง'):expected?'ตรวจตัวอย่างแล้ว ยังบันทึกไม่ได้':'ดูตัวอย่างได้ แต่ฐานยังไม่เปิดบันทึกจากแผนที่')+
    (affected.length?' · จุดร่วมเกี่ยวข้อง '+affected.length+' รายการ แต่จะไม่แก้แถวข้างเคียง':'');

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
 const controls=[cancel,previewButton,confirm,widthRefresh,widthHelp,...dialog.querySelectorAll('[data-coordinate], [name=row-mode], [data-row-form], [data-row-apply-stations], [data-row-free] input, [data-row-edit]')];
 const setBusy=value=>{busy=value;dialog.toggleAttribute('aria-busy',value);controls.forEach(el=>el.disabled=value);changeSideFields();save.disabled=value||!canSave();};
 const basisMatches=proof=>{
  const b=proof?.expected?.basis;
  const registry=record.axis.registryDirection==='reversed'?record.axis.line.slice().reverse():record.axis.line;
  return proof?.supportsRowMapEditorV1===true&&proof.status==='ready'&&typeof proof.expected?.widthEvidenceVersion==='string'&&typeof proof.expected?.sectionBasisIdentity==='string'&&b?.sectionId===published.section&&
   b.sourceSystem===record.axis.sourceSystem&&b.sourceGeometryRevision===record.axis.revision&&b.kmDirectionStatus===record.axis.registryDirection&&
   b.kmStartM===stationStart&&b.kmEndM===stationEnd&&same(proof.reference?.coordinates,registry);
 };
 const fromResponse=row=>({...published,start:row.kmStartM,end:row.kmEndM,side:row.side,left:row.leftWidthM,right:row.rightWidthM});
 function storedGeometry(row){
  const placed=row.placement;
  return placed?.status==='current'&&placed.sourceGeometryRevision===record.axis.revision&&
   placed.geometry?.type==='LineString'&&Array.isArray(placed.geometry.coordinates)&&placed.geometry.coordinates.length>=2&&
   placed.geometry.coordinates.every(valid)?placed.geometry.coordinates:null;
 }
 function applyProof(proof){
  expected=proof.expected;verifiedBasis=proof.manualWidthBasis;save.textContent='บันทึกบัญชีเขตทาง';save.disabled=!canSave();
  if(!proof.row){showWidth(record.row);return;}
  legalReference=proof.row.legalReference??'';
  const prior=fromResponse(proof.row),path=storedGeometry(proof.row);recordedWidths=prior;
  const calibrated=rowAreaDraft(record.axis,prior);
  const priorEnds=path?[path[0],path.at(-1)]:calibrated.defaults;
  baseline={results:Object.fromEntries(['left','right'].map(side=>{
   const result=calibrated.measure(priorEnds,side);
   return [side,path&&!same(roundedPath(path),calibrated.nominal())&&result.width>0?{status:'unverified',width:result.width}:result];
  }))};
  if(!touched){
   installLedger(prior,{resetGeometry:true});fillLedger(prior);changeSideFields();
   if(path){
    mode='free';q('[name=row-mode][value=free]').checked=true;q('[data-row-free]').hidden=false;
    draftLine=structuredClone(path);endpoints=[draftLine[0],draftLine.at(-1)];
    inputs();paint();basemap?.sync();
   }
   status.textContent=path?'เปิดแนวที่บันทึกไว้ในบัญชีเขตทาง':
    proof.row.placement?.status==='stale'?'แนวทะเบียนหรือหลักฐานความกว้างเปลี่ยน ไม่แสดงแนวที่บันทึกไว้เดิม กรุณาตรวจใหม่':
    proof.row.geometry?'คงข้อมูลรูปทรงเดิมไว้ แสดงแนวทะเบียนสำหรับจัดการตำแหน่งแยกต่างหาก':'ยังไม่มีแนวที่บันทึก ใช้แนวทะเบียนเป็นจุดเริ่มต้น';
  }
  showWidth(record.row);compare();
 }
 async function restore(){
  if(!readRecord||!saveRecord)return;
  try{const proof=await readRecord(key);if(dialog.open&&basisMatches(proof))applyProof(proof);}
  catch{ /* Leave preview visible if the required capability is unavailable. */ }
 }
 previewButton.onclick=()=>{if(!busy)prepare();};
 cancel.onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 save.onclick=()=>{
  if(busy||!canSave()||!certifyManual(preview.payload.path_witness))return;
  confirming=true;save.hidden=true;confirm.hidden=false;confirm.focus();
  status.textContent='ยืนยันบันทึกช่วงและแนวลงบัญชีเขตทาง ไม่แก้แนวทะเบียนเดิม';
 };
 confirm.onclick=()=>{if(confirming)void persist();};
 async function persist(){
  if(!confirming||busy||!canSave()||!readRecord||!certifyManual(preview.payload.path_witness))return;
  const proposed=structuredClone(preview.payload),proof=expected,widthBasisId=preview.widthBasisId;
  resetConfirm();alert.textContent='';status.textContent='กำลังบันทึกบัญชีเขตทาง…';setBusy(true);
  try{
   if(!getAxis(published.section))throw Error('แนวทะเบียนเปลี่ยน');
   const receipt=await saveRecord(key,proof,proposed),newId=receipt?.row?.id;
   if(!basisMatches(receipt)||!newId||(key&&newId!==key))throw Error('ยังไม่ได้รับการยืนยัน');
   const reopened=await readRecord(newId),row=reopened?.row;
   if(!basisMatches(reopened)||row?.id!==newId||
      !same(reopened.expected,receipt.expected)||!same(storedGeometry(row),proposed.geometry.coordinates)||
      !Number.isSafeInteger(row.placement?.revision)||row.placement.revision!==receipt.row?.placement?.revision||
      row.placement.placementMethod!==(proposed.path_witness?'manual-within-row-width-approximate':'registry-aligned-approximate')||
      (row.placement.widthBasisId??null)!==widthBasisId||row.placement.widthBasisId!==receipt.row?.placement?.widthBasisId||
      row.kmStartM!==proposed.km_start_m||row.kmEndM!==proposed.km_end_m||row.side!==proposed.side||
      row.leftWidthM!==proposed.row_width_left_m||row.rightWidthM!==proposed.row_width_right_m||
      (row.legalReference??'')!==proposed.legal_reference)throw Error('ยังตรวจยืนยันรายการไม่ได้');
   key=newId;preview=null;baseline={results:Object.fromEntries(['left','right'].map(side=>[side,record.draft.measure(endpoints,side)]))};
   applyProof(reopened);compare();status.textContent='บันทึกบัญชีเขตทางแล้วและเปิดอ่านกลับได้ แนวทะเบียนเดิมไม่ถูกแก้';
   void onSaved?.()?.catch?.(()=>{});
  }catch(error){
   const message=String(error?.message||'');
   if(/หลักฐานความกว้าง|บัญชีหรือแนวอ้างอิงเปลี่ยน/.test(message)){
    preview=null;expected=null;verifiedBasis=null;
    status.textContent='ไม่ได้บันทึกบัญชีเขตทาง';alert.textContent='ข้อมูลหรือหลักฐานอ้างอิงเปลี่ยน กรุณาตรวจหลักฐานล่าสุดแล้วดูตัวอย่างอีกครั้ง';
    widthRefresh.hidden=!readRecord;widthHelp.hidden=false;return;
   }
   if(message.includes('แนวแก้ใกล้แนวอื่นหรือมีรอยตัดที่ยืนยันตอนควบคุมไม่ได้')){
    preview=null;status.textContent='ไม่ได้บันทึกบัญชีเขตทาง';beyond('แนวแก้ใกล้อีกตอนหรือมีรอยตัดที่แยกแนวไม่ได้ กรุณาตรวจแนวอ้างอิงของตอนนี้ก่อน');return;
   }
   if(message.includes('แนวแก้อยู่นอกกรอบหรือระบุช่วงไม่ได้')){
    preview=null;status.textContent='ไม่ได้บันทึกบัญชีเขตทาง';beyond('บางช่วงออกนอกกรอบ หรือเลี้ยว/ทับกันจนยืนยันตำแหน่งไม่ได้ ลองคงจุดเดิมบริเวณโค้ง แล้วตรวจแนวอ้างอิงของตอนนี้');return;
   }
   expected=null;save.textContent='เปิดรายการใหม่ก่อนบันทึก';status.textContent='';
   alert.textContent='ยังยืนยันการบันทึกไม่ได้ หรือข้อมูลเปลี่ยน กรุณาเปิดรายการใหม่ก่อนลองอีกครั้ง';
  }finally{if(dialog.open)setBusy(false);}
 }
 dialog.addEventListener('close',()=>{basemap?.destroy();dialog.remove();(opener??focused)?.focus();},{once:true});
 inputs();paint();clear();changeSideFields();showWidth(record.row);touched=false;document.body.append(dialog);dialog.showModal();
 const mapContainer=q('[data-row-basemap]'), mapTools=q('[data-row-map-tools]');
 basemap=mountHighwayRowDraftMap(mapContainer,{apiKey:mapApiKey,line:record.axis.line,
  getEndpoints:()=>endpoints,getFocusPath:()=>[...activeLine(),...endpoints],
  getDraftPath:()=>draftLine||preview?activeLine():null,getDraftVertex:()=>mode==='free'&&selectedVertex()>0&&selectedVertex()<activeLine().length-1?activeLine()[selectedVertex()]:null,
  onMove:(i,next)=>{
   if(busy||!valid(next))return;
   if(i===2){
    try{const pts=activeLine().map(p=>p.slice());pts[selectedVertex()]=next;updateLine(pts);}catch(e){alert.textContent=e.message;}
    return;
   }
   const old=endpoints[i];endpoints[i]=next;
   try{paint();}catch{endpoints[i]=old;return;}
   const field=q('[data-coordinate="'+i+'"]');
   field.value=[next[1],next[0]].map(n=>+n.toFixed(8)).join(', ');
   delete field.dataset.changed;clear();
  },
  onState:state=>{
   mapContainer.hidden=state==='fallback';mapTools.hidden=state!=='ready';
   if(desktopNative&&state!=='ready'&&preview?.payload?.path_witness){clear();alert.textContent=mapRequiredMessage;}
   svg.style.display=state==='ready'?'none':'';
   q('[data-row-map-status]').textContent=state==='ready'
    ?'เส้นสีฟ้าคือแนวทะเบียนเดิม ลากจุด A/B เพื่อแก้เฉพาะร่าง'
    :state==='loading'||state==='awaiting-paint'?'กำลังรอให้แผนที่ถนนแสดง · ยังบันทึกแนวที่แก้ไม่ได้'
    :'เปิดแผนที่ถนนไม่ได้ ใช้แผนผังประมาณการและช่องพิกัดด้านล่างได้';
  }
 });
 for(const button of mapTools.querySelectorAll('button'))button.onclick=()=>basemap?.focus(button.dataset.rowFit==='full');
 void restore();
}
