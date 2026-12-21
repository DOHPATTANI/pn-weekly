import {openDirectionalLineSession} from './highway-direction-session.js';
import {mountPnDirectionalLeafletEditor} from './highway-direction-leaflet.js';

const GIS_FORMATS=new Set(['geojson','kml','kmz','shapefile']);
const GIS_DATASETS={registry:'routes',control:'sections',pavement:'pavement'};

const OSRM_BASE='https://router.project-osrm.org/route/v1/driving';
const OSRM_UNAVAILABLE_MSG='ชุดออฟไลน์/เครือข่ายยังเรียก OSRM ไม่ได้ ยังไม่ได้ตรวจ/คำนวณตามแนวถนน กรุณาใช้โหมดวาด/แก้ไขอิสระ';
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const samePt=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
const roundPt=p=>[Number(Number(p[0]).toFixed(8)),Number(Number(p[1]).toFixed(8))];

export function pastedPoint(value){
 const t=String(value??'').trim();
 const m=t.match(/^(?:https:\/\/(?:(?:www\.|maps\.)?google\.[a-z.]+\/(?:maps\/)?(?:[^?#]*?@|\?q=)))?(-?\d+(?:\.\d+)?)[, ]+(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?z(?:[/?#].*)?)?$/);
 const point=m&&[Number(m[2]),Number(m[1])];
 if(!valid(point)) throw Error('ใส่ละติจูด, ลองจิจูด หรือคัดลอกลิงก์พิกัดแบบเต็ม');
 return point;
}

export function showDirectionalLineDialog({
 owner,pavementSegment=null,sections,read,save,assertCurrent,onReadback,onClose,
 osrmEndpoint=OSRM_BASE,tileUrl,onTelemetry
}){
 const isPavement=owner.ownerType==='pavement';
 const node=document.createElement('dialog');
 node.className='pn-direction-dialog';
 node.setAttribute('aria-label',isPavement?'จัดการแนวเส้นบัญชีผิวทาง':'จัดการแนวเส้น');
 node.innerHTML=`<header class="dialog-head pn-direction-head"><div><h2>${isPavement?'จัดการแนวเส้นบัญชีผิวทาง':'จัดการแนวเส้น'}</h2><p class="sub" data-direction-role></p></div><button type="button" class="btn pn-direction-close-top" data-direction-close-top aria-label="ปิดหน้าต่าง">×</button></header>
<div class="pn-direction-body">
 <div class="pn-direction-top">
  <div class="pn-direction-selectors">
   <strong class="pn-direction-group-heading">ข้อมูลจากทะเบียน</strong>
   <label class="field">ตอนควบคุม <select data-direction-section></select></label>
   <label class="field">ฝั่งและทิศ <select data-direction-side><option value="">เลือกซ้ายหรือขวา</option><option value="left">ซ้ายทาง · A → B</option><option value="right">ขวาทาง · B → A</option></select></label>
  </div>
  <section class="pn-direction-meta" aria-label="ขอบเขตของแนวที่กำลังแก้">
   <strong class="pn-direction-group-heading">ขอบเขตของแนวที่กำลังแก้</strong>
   <p data-direction-route-section></p>
   <p><strong data-direction-selected-side></strong></p>
   <p data-direction-station></p>
   <p class="pn-direction-pavement-note" data-direction-pavement-note hidden></p>
  </section>
 </div>
 <div class="pn-direction-workspace">
  <aside class="pn-direction-editor-tools" aria-label="เครื่องมือจัดการแนวเส้น">
   <div class="pn-direction-mode-choice" data-direction-mode-choice hidden>
    <strong class="pn-direction-group-heading">โหมดแก้เส้น</strong>
    <div class="pn-direction-mode-switch" role="radiogroup" aria-label="โหมดการแก้ไขแนวเส้น">
     <label class="pn-direction-radio"><input type="radio" name="direction-route-mode" value="free" data-direction-mode="free" checked> วาด / แก้ไขอิสระ</label>
     <label class="pn-direction-radio"><input type="radio" name="direction-route-mode" value="osrm" data-direction-mode="osrm"> ตามถนน</label>
    </div>
   </div>

 <div class="pn-direction-panels">
  <fieldset class="pn-manual-card pn-direction-card" data-direction-coords hidden>
   <legend>พิกัดหัว–ท้าย</legend>
   <div class="pn-direction-coord-grid">
    <label class="field">จุดเริ่มต้น A <input data-direction-coordinate-a readonly></label>
    <label class="field">จุดสิ้นสุด B <input data-direction-coordinate-b readonly></label>
   </div>
   <div class="pn-direction-paste-row" data-direction-paste-row>
    <label class="field">วางพิกัด Google Maps <input data-direction-paste placeholder="เช่น 6.700000, 101.100000 หรือลิงก์ Google Maps"></label>
    <div class="pn-direction-inline-actions">
     <button type="button" class="btn hw-btn-sm" data-direction-a>ใช้พิกัด A</button>
     <button type="button" class="btn hw-btn-sm" data-direction-b>ใช้พิกัด B</button>
    </div>
   </div>
  </fieldset>
</div>
 <div class="pn-direction-toolbar-bar" data-direction-toolbar hidden>
  <div class="pn-direction-toolbar-actions">
   <button type="button" class="btn primary" data-direction-start></button>
   <strong class="pn-direction-group-heading" data-direction-free-tools>แก้ไขรูปทรง</strong>
   <div class="pn-direction-tool-group" data-direction-free-tools role="group" aria-label="เครื่องมือแก้ไขแนวเส้น">
    <button type="button" class="btn hw-btn-sm" data-direction-tool="move" aria-pressed="false">ลากจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="add" aria-pressed="false">เพิ่มจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="remove" aria-pressed="false">ลบจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="cut" aria-pressed="false">ตัดเส้น</button>

   </div>
   <strong class="pn-direction-group-heading">แผนที่และแนวอ้างอิง</strong>
   <div class="pn-direction-fit-group" role="group" aria-label="มุมมองแผนที่">
    <button type="button" class="btn hw-btn-sm" data-direction-fit="draft">ซูมช่วง A–B</button>
    <button type="button" class="btn hw-btn-sm" data-direction-fit="full">ดูแนวอ้างอิง</button>
   </div>
   <strong class="pn-direction-group-heading">ประวัติการแก้ไข</strong>
   <div class="pn-direction-inline-actions">
    <button type="button" class="btn hw-btn-sm" data-direction-undo>ย้อนกลับ</button>
    <button type="button" class="btn hw-btn-sm" data-direction-redo>ทำซ้ำ</button>
   </div>
  </div>
  <p class="sub pn-direction-mode-hint" data-direction-mode-hint></p>
 </div>
<div class="pn-direction-panels">
  <fieldset class="pn-manual-card pn-direction-card" data-direction-tools hidden>
   <legend>เครื่องมือตามโหมด</legend>
   <div class="pn-direction-cut-row" data-direction-free-tools>
    <label class="field">ตำแหน่งจุดเริ่มตัด (นับจาก 1) <input type="number" min="2" step="1" data-direction-cut-a></label>
    <label class="field">ตำแหน่งจุดสุดท้ายที่ตัด <input type="number" min="2" step="1" data-direction-cut-b></label>
    <button type="button" class="btn hw-btn-sm" data-direction-cut>ตัดช่วงจุดด้านใน</button>
   </div>
   <div class="pn-direction-osrm-box" data-direction-osrm-box>
     <button type="button" class="btn hw-btn-sm" data-direction-osrm>หาแนวถนน</button>
    <p class="sub" data-direction-osrm-status></p>
   </div>
  </fieldset>
 </div>
   <fieldset class="pn-manual-card pn-direction-card" data-direction-gis hidden>
    <legend>ไฟล์แนวเส้นเฉพาะตอนและฝั่งที่เลือก</legend>
    <label class="field">นำเข้าแนวเส้น <input type="file" accept=".geojson,.kml,.kmz,.zip" data-direction-gis-input disabled></label>
    <label class="field">รูปแบบส่งออก <select data-direction-gis-format><option value="geojson">GeoJSON</option><option value="kml">KML</option><option value="kmz">KMZ</option><option value="shapefile">Shapefile ZIP</option></select></label>
    <button type="button" class="btn hw-btn-sm" data-direction-gis-export disabled>ส่งออกแนวที่บันทึกแล้ว</button>
    <p class="sub" aria-live="polite" data-direction-gis-status></p>
   </fieldset>
  </aside>
  <section class="pn-direction-map-area" aria-label="แผนที่แนวเส้น">
 <div class="pn-direction-map" data-direction-map hidden></div>

   <p class="pn-direction-map-placeholder">เลือกตอนควบคุมและฝั่ง เพื่อดูแผนที่และแนวเส้น</p>
  </section>
 </div>
</div>
<footer class="dialog-footer pn-direction-foot">
 <p role="status" data-direction-status></p>
 <div class="dialog-actions">
  <button type="button" class="btn" data-direction-close>ยกเลิก</button>
  <button type="button" class="btn" data-direction-preview disabled>ตรวจแนว</button>
  <button type="button" class="btn primary" data-direction-confirm disabled>บันทึก</button>
 </div>
</footer>`;
 document.body.append(node);

 const pick=key=>node.querySelector('[data-direction-'+key+']');
 const role=pick('role'),section=pick('section'),side=pick('side'),routeSection=pick('route-section'),selectedSide=pick('selected-side');
 const station=pick('station'),pavNote=pick('pavement-note'),toolbar=pick('toolbar'),start=pick('start'),modeHint=pick('mode-hint');
 const stage=pick('map'),coords=pick('coords'),pasteRow=pick('paste-row'),tools=pick('tools');
 const preview=pick('preview'),confirm=pick('confirm'),close=pick('close'),status=pick('status');
 const undoBtn=pick('undo'),redoBtn=pick('redo'),cutBtn=pick('cut'),cutA=pick('cut-a'),cutB=pick('cut-b');
 const pasteInput=pick('paste'),pasteA=pick('a'),pasteB=pick('b');
 const osrmBtn=pick('osrm'),osrmStatus=pick('osrm-status');
 const toolButtons=[...node.querySelectorAll('[data-direction-tool]')];
 const fitButtons=[...node.querySelectorAll('[data-direction-fit]')];
 const modeRadios=[...node.querySelectorAll('[data-direction-mode]')];

 role.textContent=isPavement
  ?'บันทึกเฉพาะช่วง กม. และฝั่งของแถวที่เลือก ไม่เปลี่ยนแนวทะเบียนหรือแนวอีกฝั่ง'
  :'จัดการแนวเฉพาะตอนและด้านที่เลือก ไม่เปลี่ยนเลข กม. ทางการ';

 if(sections.length>1)section.append(new Option('เลือกตอนควบคุม',''));
 for(const item of sections)section.append(new Option(item.label,item.sectionId));

 const km=m=>{
  const n=m===null||m===undefined||m===''?NaN:Number(m);
  return Number.isSafeInteger(n)&&n>=0?Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0'):'ไม่ระบุ';
 };
 const routeSectionLabel=item=>{
  if(!item)return 'กรุณาเลือกตอนควบคุม';
  const rc=item.routeCode?`ทล. ${item.routeCode} · `:'';
  return `สาย/ตอนที่เลือก: ${rc}${item.label||item.sectionId}`;
 };

 const gisInput=pick('gis-input'),gisExport=pick('gis-export'),gisStatus=pick('gis-status');
 let gisBusy=false,gisReview=false,gisReopen=false,storedGeometry=null;
 const gisScope=()=>{
  const item=selectedItem(),range=isPavement?pavementSegment:item;
  const start=range?.kmStartM,end=range?.kmEndM;
  if(!item?.routeCode||!item?.sectionCode||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||
      (isPavement&&(!range.lane||!Number.isSafeInteger(range.surveyYear))))return null;
  return {dataset:GIS_DATASETS[owner.ownerType],route_code:item.routeCode,section_code:item.sectionCode,
   km_start_m:start,km_end_m:end,side:session?.scope?.side,
   ...(isPavement?{lane:range.lane,survey_year:range.surveyYear}:{})};
 };
 const telemetry=[];
 let map=null,session=null,generation=0,token=null,busy=false,editing=false;
 let activeTool='move',routeMode='free',osrmBusy=false,osrmAbort=null,selectedCutIndex=null,hasPendingChanges=false;
 const history=[],future=[];

 function recordTelemetry(kind,detail={}){
  const entry={ts:new Date().toISOString(),kind,sectionId:session?.scope?.sectionId??null,side:session?.scope?.side??null,...detail};
  telemetry.push(entry);
  node.dataset.osrmTelemetry=JSON.stringify(entry);
  if(detail.status)node.dataset.osrmState=detail.status;
  onTelemetry?.(entry);
 }

 const selectedItem=()=>sections.find(x=>x.sectionId===section.value)??null;
 const coordinate=(key,point)=>{pick('coordinate-'+key).value=point?[point[1],point[0]].map(n=>Number(n).toFixed(8)).join(', '):'';};
 const refreshCoordinates=()=>{const pts=session?.geometry().coordinates??[];coordinate('a',pts[0]);coordinate('b',pts.at(-1));};

 function showSelectedHeader(item,sideValue,loadedSession=null,missingMessage=''){
  routeSection.textContent=routeSectionLabel(item);
  station.textContent=item?isPavement?`ช่วงบัญชี: ${km(pavementSegment?.kmStartM)} ถึง ${km(pavementSegment?.kmEndM)}`:`กม. ทางการ (อ่านอย่างเดียว): ${km(item.kmStartM)} ถึง ${km(item.kmEndM)}`:'';
  if(!sideValue){
   selectedSide.textContent='ด้านที่เลือก: ยังไม่ได้เลือก (จะอ่านเฉพาะด้านที่ยืนยันจากฐานข้อมูล ไม่ดึงอีกด้านมาแทน)';
  }else{
   const sideName=sideValue==='left'?'ซ้าย':'ขวา';
   if(missingMessage)selectedSide.textContent=`ด้านที่เลือก: ${sideName} (${missingMessage})`;
   else if(loadedSession){
    selectedSide.textContent=`ด้านที่เลือก: ${sideName}${!loadedSession.hasStoredGeometry?' · แนวอ้างอิงเริ่มต้น (ยังไม่บันทึกแนวด้านนี้)':` · รุ่นบันทึกที่ ${loadedSession.revision}`}`;
   }else selectedSide.textContent=`ด้านที่เลือก: ${sideName}`;
  }
  if(isPavement&&pavementSegment){
   pavNote.hidden=false;
   const lanePart=pavementSegment.lane&&pavementSegment.lane!=='all'?` · ช่อง ${pavementSegment.lane}`:'';
   pavNote.textContent=`ช่วงผิวทางที่เลือก: กม. ${km(pavementSegment.kmStartM)} ถึง ${km(pavementSegment.kmEndM)}${lanePart} · ตำแหน่งเริ่มต้นอิงระยะตามแนวอ้างอิง ไม่ใช่หมุดรังวัด`;
  }else{
   pavNote.hidden=true;
   pavNote.textContent='';
  }
 }

 function setTool(nextTool){
  activeTool=nextTool;
  if(nextTool!=='cut')selectedCutIndex=null;
  refreshControls();
  map?.sync();
 }

 function refreshControls(){
  node.dataset.directionMode=routeMode;
  pick('mode-choice').hidden=!session;
  const pts=session?session.geometry().coordinates:[];
  const mapState=stage.dataset.state||'';
  const mapReady=mapState==='ready';
  const osmUnavailable=mapState==='osm-unavailable';
  const gisAvailable=Boolean(session?.hasStoredGeometry&&storedGeometry&&gisScope()&&!gisReopen);
  pick('gis').hidden=!session;
  gisInput.disabled=!gisAvailable||!session?.canEdit||!mapReady||editing||busy||gisBusy;
  gisExport.disabled=!gisAvailable||busy||gisBusy;
  if(!gisStatus.textContent&&session&&!gisAvailable)
   gisStatus.textContent='ต้องมีแนวที่บันทึกแล้วพร้อมรหัสและช่วง กม. ครบ จึงนำเข้า–ส่งออกได้';
  const startLabel=!session?.hasStoredGeometry?'สร้างแนวใหม่':'แก้ไขแนวเดิม';
  const needStartReason=`ต้องกด "${startLabel}" ก่อนจึงจะแก้ไขแนวเส้นได้`;
  const blockReason=!session?'ยังไม่ได้โหลดแนวเส้น':!session.canEdit?'ดูแนวอ้างอิงเท่านั้น ฐานข้อมูลยังไม่เปิดสิทธิ์บันทึกด้านนี้':osmUnavailable?'โหลดพื้นแผนที่ OpenStreetMap ไม่ได้ ยังเปิดแก้ไขบนแผนที่ฐานไม่ได้':!mapReady?'กำลังโหลดแผนที่ฐาน OpenStreetMap':'';

  {
   start.textContent=startLabel;
   start.hidden=!session||editing;
   start.disabled=!session?.canEdit||busy||osrmBusy||editing||gisBusy||!mapReady;
   start.title=start.disabled?(blockReason||(editing?'กำลังแก้ไขแนวเส้นอยู่':'')):`คลิกเพื่อ${startLabel}จากพิกัด A/B เดิม`;
  }

  for(const btn of fitButtons){
   btn.disabled=!map||busy||mapState==='fallback';
   btn.title=btn.disabled?'แผนที่ยังไม่พร้อมใช้งาน':btn.dataset.directionFit==='full'?'ซูมดูแนวอ้างอิงเดิมทั้งตอน':'ซูมให้พอดีกับช่วงจุด A–B ปัจจุบัน';
  }

  const hasInterior=pts.length>2;
  for(const btn of toolButtons){
   const toolName=btn.dataset.directionTool;
   const needsInterior=toolName==='remove'||toolName==='cut';
   btn.setAttribute('aria-pressed',String(editing&&activeTool===toolName));
   if(!editing||busy||osrmBusy||!session?.canEdit){
    btn.disabled=true;
    btn.title=blockReason||needStartReason;
   }else if(needsInterior&&!hasInterior){
    btn.disabled=true;
    btn.title=`ต้องมีจุดด้านในอย่างน้อย 1 จุด (มากกว่า 2 จุด) จึงจะ${toolName==='remove'?'ลบจุด':'ตัดเส้น'}ได้`;
   }else{
    btn.disabled=false;
    btn.title={move:'ลากหมุด A, B หรือจุดดัดเพื่อย้าย',add:'คลิกบนแผนที่หรือปุ่ม + เพื่อเพิ่มจุด',remove:'คลิกจุดด้านในที่ต้องการลบ (คง A และ B)',cut:'คลิกจุดเริ่มตัดและปลายตัดบนแผนที่ หรือระบุช่วงจุดด้านล่าง'}[toolName]||'';
   }
  }

  undoBtn.disabled=!editing||busy||osrmBusy||history.length===0;
  undoBtn.title=!editing?(blockReason||needStartReason):!history.length?'ยังไม่มีรายการแก้ไขให้ย้อนกลับ':'ย้อนกลับการแก้แนวล่าสุด';
  redoBtn.disabled=!editing||busy||osrmBusy||future.length===0;
  redoBtn.title=!editing?(blockReason||needStartReason):!future.length?'ไม่มีรายการที่ย้อนกลับไว้ให้ทำซ้ำ':'ทำซ้ำการแก้แนวที่ย้อนกลับ';

  const editActive=editing&&!busy&&!osrmBusy&&Boolean(session?.canEdit);
  pasteInput.disabled=!editActive;
  pasteA.disabled=!editActive;
  pasteB.disabled=!editActive;
  pasteA.title=editActive?'นำพิกัดที่วางมาแทนที่ปลายแนว A':(blockReason||needStartReason);
  pasteB.title=editActive?'นำพิกัดที่วางมาแทนที่ปลายแนว B':(blockReason||needStartReason);

  cutA.disabled=!editActive||!hasInterior;
  cutB.disabled=!editActive||!hasInterior;
  cutBtn.disabled=!editActive||!hasInterior;
  cutBtn.title=!editActive?(blockReason||needStartReason):!hasInterior?'ต้องมีจุดด้านในอย่างน้อย 1 จุดจึงจะตัดช่วงได้':'ตัดช่วงจุดด้านในระหว่างลำดับที่ระบุ';

  for(const radio of modeRadios){
   radio.disabled=!editActive;
   radio.checked=radio.value===routeMode;
   radio.parentElement.title=editActive?'':(blockReason||needStartReason);
  }
  osrmBtn.disabled=!editActive||routeMode!=='osrm';
  osrmBtn.title=!editActive?(blockReason||needStartReason):routeMode!=='osrm'?'เลือกโหมด "ตามถนน" ก่อนจึงจะหาแนวถนนได้':'คำนวณแนวตามถนนจริงจากบริการ OSRM';

  preview.disabled=!editActive||!hasPendingChanges||!mapReady;
  preview.title=!editing?(blockReason||needStartReason):!mapReady?'แผนที่ OpenStreetMap ยังไม่พร้อม':!hasPendingChanges?'ยังไม่มีการเปลี่ยนแปลงแนวเส้น':'ตรวจแนวแนวที่แก้บนแผนที่ก่อนบันทึก';
  confirm.disabled=busy||osrmBusy||!token||!mapReady;
  confirm.title=!token?'กรุณากด "ตรวจแนว" เพื่อตรวจแนวก่อนบันทึก':'บันทึกแนวเส้นลงฐานข้อมูล';

  if(!session)modeHint.textContent='';
  else if(!session.canEdit)modeHint.textContent='ฐานข้อมูลยังไม่เปิดสิทธิ์แก้ไขด้านนี้ · ดูแนวอ้างอิงได้อย่างเดียว';
  else if(osmUnavailable)modeHint.textContent='โหลดพื้นแผนที่ OpenStreetMap ไม่ได้ (ชุดออฟไลน์/เครือข่ายขัดข้อง) ยังไม่สามารถแก้ไขแนวบนแผนที่ฐานได้';
  else if(!mapReady)modeHint.textContent='กำลังโหลดพื้นแผนที่ OpenStreetMap…';
  else if(!editing)modeHint.textContent=`โหมดดูอย่างเดียว: กด "${startLabel}" ก่อนจึงจะใช้เครื่องมือย้าย เพิ่ม ลบ ตัดเส้น หรือปรับพิกัดได้`;
  else{
   const toolHelp={
    move:'โหมดแก้ไข (ย้ายจุด): ลากหมุด A, B, จุดดัด หรือคลิก/ลาก + เพื่อเพิ่มจุด',
    add:'โหมดแก้ไข (เพิ่มจุด): คลิกบนแผนที่หรือปุ่ม + เพื่อแทรกจุดระหว่างทาง (คง A และ B)',
    remove:'โหมดแก้ไข (ลบจุด): คลิกจุดด้านในที่ต้องการลบ (ไม่สามารถลบจุด A หรือ B)',
    cut:selectedCutIndex!==null
     ?`โหมดแก้ไข (ตัดเส้น): เลือกจุดเริ่มตัดที่ลำดับ ${selectedCutIndex+1} แล้ว — คลิกจุดปลายตัดอีกจุดบนแผนที่`
     :'โหมดแก้ไข (ตัดเส้น): คลิกจุดเริ่มตัดและจุดปลายตัดด้านใน 2 จุดบนแผนที่ หรือกรอกลำดับด้านล่าง'
   };
   modeHint.textContent=toolHelp[activeTool]||toolHelp.move;
  }
 }

 function change(next,record=true){
  if(!session?.canEdit||!editing||busy||osrmBusy)return false;
  assertCurrent();
  const previous=session.geometry();
  if(JSON.stringify(previous)===JSON.stringify(next)||!session.edit(next))return false;
  if(record){history.push(previous);if(history.length>40)history.shift();future.length=0;}
  selectedCutIndex=null;
  hasPendingChanges=true;
  token=null;
  refreshCoordinates();
  if(next.coordinates.length<=2&&(activeTool==='remove'||activeTool==='cut'))activeTool='move';
  refreshControls();
  map?.sync();
  status.textContent='แก้แนวแล้ว กรุณากด "ตรวจแนว" เพื่อตรวจแนวก่อนบันทึก';
  return true;
 }

 start.onclick=()=>{
  if(!session?.canEdit||busy||osrmBusy||editing||stage.dataset.state!=='ready')return;
  try{
   assertCurrent();
   const initial=session.geometry();
   if(!Array.isArray(initial?.coordinates)||initial.coordinates.length<2||!initial.coordinates.every(valid)){
    status.textContent='ไม่พบพิกัดต้นทางที่ยืนยันได้ ระบบไม่ดึงอีกด้านมาแทน';
    return;
   }
   editing=true;
   activeTool='move';
   selectedCutIndex=null;
   if(session.revision===1){
    const endpointsOnly={type:'LineString',coordinates:[initial.coordinates[0],initial.coordinates.at(-1)]};
    if(JSON.stringify(initial)!==JSON.stringify(endpointsOnly)){
     session.edit(endpointsOnly);
     hasPendingChanges=true;
    }
    refreshCoordinates();
    status.textContent='เริ่มจากพิกัด A/B ของแนวอ้างอิงเดิม ลากหมุดหรือเพิ่มจุดระหว่าง A และ B เพื่อสร้างแนวใหม่';
   }else{
    status.textContent='กำลังแก้ไขแนวที่บันทึกไว้ ลากหมุด A/B หรือใช้เครื่องมือเหนือแผนที่';
   }
   refreshControls();
   map?.sync();
  }catch(e){status.textContent=e.message;}
 };

 for(const btn of toolButtons)btn.onclick=()=>{if(!btn.disabled)setTool(btn.dataset.directionTool);};
 for(const btn of fitButtons)btn.onclick=()=>{if(!btn.disabled)map?.focus(btn.dataset.directionFit==='full');};

 for(const end of ['a','b'])pick(end).onclick=()=>{
  if(pick(end).disabled)return;
  try{
   const g=session.geometry(),p=pastedPoint(pasteInput.value);
   g.coordinates[end==='a'?0:g.coordinates.length-1]=p;
   if(change(g))map?.focus(false);
  }catch(e){status.textContent=e.message;}
 };

 function performCut(startIdx,endIdx){
  const g=session.geometry();
  const lo=Math.min(startIdx,endIdx),hi=Math.max(startIdx,endIdx);
  if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo<1||hi<lo||hi>=g.coordinates.length-1){
   throw Error('ตัดได้เฉพาะจุดด้านใน โดยคง A และ B');
  }
  g.coordinates.splice(lo,hi-lo+1);
  change(g);
 }

 cutBtn.onclick=()=>{
  if(cutBtn.disabled)return;
  try{
   const a=Number(cutA.value)-1,b=Number(cutB.value)-1;
   performCut(a,b);
  }catch(e){status.textContent=e.message;}
 };

 for(const undo of [true,false])pick(undo?'undo':'redo').onclick=()=>{
  const btn=undo?undoBtn:redoBtn;
  if(btn.disabled)return;
  const from=undo?history:future,to=undo?future:history,next=from.at(-1);
  if(!next||!session)return;
  try{
   const before=session.geometry();
   if(change(next,false)){from.pop();to.push(before);refreshControls();}
  }catch(e){status.textContent=e.message;}
 };

 for(const radio of modeRadios)radio.onchange=()=>{
  if(!radio.checked)return;
  routeMode=radio.value;
  osrmStatus.textContent=routeMode==='osrm'
   ?'เลือกโหมดตามแนวถนนแล้ว กด "หาแนวถนน" เพื่อเรียกเส้นทางจริง (ไม่สร้างเส้นจำลองอัตโนมัติ)'
   :'โหมดวาด/แก้ไขอิสระ: ลากหมุดหรือเพิ่ม/ลบ/ตัดจุดได้โดยตรง';
  refreshControls();
 };

 osrmBtn.onclick=async()=>{
  if(osrmBtn.disabled||!session||!editing||routeMode!=='osrm')return;
  const version=generation;
  osrmBusy=true;
  osrmAbort?.abort();
  osrmAbort=new AbortController();
  const timer=setTimeout(()=>osrmAbort?.abort(),8000);
  const g=session.geometry();
  const pts=g.coordinates;
  const via=pts.length<=12?pts:[pts[0],pts.at(-1)];
  const waypointQuery=via.map(p=>`${p[0]},${p[1]}`).join(';');
  recordTelemetry('osrm-request',{status:'loading',waypoints:via.length});
  osrmStatus.textContent='กำลังคำนวณแนวตามถนนจาก OSRM…';
  status.textContent='กำลังเชื่อมต่อบริการ OSRM…';
  refreshControls();
  try{
   if(typeof navigator!=='undefined'&&navigator.onLine===false)throw Error('offline');
   const url=`${osrmEndpoint.replace(/\/$/,'')}/${waypointQuery}?overview=full&geometries=geojson`;
   const response=await fetch(url,{signal:osrmAbort.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.json();
   const coords=data?.routes?.[0]?.geometry?.coordinates;
   if(data?.code!=='Ok'||data?.routes?.[0]?.geometry?.type!=='LineString'||!Array.isArray(coords)||coords.length<2){
    throw Error('invalid-osrm-response');
   }
   const cleaned=[];
   for(const rawPt of coords){
    if(!valid(rawPt))throw Error('invalid-osrm-coordinate');
    const pt=roundPt(rawPt);
    if(!cleaned.length||!samePt(cleaned.at(-1),pt))cleaned.push(pt);
   }
   if(cleaned.length<2||cleaned.length>10000)throw Error('invalid-osrm-length');
   if(version!==generation||!node.open)return;
   osrmBusy=false;
   change({type:'LineString',coordinates:cleaned});
   recordTelemetry('osrm-success',{status:'ready',pointCount:cleaned.length,distanceM:data.routes[0].distance??null});
   osrmStatus.textContent=`คำนวณตามแนวถนน (OSRM) สำเร็จ (${cleaned.length} จุด) กรุณาตรวจบนแผนที่`;
   status.textContent='คำนวณตามแนวถนน (OSRM) แล้ว กรุณากด "ตรวจแนว" ก่อนบันทึก';
  }catch(err){
   if(version!==generation||!node.open)return;
   osrmBusy=false;
   recordTelemetry('osrm-unavailable',{status:'failed',reason:String(err?.message||'network-error'),message:OSRM_UNAVAILABLE_MSG});
   osrmStatus.textContent=OSRM_UNAVAILABLE_MSG;
   status.textContent=OSRM_UNAVAILABLE_MSG;
   refreshControls();
  }finally{
   clearTimeout(timer);
   osrmBusy=false;
   if(version===generation&&node.open)refreshControls();
  }
 };

 const reset=()=>{
  generation++;osrmAbort?.abort();osrmAbort=null;osrmBusy=false;
  gisBusy=false;gisReview=false;gisReopen=false;storedGeometry=null;gisStatus.textContent='';
  token=null;session=null;editing=false;activeTool='move';routeMode='free';selectedCutIndex=null;hasPendingChanges=false;
  history.length=0;future.length=0;
  start.hidden=true;toolbar.hidden=true;coords.hidden=true;tools.hidden=true;
  pasteInput.value='';cutA.value='';cutB.value='';osrmStatus.textContent='';modeHint.textContent='';
  map?.destroy();map=null;delete stage.dataset.state;stage.hidden=true;
  preview.disabled=true;confirm.disabled=true;status.textContent='';
  for(const radio of modeRadios)radio.checked=radio.value==='free';
  showSelectedHeader(selectedItem(),side.value);
  refreshControls();
 };

 const dismiss=()=>{if(!busy&&node.open)node.close();};
 node.addEventListener('close',()=>{reset();node.remove();onClose?.();});
 node.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
 close.onclick=dismiss;
 pick('close-top').onclick=dismiss;

 section.onchange=()=>{side.value='';reset();};
 side.onchange=async()=>{
  reset();
  const selected=selectedItem();
  if(!selected||!side.value)return;
  const version=generation;
  const current=()=>{assertCurrent();if(version!==generation||!node.open)throw Error('รายการเปลี่ยน กรุณาเปิดใหม่');};
  status.textContent='กำลังโหลดแนวเส้น';
  try{
   const next=await openDirectionalLineSession({...owner,routeId:selected.routeId,sectionId:selected.sectionId,side:side.value},{read,save,assertCurrent:current});
   current();
   const initialPts=next.geometry()?.coordinates??[];
   if(initialPts.length<2||!initialPts.every(valid))throw Error('ไม่พบพิกัดต้นทางที่ยืนยันได้ ระบบไม่ดึงอีกด้านมาแทน');
   session=next;
   storedGeometry=next.hasStoredGeometry?next.geometry():null;
   showSelectedHeader(selected,side.value,next);
   coords.hidden=false;
   pasteRow.hidden=false;
   refreshCoordinates();
   stage.hidden=false;
   toolbar.hidden=false;
   tools.hidden=false;
   if(next.hasStoredGeometry)onReadback({scope:next.scope,geometry:next.geometry(),revision:next.revision});
   const points=()=>session?.geometry().coordinates??[];
   map=mountPnDirectionalLeafletEditor(stage,{
    line:points(),
    getFocusPath:points,
    getEndpoints:()=>[points()[0],points().at(-1)].filter(Boolean),
    getEditPath:()=>session?.canEdit&&editing&&!busy&&!osrmBusy?points():null,
    getDraftPath:points,
    isComparing:()=>gisReview,
    getTool:()=>activeTool,
    getSelectedCutIndex:()=>selectedCutIndex,
    tileUrl,
    onEndpoint(){},
    onEndpointMotion(index,point){if(editing&&!busy)coordinate(index===0?'a':'b',point);},
    onState(value){
     stage.dataset.state=value;
     if(value==='fallback'){
      status.textContent='ไม่สามารถเปิดแผนที่แก้ไขได้';
     }else if(value==='osm-unavailable'){
      status.textContent='โหลดพื้นแผนที่ OpenStreetMap ไม่ได้ ยังเปิดแก้ไขแนวเส้นบนแผนที่ฐานไม่ได้';
     }else if(value==='ready'&&!editing){
      status.textContent=next.canEdit
       ?(!next.hasStoredGeometry?'มีแนวอ้างอิงสำหรับเริ่มต้น ยังไม่มีแนวที่บันทึกด้านนี้ — กด "สร้างแนวใหม่" เพื่อเริ่มแก้ไข':'พบแนวที่บันทึกด้านนี้แล้ว — กด "แก้ไขแนวเดิม" เพื่อปรับแนว')
       :'ดูแนวอ้างอิงเท่านั้น (ยังไม่เปิดสิทธิ์บันทึกในฐานข้อมูล)';
     }
     refreshControls();
    },
    onVertex(action){
     try{
      current();
      const g=session.geometry(),path=g.coordinates;
      if(action.type==='reject-endpoint'){
       status.textContent=action.tool==='cut'?'ตัดได้เฉพาะจุดด้านใน โดยคง A และ B':'ห้ามลบจุด A หรือ B — ลบได้เฉพาะจุดด้านใน';
       return;
      }
      if(action.type==='select'){
       selectedCutIndex=action.index;
       cutA.value=String(action.index+1);
       status.textContent=`เลือกจุดลำดับที่ ${action.index+1}`;
       refreshControls();
       return;
      }
      if(action.type==='cut-pick'){
       if(selectedCutIndex===null){
        selectedCutIndex=action.index;
        cutA.value=String(action.index+1);
        status.textContent=`เลือกจุดเริ่มตัดลำดับ ${action.index+1} แล้ว คลิกจุดปลายตัดอีกจุดบนแผนที่`;
        refreshControls();
       }else{
        cutB.value=String(action.index+1);
        performCut(selectedCutIndex,action.index);
       }
       return;
      }
      if(action.type==='move'&&path[action.index])path[action.index]=action.point;
      else if(action.type==='insert'&&action.index>0&&action.index<path.length)path.splice(action.index,0,action.point);
      else if(action.type==='remove'&&action.index>0&&action.index<path.length-1)path.splice(action.index,1);
      else return;
      change(g);
     }catch(e){status.textContent=e.message;}
    }
   });
   refreshControls();
  }catch{
   if(version===generation&&node.open){
    showSelectedHeader(selected,side.value,null,'ยังไม่พบแนวเส้นด้านนี้ที่พร้อมใช้ ไม่ดึงอีกด้านแทน');
    status.textContent=isPavement?'ยังไม่พบแนวอ้างอิงที่ใช้ได้สำหรับช่วงและฝั่งนี้ ระบบไม่ใช้แนวเต็มตอนแทน':'ยังไม่พบแนวเส้นด้านนี้ที่พร้อมใช้ ไม่ใช้แนวอีกด้านแทน';
    refreshControls();
   }
  }
 };

 gisInput.onchange=async()=>{
  const file=gisInput.files?.[0];gisInput.value='';
  if(!file||gisInput.disabled)return;
  const version=generation,scope=gisScope(),initial=storedGeometry;
  const current=()=>node.open&&version===generation&&session?.canEdit&&stage.dataset.state==='ready'&&!editing&&!busy;
  gisStatus.textContent='กำลังอ่านไฟล์แนวเส้น…';
  gisBusy=true;refreshControls();
  try{
   const extension=file.name.split('.').at(-1)?.toLowerCase(),format=extension==='zip'?'shapefile':extension;
   if(!GIS_FORMATS.has(format)||file.size>24*1024*1024)throw Error('เลือก GeoJSON, KML, KMZ หรือ Shapefile ZIP ขนาดไม่เกิน 24 MB');
   const {importHighwayGis}=await import('./highway-gis-codec.js');
   const data=await importHighwayGis(format,await file.arrayBuffer());
   if(!current())return;
   assertCurrent();
   const piece=data.features[0];
   if(data.features.length!==1||piece.geometry.type!=='LineString'||
      Object.entries(scope).some(([key,value])=>piece.properties[key]!==value&&!(typeof value==='number'&&piece.properties[key]===String(value))))
    throw Error('ไฟล์ต้องมีแนวเดียว และระบุประเภทบัญชี สายทาง ตอน ช่วง กม. และฝั่งตรงกับรายการที่เลือก');
   const points=piece.geometry.coordinates.map(roundPt),original=initial.coordinates.map(roundPt);
   if(points.length>10000||points.some((p,i)=>i&&samePt(p,points[i-1])))
    throw Error('ไฟล์มีจุดเกินจำนวนที่รองรับหรือมีจุดติดกันซ้ำ ระบบไม่ตัดแนวให้อัตโนมัติ');
   if(JSON.stringify(points)===JSON.stringify(original)){
    gisStatus.textContent='แนวจากไฟล์ตรงกับแนวเดิม ไม่ต้องบันทึกซ้ำ';return;
   }
   // Preserve the selected side's traversal, not the reverse order an external editor may produce.
   const d=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
   const first=points[0],last=points.at(-1),a=original[0],b=original.at(-1);
   if(d(first,b)+d(last,a)<=d(first,a)+d(last,b))throw Error('ทิศหัว–ท้ายจากไฟล์ไม่ตรงกับแนวที่บันทึกไว้');
   editing=true;
   if(!change({type:'LineString',coordinates:points})){editing=false;return;}
   gisReview=true;
   gisStatus.textContent='เส้นประสีเข้ม: แนวเดิม · เส้นม่วง: แนวจากไฟล์ · กดตรวจแนวก่อนบันทึก';
   map?.sync();
  }catch(error){if(node.open&&version===generation)gisStatus.textContent=error.message;}
  finally{if(node.open&&version===generation){gisBusy=false;refreshControls();}}
 };
 gisExport.onclick=async()=>{
  if(gisExport.disabled)return;
  const version=generation,scope=gisScope(),geometry=storedGeometry,format=pick('gis-format').value;
  gisBusy=true;refreshControls();
  try{
   const {exportHighwayGis,highwayGisFilename}=await import('./highway-gis-codec.js');
   if(!node.open||version!==generation)return;
   assertCurrent();
   const {bytes,mimeType,extension}=exportHighwayGis(format,{type:'FeatureCollection',features:[{type:'Feature',properties:scope,geometry}]});
   const label={registry:'ทะเบียนสายทาง',control:'ตอนควบคุม',pavement:'บัญชีผิวทาง'}[owner.ownerType];
   const url=URL.createObjectURL(new Blob([bytes],{type:mimeType})),link=document.createElement('a');
   link.href=url;link.download=highwayGisFilename(label,[scope.route_code,selectedItem().label,scope.side==='left'?'ซ้ายทาง':'ขวาทาง',km(scope.km_start_m),km(scope.km_end_m)].join(' '),extension);
   link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){if(node.open&&version===generation)gisStatus.textContent=error.message;}
  finally{if(node.open&&version===generation){gisBusy=false;refreshControls();}}
 };

 preview.onclick=()=>{
  try{
   const which=session?.preview();
   token=which?.token??null;
   status.textContent=token?'ตรวจแนวที่แก้บนแผนที่ก่อนบันทึก':'ยังไม่มีการเปลี่ยนแนวเส้น';
  }catch(e){token=null;status.textContent=e.message;}
  refreshControls();
 };

 confirm.onclick=async()=>{
  if(busy||osrmBusy||!token||!session)return;
  busy=true;
  for(const el of [section,side,preview,confirm,close])el.disabled=true;
  refreshControls();
  map?.sync();
  try{
   gisReopen=true;
   const receipt=await session.confirm(token);
   if(!receipt)throw Error('ไม่มีแนวที่ยืนยัน กรุณาเปิดใหม่');
   editing=false;hasPendingChanges=false;token=null;
   onReadback(receipt);
   showSelectedHeader(selectedItem(),side.value,receipt);
   gisStatus.textContent='เปิดหน้าต่างใหม่เพื่อใช้ไฟล์กับแนวล่าสุด';
   status.textContent='บันทึกและตรวจแนวจากฐานแล้ว';
  }catch(e){
   editing=false;token=null;
   status.textContent=e.message;
  }finally{
   busy=false;
   close.disabled=false;side.disabled=false;section.disabled=false;
   refreshControls();
   map?.sync();
  }
 };

 showSelectedHeader(sections.length===1?sections[0]:selectedItem(),'');
 refreshControls();
 node.showModal();
 return dismiss;
}