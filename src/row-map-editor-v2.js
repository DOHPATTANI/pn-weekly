import {clipHighwayReference} from './roadnet.js';
import {editRowLeafletPath,mountRowLeafletEditor} from './row-leaflet.js';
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
 const matches=basis.intervals.filter(p=>p?.kmStartM===row.start&&p.kmEndM===row.end);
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
 if(provisional&&(axis.direction!=='ascending'||anchors.length!==2||anchors[0].index!==0||anchors[1].index!==points.length-1))throw Error('แนวทะเบียนนี้ยังใช้ประมาณตำแหน่งไม่ได้');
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
  if(!ends.every(valid)) throw Error('พิกัดแนวที่แก้ไม่ถูกต้อง');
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
export function openRowMapEditorV2({getRows,getAxis,id,opener,readRecord,saveRecord,sectionOnly=false,onSaved,onClose,onVerifyReference,tileUrl}){
 const row=getRows().find(item=>item.id===id),axis=row&&getAxis(row.section);
 if(!axis)throw Error('ไม่พบแนวทะเบียนของตอนควบคุม');
 let record={row,axis,draft:rowAreaDraft(axis,row),needsReview:false};
 if(record.axis.mode!=='provisional-registry')throw Error('ไม่พบแนวอ้างอิงชั่วคราว');
 const published=record.row;
 const stationStart=record.axis.anchors[0].km,stationEnd=record.axis.anchors.at(-1).km;
 const provisional=true;
 let latestReadback=null,savedSinceOpen=false,key=sectionOnly?null:id,recordedWidths=null,verifiedBasis=null;
 let mode='road',activeTool='move',cutAnchor=null,mapState='loading',hasSavedGeometry=false,savedPath=null;
 let gisReview=false;
 let draftLine=null,history=[],future=[],confirming=false,endpoints=structuredClone(record.draft.endpoints),preview=null,baseline=null,expected=null,busy=false,touched=false;
 const focused=document.activeElement, dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','row-area-title');
 dialog.classList.add('hw-row-map-dialog');
 dialog.innerHTML=`<header class="hw-row-map-header"><h2 id="row-area-title">${sectionOnly?'เพิ่มช่วงเขตทาง':'จัดการพื้นที่บัญชีเขตทาง'}</h2><button type="button" class="btn" data-row-close aria-label="ปิดหน้าต่าง">×</button></header>
 <div class="hw-row-map-scope"><p data-station></p><p data-axis-notice class="sub"></p></div>
 <div class="hw-row-map-body">
 <div class="hw-row-map-rail" aria-label="เครื่องมือเขตทาง" tabindex="0">
 <fieldset data-row-ledger-fields style="margin:.35rem 0;padding:.45rem .65rem"><legend>ช่วงทางและความกว้างจากบัญชี</legend>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(2,minmax(0,1fr));align-items:end">
 <label>กม.ต้น <input data-row-form="start" inputmode="decimal" style="width:100%;box-sizing:border-box" required></label>
 <label>กม.ปลาย <input data-row-form="end" inputmode="decimal" style="width:100%;box-sizing:border-box" required></label>
 <label>ความกว้างซ้าย (ม.) <input data-row-form="left" type="number" min="0" max="10000" step=".01" style="width:100%;box-sizing:border-box"></label>
 <label>ความกว้างขวา (ม.) <input data-row-form="right" type="number" min="0" max="10000" step=".01" style="width:100%;box-sizing:border-box"></label>
 <button type="button" class="btn" data-row-apply-stations style="white-space:nowrap">โหลดแนวตามช่วง กม.</button>
 </div>
 </fieldset>
 <section data-row-map-toolbar aria-label="แถบเครื่องมือจัดการแนวบนแผนที่" style="display:grid;gap:var(--space-2);margin:var(--space-2) 0;padding:var(--space-2) var(--space-3);border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-elevated)">
  <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-2)">
   <div style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2)">
    <button type="button" class="btn primary" data-row-start aria-pressed="false">สร้างแนวใหม่</button>
    <div role="radiogroup" aria-label="โหมดจัดการแนว" style="display:inline-flex;flex-wrap:wrap;gap:var(--space-3);align-items:center">
     <label style="display:inline-flex;align-items:center;gap:var(--space-1)"><input type="radio" name="row-mode" value="road" checked> ตามแนวทะเบียน</label>
     <label style="display:inline-flex;align-items:center;gap:var(--space-1)"><input type="radio" name="row-mode" value="free"> วาด/แก้ไขอิสระ</label>
    </div>
   </div>
   <div data-row-map-tools style="display:flex;flex-wrap:wrap;gap:var(--space-2)">
    <button type="button" class="btn" data-row-fit="draft">ซูมช่วง A–B</button>
    <button type="button" class="btn" data-row-fit="full">ดูแนวเดิมทั้งตอน</button>
   </div>
  </div>
  <div role="group" aria-label="เครื่องมือปรับแนวเส้น" style="display:flex;flex-wrap:wrap;gap:var(--space-2)">
   <button type="button" class="btn" data-row-tool="move" aria-pressed="false">ย้ายจุด</button>
   <button type="button" class="btn" data-row-tool="add" aria-pressed="false">เพิ่มจุด</button>
   <button type="button" class="btn" data-row-tool="remove" aria-pressed="false">ลบจุด</button>
   <button type="button" class="btn" data-row-tool="cut" aria-pressed="false">ตัดเส้น</button>
   <button type="button" class="btn" data-row-tool="extend" aria-pressed="false">ต่อเส้น</button>
   <button type="button" class="btn" data-row-edit="undo">ย้อนกลับ</button>
   <button type="button" class="btn" data-row-edit="redo">ทำซ้ำ</button>
   <button type="button" class="btn" data-row-reset>คืนแนวเดิม</button>
  </div>
  ${sectionOnly?'':`<fieldset data-row-gis-tools>
   <legend>ไฟล์แนวเขตทางของรายการนี้</legend>
   <label>นำเข้าแนวเส้น <input type="file" accept=".geojson,.kml,.kmz,.zip" data-row-gis-import disabled></label>
   <label>รูปแบบส่งออก <select data-row-gis-format><option value="geojson">GeoJSON</option><option value="kml">KML</option><option value="kmz">KMZ</option><option value="shapefile">Shapefile ZIP</option></select></label>
   <button type="button" class="btn" data-row-gis-export disabled>ส่งออกแนวที่บันทึกแล้ว</button>
   <p class="sub" data-row-gis-status aria-live="polite">ต้องมีแนวเขตทางที่บันทึกแล้วในรายการนี้</p>
  </fieldset>`}
  <p class="sub" data-row-toolbar-reason style="margin:0;min-height:2.8em"></p>
 </section>
 <h3>พิกัดหัว–ท้าย A/B</h3>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(2,minmax(0,1fr));margin:.4rem 0">
 <label>จุด A <input style="width:100%;box-sizing:border-box" data-coordinate="0" aria-label="พิกัดจุด A" placeholder="ละติจูด, ลองจิจูด"></label>
 <label>จุด B <input style="width:100%;box-sizing:border-box" data-coordinate="1" aria-label="พิกัดจุด B" placeholder="ละติจูด, ลองจิจูด"></label>
 </div>
 <fieldset data-row-free hidden style="margin:.6rem 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:var(--space-2) var(--space-3);background:var(--bg-elevated)"><legend>ปรับพิกัดและลำดับจุดด้วยตัวเลข (ไม่แก้เลข กม. ทางการ)</legend>
 <div style="display:grid;gap:.45rem;grid-template-columns:repeat(3,minmax(0,1fr))">
 <label>ลำดับจุดภายใน <input type="number" min="2" step="1" value="2" data-row-vertex style="width:100%;box-sizing:border-box"></label>
 <label>พิกัดจุดดัด <input data-row-bend placeholder="ละติจูด, ลองจิจูด หรือใช้จุดกึ่งกลางแผนที่" style="width:100%;box-sizing:border-box"></label>
 <label>ลำดับสุดท้ายที่จะตัด <input type="number" min="2" step="1" data-row-cut-end placeholder="เว้นว่าง = ตัดเฉพาะจุดที่เลือก" style="width:100%;box-sizing:border-box"></label>
 </div>
 <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.45rem">
 <button type="button" class="btn" data-row-edit="insert">เพิ่มก่อนจุดที่เลือก</button>
 <button type="button" class="btn" data-row-edit="move">ย้ายจุดตามพิกัด</button>
 <button type="button" class="btn" data-row-edit="remove">ลบจุดตามลำดับ</button>
 <button type="button" class="btn" data-row-edit="cut">ตัดช่วงจุดดัด</button>
 </div>
 </fieldset>
 ${sectionOnly?'<p>หากยังไม่มีข้อมูลความกว้างเขตทาง กรุณากรอกจากข้อมูลจริงก่อนบันทึก</p>':''}
 <p data-row-width-status></p>
 <details data-row-width-help hidden><summary>วิธีตรวจหลักฐานความกว้าง</summary>
 <p>ใช้บัญชีเขตทางหรือไฟล์ที่ตรวจยืนยันแล้ว ให้ตรงตอนควบคุม ช่วง กม. ต้น–ปลาย และฝั่งทางที่กำลังแก้ ต้องเหลือหลักฐานที่ตรงเพียงชุดเดียว</p>
 <p>การพิมพ์ตัวเลขในฟอร์มเป็นข้อมูลบัญชี ไม่ได้ยืนยันหลักฐาน หากยังไม่มีชุดที่ตรง ให้บันทึกตามแนวทะเบียนได้โดยไม่ขยับแนว หรือนำหลักฐานให้ตรวจแยก แล้วกดตรวจหลักฐานล่าสุด</p></details>
 <button type="button" class="btn" data-row-refresh-width hidden>ตรวจหลักฐานล่าสุด</button>
 <button type="button" class="btn" data-row-verify-reference hidden>ตรวจแนวอ้างอิงของตอนนี้</button>
 <h3>ตรวจพื้นที่เขตทาง</h3>
 <div class="hw-row-map-layers" role="group" aria-label="เครื่องมือตรวจพื้นที่">
  <button type="button" class="btn" data-row-review="compare">เทียบเดิมกับแนวที่แก้</button>
  <button type="button" class="btn" data-row-review="width">ตรวจความกว้าง</button>
  <button type="button" class="btn" data-row-review="junction">ตรวจรอยต่อ</button>
 </div>
 <p data-row-review-result aria-live="polite"></p>
 <div aria-label="เปรียบเทียบพื้นที่" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem">
 <section><h3>ซ้ายทาง</h3><p data-side="left"></p></section><section><h3>ขวาทาง</h3><p data-side="right"></p></section></div>
 </div>
 <section class="hw-row-map-surface" aria-label="แผนที่เขตทาง">
  <div class="hw-row-map-layers" role="group" aria-label="ชั้นข้อมูลบนแผนที่">
   <button type="button" class="btn" data-row-layer="line" aria-pressed="true">แนวกึ่งกลาง</button>
   <button type="button" class="btn" data-row-layer="left" aria-pressed="true">พื้นที่ซ้าย</button>
   <button type="button" class="btn" data-row-layer="right" aria-pressed="true">พื้นที่ขวา</button>
   <button type="button" class="btn" data-row-layer="previous" aria-pressed="true">ขอบเดิม</button>
  </div>
  <div data-row-basemap aria-label="แผนที่ OpenStreetMap และแนวเขตทาง" hidden></div>
 <svg role="group" aria-label="แผนผังสำรองจุดแนวกึ่งกลาง" viewBox="0 0 320 110" style="width:100%;touch-action:none;background:#edf4f7">
 <polyline fill="none" stroke="#365776" stroke-width="3"/><circle data-point="0" cx="0" cy="0" r="11" fill="#105d66"/><circle data-point="1" cx="0" cy="0" r="11" fill="#703988"/>
 </svg>
  <p data-row-map-status role="status" aria-live="polite"></p>
  <p class="hw-row-map-note">พื้นที่ประมาณจากความกว้างในบัญชีและแนวกึ่งกลาง ไม่ใช่แนวเขตสำรวจ</p>
 </section>
 </div>
 <p class="hw-row-map-feedback" role="status" aria-live="polite"></p><p class="hw-row-map-feedback" role="alert"></p>
 <div data-row-area-footer role="group" aria-label="คำสั่งบัญชีเขตทาง" style="display:flex;justify-content:flex-end;gap:.4rem;flex-wrap:wrap"><button class="btn" data-cancel>ยกเลิก</button><button class="btn" data-preview>ตรวจพื้นที่</button><button class="btn primary" data-save disabled>ยังไม่เปิดบันทึกบัญชี</button><button class="btn primary" data-confirm-save hidden>ยืนยันบันทึกบัญชีเขตทาง</button></div>`;
 const q=s=>dialog.querySelector(s),svg=q('svg'),alert=q('[role=alert]'),status=q('p[role=status]:not([data-row-map-status])'),save=q('[data-save]');
 const gisInput=q('[data-row-gis-import]'),gisExport=q('[data-row-gis-export]'),gisStatus=q('[data-row-gis-status]');
 const gisAvailable=()=>Boolean(gisInput&&expected&&savedPath&&recordedWidths&&key);
 const gisScope=()=>({dataset:'row',route_code:record.axis.routeCode,section_code:record.axis.sectionCode,
  km_start_m:recordedWidths.start,km_end_m:recordedWidths.end,side:'both'});
 function sameGisLedger(row){
  return recordedWidths&&['start','end','left','right','side'].every(k=>row[k]===recordedWidths[k]);
 }
 function syncGis(){
  if(!gisInput)return;
  gisInput.disabled=gisExport.disabled=busy||!gisAvailable();
 }
 const startBtn=q('[data-row-start]'),toolbarReason=q('[data-row-toolbar-reason]'),mapTools=q('[data-row-map-tools]'),resetBtn=q('[data-row-reset]'),reviewResult=q('[data-row-review-result]');
 const toolButtons=[...dialog.querySelectorAll('[data-row-tool]')],fitButtons=[...mapTools.querySelectorAll('[data-row-fit]')];
 const undoBtn=q('[data-row-edit="undo"]'),redoBtn=q('[data-row-edit="redo"]');
 q('[data-axis-notice]').textContent=provisional
  ? 'แนววางตำแหน่งเป็นค่าประมาณ · ใช้แนวเส้นเดียวจากทะเบียน PN Weekly รุ่น '+record.axis.revision+' · แก้แนวบนแผนที่ OpenStreetMap · โหมดตามแนวทะเบียนใช้แนวทะเบียนเดิมของตอนนี้ (ไม่ได้ใช้ OSRM นำทาง) · ยืนยันบันทึกแล้วเปิดดูบน Longdo หน้าทะเบียน · ไม่แก้เลข กม. ทางการโดยอัตโนมัติจากการลากหมุด A/B · ไม่ใช้เป็นแนวเขตตามกฎหมาย'
  : 'ประมาณการพื้นที่จากแนวอ้างอิงและความกว้างในบัญชี ไม่ใช่ผลรังวัด';
 const formField=k=>q('[data-row-form="'+k+'"]');
 function updateStationText(){
  q('[data-station]').textContent='ทล. '+record.axis.routeCode+' ตอน '+record.axis.sectionCode+' · กม. ทางการของตอน '+station(stationStart)+' – '+station(stationEnd)+' · ช่วงเขตทาง '+station(record.row.start)+' – '+station(record.row.end)+' (ลากหมุด A/B ไม่แก้เลข กม. ทางการ และไม่แก้แนวทะเบียน)';
 }
 function fillLedger(row){
  for(const k of ['start','end','left','right'])formField(k).value=(k==='start'||k==='end'?station(row[k]):row[k])??'';
  updateStationText();
 }
 fillLedger(record.row);
 const toolHints={
  move:'โหมดย้ายจุด: ลากหมุด A/B หรือจุดดัดบนแผนที่ และคลิก + เพื่อแทรกจุด',
  add:'โหมดเพิ่มจุด: คลิกบนแผนที่เพื่อเพิ่มจุดดัดเข้าช่วงที่ใกล้ที่สุด หรือคลิก + บนเส้น',
  remove:'โหมดลบจุด: คลิกจุดดัดภายในเส้น (หรือคลิกขวา) เพื่อลบจุด',
  cut:'โหมดตัดเส้น: คลิกจุดดัดเริ่มต้นและจุดสิ้นสุดบนแผนที่เพื่อตัดช่วงออก',
  extend:'โหมดต่อเส้น: คลิกตำแหน่งใหม่บนแผนที่เพื่อต่อจากปลาย B โดยไม่แก้เลข กม. ทางการ'
 };
 const toolNames={move:'ย้ายจุด',add:'เพิ่มจุด',remove:'ลบจุด',cut:'ตัดเส้น',extend:'ต่อเส้น'};
 function syncMapStatus(){
  const statusEl=q('[data-row-map-status]');
  if(mapState==='ready'){
   statusEl.textContent=mode==='free'
    ?'แผนที่ OpenStreetMap พร้อมใช้งาน · โหมดวาด/แก้ไขอิสระ ('+(toolNames[activeTool]||'ย้ายจุด')+') · ลากหมุด A/B ไม่แก้เลข กม. ทางการ · ยืนยันบันทึกแล้วเปิดดูบน Longdo หน้าทะเบียน'
    :'แผนที่ OpenStreetMap พร้อมใช้งาน · โหมดตามแนวทะเบียนใช้แนวทะเบียนเดิมของตอนนี้ (ไม่ได้ใช้ OSRM นำทาง) · กด "'+(hasSavedGeometry?'แก้ไขแนวเดิม':'สร้างแนวใหม่')+'" ในแผงเครื่องมือ เพื่อเริ่มปรับแนว · ยืนยันบันทึกแล้วเปิดดูบน Longdo หน้าทะเบียน';
  }else if(mapState==='loading'){
   statusEl.textContent='กำลังเปิดแผนที่ OpenStreetMap…';
  }else if(mapState==='osm-unavailable'){
   statusEl.textContent='โหลดแผนที่ OpenStreetMap ไม่ครบ · ยังบันทึกแนวที่แก้ไม่ได้';
  }else{
   statusEl.textContent='เปิดตัวแสดงแผนที่ไม่ได้ ใช้แผนผังสำรองและช่องพิกัดได้';
  }
 }
 function syncToolbar(){
  syncGis();
  const startLabel=hasSavedGeometry?'แก้ไขแนวเดิม':'สร้างแนวใหม่';
  startBtn.textContent=startLabel;
  startBtn.disabled=busy;
  startBtn.setAttribute('aria-pressed',String(mode==='free'));
  startBtn.classList.toggle('primary',mode!=='free');
  startBtn.title=mode==='free'
   ?'กำลังอยู่ในโหมด'+startLabel+' (วาด/แก้ไขอิสระบน OpenStreetMap)'
   :'กดเพื่อ'+startLabel+' และเปิดใช้งานเครื่องมือปรับแนวบนแผนที่';
  const startReason='กด "สร้างแนวใหม่" หรือ "แก้ไขแนวเดิม" ในแผงเครื่องมือ เพื่อเริ่มปรับแนว';
  for(const btn of toolButtons){
   const t=btn.dataset.rowTool,enabled=!busy&&mode==='free';
   btn.disabled=!enabled;
   btn.setAttribute('aria-pressed',String(enabled&&activeTool===t));
   btn.classList.toggle('primary',enabled&&activeTool===t);
   btn.title=busy?'กำลังดำเนินการ…':mode!=='free'?startReason:toolHints[t];
  }
  undoBtn.disabled=busy||mode!=='free'||history.length===0;
  undoBtn.title=busy?'กำลังดำเนินการ…':mode!=='free'?startReason:history.length?'ย้อนกลับการแก้แนวล่าสุด ('+history.length+' ขั้น)':'ยังไม่มีประวัติการแก้แนวให้ย้อนกลับ';
  redoBtn.disabled=busy||mode!=='free'||future.length===0;
  redoBtn.title=busy?'กำลังดำเนินการ…':mode!=='free'?startReason:future.length?'ทำซ้ำการแก้แนวที่ย้อนไว้ ('+future.length+' ขั้น)':'ยังไม่มีรายการที่ย้อนกลับไว้ให้ทำซ้ำ';
  resetBtn.disabled=busy||mode!=='free';
  for(const btn of fitButtons){
   btn.disabled=busy||mapState!=='ready';
   btn.title=busy?'กำลังดำเนินการ…':mapState==='ready'?(btn.dataset.rowFit==='draft'?'ซูมแผนที่ไปยังช่วง A–B':'ซูมแผนที่ให้เห็นแนวทะเบียนเดิมทั้งตอน'):'รอแผนที่ OpenStreetMap พร้อมใช้งาน';
  }
  if(mode!=='free'){
   toolbarReason.textContent='ปุ่ม ย้ายจุด / เพิ่มจุด / ลบจุด / ตัดเส้น / ย้อนกลับ / ทำซ้ำ ปิดอยู่: กด "'+startLabel+'" ในแผงเครื่องมือ เพื่อเริ่มปรับแนว (โหมดตามแนวทะเบียนใช้แนวทะเบียนเดิม ไม่ได้ใช้ OSRM นำทาง)';
  }else if(activeTool==='cut'&&cutAnchor!=null){
   toolbarReason.textContent='โหมดตัดเส้น: เลือกจุดเริ่มตัดที่จุด '+(cutAnchor+1)+' แล้ว — คลิกจุดสิ้นสุดบนแผนที่ (หรือคลิกจุดเดิมเพื่อตัดเฉพาะจุดนี้)';
  }else{
   const histMsg=history.length===0&&future.length===0?' · ย้อนกลับ/ทำซ้ำปิดอยู่: ยังไม่มีประวัติการแก้แนว'
    :history.length===0?' · ย้อนกลับปิดอยู่: ยังไม่มีประวัติการแก้แนว'
    :future.length===0?' · ทำซ้ำปิดอยู่: ยังไม่มีรายการที่ย้อนกลับไว้':'';
   toolbarReason.textContent=(toolHints[activeTool]||toolHints.move)+histMsg;
  }
 }
 const readKm=value=>{
  const match=value.trim().match(/^(\d+)\+(\d{1,3})$/);
  return match?Number(match[1])*1000+Number(match[2]):/^\d+$/.test(value.trim())?Number(value):NaN;
 };
 function ledgerValues(){
  const start=readKm(formField('start').value),end=readKm(formField('end').value);
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<stationStart||end>stationEnd||start>=end)throw Error('ระบุช่วง กม. ต้น–ปลายภายในตอนควบคุม');
  const w=k=>formField(k).value.trim()===''?null:Number(formField(k).value);
  const left=w('left'),right=w('right');
  for(const n of [left,right])if(n!==null&&(!Number.isFinite(n)||n<0||n>10000||Math.abs(n*100-Math.round(n*100))>1e-6))throw Error('ความกว้างต้องเป็นตัวเลข 0–10,000 เมตร ไม่เกิน 2 ตำแหน่ง');
  return {...record.row,start,end,left,right};
 }
 function installLedger(next,{resetGeometry=false}={}){
  const changed=next.start!==record.row.start||next.end!==record.row.end;
  record={...record,row:next,draft:rowAreaDraft(record.axis,next)};
  if(changed||resetGeometry){cutAnchor=null;draftLine=null;history=[];future=[];endpoints=structuredClone(record.draft.defaults);inputs();paint();syncToolbar();basemap?.sync();}
  updateStationText();
  return changed;
 }
 function changeSideFields(){
  formField('left').disabled=busy;
  formField('right').disabled=busy;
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
  endpoints.forEach((p,i)=>{const el=q('[data-coordinate="'+i+'"]');el.value=[p[1],p[0]].map(n=>Number(n.toFixed(8))).join(', ');delete el.dataset.changed;});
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
   if(basisMatches(proof)){applyProof(proof);status.textContent='ตรวจข้อมูลล่าสุดแล้ว กรุณาตรวจพื้นที่ใหม่';}
   else{expected=null;verifiedBasis=null;showWidth(record.row);status.textContent='ยังเปิดข้อมูลอ้างอิงล่าสุดไม่ได้ ระบบไม่ได้บันทึก';}
  }
  catch{status.textContent='ยังอ่านหลักฐานล่าสุดไม่ได้ ระบบไม่ได้บันทึก';}
  finally{if(dialog.open)setBusy(false);}
 };
 const boundsFor=(row,verified)=>{
  const side=(r,k)=>r&&Number.isFinite(r[k])?r[k]:0;
  const limits={left:verified.leftWidthM,right:verified.rightWidthM};
  return Object.fromEntries(['left','right'].map(k=>[k,key?Math.min(side(row,k),side(recordedWidths,k),side(limits,k)):Math.min(side(row,k),side(limits,k))]));
 };
 function resetConfirm(){confirming=false;confirm.hidden=true;save.hidden=false;}
 const widthComplete=r=>r.left!==null&&r.right!==null&&(r.left+r.right)>0;
 const canSave=()=>!!(expected&&saveRecord&&preview?.payload);
 const description=n=>!n?'ยังไม่มีข้อมูลเดิม':n.status==='outside'?'ไม่ครอบคลุมฝั่งนี้':n.status==='unknown'?'ไม่ทราบความกว้าง':n.status==='unverified'?'พิกัดที่แก้ยังไม่ยืนยัน ไม่คำนวณพื้นที่':fmt(n.width)+' ม. · ประมาณ '+fmt(n.area)+' ตร.ม.';
 function compare(){
  for(const side of ['left','right']) q('[data-side="'+side+'"]').textContent='เดิม: '+description(baseline?.results[side])+' | ผลตรวจ: '+(preview?description(preview.results[side]):'รอตรวจพื้นที่');
 }
 function clear(){
  resetConfirm();verifyRef.hidden=true;touched=true;preview=null;save.disabled=true;reviewResult.textContent=''; compare();
  status.textContent=record.needsReview?'ข้อมูลเดิมเปลี่ยน ต้องตรวจใหม่ พื้นที่เดิมไม่ถูกแทนที่':'ยังไม่ได้บันทึกการเปลี่ยนแปลง';
 }
 const originalLine=()=>same(endpoints,record.draft.defaults)?record.draft.nominal():record.draft.pathFor(endpoints).map(record.draft.unproject);
 const activeLine=()=>draftLine?[endpoints[0],...draftLine.slice(1,-1),endpoints[1]]:originalLine();
 const selectedVertex=()=>Number(q('[data-row-vertex]').value)-1;
 function updateLine(next){
  if(next.length<2||next.length>20000||!next.every(valid)||next.some((p,i)=>i&&same(p,next[i-1])))throw Error('แนวที่แก้ต้องมีอย่างน้อยสองจุดที่ไม่ซ้ำกัน');
  history.push({line:structuredClone(draftLine),points:structuredClone(endpoints)});if(history.length>30)history.shift();future=[];
  draftLine=next;endpoints=[next[0],next.at(-1)];inputs();clear();paint();syncToolbar();syncMapStatus();basemap?.sync();
 }
 function nearestSegmentInsertIndex(pts,point){
  const qPt=record.draft.project(point);
  let bestIdx=1,bestDist=Infinity;
  for(let i=0;i<pts.length-1;i++){
   const a=record.draft.project(pts[i]),b=record.draft.project(pts[i+1]);
   const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy;
   const t=len2>0?Math.max(0,Math.min(1,((qPt[0]-a[0])*dx+(qPt[1]-a[1])*dy)/len2)):0;
   const d=Math.hypot(qPt[0]-(a[0]+t*dx),qPt[1]-(a[1]+t*dy));
   if(d<bestDist){bestDist=d;bestIdx=i+1;}
  }
  return bestIdx;
 }
 function enterFreeMode(){
  if(mode==='free'){
   if(!activeTool)activeTool='move';
   syncToolbar();syncMapStatus();basemap?.sync();return;
  }
  mode='free';q('[name=row-mode][value=free]').checked=true;q('[data-row-free]').hidden=false;
  activeTool='move';cutAnchor=null;
  if(!draftLine&&savedPath){
   draftLine=structuredClone(savedPath);endpoints=[draftLine[0],draftLine.at(-1)];
   inputs();paint();
  }
  clear();syncToolbar();syncMapStatus();basemap?.sync();
 }
 function showMode(next){
  if(next==='free'){enterFreeMode();return;}
  gisReview=false;
  mode='road';q('[name=row-mode][value=road]').checked=true;q('[data-row-free]').hidden=true;
  cutAnchor=null;draftLine=null;history=[];future=[];
  clear();syncToolbar();syncMapStatus();basemap?.sync();
 }
 startBtn.onclick=()=>{if(!busy)enterFreeMode();};
 resetBtn.onclick=()=>{
  if(busy||mode!=='free')return;
  try{
   const sameRange=recordedWidths?.start===record.row.start&&recordedWidths?.end===record.row.end;
   gisReview=false;
   updateLine(sameRange&&savedPath?structuredClone(savedPath):record.draft.nominal());
   basemap?.focus(false);
  }
  catch(error){alert.textContent=error.message;}
 };
 for(const setting of dialog.querySelectorAll('[name=row-mode]'))setting.onchange=()=>{if(!busy)showMode(setting.value);};
 for(const btn of toolButtons)btn.onclick=()=>{
  if(busy||mode!=='free')return;
  activeTool=btn.dataset.rowTool;cutAnchor=null;alert.textContent='';
  syncToolbar();syncMapStatus();basemap?.sync();
 };
 for(const b of dialog.querySelectorAll('[data-row-edit]'))b.onclick=()=>{
  if(busy||mode!=='free')return;
  alert.textContent='';cutAnchor=null;
  try{
   if(b.dataset.rowEdit==='undo'||b.dataset.rowEdit==='redo'){
    const undo=b.dataset.rowEdit==='undo',from=undo?history:future,to=undo?future:history;
    const prev=from.pop();if(!prev)return;
    to.push({line:structuredClone(draftLine),points:structuredClone(endpoints)});
    draftLine=prev.line;endpoints=prev.points;inputs();clear();paint();syncToolbar();syncMapStatus();basemap?.sync();return;
   }
   const pts=activeLine().map(p=>p.slice()),i=selectedVertex(),op=b.dataset.rowEdit;
   if(!Number.isInteger(i)||i<1||i>=pts.length-(op==='insert'?0:1))throw Error('เลือกลำดับภายในแนวที่แก้ ห้ามลบจุดต้นหรือจุดปลาย');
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
 q('[data-row-vertex]').oninput=()=>{cutAnchor=null;syncToolbar();basemap?.sync();};
 for(const input of dialog.querySelectorAll('[data-row-form]'))input.oninput=()=>{
  changeSideFields();clear();
  try{showWidth(ledgerValues());}catch{widthStatus.textContent='กรอกช่วง กม. และเลือกฝั่งก่อนตรวจหลักฐานความกว้าง';}
 };
 q('[data-row-apply-stations]').onclick=()=>{
  try{const next=ledgerValues();installLedger(next,{resetGeometry:true});clear();showWidth(next);alert.textContent='';}
  catch(e){alert.textContent=e.message;}
 };
 const osmNotice='แผนที่ OpenStreetMap ยังไม่พร้อม ระบบยังไม่ได้บันทึกแนวที่แก้';
 const certifyManual=manual=>{
  if(!manual||basemap?.certifySpatial())return true;
  clear();alert.textContent=osmNotice;return false;
 };
 function prepare(){
  alert.textContent='';verifyRef.hidden=true;
  try{
   if(gisReview&&!sameGisLedger(ledgerValues()))throw Error('การนำเข้าแนวเส้นไม่แก้ช่วง กม. หรือความกว้าง กรุณาคืนค่าบัญชีเดิมก่อนตรวจ');
   if(installLedger(ledgerValues())){clear();status.textContent='โหลดแนวตามช่วง กม. ใหม่แล้ว ตรวจจุด A/B และกดตรวจพื้นที่อีกครั้ง';return;}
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
   if(gisReview&&same(path,roundedPath(savedPath))){clear();status.textContent='แนวจากไฟล์ตรงกับแนวเดิม ไม่ต้องบันทึกซ้ำ';return;}
   const edited=!same(path,nominal);
   if(!certifyManual(edited))return;
   const match=showWidth(r), manual=edited&&match.proof?rowWidthWitness(nominal,path,boundsFor(r,match.proof)):null;
   if(edited)for(const side of ['left','right']){
    const item=results[side];if(item?.width>0)results[side]={status:'unverified',width:item.width};
   }
   if(!widthComplete(r))alert.textContent='ยังไม่มีข้อมูลความกว้างเขตทางครบตามฝั่ง กรุณากรอกค่าจริงก่อนบันทึก';
   else if(edited&&!match.proof)alert.textContent=widthNotice[match.state];
   else if(edited&&((r.left??0)>(match.proof.leftWidthM??0)||(r.right??0)>(match.proof.rightWidthM??0)))
    beyond('ความกว้างจริงที่กรอกเกินกรอบหลักฐานที่ยืนยัน หากต้องแก้ตัวเลขบัญชีอย่างเดียว ให้คืนแนวทะเบียนและตรวจพื้นที่ใหม่');
   else if(edited&&!manual)beyond();
   else if(manual?.changedEdges>512)alert.textContent='แนวนี้เปลี่ยนมากเกินกว่าจะตรวจในครั้งเดียว (เกิน 512 ช่วงเส้นที่แก้) กรุณาลดจำนวนจุดที่เลื่อนแล้วตรวจใหม่ ระบบยังไม่ได้บันทึก';
   else {preview.widthBasisId=manual?match.proof.id:null;preview.payload={km_start_m:r.start,km_end_m:r.end,row_width_left_m:r.left,row_width_right_m:r.right,
     geometry:{type:'LineString',coordinates:path},...(manual?{path_witness:manual.witness}:{})};}
   paint();basemap?.sync();compare();save.disabled=!canSave();
   status.textContent=(canSave()?(edited?'พร้อมส่งแนวที่ปรับให้ระบบตรวจกรอบอีกครั้ง':'พร้อมยืนยันบันทึกบัญชีเขตทาง'):expected?'ตรวจพื้นที่แล้ว ยังบันทึกไม่ได้':'ตรวจพื้นที่ได้ แต่ฐานยังไม่เปิดบันทึกจากแผนที่')+
    (affected.length?' · จุดร่วมเกี่ยวข้อง '+affected.length+' รายการ แต่จะไม่แก้แถวข้างเคียง':'');

  }catch(e){clear();alert.textContent=e.message;}
 }
 function sideStrip(path,width,side){
  if(!(width>0)||path.length<2)return null;
  const xy=path.map(record.draft.project),sign=side==='left'?1:-1;
  const normal=(a,b)=>{
   const x=b[0]-a[0],y=b[1]-a[1],d=Math.hypot(x,y);
   return d>1e-6?[-y/d,x/d]:null;
  };
  const edge=xy.flatMap((p,i)=>{
   const before=i?normal(xy[i-1],p):null,after=i<xy.length-1?normal(p,xy[i+1]):null;
   return [before,after].filter(Boolean).map(([x,y])=>record.draft.unproject([p[0]+sign*width*x,p[1]+sign*width*y]));
  });
  return edge.length>1?[...path,...edge.reverse()]:null;
 }
 function displayAreas(){
  const cur=activeLine(),row=record.row;
  let previous=savedPath,old=recordedWidths;
  if(old&&!previous)previous=rowAreaDraft(record.axis,old).nominal();
  const strips=['left','right'].flatMap(side=>[
   {key:side,side,path:layerVisibility[side]?sideStrip(cur,row[side],side):null},
   {key:'old-'+side,side,previous:true,path:layerVisibility.previous&&previous?sideStrip(previous,old?.[side],side):null}
  ]);
  return gisReview&&layerVisibility.previous&&savedPath?[...strips,{key:'gis-previous',kind:'line',path:savedPath,previous:true}]:strips;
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
 const cancel=q('[data-cancel]'),previewButton=q('[data-preview]'),close=q('[data-row-close]');
 const layerVisibility={line:true,left:true,right:true,previous:true};
 const layerButtons=[...dialog.querySelectorAll('[data-row-layer]')],reviewButtons=[...dialog.querySelectorAll('[data-row-review]')];
 for(const btn of reviewButtons)btn.onclick=()=>{
  if(busy)return;
  try{
   const row=ledgerValues();
   const value=n=>n==null?'ไม่มีข้อมูล':fmt(n)+' ม.';
   if(btn.dataset.rowReview==='compare'){
    prepare();
    layerVisibility.previous=true;layerButtons.find(el=>el.dataset.rowLayer==='previous').setAttribute('aria-pressed','true');
    basemap?.sync();
    if(preview)reviewResult.textContent='แสดงขอบเดิมด้วยเส้นประเมื่อมีข้อมูลเดิม ตรวจผลซ้ายและขวาด้านล่าง';
   }else if(btn.dataset.rowReview==='width'){
    reviewResult.textContent='ความกว้างจากบัญชี: ซ้าย '+value(row.left)+' · ขวา '+value(row.right)+' · รวม '+value(row.left==null||row.right==null?null:row.left+row.right);
   }else{
    const adjacent=getRows().filter(item=>item.id!==id&&item.id!==key&&[row.start,row.end].some(k=>k===item.start||k===item.end));
    reviewResult.textContent=adjacent.length?'พบรอยต่อกับ '+adjacent.length+' รายการ: '+adjacent.map(item=>station(item.start)+'–'+station(item.end)).join(', ')+' ระบบไม่แก้รายการข้างเคียง':'ไม่พบรายการบัญชีที่ใช้ กม. ต้นหรือปลายร่วมกับช่วงนี้';
   }
  }catch(error){reviewResult.textContent=error.message;}
 };
 for(const button of layerButtons)button.onclick=()=>{
  const layer=button.dataset.rowLayer;
  layerVisibility[layer]=!layerVisibility[layer];
  button.setAttribute('aria-pressed',String(layerVisibility[layer]));
  basemap?.sync();
 };
 const controls=[cancel,close,...layerButtons,...reviewButtons,resetBtn,previewButton,confirm,widthRefresh,widthHelp,startBtn,...dialog.querySelectorAll('[data-coordinate], [name=row-mode], [data-row-form], [data-row-apply-stations], [data-row-tool], [data-row-fit], [data-row-free] input, [data-row-edit]')];
 const setBusy=value=>{busy=value;dialog.toggleAttribute('aria-busy',value);controls.forEach(el=>el.disabled=value);changeSideFields();save.disabled=value||!canSave();syncToolbar();};
 if(gisInput)gisInput.onchange=async()=>{
  const file=gisInput.files?.[0];
  gisInput.value='';
  if(!file||busy||!gisAvailable())return;
  alert.textContent='';clear();
  gisStatus.textContent='กำลังอ่านไฟล์แนวเส้น…';
  setBusy(true);
  try{
   const extension=file.name.split('.').at(-1)?.toLowerCase(),format=extension==='zip'?'shapefile':extension;
   if(!['geojson','kml','kmz','shapefile'].includes(format)||file.size>24*1024*1024)throw Error('เลือก GeoJSON, KML, KMZ หรือ Shapefile ZIP ขนาดไม่เกิน 24 MB');
   const {importHighwayGis}=await import('./highway-gis-codec.js');
   const collection=await importHighwayGis(format,await file.arrayBuffer());
   if(!dialog.open||!gisAvailable())return;
   if(!sameGisLedger(ledgerValues()))throw Error('กรุณาคืนช่วง กม. และความกว้างเดิมก่อนนำเข้าแนวเส้น');
   const feature=collection.features[0],scope=gisScope();
   if(collection.features.length!==1||feature.geometry.type!=='LineString'||
      Object.entries(scope).some(([k,v])=>feature.properties[k]!==v))
    throw Error('ไฟล์ต้องมีแนวเดียวและอ้างอิงบัญชีเขตทาง สายทาง ตอน ช่วง กม. และฝั่งของรายการนี้ตรงกัน');
   const line=roundedPath(feature.geometry.coordinates);
   if(line.length>20000||line.some((point,i)=>i&&same(point,line[i-1])))throw Error('แนวที่นำเข้าเกินจำนวนจุดที่รองรับหรือมีจุดต่อกันซ้ำ ระบบไม่ตัดแนวให้เอง');
   const unchanged=same(line,roundedPath(savedPath));
   enterFreeMode();updateLine(line);gisReview=true;
   layerVisibility.previous=true;
   layerButtons.find(btn=>btn.dataset.rowLayer==='previous')?.setAttribute('aria-pressed','true');
   gisStatus.textContent=unchanged?'แนวจากไฟล์ตรงกับแนวเดิม ไม่ต้องบันทึกซ้ำ':
    'เส้นประสีเทา: แนวที่บันทึกเดิม · เส้นม่วง: แนวจากไฟล์ · กดตรวจพื้นที่ก่อนยืนยัน';
   basemap?.sync();
  }catch(error){if(dialog.open){gisStatus.textContent='ไม่ได้ใช้แนวจากไฟล์นี้';alert.textContent=error.message;}}
  finally{if(dialog.open)setBusy(false);}
 };
 if(gisExport)gisExport.onclick=async()=>{
  if(busy||!gisAvailable())return;
  alert.textContent='';setBusy(true);
  try{
   const {exportHighwayGis}=await import('./highway-gis-codec.js');
   if(!dialog.open||!gisAvailable())return;
   const scope=gisScope(),format=q('[data-row-gis-format]').value;
   const {bytes,mimeType,extension}=exportHighwayGis(format,{type:'FeatureCollection',features:[{
    type:'Feature',properties:scope,geometry:{type:'LineString',coordinates:savedPath}
   }]});
   const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','_').replaceAll(':','');
   const url=URL.createObjectURL(new Blob([bytes],{type:mimeType})),link=document.createElement('a');
   link.href=url;link.download='บัญชีเขตทาง_'+[scope.route_code,scope.section_code,station(scope.km_start_m),station(scope.km_end_m)].join('-')+'_'+stamp+'.'+extension;
   link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){if(dialog.open)alert.textContent=error.message;}
  finally{if(dialog.open)setBusy(false);}
 };
 const basisMatches=proof=>{
  const b=proof?.expected?.basis;
  const registry=record.axis.registryDirection==='reversed'?record.axis.line.slice().reverse():record.axis.line;
  return proof?.supportsRowMapEditorV2===true&&proof.status==='ready'&&typeof proof.expected?.scopeVersion==='string'&&typeof proof.expected?.widthEvidenceVersion==='string'&&typeof proof.expected?.sectionBasisIdentity==='string'&&b?.sectionId===published.section&&
   b.sourceSystem===record.axis.sourceSystem&&b.sourceGeometryRevision===record.axis.revision&&b.kmDirectionStatus===record.axis.registryDirection&&
   b.kmStartM===stationStart&&b.kmEndM===stationEnd&&same(proof.reference?.coordinates,registry);
 };
 const fromResponse=row=>({...published,start:row.kmStartM,end:row.kmEndM,side:'both',left:row.leftWidthM,right:row.rightWidthM});
 function storedGeometry(row){
  const placed=row.placement;
  return placed?.status==='current'&&placed.sourceGeometryRevision===record.axis.revision&&
   placed.geometry?.type==='LineString'&&Array.isArray(placed.geometry.coordinates)&&placed.geometry.coordinates.length>=2&&
   placed.geometry.coordinates.every(valid)?placed.geometry.coordinates:null;
 }
 function applyProof(proof){
  expected=proof.maySave===true?proof.expected:null;verifiedBasis=proof.manualWidthBasis;save.textContent=expected?'บันทึกบัญชีเขตทาง':'ยังไม่เปิดบันทึกตอนนี้';save.disabled=!canSave();
  if(!proof.row){hasSavedGeometry=false;savedPath=null;showWidth(record.row);syncToolbar();syncMapStatus();return;}
  const prior=fromResponse(proof.row),path=storedGeometry(proof.row);recordedWidths=prior;
  hasSavedGeometry=Boolean(path);savedPath=path?structuredClone(path):null;
  const calibrated=rowAreaDraft(record.axis,prior);
  const priorEnds=path?[path[0],path.at(-1)]:calibrated.defaults;
  baseline={results:Object.fromEntries(['left','right'].map(side=>{
   const result=calibrated.measure(priorEnds,side);
   return [side,path&&!same(roundedPath(path),calibrated.nominal())&&result.width>0?{status:'unverified',width:result.width}:result];
  }))};
  if(!touched){
   installLedger(prior,{resetGeometry:true});fillLedger(prior);changeSideFields();
   if(path){
    const manualSaved=!same(roundedPath(path),calibrated.nominal());
    mode=manualSaved?'free':'road';
    q('[name=row-mode][value='+mode+']').checked=true;
    q('[data-row-free]').hidden=mode!=='free';
    if(mode==='free')activeTool='move';
    draftLine=structuredClone(path);endpoints=[draftLine[0],draftLine.at(-1)];
    inputs();paint();basemap?.sync();
   }
   status.textContent=path?'เปิดแนวที่บันทึกไว้ในบัญชีเขตทาง':
    proof.row.placement?.status==='stale'?'แนวทะเบียนหรือหลักฐานความกว้างเปลี่ยน ไม่แสดงแนวที่บันทึกไว้เดิม กรุณาตรวจใหม่':
    proof.row.geometry?'คงข้อมูลรูปทรงเดิมไว้ แสดงแนวทะเบียนสำหรับจัดการตำแหน่งแยกต่างหาก':'ยังไม่มีแนวที่บันทึก ใช้แนวทะเบียนเป็นจุดเริ่มต้น';
  }
  showWidth(record.row);compare();syncToolbar();syncMapStatus();basemap?.sync();
 }
 async function restore(){
  if(!readRecord||!saveRecord)return;
  try{const proof=await readRecord(key);if(dialog.open&&basisMatches(proof)){if(proof.row)latestReadback=proof;applyProof(proof);}}
  catch{ /* Leave preview visible if the required capability is unavailable. */ }
 }
 previewButton.onclick=()=>{if(!busy)prepare();};
 cancel.onclick=close.onclick=()=>{if(!busy)dialog.close();};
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
      row.kmStartM!==proposed.km_start_m||row.kmEndM!==proposed.km_end_m||
      row.leftWidthM!==proposed.row_width_left_m||row.rightWidthM!==proposed.row_width_right_m)throw Error('ยังตรวจยืนยันรายการไม่ได้');
   if(gisReview)gisStatus.textContent='บันทึกและอ่านแนวจากไฟล์กลับมาแล้ว';
   latestReadback=reopened;savedSinceOpen=true;key=newId;preview=null;gisReview=false;cancel.textContent='ปิด';
   baseline={results:Object.fromEntries(['left','right'].map(side=>[side,record.draft.measure(endpoints,side)]))};
   applyProof(reopened);compare();status.textContent='บันทึกบัญชีเขตทางแล้วและเปิดอ่านกลับได้ แนวทะเบียนเดิมไม่ถูกแก้ · ดูบน Longdo หน้าทะเบียนได้';
   void onSaved?.()?.catch?.(()=>{});
  }catch(error){
   const message=String(error?.message||'');
   if(/หลักฐานความกว้าง|บัญชีหรือแนวอ้างอิงเปลี่ยน/.test(message)){
    preview=null;expected=null;verifiedBasis=null;
    status.textContent='ไม่ได้บันทึกบัญชีเขตทาง';alert.textContent='ข้อมูลหรือหลักฐานอ้างอิงเปลี่ยน กรุณาตรวจหลักฐานล่าสุดแล้วตรวจพื้นที่อีกครั้ง';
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
 dialog.addEventListener('close',()=>{basemap?.destroy();dialog.remove();(opener??focused)?.focus();onClose?.(latestReadback,savedSinceOpen);},{once:true});
 inputs();paint();clear();changeSideFields();showWidth(record.row);syncToolbar();syncMapStatus();touched=false;document.body.append(dialog);dialog.showModal();
 const mapContainer=q('[data-row-basemap]');
 basemap=mountRowLeafletEditor(mapContainer,{line:record.axis.line,tileUrl,
  getEndpoints:()=>endpoints,getFocusPath:()=>[...activeLine(),...endpoints],
  getAreaLayers:displayAreas,getShowLine:()=>layerVisibility.line,
  getDraftPath:()=>draftLine||preview?activeLine():null,getEditPath:()=>mode==='free'?activeLine():null,
  getActiveTool:()=>activeTool,
  getSelectedIndex:()=>mode==='free'?(cutAnchor??selectedVertex()):null,
  onMapClick:point=>{
   if(busy||mode!=='free'||!['add','extend'].includes(activeTool))return;
   alert.textContent='';
   try{
    const pts=activeLine().map(p=>p.slice());
    if(activeTool==='extend'){
     updateLine([...pts,point]);basemap?.focus(false);return;
    }
    const insertIdx=nearestSegmentInsertIndex(pts,point);
    const changed=editRowLeafletPath(pts,{type:'insert',index:insertIdx,point});
    if(changed){q('[data-row-vertex]').value=insertIdx+1;updateLine(changed);}
   }catch(e){alert.textContent=e.message;}
  },
  onVertex:event=>{
   if(busy||mode!=='free')return;
   alert.textContent='';
   if(event.type==='select'){q('[data-row-vertex]').value=event.index+1;syncToolbar();basemap?.sync();return;}
   if(event.type==='cut-pick'){
    const pts=activeLine();
    if(event.index<1||event.index>=pts.length-1){alert.textContent='ช่วงที่ตัดต้องอยู่ภายในแนว และไม่รวมจุด A หรือ B';return;}
    if(cutAnchor==null){
     cutAnchor=event.index;q('[data-row-vertex]').value=cutAnchor+1;q('[data-row-cut-end]').value='';
     syncToolbar();basemap?.sync();return;
    }
    const start=Math.min(cutAnchor,event.index),end=Math.max(cutAnchor,event.index);
    cutAnchor=null;q('[data-row-vertex]').value=start+1;q('[data-row-cut-end]').value=end+1;
    try{const changed=editRowLeafletPath(pts,{type:'cut',index:start,end});if(changed)updateLine(changed);}catch(e){alert.textContent=e.message;}
    return;
   }
   try{
    const pts=activeLine();
    if(event.type==='remove'&&(event.index<1||event.index>=pts.length-1))throw Error('เลือกลำดับภายในแนวที่แก้ ห้ามลบจุดต้นหรือจุดปลาย');
    const changed=editRowLeafletPath(pts,event);
    if(changed){
     if(event.index>=1&&event.index<changed.length-1)q('[data-row-vertex]').value=event.index+1;
     updateLine(changed);
    }
   }catch(e){alert.textContent=e.message;}
  },
  onEndpointMotion:(i,next)=>{
   if(busy||!valid(next))return;
   const field=q('[data-coordinate="'+i+'"]');
   if(field){field.value=[next[1],next[0]].map(n=>+n.toFixed(8)).join(', ');delete field.dataset.changed;}
  },
  onEndpoint:(i,next)=>{
   if(busy||!valid(next))return;
   const old=endpoints[i];endpoints[i]=next;
   try{paint();}catch{endpoints[i]=old;return;}
   const field=q('[data-coordinate="'+i+'"]');
   field.value=[next[1],next[0]].map(n=>+n.toFixed(8)).join(', ');
   delete field.dataset.changed;clear();
  },
  onState:state=>{
   mapState=state;
   mapContainer.hidden=state==='fallback';
   if(state!=='ready'&&preview?.payload?.path_witness){clear();alert.textContent=osmNotice;}
   svg.style.display=state==='fallback'?'':'none';
   for(const button of layerButtons)button.disabled=busy||state==='fallback';
   syncToolbar();syncMapStatus();
  }
 });
 for(const button of fitButtons)button.onclick=()=>basemap?.focus(button.dataset.rowFit==='full');
 void restore();
}
