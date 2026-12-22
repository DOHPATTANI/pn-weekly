import {smartChoiceField,bindSmartChoice} from './contract-controls-page.js';
import {clipHighwayReference,makeHighwayStationReference} from './roadnet.js';
import {editRowLeafletPath,mountRowLeafletEditor,mountRowLineToolbar,parseHighwayPastedPoint as pastedPoint} from './row-leaflet.js';
const RAD=Math.PI/180,EARTH=6371008.8;
const fmt=n=>Number.isFinite(n)?n.toLocaleString('th-TH',{maximumFractionDigits:1}):'–';
const station=n=>Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const roundedPath=points=>points.map(p=>p.map(n=>+n.toFixed(8)));
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export {parseHighwayPastedPoint as pastedPoint} from './row-leaflet.js';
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
 const {line,points,cum,project,unproject,from,to,defaults}=makeHighwayStationReference(axis,row);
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
export function openRowMapEditorV2({getRows,getAxis,id,opener,readRecord,saveRecord,sectionOnly=false,onSaved,onClose,onVerifyReference,tileUrl,longdoApiKey,scopeOptions,onScopeChange,icon=()=>''}){
 const row=getRows().find(item=>item.id===id),axis=row&&getAxis(row.section);
 if(!axis)throw Error('ไม่พบแนวทะเบียนของตอนควบคุม');
 let record={row,axis,draft:rowAreaDraft(axis,row),needsReview:false};
 if(record.axis.mode!=='provisional-registry')throw Error('ไม่พบแนวอ้างอิงชั่วคราว');
 const published=record.row;
 const stationStart=record.axis.anchors[0].km,stationEnd=record.axis.anchors.at(-1).km;
 let latestReadback=null,savedSinceOpen=false,key=sectionOnly?null:id,recordedWidths=null,verifiedBasis=null;
 let mode='road',activeTool='move',cutAnchor=null,mapState='loading',hasSavedGeometry=false,savedPath=null;
 let gisReview=false;
 let draftLine=null,history=[],future=[],confirming=false,endpoints=structuredClone(record.draft.endpoints),preview=null,baseline=null,expected=null,busy=false,touched=false;
 let scopeSwitching=false,scopeChanged=false;
 const focused=document.activeElement, dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','row-area-title');
 dialog.classList.add('hw-row-map-dialog');
 dialog.innerHTML=`<div class="hw-row-map-body">
<header class="hw-row-map-header">
 <div><h2 id="row-area-title">${sectionOnly?'เพิ่มช่วงเขตทาง':'จัดการพื้นที่บัญชีเขตทาง'}</h2></div>
 <div class="hw-row-editor-header-actions"><button type="button" class="hw-row-editor-close" data-row-close aria-label="ปิดหน้าต่าง">${icon('close')||'×'}</button></div>
 </header>
 <div class="hw-row-map-scope">
  <div class="hw-row-editor-scope-grid">
   ${!sectionOnly&&scopeOptions&&onScopeChange?smartChoiceField('หมายเลขทางหลวงและตอนควบคุม','row-scope-section','rowScopeSection',row.section)+smartChoiceField('แถวบัญชีที่กำลังตรวจ','row-scope-ledger','rowScopeLedger',id):`<div><span>หมายเลขทางหลวงและตอนควบคุม</span><p class="hw-row-editor-scope-value" data-row-scope-section></p></div><div><span>ช่วงเขตทางที่กำหนด</span><p class="hw-row-editor-scope-value" data-row-scope-ledger></p></div>`}
  </div>
  <p data-station hidden></p>
 </div>
 <div class="hw-row-map-rail" aria-label="เครื่องมือเขตทาง" tabindex="0">
 <fieldset class="hw-row-editor-group" data-row-ledger-fields><legend>พิกัด A/B</legend>
 <div class="hw-row-editor-stations" ${sectionOnly?'':'hidden'}>
  <label>กม. เริ่มต้น <input data-row-form="start" inputmode="decimal" required></label>
  <label>กม. สิ้นสุด <input data-row-form="end" inputmode="decimal" required></label>
 </div>
  <div class="hw-row-editor-coordinates">
   <label><span><b data-row-coordinate-label="0">A</b> จุดเริ่มต้น</span><input data-coordinate="0" aria-label="พิกัดจุด A" placeholder="ละติจูด, ลองจิจูด"></label>
   <label><span><b data-row-coordinate-label="1">B</b> จุดสิ้นสุด</span><input data-coordinate="1" aria-label="พิกัดจุด B" placeholder="ละติจูด, ลองจิจูด"></label>
  </div>
 <h3>ความกว้างบัญชีเขตทาง</h3>
 <div class="hw-row-editor-widths">
  <label class="hw-row-editor-width is-left">ซ้ายทาง (ม.) <input data-row-form="left" type="number" min="0" max="10000" step=".01"></label>
  <label class="hw-row-editor-width is-right">ขวาทาง (ม.) <input data-row-form="right" type="number" min="0" max="10000" step=".01"></label>
 </div>
  <button type="button" class="btn" ${sectionOnly?'':'hidden'} data-row-apply-stations>${icon('open')}โหลดแนวตามช่วง กม.</button>
 </fieldset>
 <section class="hw-row-editor-group" data-row-map-toolbar aria-label="แถบเครื่องมือจัดการแนวบนแผนที่">
  <div hidden class="hw-row-editor-modes" role="radiogroup" aria-label="โหมดจัดการแนว">
   <label><input type="radio" name="row-mode" value="road" checked> ตามแนวทะเบียน</label>
   <label><input type="radio" name="row-mode" value="free"> วาด / แก้ไขอิสระ</label>
  </div>
  <button type="button" class="btn primary" data-row-start aria-pressed="false">สร้างแนวใหม่</button>
  <div class="hw-row-editor-actions" role="group" aria-label="ตำแหน่งและแนวถนน">
   <button type="button" class="btn" data-row-pin="0">ปัก A</button>
   <button type="button" class="btn" data-row-pin="1">ปัก B</button>
   <button type="button" class="btn" data-row-snap-road disabled>${icon('map')}เกาะแนวถนน</button>
  </div>
  <div class="hw-row-editor-tools" role="group" aria-label="เครื่องมือปรับแนวเส้น">
   <button type="button" class="btn" data-row-tool="move" aria-pressed="false">${icon('edit')}ย้ายจุด</button>
   <button type="button" class="btn" data-row-tool="add" aria-pressed="false">${icon('add')}เพิ่มจุดดัด</button>
   <button type="button" class="btn" data-row-tool="remove" aria-pressed="false">${icon('delete')}ลบจุดดัด</button>
   <button type="button" class="btn" data-row-tool="cut" aria-pressed="false">${icon('tools')}ตัดเส้น</button>
   <button type="button" class="btn" data-row-tool="extend" aria-pressed="false">${icon('transfer')}ต่อเส้น</button>
  </div>
  <div class="hw-row-editor-actions" role="group" aria-label="ประวัติการแก้แนว">
       <button type="button" class="btn" data-row-junction="0">${icon('transfer')}เชื่อมช่วงก่อน</button>
    <button type="button" class="btn" data-row-junction="1">${icon('transfer')}เชื่อมช่วงถัดไป</button>
    <button type="button" class="btn" data-row-bend-tool>${icon('tools')}ดัดเส้น</button>
   <button type="button" class="btn" data-row-edit="undo">${icon('history')}ย้อนกลับ</button>
   <button type="button" class="btn" data-row-edit="redo">${icon('retry')}ทำซ้ำ</button>
   <button type="button" class="btn" data-row-reset>${icon('retry')}คืนแนวเดิม</button>
  </div>
  <h3>แผนที่และแนวอ้างอิง</h3>
  <div class="hw-row-editor-actions" data-row-map-tools>
   <button type="button" class="btn" data-row-fit="draft">${icon('map')}ซูมช่วง A–B</button>
   <button type="button" class="btn" data-row-fit="full">${icon('map')}ดูแนวเดิมทั้งตอน</button>
  </div>
  ${sectionOnly?'':`<fieldset class="hw-row-editor-group" data-row-gis-tools>
   <legend>ไฟล์แนวเขตทางของรายการนี้</legend>
   <input type="file" accept=".geojson,.kml,.kmz,.zip" data-row-gis-import hidden disabled>
   <p class="sub" data-row-gis-status aria-live="polite"></p>
  </fieldset>`}
  <p class="sub" data-row-toolbar-reason hidden></p>
 </section>
 <details class="hw-row-precise-tools" data-row-precise><summary>แก้ตามลำดับจุด</summary><fieldset data-row-free hidden style="margin:.6rem 0;border:1px solid var(--border);border-radius:var(--radius-sm);padding:var(--space-2) var(--space-3);background:var(--bg-elevated)"><legend>แก้ตามลำดับจุด</legend>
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
 </fieldset></details>
 ${sectionOnly?'<p>หากยังไม่มีข้อมูลความกว้างเขตทาง กรุณากรอกจากข้อมูลจริงก่อนบันทึก</p>':''}

   <button type="button" class="btn" data-row-verify-reference hidden>ตรวจแนวอ้างอิงของตอนนี้</button>
  <h3>สรุปพื้นที่ซ้าย–ขวา</h3>
<div aria-label="เปรียบเทียบพื้นที่" class="hw-row-editor-widths hw-row-editor-comparison">
 <section><h3>ซ้ายทาง</h3><p data-side="left"></p></section><section><h3>ขวาทาง</h3><p data-side="right"></p></section></div>
 </div>
 <section class="hw-row-map-surface" aria-label="แผนที่เขตทาง">
     <details class="hw-row-layers">
    <summary class="btn" title="ชั้นแผนที่" aria-label="ชั้นแผนที่"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m2 8 10-5 10 5-10 5-10-5Zm0 4 10 5 10-5M2 16l10 5 10-5"/></svg></summary>
    <div class="hw-row-map-layers" role="group" aria-label="ชั้นข้อมูลบนแผนที่">
     <button type="button" class="btn" data-row-layer="line" aria-pressed="true">${icon('map')}แนวกึ่งกลาง</button>
     <button type="button" class="btn" data-row-layer="previous" aria-pressed="true">${icon('eye')}ขอบเดิม</button>
    </div>
   </details>
<div data-row-basemap aria-label="แผนที่ OpenStreetMap และแนวเขตทาง" hidden></div>
 <svg role="group" aria-label="แผนผังสำรองจุดแนวกึ่งกลาง" viewBox="0 0 320 110" style="width:100%;touch-action:none;background:#edf4f7">
 <polyline fill="none" stroke="#365776" stroke-width="3"/><circle data-point="0" cx="0" cy="0" r="11" fill="#105d66"/><circle data-point="1" cx="0" cy="0" r="11" fill="#703988"/>
 </svg>
  <p data-row-map-status role="status" aria-live="polite"></p>
 </section>
<p class="hw-row-map-feedback" role="status" aria-live="polite"></p><p class="hw-row-map-feedback" role="alert"></p>
 <div data-row-area-footer role="group" aria-label="คำสั่งบัญชีเขตทาง"><div class="hw-editor-footer-files">${sectionOnly?'':`<button type="button" class="btn hw-gis-icon-btn" aria-label="นำเข้า" title="นำเข้า" data-row-gis-open disabled>${icon('import')}</button><details class="file-menu hw-gis-export-menu" data-row-gis-export><summary class="btn hw-gis-icon-btn" aria-label="ส่งออก" title="ส่งออก" aria-disabled="true">${icon('export')}</summary><div class="file-menu-items" aria-label="รูปแบบส่งออก"><button type="button" class="btn" data-row-gis-format="geojson">GeoJSON</button><button type="button" class="btn" data-row-gis-format="shapefile">Shapefile ZIP</button><button type="button" class="btn" data-row-gis-format="kml">KML</button><button type="button" class="btn" data-row-gis-format="kmz">KMZ</button></div></details>`}</div><div class="hw-editor-footer-actions"><button class="btn" data-cancel>${icon('close')}ยกเลิก</button><button class="btn" data-preview>${icon('eye')}ตรวจพื้นที่</button><button class="btn primary" data-save disabled>ยังไม่เปิดบันทึกบัญชี</button><button class="btn primary" data-confirm-save hidden>${icon('save')}ยืนยันบันทึกบัญชีเขตทาง</button></div></div>
</div>`;
 const panel=dialog.querySelector('[data-row-map-toolbar]');
 const header=dialog.querySelector('.hw-row-editor-header-actions');
 const rail=dialog.querySelector('.hw-row-map-rail');
 const fitGroup=panel.querySelector('[data-row-map-tools]');
 const referenceSection=document.createElement('section');
 referenceSection.className='hw-row-editor-group';
 referenceSection.append(fitGroup.previousElementSibling,fitGroup);
 rail.append(referenceSection);
 header.prepend(panel.querySelector('[data-row-start]'));
  const gis=panel.querySelector('[data-row-gis-tools]');if(gis)rail.append(gis);
  const selectors={a:'[data-row-pin="0"]',b:'[data-row-pin="1"]',move:'[data-row-tool=move]',add:'[data-row-tool=add]',snap:'[data-row-snap-road]',remove:'[data-row-tool=remove]',bend:'[data-row-bend-tool]',cut:'[data-row-tool=cut]',extend:'[data-row-tool=extend]',previous:'[data-row-junction="0"]',next:'[data-row-junction="1"]',undo:'[data-row-edit=undo]',redo:'[data-row-edit=redo]',restore:'[data-row-reset]'};
  mountRowLineToolbar(dialog.querySelector('.hw-row-map-surface'),panel,Object.fromEntries(Object.entries(selectors).map(([key,selector])=>[key,panel.querySelector(selector)])),icon);
  panel.querySelectorAll('.hw-row-editor-actions,.hw-row-editor-tools').forEach(el=>{if(!el.firstElementChild)el.remove();});
 let pinEndpoint=null;
 const q=s=>dialog.querySelector(s),svg=q('.hw-row-map-surface > svg'),alert=q('[role=alert]'),status=q('p[role=status]:not([data-row-map-status])'),save=q('[data-save]');
 const gisInput=q('[data-row-gis-import]'),gisOpen=q('[data-row-gis-open]'),gisExport=q('[data-row-gis-export]'),gisStatus=q('[data-row-gis-status]');
 const canImportGis=()=>Boolean(gisInput&&scopeMatches()&&expected&&recordedWidths&&key);
 const canExportGis=()=>Boolean(gisInput&&scopeMatches()&&key&&recordedWidths);
 const gisScope=()=>({dataset:'row',route_code:record.axis.routeCode,section_code:record.axis.sectionCode,
  km_start_m:recordedWidths.start,km_end_m:recordedWidths.end,side:'both'});
 function sameGisLedger(row){
  return recordedWidths&&['start','end','left','right','side'].every(k=>row[k]===recordedWidths[k]);
 }
 function syncGis(){
  if(!gisInput)return;
  gisInput.disabled=busy||!canImportGis();if(gisOpen)gisOpen.disabled=gisInput.disabled;
  const disabled=busy||!canExportGis();
  q('[data-row-gis-export] > summary').setAttribute('aria-disabled',String(disabled));
  if(disabled)gisExport.open=false;
  if(!busy&&!gisReview){
   gisStatus.textContent='';
  }
 }
 const startBtn=q('[data-row-start]'),toolbarReason=q('[data-row-toolbar-reason]'),mapTools=q('[data-row-map-tools]'),resetBtn=q('[data-row-reset]');
 const toolButtons=[...dialog.querySelectorAll('[data-row-tool]')],fitButtons=[...mapTools.querySelectorAll('[data-row-fit]')];
 const undoBtn=q('[data-row-edit="undo"]'),redoBtn=q('[data-row-edit="redo"]');
 const formField=k=>q('[data-row-form="'+k+'"]');
 function updateStationText(){
  if(q('[data-row-scope-section]'))q('[data-row-scope-section]').textContent='ทล. '+record.axis.routeCode+' / '+record.axis.sectionCode+' · กม. '+station(stationStart)+'–'+station(stationEnd);
  if(q('[data-row-scope-ledger]'))q('[data-row-scope-ledger]').textContent='กม. '+station(record.row.start)+'–'+station(record.row.end);
  q('[data-row-coordinate-label="0"]').textContent='A · กม. '+station(record.row.start);
  q('[data-row-coordinate-label="1"]').textContent='B · กม. '+station(record.row.end);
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
   statusEl.textContent='';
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
    const hasLine=activeLine().length>=2;
  q('[data-row-snap-road]').disabled=busy||!hasLine||mapState!=='ready'||!scopeMatches();
  startBtn.textContent='สร้างแนวเส้นใหม่';
  startBtn.hidden=hasLine;startBtn.disabled=busy||hasLine||mapState!=='ready';
  for(const btn of dialog.querySelectorAll('[data-row-junction]'))btn.disabled=busy||!readRecord||!hasLine;
q('[data-row-bend-tool]').disabled=busy||!scopeMatches()||mapState!=='ready';
  for(const btn of dialog.querySelectorAll('[data-row-pin]')){
   btn.disabled=busy||!scopeMatches()||mapState!=='ready';
   btn.setAttribute('aria-pressed',String(String(pinEndpoint)===btn.dataset.rowPin));
  }
  startBtn.setAttribute('aria-pressed',String(mode==='free'));
  startBtn.classList.toggle('primary',mode!=='free');
  for(const btn of toolButtons){
   const t=btn.dataset.rowTool,enabled=!busy&&mapState==='ready'&&hasLine&&scopeMatches();
   btn.disabled=!enabled;
   btn.setAttribute('aria-pressed',String(enabled&&activeTool===t));
   btn.classList.toggle('primary',enabled&&activeTool===t);

  }
  undoBtn.disabled=busy||mode!=='free'||history.length===0;

  redoBtn.disabled=busy||mode!=='free'||future.length===0;

  resetBtn.disabled=busy||mode!=='free';
  for(const btn of fitButtons){
   btn.disabled=busy||mapState!=='ready';

  }
  if(mode!=='free'){
       toolbarReason.textContent='เลือกเครื่องมือเพื่อปรับแนวทะเบียนเป็นร่าง';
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
   function showWidth(row){return rowVerifiedWidthChoice(verifiedBasis,row);}
const boundsFor=(row,verified)=>{
  const side=(r,k)=>r&&Number.isFinite(r[k])?r[k]:0;
  const limits={left:verified.leftWidthM,right:verified.rightWidthM};
  return Object.fromEntries(['left','right'].map(k=>[k,key?Math.min(side(row,k),side(recordedWidths,k),side(limits,k)):Math.min(side(row,k),side(limits,k))]));
 };
 function resetConfirm(){confirming=false;confirm.hidden=true;save.hidden=false;}
 const widthComplete=r=>r.left!==null&&r.right!==null&&(r.left+r.right)>0;
 const scopeMatches=()=>!scopeSection||(scopeSection.value===published.section&&scopeRow.value===id);
 const canSave=()=>!!(scopeMatches()&&expected&&saveRecord&&preview?.payload);
 const description=n=>!n?'ยังไม่มีข้อมูลเดิม':n.status==='outside'?'ไม่ครอบคลุมฝั่งนี้':n.status==='unknown'?'ไม่ทราบความกว้าง':n.status==='unverified'?'พิกัดที่แก้ยังไม่ยืนยัน ไม่คำนวณพื้นที่':fmt(n.width)+' ม. · ประมาณ '+fmt(n.area)+' ตร.ม.';
 function compare(){
  for(const side of ['left','right']) q('[data-side="'+side+'"]').textContent='เดิม: '+description(baseline?.results[side])+' | ผลตรวจ: '+(preview?description(preview.results[side]):'รอตรวจพื้นที่');
 }
 function clear(){
  resetConfirm();verifyRef.hidden=true;touched=true;preview=null;save.disabled=true;compare();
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
 function enterFreeMode(markDirty=true){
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
  if(markDirty)clear();syncToolbar();syncMapStatus();basemap?.sync();
 }
 function showMode(next){
  if(next==='free'){enterFreeMode();return;}
  gisReview=false;
  mode='road';q('[name=row-mode][value=road]').checked=true;q('[data-row-free]').hidden=true;
  cutAnchor=null;draftLine=null;history=[];future=[];
  clear();syncToolbar();syncMapStatus();basemap?.sync();
 }
 startBtn.onclick=()=>{if(!startBtn.disabled){enterFreeMode();activeTool='pin';pinEndpoint=0;syncToolbar();basemap?.sync();}};
 for(const btn of dialog.querySelectorAll('[data-row-pin]'))btn.onclick=()=>{
  if(btn.disabled)return;
  if(pinEndpoint===Number(btn.dataset.rowPin)){cancelPin();return;}
  enterFreeMode(false);pinEndpoint=Number(btn.dataset.rowPin);activeTool='pin';
  status.textContent='คลิกบนแผนที่เพื่อปักจุด '+(pinEndpoint===0?'A':'B');syncToolbar();basemap?.sync();
 };
   q('[data-row-precise]').ontoggle=()=>{if(q('[data-row-precise]').open&&!busy)enterFreeMode(false);};
  function cancelPin(){pinEndpoint=null;activeTool='move';status.textContent='ยกเลิกการปักหมุด';syncToolbar();basemap?.sync();}
  q('[data-row-bend-tool]').onclick=()=>{
  if(busy)return;enterFreeMode();activeTool='move';pinEndpoint=null;
  status.textContent='ลากเครื่องหมาย + บนแนวเส้นเพื่อสร้างจุดดัด';syncToolbar();basemap?.sync();
 };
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
  if(btn.disabled)return;enterFreeMode();activeTool=btn.dataset.rowTool;pinEndpoint=null;cutAnchor=null;alert.textContent='';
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
  try{showWidth(ledgerValues());}catch{}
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
   if(gisReview&&savedPath&&same(path,roundedPath(savedPath))){clear();status.textContent='แนวจากไฟล์ตรงกับแนวเดิม ไม่ต้องบันทึกซ้ำ';return;}
   const edited=!same(path,nominal);
   if(!certifyManual(edited))return;
   const match=showWidth(r), manual=edited&&match.proof?rowWidthWitness(nominal,path,boundsFor(r,match.proof)):null;
   if(edited)for(const side of ['left','right']){
    const item=results[side];if(item?.width>0)results[side]={status:'unverified',width:item.width};
   }
   if(!widthComplete(r))alert.textContent='ยังไม่มีข้อมูลความกว้างเขตทางครบตามฝั่ง กรุณากรอกค่าจริงก่อนบันทึก';
   else if(edited&&!match.proof)alert.textContent=match.state==='conflict'?'พบข้อมูลอ้างอิงทับซ้อน ยังบันทึกแนวที่แก้ไม่ได้':'ยังไม่มีข้อมูลอ้างอิงยืนยันความกว้างสำหรับแนวที่แก้ ดูร่างได้ แต่ยังไม่บันทึก';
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
  return (gisReview||draftLine||preview)&&layerVisibility.line&&layerVisibility.previous&&savedPath?[...strips,{key:'gis-previous',kind:'line',path:savedPath,previous:true}]:strips;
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
 const scopeSection=q('[name=rowScopeSection]'),scopeRow=q('[name=rowScopeLedger]');
 const scopeSectionChoice=scopeSection&&bindSmartChoice(dialog,'row-scope-section',scopeSection);
 const scopeRowChoice=scopeRow&&bindSmartChoice(dialog,'row-scope-ledger',scopeRow);
 const scopeTriggers=[q('#row-scope-section-trigger'),q('#row-scope-ledger-trigger')].filter(Boolean);
 const layerVisibility={line:true,left:true,right:true,previous:true};
  const layerButtons=[...dialog.querySelectorAll('[data-row-layer]')];
for(const button of layerButtons)button.onclick=()=>{
  const layer=button.dataset.rowLayer;
  layerVisibility[layer]=!layerVisibility[layer];
  button.setAttribute('aria-pressed',String(layerVisibility[layer]));
  basemap?.sync();
 };
 const controls=[cancel,close,...scopeTriggers,...layerButtons,resetBtn,previewButton,confirm,startBtn,...dialog.querySelectorAll('[data-coordinate], [name=row-mode], [data-row-form], [data-row-apply-stations], [data-row-tool], [data-row-fit], [data-row-free] input, [data-row-edit]')];
 const setBusy=value=>{busy=value;dialog.toggleAttribute('aria-busy',value);controls.forEach(el=>el.disabled=value);changeSideFields();save.disabled=value||!canSave();previewButton.disabled=value||!scopeMatches();syncToolbar();};
 if(gisOpen)gisOpen.onclick=()=>{if(!gisOpen.disabled)gisInput?.click();};
 if(gisInput)gisInput.onchange=async()=>{
  const file=gisInput.files?.[0];
  gisInput.value='';
  if(!file||busy||!canImportGis())return;
  alert.textContent='';clear();
  gisStatus.textContent='กำลังอ่านไฟล์แนวเส้น…';
  setBusy(true);
  try{
   const extension=file.name.split('.').at(-1)?.toLowerCase(),format=extension==='zip'?'shapefile':extension;
   if(!['geojson','kml','kmz','shapefile'].includes(format)||file.size>24*1024*1024)throw Error('เลือก GeoJSON, KML, KMZ หรือ Shapefile ZIP ขนาดไม่เกิน 24 MB');
   const {importHighwayGis}=await import('./highway-gis-codec.js');
   const collection=await importHighwayGis(format,await file.arrayBuffer());
   if(!dialog.open||!canImportGis())return;
   if(!sameGisLedger(ledgerValues()))throw Error('กรุณาคืนช่วง กม. และความกว้างเดิมก่อนนำเข้าแนวเส้น');
   const feature=collection.features[0],scope=gisScope();
   if(collection.features.length!==1||feature.geometry.type!=='LineString'||
      Object.entries(scope).some(([k,v])=>feature.properties[k]!==v))
    throw Error('ไฟล์ต้องมีแนวเดียวและอ้างอิงบัญชีเขตทาง สายทาง ตอน ช่วง กม. และฝั่งของรายการนี้ตรงกัน');
   const line=roundedPath(feature.geometry.coordinates);
   if(line.length>20000||line.some((point,i)=>i&&same(point,line[i-1])))throw Error('แนวที่นำเข้าเกินจำนวนจุดที่รองรับหรือมีจุดต่อกันซ้ำ ระบบไม่ตัดแนวให้เอง');
   const unchanged=Boolean(savedPath&&same(line,roundedPath(savedPath)));
   enterFreeMode();updateLine(line);gisReview=true;
   layerVisibility.previous=true;
   layerButtons.find(btn=>btn.dataset.rowLayer==='previous')?.setAttribute('aria-pressed','true');
   gisStatus.textContent=unchanged?'แนวจากไฟล์ตรงกับแนวเดิม ไม่ต้องบันทึกซ้ำ':
    (savedPath?'เส้นประ: แนวเดิม · ':'')+'เส้นม่วง: แนวจากไฟล์ · กดตรวจพื้นที่ก่อนยืนยัน';
   basemap?.sync();
  }catch(error){if(dialog.open){gisStatus.textContent='ไม่ได้ใช้แนวจากไฟล์นี้';alert.textContent=error.message;}}
  finally{if(dialog.open)setBusy(false);}
 };
 if(gisExport){const exportTrigger=gisExport.querySelector('summary');
 exportTrigger.onclick=e=>{if(exportTrigger.getAttribute('aria-disabled')==='true')e.preventDefault();};
 dialog.addEventListener('click',e=>{if(gisExport.open&&!gisExport.contains(e.target))gisExport.open=false;});
 gisExport.addEventListener('keydown',e=>{if(e.key==='Escape'&&gisExport.open){e.preventDefault();e.stopPropagation();gisExport.open=false;exportTrigger.focus();}});
 for(const option of gisExport.querySelectorAll('[data-row-gis-format]'))option.onclick=()=>{gisExport.open=false;exportTrigger.focus();void exportRowGis(option.getAttribute('data-row-gis-format'));};}
 async function exportRowGis(format){
  if(busy||!canExportGis())return;
  alert.textContent='';setBusy(true);
  try{
   const {exportHighwayGis}=await import('./highway-gis-codec.js');
   if(!dialog.open||!canExportGis())return;
   if(!sameGisLedger(ledgerValues()))throw Error('เลือกช่วงและความกว้างที่ตรงกับแถวบัญชีก่อนส่งออกแนวเส้น');
   const scope=gisScope();
   const coordinates=roundedPath(activeLine());
   const exportedKind=savedPath&&same(coordinates,roundedPath(savedPath))?'แนวบันทึก':
    draftLine||!same(endpoints,record.draft.defaults)?'แนวร่าง':'แนวทะเบียน';
   const {bytes,mimeType,extension}=exportHighwayGis(format,{type:'FeatureCollection',features:[{
    type:'Feature',properties:scope,geometry:{type:'LineString',coordinates}
   }]});
   const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','_').replaceAll(':','');
   const url=URL.createObjectURL(new Blob([bytes],{type:mimeType})),link=document.createElement('a');
   link.href=url;link.download='บัญชีเขตทาง_'+[scope.route_code,scope.section_code,station(scope.km_start_m),station(scope.km_end_m)].join('-')+'_'+exportedKind+'_'+stamp+'.'+extension;
   dialog.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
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
  expected=proof.maySave===true?proof.expected:null;verifiedBasis=proof.manualWidthBasis;save.innerHTML=icon('save')+(expected?'บันทึก':'บันทึก');save.disabled=!canSave();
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
    proof.row.geometry?'คงข้อมูลรูปทรงเดิมไว้ แสดงแนวทะเบียนสำหรับจัดการตำแหน่งแยกต่างหาก':'';
  }
  showWidth(record.row);compare();syncToolbar();syncMapStatus();basemap?.sync();
 }
 async function restore(){
  if(!readRecord||!saveRecord)return;
  try{const proof=await readRecord(key);if(dialog.open&&basisMatches(proof)){if(proof.row)latestReadback=proof;applyProof(proof);}}
  catch{ /* Leave preview visible if the required capability is unavailable. */ }
 }
 if(scopeSectionChoice&&scopeRowChoice){
   const currentSection=published.section;
   const refill=(sectionId,rowId='')=>scopeRowChoice.setOptions(scopeOptions.rows(sectionId),rowId);
   const restore=()=>{scopeSectionChoice.setOptions(scopeOptions.sections,currentSection);refill(currentSection,id);setBusy(false);};
   restore();
   scopeSection.addEventListener('change',()=>{
    if(busy)return;
    resetConfirm();
    refill(scopeSection.value,scopeSection.value===currentSection?id:'');setBusy(false);
    status.textContent=scopeMatches()?'':'เลือกแถวบัญชีของตอนที่เลือกเพื่อเปิดรายการใหม่';
   });
   scopeRow.addEventListener('change',async()=>{
    const nextSection=scopeSection.value,nextRow=scopeRow.value;
    if(busy||scopeMatches()||!scopeOptions.rows(nextSection).some(option=>option.value===nextRow))return;
    resetConfirm();
    if(touched&&!window.confirm('มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการออกจากร่างและเปลี่ยนรายการหรือไม่?')){restore();return;}
    setBusy(true);alert.textContent='';
    try{if(await onScopeChange(nextSection,nextRow)){scopeSwitching=true;dialog.close();return;}}
    catch{}
    if(dialog.open){restore();alert.textContent='เปิดรายการใหม่ไม่ได้ กรุณาลองอีกครั้ง ร่างเดิมยังอยู่';}
   });
  }
    previewButton.onclick=async()=>{
   if(busy||!scopeMatches())return;
   if(!readRecord){prepare();return;}
   clear();alert.textContent='';status.textContent='กำลังตรวจพื้นที่…';setBusy(true);
   try{
    const proof=await readRecord(key);if(!dialog.open)return;
    if(!basisMatches(proof))throw Error('ยังตรวจข้อมูลล่าสุดไม่ได้ ระบบไม่ได้บันทึก');
    if(key&&(!proof.row||proof.row.kmStartM!==(recordedWidths??published).start||proof.row.kmEndM!==(recordedWidths??published).end))
     throw Error('ช่วง กม. ในบัญชีเปลี่ยน กรุณาเปิดรายการใหม่ก่อนตรวจพื้นที่');
    if(scopeChanged||expected&&proof.expected.scopeVersion!==expected.scopeVersion){scopeChanged=true;
     throw Error('ข้อมูลบัญชีเปลี่ยนหลังเปิดแผนที่ กรุณาเปิดรายการใหม่ก่อนตรวจพื้นที่');}
    applyProof(proof);prepare();
   }catch(error){
    if(dialog.open){expected=null;verifiedBasis=null;save.disabled=true;status.textContent='ยังไม่ได้บันทึก';alert.textContent=error.message||'ตรวจข้อมูลล่าสุดไม่สำเร็จ';}
   }finally{if(dialog.open)setBusy(false);}
  };
  let routeSource=null;
  const roadSnap=q('[data-row-snap-road]');
  roadSnap.onclick=async()=>{
   if(roadSnap.disabled)return;
   const round=p=>p.map(n=>Number(n.toFixed(7))).join(',');
   try{
    const line=activeLine().map(p=>p.slice());
    const fields=[q('[data-coordinate="0"]'),q('[data-coordinate="1"]')];
    if(fields[0].dataset.changed)line[0]=pastedPoint(fields[0].value);
    if(fields[1].dataset.changed)line[line.length-1]=pastedPoint(fields[1].value);
    const src=routeSource??savedPath??record.draft.nominal();
    const oldPoints=new Set(src.map(round));
    const points=[line[0],...line.slice(1,-1).filter(p=>!oldPoints.has(round(p))),line.at(-1)];
    if(points.length>20)throw Error('เกาะแนวถนนได้ไม่เกิน 18 จุดดัดต่อครั้ง กรุณาลดจุดดัดให้เหลือเฉพาะจุดสำคัญ');
    if(points.some((p,i)=>!valid(p)||i>0&&round(p)===round(points[i-1])))throw Error('พิกัดจุดต้น ปลาย หรือจุดดัดไม่ถูกต้อง');
    if(!navigator.onLine)throw Error('ไม่ได้เชื่อมต่ออินเทอร์เน็ต ร่างเดิมยังอยู่');
    alert.textContent='';status.textContent='กำลังคำนวณแนวถนน…';setBusy(true);
    const response=await fetch('https://router.project-osrm.org/route/v1/driving/'+points.map(round).join(';')+'?overview=full&geometries=geojson&steps=false',{
     credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)
    });
    if(!response.ok)throw Error('ขอแนวจากบริการเกาะถนนไม่สำเร็จ ร่างเดิมยังอยู่');
    const body=await response.json(),geom=body?.routes?.[0]?.geometry;
    if(!dialog.open)return;
    if(body?.code!=='Ok'||geom?.type!=='LineString'||!Array.isArray(geom.coordinates)||geom.coordinates.length<2||geom.coordinates.length>20000||!geom.coordinates.every(valid)||
       !Array.isArray(body.waypoints)||body.waypoints.length!==points.length||
       body.waypoints.some(p=>!Number.isFinite(p?.distance)||p.distance>100))
     throw Error('ไม่พบแนวถนนใกล้จุดที่เลือก กรุณาปรับจุดแล้วลองอีกครั้ง ร่างเดิมยังอยู่');
    const next=roundedPath(geom.coordinates).filter((p,i,a)=>i===0||!same(p,a[i-1]));
    if(next.length<2)throw Error('แนวที่คำนวณได้สั้นเกินไป ร่างเดิมยังอยู่');
    enterFreeMode();updateLine(next);routeSource=structuredClone(next);
    status.textContent='ได้แนวถนนเป็นร่างแล้ว กดตรวจพื้นที่ก่อนบันทึก';basemap?.focus(false);
   }catch(error){
    if(dialog.open){status.textContent='ยังไม่ได้บันทึก';alert.textContent=error instanceof TypeError||error.name==='TimeoutError'?'ติดต่อบริการเกาะแนวถนนไม่ได้ ร่างเดิมยังอยู่':error.message;}
   }finally{if(dialog.open)setBusy(false);}
  };
  for(const button of dialog.querySelectorAll('[data-row-junction]'))button.onclick=async()=>{
   if(button.disabled)return;
   const i=Number(button.dataset.rowJunction),r=record.row,k=i?r.end:r.start;
   const neighbors=getRows().filter(x=>x.id!==id&&x.id!==key&&x.section===r.section&&(i?x.start:x.end)===k&&(x.side===r.side||x.side==='both'));
   if(neighbors.length!==1){alert.textContent=neighbors.length?'มีหลายรายการใช้ กม. นี้ ระบบไม่เลือกแทน':'ไม่พบช่วงที่ใช้ กม. นี้ร่วมกัน';return;}
   const neighbor=neighbors[0];setBusy(true);alert.textContent='';status.textContent='กำลังอ่านพิกัดรอยต่อ…';
   try{
    const proof=await readRecord(neighbor.id);if(!dialog.open)return;
    const other=proof?.row;
    const path=basisMatches(proof)&&other?.kmStartM===neighbor.start&&other?.kmEndM===neighbor.end&&storedGeometry(other);
    if(!path)throw Error('ช่วงข้างเคียงยังไม่มีแนวที่บันทึกและใช้ยืนยันพิกัดได้');
    const point=i?path[0]:path.at(-1),line=activeLine().map(p=>p.slice());
    if(same(line[i?line.length-1:0],point)){status.textContent='รอยต่อตรงกันแล้ว';return;}
    line[i?line.length-1:0]=point.slice();
    enterFreeMode();updateLine(line);status.textContent='เชื่อมรอยต่อในร่างแล้ว ไม่แก้รายการข้างเคียง';basemap?.focus(false);
   }catch(error){if(dialog.open){status.textContent='ยังไม่ได้เชื่อมรอยต่อ';alert.textContent=error.message;}}
   finally{if(dialog.open)setBusy(false);}
  };

 cancel.onclick=close.onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else if(pinEndpoint!==null){e.preventDefault();cancelPin();}});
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
    status.textContent='ไม่ได้บันทึกบัญชีเขตทาง';alert.textContent='ข้อมูลหรือหลักฐานอ้างอิงเปลี่ยน กรุณากดตรวจพื้นที่อีกครั้ง';
    return;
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
 dialog.addEventListener('close',()=>{scopeSectionChoice?.dispose();scopeRowChoice?.dispose();basemap?.destroy();dialog.remove();if(!scopeSwitching){(opener??focused)?.focus();onClose?.(latestReadback,savedSinceOpen);}},{once:true});
 inputs();paint();clear();changeSideFields();showWidth(record.row);syncToolbar();syncMapStatus();touched=false;document.body.append(dialog);dialog.showModal();
 const mapContainer=q('[data-row-basemap]');
 basemap=mountRowLeafletEditor(mapContainer,{line:record.axis.line,tileUrl,longdoApiKey,
  getEndpoints:()=>endpoints,getFocusPath:()=>[...activeLine(),...endpoints],
  getAreaLayers:displayAreas,getShowLine:()=>layerVisibility.line,
  getDraftPath:()=>draftLine||preview?activeLine():null,getEditPath:()=>mode==='free'?activeLine():null,
  getActiveTool:()=>activeTool,getPinEndpoint:()=>busy?null:pinEndpoint,
  getSelectedIndex:()=>mode==='free'?(cutAnchor??selectedVertex()):null,
  onMapClick:point=>{
   if(busy||mode!=='free')return;
   if(pinEndpoint!==null){
    const line=activeLine().map(p=>p.slice()), index=pinEndpoint;
    pinEndpoint=null;activeTool='move';line[index===0?0:line.length-1]=point;
    try{updateLine(line);status.textContent='ปักจุด '+(index===0?'A':'B')+' แล้ว';}catch(e){alert.textContent=e.message;syncToolbar();basemap?.sync();}
    return;
   }
   if(!['add','extend'].includes(activeTool))return;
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
