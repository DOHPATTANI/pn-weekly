import {smartChoiceField,bindSmartChoice} from './contract-controls-page.js';
import {openDirectionalLineSession} from './highway-direction-session.js';
import {readUploadedReference} from './highway-uploaded-reference.js';
import {mountPnDirectionalLeafletEditor} from './highway-direction-leaflet.js';
import {makeHighwayStationReference} from './roadnet.js';
import {mountRowLineToolbar,pinGraphic as pvPositionPin,parseHighwayPastedPoint as pastedPoint} from './row-leaflet.js';

const GIS_FORMATS=new Set(['geojson','kml','kmz','shapefile']);
const GIS_DATASETS={registry:'routes',control:'sections',pavement:'pavement'};

const OSRM_BASE='https://router.project-osrm.org/route/v1/driving';
const OSRM_UNAVAILABLE_MSG='ชุดออฟไลน์/เครือข่ายยังเรียก OSRM ไม่ได้ ยังไม่ได้ตรวจ/คำนวณตามแนวถนน กรุณาใช้โหมดวาด/แก้ไขอิสระ';
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const samePt=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1];
const roundPt=p=>[Number(Number(p[0]).toFixed(8)),Number(Number(p[1]).toFixed(8))];

export {parseHighwayPastedPoint as pastedPoint} from './row-leaflet.js';


function mountManagedLineLayout(dialog,icon,isPavement){
 const q=s=>dialog.querySelector(s);
 const head=q('.pn-direction-head'),scope=q('.pn-direction-top'),rail=q('.pn-direction-editor-tools'),surface=q('.pn-direction-map-area'),foot=q('.pn-direction-foot');
 const frame=document.createElement('div');frame.className='hw-row-map-body';
 const actions=document.createElement('div');actions.className='hw-row-editor-header-actions';
 const close=q('[data-direction-close-top]');close.className='hw-row-editor-close';
 const start=q('[data-direction-start]'),newStart=q('[data-direction-new-start]');
 newStart.className='btn primary';
 actions.append(start,newStart,close);head.append(actions);
 head.classList.remove('dialog-head');head.classList.add('hw-row-map-header');
 scope.classList.add('hw-row-map-scope');q('.pn-direction-pavement-selectors').classList.add('hw-row-editor-scope-grid');
 rail.classList.add('hw-row-map-rail');rail.tabIndex=0;surface.classList.add('hw-row-map-surface');
 foot.classList.remove('dialog-footer','pn-direction-foot');foot.setAttribute('data-row-area-footer','');
 // Use the same two direct footer groups as the right-of-way editor.
 const files=q('[data-direction-gis-footer]'),commit=foot.querySelector('.hw-editor-footer-actions');
 files.classList.add('hw-editor-footer-files');
 const role=q('[data-direction-role]');role.hidden=true;rail.append(role);
 foot.setAttribute('role','group');foot.setAttribute('aria-label',isPavement?'คำสั่งบัญชีผิวทาง':'คำสั่งแนวตอนควบคุม');
 const status=q('[data-direction-status]');status.classList.add('hw-row-map-feedback');status.setAttribute('aria-live','polite');
 foot.replaceChildren(files,commit);
 frame.append(head,scope,rail,surface,status,foot);
 dialog.replaceChildren(frame);dialog.classList.add('hw-row-map-dialog');dialog.classList.remove('pn-managed-geometry');
 const views=q('.pn-direction-fit-group');views.className='hw-row-editor-actions';
 const reference=document.createElement('section');reference.className='hw-row-editor-group';reference.setAttribute('aria-label','แผนที่และแนวอ้างอิง');
 const title=document.createElement('h3');title.textContent='แผนที่และแนวอ้างอิง';
 views.querySelector('[data-direction-fit="full"]').innerHTML=icon('map')+'ดูแนวเดิมทั้งตอน';
 for(const btn of views.querySelectorAll('.btn'))btn.classList.remove('hw-btn-sm');
 reference.append(title,views);
 const precise=q('[data-pv-precise]');precise.classList.add('hw-row-precise-tools');rail.insertBefore(reference,precise);
 precise.append(q('.pn-direction-cut-row'));
 const coords=q('[data-direction-coords]');coords.classList.add('hw-row-editor-group');rail.prepend(coords);
 q('.pn-direction-coord-grid').className='hw-row-editor-coordinates';
 for(const end of ['a','b']){
  const input=coords.querySelector('[data-direction-coordinate-'+end+']');
  input.setAttribute('data-coordinate','');input.setAttribute('aria-label','พิกัดจุด '+end.toUpperCase());
  input.placeholder='ละติจูด, ลองจิจูด';
  input.parentElement.classList.remove('field');
  const label=input.previousElementSibling;
  const kmTitle=document.createElement('b');kmTitle.dataset['directionCoordinateLabel'+end.toUpperCase()]='';
  label.removeAttribute('data-direction-coordinate-label-'+end);
  label.replaceChildren(kmTitle,document.createTextNode(end==='a'?' จุดเริ่มต้น':' จุดสิ้นสุด'));
 }
 const layers=q('[data-pv-layers]');layers.className='hw-row-layers';layers.lastElementChild.className='hw-row-map-layers';
 surface.querySelector('[data-direction-map]').setAttribute('data-row-basemap','');
 const panel=document.createElement('section');panel.className='hw-row-editor-group';panel.dataset.rowMapToolbar='';panel.setAttribute('aria-label','แถบเครื่องมือจัดการแนวบนแผนที่');
 const btn=(data,value)=>{const el=document.createElement('button');el.type='button';el.className='btn';el.dataset[data]=value;return el;};
 const inMode=(el,mode)=>{el.dataset.pvToolScope=mode;return el;};
 const action=(name)=>['draft','saved'].map(mode=>inMode(btn('pvLineAction',name),mode));
 const tool=(name)=>[inMode(q('[data-direction-new-mode='+name+']'),'draft'),inMode(q('[data-direction-tool='+name+']'),'saved')];
 const history=(name)=>[inMode(q('[data-direction-new-'+name+']'),'draft'),inMode(q('[data-direction-'+name+']'),'saved')];
 const pin=(name)=>[inMode(q('[data-direction-new-pin='+name+']'),'draft'),inMode(btn('directionPin',name),'saved')];
 const controls={a:pin('a'),b:pin('b'),move:tool('move'),add:tool('add'),
  snap:[inMode(btn('pvLineAction','snap'),'draft'),inMode(q('[data-direction-osrm]'),'saved')],
  remove:tool('remove'),bend:action('bend'),cut:tool('cut'),extend:action('extend'),
  previous:btn('pvLineAction','previous'),next:btn('pvLineAction','next'),
  undo:history('undo'),redo:history('redo'),restore:action('restore')};
 if(!isPavement){controls.previous.hidden=true;controls.next.hidden=true;}
 return mountRowLineToolbar(surface,panel,controls,icon);
}

export function showDirectionalLineDialog({
 owner,pavementSegment=null,sections,read,save,assertCurrent,onReadback,onClose,mountNativeSmartChoice,
 osrmEndpoint=OSRM_BASE,tileUrl,longdoApiKey,onTelemetry,pavementOptions=[],icon=()=>''
}){
 const isPavement=owner.ownerType==='pavement',isControl=owner.ownerType==='control',usesRowLayout=isPavement||isControl;
 const dialogTitle=isPavement?'จัดการแนวเส้นบัญชีผิวทาง':isControl?'จัดการแนวเส้นตอนควบคุม':'จัดการแนวเส้น';
 const node=document.createElement('dialog');
 node.className='pn-direction-dialog'+(isPavement?' pn-pavement-direction':isControl?' pn-control-direction':'')+(owner.ownerType==='registry'?'':' pn-managed-geometry');
 node.setAttribute('aria-label',dialogTitle);
 node.innerHTML=`<header class="dialog-head pn-direction-head"><h2>${dialogTitle}</h2><span class="pn-direction-head-status" data-direction-editor-state ${usesRowLayout?'hidden':''}></span><button type="button" class="btn pn-direction-close-top" data-direction-close-top aria-label="ปิดหน้าต่าง">${icon('close')||'×'}</button></header>
<div class="pn-direction-body">
 <div class="pn-direction-top">${isPavement?`<div class="pn-direction-pavement-selectors">${smartChoiceField('หมายเลขทางหลวงและตอนควบคุม','pv-direction-section','pvScope','')}<div class="pn-pv-interval">${smartChoiceField('แถวบัญชีที่กำลังตรวจ','pv-direction-row','pvRow','')}</div>${smartChoiceField('ประเภททาง','pv-direction-kind','pvKind','')}${smartChoiceField('ฝั่งและทิศ','pv-direction-side','pvSide','')}</div>`:isControl?`<div class="pn-direction-pavement-selectors"><div class="field"><span>หมายเลขทางหลวงและตอนควบคุม</span><output class="hw-row-editor-scope-value" data-control-line-title></output></div>${smartChoiceField('ฝั่งและทิศ','ct-direction-side','ctSide','')}</div>`:''}
  <div class="pn-direction-selectors" ${usesRowLayout?'hidden':''}>
   <strong class="pn-direction-group-heading">ข้อมูลจากทะเบียน</strong>
   <label class="field">ตอนควบคุม <select data-direction-section></select></label>
  </div>
  <section class="pn-direction-meta" ${usesRowLayout?'hidden':''} aria-label="ขอบเขตของแนวที่กำลังแก้">
   <strong class="pn-direction-group-heading">ขอบเขตของแนวที่กำลังแก้</strong>
   <div class="pn-direction-scope-fields">
    <div class="field">ประเภททาง <output data-direction-road-type>–</output></div>
    <label class="field">ฝั่งและทิศ <select data-direction-side><option value="">เลือกซ้ายหรือขวา</option><option value="left">ซ้ายทาง · A → B</option><option value="right">ขวาทาง · B → A</option></select></label>
    <div class="field pn-direction-scope-station">ช่วง กม. <output data-direction-window>–</output></div>
   </div>
  </section>
  <details class="pn-direction-scope-notes" ${usesRowLayout?'hidden':''}><summary>รายละเอียดขอบเขต</summary>
   <p class="sub" data-direction-route-section></p>
   <p class="sub" data-direction-station></p>
   <p class="sub" data-direction-selected-side></p>
   <p class="pn-direction-pavement-note" data-direction-pavement-note hidden></p>
  </details>
  </div>
 <div class="pn-direction-workspace">
  <aside class="pn-direction-editor-tools" aria-label="${usesRowLayout?'ข้อมูลและแนวอ้างอิง':'เครื่องมือจัดการแนวเส้น'}">
   <div class="pn-pv-new-tools" hidden data-direction-new-tools><button type="button" class="btn hw-btn-sm" data-direction-new-start>${icon('add')}<span>สร้างแนวใหม่</span></button><button type="button" class="btn hw-btn-sm" data-direction-new-pin="a">${icon('map')}ปักจุด A</button><button type="button" class="btn hw-btn-sm" data-direction-new-pin="b">${icon('map')}ปักจุด B</button><button type="button" class="btn hw-btn-sm" data-direction-new-mode="move">ย้ายจุด</button><button type="button" class="btn hw-btn-sm" data-direction-new-mode="add">แทรกจุด</button><button type="button" class="btn hw-btn-sm" data-direction-new-mode="remove">ลบจุด</button><button type="button" class="btn hw-btn-sm" data-direction-new-mode="cut">ตัดช่วงจุด</button><button type="button" class="btn hw-btn-sm" data-direction-new-undo disabled>ย้อนกลับ</button><button type="button" class="btn hw-btn-sm" data-direction-new-redo disabled>ทำซ้ำ</button></div>
   <p class="sub pn-direction-mobile-tools-note">เครื่องมือเพิ่มเติม เลื่อนดูด้านล่าง</p>

 <div class="pn-direction-panels">
  <fieldset class="pn-manual-card pn-direction-card" data-direction-coords hidden>
   <legend data-direction-coordinate-legend>พิกัด A/B</legend>
   <p class="sub pn-pv-coordinate-basis" data-pv-coordinate-basis hidden></p>
   <div class="pn-direction-coord-grid">
    <label class="field"><span data-direction-coordinate-label-a>พิกัดจุด A</span><input data-direction-coordinate-a readonly></label>
    <label class="field"><span data-direction-coordinate-label-b>พิกัดจุด B</span><input data-direction-coordinate-b readonly></label>
   </div>
   ${usesRowLayout?'':`<div class="pn-direction-paste-row" data-direction-paste-row>
    <label class="field">วางพิกัด Google Maps <input data-direction-paste placeholder="เช่น 6.700000, 101.100000 หรือลิงก์ Google Maps"></label>
    <div class="pn-direction-inline-actions">
     <button type="button" class="btn hw-btn-sm" data-direction-a>ใช้พิกัด A</button>
     <button type="button" class="btn hw-btn-sm" data-direction-b>ใช้พิกัด B</button>
    </div>
   </div>`}
  </fieldset>
</div>
   ${usesRowLayout?`<details class="pn-pv-precise" data-pv-precise hidden><summary>แก้ตามลำดับจุด</summary>
  <div class="pn-direction-panels">
   <label class="field">ลำดับจุดในแนว<input type="number" min="2" step="1" data-pv-point-index></label>
   <label class="field">พิกัดจุดดัด<input inputmode="text" placeholder="ละติจูด, ลองจิจูด" data-pv-point-coordinate></label>
  </div>
  <div class="pn-direction-inline-actions"><button type="button" class="btn hw-btn-sm" data-pv-point-action="insert">เพิ่มก่อนจุดที่เลือก</button><button type="button" class="btn hw-btn-sm" data-pv-point-action="move">ย้ายจุดตามพิกัด</button><button type="button" class="btn hw-btn-sm" data-pv-point-action="remove">ลบจุดที่เลือก</button></div>
 </details>`:''}
   <div class="pn-direction-mode-choice" data-direction-mode-choice hidden>
    <strong class="pn-direction-group-heading">โหมดแก้เส้น</strong>
    <div class="pn-direction-mode-switch" role="radiogroup" aria-label="โหมดการแก้ไขแนวเส้น">
     <label class="pn-direction-radio"><input type="radio" name="direction-route-mode" value="free" data-direction-mode="free" checked> วาด / แก้ไขอิสระ</label>
     <label class="pn-direction-radio"><input type="radio" name="direction-route-mode" value="osrm" data-direction-mode="osrm"> ตามถนน</label>
    </div>
   </div>
 <div class="pn-direction-toolbar-bar" data-direction-toolbar hidden>
  <div class="pn-direction-toolbar-actions">
   <button type="button" class="btn primary" data-direction-start></button>
   <strong class="pn-direction-group-heading" data-direction-free-tools>แก้ไขรูปทรง</strong>
   <div class="pn-direction-tool-group" data-direction-free-tools role="group" aria-label="เครื่องมือแก้ไขแนวเส้น">
    <button type="button" class="btn hw-btn-sm" data-direction-tool="move" aria-pressed="false">${icon('edit')}ลากจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="add" aria-pressed="false">${icon('add')}เพิ่มจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="remove" aria-pressed="false">${icon('delete')}ลบจุด</button>
    <button type="button" class="btn hw-btn-sm" data-direction-tool="cut" aria-pressed="false">${icon('tools')}ตัดเส้น</button>

   </div>

<div class="pn-direction-panels">
  <fieldset class="pn-manual-card pn-direction-card" data-direction-tools hidden>
   <legend><span data-direction-free-tools>ระบุช่วงจุดตัด</span><span class="pn-direction-road-heading">เครื่องมือตามถนน</span></legend>
   <div class="pn-direction-cut-row" data-direction-free-tools>
    <label class="field">ตำแหน่งจุดเริ่มตัด (นับจาก 1) <input type="number" min="2" step="1" data-direction-cut-a></label>
    <label class="field">ตำแหน่งจุดสุดท้ายที่ตัด <input type="number" min="2" step="1" data-direction-cut-b></label>
    <button type="button" class="btn hw-btn-sm" data-direction-cut>ตัดช่วงจุดด้านใน</button>
   </div>
   <div class="pn-direction-osrm-box" data-direction-osrm-box>
     <button type="button" class="btn hw-btn-sm" data-direction-osrm>${icon('map')}หาแนวถนน</button>
    <p class="sub" data-direction-osrm-status></p>
   </div>
  </fieldset>
 </div>
   <strong class="pn-direction-group-heading">แผนที่และแนวอ้างอิง</strong>
   <div class="pn-direction-fit-group" role="group" aria-label="มุมมองแผนที่">
    <button type="button" class="btn hw-btn-sm" data-direction-fit="draft">${icon('map')}ซูมช่วง A–B</button>
    <button type="button" class="btn hw-btn-sm" data-direction-fit="full">${icon('map')}ดูแนวอ้างอิง</button>
   </div>
   <strong class="pn-direction-group-heading">ประวัติการแก้ไข</strong>
   <div class="pn-direction-inline-actions">
    <button type="button" class="btn hw-btn-sm" data-direction-undo>${icon('history')}ย้อนกลับ</button>
    <button type="button" class="btn hw-btn-sm" data-direction-redo>${icon('retry')}ทำซ้ำ</button>
   </div>
  </div>
  <p class="sub pn-direction-mode-hint" data-direction-mode-hint></p>
 </div>
   <fieldset class="pn-manual-card pn-direction-card" data-direction-gis hidden>
    <legend>ไฟล์แนวเส้นเฉพาะตอนและฝั่งที่เลือก</legend>
    <input type="file" aria-label="นำเข้าแนวเส้น" accept=".geojson,.kml,.kmz,.zip" data-direction-gis-input hidden disabled>
    <p class="sub" aria-live="polite" data-direction-gis-status></p>
   </fieldset>
  </aside>
  <section class="pn-direction-map-area" aria-label="แผนที่แนวเส้น">
   <div class="pn-direction-map" data-direction-map hidden></div>
   <p class="pn-direction-map-placeholder">เลือกตอนควบคุมและฝั่ง เพื่อดูแผนที่และแนวเส้น</p>
   ${usesRowLayout?`<details class="pn-pv-map-layers" data-pv-layers hidden><summary class="btn" aria-label="ชั้นแผนที่" title="ชั้นแผนที่">${icon('layers')||icon('map')||'▱'}</summary>
    <div><button type="button" class="btn hw-btn-sm" data-pv-layer="reference" aria-pressed="true">แนวอ้างอิง</button><button type="button" class="btn hw-btn-sm" data-pv-layer="stored" aria-pressed="true">แนวเดิม</button><button type="button" class="btn hw-btn-sm" data-pv-layer="peer" aria-pressed="true">แนวอีกฝั่ง</button><button type="button" class="btn hw-btn-sm" data-pv-layer="uploaded" aria-pressed="false" hidden>แนวจากไฟล์</button></div>
  </details>`:''}
   <div class="pn-direction-map-key" data-direction-map-key hidden aria-label="คำอธิบายแนวเส้น">
    <span><i></i><span data-direction-reference-label>แนวอ้างอิง</span></span>
    <span data-direction-edit-key hidden><i></i>แนวแก้ไข</span>
    <span data-direction-peer-key hidden><i></i><span data-direction-peer-label>อีกฝั่ง</span></span>
   </div>
  </section>
 </div>
</div>
<footer class="dialog-footer pn-direction-foot">
 <div class="pn-direction-footer-copy">
  <p class="sub" data-direction-role></p>
  <p role="status" data-direction-status></p>
 </div>
 <div class="dialog-actions">
  <div data-direction-gis-footer hidden><button type="button" class="btn hw-gis-icon-btn" aria-label="นำเข้า" title="นำเข้า" data-direction-gis-open disabled>${icon('import')}</button><details class="file-menu hw-gis-export-menu" data-direction-gis-export><summary class="btn hw-gis-icon-btn" aria-label="ส่งออก" title="ส่งออก" aria-disabled="true">${icon('export')}</summary><div class="file-menu-items" aria-label="รูปแบบส่งออก"><button type="button" class="btn" data-direction-gis-format="geojson">GeoJSON</button><button type="button" class="btn" data-direction-gis-format="shapefile">Shapefile ZIP</button><button type="button" class="btn" data-direction-gis-format="kml">KML</button><button type="button" class="btn" data-direction-gis-format="kmz">KMZ</button></div></details></div>
  <div class="hw-editor-footer-actions"><button type="button" class="btn" data-direction-close>${icon('close')}ยกเลิก</button>
  <button type="button" class="btn" data-direction-preview disabled>${icon('eye')}ตรวจแนว</button>
  <button type="button" class="btn primary" data-direction-confirm disabled>${icon('save')}บันทึก</button></div>
 </div>
</footer>`;
 document.body.append(node);
 const docked=usesRowLayout?mountManagedLineLayout(node,icon,isPavement):null;

 const pick=key=>node.querySelector('[data-direction-'+key+']');
 const role=pick('role'),section=pick('section'),side=pick('side'),routeSection=pick('route-section'),selectedSide=pick('selected-side');
 if(isPavement)side.append(new Option('ไป–กลับ','both'));
 const station=pick('station'),pavNote=pick('pavement-note'),toolbar=pick('toolbar'),start=pick('start'),modeHint=pick('mode-hint');
 const stage=pick('map'),coords=pick('coords'),pasteRow=pick('paste-row'),tools=pick('tools');
 const preview=pick('preview'),confirm=pick('confirm'),close=pick('close'),status=pick('status');
 const undoBtn=pick('undo'),redoBtn=pick('redo'),cutBtn=pick('cut'),cutA=pick('cut-a'),cutB=pick('cut-b');
 const pasteInput=pick('paste'),pasteA=pick('a'),pasteB=pick('b');
 const osrmBtn=pick('osrm'),osrmStatus=pick('osrm-status');
 const toolButtons=[...node.querySelectorAll('[data-direction-tool]')];
 const fitButtons=[...node.querySelectorAll('[data-direction-fit]')];
 const modeRadios=[...node.querySelectorAll('[data-direction-mode]')];
 const pinButtons=[...node.querySelectorAll('[data-direction-pin]')];

 role.textContent=isPavement
  ?'บันทึกเฉพาะช่วง กม. และฝั่งของแถวที่เลือก ไม่เปลี่ยนแนวทะเบียนหรือแนวอีกฝั่ง'
  :'จัดการแนวเฉพาะตอนและด้านที่เลือก ไม่เปลี่ยนเลข กม. ทางการ';

 if(sections.length>1)section.append(new Option('เลือกตอนควบคุม',''));
 for(const item of sections)section.append(new Option([item.routeCode,item.label].filter(Boolean).join(' / '),item.sectionId));
 const syncSectionChoice=!usesRowLayout&&sections.length>1?mountNativeSmartChoice?.(section,'hw-direction-section-choice','ตอนควบคุม'):null;

 const km=m=>{
  const n=m===null||m===undefined||m===''?NaN:Number(m);
  return Number.isSafeInteger(n)&&n>=0?Math.floor(n/1000)+'+'+String(n%1000).padStart(3,'0'):'ไม่ระบุ';
 };
 const routeSectionLabel=item=>{
  if(!item)return 'กรุณาเลือกตอนควบคุม';
  const rc=item.routeCode?`ทล. ${item.routeCode} · `:'';
  return `สาย/ตอนที่เลือก: ${rc}${item.label||item.sectionId}`;
 };

 const gisInput=pick('gis-input'),gisOpen=pick('gis-open'),gisExport=pick('gis-export'),gisStatus=pick('gis-status');
 gisOpen.onclick=()=>{if(!gisOpen.disabled)gisInput.click();};
 let gisBusy=false,gisReview=false,gisReopen=false,storedGeometry=null,storedBaseline='';
 let newDraft=[],newSide='',newArmed=false,newMode='move',newCut=null,newPin='',peerGeometry=null,uploaded=null;
 const uploadedSources=new Map();
 let applyNewDraft=null,originalPavement=null,pavementReference=[];
 const displayLayers={reference:true,stored:true,peer:true,uploaded:false};
 let pavementWholeView=false;
 const pickPv=key=>node.querySelector('[data-pv-'+key+']');
 const newPast=[],newFuture=[];
 const gisScope=()=>{
  const item=selectedItem(),range=isPavement?pavementSegment:item;
  const start=range?.kmStartM,end=range?.kmEndM;
  if(!item?.routeCode||!item?.sectionCode||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||
      (isPavement&&(!range.lane)))return null;
  return {dataset:GIS_DATASETS[owner.ownerType],route_code:item.routeCode,section_code:item.sectionCode,
   km_start_m:start,km_end_m:end,side:session?.scope?.side||newSide,
   ...(isPavement?{lane:range.lane}:{})};
 };
 const gisExportSource=()=>{
  const scope=gisScope();
  if(!scope||!['left','right','both'].includes(scope.side)||gisReopen)return null;
  // Like ROW, export the edited geometry when it differs from the line opened for this row.
  const editedPoints=usesRowLayout&&session&&hasPendingChanges?session.geometry().coordinates:null;
  const changed=editedPoints&&(!originalPavement||editedPoints.length!==originalPavement.length||
   editedPoints.some((p,i)=>!samePt(p,originalPavement[i])));
  const source=changed?{points:editedPoints,label:'แนวร่าง'}:
   newSide&&newDraft.length>1?{points:newDraft,label:'แนวร่าง'}:
   session?.hasStoredGeometry&&storedGeometry?{points:storedGeometry.coordinates,label:storedBaseline==='main_reference_for_parallel'?'แนวตั้งต้นทางขนานอ้างอิงทางหลัก':storedBaseline?'แนวตั้งต้น':'แนวบันทึก'}:
   isPavement&&pavementReference.length>1?{points:pavementReference,label:'แนวอ้างอิง'}:null;
  if(!source||!Array.isArray(source.points)||source.points.length<2||source.points.length>10000||!source.points.every(valid))return null;
  return {scope,label:source.label,geometry:{type:'LineString',coordinates:source.points.map(p=>[...p])}};
 };
 const telemetry=[];
 let map=null,session=null,generation=0,token=null,busy=false,editing=false;
 let activeTool='move',pinOnMap='',routeMode='free',osrmBusy=false,osrmAbort=null,selectedCutIndex=null,hasPendingChanges=false;
 const history=[],future=[];

 function recordTelemetry(kind,detail={}){
  const entry={ts:new Date().toISOString(),kind,sectionId:session?.scope?.sectionId??null,side:session?.scope?.side??null,...detail};
  telemetry.push(entry);
  node.dataset.osrmTelemetry=JSON.stringify(entry);
  if(detail.status)node.dataset.osrmState=detail.status;
  onTelemetry?.(entry);
 }

 const selectedItem=()=>sections.find(x=>x.sectionId===section.value)??null;
 const isParallel=()=>isPavement&&pavementSegment?.roadKind==='parallel';
 const wholeSection=()=>isParallel()?[]:(selectedItem()?.referenceParts??[]);
 function referenceForPavementRow(sideValue){
  if(isParallel())return [];
  const axis=selectedItem()?.officialAxis,row=pavementSegment;
  if(!axis||!row||row.sectionId!==section.value)return [];
  try{
   const base=makeHighwayStationReference(axis,{start:row.kmStartM,end:row.kmEndM});
   const points=[base.defaults[0],...base.line.filter((_,i)=>base.cum[i]>base.from&&base.cum[i]<base.to),base.defaults[1]].map(roundPt).filter((p,i,a)=>!i||!samePt(p,a[i-1]));
   return points.length>1?(sideValue==='right'?points.reverse():points):[];
  }catch{return [];}
 }
 const coordinate=(key,point)=>{
  const field=pick('coordinate-'+key);
  field.value=point?[point[1],point[0]].map(n=>Number(n).toFixed(8)).join(', '):'';
  if(usesRowLayout){delete field.dataset.pendingPoint;field.removeAttribute('aria-invalid');field.setCustomValidity('');}
 };
 const refreshCoordinates=()=>{const pts=session?.geometry().coordinates??[];coordinate('a',pts[0]);coordinate('b',pts.at(-1));};

 function showSelectedHeader(item,sideValue,loadedSession=null,missingMessage=''){
  routeSection.textContent=routeSectionLabel(item);
  const range=isPavement?pavementSegment:item;
  pick('road-type').textContent=range?.roadType||range?.road_type||'ไม่ระบุ';
  for(const [key,left] of [['left',true],['right',false]]){
   const option=[...side.options].find(option=>option.value===key);
   const from=left?item?.originName:item?.destinationName,to=left?item?.destinationName:item?.originName;
   if(option)option.textContent=(left?'ซ้ายทาง':'ขวาทาง')+' · '+(from&&to?from+' → '+to:left?'A → B':'B → A');
  }
  if(usesRowLayout){
   const reverse=sideValue==='right', a=reverse?range?.kmEndM:range?.kmStartM, b=reverse?range?.kmStartM:range?.kmEndM;
   pick('coordinate-legend').textContent='พิกัด A/B';
   pick('coordinate-label-a').textContent='A · กม. '+km(a);
   pick('coordinate-label-b').textContent='B · กม. '+km(b);
  }
  pick('window').textContent=item?`${km(range?.kmStartM)}–${km(range?.kmEndM)}`:'–';
  station.textContent=item?isPavement?`ช่วงบัญชี: ${km(pavementSegment?.kmStartM)} ถึง ${km(pavementSegment?.kmEndM)}`:`กม. ทางการ (อ่านอย่างเดียว): ${km(item.kmStartM)} ถึง ${km(item.kmEndM)}`:'';
  if(!sideValue){
   selectedSide.textContent='ด้านที่เลือก: ยังไม่ได้เลือก (จะอ่านเฉพาะด้านที่ยืนยันจากฐานข้อมูล ไม่ดึงอีกด้านมาแทน)';
  }else{
   const sideName=sideValue==='both'?'ไป–กลับ':sideValue==='left'?'ซ้าย':'ขวา';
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
  if(docked){
   docked.dock.hidden=stage.hidden;
   for(const x of docked.dock.querySelectorAll('[data-pv-tool-scope]'))x.hidden=(x.dataset.pvToolScope==='saved')!==Boolean(session);
  }
  pick('editor-state').textContent=busy?'กำลังบันทึก':editing?(hasPendingChanges?'กำลังแก้แนวเส้น · ยังไม่บันทึก':'กำลังแก้แนวเส้น'):session?'ดูแนวเส้น':'เลือกตอนและฝั่ง';
  pick('map-key').hidden=usesRowLayout||!session||stage.hidden;
  const comparing=Boolean((editing||gisReview)&&storedGeometry?.coordinates);
  pick('edit-key').hidden=!editing&&!gisReview;
  pick('reference-label').textContent=comparing?'แนวเดิม':'แนวอ้างอิง';
  pick('map-key').toggleAttribute('data-editing',comparing);
  const mapReady=mapState==='ready';
  const osmUnavailable=mapState==='osm-unavailable';
  pick('peer-key').hidden=!peerGeometry;
  if(pick('upload-key'))pick('upload-key').hidden=!uploaded;
  const gisAvailable=Boolean(session?.hasStoredGeometry&&storedGeometry&&gisScope()&&!gisReopen);
  const draftScope=Boolean(newSide&&gisScope());
  const pvDraftPoints=newDraft.length?newDraft:pavementReference;
  pick('new-tools').hidden=!isPavement||Boolean(session);
  pick('new-start').hidden=isPavement&&(Boolean(session)||pavementReference.length>1||stage.hidden);
  pick('new-start').disabled=!draftScope;
  for(const btn of node.querySelectorAll('[data-direction-new-pin]')){
   btn.disabled=!draftScope||(btn.dataset.directionNewPin==='b'&&!pvDraftPoints.length)||busy||gisBusy||pavementWholeView;
   btn.setAttribute('aria-pressed',String(newPin===btn.dataset.directionNewPin));
  }
  pick('new-tools').toggleAttribute('data-awaiting-side',!draftScope);
  pick('new-undo').disabled=!newPast.length;
  pick('new-redo').disabled=!newFuture.length;
  for(const btn of node.querySelectorAll('[data-direction-new-mode]')){btn.disabled=pvDraftPoints.length<2||pavementWholeView;btn.setAttribute('aria-pressed',String(!newArmed&&btn.dataset.directionNewMode===newMode));}
  pick('new-start').setAttribute('aria-pressed',String(newArmed));
  pick('gis').hidden=!session&&!draftScope;
  gisInput.disabled=busy||gisBusy||(!draftScope&&(!gisAvailable||!session?.canEdit||!mapReady||editing));
  const exportDisabled=busy||gisBusy||!gisExportSource();
  gisExport.querySelector('summary').title=exportDisabled?'ยังไม่มีแนวของช่วง กม. ที่ส่งออกได้':'ส่งออกแนวของช่วง กม. ที่เลือก';
  gisExport.querySelector('summary').setAttribute('aria-disabled',String(exportDisabled));
  if(exportDisabled)gisExport.open=false;
  gisOpen.disabled=gisInput.disabled;
  pick('gis-footer').hidden=owner.ownerType==='registry'&&!session&&!draftScope;

  const startLabel=storedBaseline?'แก้แนวตั้งต้น':!session?.hasStoredGeometry?'สร้างแนวใหม่':'แก้ไขแนวเดิม';
  const needStartReason=`ต้องกด "${startLabel}" ก่อนจึงจะแก้ไขแนวเส้นได้`;
  const blockReason=!session?'ยังไม่ได้โหลดแนวเส้น':!session.canEdit?'ดูแนวอ้างอิงเท่านั้น ฐานข้อมูลยังไม่เปิดสิทธิ์บันทึกด้านนี้':osmUnavailable?'โหลดพื้นแผนที่ OpenStreetMap ไม่ได้ ยังเปิดแก้ไขบนแผนที่ฐานไม่ได้':!mapReady?'กำลังโหลดแผนที่ฐาน OpenStreetMap':'';

  {
   start.textContent=startLabel;
   start.hidden=!session||editing;
   start.disabled=!session?.canEdit||busy||osrmBusy||editing||gisBusy||!mapReady;
   start.title=start.disabled?(blockReason||(editing?'กำลังแก้ไขแนวเส้นอยู่':'')):`คลิกเพื่อ${startLabel}จากพิกัด A/B เดิม`;
  }

  for(const btn of fitButtons){
   const pathMissing=usesRowLayout&&(btn.dataset.directionFit==='full'?!wholeSection().length:pts.length<2&&newDraft.length<2&&pavementReference.length<2);
   btn.disabled=!map||busy||mapState==='fallback'||pathMissing;
   btn.title=btn.disabled?'แผนที่ยังไม่พร้อมใช้งาน':btn.dataset.directionFit==='full'?'ซูมดูแนวอ้างอิงเดิมทั้งตอน':'ซูมให้พอดีกับช่วงจุด A–B ปัจจุบัน';
  }

  const hasInterior=pts.length>2;
  for(const btn of toolButtons){
   const toolName=btn.dataset.directionTool;
   const needsInterior=toolName==='remove'||toolName==='cut';
   btn.setAttribute('aria-pressed',String(editing&&activeTool===toolName));
   if(!editing||busy||osrmBusy||!session?.canEdit||pavementWholeView){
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

  const editActive=editing&&!busy&&!osrmBusy&&Boolean(session?.canEdit)&&!pavementWholeView;
  for(const btn of pinButtons){btn.disabled=!editActive||!mapReady;btn.setAttribute('aria-pressed',String(pinOnMap===btn.dataset.directionPin));}
  if(usesRowLayout){
   for(const end of ['a','b'])pick('coordinate-'+end).readOnly=!editActive||!mapReady;
  }else{
   pasteInput.disabled=pasteA.disabled=pasteB.disabled=!editActive;
   pasteA.title=editActive?'นำพิกัดที่วางมาแทนที่ปลายแนว A':(blockReason||needStartReason);
   pasteB.title=editActive?'นำพิกัดที่วางมาแทนที่ปลายแนว B':(blockReason||needStartReason);
  }

  cutA.disabled=!editActive||!hasInterior;
  cutB.disabled=!editActive||!hasInterior;
  cutBtn.disabled=!editActive||!hasInterior;
  cutBtn.title=!editActive?(blockReason||needStartReason):!hasInterior?'ต้องมีจุดด้านในอย่างน้อย 1 จุดจึงจะตัดช่วงได้':'ตัดช่วงจุดด้านในระหว่างลำดับที่ระบุ';

  for(const radio of modeRadios){
   radio.disabled=!editActive;
   radio.checked=radio.value===routeMode;
   radio.parentElement.title=editActive?'':(blockReason||needStartReason);
  }
  osrmBtn.disabled=!editActive||(!usesRowLayout&&routeMode!=='osrm');
  osrmBtn.title=!editActive?(blockReason||needStartReason):routeMode!=='osrm'?'เลือกโหมด "ตามถนน" ก่อนจึงจะหาแนวถนนได้':'คำนวณแนวตามถนนจริงจากบริการ OSRM';

  preview.disabled=!editActive||!hasPendingChanges||!mapReady;
  preview.title=!editing?(blockReason||needStartReason):!mapReady?'แผนที่ OpenStreetMap ยังไม่พร้อม':!hasPendingChanges?'ยังไม่มีการเปลี่ยนแปลงแนวเส้น':'ตรวจแนวแนวที่แก้บนแผนที่ก่อนบันทึก';
  confirm.disabled=busy||osrmBusy||!token||!mapReady||pavementWholeView;
  confirm.title=isPavement&&!session&&newSide?'ฐานข้อมูลยังไม่พร้อมบันทึกแนวของรายการนี้ สามารถเก็บไฟล์ร่างได้':!token?'กรุณากด "ตรวจแนว" เพื่อตรวจแนวก่อนบันทึก':'บันทึกแนวเส้นลงฐานข้อมูล';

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
  if(newSide&&!session&&newDraft.length>1)preview.disabled=busy||gisBusy||osrmBusy||pavementWholeView;
  if(usesRowLayout){
   const pathLength=session?pts.length:pvDraftPoints.length;
   const usable=mapReady&&!gisBusy&&!busy&&!osrmBusy&&!pavementWholeView&&(session?editActive:!!newSide);
   const precise=pickPv('precise');precise.hidden=!usable||pathLength<2;
   pickPv('layers').hidden=stage.hidden;
   const uploadedLayer=node.querySelector('[data-pv-layer=uploaded]');
   uploadedLayer.hidden=!uploaded;uploadedLayer.setAttribute('aria-pressed',String(displayLayers.uploaded));
   for(const btn of node.querySelectorAll('[data-pv-line-action]')){
    const op=btn.dataset.pvLineAction;
    btn.disabled=!usable||(['previous','next'].includes(op)&&!session)||(op==='restore'?!pathLength:pathLength<2);
    if(op==='extend')btn.setAttribute('aria-pressed',String(session?activeTool==='extend':newMode==='extend'));
   }
  }
 }

 function usePvPath(next){
  if(session)return change({type:'LineString',coordinates:next});
  if(!newSide||!applyNewDraft)return false;
  return applyNewDraft(next);
 }
 function activePvPath(){return session?session.geometry().coordinates:(newDraft.length?newDraft:pavementReference).map(p=>p.slice());}
 for(const btn of node.querySelectorAll('[data-pv-layer]'))btn.onclick=()=>{
  const key=btn.dataset.pvLayer;displayLayers[key]=!displayLayers[key];
  btn.setAttribute('aria-pressed',String(displayLayers[key]));map?.sync();
 };
 for(const btn of node.querySelectorAll('[data-pv-point-action]'))btn.onclick=()=>{
  try{
   const path=activePvPath(),op=btn.dataset.pvPointAction,i=Number(pickPv('point-index').value)-1;
   if(!Number.isInteger(i)||i<1||i>=path.length-(op==='insert'?0:1))throw Error('เลือกเฉพาะจุดภายในแนว ไม่รวมจุด A หรือ B');
   if(op==='remove')path.splice(i,1);
   else{
    const point=roundPt(pastedPoint(pickPv('point-coordinate').value));
    if(op==='insert')path.splice(i,0,point);else path[i]=point;
   }
   usePvPath(path);
  }catch(error){status.textContent=error.message;}
 };

 async function joinPvEndpoint(op){
  if(!session?.hasStoredGeometry||!pavementSegment)throw Error('เลือกแนวผิวทางที่บันทึกไว้ก่อนเชื่อมรอยต่อ');
  const row=pavementSegment,requested=session.scope,key=requested.side,version=generation;
  const previous=op==='previous',stationM=previous?row.kmStartM:row.kmEndM;
  const found=pavementOptions.filter(r=>r.id!==row.id&&r.sectionId===row.sectionId&&r.roadKind===row.roadKind&&r.lane===row.lane&&(previous?r.kmEndM:r.kmStartM)===stationM);
  if(found.length!==1)throw Error(found.length?'มีหลายรายการที่ กม. นี้ จึงไม่เลือกแทน':'ไม่พบช่วงข้างเคียงฝั่งเดียวกันที่ใช้ กม. ร่วมกัน');
  const neighbor=found[0];
  const current=()=>{assertCurrent();if(version!==generation||!node.open||session?.scope!==requested)throw Error('รายการเปลี่ยน กรุณาเปิดใหม่');};
  const other=await openDirectionalLineSession({...requested,ownerId:neighbor.id},{read,save:()=>null,assertCurrent:current});
  current();
  let evidence;try{evidence=JSON.parse(other.scope.sourceId);}catch{}
  if(!other.hasStoredGeometry||!Array.isArray(evidence)||evidence[2]!==neighbor.lane||Number(evidence[3])!==neighbor.kmStartM||Number(evidence[4])!==neighbor.kmEndM||other.scope.activationRevision!==requested.activationRevision)throw Error('แนวที่บันทึกของช่วงข้างเคียงยังยืนยันกับแถวนี้ไม่ได้');
  const reverse=key==='right',otherPath=other.geometry().coordinates,path=activePvPath();
  const useFirst=previous===reverse,i=previous!==reverse?0:path.length-1;
  const point=useFirst?otherPath[0]:otherPath.at(-1);
  if(samePt(path[i],point)){status.textContent='รอยต่อตรงกันแล้ว';return;}
  path[i]=point.slice();
  if(usePvPath(path))status.textContent='เชื่อมรอยต่อในร่างแล้ว ไม่เปลี่ยนช่วงข้างเคียง';
 }

 for(const btn of node.querySelectorAll('[data-pv-line-action]'))btn.onclick=async()=>{
  if(btn.disabled)return;
  const op=btn.dataset.pvLineAction;
  try{
   if(op==='restore'){
    if(session&&!originalPavement)return;
    usePvPath(session?originalPavement.map(p=>p.slice()):[]);
    status.textContent='คืนแนวเดิมในร่างแล้ว';return;
   }
   if(op==='previous'||op==='next'){
    status.textContent='กำลังอ่านพิกัดรอยต่อ…';
    await joinPvEndpoint(op);return;
   }
   if(op==='snap'){
    await snapPvDraft();return;
   }
   pinOnMap=newPin='';newArmed=false;
   if(session){routeMode='free';activeTool=op==='bend'?'move':'extend';}
   else newMode=op==='bend'?'move':'extend';
   status.textContent=op==='bend'?'ลากเครื่องหมาย + บนแนวเพื่อเพิ่มจุดดัด':'คลิกต่อจากปลายแนว B โดยไม่เปลี่ยนช่วง กม. ในบัญชี';
   refreshControls();map?.sync();
  }catch(error){if(node.open)status.textContent=error.message;}
 };

 async function snapPvDraft(){
  const version=generation,points=activePvPath();
  if(!newSide||session||points.length<2||points.length>12)throw Error('ใช้จุด A/B และจุดดัดไม่เกิน 12 จุดต่อการเกาะแนว');
  osrmBusy=true;const control=new AbortController();osrmAbort=control;
  const timeout=setTimeout(()=>control.abort(),8000);refreshControls();status.textContent='กำลังเกาะแนวถนน…';
  try{
   const url=osrmEndpoint.replace(/\/$/,'')+'/'+points.map(p=>p.join(',')).join(';')+'?overview=full&geometries=geojson';
   const response=await fetch(url,{signal:control.signal});
   if(!response.ok)throw Error('ติดต่อบริการเกาะแนวถนนไม่ได้ ร่างเดิมยังอยู่');
   const result=await response.json(),g=result?.routes?.[0]?.geometry;
   if(result.code!=='Ok'||g?.type!=='LineString'||!Array.isArray(g.coordinates)||g.coordinates.length<2||g.coordinates.length>10000||!g.coordinates.every(valid))throw Error('ไม่พบแนวถนนที่ใช้ได้ ร่างเดิมยังอยู่');
   if(version!==generation||!node.open)return;
   newArmed=false;newPin='';newMode='move';osrmBusy=false;
   const clean=g.coordinates.map(roundPt).filter((p,i,a)=>i===0||!samePt(p,a[i-1]));
   if(clean.length<2||!applyNewDraft(clean))throw Error('แนวถนนที่ได้สั้นเกินไป ร่างเดิมยังอยู่');
   status.textContent='ได้แนวถนนเป็นร่างชั่วคราว แต่ขอบเขตนี้ยังบันทึกไม่ได้ · ส่งออกเก็บไว้ได้';
  }finally{
   clearTimeout(timeout);
   if(version===generation&&node.open){osrmBusy=false;refreshControls();}
  }
 }

 function change(next,record=true){
  if(!session?.canEdit||!editing||busy||osrmBusy||pavementWholeView)return false;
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
   if(session.revision===1&&!usesRowLayout){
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

 for(const btn of toolButtons)btn.onclick=()=>{if(!btn.disabled){pinOnMap='';setTool(btn.dataset.directionTool);}};
 for(const btn of pinButtons)btn.onclick=()=>{
  if(btn.disabled)return;
  const end=btn.dataset.directionPin;
  pinOnMap=pinOnMap===end?'':end;
  status.textContent=pinOnMap?'คลิกบนแผนที่เพื่อปักจุด '+end.toUpperCase():'ออกจากโหมดปักหมุด';
  refreshControls();map?.sync();
 };
 for(const btn of fitButtons)btn.onclick=()=>{
  if(btn.disabled)return;
  const full=btn.dataset.directionFit==='full';
  if(map?.focus(full)&&usesRowLayout){
   pavementWholeView=full;pinOnMap='';newPin='';newArmed=false;
   status.textContent=full?'แนวเดิมทั้งตอนสำหรับอ้างอิง · กดซูมช่วง A–B เพื่อกลับไปแก้เฉพาะรายการ':'กลับมาที่ช่วง กม. ของแถวที่เลือกแล้ว';
   refreshControls();map?.sync();
  }
 };

 if(!usesRowLayout)for(const end of ['a','b'])pick(end).onclick=()=>{
  if(pick(end).disabled)return;
  try{
   const g=session.geometry(),p=pastedPoint(pasteInput.value);
   g.coordinates[end==='a'?0:g.coordinates.length-1]=p;
   if(change(g))map?.focus(false);
  }catch(e){status.textContent=e.message;}
 };
 function applyInlinePavementCoordinates(focusInvalid=false){
  const fields=['a','b'].map(end=>pick('coordinate-'+end));
  const changes=fields.map((field,i)=>({field,i})).filter(({field})=>field.dataset.pendingPoint);
  if(!changes.length)return true;
  const path=session?.geometry().coordinates;
  if(!editing||busy||osrmBusy||pavementWholeView||!path||path.length<2)return false;
  let invalid=null;
  for(const {field,i} of changes){
   try{path[i===0?0:path.length-1]=roundPt(pastedPoint(field.value));field.removeAttribute('aria-invalid');field.setCustomValidity('');}
   catch(error){field.setAttribute('aria-invalid','true');field.setCustomValidity(error.message);invalid??=field;status.textContent=error.message;}
  }
  if(invalid){if(focusInvalid)invalid.focus();return false;}
  try{if(!change({type:'LineString',coordinates:path}))refreshCoordinates();return true;}
  catch(error){status.textContent=error.message;return false;}
 }
 if(usesRowLayout)for(const end of ['a','b']){
  const field=pick('coordinate-'+end);
  field.oninput=()=>{if(!field.readOnly){field.dataset.pendingPoint='1';field.removeAttribute('aria-invalid');field.setCustomValidity('');token=null;refreshControls();}};
  field.onchange=()=>{if(!field.readOnly)applyInlinePavementCoordinates();};
  field.onkeydown=e=>{if(e.key==='Enter'&&!field.readOnly){e.preventDefault();applyInlinePavementCoordinates(true);}};
  field.onpaste=e=>{
   const text=e.clipboardData?.getData('text/plain');if(field.readOnly||!text)return;
   e.preventDefault();field.value=text;field.oninput();applyInlinePavementCoordinates(true);
  };
 }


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
  if(osrmBtn.disabled||!session||!editing)return;
  if(usesRowLayout){routeMode='osrm';pinOnMap='';}
  else if(routeMode!=='osrm')return;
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
  peerGeometry=null;uploaded=null;originalPavement=null;applyNewDraft=null;pavementReference=[];pavementWholeView=false;displayLayers.uploaded=false;newSide='';newDraft=[];newArmed=false;newMode='move';newCut=null;newPin='';newPast.length=0;newFuture.length=0;
  generation++;osrmAbort?.abort();osrmAbort=null;osrmBusy=false;
  gisBusy=false;gisReview=false;gisReopen=false;storedGeometry=null;storedBaseline='';gisStatus.textContent='';
  token=null;session=null;editing=false;activeTool='move';pinOnMap='';routeMode='free';selectedCutIndex=null;hasPendingChanges=false;
  if(docked)docked.more.open=false;
  history.length=0;future.length=0;
  start.hidden=true;toolbar.hidden=true;coords.hidden=true;tools.hidden=true;
  if(pasteInput)pasteInput.value='';cutA.value='';cutB.value='';osrmStatus.textContent='';modeHint.textContent='';
  map?.destroy();map=null;delete stage.dataset.state;stage.hidden=true;
  preview.disabled=true;confirm.disabled=true;status.textContent='';
  for(const radio of modeRadios)radio.checked=radio.value==='free';
  showSelectedHeader(selectedItem(),side.value);
  refreshControls();
 };

 const dismiss=()=>{if(!busy&&node.open&&(!newDraft.length||window.confirm("ต้องการทิ้งแนวร่างหรือไม่?")))node.close();};
 node.addEventListener('close',()=>{syncSectionChoice?.dispose?.();reset();node.remove();onClose?.();});
 node.addEventListener('cancel',e=>{
  e.preventDefault();
  if(pinOnMap||newPin){pinOnMap='';newPin='';refreshControls();map?.sync();status.textContent='ออกจากโหมดปักหมุด';return;}
  if(docked?.more.open){docked.more.open=false;docked.more.querySelector('summary').focus();return;}
  dismiss();
 });
 close.onclick=dismiss;
 pick('close-top').onclick=dismiss;


 const getUploadedPaths=()=>displayLayers.uploaded&&uploaded?[uploaded.outbound,uploaded.inbound]:[];
 function loadComparison(){
  if(isPavement&&selectedItem()&&pavementSegment?.roadKind){
   const version=generation, item=selectedItem(), id=pavementSegment.id;
   const knownKey=[String(item.routeCode).padStart(4,'0'),String(item.sectionCode).padStart(4,'0'),pavementSegment.roadKind].join('/');
   if(!uploadedSources.has(knownKey))uploadedSources.set(knownKey,readUploadedReference({
    routeCode:String(item.routeCode).padStart(4,'0'),sectionCode:String(item.sectionCode).padStart(4,'0'),kind:pavementSegment.roadKind
   }));
   void uploadedSources.get(knownKey).then(entry=>{
    // This affects only display; session and draft coordinates are independent.
    if(!entry||!node.open||version!==generation||pavementSegment?.id!==id)return;
    uploaded=entry;
    refreshControls();map?.sync();
   });
  }
 }

 function firstPavementDraft(key=''){
  newSide=key;stage.hidden=false;
  if(isPavement&&key)pavementReference=referenceForPavementRow(key);
  if(isControl){const axis=selectedItem()?.officialAxis;pavementReference=Array.isArray(axis?.line)?axis.line.map(roundPt):[];}
  const points=()=>newDraft.length?newDraft:pavementReference;
  const update=()=>{
   hasPendingChanges=newDraft.length>0;
   const p=points();coordinate('a',p[0]);coordinate('b',p.length>1?p.at(-1):null);
   coords.hidden=isPavement?!pavementSegment:!p.length;if(pasteRow)pasteRow.hidden=true;
   const basis=pickPv('coordinate-basis');if(basis){basis.hidden=!pavementSegment||!!newDraft.length;basis.textContent=pavementReference.length?'พิกัดประมาณจากแนวทะเบียนตามช่วง กม. ของแถว':isParallel()?'ยังไม่มีแนวทางขนานของรายการนี้ ไม่ใช้แนวทางหลักแทน':'ยังไม่มีแนวทะเบียนที่ยืนยันช่วง กม. นี้ได้';}
   refreshControls();map?.sync();
  };
  const changeDraft=path=>{
   if(path.length>10000||path.some((p,i)=>!valid(p)||i&&samePt(p,path[i-1])))return false;
   newPast.push(newDraft);if(newPast.length>40)newPast.shift();newFuture.length=0;newDraft=path;update();return true;
  };
  applyNewDraft=changeDraft;
  showSelectedHeader(selectedItem(),isControl?side.value:key);
  const draw=pick('new-start');
  const drawLabel=draw.querySelector('span');
  drawLabel.textContent='สร้างแนวใหม่';
  const notice=key?(pavementReference.length?'เปิดแนวอ้างอิงตามช่วง กม. ของแถวแล้ว':isParallel()?'ยังไม่มีแนวอ้างอิงทางขนานของรายการนี้ • วาดร่างได้':'ยังไม่มีแนวตามช่วง กม. นี้ • วาดร่างได้'):'เลือกแถวบัญชีและทิศทางเพื่อเปิดแนวเส้น';
  status.textContent=notice;
  draw.onclick=()=>{
   newArmed=!newArmed;newCut=null;newPin='';
   drawLabel.textContent=newArmed?'จบการวาด':'สร้างแนวใหม่';
   status.textContent=newArmed?(newDraft.length?'คลิกเพื่อเพิ่มจุดถัดไป':'คลิกเพื่อปักจุด A'):notice;update();
  };
  for(const btn of node.querySelectorAll('[data-direction-new-pin]'))btn.onclick=()=>{
   newPin=btn.dataset.directionNewPin;newArmed=false;newCut=null;drawLabel.textContent='สร้างแนวใหม่';
   status.textContent='คลิกบนแผนที่เพื่อปักจุด '+newPin.toUpperCase();update();
  };
  for(const btn of node.querySelectorAll('[data-direction-new-mode]'))btn.onclick=()=>{
   newMode=btn.dataset.directionNewMode;newCut=null;newArmed=false;newPin='';drawLabel.textContent='สร้างแนวใหม่';update();
  };
  pick('new-undo').onclick=()=>{if(newPast.length){newFuture.push(newDraft);newDraft=newPast.pop();newCut=null;update();}};
  pick('new-redo').onclick=()=>{if(newFuture.length){newPast.push(newDraft);newDraft=newFuture.pop();newCut=null;update();}};
  map=mountPnDirectionalLeafletEditor(stage,{
   line:pavementReference,getFullPath:()=>wholeSection().flat(),getFullReference:wholeSection,getFocusPath:points,
   getUploadPaths:getUploadedPaths,getEndpoints:()=>points().length>1?[points()[0],points().at(-1)]:points(),
   getEditPath:()=>key&&!newArmed&&!newPin&&points().length>1&&!gisBusy&&!pavementWholeView?points():null,
   getTool:()=>newMode,getSelectedCutIndex:()=>newCut,getDraftPath:points,tileUrl,
   getLayerVisibility:()=>displayLayers,getDirection:()=>isPavement&&!pavementWholeView?(key==='both'?'both':key==='right'?'backward':key?'forward':''):'',monochromeLines:isPavement,
   longdoApiKey:usesRowLayout?longdoApiKey:'',syncZoomFrame:usesRowLayout,getPinEndpoint:()=>newPin?newPin.toUpperCase():'',pinGraphic:pvPositionPin,
   onMapPoint(point){
    if(pavementWholeView||!key||(!newArmed&&!newPin&&newMode!=='extend'))return false;
    if(!busy&&!gisBusy&&!osrmBusy&&valid(point)){
     const next=[...points()],p=roundPt(point);
     if(newPin){
      if(newPin==='a')next[0]=p;
      else next[Math.max(1,next.length-1)]=p;
      newPin='';status.textContent=notice;
     }else{
      next.push(p);
      status.textContent=next.length===1?'ปัก A แล้ว · คลิกเพื่อปัก B':'คลิกเพื่อเพิ่มจุด หรือตรวจแนว';
     }
     changeDraft(next);
    }
    return true;
   },
   onVertex(a){
    if(!key||newArmed||busy||gisBusy)return;
    const path=[...points()];
    if(a.type==='move'&&path[a.index])path[a.index]=roundPt(a.point);
    else if(a.type==='insert'&&a.index>0&&a.index<path.length)path.splice(a.index,0,roundPt(a.point));
    else if(a.type==='remove'&&a.index>0&&a.index<path.length-1)path.splice(a.index,1);
    else if(a.type==='cut-pick'&&a.index>0&&a.index<path.length-1){
     if(newCut==null){newCut=a.index;update();return;}
     path.splice(Math.min(newCut,a.index),Math.abs(newCut-a.index)+1);newCut=null;
    }else return;
    changeDraft(path);
   },
   onState(value){stage.dataset.state=value;refreshControls();}
  });
  update();
  loadComparison();
 }

 section.onchange=()=>{side.value='';reset();if(owner.ownerType==='control')firstPavementDraft();};
 side.onchange=async()=>{
  reset();
  const selected=selectedItem();
  if(!selected||!side.value||isPavement&&!pavementSegment){if(owner.ownerType!=='registry')firstPavementDraft();return;}
  const version=generation;
  const current=()=>{assertCurrent();if(version!==generation||!node.open)throw Error('รายการเปลี่ยน กรุณาเปิดใหม่');};
  status.textContent='กำลังโหลดแนวเส้น';
  try{
   let serverScopedKind=false,serverBaseline='';
   const readScoped=async request=>{
    const result=await read(request);
    serverScopedKind=isPavement&&result?.supportsPavementRoadKindIsolationV1===true&&result.roadKind===pavementSegment?.roadKind;
    serverBaseline=serverScopedKind&&['official_row_baseline','own_pavement_row_baseline','main_reference_for_parallel'].includes(result?.provenance)?result.provenance:'';
    if(isParallel()&&!serverScopedKind)throw Error('ยังไม่พบแนวอ้างอิงของทางขนานของรายการนี้');
    return result;
   };
   const next=await openDirectionalLineSession({...owner,ownerId:isPavement?pavementSegment.id:owner.ownerId,routeId:selected.routeId,sectionId:selected.sectionId,side:side.value},{read:readScoped,save,assertCurrent:current});
   current();
   const initialPts=next.geometry()?.coordinates??[];
   if(initialPts.length<2||!initialPts.every(valid))throw Error('ไม่พบพิกัดต้นทางที่ยืนยันได้ ระบบไม่ดึงอีกด้านมาแทน');
   if(isPavement&&!next.hasStoredGeometry){
    const useScopedServer=serverScopedKind||side.value==='both';
    pavementReference=useScopedServer?initialPts.map(p=>p.slice()):referenceForPavementRow(side.value);
    if(pavementReference.length<2)throw Error('ยังยืนยันพิกัดตามช่วง กม. ของรายการนี้ไม่ได้');
    if(!useScopedServer)next.useReference({type:'LineString',coordinates:pavementReference});
   }
   session=next;
   storedGeometry=next.hasStoredGeometry?next.geometry():null;
   storedBaseline=next.hasStoredGeometry?serverBaseline:'';
   if(usesRowLayout)originalPavement=next.geometry().coordinates.map(p=>p.slice());
   showSelectedHeader(selected,side.value,next);
   coords.hidden=false;
   if(pickPv('coordinate-basis')){pickPv('coordinate-basis').hidden=next.hasStoredGeometry;pickPv('coordinate-basis').textContent='พิกัดประมาณจากแนวทะเบียนตามช่วง กม. ของแถว';}
   if(pasteRow)pasteRow.hidden=false;
   refreshCoordinates();
   stage.hidden=false;
   toolbar.hidden=false;
   tools.hidden=false;
   if(next.hasStoredGeometry)onReadback({scope:next.scope,geometry:next.geometry(),revision:next.revision});
   const points=()=>session?.geometry().coordinates??[];
   map=mountPnDirectionalLeafletEditor(stage,{
    line:points(),
    getPeerPath:()=>peerGeometry?.coordinates??[],
    getUploadPaths:getUploadedPaths,
    getFocusPath:points,...(usesRowLayout?{getFullPath:()=>wholeSection().flat(),getFullReference:wholeSection,getLayerVisibility:()=>displayLayers,getDirection:()=>pavementWholeView?'':session?.scope.side==='both'?'both':session?.scope.side==='right'?'backward':'forward',monochromeLines:true}:{}),
    getEndpoints:()=>[points()[0],points().at(-1)].filter(Boolean),
    getEditPath:()=>session?.canEdit&&editing&&!busy&&!osrmBusy&&!pavementWholeView?points():null,
    getDraftPath:points,
    getComparisonPath:()=>editing||gisReview?storedGeometry?.coordinates:null,
    getTool:()=>activeTool,
    getSelectedCutIndex:()=>selectedCutIndex,
    tileUrl,longdoApiKey,syncZoomFrame:usesRowLayout,
    getPinEndpoint:()=>pinOnMap?pinOnMap.toUpperCase():'',pinGraphic:pvPositionPin,
    onMapPoint(point){
     if(pavementWholeView||(!pinOnMap&&!(usesRowLayout&&activeTool==='extend'&&editing)))return false;
     try{
      current();
      if(editing&&!busy&&!osrmBusy&&valid(point)){
       const g=session.geometry();
       if(pinOnMap)g.coordinates[pinOnMap==='a'?0:g.coordinates.length-1]=roundPt(point);
       else g.coordinates.push(roundPt(point));
       pinOnMap='';change(g);refreshControls();map?.sync();
      }
     }catch(error){status.textContent=error.message;}
     return true;
    },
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
       ?(!next.hasStoredGeometry?'มีแนวอ้างอิงสำหรับเริ่มต้น ยังไม่มีแนวที่บันทึกด้านนี้ — กด "สร้างแนวใหม่" เพื่อเริ่มแก้ไข':storedBaseline==='main_reference_for_parallel'?'แนวตั้งต้นจากทางหลัก · ยังไม่ใช่แนวทางขนานจริง':storedBaseline?'โหลดแนวตั้งต้นที่บันทึกไว้แล้ว · กดแก้แนวตั้งต้นเพื่อปรับเฉพาะรายการนี้':'พบแนวที่บันทึกด้านนี้แล้ว — กด "แก้ไขแนวเดิม" เพื่อปรับแนว')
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
   loadComparison();
   if(isPavement&&side.value!=='both'&&side.value&&pavementSegment?.lanesLeft>=2&&pavementSegment?.lanesRight>=2){
    const peerSide=side.value==='left'?'right':'left', peerId=pavementSegment.id;
    void openDirectionalLineSession({...owner,ownerId:peerId,routeId:selected.routeId,sectionId:selected.sectionId,side:peerSide},
      {read:readScoped,save:()=>null,assertCurrent:current}).then(other=>{
       current();peerGeometry=other.geometry();
       pick('peer-label').textContent=peerSide==='right'?'ขวาทาง (อ้างอิง)':'ซ้ายทาง (อ้างอิง)';
       refreshControls();map?.sync();
    }).catch(()=>{});
   }
  }catch{
   if(version===generation&&node.open){
    showSelectedHeader(selected,side.value,null,'ยังไม่พบแนวเส้นด้านนี้ที่พร้อมใช้ ไม่ดึงอีกด้านแทน');
    if(isPavement){firstPavementDraft(side.value);return;}
    if(owner.ownerType==='control')firstPavementDraft();
    status.textContent='ยังไม่พบแนวเส้นด้านนี้ที่พร้อมใช้ ไม่ใช้แนวอีกด้านแทน';
    refreshControls();
   }
  }
 };

 gisInput.onchange=async()=>{
  const file=gisInput.files?.[0];gisInput.value='';
  if(!file||gisInput.disabled)return;
  const version=generation,scope=gisScope(),initial=storedGeometry;
  const usingDraft=Boolean(newSide&&!session);
  const current=()=>node.open&&version===generation&&(usingDraft||session?.canEdit&&stage.dataset.state==='ready'&&!editing)&&!busy;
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
   const points=piece.geometry.coordinates.map(roundPt);
   if(points.length>10000||points.some((p,i)=>i&&samePt(p,points[i-1])))
    throw Error('ไฟล์มีจุดเกินจำนวนที่รองรับหรือมีจุดติดกันซ้ำ ระบบไม่ตัดแนวให้อัตโนมัติ');
   if(usingDraft){newDraft=points;hasPendingChanges=true;coordinate('a',points[0]);coordinate('b',points.at(-1));coords.hidden=false;if(pasteRow)pasteRow.hidden=true;gisStatus.textContent='นำเข้าแนวร่างแล้ว';map?.sync();return;}
   const original=initial.coordinates.map(roundPt);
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
 const exportTrigger=gisExport.querySelector('summary');
 exportTrigger.onclick=e=>{if(exportTrigger.getAttribute('aria-disabled')==='true')e.preventDefault();};
 node.addEventListener('click',e=>{if(gisExport.open&&!gisExport.contains(e.target))gisExport.open=false;});
 gisExport.addEventListener('keydown',e=>{if(e.key==='Escape'&&gisExport.open){e.preventDefault();e.stopPropagation();gisExport.open=false;exportTrigger.focus();}});
 for(const option of gisExport.querySelectorAll('[data-direction-gis-format]'))option.onclick=()=>{gisExport.open=false;exportTrigger.focus();void exportDirectionGis(option.getAttribute('data-direction-gis-format'));};
 async function exportDirectionGis(format){
  if(gisBusy||busy||!GIS_FORMATS.has(format))return;
  const version=generation,source=gisExportSource();
  if(!source)return;
  const {scope,geometry,label:sourceLabel}=source;
  gisBusy=true;refreshControls();
  try{
   const {exportHighwayGis}=await import('./highway-gis-codec.js');
   if(!node.open||version!==generation)return;
   assertCurrent();
   const {bytes,mimeType,extension}=exportHighwayGis(format,{type:'FeatureCollection',features:[{type:'Feature',properties:scope,geometry}]});
   const label={registry:'ทะเบียนสายทาง',control:'ตอนควบคุม',pavement:'บัญชีผิวทาง'}[owner.ownerType];
   const url=URL.createObjectURL(new Blob([bytes],{type:mimeType})),link=document.createElement('a');
   const name=[label,scope.route_code,scope.section_code,scope.side==='both'?'ไป–กลับ':scope.side==='left'?'ซ้ายทาง':'ขวาทาง',
    km(scope.km_start_m),km(scope.km_end_m),sourceLabel,new Date().toISOString().replaceAll(':','-')].join('_');
   link.href=url;link.download=name+'.'+extension;
   node.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(error){if(node.open&&version===generation)gisStatus.textContent=error.message;}
  finally{if(node.open&&version===generation){gisBusy=false;refreshControls();}}
 };

 preview.onclick=()=>{
  if(usesRowLayout&&!applyInlinePavementCoordinates(true))return;
  if(newSide&&!session&&newDraft.length>1){
   newArmed=false;newPin='';newMode='move';
   pick('new-start').querySelector('span').textContent='สร้างแนวใหม่';
   status.textContent='ตรวจแนวร่าง A–B แล้ว แต่ขอบเขตนี้ยังบันทึกไม่ได้ · ส่งออกเก็บไว้ได้';
   refreshControls();map?.focus(false);map?.sync();return;
  }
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
  for(const el of [section,side,preview,confirm,close])el.disabled=true;syncSectionChoice?.();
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
   close.disabled=false;side.disabled=false;section.disabled=false;syncSectionChoice?.();
   refreshControls();
   map?.sync();
  }
 };

 let loadInitialPavement=null;
 if(isPavement){
   const keys=['section','kind','side','row'];
   const hidden=Object.fromEntries(keys.map(k=>[k,node.querySelector('[name=pv'+({section:'Scope',kind:'Kind',side:'Side',row:'Row'}[k])+']')]));
   const picker=Object.fromEntries(keys.map(k=>[k,bindSmartChoice(node,'pv-direction-'+k,hidden[k])]));
   const original=pavementSegment;
   if(original?.sectionId)section.value=original.sectionId;
   const choices=pavementOptions.length?pavementOptions:(original?[original]:[]);
   const classify=row=>row?.roadKind||'unknown';
   const reasonForMissingRow='ไม่มีช่วง กม. สำหรับประเภททางที่เลือก';
   const kindName=kind=>kind==='main'?'ทางหลัก':kind==='parallel'?'ทางขนาน':'ไม่ระบุประเภททาง';
   let kind=classify(original),selectedSideKey='',inFlight=false;
   const writableSideChoices=new Map();
   const labelFor=(r)=>'กม. '+km(r.kmStartM)+'–'+km(r.kmEndM);
   const availableSides=r=>r?['both',...(writableSideChoices.get(r.id)||[])]:[];
   function checkLegacySides(row){
    const item=selectedItem();
    if(!row||!item||row.roadKind!=='main'||writableSideChoices.has(row.id)||
      (row.lanesLeft===1&&row.lanesRight===1)||(row.lanesLeft==null&&row.lanesRight==null&&row.lanesTotal===2))return;
    writableSideChoices.set(row.id,[]);
    void Promise.all(['left','right'].map(async side=>{
     try{const req={ownerType:'pavement',ownerId:row.id,routeId:item.routeId,sectionId:item.sectionId,side};
      const dto=await read(req);
      return dto?.status==='ready'&&dto.canWrite===true&&dto.scope?.ownerId===row.id&&dto.scope?.sectionId===item.sectionId&&dto.scope?.routeId===item.routeId&&dto.scope?.side===side?side:null;
     }catch{return null;}
    })).then(result=>{writableSideChoices.set(row.id,result.filter(Boolean));if(node.open&&pavementSegment?.id===row.id&&section.value===item.sectionId)syncScope();});
   }
   const defaultSideFor=row=>row?availableSides(row)[0]??'':'';
   selectedSideKey=defaultSideFor(original);
  function syncScope(){
    const item=selectedItem(),a=item?.originName||'A',b=item?.destinationName||'B';
    picker.section.setOptions(sections.map(s=>({value:s.sectionId,label:[s.routeCode,s.label].filter(Boolean).join(' / ')})),section.value);
    picker.kind.setOptions(['main','parallel','unknown'].map(k=>({value:k,label:kindName(k)})),kind);
    picker.side.setOptions([{value:'both',label:'แนวของรายการ · '+a+' ↔ '+b},{value:'left',label:'ซ้ายทาง · '+a+' → '+b},{value:'right',label:'ขวาทาง · '+b+' → '+a}].filter(o=>availableSides(pavementSegment).includes(o.value)),selectedSideKey);
    const matchingRows=choices.filter(r=>r.sectionId===section.value&&classify(r)===kind).sort((a,b)=>a.kmStartM-b.kmStartM||a.kmEndM-b.kmEndM);
    picker.row.setOptions(matchingRows.map(r=>({value:r.id,label:labelFor(r)})),pavementSegment?.id||'');
    const rowTrigger=node.querySelector('#pv-direction-row-trigger');
    rowTrigger.title=matchingRows.length?'':reasonForMissingRow;
    node.querySelector('.pn-pv-interval').toggleAttribute('data-no-intervals',!matchingRows.length);
    for(const k of keys)node.querySelector('#pv-direction-'+k+'-trigger').disabled=inFlight;
   }
   const canSwitch=()=>!busy&&!inFlight&&(!hasPendingChanges||window.confirm('มีร่างแนวเส้นที่ยังไม่ได้บันทึก ต้องการทิ้งร่างหรือไม่?'));
   async function loadSide(){
    if(!availableSides(pavementSegment).includes(selectedSideKey))selectedSideKey=defaultSideFor(pavementSegment);
   side.value=selectedSideKey;
    if(!pavementSegment){reset();firstPavementDraft();return;}
    inFlight=true;syncScope();try{await side.onchange();}finally{inFlight=false;if(node.open){syncScope();checkLegacySides(pavementSegment);}}
   }
   hidden.section.onchange=()=>{if(!canSwitch()){syncScope();return;}section.value=hidden.section.value;pavementSegment=null;side.value='';selectedSideKey='';reset();firstPavementDraft();syncScope();};
   hidden.kind.onchange=()=>{if(!canSwitch()){syncScope();return;}kind=hidden.kind.value;pavementSegment=null;side.value='';selectedSideKey='';reset();firstPavementDraft();syncScope();};
   hidden.row.onchange=()=>{if(!canSwitch()){syncScope();return;}
    pavementSegment=choices.find(r=>r.id===hidden.row.value&&r.sectionId===section.value&&classify(r)===kind)||null;
    if(!pavementSegment||!availableSides(pavementSegment).includes(selectedSideKey))selectedSideKey=defaultSideFor(pavementSegment);
    syncScope();void loadSide();
   };
   hidden.side.onchange=()=>{if(!canSwitch()){syncScope();return;}selectedSideKey=hidden.side.value;void loadSide();};
   syncScope();
   loadInitialPavement=()=>{
    if(pavementSegment?.id&&selectedItem()&&selectedSideKey)void loadSide();
    else firstPavementDraft();
   };
   node.addEventListener('close',()=>Object.values(picker).forEach(p=>p.dispose()),{once:true});
  }
 if(isControl){
  section.value=owner.ownerId;
  const item=selectedItem(),hidden=node.querySelector('[name=ctSide]');
  const chooser=bindSmartChoice(node,'ct-direction-side',hidden);
  const title=node.querySelector('[data-control-line-title]');
  title.textContent=item?[item.routeCode,item.label].filter(Boolean).join(' / '):'';
  const a=item?.originName||'A',b=item?.destinationName||'B';
  const sides=[{value:'left',label:'ซ้ายทาง · '+a+' → '+b},{value:'right',label:'ขวาทาง · '+b+' → '+a}];
  const trigger=node.querySelector('#ct-direction-side-trigger');
  chooser.setOptions(sides,'left');
  side.value='left';
  const load=async()=>{trigger.disabled=true;try{await side.onchange();}finally{if(node.open)trigger.disabled=false;}};
  hidden.onchange=()=>{
   if(busy||(hasPendingChanges&&!window.confirm('มีร่างแนวเส้นที่ยังไม่ได้บันทึก ต้องการทิ้งร่างหรือไม่?'))){chooser.setOptions(sides,side.value);return;}
   side.value=hidden.value;void load();
  };
  loadInitialPavement=()=>void load();
  node.addEventListener('close',()=>chooser.dispose(),{once:true});
 }
 showSelectedHeader(sections.length===1?sections[0]:selectedItem(),isControl?side.value:'');
 refreshControls();
 node.showModal();
 if(loadInitialPavement)loadInitialPavement();
 else if(owner.ownerType!=='registry')firstPavementDraft();
 return dismiss;
}