import { createHighwayController } from './highway-controller.js';
import {
  PN_PAVEMENT_FORM_PROFILE, PN_PAVEMENT_FORM_FIELDS, pnPavementStation, pnPavementLaneCount, pnPavementDistances,
  pnPavementLaneKeys, pnValidatePavementForm, mapCsvDiffForReview, makeCsvReviewSession, makeLedgerSaveSession,
  pnPavementEqInputs, pnPavementEqValue, pnPavementChoices, pnSavePavementOnce, PN_PAVEMENT_FORM_ENABLED,
  createPnPavementDialogs
} from './pavement-ledger.js';
export {
  PN_PAVEMENT_FORM_PROFILE, PN_PAVEMENT_FORM_FIELDS, pnPavementStation, pnPavementLaneCount, pnPavementDistances,
  pnPavementLaneKeys, pnValidatePavementForm, mapCsvDiffForReview, makeCsvReviewSession, makeLedgerSaveSession,
  pnPavementEqInputs, pnPavementEqValue, pnPavementChoices, pnSavePavementOnce
};
import {
  esc, fmt, displayContract, reportValues, summaryRows,
  widthFactors, widths, reportColumnLabels, reportLayoutKey, validateReportWidths,
  fittedReportWidths, reportLayout, reportHTML, weeklyExportStem, weeklyImageFilename,
  datasetExportStem, p301PdfStem, printWeeklyReport, exportFilename, assetHistoryDistrictExcelStem,
  assetHistoryExportStem, download, xlsxBlob, wrapped, exportImages,
  colName, zip, configureReportOutput
} from './report-output.js';
export {
  esc, fmt, displayContract, reportValues, summaryRows,
  widthFactors, widths, reportColumnLabels, reportLayoutKey, validateReportWidths,
  fittedReportWidths, reportLayout, reportHTML, weeklyExportStem, weeklyImageFilename,
  datasetExportStem, p301PdfStem, printWeeklyReport, exportFilename, assetHistoryDistrictExcelStem,
  assetHistoryExportStem, download, xlsxBlob, wrapped, exportImages
};
configureReportOutput(() => ({ complete, effectiveDays, elapsed, fileDate, reportTitle, rowsFor }));
import { createDashboardPage } from './dashboard-page.js';
import { createCatalogPage } from './catalog-page.js';
import { createAuditPage } from './audit-page.js';
import { createSettingsPage } from './settings-page.js';
import { createQualityPage } from './quality-page.js';
import { smartChoiceSearchIcon, smartChoiceField, bindSmartChoice, bindRegistryWorkCode, mountNativeSmartChoice, mountContractNativeChoices, p301ProvinceCode, bindP301ProvinceCode, refreshP301ManualCode, p301MatchesFilteredRecord } from './contract-controls-page.js';
import {
  canManageHighwayRoadManager, filterRoadnetSampleRegistry, filterRoadnetSampleSegments, DEFAULT_HIGHWAY_CONFIG, validateHighwayConfig,
  normalizeHighwayCodeInput, highwayCodeSearchKey, highwayCodeMatches, isSameNetworkRoute, parseKmMetresStrict,
  formatKmPlusFromMetres, kmIntervalsOverlap, validateGeoJsonLineGeometry, extractGeoJsonBounds, validateControlSectionInput,
  HIGHWAY_SEGMENT_LINK_FIELDS, suggestControlSectionsForSegment, computeReversibleSectionLink, unlinkReversibleSection, assignHighwayPreviewColors,
  highwayPreviewSegmentWidth, editHighwayLinePreview, measureHighwayPreviewMetres, selectConstructionMapOverlays, HIGHWAY_IMPORT_TH_BOUNDS,
  HIGHWAY_IMPORT_MAX_FEATURES, DEFAULT_IMPORT_MAPPING, validateImportMapping, resolveImportColumns, tokenizeCsv,
  parseRowCsv, classifyGmlSrs, parsePavementGml, validateImportGeometry, normalizeImportRow,
  normalizeImportBatch, summarizeImportBatch, sha256Hex, parseRegistryCsv, parseShapefileZip,
  mergeRegistrySources, SEGMENT_EXPORT_COLUMNS, buildSegmentsCsv, buildVisibleHighwayRegistryCsv, buildVisibleHighwaySegmentsCsv,
  buildPavementExchangeCsv, readPavementExchangeCsv, isPavementExchangeCsv, planPavementExchangeCsv, buildPavementPublicExportCsv,
  buildSegmentsGeoJson, selectHighwayWorkspaceViewModel, classifySurfaceTone, selectPavementViewModel, selectRowViewModel,
  formatSegmentLinkSummary, selectAssetHighwayContext, formatControlSectionOption, selectSyncedRoadCatalogRows, pavementTablePresentation,
  createReferenceDraft, applyReferenceDraft, clipHighwayReference, registeredHighwayPins, loadLongdoMapSdk,
  highwayLineMidpoint, mountHighwayMap, updateHighwayMap, zoomToHighwaySection, destroyHighwayMap,
  highwayStylePreviewForRegistry, visibleHighwayLineStyles, highwayRouteDisplayStyles, highwaySectionDisplayColors, highwayPavementAdmin,
  highwayPavementDisplayColors, parseHighwayLineStyle
} from './roadnet.js';
export {
  canManageHighwayRoadManager, filterRoadnetSampleRegistry, filterRoadnetSampleSegments, DEFAULT_HIGHWAY_CONFIG, validateHighwayConfig,
  normalizeHighwayCodeInput, highwayCodeSearchKey, highwayCodeMatches, isSameNetworkRoute, parseKmMetresStrict,
  formatKmPlusFromMetres, kmIntervalsOverlap, validateGeoJsonLineGeometry, extractGeoJsonBounds, validateControlSectionInput,
  HIGHWAY_SEGMENT_LINK_FIELDS, suggestControlSectionsForSegment, computeReversibleSectionLink, unlinkReversibleSection, assignHighwayPreviewColors,
  highwayPreviewSegmentWidth, editHighwayLinePreview, measureHighwayPreviewMetres, selectConstructionMapOverlays, HIGHWAY_IMPORT_TH_BOUNDS,
  HIGHWAY_IMPORT_MAX_FEATURES, DEFAULT_IMPORT_MAPPING, validateImportMapping, resolveImportColumns, tokenizeCsv,
  parseRowCsv, classifyGmlSrs, parsePavementGml, validateImportGeometry, normalizeImportRow,
  normalizeImportBatch, summarizeImportBatch, sha256Hex, parseRegistryCsv, parseShapefileZip,
  mergeRegistrySources, SEGMENT_EXPORT_COLUMNS, buildSegmentsCsv, buildVisibleHighwayRegistryCsv, buildVisibleHighwaySegmentsCsv,
  buildPavementExchangeCsv, readPavementExchangeCsv, isPavementExchangeCsv, planPavementExchangeCsv, buildPavementPublicExportCsv,
  buildSegmentsGeoJson, selectHighwayWorkspaceViewModel, classifySurfaceTone, selectPavementViewModel, selectRowViewModel,
  formatSegmentLinkSummary, selectAssetHighwayContext, formatControlSectionOption, selectSyncedRoadCatalogRows, pavementTablePresentation,
  createReferenceDraft, applyReferenceDraft, clipHighwayReference, registeredHighwayPins, loadLongdoMapSdk,
  highwayLineMidpoint, mountHighwayMap, updateHighwayMap, zoomToHighwaySection, destroyHighwayMap
};
/* PLANNET DOH v27.3.5 — JavaScript รวมไฟล์เดียว
หมวด 1 กติกาข้อมูล / 2 รายงาน PDF–Excel / 3 ภาพ JPG / 4 ข้อมูลพื้นฐาน
หมวด 5 จัดเก็บในเครื่อง / 6 Supabase / 7 หน้าจอและการทำงาน
ไม่มีข้อมูลสัญญาจริง • มีค่าเริ่มต้น URL/anon key สาธารณะที่ผู้ใช้ระบุ */


// Canonical list controls: local state only; no database writes on navigation.
const tableSizes=new Map(),tableSorts=new Map();
export const tableSize=key=>tableSizes.get(key)||((typeof matchMedia==='function'&&matchMedia('(max-width:640px)').matches)?10:['projects','registry'].includes(key)?50:10);
function setTableSize(key,value){tableSizes.set(key,[10,25,50,100].includes(+value)?+value:10);}
function fileOperationsMenu(scope){const button=(label,attrs)=>'<button type="button" class="btn" '+attrs+'>'+label+'</button>';if(scope==='catalog')return '<details class="file-menu"><summary class="btn">นำเข้า / ส่งออก</summary><div class="file-menu-items">'+button('นำเข้า','data-master-csv-import')+button('ส่งออก','data-master-csv-export')+'</div></details>';return '<details class="file-menu"><summary class="btn">นำเข้า / ส่งออก</summary><div class="file-menu-items"><details class="file-submenu"><summary>นำเข้าจากแหล่งภายนอก</summary><div>'+[['แบบ ก-3','convert-g3'],['แบบ ก-3 งบฉุกเฉิน','convert-emergency'],['แบบ ก-4','import-personnel']].map(([label,action])=>button(label,'data-action="'+action+'"')).join('')+'</div></details><details class="file-submenu"><summary>รูปแบบระบบ</summary><div>'+button('นำเข้า','data-action="import-registry-csv"')+button('ส่งออก Excel','data-action="export-registry-xlsx"')+button('ส่งออก CSV','data-action="export-registry-csv"')+'</div></details></div></details>';}
function sortCatalogRows(rows,s,tab){const sort=tableSorts.get('catalog:'+tab);if(!sort)return rows;const values=r=>tab==='roadSections'?[r.routeNumber,r.controlSection,r.sectionName]:tab==='workNames'?[r.name,s.workCodes.find(x=>x.id===r.codeIds?.[0])?.name,s.workTypes.find(x=>x.id===r.typeId)?.name]:tab==='contractors'?[r.name,r.address,r.phone]:tab==='supervisors'?[r.name,r.position]:[r.name];return rows.slice().sort((a,b)=>compareTableValues(values(a)[sort.index],values(b)[sort.index])*sort.dir);}

function sortTableRecords(rows,owner,values){const sort=tableSorts.get(owner);return sort?rows.slice().sort((a,b)=>compareTableValues(values(a)[sort.index],values(b)[sort.index])*sort.dir):rows;}

function compareTableValues(a,b){if(a==null||a==='')return b==null||b===''?0:1;if(b==null||b==='')return -1;return String(a).localeCompare(String(b),'th',{numeric:true});}

// Shared Theme State Controller (Single Source of Truth used by every screen)
const UI_THEME_KEY = 'pn-weekly-ui-theme-v1';
const uiThemeOptions = {
 emerald: 'มรกต–ทอง (กรมทางหลวง)',
 ocean: 'น้ำเงินกรมท่า (ราชการ)',
 slate: 'เทาหิน (เรียบสุขุม)'
};
const uiThemeSwatches = {
 emerald: { desc: 'เอกลักษณ์กรมทางหลวง เขียวมรกตตัดทอง', colors: ['#0B3032', '#0F766E', '#E5C27B', '#F0F5F2'] },
 ocean: { desc: 'โทนน้ำเงินราชการ ภูมิฐาน สบายตา', colors: ['#142C4C', '#1D4ED8', '#93C5FD', '#EFF4FA'] },
 slate: { desc: 'โทนเทาถ่านเรียบหรู ลดความล้าสายตา', colors: ['#272F3B', '#334155', '#CBD5E1', '#F1F4F7'] }
};
const UI_SYSTEM_MEDIA = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function resolveUiMode(mode = document.documentElement.dataset.uiMode) {
 if (mode === 'dark' || mode === 'light') return mode;
 if (mode === 'system') return UI_SYSTEM_MEDIA?.matches ? 'dark' : 'light';
 return 'dark';
}

function readUiTheme() {
 try {
  const value = JSON.parse(localStorage.getItem(UI_THEME_KEY) || '{}');
  return {
   theme: uiThemeOptions[value.theme] ? value.theme : 'emerald',
   mode: ['light', 'dark', 'system'].includes(value.mode) ? value.mode : 'dark',
   fontSize: [14, 16, 18].includes(+value.fontSize) ? +value.fontSize : 16,
   motion: value.motion !== false
  };
 } catch {
  return { theme: 'emerald', mode: 'dark', fontSize: 16, motion: true };
 }
}

const UI_MODE_SVG = Object.freeze({ sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>', moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>' });
const uiModeIconSVG = dark => dark ? UI_MODE_SVG.sun : UI_MODE_SVG.moon;

function applyUiTheme(value = readUiTheme()) {
 const root = document.documentElement;
 const theme = uiThemeOptions[value.theme] ? value.theme : 'emerald';
 const mode = ['light', 'dark', 'system'].includes(value.mode) ? value.mode : 'dark';
 const effectiveMode = resolveUiMode(mode);
 root.dataset.uiFont = String(value.fontSize || 16);
 root.dataset.uiMotion = value.motion === false ? 'off' : 'on';
 root.dataset.uiTheme = theme;
 root.dataset.uiMode = mode;
 root.dataset.uiEffectiveMode = effectiveMode;
 root.style.colorScheme = mode === 'dark' ? 'dark' : mode === 'system' ? 'light dark' : 'light';
 const modeBtn = document.getElementById('executiveTheme'), modeIcon = document.getElementById('mode-icon');
 if (modeBtn) {
  const dark = effectiveMode === 'dark';
  modeBtn.setAttribute('aria-pressed', String(dark));
  modeBtn.title = dark ? 'สลับเป็นโหมดสว่าง' : 'สลับเป็นโหมดมืด';
  if (modeIcon) modeIcon.innerHTML = uiModeIconSVG(dark);
 }
}

function saveUiTheme(value) {
 value = { ...readUiTheme(), ...value };
 try {
  localStorage.setItem(UI_THEME_KEY, JSON.stringify(value));
 } catch {}
 applyUiTheme(value);
}

if (UI_SYSTEM_MEDIA && !window.__pnSystemThemeBound) {
 window.__pnSystemThemeBound = true;
 const onSystemChange = () => {
  if (readUiTheme().mode === 'system') applyUiTheme();
 };
 if (typeof UI_SYSTEM_MEDIA.addEventListener === 'function') UI_SYSTEM_MEDIA.addEventListener('change', onSystemChange);
 else if (typeof UI_SYSTEM_MEDIA.addListener === 'function') UI_SYSTEM_MEDIA.addListener(onSystemChange);
}
// Shared, device-local navigation and contextual help; never mutates business data.
const SIDEBAR_COLLAPSE_KEY='pn-weekly-sidebar-collapsed';
const SIDEBAR_TOUR_KEY='pn-weekly-tour-progress-v1';
const sidebarTourSteps={
 dashboard:[['#crumb','ภาพรวมโครงการ','ดูภาพรวมล่าสุดของโครงการตามกลุ่มงบและปีงบประมาณ'],['.period-bar,.unified-toolbar','ตัวกรองภาพรวม','เลือกขอบเขตข้อมูลและค้นหาโครงการ'],['.dash-hero','ความก้าวหน้ารายสัปดาห์','กดส่วนนี้เพื่อเปิดหน้าอัปเดตรายสัปดาห์'],['.dash-kpis','ตัวเลขสำคัญ','สรุปจำนวนโครงการ ความก้าวหน้า การเบิกจ่าย และงานล่าช้า'],['.dash-pipeline-card','สถานะสัญญา','กดสถานะเพื่อกรองรายการที่เกี่ยวข้อง'],['.dash-budget-progress','ความคืบหน้าตามบัญชีงบประมาณ','เปรียบเทียบแผนกับผลจริงของแต่ละบัญชี'],['.table-scroll','ตารางโครงการ','ค้นหา กรอง เรียงลำดับ และเปิดรายละเอียดแต่ละแถว']],
 weekly:[['#crumb','อัปเดตรายสัปดาห์','กรอกและตรวจผลงานของสัปดาห์ที่เลือก'],['.period-bar','รอบรายงาน','เลือกกลุ่มงบ ปีงบประมาณ และสัปดาห์'],['.weekly-summary,.register-summary','สรุปสถานะ','กดการ์ดเพื่อกรองสัญญาตามสถานะ'],['.filters,.command-search-row','ค้นหาและกรอง','จำกัดรายการก่อนเริ่มกรอกหรือจัดการหลายแถว'],['.weekly-table-panel,.table-scroll','ตารางอัปเดต','กรอกผลงาน ตรวจยืนยัน และเปิดรายละเอียดสัญญา'],['.operational-dock','บันทึกและปิดรายงาน','บันทึกค่าที่แก้ไข ตรวจสอบ แล้วเก็บรายงานเข้าคลัง']],
 projects:[['#crumb','ทะเบียนสัญญา','ดู เพิ่ม แก้ไข และจัดการข้อมูลสัญญา'],['.period-bar,.registry-controls','ขอบเขตทะเบียน','เลือกกลุ่มงบและปีงบประมาณ'],['.registry-control-tools','เครื่องมือตาราง','ค้นหา กรอง จัดการรายการ และเลือกคอลัมน์ที่ต้องการเห็น'],['.registry-bento-summary,.register-summary','สรุปทะเบียน','กดการ์ดเพื่อกรองสถานะหรือบัญชีงบประมาณ'],['.registry-panel,.table-scroll','ตารางทะเบียนสัญญา','เปิดรายละเอียดด้วยการดับเบิลคลิกหรือปุ่มดูรายละเอียด']],
 p301:[['#crumb','ทะเบียนคุมทรัพย์สิน','ตรวจความพร้อมและจัดทำแบบทะเบียนคุมทรัพย์สิน'],['.period-bar,.p301-controls','ขอบเขตข้อมูล','เลือกกลุ่มงบ ปี และค้นหารายการ'],['.register-summary,.p301-summary','สรุปความพร้อม','แสดงรายการที่พร้อมคำนวณและรายการที่ต้องเติมข้อมูล'],['.table-scroll','ตารางทรัพย์สิน','เปิดรายละเอียด ตั้งค่า และดูตัวอย่างแบบ พ.3-01'],['.operational-dock,.page-heading .actions','ส่งออกรายงาน','สร้าง PDF Excel หรือรูปภาพจากข้อมูลที่ตรวจแล้ว']],
 assetHistory:[['#crumb','ประวัติทรัพย์สิน','ดูประวัติสินทรัพย์ตามทางหลวงและตอนควบคุม'],['.period-bar,.asset-history-controls','ขอบเขตข้อมูล','เลือกขอบเขตปีและสายทางที่ต้องการตรวจ'],['.table-scroll','ตารางประวัติ','เปิดรายละเอียดรายการ ตรวจช่วงกิโลเมตร และส่งออกรายงาน']],
 highways:[['#crumb','ทะเบียนทางหลวง','ค้นหาสายทาง ตอนควบคุม และดูแนวเส้นบนแผนที่'],['.hw-tabs','หมวดทะเบียนทางหลวง','สลับระหว่างค้นหาและสรุป ทะเบียนสายทาง และตอนควบคุม'],['.hw-filter-bar,.hw-list-toolbar','ตัวกรองและคำค้น','ค้นหาสายทาง (เช่น 43 หรือ 0043) จังหวัด สังกัด และช่วง กม.'],['.hw-split-layout,.hw-list-card','ตารางและแผนที่','คลิกแถวเพื่อซูมดูแนวเส้นบนแผนที่ หรือแก้ไขข้อมูลและดูประวัติ']],
 reports:[['#crumb','คลังรายงาน','ค้นหาและเปิดรายงานย้อนหลัง'],['.period-bar,.archive-panel .filters','ตัวกรองคลัง','เลือกกลุ่มงบ ปี สถานะ และคำค้น'],['.archive-table,.table-scroll','รายการรายงาน','เปิดดู แก้ไขตามสิทธิ์ หรือส่งออกรายงานที่เลือก']],
 catalog:[['#crumb','ข้อมูลพื้นฐาน','ดูแลรายการอ้างอิงที่ใช้ร่วมกันทั้งระบบ'],['.catalog-tabs','หมวดข้อมูล','เลือกผู้รับจ้าง บุคลากร รหัสงาน หรือข้อมูลสายทาง'],['.catalog-search-row,.table-top','เครื่องมือข้อมูล','ค้นหา นำเข้า ส่งออก หรือเพิ่มรายการ'],['.catalog-table,.table-scroll','ตารางข้อมูลพื้นฐาน','เปิดรายละเอียด แก้ไข หรือลบเมื่อไม่มีข้อมูลอ้างอิง']],
 audit:[['#crumb','ประวัติการเปลี่ยนแปลง','ตรวจสอบว่ากระบวนการใดเปลี่ยนข้อมูลอะไร'],['.audit-toolbar','ค้นหาและกรอง','ค้นหาชื่อไฟล์ การดำเนินการ หรือประเภทการเปลี่ยนแปลง'],['.import-history-table,.table-scroll','รายการเปลี่ยนแปลง','เปิดดูค่าเดิมและค่าใหม่ของแต่ละรายการ']],
 quality:[['#crumb','ตรวจข้อมูล','รวมประเด็นที่ต้องตรวจทบทวนก่อนออกรายงาน'],['.period-bar','ขอบเขตการตรวจ','เลือกกลุ่มงบและปีงบประมาณ'],['.tabs','สถานะการตรวจ','สลับระหว่างรายการรอตรวจกับรายการที่ตรวจแล้ว'],['.table-scroll','รายการที่ต้องตรวจ','เปิดข้อมูลต้นทาง แก้ไข แล้วกดตรวจแล้วเมื่อเรียบร้อย']],
 settings:[['#crumb','ตั้งค่าระบบ','ตั้งค่าการแสดงผล ระบบ และการสำรองข้อมูล'],['#settings-form','ข้อมูลระบบ','แก้ชื่อระบบ หน่วยงาน โลโก้ และตัวเลือกการแสดงผล'],['.settings-footer','บันทึกการตั้งค่า','ตรวจสถานะการซิงก์และบันทึกค่าที่เปลี่ยน'],['.grid2 .card:nth-child(2)','สำรองและกู้คืน','ดาวน์โหลดสำรอง JSON หรือนำเข้าข้อมูลเมื่อจำเป็น']]
};
function currentSidebarSearch(){return [...document.querySelectorAll('#search,#registry-search,#archive-search,#catalog-search,#audit-search,#p301-search,#hw-search-query,#hw-routes-search,#hw-sections-search')].find(el=>el.offsetParent!==null&&!el.disabled);}
function sidebarTourProgress(){try{return JSON.parse(localStorage.getItem(SIDEBAR_TOUR_KEY)||'{}')||{};}catch{return {};}}
function saveSidebarTourProgress(progress){try{localStorage.setItem(SIDEBAR_TOUR_KEY,JSON.stringify(progress));}catch{}}
function mountSidebarTour(sidebar){
 const launch=sidebar.querySelector('#sidebar-help');if(!launch)return;let overlay,highlighted,steps=[],index=0,view='dashboard',previousFocus;
 const close=()=>{highlighted?.classList.remove('tour-highlight');overlay?.remove();overlay=null;highlighted=null;previousFocus?.focus?.({preventScroll:true});};
 const show=()=>{if(!overlay)return;highlighted?.classList.remove('tour-highlight');while(index<steps.length&&!document.querySelector(steps[index][0]))index++;if(index>=steps.length){const progress=sidebarTourProgress();progress[view]={index:0,completed:true};saveSidebarTourProgress(progress);close();return;}const [selector,title,text]=steps[index],target=document.querySelector(selector);highlighted=target;target.classList.add('tour-highlight');target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});overlay.querySelector('[data-tour-title]').textContent=title;overlay.querySelector('[data-tour-text]').textContent=text;overlay.querySelector('[data-tour-count]').textContent=`${index+1} / ${steps.length}`;overlay.querySelector('[data-tour-back]').disabled=index===0;overlay.querySelector('[data-tour-next]').textContent=index===steps.length-1?'เสร็จ':'ถัดไป';const progress=sidebarTourProgress();progress[view]={index,completed:false};saveSidebarTourProgress(progress);};
 launch.addEventListener('click',()=>{if(overlay){close();return;}view=document.querySelector('#app')?.dataset.screen||sidebar.querySelector('[data-view].active')?.dataset.view||'dashboard';steps=sidebarTourSteps[view]||sidebarTourSteps.dashboard;const saved=sidebarTourProgress()[view];index=saved&&!saved.completed?Math.min(saved.index||0,steps.length-1):0;previousFocus=document.activeElement;overlay=document.createElement('div');overlay.className='tour-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','tour-title');overlay.innerHTML='<section class="tour-card"><div class="tour-card-top"><span data-tour-count></span><button type="button" data-tour-close aria-label="ปิดคำแนะนำ"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><h2 id="tour-title" data-tour-title></h2><p data-tour-text></p><div class="tour-actions"><button type="button" class="btn" data-tour-restart>เริ่มใหม่</button><span></span><button type="button" class="btn" data-tour-back>ย้อนกลับ</button><button type="button" class="btn primary" data-tour-next>ถัดไป</button></div></section>';document.body.append(overlay);overlay.querySelector('[data-tour-close]').onclick=close;overlay.querySelector('[data-tour-restart]').onclick=()=>{index=0;show();};overlay.querySelector('[data-tour-back]').onclick=()=>{index=Math.max(0,index-1);show();};overlay.querySelector('[data-tour-next]').onclick=()=>{index++;show();};overlay.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}if(event.key==='Tab'){const focusable=[...overlay.querySelectorAll('button:not(:disabled)')],first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});show();overlay.querySelector('[data-tour-close]').focus();});
}
let closeMobileDrawer=()=>{};
function mountCollapsibleSidebar(){
 const sidebar=document.querySelector('#app-sidebar');if(!sidebar||sidebar.dataset.interactionMounted)return;sidebar.dataset.interactionMounted='true';const toggle=document.querySelector('#sidebar-toggle'),backdrop=document.querySelector('#sidebar-backdrop'),menu=document.querySelector('#mobile-menu'),dock=document.querySelector('#mobile-dock-more'),mobile=window.matchMedia('(max-width:850px)'),buttons=[...sidebar.querySelectorAll('button[data-view]')];let savedCollapsed=document.documentElement.classList.contains('sidebar-is-collapsed'),opener=menu;
 try{savedCollapsed=localStorage.getItem(SIDEBAR_COLLAPSE_KEY)==='true';}catch{}for(const button of buttons){const label=button.querySelector('.nav-text')?.textContent.trim()||button.getAttribute('aria-label')||'';button.setAttribute('aria-label',label);button.title=label;}
 const background=[sidebar.parentElement?.querySelector('main'),dock?.closest('nav')];
 const drawerOpen=()=>mobile.matches&&sidebar.classList.contains('open');
 function applyState(){
  const collapsed=!mobile.matches&&savedCollapsed,open=drawerOpen(),mobileClosed=mobile.matches&&!open;
  sidebar.classList.toggle('is-collapsed',collapsed);document.documentElement.classList.toggle('sidebar-is-collapsed',collapsed);
  sidebar.toggleAttribute('inert',mobileClosed);sidebar.setAttribute('aria-hidden',String(mobileClosed));
  for(const element of background)element?.toggleAttribute('inert',open);
  if(open){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');}else{sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');}
  toggle.setAttribute('aria-expanded',String(mobile.matches?open:!collapsed));toggle.setAttribute('aria-label',mobile.matches?'ปิดเมนู':collapsed?'ขยายเมนู':'ย่อเมนู');toggle.title=toggle.getAttribute('aria-label');
  if(menu){menu.setAttribute('aria-expanded',String(mobile.matches?open:!collapsed));menu.setAttribute('aria-label',mobile.matches?(open?'ปิดเมนู':'เปิดเมนู'):'ย่อหรือขยายเมนูหลัก');}
  if(dock){dock.setAttribute('aria-controls',sidebar.id);dock.setAttribute('aria-expanded',String(open));}
  if(backdrop)backdrop.hidden=!open;document.dispatchEvent(new Event('pn:drawer-change'));requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 function setCollapsed(value){savedCollapsed=value;try{localStorage.setItem(SIDEBAR_COLLAPSE_KEY,String(value));}catch{}applyState();}
 closeMobileDrawer=()=>{
  if(!sidebar.classList.contains('open'))return;sidebar.classList.remove('open');applyState();
  if(mobile.matches)(opener?.isConnected&&opener.getClientRects().length?opener:menu)?.focus({preventScroll:true});
 };
 for(const control of [menu,dock])control?.addEventListener('click',()=>{
  if(!mobile.matches){setCollapsed(!savedCollapsed);return;}
  if(drawerOpen())closeMobileDrawer();else{opener=control;sidebar.classList.add('open');applyState();toggle.focus({preventScroll:true});}
 });
 backdrop?.addEventListener('click',closeMobileDrawer);toggle.addEventListener('click',()=>mobile.matches?closeMobileDrawer():setCollapsed(!savedCollapsed));
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.altKey||document.querySelector('dialog[open],.tour-overlay'))return;
  if(drawerOpen()){
   if(event.key==='Escape'){event.preventDefault();closeMobileDrawer();return;}
   if(event.key!=='Tab'||event.ctrlKey||event.metaKey)return;
   const tabbable=[...sidebar.querySelectorAll('a[href],button:not(:disabled)')].filter(el=>el.tabIndex>=0&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
   const active=document.activeElement,first=tabbable[0],last=tabbable.at(-1);
   if(first&&(!tabbable.includes(active)||active===(event.shiftKey?first:last))){event.preventDefault();(event.shiftKey?last:first).focus();}
   return;
  }
  if(!event.repeat&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){const search=currentSidebarSearch();if(search){event.preventDefault();search.focus({preventScroll:true});}}
 });
 mobile.addEventListener('change',()=>{
  const closingAroundFocus=mobile.matches&&sidebar.contains(document.activeElement);sidebar.classList.remove('open');applyState();
  if(closingAroundFocus)menu?.focus({preventScroll:true});
 });
 sidebar.addEventListener('transitionend',event=>{if(event.target===sidebar&&event.propertyName==='width')window.dispatchEvent(new Event('resize'));});mountSidebarTour(sidebar);applyState();
}
if(typeof document!=='undefined')mountCollapsibleSidebar();
// ==================== 1. DATA MODEL AND BUSINESS RULES ====================
export const clone=o=>JSON.parse(JSON.stringify(o));
// Import history is immutable during ordinary edits and can be several MB.
export function cloneForMutation(s){const {importHistory,...active}=s;return {...clone(active),...(importHistory===undefined?{}:{importHistory})};}
export function workspaceChanges(before,after){
 const collections={},values={};
 for(const k of ['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts','fundingSources']){
  const old=new Map((before[k]||[]).map(x=>[x.id,x])),now=new Map((after[k]||[]).map(x=>[x.id,x]));
  const upsert=[...now.values()].filter(x=>!x._unloaded&&old.get(x.id)!==x&&JSON.stringify(old.get(x.id))!==JSON.stringify(x));const remove=[...old.keys()].filter(id=>!now.has(id));
  if(upsert.length||remove.length)collections[k]={upsert,remove};
 }
 const settings=Object.fromEntries(Object.entries(after.settings||{}).filter(([key,value])=>JSON.stringify(before.settings?.[key])!==JSON.stringify(value)));if(Object.keys(settings).length)values.settings=settings;
 for(const k of ['years','yearCodes','masterSequences','issues'])if(JSON.stringify(before[k])!==JSON.stringify(after[k])&&after[k]!==undefined)values[k]=after[k];
 return {collections,values};
}
export function validateLoadedWorkspace(s){if(!s||typeof s!=='object'||!Array.isArray(s.projects)||!Array.isArray(s.reports))throw Error('ข้อมูลจากฐานข้อมูลมีโครงสร้างไม่ครบ กรุณาโหลดใหม่โดยไม่เขียนทับข้อมูลบนอุปกรณ์');if(!s.loadedScope)return validateBackup(s);const reports=s.reports.filter(r=>r&&!r._unloaded);return validateBackup({...s,reports:reports.length?reports:[{id:'EMPTY',entries:{},snapshots:{},locked:true,imported:true}]});}
const qualityCache=new WeakMap();
export function qualityIssues(s,year,funding){const key=year+'|'+funding,cached=qualityCache.get(s);if(cached?.has(key))return cached.get(key);const result=computeQualityIssues(s,year,funding);const cache=cached||new Map();cache.set(key,result);qualityCache.set(s,cache);return result;}
function computeQualityIssues(s,year,funding){const rows=[],gaps=new Map();const scoped=s.reports.filter(r=>reportMatchesScope(s,r,year,funding));const periods=new Map();
 for(const r of scoped){const key=r.start+'|'+r.end;if(r.start&&r.end){if(periods.has(key))rows.push({type:'รอบวันที่ซ้ำตามต้นฉบับ',label:r.title,reportId:r.id,evidence:[r.start,r.end]});else periods.set(key,r.id);if(days(r.end,r.start)!==6||new Date(r.end+'T00:00:00Z').getUTCDay()!==1)rows.push({type:'ช่วงรายงานต้องตรวจสอบ',label:r.title,reportId:r.id,evidence:[r.start,r.end]});}
  for(const [id,e]of missingPaymentDates(r)){const p=projectAt(s,r,id);const key=p?.contract||id,existing=gaps.get(key);if(existing){existing.count++;existing.evidence.push([r.id,e.payment,e.paymentDate||'',e.note||'']);}else gaps.set(key,{type:'วันที่เบิกจ่ายไม่ครบ',label:key,reportId:r.id,count:1,evidence:[[r.id,e.payment,e.paymentDate||'',e.note||'']]});}
 }
 for(const x of gaps.values())rows.push({...x,label:x.label+' · พบใน '+x.count+' รายงาน'});
 for(const r of s.contractRegistry||[])if(!r.deletedAt&&r.year===year&&(r.funding||'DOH')===funding&&(!r.contractorId||r.contractorNeedsReview))rows.push({type:'ผู้รับจ้างรอตรวจสอบ',label:r.contract+' · '+r.title,registryId:r.id,evidence:[r.contractorRaw||'',r.contractorId||'',!!r.contractorNeedsReview]});
 const contractorsList=s.contractors||[],byContractorKey=new Map();for(const c of contractorsList){for(const n of [c.name,...(c.aliases||[])]){const k=contractorNameKey(n);if(k){let arr=byContractorKey.get(k);if(!arr){arr=[];byContractorKey.set(k,arr);}arr.push(c);}}}for(const c of contractorsList){const k=contractorNameKey(c.name),exact=(byContractorKey.get(k)||[]).find(x=>x.id!==c.id);let target=exact;if(!target&&contractorsList.length<=250){const suggestions=contractorCandidates({...s,contractors:contractorsList.filter(x=>x.id!==c.id)},c.name);target=suggestions.matches[0]||suggestions.suggestions.find(x=>x.score>=.95);}if(target)rows.push({type:'ชื่อผู้รับจ้างซ้ำหรือใกล้เคียง · ข้อมูลร่วมทุกปี',label:c.name+' → '+target.name,contractorId:c.id,evidence:[c.id,target.id,c.name,target.name]});}
 for(const r of s.contractRegistry||[])if(!r.deletedAt&&r.year===year&&(r.funding||'DOH')===funding){for(const warning of r.warnings||[])rows.push({type:'ข้อควรตรวจสอบจากไฟล์',label:r.contract+' · '+warning,registryId:r.id,evidence:[warning]});if(r.end&&r.start&&r.end<r.start)rows.push({type:'วันสิ้นสุดก่อนวันเริ่มสัญญา',label:r.contract,registryId:r.id,evidence:[r.start,r.end]});}
 return rows;
}
export const missingPaymentDates=r=>r._missingPaymentDates||Object.entries(r.entries||{}).filter(([,e])=>e.payment==='เบิกจ่ายแล้ว'&&!e.paymentDate);
export function reportMatchesScope(s,r,year,funding){if(r.id==='EMPTY'||(r.funding||'DOH')!==funding)return false;if(r.year)return r.year===year;return Object.keys(r.entries||{}).some(id=>(r.snapshots?.[id]||s.projects.find(p=>p.id===id))?.year===year);}

export const uid=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=(globalThis.crypto?.getRandomValues?.(new Uint8Array(1))[0]??Math.random()*16)&15;return(c==='x'?r:(r&3|8)).toString(16);});
export const iso=d=>new Date(d).toISOString().slice(0,10);
export const addDays=(d,n)=>iso(Date.parse(d+'T00:00:00Z')+n*86400000);
export const days=(a,b)=>Math.round((Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000);
export const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;};
export function rangeFor(date,mode='tue'){let dow=new Date(date+'T00:00:00Z').getUTCDay();let monday=addDays(date,-((dow+6)%7));return mode==='tue'?{start:addDays(monday,-6),end:monday,reference:monday}:{start:monday,end:addDays(monday,6),reference:monday};}
export const complete=e=>Number(e.actual)===100;
export function p301WorkflowStatus(data){return data.status==='exempt'?'exempt':data.status==='ready'&&!data.issues?.length?(data.confirmed?'done':'ready'):'pending';}
export const elapsed=(p,e,reference)=>complete(e)?'-':Math.max(0,days(reference,p.start)+1);
export const extensionDayDelta=e=>{if(!e?.approved)return 0;const days=Number(e.days)||0;return e.type==='reduce'||e.type==='ลด'?-Math.abs(days):Math.abs(days);};
export const effectiveDays=p=>(Number(p.duration)||0)+(p.extensions||[]).reduce((n,e)=>n+extensionDayDelta(e),0);
export const effectiveEnd=p=>{const base=p.originalEnd||p.end;if(!base)return '';return addDays(base,(p.extensions||[]).reduce((n,e)=>n+extensionDayDelta(e),0));};
export function recalculateExtensionChain(record,extensions=record.extensions||[]){
 const ordered=extensions.map((entry,index)=>({...entry,sequence:Number(entry.sequence)||index+1})).sort((a,b)=>a.sequence-b.sequence);
 const originalEnd=record.originalEnd||record.extensions?.find(x=>x.previousEnd)?.previousEnd||record.end;
 let end=originalEnd;
 for(const entry of ordered){entry.previousEnd=end;end=addDays(end,extensionDayDelta(entry));entry.end=end;}
 return {...record,originalEnd,extensions:ordered,end};
}
export const expired=(p,date=today())=>!!effectiveEnd(p)&&date>effectiveEnd(p);
export const entryFor=(report,id)=>report.entries[id]||{plan:0,weekly:0,actual:0,note:'',payment:'รอส่งมอบงาน',confirmed:false};
export function validateEntry(e,previous){if(!e||typeof e!=='object'||Array.isArray(e))throw Error('ข้อมูลผลงานไม่ถูกต้อง');for(const k of ['plan','weekly','actual'])if(!Number.isFinite(Number(e[k]))||Number(e[k])<0||Number(e[k])>100)throw Error('เปอร์เซ็นต์ต้องเป็นตัวเลขระหว่าง 0–100');if(previous&&Number(e.actual)<Number(previous.actual))throw Error('ผลงานสะสมลดลงจากรอบก่อน กรุณาตรวจสอบ');if(previous&&Math.abs(Number(e.actual)-Number(previous.actual)-Number(e.weekly))>.011)throw Error('ผลงานสะสมต้องเท่ากับผลงานสะสมรอบก่อน + ผลงานรายสัปดาห์');if(e.payment&&!['รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว'].includes(e.payment))throw Error('สถานะเบิกจ่ายไม่ถูกต้อง');if(e.payment==='เบิกจ่ายแล้ว'&&!complete(e))throw Error('เบิกจ่ายแล้วต้องมีผลงานสะสม 100%');}
export function projectAt(state,report,id){const p=report.snapshots?.[id]||state.projects.find(p=>p.id===id);if(!p)return p;const names=effectiveReportNames(state,report,p),registry=!report.locked?state.contractRegistry?.find(r=>r.projectId===id):null,primary=registry?principalSupervisor(state,registry):null;return {...p,title:names.title||p.title,contractor:names.contractor??p.contractor,supervisor:names.supervisor??(registry?(primary?shortSupervisor(primary.name):''):p.supervisor)};}
/**
 * Match an archived row and capability to a fresh report and the current workspace revision.
 * @param {object|null} detail Authoritative report-detail response.
 * @param {string} reportId Selected closed report.
 * @param {string} entryId Selected frozen entry.
 * @param {number} revision Current loaded workspace revision.
 * @returns {object|null} Confirmable row identity or null if the response is stale, unsupported, or inconsistent.
 */
export function verifiedArchiveRowDeletion(detail,reportId,entryId,revision){
 const grant=detail?.archiveRowDeletion,r=detail?.report,contract=r?.snapshots?.[entryId]?.contract;
 if(grant?.version!==1||grant.reportId!==reportId||!Number.isSafeInteger(revision)||grant.revision!==revision||detail.revision!==revision
    ||r?.id!==reportId||r.locked!==true||!Object.hasOwn(r.entries||{},entryId)||typeof contract!=='string'||!contract.trim()
    ||typeof r.start!=='string'||typeof r.end!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.start)||!/^\d{4}-\d{2}-\d{2}$/.test(r.end))return null;
 return {reportId,entryId,revision,contract,title:typeof r.title==='string'&&r.title.trim()?r.title:reportId,start:r.start,end:r.end};
}
/**
 * Validate the versioned receipt before treating an RPC as acknowledged.
 * @param {object|null} data RPC response.
 * @param {{reportId:string,entryId:string,revision:number}} target Exact requested archive row.
 * @returns {boolean} True only for the same report and entry with an advancing revision.
 */
export function archiveRowDeletionAcknowledged(data,target){
 const receipt=data?.archiveRowDeletion;
 return receipt?.version===1&&receipt.reportId===target.reportId&&receipt.entryId===target.entryId
    &&Number.isSafeInteger(receipt.revision)&&receipt.revision>target.revision;
}
export function rowsFor(state,report,year){return Object.keys(report.entries).map(id=>({p:projectAt(state,report,id),e:report.entries[id]})).filter(x=>x.p&&(!year||x.p.year===Number(year))&&(!state.activeFunding||(x.p.funding||'DOH')===state.activeFunding)).sort(sortRows);}

export function reportLinkAudit(s,r,year=r.year,funding=r.funding||'DOH'){
 const registry=registryRecords(s,year,funding),projects=new Map(s.projects.map(p=>[p.id,p])),byRegistry=new Map(registry.map(x=>[x.id,x])),byProject=new Map(registry.filter(x=>x.projectId).map(x=>[x.projectId,x])),groups=new Map(),missing=[],unresolved=[],outside=[];
 for(const id of Object.keys(r.entries||{})){const p=r.snapshots?.[id]||projects.get(id),reg=byProject.get(id)||byRegistry.get(p?.registryId);if(!p){unresolved.push(id);continue;}if(+p.year!==+year||(p.funding||'DOH')!==funding){outside.push(id);continue;}if(reg){const ids=groups.get(reg.id)||[];ids.push(id);groups.set(reg.id,ids);}}
 // Archived removals are exact entry-ID tombstones for this report, not registry deletions.
 const removed=r.locked===true&&Array.isArray(r._archiveRemovedEntryIds)?new Set(r._archiveRemovedEntryIds):null;
 const removedRegistry=r.locked===true&&Array.isArray(r._archiveRemovedRegistryIds)?new Set(r._archiveRemovedRegistryIds.filter(id=>typeof id==='string'&&id.length>0)):null;
 for(const reg of registry)if(!groups.has(reg.id)&&!removed?.has(reg.projectId||'PN-'+reg.id)&&!removedRegistry?.has(reg.id))missing.push(reg);
 return {registryCount:registry.length,entryCount:Object.keys(r.entries||{}).length,visibleCount:rowsFor({...s,activeFunding:funding},r,year).length,linkedCount:groups.size,missing,duplicates:[...groups].filter(([,ids])=>ids.length>1).map(([id,ids])=>({id,ids})),unresolved,outside};
}
export function fillMissingReportContracts(s,reportId,{automatic=false}={}){
 const r=s.reports.find(x=>x.id===reportId);if(!r||r.id==='EMPTY')throw Error('กรุณาสร้างรายงานก่อน');if(r._unloaded)throw Error('กรุณาโหลดรายงานให้ครบก่อนเชื่อมโยง');if(r.locked&&!automatic)throw Error('รายงานปิดแล้ว กรุณาสร้างสัปดาห์ใหม่เพื่อดึงสัญญาที่เพิ่มภายหลัง');
 if(!automatic&&s.reports.some(x=>x.id!==r.id&&x.year===r.year&&(x.funding||'DOH')===(r.funding||'DOH')&&x.end>r.end))throw Error('เติมสัญญาได้เฉพาะฉบับร่างล่าสุด');
 const audit=reportLinkAudit(s,r);if(audit.duplicates.length||audit.unresolved.length||audit.outside.length)throw Error('พบรายการซ้ำหรืออ้างอิงไม่สมบูรณ์ กรุณาตรวจรายการก่อนดึงข้อมูล');
 if(!audit.missing.length)return 0;
 const earlier=s.reports.filter(x=>x.id!==r.id&&x.end&&x.end<r.start&&(x.funding||'DOH')===(r.funding||'DOH')&&(!x.year||x.year===r.year)).sort((a,b)=>b.end.localeCompare(a.end));
 for(const reg of audit.missing){const p=projectFromRegistry(s,reg);if(r.entries[p.id])throw Error('รหัสเชื่อมโยงชนกับรายการเดิม กรุณาตรวจทะเบียนสัญญา');reg.projectId=p.id;const i=s.projects.findIndex(x=>x.id===p.id);if(i<0)s.projects.push(p);else s.projects[i]=p;const prior=(s.loadedScope?.reportId===r.id?s.loadedScope.previousEntries?.[p.id]:undefined)||earlier.find(x=>x.entries?.[p.id])?.entries[p.id]||s.settings.reportBaselines?.[r.id]?.[p.id];
 r.entries[p.id]={...clone(prior||entryFor({entries:{}},p.id)),weekly:0,confirmed:false};if(r.locked){r.snapshots||={};r.snapshots[p.id]=clone(p);}for(const [to,from]of [['note','note'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['paymentDate','finalPaymentDate'],['payment','payment']])if(reg[from]!==undefined&&!(to==='payment'&&(prior||!complete(r.entries[p.id]))))r.entries[p.id][to]=reg[from];}
 r._entryCount=Object.keys(r.entries).length;if(automatic&&r.locked){r.modifiedAt=new Date().toISOString();r.amendedVersion=(r.amendedVersion||0)+1;}return audit.missing.length;
}

export function reportSettingsSnapshot(settings){const {roadSections,reportDisplayNames,reportSupervisorNames,reportContractorNames,reportNameHistory,reportBaselines,lastImportResult,yearChanges,dataReviews,depreciationCatalog,workCodeCatalog,workCodeBudgetLinks,...layout}=settings;return clone(layout);}
export function createReport(state,range,year,funding='DOH'){if(days(range.end,range.start)!==6)throw Error('รอบรายงานต้องมี 7 วัน');if(range.reference!==range.end||new Date(range.end+'T00:00:00Z').getUTCDay()!==1)throw Error('รอบอังคาร–จันทร์ต้องสิ้นสุดวันจันทร์และใช้วันท้ายรอบคำนวณ');if(state.reports.some(r=>r.start===range.start&&r.year===year&&(r.funding||'DOH')===funding&&!r.imported))throw Error('มีรอบรายงานนี้ในปีงบประมาณที่เลือกแล้ว');if(state.contractRegistry||state.projects.some(p=>p.contract))linkRegistryForReport(state,year,funding);const candidates=state.reports.filter(r=>(!r.year||r.year===year)&&(r.funding||'DOH')===funding&&r.end&&r.end<range.start).sort((a,b)=>b.end.localeCompare(a.end));const entries={};for(const p of state.projects.filter(p=>!p.deletedAt&&p.year===year&&(p.funding||'DOH')===funding)){const prev=candidates.find(r=>r.entries[p.id]);const carried=state.loadedScope?.latestEntries?.[p.id];const e=prev?entryFor(prev,p.id):carried&&state.loadedScope?.funding===funding&&state.loadedScope?.year===year&&state.reports.filter(r=>(r.funding||'DOH')===funding&&(!r.year||r.year===year)).every(r=>!r.end||r.end<range.start)?carried:{...entryFor({entries:{}},p.id),deliveryDate:state.contractRegistry?.find(x=>x.projectId===p.id)?.deliveryDate||'',acceptanceDate:state.contractRegistry?.find(x=>x.projectId===p.id)?.acceptanceDate||'',paymentDate:state.contractRegistry?.find(x=>x.projectId===p.id)?.finalPaymentDate||''};entries[p.id]={...clone(e),paymentDate:e.paymentDate||parsePaymentDate(e.note)||state.contractRegistry?.find(x=>x.projectId===p.id)?.finalPaymentDate||'',weekly:0,confirmed:false};const reg=state.contractRegistry?.find(x=>x.projectId===p.id);if(reg){for(const [target,key]of [['note','note'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['paymentDate','finalPaymentDate'],['payment','payment']])if(reg[key]!==undefined&&!(target==='payment'&&!complete(entries[p.id])))entries[p.id][target]=reg[key];}}if(!Object.keys(entries).length)throw Error('ไม่มีสัญญาในปีงบประมาณที่เลือก');return {id:'RPT-'+range.end+'-'+year+'-'+funding,title:'สัปดาห์ที่ '+nextWeek(state,year,funding),funding,year,...range,locked:false,imported:false,entries,snapshots:{},createdAt:new Date().toISOString()};}
export function validateProject(p,state,ignoreId){validateDates(p?.start,p?.end);if(!p.title.trim()||!p.contract.trim()||!p.start||!p.end||!p.contractor.trim())throw Error('กรอกข้อมูลงาน สัญญา หมวดหมู่ วันที่ และผู้รับจ้างให้ครบ');if(p.end<p.start)throw Error('วันสิ้นสุดสัญญาต้องไม่น้อยกว่าวันเริ่มต้น');if(!Number.isInteger(p.duration)||p.duration<=0)throw Error('ระยะเวลาดำเนินการต้องเป็นจำนวนเต็มมากกว่า 0');if(state.projects.some(x=>x.id!==ignoreId&&x.year===p.year&&x.contract===p.contract&&(x.funding||'DOH')===(p.funding||'DOH')))throw Error('เลขสัญญานี้มีอยู่แล้วในปีงบประมาณเดียวกัน');}

export const sortRows=(a,b)=>Number(complete(a.e))-Number(complete(b.e))||Number(a.e.payment==='เบิกจ่ายแล้ว')-Number(b.e.payment==='เบิกจ่ายแล้ว')||Number(a.p.year)-Number(b.p.year)||parseInt(contractKey(a.p.contract))-parseInt(contractKey(b.p.contract))||contractKey(a.p.contract).localeCompare(contractKey(b.p.contract),'th',{numeric:true});
const stableId=(prefix,name)=>{let h=2166136261;for(const c of name)h=Math.imul(h^c.charCodeAt(0),16777619);return prefix+'-'+(h>>>0).toString(16);};
// P.3-01 derives contract facts; only user overrides are persisted on the registry.
export const P301_DEFAULTS=Object.freeze({department:'กรมทางหลวง',division:'แขวงทางหลวงปัตตานี',defaultFundType:'เงินงบประมาณ',defaultProcurementMethod:'วิธีคัดเลือก',partyRole:'contractor',preparedBy:'นางสาวศุภัคชญา โมลิโต',preparedPosition:'นักจัดการงานทั่วไปปฏิบัติการ',approvedBy:'นายสมัคร เลือดวงหัด',approvedPosition:'ผู้อำนวยการแขวงทางหลวงปัตตานี',dateSource:'acceptanceDate'});
const P301_FUNDS=['เงินงบประมาณ','เงินนอกงบประมาณ','เงินบริจาค/เงินช่วยเหลือ','อื่นๆ'];
const P301_METHODS=['ตกลงราคา','สอบราคา','ประกาศราคา','วิธีคัดเลือก','รับบริจาค','วิธีอิเล็กทรอนิกส์ (e-bidding)'];
const P301_CATEGORIES=['','ถนน','สะพาน','สินทรัพย์โครงสร้างพื้นฐานอื่น','สิ่งก่อสร้าง'];
export const P301_PARTY_ROLES=[{value:'contractor',label:'ผู้รับจ้าง'},{value:'seller',label:'ผู้ขาย'},{value:'donor',label:'ผู้บริจาค'}];
export const P301_DEPRECIATION_SOURCE={"url":"https://docs.google.com/spreadsheets/d/1NktViMx7RODVx2fe4qg_8m1Ad0xjq5X67vEXt4nU5RE/edit","tab":"ค่าเสื่อมราคาตามรหัสงาน","groups":[{"section_no":1,"rows":"11:22","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A11:A22","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D11","title":"อาคารสถานที่ (Office and Building)"},{"section_no":2,"rows":"23:29","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A23:A29","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D23","title":"งานบำรุงปกติ (ROUTINE MAINTENANCE)"},{"section_no":3,"rows":"30:39","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A30:A39","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D30","title":"งานบำรุงตามกำหนดเวลา (PERIODIC MAINTENANCE)"},{"section_no":4,"rows":"40:44","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A40:A44","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D40","title":"งานบำรุงพิเศษ (SPECIAL MAINTENANCE)"},{"section_no":5,"rows":"45:47","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A45:A47","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D45","title":"งานบูรณะ (REHABILITATION)"},{"section_no":6,"rows":"48:57","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A48:A57","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D48","title":"งานปรับปรุง (BETTERMENT)"},{"section_no":7,"rows":"58:63","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A58:A63","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D58","title":"งานแก้ไขและป้องกัน (REMEDY AND PREVENTION)"},{"section_no":8,"rows":"64:66","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A64:A66","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D64","title":"งานซ่อมแซมทางหลวงและทรัพย์สินของทางราชการที่ได้รับผลกระทบจากภัยพิบัติ (RESTORATION OF DISASTER DAMAGE)"},{"section_no":9,"rows":"67:70","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A67:A70","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D67","title":"โครงการบำรุงรักษาทางหลวง (HIGHWAY MAINTENANCE PROJECT)"},{"section_no":10,"rows":"71:72","merged_range":"'ค่าเสื่อมราคาตามรหัสงาน'!A71:A72","title_cell":"'ค่าเสื่อมราคาตามรหัสงาน'!D71","title":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ (Maintenance of Bridges and Structures)"}],"assetCodes":[{"code":"11100","category":"ถนน"},{"code":"11400","category":"สะพาน"},{"code":"11600","category":"ถนน"},{"code":"12100","category":"ถนน"},{"code":"13000","category":"ถนน"},{"code":"20510","category":"สิ่งก่อสร้าง"},{"code":"20520","category":"สิ่งก่อสร้าง"},{"code":"20530","category":"สิ่งก่อสร้าง"},{"code":"20540","category":"สิ่งก่อสร้าง"},{"code":"23100","category":"ถนน"},{"code":"23200","category":"ถนน"},{"code":"23300","category":"ถนน"},{"code":"24100","category":"ถนน"},{"code":"24200","category":"ถนน"},{"code":"25400","category":"ถนน"},{"code":"25500","category":"สะพาน"},{"code":"25600","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"25900","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"26100","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"28100","category":"ถนน"},{"code":"28200","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"29000","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31400","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31410","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31420","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31500","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31700","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"31800","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"32000","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33100","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33200","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33300","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33400","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33700","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"},{"code":"33800","category":"สินทรัพย์โครงสร้างพื้นฐานอื่น"}],"rows":[{"row":2,"code":"11100","name":"กิจกรรมพัฒนาทางหลวงผ่านย่านชุมชน","account":"บัญชีถนน /รหัสบัญชีแยกประเภท 1208010101","description":"กิจกรรมพัฒนาทางหลวงผ่านย่านชุมชนงานก่อสร้างทางหลวงผ่านย่านชุมชน และงานก่อสร้างทางหลวงผ่านสถานที่สำคัญ","life":7,"printedRate":14.29,"asset":true,"expense":false,"note":"ถนนลาดยาง อายุ 7 ปี\nถนนคอนกรีต อายุ 20 ปี\nเหลือ 1 บาท"},{"row":3,"code":"11100","name":"กิจกรรมพัฒนาทางหลวงผ่านย่านชุมชน","account":"","description":"","life":20,"printedRate":5,"asset":false,"expense":false,"note":""},{"row":4,"code":"11400","name":"กิจกรรมพัฒนาสะพานและระบบระบายน้ำ","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมพัฒนาสะพานและระบบระบายน้ำเป็นงานก่อสร้างปรับปรุงสะพานและระบบระบายน้ำให้ได้มาตรฐาน สอดคล้องกับมาตรฐานของ กรมทางหลวง อาทิเช่น งานก่อสร้างรางระบายน้ำถาวร งานขุดลอกลำรางสาธารณะ และงานป้องกันการกัดเซาะคอสะพาน เป็นต้น","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":5,"code":"11600","name":"กิจกรรมก่อสร้างเพิ่มไหล่ทาง","account":"บัญชีถนน /รหัสบัญชีแยกประเภท 1208010101","description":"กิจกรรมก่อสร้างเพิ่มไหล่ทางเป็นงานก่อสร้างปรับปรุงทางหลวงที่ต่ำกว่ามาตรฐานทางชั้น 4 (7/9) หรือ มีความกว้างผิวทางรวมไหล่ทางน้อยกว่า 9 เมตร ให้ได้มาตรฐานสอดคล้องกับมาตรฐานของทางหลวง ส่งเสริมการพัฒนาเส้นทางการขนส่งสินค้าทางเกษตร สนับสนุนการท่องเที่ยวในชุมชนท้องถิ่น สนับสนุนการค้าแนวชายแดน","life":7,"printedRate":14.29,"asset":true,"expense":false,"note":"ถนนลาดยาง อายุ 7 ปี\nถนนคอนกรีต อายุ 20 ปี\nเหลือ 1 บาท"},{"row":6,"code":"11600","name":"กิจกรรมก่อสร้างเพิ่มไหล่ทาง","account":"","description":"","life":20,"printedRate":5,"asset":false,"expense":false,"note":""},{"row":7,"code":"12100","name":"กิจกรรมก่อสร้างเพิ่มประสิทธิภาพทางหลวง","account":"บัญชีถนน /รหัสบัญชีแยกประเภท 1208010101","description":"กิจกรรมก่อสร้างเพิ่มประสิทธิภาพทางหลวงเป็นงานก่อสร้างตามแนวทางการพัฒนาโครงข่ายทางหลวงที่สำคัญระดับพื้นที่หรือระดับภาค รวมถึงการปรับปรุงเพิ่มประสิทธิภาพทางหลวง อาทิเช่น การพัฒนาทางหลวงเชื่อมระหว่างพื้นที่ การพัฒนาทางหลวงเพื่อส่งเสริมการท่องเที่ยว การขนส่ง การเกษตร การค้าชายแดน การเชื่อมโยงระบบโลจิสติกส์ งานแก้ไขปัญหาทางหลวงที่มีลักษณะเป็นคอขวด","life":7,"printedRate":14.29,"asset":true,"expense":false,"note":"ถนนลาดยาง อายุ 7 ปี\nถนนคอนกรีต อายุ 20 ปี\nเหลือ 1 บาท"},{"row":8,"code":"12100","name":"กิจกรรมก่อสร้างเพิ่มประสิทธิภาพทางหลวง","account":"","description":"","life":20,"printedRate":5,"asset":false,"expense":false,"note":""},{"row":9,"code":"13000","name":"กิจกรรมก่อสร้างทางหลวงพัฒนาพื้นที่ระดับภาค","account":"บัญชีถนน /รหัสบัญชีแยกประเภท 1208010101","description":"กิจกรรมก่อสร้างทางหลวงพัฒนาพื้นที่ระดับภาคเป็นงานก่อสร้างทางและสะพานที่สามารถแก้ไขปัญหาต่างๆที่เกิดขึ้นบนทางหลวง เพื่อให้สอดคล้องและรองรับกับแผนงานพัฒนาทางหลวงในมิติของภาคและของประเทศ อาทิเช่น ยุทธศาสตร์ด้านการท่องเที่ยว ด้านการส่งเสริมการพัฒนาพื้นที่เขตเศรษฐกิจพิเศษ ด้านการพัฒนาโครงข่ายการคมนาคมขนส่งที่เชื่อมโยงพื้นที่เศรษฐกิจใหม่ๆ ด้านการพัฒนาพื้นที่เศรษฐกิจชายแดน","life":7,"printedRate":14.29,"asset":true,"expense":false,"note":"ถนนลาดยาง อายุ 7 ปี\nถนนคอนกรีต อายุ 20 ปี\nเหลือ 1 บาท"},{"row":10,"code":"13000","name":"กิจกรรมก่อสร้างทางหลวงพัฒนาพื้นที่ระดับภาค","account":"","description":"","life":20,"printedRate":5,"asset":false,"expense":false,"note":""},{"row":11,"code":"20500","name":"อาคารสถานที่ (Office and Building)","account":"อาคารถาวรและสิ่งปลูกสร้าง","description":"อาคารสถานที่ (Office and Building)งานก่อสร้างอาคารที่พักอาศัยและสิ่งก่อสร้างประกอบงานก่อสร้างอาคารที่พักอาศัย และสาธารณูปโภค รวมถึงพื้นที่บริเวณโดยรอบ ตามรูปแบบที่กรมทางหลวงกำหนด ทั้งนี้ไม่รวมรายการครุภัณฑ์ เฟอร์นิเจอร์ ไม่รวมงานปลูกต้นไม้และงานปรับปรุงภูมิทัศน์ หรืออื่น ๆ ที่ไม่ได้ระบุไว้ในแบบก่อสร้าง","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":12,"code":"20510","name":"- งานก่อสร้างอาคารที่พักอาศัย และสาธารณูปโภค","account":"บัญชีอาคารเพื่อการพักอาศัย/รหัสบัญชีแยกประเภท1205010101","description":"- งานก่อสร้างอาคารที่พักอาศัย และสาธารณูปโภค","life":40,"printedRate":2.5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":13,"code":"20510","name":"- งานก่อสร้างสิ่งก่อสร้างประกอบ บริเวณอาคารที่พักอาศัย","account":"บัญชีสิ่งปลูกสร้าง/รหัสบัญชีแยกประเภท 1205040101","description":"- งานก่อสร้างสิ่งก่อสร้างประกอบ บริเวณอาคารที่พักอาศัย เช่น รั้ว โรงจอดรถ ถนน ระบบระบายน้ำ งานระบบไฟฟ้า งานไฟฟ้าและแสงสว่าง เป็นต้น ทั้งนี้ไม่รวมงานปลูกต้นไม้และงานปรับปรุงภูมิทัศน์","life":15,"printedRate":6.67,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":14,"code":"20520","name":"งานก่อสร้างอาคารที่ทำการและสิ่งก่อสร้างประกอบ","account":"","description":"งานก่อสร้างอาคารที่ทำการและสิ่งก่อสร้างประกอบงานก่อสร้างอาคารที่ทำการ และสาธารณูปโภค รวมถึงพื้นที่บริเวณโดยรอบ ตามรูปแบบที่กรมทางหลวงกำหนด เช่น สำนักงานหมวดทางหลวง อาคารสำนักงานแขวงทางหลวง อาคารสำนักงานซ่อมเครื่องจักร อาคารโรงเก็บพัสดุ ฯลฯ ทั้งนี้ไม่รวมรายการครุภัณฑ์ เฟอร์นิเจอร์ ไม่รวมงานปลูกต้นไม้และงานปรับปรุงภูมิทัศน์ หรืออื่นๆ ที่ไม่ได้ระบุไว้ในแบบก่อสร้าง","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":15,"code":"20520","name":"- งานก่อสร้างอาคารที่ทำการ และสาธารณูปโภค","account":"บัญชีอาคารสำนักงาน/รหัสบัญชีแยกประเภท 1205020101บัญชีอาคารเพื่อประโยชน์อื่น/ รหัสบัญชีแยกประเภท1205030101","description":"- งานก่อสร้างอาคารที่ทำการ และสาธารณูปโภค","life":40,"printedRate":2.5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":16,"code":"20520","name":"- งานก่อสร้างสิ่งก่อสร้างประกอบ บริเวณอาคารที่ทำการ","account":"บัญชีสิ่งปลูกสร้าง/รหัสบัญชีแยกประเภท 1205040101","description":"- งานก่อสร้างสิ่งก่อสร้างประกอบ บริเวณอาคารที่ทำการ เช่น รั้ว โรงจอดรถ ถนน ระบบระบายน้ำ งานระบบไฟฟ้า งานไฟฟ้าและแสงสว่าง เป็นต้น ทั้งนี้ไม่รวมงานปลูกต้นไม้และงานปรับปรุงภูมิทัศน์","life":15,"printedRate":6.67,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":17,"code":"20530","name":"งานปรับปรุงอาคารที่พักอาศัย และสิ่งก่อสร้างประกอบ","account":"","description":"งานปรับปรุงอาคารที่พักอาศัย และสิ่งก่อสร้างประกอบทำการปรับปรุง ซ่อมแซม อาคารที่พักอาศัยและสิ่งก่อสร้างประกอบ ที่มีอยู่เดิมให้อยู่ในสภาพปลอดภัยในการพักอาศัย- การซ่อมแซมปรับปรุงที่มีองค์ประกอบหลักเป็นต้นทุน ค่าแรงงาน ค่าวัสดุสิ้นเปลือง และอาจรวมถึงชิ้นส่วนอะไหล่ชิ้นเล็ก โดยมีวัตถุประสงค์เพื่อเป็นการซ่อมแซมและบำรุงรักษา (ตามหนังสือกรมบัญชีกลาง ที่ กค 0410.3/ ว.43 ลว.29 ม.ค. 2562)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":18,"code":"20530","name":"- การปรับปรุงเพื่อให้อาคารที่พักอาศัยและสิ่งก่อสร้างประกอบ มีคุณภาพหรือประสิทธิภาพดีขึ้นกว่าเดิม","account":"บัญชีอาคารเพื่อการพักอาศัย/รหัสบัญชีแยกประเภท1205010101","description":"- การปรับปรุงเพื่อให้อาคารที่พักอาศัยและสิ่งก่อสร้างประกอบ มีคุณภาพหรือประสิทธิภาพดีขึ้นกว่าเดิม หรืออายุการให้ประโยชน์นานขึ้นกว่าเดิม (ตามหนังสือกรมบัญชีกลาง ที่ กค 0410.3/ ว.43 ลว.29 ม.ค. 2562)","life":20,"printedRate":5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":19,"code":"20530","name":"","account":"บัญชีสิ่งปลูกสร้าง/รหัสบัญชีแยกประเภท 1205040101","description":"","life":8,"printedRate":12.5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":20,"code":"20540","name":"งานปรับปรุงอาคารที่ทำการ และสิ่งก่อสร้างประกอบ","account":"","description":"งานปรับปรุงอาคารที่ทำการ และสิ่งก่อสร้างประกอบการปรับปรุง ซ่อมแซม อาคารที่ทำการ และสิ่งก่อสร้างประกอบ ที่มีอยู่เดิมให้อยู่ในสภาพปลอดภัยในการปฏิบัติงาน- การซ่อมแซมที่มีองค์ประกอบหลักเป็นต้นทุน ค่าแรงงาน ค่าวัสดุสิ้นเปลือง และอาจรวมถึงชิ้นส่วนอะไหล่ชิ้นเล็ก โดยมีวัตถุประสงค์เพื่อเป็นการซ่อมแซมและบำรุงรักษา (ตามหนังสือกรมบัญชีกลาง ที่ กค 0410.3/ ว.43 ลว.29 ม.ค. 2562)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":21,"code":"20540","name":"- การปรับปรุงเพื่อให้อาคารที่ทำการ และสิ่งก่อสร้างประกอบ มีคุณภาพหรือประสิทธิภาพดีขึ้นกว่าเดิม","account":"บัญชีอาคารสำนักงาน/รหัสบัญชีแยกประเภท 1205020101บัญชีอาคารเพื่อประโยชน์อื่น/ รหัสบัญชีแยกประเภท1205030101","description":"- การปรับปรุงเพื่อให้อาคารที่ทำการ และสิ่งก่อสร้างประกอบ มีคุณภาพหรือประสิทธิภาพดีขึ้นกว่าเดิม หรืออายุการให้ประโยชน์นานขึ้นกว่าเดิม (ตามหนังสือกรมบัญชีกลาง ที่ กค 0410.3/ ว.43 ลว.29 ม.ค. 2562)","life":20,"printedRate":5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":22,"code":"20540","name":"","account":"บัญชีสิ่งปลูกสร้าง/รหัสบัญชีแยกประเภท 1205040101","description":"","life":8,"printedRate":12.5,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":23,"code":"21000","name":"งานบำรุงปกติ (ROUTINE MAINTENANCE)","account":"","description":"งานบำรุงปกติ (ROUTINE MAINTENANCE)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":24,"code":"21100","name":"งานบำรุงรักษาผิวทางหรือไหล่ทาง","account":"","description":"งานบำรุงรักษาผิวทางหรือไหล่ทาง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":25,"code":"21200","name":"งานบำรุงรักษา ทางเท้า ทางเชื่อม เกาะแบ่งถนน และทางจักรยาน","account":"","description":"งานบำรุงรักษา ทางเท้า ทางเชื่อม เกาะแบ่งถนน และทางจักรยาน","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":26,"code":"21300","name":"งานระบบระบายน้ำ สะพานและโครงสร้าง","account":"","description":"งานระบบระบายน้ำ สะพานและโครงสร้าง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":27,"code":"21400","name":"งานจราจรสงเคราะห์ และสิ่งอำนวยความปลอดภัย","account":"","description":"งานจราจรสงเคราะห์ และสิ่งอำนวยความปลอดภัย","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":28,"code":"21500","name":"งานภูมิทัศน์ทางหลวง","account":"","description":"งานภูมิทัศน์ทางหลวง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":29,"code":"21600","name":"งานสนับสนุนเพื่อเพิ่มประสิทธิภาพงานบำรุงรักษาทางหลวง","account":"","description":"งานสนับสนุนเพื่อเพิ่มประสิทธิภาพงานบำรุงรักษาทางหลวง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":30,"code":"22000","name":"งานบำรุงตามกำหนดเวลา (PERIODIC MAINTENANCE)","account":"","description":"งานบำรุงตามกำหนดเวลา (PERIODIC MAINTENANCE)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":31,"code":"22100","name":"งานฉาบผิวแอสฟัลต์","account":"","description":"งานฉาบผิวแอสฟัลต์","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":32,"code":"22150","name":"งานฉาบผิวแอสฟัลต์ (Para Slurry Seal)","account":"","description":"งานฉาบผิวแอสฟัลต์ (Para Slurry Seal)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":33,"code":"22200","name":"งานเสริมผิวแอสฟัลต์","account":"","description":"งานเสริมผิวแอสฟัลต์","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":34,"code":"22250","name":"งานเสริมผิวแอสฟัลต์ (3 CM.)","account":"","description":"งานเสริมผิวแอสฟัลต์ (3 CM.)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":35,"code":"22300","name":"งานปรับปรุงผิวทางแอสฟัลต์คอนกรีตเดิม นำกลับมาใช้ใหม่ (Asphalt Hot Mix Recycling)","account":"","description":"งานปรับปรุงผิวทางแอสฟัลต์คอนกรีตเดิม นำกลับมาใช้ใหม่ (Asphalt Hot Mix Recycling)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":36,"code":"22350","name":"งานปรับปรุงผิวทางแอสฟัลต์คอนกรีตเดิม นำกลับมาใช้ใหม่ (HOT-IN-PLANT)","account":"","description":"งานปรับปรุงผิวทางแอสฟัลต์คอนกรีตเดิม นำกลับมาใช้ใหม่ (HOT-IN-PLANT)","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":37,"code":"22400","name":"งานเสริมผิวลูกรัง","account":"","description":"งานเสริมผิวลูกรัง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":38,"code":"22500","name":"งานเปลี่ยนวัสดุรอยต่อผิวคอนกรีต","account":"","description":"งานเปลี่ยนวัสดุรอยต่อผิวคอนกรีต","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":39,"code":"22600","name":"งานตกแต่ง ปรับปรุง หรือซ่อมแซมผิวโครงสร้าง","account":"","description":"งานตกแต่ง ปรับปรุง หรือซ่อมแซมผิวโครงสร้าง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":40,"code":"23000","name":"งานบำรุงพิเศษ (SPECIAL MAINTENANCE)","account":"สินทรัพย์โครงสร้างพื้นฐาน","description":"งานบำรุงพิเศษ (SPECIAL MAINTENANCE)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":41,"code":"23100","name":"งานปรับระดับผิวทาง","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานปรับระดับผิวทาง งานปรับแต่งผิวทางที่ขรุขระ (Roughness) ทรุดตัวหรือยุบตัวเป็นแอ่ง (Grade Depression) หรือเป็นร่องล้อ (Rutting) โดยที่พื้นทางหรือโครงสร้างทางยังคงความแข็งแรง ให้มีระดับเรียบและกลมกลืนกับผิวเดิม ตามลักษณะความเสียหาย ดังนี้ :-กรณีผิวทางเดิมขรุขระ เป็นคลื่นเล็กน้อย (Corrugation) หรือผิวหลุดร่อน (Ravelling) การปรับระดับความหนาไม่เกิน 2.5 ซม. ให้ดำเนินการแก้ไขโดยโดยวิธีเคปซีล (Cape Seal) หรือเซอร์เฟสทรีตเมนต์สองชั้น (Double Surface Treatment) กรณีผิวทางเดิมทรุดตัวหรือยุบตัวเป็นแอ่งหรือเป็นร่องล้อ ถ้าปริมาณความเสียหายไม่เกิน 20% ของพื้นที่ให้ดำเนินการแก้ไขโดยทำการทายาง (Tack Coat) แล้วปรับระดับด้วยวัสดุผสมแอสฟัลต์ (Cold Mix หรือ Hot Mix) แล้วปิดทับด้วยงานฉาบผิว (Seal Coat) หรือ งานเคปซีล (Cape Seal) หรือ งานเซอร์เฟสทรีตเมนต์ (Surface Treatment) เต็มพื้นที่ ถ้าปริมาณความเสียหายมากกว่า 20 % ของพื้นที่ให้ดำเนินการแก้ไขโดยทำการทายาง (Tack Coat) แล้วปรับระดับด้วยวัสดุผสมแอสฟัลต์ (Cold Mix หรือ Hot Mix) เต็มพื้นที่สำหรับงานตามรหัสนี้ ให้ปรับประดับผิวทางเดิมเต็มคันทาง และให้รวมการตีเส้นจราจรไว้ด้วย ทั้งนี้อาจรวมถึงงานไหล่ทางได้ตามความจำเป็นหมายเหตุ หน่วยนับของวัสดุผสมแอสฟัลต์ในการปรับระดับเป็นตัน","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":42,"code":"23200","name":"งานซ่อมทางผิวแอสฟัลต์","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานซ่อมทางผิวแอสฟัลต์ งานซ่อมบำรุงทางผิวแอสฟัลต์เดิมที่ชำรุดเสียหายถึงชั้นพื้นทาง (Base) ชั้นรองพื้นทาง (Sub base) หรือถึงชั้นคันทาง (Subgrade) โดยขุดจนถึงชั้นที่เสียหายออกแล้วลงวัสดุใหม่หรือทำการเสริมวัสดุชั้นพื้นทางตามความเหมาะสมแล้ว ทำผิวทางใหม่ หากการชำรุดเสียหายเกิดขึ้นเฉพาะผิวทางและพื้นทาง ก็สามารถดำเนินการซ่อมบำรุงด้วยวิธีการปรับปรุงชั้นทางเดิมในที่ (Pavement In-place Recycling) ได้ ให้รวมการตีเส้นจราจรไว้ด้วย ทั้งนี้อาจรวมถึงงานไหล่ทางได้ตามความจำเป็น","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":43,"code":"23300","name":"งานซ่อมทางผิวคอนกรีต","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานซ่อมทางผิวคอนกรีต งานซ่อมบำรุงผิวคอนกรีตที่ชำรุดเสียหายในรูปแบบของ การแตกร้าว แตกบิ่นกระเทาะหลุดร่อนทรุดและแอ่นตัว โดยทำการเจาะสกัดตัดแผ่นพื้นส่วนที่ชำรุดออกทั้งแผ่น หรือเพียงบางส่วน หรือโดยวิธี Water Jet แล้วทำการเทคอนกรีตใหม่และหรือทำการหนุนแผ่นพื้น ส่วนที่แอ่นตัวให้คืนระดับด้วยวิธี Mud Jacking ทั้งนี้ ให้รวมถึงงานปรับปรุง และเปลี่ยนแปลงวัสดุใต้แผ่นพื้นการใช้สารเพื่อการยึดแน่นระหว่างคอนกรีตเก่ากับคอนกรีตใหม่งานอุดรอยแตกด้วย Epoxy Resin งานอุดรอยต่อด้วยวัสดุยาแนว (Joint Sealant) ได้ตามความจำเป็นกรณีต้องการปรับระดับผิวคอนกรีตเดิมให้เรียบและสม่ำเสมอให้ทำการเสริมและปรับระดับด้วยวัสดุผสมแอสฟัลต์ชนิดร้อน (Hot Mix) บนผิวทางเดิม โดยอาจรวมงานปูวัสดุกั้นกลาง (Interlayer) เพื่อช่วยลดการแตกร้าวบนผิวทางใหม่ เช่น Fibro Seal เป็นต้น ให้รวมการตีเส้นจราจรไว้ด้วย ทั้งนี้อาจรวมงานไหล่ทาง เช่น การอุดซ่อมรอยต่อผิวคอนกรีตและไหล่ทางได้ตามความจำเป็น","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":44,"code":"23400","name":"งานซ่อมลาดข้างทาง","account":"","description":"งานซ่อมลาดข้างทาง งานซ่อมบำรุงเชิงลาดต่างๆ บริเวณเขตทางหลวงและข้างเคียง ได้แก่ ลาดข้างคันทาง ลาดดินตัด ลาดเชิงเขา และลูกเนิน ทั้งนี้อาจรวมงานปลูกหญ้าที่เชิงลาดได้ตามความจำเป็น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":45,"code":"24000","name":"งานบูรณะ (REHABILITATION)","account":"","description":"งานบูรณะ (REHABILITATION)หมายถึง งานซ่อมแซมทางหลวงที่ชำรุดเสียหายมากจนไม่สามารถทำการแก้ไขด้วยงานบำรุงพิเศษได้","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":46,"code":"24100","name":"งานบูรณะทางผิวแอสฟัลต์","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานบูรณะทางผิวแอสฟัลต์ งานบูรณะปรับปรุงทางหลวงที่ชำรุดเสียหายมากถึงชั้นโครงสร้างทาง (Pavement Structure) หรือตลอดจนถึงตัวคันทาง (Subgrade) โดยขุดถึงชั้นที่เสียหายออกแล้วลงวัสดุใหม่และ/หรือทำการเสริมวัสดุชั้นโครงสร้างทางตามที่กำหนดไว้ในแบบพร้อมทำ ผิวทางใหม่ และให้รวมการตีเส้นจราจรไว้ด้วย ทั้งนี้ให้รวมถึงการเพิ่มกิจกรรมงานทางอื่นๆ ได้ตามความจำเป็นกรณีการชำรุดเสียหายเกิดขึ้นถึงชั้นพื้นทาง จะดำเนินการบูรณะด้วยวิธีการปรับปรุงคุณภาพชั้นทางเดิมในที่ (Pavement In-place Recycling) ก็ได้","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":47,"code":"24200","name":"งานบูรณะทางผิวคอนกรีต","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานบูรณะทางผิวคอนกรีต งานบูรณะปรับปรุงทางผิวคอนกรีตที่ชำรุดเสียหายมาก โดยทำการแก้ไขบริเวณที่เสียหายก่อน แล้วจึงทำการเสริมหรือขยายโครงสร้างทางใหม่ตามที่ได้ออกแบบไว้ ทั้งนี้ให้รวมถึงการเพิ่มกิจกรรมงานทางอื่นๆ เช่น การตีเส้นจราจรได้ตามความจำเป็น","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":48,"code":"25000","name":"งานปรับปรุง (BETTERMENT)","account":"","description":"งานปรับปรุง (BETTERMENT)หมายถึง งานเสริมแต่งทางหลวง ในส่วนที่ไม่ได้ดำเนินการก่อสร้างไว้ หรือเพิ่มมาตรฐานให้เหมาะสมกับสภาพการจราจรและสิ่งแวดล้อม ซึ่งจำทำให้ทางหลวงมีสภาพสมบูรณ์ยิ่งขึ้น","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":49,"code":"25100","name":"งานปรับปรุงผิวจราจร","account":"","description":"งานปรับปรุงผิวจราจร งานปรับปรุงผิวทางเดิมเพื่อเพิ่มมาตรฐานให้ดีขึ้น เช่น บริเวณทางโค้ง ทางลาดชัน ทางแยก ฯลฯ ทั้งนี้ให้รวมถึง การเพิ่มกิจกรรมงานทางอื่นๆ เช่น การตีเส้นจราจรได้ตามความจำเป็น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":50,"code":"25200","name":"งานขยายทางจราจร","account":"","description":"งานขยายทางจราจร งานปรับปรุงเพื่อขยายผิวทางจราจรเดิมให้กว้างขึ้น ในกรณีที่มีความจำเป็นให้ทำการปรับระดับผิวทางเดิมให้รับกับส่วนที่ขยายได้ด้วย ทั้งนี้ให้รวมถึง การเพิ่มกิจกรรมงานทางอื่นๆ ได้ตามความจำเป็นตามที่กำหนดไว้ในแบบ","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":51,"code":"25300","name":"งานปรับปรุงและซ่อมไหล่ทาง ทางเท้า ทางเชื่อม และเกาะแบ่งถนน","account":"","description":"งานปรับปรุงและซ่อมไหล่ทาง ทางเท้า ทางเชื่อม และเกาะแบ่งถนนงานขยายหรือจัดทำขึ้นใหม่ หรือเปลี่ยนชนิด หรือซ่อมไหล่ทาง ทางเท้า ทางเชื่อม และเกาะแบ่งถนน ทั้งนี้ให้รวมถึง การเพิ่มกิจกรรมงานทางอื่นๆ เช่น การตีเส้นจราจรได้ตามความจำเป็น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":52,"code":"25400","name":"งานปรับปรุงด้านเรขาคณิตของทาง","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานปรับปรุงด้านเรขาคณิตของทาง งานแก้ไขปรับปรุงด้านเรขาคณิตของทางหลวง ในลักษณะต่างๆ เช่น แนวทาง (Alignment) ระยะมองเห็น (Sight Distance) ความลาดชัน (Gradient) โค้งราบ (Horizontal Curve) โค้งตั้ง (Vertical Curve) และการยกโค้ง (Super Elevation) เป็นต้น ทั้งนี้อาจรวมถึง งานจัดทำเกาะแบ่งถนนหรือกิจกรรมอื่นๆ ที่จำเป็นตามที่ได้กำหนดไว้ในแบบ","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":53,"code":"25500","name":"งานปรับปรุงสะพานและท่อระบายน้ำ","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น / รหัสบัญชีแยกประเภท 1208050101","description":"งานปรับปรุงสะพานและท่อระบายน้ำ งานปรับปรุงเปลี่ยนแปลงประเภทขนาด ความยาวจำนวนของสะพานและท่อชนิดต่างๆให้เหมาะสม เช่น เปลี่ยนสะพานไม้เป็นสะพานคอนกรีต ต่อความยาวสะพานยกระดับสะพาน เพิ่มขนาดหรือจำนวนแถวของท่อ เป็นต้น รวมถึงกิจกรรมอื่นที่จำเป็นตามที่กำหนดไว้ในแบบ","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":54,"code":"25600","name":"งานก่อสร้างที่จอดรถประจำทางและที่พักผู้โดยสาร","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น / รหัสบัญชีแยกประเภท 1208050101","description":"งานก่อสร้างที่จอดรถประจำทางและที่พักผู้โดยสาร งานขยายหรือปรับปรุงส่วนหนึ่งส่วนใดของทางหลวง เพื่อใช้เป็น ที่หยุดรับ ส่งผู้โดยสาร งานก่อสร้าง ซ่อมแซมและปรับปรุงอาคาร สำหรับใช้เป็นที่พักรอของผู้โดยสาร ทั้งนี้ให้รวมถึง งานปรับปรุงภูมิทัศน์ และอุปกรณ์อำนวยความปลอดภัย ตามที่กำหนดไว้ในแบบ","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":55,"code":"25700","name":"งานปลูกต้นไม้และปรับปรุงภูมิทัศน์","account":"","description":"งานปลูกต้นไม้และปรับปรุงภูมิทัศน์ งานปลูกและบำรุงรักษาต้นไม้ ไม้พุ่ม ไม้ดอก ไม้ประดับหรือหญ้า งานขุดย้ายต้นไม้ไปปลูกใหม่ งานจัดทำซ่อมแซมที่พักริมทาง (Rest Area) สวนป่า สวนหย่อม งานปรับแต่งพื้นที่ (Roadside Improvement) ตามจุดที่เหมาะสมเพื่อความสวยงาม ร่มรื่น กลมกลืนกับสภาพแวดล้อมในพื้นที่เขตทาง และนอกเขตทางหลวง ทั้งนี้อาจรวมถึง งานก่อสร้างอาคารและติดตั้งสาธารณูปโภค อุปกรณ์ต่างๆ ที่จำเป็น เช่น ไฟฟ้าแสงสว่าง ห้องสุขาระบบการให้น้ำต้นไม้ เป็นต้น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":56,"code":"25800","name":"งานภูมิทัศน์และสถาปัตยกรรมทางหลวง","account":"","description":"งานภูมิทัศน์และสถาปัตยกรรมทางหลวง งานก่อสร้าง งานปรับปรุงแก้ไข จัดทำขึ้นใหม่ หรือเปลี่ยนแปลงพื้นที่และองค์ประกอบต่างๆ ภายในเขตทางหลวง และพื้นที่รับผิดชอบอื่นๆของกรมทางหลวง เพื่อให้ทัศนียภาพบริเวณตามแนวทางหลวง มีความสวยงาม ร่มรื่น สะอาด เป็นระเบียบเรียบร้อย เหมาะสม กลมกลืนและรักษาสภาพแวดล้อม ทั้งนี้อาจรวมถึงงานก่อสร้างและปรับปรุงอาคารสถานที่เพื่อใช้ประโยชน์ในด้านต่างๆ และติดตั้งสาธารณูปโภคต่างๆที่จำเป็น เช่น ไฟฟ้าแสงสว่าง ระบบรดน้ำต้นไม้ ระบบอำนวยความปลอดภัยต่างๆ ตามที่กำหนดไว้ในแบบ เป็นต้น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":57,"code":"25900","name":"งานปรับปรุงทางหลวงเพื่อส่งเสริมคุณภาพชีวิตขั้นพื้นฐาน","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"งานปรับปรุงทางหลวงเพื่อส่งเสริมคุณภาพชีวิตขั้นพื้นฐานงานปรับปรุงโครงข่ายทางหลวงสายรองที่มีปริมาณการจราจรต่ำกว่า 2,000 คันต่อวัน อยู่ห่างไกลจากเขตชุมชน ให้ได้มาตรฐาน เพื่อส่งเสริมให้การเดินทางมีความสะดวกสบาย คล่องตัวและปลอดภัย สามารถเดินทางเชื่อมโยงระหว่างพื้นที่ชุมชน และเข้าถึงบริการสาธารณะขั้นพื้นฐาน เช่น โรงพยาบาล โรงเรียน สถานที่ราชการได้อย่างเสมอภาคเท่าเทียม","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":58,"code":"26000","name":"งานแก้ไขและป้องกัน (REMEDY AND PREVENTION)","account":"","description":"งานแก้ไขและป้องกัน (REMEDY AND PREVENTION)หมายถึง งานก่อสร้าง แก้ไข ปรับปรุงเพื่อป้องกันส่วนหนึ่งส่วนใดของทางหลวง ที่คาดการณ์หรือมีแนวโน้มว่าจะเกิดการเสียหายอย่างมากถ้าหากไม่ดำเนินการ","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":59,"code":"26100","name":"งานก่อสร้างทางระบายน้ำถาวร","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น / รหัสบัญชีแยกประเภท 1208050101","description":"งานก่อสร้างทางระบายน้ำถาวร งานก่อสร้างท่อระบายน้ำ (สำหรับย่านชุมชน อาจรวมถึงทางเท้าด้วยก็ได้) ร่องระบายน้ำข้างทาง (Side Ditch) รางระบายน้ำทิ้ง (Chuter) รางดักน้ำ (Interception Drain) บ่อดักน้ำ (Drop Inlet & Catch Basin) หรือคันกั้นน้ำในร่องระบายน้ำข้างทาง (Ditch Check) เป็นต้น โดยก่อสร้างด้วยคอนกรีต ก่ออิฐวัสดุผสมแอสฟัลต์ (Cold Mix หรือ Hot Mix) หรือหินยาแนวและอาจรวมถึงงานซ่อมทางระบายน้ำที่เสียหายมาก","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":60,"code":"26200","name":"งานแก้ไขและป้องกันน้ำกัดเซาะ","account":"","description":"งานแก้ไขและป้องกันน้ำกัดเซาะ งานแก้ไขและป้องกันน้ำกัดเซาะและการเลื่อนไหลบริเวณพื้นที่ต่างๆ เช่น คอสะพาน ตอม่อสะพาน ปากท่อ และท้ายท่อระบายน้ำ ลาดดินถม ลาดดินตัดที่สูงชัน เป็นต้น ด้วยการปลูกหญ้าแฝก, Concrete Slope Protection, Reno Mattress, Gabion, Ferro Cement, Rip Rap, เรียงหิน, ก่อสร้างรอ (Jetty) หรือสิ่งก่อสร้างอื่นๆ","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":61,"code":"26300","name":"งานแก้ไขและป้องกันน้ำท่วมทาง","account":"","description":"งานแก้ไขและป้องกันน้ำท่วมทาง งานยกระดับคันทางให้พ้นระดับน้ำท่วม ตลอดจนถึงการทำผิวทาง งานก่อสร้างสะพานหรือท่อเพิ่มขึ้นใหม่ งานขุดเปลี่ยนแนวทางเดิมของลำน้ำ งานขุดร่องระบายน้ำขึ้นใหม่ งานขุดลอกร่องระบายน้ำเดิมที่มีอยู่ งานทำทางน้ำล้น (Flood Way) ตลอดจน งานป้องกันมิให้น้ำท่วมทาง ได้แก่ งานทำเขื่อนดิน (Dike) หรืองานทำ Pump House เพื่อ สูบน้ำออกจากทางหลวง เป็นต้น","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":62,"code":"26400","name":"งานก่อสร้างกำแพงกันดิน","account":"","description":"งานก่อสร้างกำแพงกันดิน งานก่อสร้างกำแพงกันดินหรือคันดิน (Berm) ตามที่ได้กำหนดไว้ในแบบ","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":63,"code":"26500","name":"งานระบายน้ำข้างทางและใต้ผิวทาง","account":"","description":"งานระบายน้ำข้างทางและใต้ผิวทาง งานที่ทำเพื่อระบายน้ำข้างทางและลดระดับน้ำใต้ดิน อันเนื่องมาจากระดับน้ำใต้ดินสูง ทำให้ถนนเสียหาย เช่น ใส่ท่อเจาะรูพรุน หรือวัสดุพรุน (Porous Material) เป็นต้น และให้รวมถึงการขุดลอกร่องน้ำทางระบายน้ำข้างทาง ในกรณีจำเป็นอาจรวมถึงงานยกระดับคันทางด้วยก็ได้","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":64,"code":"27000","name":"งานซ่อมแซมทางหลวงและทรัพย์สินของทางราชการที่ได้รับผลกระทบจากภัยพิบัติ (RESTORATION OF DISASTER DAMAGE)","account":"","description":"งานซ่อมแซมทางหลวงและทรัพย์สินของทางราชการที่ได้รับผลกระทบจากภัยพิบัติ (RESTORATION OF DISASTER DAMAGE)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":65,"code":"27100","name":"กิจกรรมแก้ไขปัญหาสัญจรเร่งด่วน","account":"","description":"กิจกรรมแก้ไขปัญหาสัญจรเร่งด่วน งานซ่อมแซม แก้ไขทางหลวง หรือทรัพย์สินของทางราชการที่เกิดการชำรุดเสียหาย อันเกิดจากภัยพิบัติ ซึ่งจะต้องทำการแก้ไขให้สามารถใช้งานได้ในเบื้องต้นโดยเร็วที่สุด เพื่อเป็นการแก้ไขปัญหาเฉพาะหน้าก่อน","life":null,"printedRate":null,"asset":false,"expense":true,"note":"เหลือ 1 บาท"},{"row":66,"code":"27200","name":"งานฟื้นฟูทางหลวง","account":"","description":"งานฟื้นฟูทางหลวง งานฟื้นฟูทางหลวงหรือทรัพย์สินของทางราชการที่เกิดการชำรุดเสียหาย อันเกิดจากภัยพิบัติ ซึ่งจะต้องทำการฟื้นฟูตามความเหมาะสมหรือตามที่แบบกำหนดในภายหลัง รวมไปถึงงานเพิ่มประสิทธิภาพระบบระบายน้ำ งานเสริมเสถียรภาพทางหลวงเพื่อแก้ไขปัญหาการพังทลายเชิงลาด","life":null,"printedRate":null,"asset":false,"expense":true,"note":"เหลือ 1 บาท"},{"row":67,"code":"28000","name":"โครงการบำรุงรักษาทางหลวง (HIGHWAY MAINTENANCE PROJECT)","account":"","description":"โครงการบำรุงรักษาทางหลวง (HIGHWAY MAINTENANCE PROJECT)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":68,"code":"28100","name":"กิจกรรมบูรณะโครงข่ายทางหลวงเชื่อมโยงระหว่างภาค","account":"บัญชีถนน / รหัสบัญชีแยกประเภท 1208010101","description":"กิจกรรมบูรณะโครงข่ายทางหลวงเชื่อมโยงระหว่างภาคการดำเนินการซ่อมแซมบำรุงรักษาทางหลวงบนโครงข่ายทางหลวงหมายเลข 1 หลัก 2 หลัก หรือ 3 หลัก และ 4 หลัก ที่มีปริมาณการจราจรสูงมากกว่า 8,000 คันต่อวัน หรือเป็นโครงข่ายทางหลวงอาเซียน เน้นการซ่อมแซมผิวทาง โครงสร้างทาง ที่ชำรุดเสียหายเป็นหลักเพื่อสร้างความเชื่อมั่นในการขนส่งทางถนนให้สามารถเดินทางได้อย่างสะดวก รวดเร็ว และปลอดภัย","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":69,"code":"28200","name":"กิจกรรมก่อสร้างจุดพักรถเพื่อยกมาตรฐานงานทาง","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น / รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมก่อสร้างจุดพักรถเพื่อยกมาตรฐานงานทาง ก่อสร้างจุดพักรถที่พักริมทางเพื่อให้บริการจุดพักรถบรรทุกระหว่างปฏิบัติงาน มีลักษณะขนาดกลาง ขนาดเล็ก และสิ่งก่อสร้างประกอบ เช่น ห้องน้ำ ศาลาที่พัก ที่จอดรถ ตามแบบของกรมทางหลวง ซึ่งไม่มีด่านชั่งน้ำหนักรถบรรทุก","life":15,"printedRate":6.67,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":70,"code":"28300","name":"กิจกรรมแก้ปัญหาการระบายน้ำที่ส่งผลกระทบกับการจราจรบนโครงข่ายทางหลวง","account":"","description":"กิจกรรมแก้ปัญหาการระบายน้ำที่ส่งผลกระทบกับการจราจรบนโครงข่ายทางหลวงลักษณะงานไม่ได้เป็นงานบำรุงรักษาทางหลวง เป็นงานแก้ไขปรับปรุงระบบระบายน้ำในเขตพื้นที่ที่มีปัญหาน้ำท่วมขัง น้ำท่วมซ้ำซาก อันเนื่องมาจากการขยายตัวของเมือง กายภาพของเมืองที่เปลี่ยนแปลงไป จากการใช้ประโยชน์ของพื้นที่ บริเวณสองข้างทาง ทำให้ระบบระบายน้ำที่เคยออกแบบไว้ไม่สามารถระบายน้ำได้เกิดน้ำไหลท่วมทางหลวง ส่งผลกระทบ ต่อการจราจรบนโครงข่ายทางหลวง","life":null,"printedRate":null,"asset":false,"expense":true,"note":"ไม่ต้องคำนวณค่าเสื่อม"},{"row":71,"code":"29000","name":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ (Maintenance of Bridges and Structures)","account":"","description":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ (Maintenance of Bridges and Structures)","life":null,"printedRate":null,"asset":false,"expense":false,"note":""},{"row":72,"code":"29000","name":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น / รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ งานซ่อมบำรุงส่วนที่เป็นโครงสร้าง และ/หรือส่วนประกอบของสะพาน ทางแยกต่างระดับ กำแพงกันดิน ลาดคอสะพาน อุโมงค์ ทางลอด และกำแพงคอนกรีต ซึ่งมีปริมาณงานมากเกินกว่าที่จะดำเนินการได้ด้วยงานบำรุงปกติ ทั้งนี้อาจรวมถึงงานจราจรสงเคราะห์และสิ่งอำนวยความปลอดภัยได้ตามความจำเป็น (ไม่รวมงานก่อสร้างใหม่ ต่อความยาว ขยายความกว้างสะพาน)","life":3,"printedRate":33.33,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":73,"code":"31400","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟฟ้าแสงสว่างและไฟสัญญาณจราจร","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟฟ้าแสงสว่างและไฟสัญญาณจราจร หมายถึง งานติดตั้ง ซ่อมแซม ปรับปรุง หรือเปลี่ยนอุปกรณ์ที่ชำรุดเสียหายของไฟฟ้าแสงสว่าง ไฟสัญญาณจราจร ไฟกะพริบ อาจรวมถึง งานก่อสร้างเกาะเพื่อติดตั้งเสาไฟฟ้าและอุปกรณ์ป้องกันเสาไฟฟ้า เช่น ราวกันอันตราย หลักกันโค้ง การทาสีอุปกรณ์เหล่านั้นด้วย","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":74,"code":"31410","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟฟ้าแสงสว่าง","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟฟ้าแสงสว่าง หมายถึง งานติดตั้งไฟฟ้าแสงสว่าง อาจรวมถึงงานก่อสร้างเกาะเพื่อติดตั้งเสาไฟฟ้า และอุปกรณ์ป้องกันเสาไฟฟ้า เช่น ราวกันอันตราย หลักกันโค้ง การทาสีอุปกรณ์เหล่านั้นด้วย เป็นต้น ทั้งนี้ ให้ระบุในรหัสย่อย ดังนี้ :\n- 31411 งานติดตั้งไฟฟ้าแสงสว่าง\n- 31412 งานติดตั้งไฟฟ้าแสงสว่าง เสาสูง\n- 31413 งานติดตั้งไฟฟ้าแสงสว่าง LED","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":75,"code":"31420","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟสัญญาณจราจร","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานไฟสัญญาณจราจร หมายถึง งานติดตั้งไฟสัญญาณจราจร ไฟจราจรสำหรับคนเดินข้าม ไฟกะพริบ อาจรวมถึงอุปกรณ์เพื่อเพิ่มประสิทธิภาพของระบบไฟสัญญาณจราจรงานก่อสร้างปรับปรุง บริเวณทางแยกเท่าที่จำเป็นแก่การติดตั้งไฟสัญญาณจราจร เช่น งานขยายช่องจราจร งานเครื่องหมายจราจรบนผิวทาง งานติดตั้งอุปกรณ์ป้องกันเสาไฟสัญญาณจราจร งานก่อสร้างเกาะเพื่อติดตั้งเสาไฟสัญญาณจราจร อาคารควบคุม เป็นต้น ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 31421 งานไฟสัญญาณจราจร ระบบกำหนดเวลาคงที่ (Fixed Time Control)\n- 31422 งานไฟสัญญาณจราจร ระบบตามปริมาณจราจร (Vehicle Actuated Control, VA)","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":76,"code":"31500","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานราวกันอันตราย","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานราวกันอันตราย หมายถึง งานติดตั้งราวกันอันตรายชนิดต่างๆ บนทางหลวง เช่น แผ่นเหล็กตัดลอน (Guard Rail) กำแพงคอนกรีต (Concrete Barrier) ลวดสลิง (Guard Cable) ท่อเหล็กเหลี่ยม (Box Beam) อุปกรณ์ดูดซับแรงกระแทก (Crash Cushion) เป็นต้น ทั้งนี้อาจรวมถึงการติดแถบสะท้อนแสง ทาสีสะท้อนแสงและติดตั้งป้ายสะท้อนแสง ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 31510 งานราวกันอันตราย\n- 31520 งานกำแพงคอนกรีต\n- 31590 งานราวกันอันตรายอื่น","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":77,"code":"31700","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานสะพานลอยคนเดินข้ามหรือทางลอด","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานสะพานลอยคนเดินข้ามหรือทางลอด หมายถึง งานก่อสร้างสะพานข้ามทางหลวง หรือทางลอดทางหลวง เพื่อใช้เป็นทางสัญจรสำหรับคนเดินข้ามและ/หรือ จักรยานและจักรยานยนต์ข้ามหรือลอดทางหลวง อาจรวมถึงงานปรับปรุงหรือเพิ่มเติมอุปกรณ์อื่นๆ ที่จำเป็น เช่น ที่จอดรถประจำทาง ศาลาที่พักผู้โดยสาร กำแพงกันตอม่อ รั้วกันคนหรือสัตว์ข้ามทาง เครื่องหมายจราจรบนผิวทาง ป้ายจราจร ไฟฟ้าแสงสว่าง เป็นต้น ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 31710 งานก่อสร้างสะพานลอยคนเดินข้ามหรือทางลอด\n- 31720 งานปรับปรุงหลังคาและส่วนประกอบสะพานลอย","life":15,"printedRate":6.67,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":78,"code":"31800","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานปรับปรุงทางหลวง","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานปรับปรุงทางหลวง หมายถึง งานปรับปรุงแก้ไขทางหลวงบริเวณต่างๆ ให้มีความปลอดภัยและสะดวกในการสัญจรยิ่งขึ้น เช่น การเพิ่มหรือขยายช่องจราจรบริเวณทางแยก บริเวณจุดกลับรถ บริเวณสะพานลอยคนเดินข้าม การขยายช่องจราจรสำหรับรถแล่นช้าโดยเฉพาะ (Climbing Lane) รวมถึงการปรับปรุงกายภาพบริเวณทางแยก เป็นต้น ทั้งนี้อาจรวมถึง งานติดตั้งอุปกรณ์อำนวยความปลอดภัย งานระบายน้ำ หรืองานที่จำเป็นอื่นๆ ตามที่กำหนดไว้ในแบบ","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":79,"code":"32000","name":"กิจกรรมอำนวยความปลอดภัยทางถนนงานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมอำนวยความปลอดภัยทางถนนงานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง หมายถึง งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวงในบริเวณที่เกิดอุบัติเหตุบ่อยครั้ง โดยพิจารณาจากการจัดกลุ่มของอุบัติเหตุที่ตำแหน่งการเกิดอุบัติเหตุห่างกันไม่เกิน 100 เมตร เข้าไว้เป็นกลุ่มเดียวกัน (Sequential Pacing Data Analysis) หรือบริเวณอื่นใดที่เห็นว่ามีความเสี่ยงต่อการเกิดอุบัติเหตุจากการร้องเรียนร้องทุกข์ในพื้นที่ ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :32010 งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง โดยติดตั้งอุปกรณ์อำนวยความปลอดภัย32020 งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง โดยปรับปรุงกายภาพ","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":80,"code":"33100","name":"กิจกรรมยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่หมายถึง งานปรับปรุงกายภาพของทางแยกให้เกิดความปลอดภัยและสอดคล้องกับสภาพการจราจร (Channelize) การปรับปรุงโครงสร้างชั้นทางเดิมที่มีความเสียหายเป็นผิวคอนกรีต (Portland Cement Concrete) รวมถึงการปรับปรุงป้าย เครื่องหมายจราจรบนผิวทาง ไฟฟ้าแสงสว่างและไฟสัญญาณจราจร ให้มีประสิทธิภาพดียิ่งขึ้น ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 33110 งานยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่ โดยปรับปรุงโครงสร้างทาง\n- 33120 งานยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่ โดยปรับปรุง ไฟสัญญาณจราจร ระบบควบคุมการจราจรแบบปรับได้ (Adaptive Control)","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":81,"code":"33200","name":"กิจกรรมเพิ่มประสิทธิภาพป้ายและเครื่องหมายจราจรบนทางหลวงอาเซียน","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมเพิ่มประสิทธิภาพป้ายและเครื่องหมายจราจรบนทางหลวงอาเซียนหมายถึง งานปรับปรุงป้ายและเครื่องหมายจราจรบนทางหลวงเอเชีย/อาเซียน ให้มีมาตรฐานและประสิทธิภาพที่สูงขึ้น เป็นการติดตั้งใหม่หรือติดตั้งทดแทนของเดิมที่ไม่ได้มาตรฐาน หรือทดแทนของเดิมที่ชำรุด โดยอาจรวมถึง โคมไฟฟ้าส่องป้าย และการติดตั้งป้ายจราจรชนิดที่แสดงด้วยระบบไฟฟ้าพร้อมระบบควบคุม เช่น ป้ายเปลี่ยนข้อความได้ (Variable Message Sign) ป้ายมีแสงส่องภายใน (Internal Illumination Sign) เป็นต้น ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 33210 งานป้ายข้างทางบนทางหลวงอาเซียน\n- 33220 งานป้ายแขวนสูงบนทางหลวงอาเซียน\n- 33230 งานติดตั้งอุปกรณ์อำนวยความปลอดภัยอื่นบนทางหลวงอาเซียน\n- 33290 งานป้ายพิเศษบนทางหลวงอาเซียน","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":82,"code":"33300","name":"กิจกรรมยกระดับมาตรฐานการป้องกันอันตรายข้างทางหลวง","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมยกระดับมาตรฐานการป้องกันอันตรายข้างทางหลวงหมายถึง งานติดตั้งอุปกรณ์กั้น (Guardrail หรือ Barrier) ในลักษณะต่อเนื่องบนทางหลวงสายหลักที่มีคันทางสูง หรือวัตถุถาวรที่เป็นอุปสรรค หรือมีสถิติอุบัติเหตุพลิกคว่ำตกถนน เพื่อลดความรุนแรงการเกิดอุบัติเหตุในรูปแบบของการพลิกคว่ำตกถนน หรือชนวัตถุถาวรในเขตทาง","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":83,"code":"33400","name":"กิจกรรมปรับปรุงการแบ่งทิศทางการจราจรเพื่อความปลอดภัย","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมปรับปรุงการแบ่งทิศทางการจราจรเพื่อความปลอดภัยหมายถึง งานปรับปรุงการแบ่งทิศทางการจราจรจากเกาะสี เป็นเกาะกำแพงคอนกรีต (Barrier) ราวกันอันตราย (Guardrail) หรือเกาะยก (Raised Median) รวมทั้งปรับปรุงจุดกลับรถ (Spatial U-turn) และอุปกรณ์อำนวยความปลอดภัยต่างๆ","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":84,"code":"33700","name":"กิจกรรมยกระดับความปลอดภัยจุดกลับรถในระดับเดียวกัน","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมยกระดับความปลอดภัยจุดกลับรถในระดับเดียวกันหมายถึง งานปรับปรุงความปลอดภัยบริเวณจุดกลับรถในระดับเดียวกัน โดยการก่อสร้างสะพานบกพร้อมจุดกลับรถใต้สะพาน การก่อสร้างทางลอดเพื่อกลับรถ โดยใช้ท่อเหลี่ยม (Box Culvert) การปรับปรุงสะพานเดิมให้มีทางกลับรถใต้สะพาน การปรับปรุงกายภาพของจุดกลับรถใต้สะพานเดิม รวมทางเข้า-ออก รวมถึงการติดตั้งป้ายและอุปกรณ์อำนวยความปลอดภัยต่างๆ ที่จำเป็น","life":10,"printedRate":10,"asset":true,"expense":false,"note":"เหลือ 1 บาท"},{"row":85,"code":"33800","name":"กิจกรรมปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย","account":"บัญชีสินทรัพย์โครงสร้างพื้นฐานอื่น /รหัสบัญชีแยกประเภท 1208050101","description":"กิจกรรมปรับปรุงความปลอดภัยบริเวณทางแยกอันตรายหมายถึง งานปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย โดยเป็นทางแยกที่มีความสับสนไม่สามารถระบุว่าทิศทางใดเป็นทางหลักหรือทางรอง มีการจัดช่องจราจรไม่เหมาะสม มีป้าย เครื่องหมายจราจร และสัญญาณไฟจราจรไม่ครบถ้วน ทั้งนี้ให้ระบุรหัสย่อย ดังนี้ :\n- 33810 งานปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย โดยติดตั้งอุปกรณ์อำนวยความปลอดภัย\n- 33820 งานปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย โดยปรับปรุงกายภาพ","life":5,"printedRate":20,"asset":true,"expense":false,"note":"เหลือ 1 บาท"}]};
export function depreciationSourceRule(code,feature=''){
 const key=String(code??'').trim(),rows=P301_DEPRECIATION_SOURCE.rows.filter(x=>x.code===key&&(x.life||x.asset||x.expense));if(!rows.length)return null;
 const assetRows=rows.filter(x=>x.life>0),category=P301_DEPRECIATION_SOURCE.assetCodes.find(x=>x.code===key)?.category||'',max=assetRows.reduce((a,b)=>a.life>b.life?a:b,assetRows[0]||{life:0,account:''});let life=max.life,label='-';const text=String(feature).normalize('NFKC');
 if(['11100','11600','12100','13000'].includes(key)){if(text.includes('คอนกรีต')){life=20;label='คอนกรีต';}else if(text.includes('ลาดยาง')){life=7;label='ลาดยาง';}}
 if(['20510','20520'].includes(key)){if(text.includes('อาคารหลัก')){life=40;label='อาคารหลัก';}else if(text.includes('สิ่งก่อสร้าง')){life=15;label='สิ่งก่อสร้างประกอบ';}}
 if(['20530','20540'].includes(key)){if(text.includes('ปรับปรุงอาคาร')){life=20;label='ปรับปรุงอาคารหลัก';}else if(text.includes('ปรับปรุงสิ่งก่อสร้าง')){life=8;label='ปรับปรุงสิ่งก่อสร้างประกอบ';}}
 const matched=assetRows.find(x=>x.life===life)||max,variants=assetRows.map(x=>({feature:['11100','11600','12100','13000'].includes(key)?x.life===20?'คอนกรีต':'ลาดยาง':['20510','20520'].includes(key)?x.life===40?'อาคารหลัก':'สิ่งก่อสร้างประกอบ':['20530','20540'].includes(key)?x.life===20?'ปรับปรุงอาคารหลัก':'ปรับปรุงสิ่งก่อสร้างประกอบ':'-',assetCategory:category,usefulLifeYears:x.life,rate:+(100/x.life).toFixed(2)}));if(rows.some(x=>x.expense)&&assetRows.length)variants.push({feature:'ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)',recognitionType:'expense',usefulLifeYears:0,rate:0});
 return {recognitionType:assetRows.length?'asset':'expense',assetCategory:category,glAccount:(matched.account.match(/\d{10}/)||[])[0]||'',usefulLifeYears:life,depreciationRate:life?+(100/life).toFixed(2):0,defaultFeature:label,variants,sourceRows:rows.map(x=>x.row)};
}
export function p301WorkRule(code){return depreciationSourceRule(code)||legacyP301WorkRule(code);}
export function applyDepreciationSource(state){
 const rules=new Map();for(const row of P301_DEPRECIATION_SOURCE.rows){const rule=depreciationSourceRule(row.code);if(rule)rules.set(row.code,rule);}
 const next=clone(state);if(canonicalData(next.settings.depreciationCatalog)!==canonicalData(P301_DEPRECIATION_SOURCE))next.settings.depreciationCatalog=clone(P301_DEPRECIATION_SOURCE);for(const [code,rule]of rules){let master=next.workCodes.find(x=>String(x.name).trim()===code);if(!master){master={id:'DEP-WC-'+code,name:code};next.workCodes.push(master);}for(const [key,value]of Object.entries(rule))if(canonicalData(master[key])!==canonicalData(value))master[key]=clone(value);const linked=next.workNames.find(x=>x.codeIds?.includes(master.id));if(!linked){const name=P301_DEPRECIATION_SOURCE.rows.find(x=>x.code===code&&x.name)?.name;if(name){const existing=next.workNames.find(x=>x.name.trim()===name.trim());if(existing)existing.codeIds=[...new Set([...(existing.codeIds||[]),master.id])];else next.workNames.push({id:'DEP-WN-'+code,name,codeIds:[master.id],typeId:''});}}}
 assignMasterCodes(next);return next;
}

export const DOH_WORK_CATALOG=Object.freeze({"version":"2565-amended-2567","title":"รายละเอียดรหัสงาน ปี 2565 (แก้ไขและเพิ่มเติม).pdf","sourceSha256":"15f35ea2e8f9b5678c9b7b3bbe97a795be9f31a3ca458bb2038ad21e058ca3e8","summaryPages":[6,18],"amendmentDate":"2024-08-06","nodes":[{"id":"DOH2565-10000","code":"10000","parentId":"","kind":"project","name":"งานพัฒนาทางหลวง","units":[],"page":6,"appendixPage":77},{"id":"DOH2565-11000","code":"11000","parentId":"DOH2565-10000","kind":"activity","name":"กิจกรรมโครงการย่อย","units":["กม.","แห่ง"],"page":6,"appendixPage":77},{"id":"DOH2565-11100","code":"11100","parentId":"DOH2565-11000","kind":"group","name":"กิจกรรมก่อสร้างทางหลวงผ่านชุมชนเพื่อคนทุกกลุ่ม","units":["แห่ง"],"page":6,"appendixPage":78},{"id":"DOH2565-11110","code":"11110","parentId":"DOH2565-11100","kind":"work","name":"งานก่อสร้างทางหลวงผ่านย่านชุมชน","units":["แห่ง"],"page":6,"appendixPage":78},{"id":"DOH2565-11120","code":"11120","parentId":"DOH2565-11100","kind":"work","name":"งานก่อสร้างทางหลวงผ่านสถานที่สำคัญ","units":["แห่ง"],"page":6,"appendixPage":79},{"id":"DOH2565-11200","code":"11200","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมปรับปรุงทางหลวงเพื่อสนับสนุนการท่องเที่ยว","units":["กม.","แห่ง"],"page":6,"appendixPage":null},{"id":"DOH2565-11300","code":"11300","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมก่อสร้างทางหลวงเพื่อเชื่อมต่อระบบขนส่ง","units":["แห่ง"],"page":6,"appendixPage":null},{"id":"DOH2565-11400","code":"11400","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมพัฒนาสะพานและระบบระบายน้ำ","units":["แห่ง"],"page":6,"appendixPage":79},{"id":"DOH2565-11500","code":"11500","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมลาดยางทางหลวงและเพิ่มมาตรฐานชั้นทาง","units":["แห่ง"],"page":6,"appendixPage":null},{"id":"DOH2565-11600","code":"11600","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมก่อสร้างเพิ่มไหล่ทาง","units":["แห่ง"],"page":6,"appendixPage":80},{"id":"DOH2565-11700","code":"11700","parentId":"DOH2565-11000","kind":"group","name":"กิจกรรมก่อสร้างเพิ่มประสิทธิภาพทางหลวง","units":["แห่ง"],"page":7,"appendixPage":80},{"id":"DOH2565-11710","code":"11710","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างเพิ่มช่องจราจร","units":["แห่ง"],"page":7,"appendixPage":80},{"id":"DOH2565-11720","code":"11720","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างเพิ่มมาตรฐานทางหลวง","units":["แห่ง"],"page":7,"appendixPage":81},{"id":"DOH2565-11730","code":"11730","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างเพิ่มช่องทางการแซง","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-11740","code":"11740","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างเพิ่มช่องจราจรสำหรับรถบรรทุกหนักไต่ทางลาดชัน","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-11750","code":"11750","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างทางแนวใหม่","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-11760","code":"11760","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างทางคู่ขนาน","units":["แห่ง"],"page":7,"appendixPage":81},{"id":"DOH2565-11770","code":"11770","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างโครงสร้างชั้นทางใหม่","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-11780","code":"11780","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างเพิ่มประสิทธิภาพบริเวณทางแยก","units":["แห่ง"],"page":7,"appendixPage":81},{"id":"DOH2565-11790","code":"11790","parentId":"DOH2565-11700","kind":"work","name":"งานก่อสร้างรูปแบบพิเศษ","units":["แห่ง"],"page":7,"appendixPage":82},{"id":"DOH2565-11800","code":"11800","parentId":"DOH2565-11000","kind":"group","name":"กิจกรรมก่อสร้างทางหลวงพัฒนาพื้นที่ระดับภาค","units":["แห่ง"],"page":7,"appendixPage":82},{"id":"DOH2565-11810","code":"11810","parentId":"DOH2565-11800","kind":"work","name":"งานก่อสร้างเพิ่มช่องจราจรระดับภาค","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-11820","code":"11820","parentId":"DOH2565-11800","kind":"work","name":"งานก่อสร้างเพิ่มมาตรฐานทางหลวงระดับภาค","units":["แห่ง"],"page":7,"appendixPage":82},{"id":"DOH2565-11830","code":"11830","parentId":"DOH2565-11800","kind":"work","name":"งานก่อสร้างเพิ่มประสิทธิภาพบริเวณทางแยกระดับภาค","units":["แห่ง"],"page":7,"appendixPage":83},{"id":"DOH2565-11900","code":"11900","parentId":"DOH2565-11000","kind":"work","name":"กิจกรรมก่อสร้างทางหลวงเพื่อสนับสนุนการเชื่อมต่อผ่านด่านชายแดน","units":["แห่ง"],"page":7,"appendixPage":null},{"id":"DOH2565-20000","code":"20000","parentId":"","kind":"project","name":"งานบำรุงรักษาทาง","units":[],"page":8,"appendixPage":null},{"id":"DOH2565-20000-admin","code":"20000","parentId":"DOH2565-20000","kind":"activity","name":"งานบริหาร - อำนวยการ","units":[],"page":8,"appendixPage":84},{"id":"DOH2565-20100","code":"20100","parentId":"DOH2565-20000-admin","kind":"work","name":"เงินเดือนและค่าแรงในสำนักงาน","units":["บาท"],"page":8,"appendixPage":null},{"id":"DOH2565-20200","code":"20200","parentId":"DOH2565-20000-admin","kind":"work","name":"ค่าใช้จ่ายสำนักงาน","units":["บาท"],"page":8,"appendixPage":null},{"id":"DOH2565-20300","code":"20300","parentId":"DOH2565-20000-admin","kind":"work","name":"ค่าใช้จ่ายการตรวจงาน","units":["บาท"],"page":8,"appendixPage":null},{"id":"DOH2565-20400","code":"20400","parentId":"DOH2565-20000-admin","kind":"work","name":"ค่าใช้จ่ายโรงงานแขวงการทาง","units":["บาท"],"page":8,"appendixPage":null},{"id":"DOH2565-20500","code":"20500","parentId":"DOH2565-20000-admin","kind":"group","name":"อาคารสถานที่","units":[],"page":8,"appendixPage":84},{"id":"DOH2565-20510","code":"20510","parentId":"DOH2565-20500","kind":"work","name":"งานก่อสร้างอาคารที่พักอาศัยและสิ่งก่อสร้างประกอบ","units":["แห่ง"],"page":8,"appendixPage":null},{"id":"DOH2565-20520","code":"20520","parentId":"DOH2565-20500","kind":"work","name":"งานก่อสร้างอาคารที่ทำการและสิ่งก่อสร้างประกอบ","units":["แห่ง"],"page":8,"appendixPage":null},{"id":"DOH2565-20530","code":"20530","parentId":"DOH2565-20500","kind":"work","name":"งานปรับปรุงอาคารที่พักอาศัย","units":["แห่ง"],"page":8,"appendixPage":null},{"id":"DOH2565-20540","code":"20540","parentId":"DOH2565-20500","kind":"work","name":"งานปรับปรุงอาคารที่ทำการ","units":["แห่ง"],"page":8,"appendixPage":null},{"id":"DOH2565-20550","code":"20550","parentId":"DOH2565-20500","kind":"work","name":"งานก่อสร้างสิ่งประกอบ และ/หรือ สาธารณูปโภค","units":["แห่ง"],"page":8,"appendixPage":84},{"id":"DOH2565-20560","code":"20560","parentId":"DOH2565-20500","kind":"work","name":"งานปรับปรุงสิ่งประกอบ และ/หรือ สาธารณูปโภค","units":["แห่ง"],"page":8,"appendixPage":84},{"id":"DOH2565-21000","code":"21000","parentId":"DOH2565-20000","kind":"activity","name":"งานบำรุงปกติ","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21100","code":"21100","parentId":"DOH2565-21000","kind":"group","name":"งานบำรุงรักษาผิวทางหรือไหล่ทาง","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21110","code":"21110","parentId":"DOH2565-21100","kind":"group","name":"งานบำรุงรักษาผิวทางหรือไหล่ทางแอสฟัลต์","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21111","code":"21111","parentId":"DOH2565-21110","kind":"work","name":"งานอุดรอยแตก","units":["ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21112","code":"21112","parentId":"DOH2565-21110","kind":"work","name":"งานฉาบ","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21113","code":"21113","parentId":"DOH2565-21110","kind":"work","name":"งานปรับระดับ","units":["ตร.ม.","ตัน"],"page":9,"appendixPage":null},{"id":"DOH2565-21114","code":"21114","parentId":"DOH2565-21110","kind":"work","name":"งานปะซ่อม","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21115","code":"21115","parentId":"DOH2565-21110","kind":"work","name":"งานขุดซ่อม","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21116","code":"21116","parentId":"DOH2565-21110","kind":"work","name":"งานปาดแต่ง","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21120","code":"21120","parentId":"DOH2565-21100","kind":"group","name":"งานบำรุงรักษาผิวทางหรือไหล่ทางคอนกรีต","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21121","code":"21121","parentId":"DOH2565-21120","kind":"work","name":"งานซ่อมวัสดุรอยต่อ","units":["ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21122","code":"21122","parentId":"DOH2565-21120","kind":"work","name":"งานอุดเชื่อมรอยแตก","units":["ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21123","code":"21123","parentId":"DOH2565-21120","kind":"work","name":"งานปรับระดับคอนกรีต","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21124","code":"21124","parentId":"DOH2565-21120","kind":"work","name":"งานซ่อมคอนกรีต","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21130","code":"21130","parentId":"DOH2565-21100","kind":"group","name":"งานบำรุงรักษาผิวทางหรือไหล่ทางลูกรัง","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21131","code":"21131","parentId":"DOH2565-21130","kind":"work","name":"งานซ่อมหลุมบ่อ","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21132","code":"21132","parentId":"DOH2565-21130","kind":"work","name":"งานกวาดเกลี่ย","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21133","code":"21133","parentId":"DOH2565-21130","kind":"work","name":"งานขึ้นรูปบดทับใหม่","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21200","code":"21200","parentId":"DOH2565-21000","kind":"group","name":"งานบำรุงรักษา ทางเท้า ทางเชื่อม เกาะแบ่งถนน และทางจักรยาน","units":[],"page":9,"appendixPage":null},{"id":"DOH2565-21201","code":"21201","parentId":"DOH2565-21200","kind":"work","name":"งานซ่อมทางเท้า ทางเชื่อม เกาะแบ่งถนน และทางจักรยาน","units":["ตร.ม."],"page":9,"appendixPage":null},{"id":"DOH2565-21300","code":"21300","parentId":"DOH2565-21000","kind":"group","name":"งานระบบระบายน้ำ สะพานและโครงสร้าง","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21310","code":"21310","parentId":"DOH2565-21300","kind":"group","name":"งานบำรุงรักษาระบบระบายน้ำ","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21311","code":"21311","parentId":"DOH2565-21310","kind":"work","name":"งานทางระบายน้ำ","units":["ม.","ตร.ม.","ลบ.ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21312","code":"21312","parentId":"DOH2565-21310","kind":"work","name":"งานท่อระบายน้ำ","units":["แห่ง","ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21320","code":"21320","parentId":"DOH2565-21300","kind":"group","name":"งานบำรุงรักษาสะพานและโครงสร้าง","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21321","code":"21321","parentId":"DOH2565-21320","kind":"work","name":"งานสะพาน","units":["แห่ง","ม.","ตร.ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21322","code":"21322","parentId":"DOH2565-21320","kind":"work","name":"งานลาดคอสะพาน","units":["ตร.ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21323","code":"21323","parentId":"DOH2565-21320","kind":"work","name":"งานกำแพงกันดิน","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21324","code":"21324","parentId":"DOH2565-21320","kind":"work","name":"งานสะพานคนเดินข้ามหรือทางลอด","units":["แห่ง"],"page":10,"appendixPage":null},{"id":"DOH2565-21325","code":"21325","parentId":"DOH2565-21320","kind":"work","name":"งานอุโมงค์ทางรถยนต์","units":["แห่ง"],"page":10,"appendixPage":null},{"id":"DOH2565-21400","code":"21400","parentId":"DOH2565-21000","kind":"group","name":"งานจราจรสงเคราะห์ และสิ่งอำนวยความปลอดภัย","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21410","code":"21410","parentId":"DOH2565-21400","kind":"group","name":"งานป้ายและเครื่องหมายจราจร","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21411","code":"21411","parentId":"DOH2565-21410","kind":"work","name":"งานป้ายจราจร","units":["แห่ง","ตร.ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21412","code":"21412","parentId":"DOH2565-21410","kind":"work","name":"งานตีเส้นและทำเครื่องหมายจราจร","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21420","code":"21420","parentId":"DOH2565-21400","kind":"group","name":"งานสิ่งอำนวยความปลอดภัย","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21421","code":"21421","parentId":"DOH2565-21420","kind":"work","name":"งานบำรุงรักษา หลักนำทาง หลักกิโลเมตร หลักเขตทาง และหมุดหลักฐานอื่นๆ","units":["ต้น"],"page":10,"appendixPage":null},{"id":"DOH2565-21422","code":"21422","parentId":"DOH2565-21420","kind":"work","name":"งานบำรุงรักษา ราวกันอันตราย กำแพงกันอันตราย รั้วเขตทาง แผงกั้นลม อุปกรณ์ดูดซับแรงกระแทก และราวกันอันตรายประเภทอื่นๆ","units":["ม."],"page":10,"appendixPage":null},{"id":"DOH2565-21423","code":"21423","parentId":"DOH2565-21420","kind":"work","name":"งานบำรุงรักษาสิ่งอำนวยความปลอดภัยอื่นๆ","units":["อัน"],"page":10,"appendixPage":null},{"id":"DOH2565-21430","code":"21430","parentId":"DOH2565-21400","kind":"group","name":"งานไฟฟ้าแสงสว่างและไฟสัญญาณจราจร","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21431","code":"21431","parentId":"DOH2565-21430","kind":"work","name":"งานไฟฟ้าแสงสว่าง","units":["ต้น","ดวง","อัน","แห่ง"],"page":10,"appendixPage":null},{"id":"DOH2565-21432","code":"21432","parentId":"DOH2565-21430","kind":"work","name":"งานไฟสัญญาณจราจร","units":[],"page":10,"appendixPage":null},{"id":"DOH2565-21500","code":"21500","parentId":"DOH2565-21000","kind":"group","name":"งานภูมิทัศน์ทางหลวง","units":[],"page":11,"appendixPage":null},{"id":"DOH2565-21510","code":"21510","parentId":"DOH2565-21500","kind":"work","name":"งานบำรุงรักษาลาดข้างทาง","units":["ตร.ม.","ลบ.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21520","code":"21520","parentId":"DOH2565-21500","kind":"group","name":"งานตัดหญ้าและถางป่า","units":[],"page":11,"appendixPage":null},{"id":"DOH2565-21521","code":"21521","parentId":"DOH2565-21520","kind":"work","name":"งานตัดหญ้า","units":["ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21522","code":"21522","parentId":"DOH2565-21520","kind":"work","name":"ถางป่า","units":["ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21530","code":"21530","parentId":"DOH2565-21500","kind":"work","name":"งานบำรุงรักษาต้นไม้","units":["ต้น","ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21540","code":"21540","parentId":"DOH2565-21500","kind":"work","name":"งานปลูกต้นไม้","units":["ต้น","ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21550","code":"21550","parentId":"DOH2565-21500","kind":"work","name":"งานที่พักผู้โดยสารและผู้เดินทาง","units":["แห่ง"],"page":11,"appendixPage":null},{"id":"DOH2565-21560","code":"21560","parentId":"DOH2565-21500","kind":"work","name":"งานปรับแต่งพื้นที่","units":["แห่ง","ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21570","code":"21570","parentId":"DOH2565-21500","kind":"work","name":"งานทำความสะอาด","units":["ตร.ม."],"page":11,"appendixPage":null},{"id":"DOH2565-21600","code":"21600","parentId":"DOH2565-21000","kind":"group","name":"งานสนับสนุนเพื่อเพิ่มประสิทธิภาพงานบำรุงรักษาทางหลวง","units":[],"page":11,"appendixPage":null},{"id":"DOH2565-21610","code":"21610","parentId":"DOH2565-21600","kind":"work","name":"งานศึกษาและพัฒนาระบบงานบำรุงรักษาทางหลวง","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-21620","code":"21620","parentId":"DOH2565-21600","kind":"work","name":"งานตรวจสอบและประเมินสภาพทรัพย์สินทางหลวง","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-21630","code":"21630","parentId":"DOH2565-21600","kind":"work","name":"งานประชาสัมพันธ์ และส่งเสริมการมีส่วนร่วมของประชาชน","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-21640","code":"21640","parentId":"DOH2565-21600","kind":"work","name":"งานอบรมสัมมนา","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-21650","code":"21650","parentId":"DOH2565-21600","kind":"work","name":"งานอำนวยความสะดวกและปลอดภัย","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-21660","code":"21660","parentId":"DOH2565-21600","kind":"work","name":"งานบริหารอำนวยการเพื่อสนับสนุนการปฏิบัติกิจกรรมงานบำรุงปกติ","units":["กิจกรรม","โครงการ"],"page":11,"appendixPage":null},{"id":"DOH2565-22000","code":"22000","parentId":"DOH2565-20000","kind":"activity","name":"งานบำรุงตามกำหนดเวลา","units":[],"page":12,"appendixPage":85},{"id":"DOH2565-22100","code":"22100","parentId":"DOH2565-22000","kind":"work","name":"งานฉาบผิวแอสฟัลต์","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-22200","code":"22200","parentId":"DOH2565-22000","kind":"work","name":"งานเสริมผิวแอสฟัลต์","units":["ตร.ม."],"page":12,"appendixPage":85},{"id":"DOH2565-22300","code":"22300","parentId":"DOH2565-22000","kind":"work","name":"งานปรับปรุงผิวทางแอสฟัลต์คอนกรีตเดิม นำกลับมาใช้ใหม่","units":["ตร.ม."],"page":12,"appendixPage":85},{"id":"DOH2565-22400","code":"22400","parentId":"DOH2565-22000","kind":"work","name":"งานเสริมผิวลูกรัง","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-22500","code":"22500","parentId":"DOH2565-22000","kind":"work","name":"งานเปลี่ยนวัสดุรอยต่อผิวคอนกรีต","units":["ม."],"page":12,"appendixPage":null},{"id":"DOH2565-22600","code":"22600","parentId":"DOH2565-22000","kind":"work","name":"งานตกแต่ง ปรับปรุง หรือซ่อมแซมผิวโครงสร้าง","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-23000","code":"23000","parentId":"DOH2565-20000","kind":"activity","name":"งานบำรุงพิเศษ","units":[],"page":12,"appendixPage":87},{"id":"DOH2565-23100","code":"23100","parentId":"DOH2565-23000","kind":"work","name":"งานปรับระดับผิวทาง","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-23200","code":"23200","parentId":"DOH2565-23000","kind":"work","name":"งานซ่อมทางผิวแอสฟัลต์","units":["ตร.ม."],"page":12,"appendixPage":87},{"id":"DOH2565-23300","code":"23300","parentId":"DOH2565-23000","kind":"work","name":"งานซ่อมทางผิวคอนกรีต","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-23400","code":"23400","parentId":"DOH2565-23000","kind":"work","name":"งานซ่อมลาดข้างทาง","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-24000","code":"24000","parentId":"DOH2565-20000","kind":"activity","name":"งานบูรณะ","units":[],"page":12,"appendixPage":null},{"id":"DOH2565-24100","code":"24100","parentId":"DOH2565-24000","kind":"work","name":"งานบูรณะทางผิวแอสฟัลต์","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-24200","code":"24200","parentId":"DOH2565-24000","kind":"work","name":"งานบูรณะทางผิวคอนกรีต","units":["ตร.ม."],"page":12,"appendixPage":null},{"id":"DOH2565-25000","code":"25000","parentId":"DOH2565-20000","kind":"activity","name":"งานปรับปรุง","units":[],"page":13,"appendixPage":87},{"id":"DOH2565-25100","code":"25100","parentId":"DOH2565-25000","kind":"work","name":"งานปรับปรุงผิวจราจร","units":["ตร.ม."],"page":13,"appendixPage":null},{"id":"DOH2565-25200","code":"25200","parentId":"DOH2565-25000","kind":"work","name":"งานขยายทางจราจร","units":["ตร.ม."],"page":13,"appendixPage":87},{"id":"DOH2565-25300","code":"25300","parentId":"DOH2565-25000","kind":"work","name":"งานปรับปรุงและซ่อมไหล่ทาง ทางเท้า ทางเชื่อม และเกาะแบ่งถนน","units":["ตร.ม."],"page":13,"appendixPage":87},{"id":"DOH2565-25400","code":"25400","parentId":"DOH2565-25000","kind":"work","name":"งานปรับปรุงด้านเรขาคณิตของทาง","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-25500","code":"25500","parentId":"DOH2565-25000","kind":"work","name":"งานปรับปรุงสะพานและท่อระบายน้ำ","units":["ม."],"page":13,"appendixPage":null},{"id":"DOH2565-25600","code":"25600","parentId":"DOH2565-25000","kind":"work","name":"งานก่อสร้างที่จอดรถประจำทางและที่พักผู้โดยสาร","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-25700","code":"25700","parentId":"DOH2565-25000","kind":"work","name":"งานปลูกต้นไม้และปรับปรุงภูมิทัศน์","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-25800","code":"25800","parentId":"DOH2565-25000","kind":"work","name":"งานภูมิทัศน์และสถาปัตยกรรมทางหลวง","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-25900","code":"25900","parentId":"DOH2565-25000","kind":"work","name":"งานปรับปรุงทางหลวงเพื่อส่งเสริมคุณภาพชีวิตขั้นพื้นฐาน","units":["ตร.ม."],"page":13,"appendixPage":88},{"id":"DOH2565-26000","code":"26000","parentId":"DOH2565-20000","kind":"activity","name":"งานแก้ไขและป้องกัน","units":[],"page":13,"appendixPage":null},{"id":"DOH2565-26100","code":"26100","parentId":"DOH2565-26000","kind":"work","name":"งานก่อสร้างทางระบายน้ำถาวร","units":["ม.","ตร.ม."],"page":13,"appendixPage":null},{"id":"DOH2565-26200","code":"26200","parentId":"DOH2565-26000","kind":"work","name":"งานแก้ไขและป้องกันน้ำกัดเซาะ","units":["ตร.ม."],"page":13,"appendixPage":null},{"id":"DOH2565-26300","code":"26300","parentId":"DOH2565-26000","kind":"work","name":"งานแก้ไขและป้องกันน้ำท่วมทาง","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-26400","code":"26400","parentId":"DOH2565-26000","kind":"work","name":"งานก่อสร้างกำแพงกันดิน","units":["ม."],"page":13,"appendixPage":null},{"id":"DOH2565-26500","code":"26500","parentId":"DOH2565-26000","kind":"work","name":"งานระบายน้ำข้างทางและใต้ผิวทาง","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-27000","code":"27000","parentId":"DOH2565-20000","kind":"activity","name":"งานซ่อมแซมทางหลวงและทรัพย์สินของทางราชการที่ได้รับผลกระทบจากภัยพิบัติ","units":[],"page":13,"appendixPage":null},{"id":"DOH2565-27100","code":"27100","parentId":"DOH2565-27000","kind":"work","name":"กิจกรรมแก้ไขปัญหาการสัญจรเร่งด่วน","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-27200","code":"27200","parentId":"DOH2565-27000","kind":"work","name":"งานฟื้นฟูทางหลวง","units":["แห่ง"],"page":13,"appendixPage":null},{"id":"DOH2565-28000","code":"28000","parentId":"DOH2565-20000","kind":"activity","name":"โครงการบำรุงรักษาทางหลวง","units":[],"page":14,"appendixPage":88},{"id":"DOH2565-28100","code":"28100","parentId":"DOH2565-28000","kind":"work","name":"กิจกรรมบูรณะโครงข่ายทางหลวงเชื่อมโยงระหว่างภาค","units":["กม."],"page":14,"appendixPage":null},{"id":"DOH2565-28200","code":"28200","parentId":"DOH2565-28000","kind":"work","name":"กิจกรรมก่อสร้างจุดพักรถเพื่อยกมาตรฐานงานทาง","units":["แห่ง"],"page":14,"appendixPage":null},{"id":"DOH2565-28300","code":"28300","parentId":"DOH2565-28000","kind":"work","name":"กิจกรรมแก้ปัญหาการระบายน้ำที่ส่งผลกระทบกับการจราจรบนโครงข่ายทางหลวง","units":["แห่ง"],"page":14,"appendixPage":88},{"id":"DOH2565-29000","code":"29000","parentId":"DOH2565-20000","kind":"activity","name":"กิจกรรมบำรุงรักษาสะพานและโครงสร้างประกอบ","units":[],"page":14,"appendixPage":89},{"id":"DOH2565-29100","code":"29100","parentId":"DOH2565-29000","kind":"work","name":"งานซ่อมสะพาน","units":["แห่ง"],"page":14,"appendixPage":89},{"id":"DOH2565-29200","code":"29200","parentId":"DOH2565-29000","kind":"work","name":"งานซ่อมสะพานลอยคนเดินข้าม/จักรยานยนต์","units":["แห่ง"],"page":14,"appendixPage":89},{"id":"DOH2565-30000","code":"30000","parentId":"","kind":"project","name":"งานอำนวยความปลอดภัย","units":[],"page":15,"appendixPage":null},{"id":"DOH2565-31000","code":"31000","parentId":"DOH2565-30000","kind":"activity","name":"งานอำนวยความปลอดภัยเพื่อป้องกันและแก้ไขอุบัติเหตุทางถนน","units":[],"page":15,"appendixPage":null},{"id":"DOH2565-31100","code":"31100","parentId":"DOH2565-31000","kind":"work","name":"งานเครื่องหมายจราจรบนผิวทาง","units":["ตร.ม."],"page":15,"appendixPage":null},{"id":"DOH2565-31200","code":"31200","parentId":"DOH2565-31000","kind":"group","name":"งานป้ายจราจร","units":["ตร.ม."],"page":15,"appendixPage":null},{"id":"DOH2565-31210","code":"31210","parentId":"DOH2565-31200","kind":"work","name":"งานป้ายข้างทาง","units":["ตร.ม."],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31200"},{"id":"DOH2565-31220","code":"31220","parentId":"DOH2565-31200","kind":"work","name":"งานป้ายแขวนสูง","units":["ตร.ม."],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31200"},{"id":"DOH2565-31290","code":"31290","parentId":"DOH2565-31200","kind":"work","name":"งานป้ายพิเศษ","units":["ตร.ม."],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31200"},{"id":"DOH2565-31300","code":"31300","parentId":"DOH2565-31000","kind":"group","name":"งานเครื่องหมายนำทาง","units":["อัน"],"page":15,"appendixPage":null},{"id":"DOH2565-31310","code":"31310","parentId":"DOH2565-31300","kind":"work","name":"งานหมุดสะท้อนแสง","units":["อัน"],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31300"},{"id":"DOH2565-31320","code":"31320","parentId":"DOH2565-31300","kind":"work","name":"งานหมุดแก้วสะท้อนแสงรอบตัว 360 องศา","units":["อัน"],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31300"},{"id":"DOH2565-31390","code":"31390","parentId":"DOH2565-31300","kind":"work","name":"งานเครื่องหมายนำทางอื่น","units":["อัน"],"page":15,"appendixPage":null,"unitSourceId":"DOH2565-31300"},{"id":"DOH2565-31400","code":"31400","parentId":"DOH2565-31000","kind":"group","name":"งานไฟฟ้าแสงสว่างและไฟสัญญาณจราจร","units":[],"page":16,"appendixPage":null},{"id":"DOH2565-31410","code":"31410","parentId":"DOH2565-31400","kind":"group","name":"งานไฟฟ้าแสงสว่าง","units":["ต้น"],"page":16,"appendixPage":null},{"id":"DOH2565-31411","code":"31411","parentId":"DOH2565-31410","kind":"work","name":"งานติดตั้งไฟฟ้าแสงสว่าง","units":["ต้น"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31410"},{"id":"DOH2565-31412","code":"31412","parentId":"DOH2565-31410","kind":"work","name":"งานติดตั้งไฟฟ้าแสงสว่าง เสาสูง","units":["ต้น"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31410"},{"id":"DOH2565-31413","code":"31413","parentId":"DOH2565-31410","kind":"work","name":"งานติดตั้งไฟฟ้าแสงสว่าง LED","units":["ต้น"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31410"},{"id":"DOH2565-31420","code":"31420","parentId":"DOH2565-31400","kind":"group","name":"งานไฟสัญญาณจราจร","units":["แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-31421","code":"31421","parentId":"DOH2565-31420","kind":"work","name":"งานไฟสัญญาณจราจร ระบบกำหนดเวลาคงที่","units":["แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31420"},{"id":"DOH2565-31422","code":"31422","parentId":"DOH2565-31420","kind":"work","name":"งานไฟสัญญาณจราจร ระบบตามปริมาณจราจร","units":["แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31420"},{"id":"DOH2565-31430","code":"31430","parentId":"DOH2565-31400","kind":"group","name":"งานซ่อมไฟฟ้าแสงสว่างและไฟสัญญาณจราจร","units":["ต้น","แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-31431","code":"31431","parentId":"DOH2565-31430","kind":"work","name":"งานซ่อมไฟฟ้าแสงสว่าง","units":["ต้น","แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31430"},{"id":"DOH2565-31432","code":"31432","parentId":"DOH2565-31430","kind":"work","name":"งานซ่อมไฟฟ้าแสงสว่าง เสาสูง","units":["ต้น","แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31430"},{"id":"DOH2565-31433","code":"31433","parentId":"DOH2565-31430","kind":"work","name":"งานซ่อมไฟฟ้าแสงสว่าง LED","units":["ต้น","แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31430"},{"id":"DOH2565-31434","code":"31434","parentId":"DOH2565-31430","kind":"work","name":"งานซ่อมไฟสัญญาณจราจร ระบบกำหนดเวลาคงที่ หรือ ระบบตามปริมาณจราจร","units":["ต้น","แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31430"},{"id":"DOH2565-31435","code":"31435","parentId":"DOH2565-31430","kind":"work","name":"งานซ่อมไฟสัญญาณจราจร ระบบควบคุมการจราจรแบบปรับได้","units":["ต้น","แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31430"},{"id":"DOH2565-31500","code":"31500","parentId":"DOH2565-31000","kind":"group","name":"งานราวกันอันตราย","units":["ม."],"page":16,"appendixPage":90},{"id":"DOH2565-31510","code":"31510","parentId":"DOH2565-31500","kind":"work","name":"งานราวกันอันตราย","units":["ม."],"page":16,"appendixPage":90,"unitSourceId":"DOH2565-31500"},{"id":"DOH2565-31520","code":"31520","parentId":"DOH2565-31500","kind":"work","name":"งานกำแพงคอนกรีต","units":["ม."],"page":16,"appendixPage":90,"unitSourceId":"DOH2565-31500"},{"id":"DOH2565-31590","code":"31590","parentId":"DOH2565-31500","kind":"work","name":"งานราวกันอันตรายอื่น","units":["ม."],"page":16,"appendixPage":90,"unitSourceId":"DOH2565-31500"},{"id":"DOH2565-31600","code":"31600","parentId":"DOH2565-31000","kind":"work","name":"งานทางจักรยานและจักรยานยนต์","units":["แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-31700","code":"31700","parentId":"DOH2565-31000","kind":"group","name":"งานสะพานลอยคนเดินข้ามหรือทางลอด","units":["แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-31710","code":"31710","parentId":"DOH2565-31700","kind":"work","name":"งานก่อสร้างสะพานลอยคนเดินข้ามหรือทางลอด","units":["แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31700"},{"id":"DOH2565-31720","code":"31720","parentId":"DOH2565-31700","kind":"work","name":"งานปรับปรุงหลังคาและส่วนประกอบของสะพานลอย","units":["แห่ง"],"page":16,"appendixPage":null,"unitSourceId":"DOH2565-31700"},{"id":"DOH2565-31800","code":"31800","parentId":"DOH2565-31000","kind":"work","name":"งานปรับปรุงทางหลวง","units":["แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-31900","code":"31900","parentId":"DOH2565-31000","kind":"work","name":"งานปรับปรุงจุดตัดทางรถไฟ","units":["แห่ง"],"page":16,"appendixPage":null},{"id":"DOH2565-32000","code":"32000","parentId":"DOH2565-30000","kind":"activity","name":"งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง","units":["แห่ง"],"page":17,"appendixPage":null},{"id":"DOH2565-32010","code":"32010","parentId":"DOH2565-32000","kind":"work","name":"งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง โดยติดตั้งอุปกรณ์อำนวยความปลอดภัย","units":["แห่ง"],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-32000"},{"id":"DOH2565-32020","code":"32020","parentId":"DOH2565-32000","kind":"work","name":"งานปรับปรุงจุดเสี่ยงและบริเวณอันตรายบนทางหลวง โดยปรับปรุงกายภาพ","units":["แห่ง"],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-32000"},{"id":"DOH2565-33000","code":"33000","parentId":"DOH2565-30000","kind":"activity","name":"โครงการอำนวยความปลอดภัยตามแผนพัฒนางานอำนวยความปลอดภัย","units":[],"page":17,"appendixPage":null},{"id":"DOH2565-33100","code":"33100","parentId":"DOH2565-33000","kind":"group","name":"กิจกรรมยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่","units":["แห่ง"],"page":17,"appendixPage":null},{"id":"DOH2565-33110","code":"33110","parentId":"DOH2565-33100","kind":"work","name":"งานยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่ โดยปรับปรุงโครงสร้างทาง","units":["แห่ง"],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33100"},{"id":"DOH2565-33120","code":"33120","parentId":"DOH2565-33100","kind":"work","name":"งานยกระดับความปลอดภัยบริเวณทางแยกขนาดใหญ่ โดยปรับปรุงไฟสัญญาณจราจร ระบบควบคุมการจราจรแบบปรับได้","units":["แห่ง"],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33100"},{"id":"DOH2565-33200","code":"33200","parentId":"DOH2565-33000","kind":"group","name":"กิจกรรมเพิ่มประสิทธิภาพป้ายและเครื่องหมายจราจรบนทางหลวงอาเซียน","units":["ตร.ม."],"page":17,"appendixPage":null},{"id":"DOH2565-33210","code":"33210","parentId":"DOH2565-33200","kind":"work","name":"งานป้ายข้างทางบนทางหลวงอาเซียน","units":["ตร.ม."],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33200"},{"id":"DOH2565-33220","code":"33220","parentId":"DOH2565-33200","kind":"work","name":"งานป้ายแขวนสูงบนทางหลวงอาเซียน","units":["ตร.ม."],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33200"},{"id":"DOH2565-33230","code":"33230","parentId":"DOH2565-33200","kind":"work","name":"งานติดตั้งอุปกรณ์อำนวยความปลอดภัยบนทางหลวงอาเซียน","units":["ตร.ม."],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33200"},{"id":"DOH2565-33290","code":"33290","parentId":"DOH2565-33200","kind":"work","name":"งานป้ายพิเศษบนทางหลวงอาเซียน","units":["ตร.ม."],"page":17,"appendixPage":null,"unitSourceId":"DOH2565-33200"},{"id":"DOH2565-33300","code":"33300","parentId":"DOH2565-33000","kind":"work","name":"กิจกรรมยกระดับมาตรฐานการป้องกันอันตรายข้างทางทางหลวง","units":["ม."],"page":17,"appendixPage":null},{"id":"DOH2565-33400","code":"33400","parentId":"DOH2565-33000","kind":"work","name":"กิจกรรมปรับปรุงการแบ่งทิศทางการจราจรเพื่อความปลอดภัย","units":["แห่ง"],"page":17,"appendixPage":null},{"id":"DOH2565-33500","code":"33500","parentId":"DOH2565-33000","kind":"group","name":"กิจกรรมปรับปรุงความปลอดภัยบริเวณหน้าโรงเรียน","units":["แห่ง"],"page":18,"appendixPage":null},{"id":"DOH2565-33510","code":"33510","parentId":"DOH2565-33500","kind":"work","name":"งานปรับปรุงความปลอดภัยบริเวณหน้าโรงเรียน โดยติดตั้งอุปกรณ์อำนวยความปลอดภัย","units":["แห่ง"],"page":18,"appendixPage":null,"unitSourceId":"DOH2565-33500"},{"id":"DOH2565-33520","code":"33520","parentId":"DOH2565-33500","kind":"work","name":"งานปรับปรุงความปลอดภัยบริเวณหน้าโรงเรียน โดยปรับปรุงกายภาพ","units":["แห่ง"],"page":18,"appendixPage":null,"unitSourceId":"DOH2565-33500"},{"id":"DOH2565-33530","code":"33530","parentId":"DOH2565-33500","kind":"work","name":"งานก่อสร้างสะพานลอย/ทางลอด หลังคาและส่วนประกอบสะพานลอย","units":["แห่ง"],"page":18,"appendixPage":null,"unitSourceId":"DOH2565-33500"},{"id":"DOH2565-33700","code":"33700","parentId":"DOH2565-33000","kind":"work","name":"กิจกรรมยกระดับความปลอดภัยจุดกลับรถในระดับเดียวกัน","units":["แห่ง"],"page":18,"appendixPage":null},{"id":"DOH2565-33800","code":"33800","parentId":"DOH2565-33000","kind":"group","name":"กิจกรรมปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย","units":["แห่ง"],"page":18,"appendixPage":null},{"id":"DOH2565-33810","code":"33810","parentId":"DOH2565-33800","kind":"work","name":"งานปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย โดยติดตั้งอุปกรณ์อำนวยความปลอดภัย","units":["แห่ง"],"page":18,"appendixPage":null,"unitSourceId":"DOH2565-33800"},{"id":"DOH2565-33820","code":"33820","parentId":"DOH2565-33800","kind":"work","name":"งานปรับปรุงความปลอดภัยบริเวณทางแยกอันตราย โดยปรับปรุงกายภาพ","units":["แห่ง"],"page":18,"appendixPage":null,"unitSourceId":"DOH2565-33800"}]});
const workCatalogIndexes=new WeakMap();
function workCatalogIndex(source){let index=workCatalogIndexes.get(source);if(!index){const byId=new Map(source.nodes.map(n=>[n.id,n])),byCode=new Map();for(const n of source.nodes)if(!byCode.has(n.code))byCode.set(n.code,n);index={byId,byCode};workCatalogIndexes.set(source,index);}return index;}
export function workCodePath(code,source=DOH_WORK_CATALOG){const {byId,byCode}=workCatalogIndex(source),node=byCode.get(String(code||'').trim()),ancestors=[],seen=new Set();for(let n=node;n&&!seen.has(n.id);n=byId.get(n.parentId)){seen.add(n.id);ancestors.unshift(n);}return {node:node||null,ancestors,project:ancestors.find(n=>n.kind==='project')||null,activity:ancestors.find(n=>n.kind==='activity')||null};}
export function depreciationWorkCode(code,source=DOH_WORK_CATALOG){const key=String(code||'').trim();if(depreciationSourceRule(key))return key;const {ancestors}=workCodePath(key,source);for(const parent of ancestors.slice(0,-1).reverse())if(depreciationSourceRule(parent.code))return parent.code;return key;}
export function workCodeBudgetLinks(s){const links=new Map((s.settings?.workCodeBudgetLinks||[]).filter(x=>s.budgetAccounts?.some(b=>b.id===x.budgetAccountId)).map(x=>[x.code+'|'+x.budgetAccountId,x]));for(const r of s.contractRegistry||[]){const code=String(r.workCode||s.workCodes?.find(c=>c.id===r.workCodeId)?.name||'').trim(),account=s.budgetAccounts?.find(b=>b.id===r.budgetAccountId)||s.budgetAccounts?.find(b=>b.name===r.budgetAccount),path=workCodePath(code);if(account&&path.node){const key=code+'|'+account.id;if(!links.has(key))links.set(key,{code,budgetAccountId:account.id,source:'registry',projectId:path.project?.id||'',activityId:path.activity?.id||''});}}return [...links.values()].sort((a,b)=>(a.budgetAccountId+'|'+a.code).localeCompare(b.budgetAccountId+'|'+b.code));}
export function workCodeOptions(s,{budgetAccountId='',projectId='',activityId=''}={}){const source=s.settings?.workCodeCatalog||DOH_WORK_CATALOG,allowed=budgetAccountId?new Set(workCodeBudgetLinks(s).filter(x=>x.budgetAccountId===budgetAccountId).map(x=>x.code)):null;return source.nodes.filter(n=>n.kind!=='project'&&!n.id.endsWith('-admin')&&(!allowed||allowed.has(n.code))).filter(n=>{const p=workCodePath(n.code,source);return (!projectId||p.project?.id===projectId)&&(!activityId||p.activity?.id===activityId);});}
export function validateWorkCodeCatalog(s){
 const source=s?.settings?.workCodeCatalog;if(!source)return;const text=(v,max=500)=>typeof v==='string'&&v.length<=max;if(!text(source.version,80)||!/^([a-f0-9]{64})$/.test(source.sourceSha256||'')||!Array.isArray(source.nodes)||source.nodes.length>2000)throw Error('ข้อมูลหมวดรหัสงานไม่ถูกต้อง กรุณาใช้ไฟล์อ้างอิงฉบับสมบูรณ์');const ids=new Set();for(const n of source.nodes){if(!text(n.id,100)||!n.id||ids.has(n.id)||!/^\d{5}$/.test(n.code)||!text(n.name)||!['project','activity','group','work'].includes(n.kind)||!text(n.parentId,100)||!Array.isArray(n.units)||n.units.length>20||n.units.some(u=>!text(u,80))||!Number.isInteger(n.page)||n.page<1)throw Error('รายการหมวดรหัสงานไม่ถูกต้อง: '+String(n.id));ids.add(n.id);}const byId=new Map(source.nodes.map(n=>[n.id,n]));for(const n of source.nodes){const seen=new Set();for(let node=n;node;node=byId.get(node.parentId)){if(seen.has(node.id))throw Error('หมวดรหัสงานมีความสัมพันธ์วนซ้ำ');seen.add(node.id);if(node.parentId&&!ids.has(node.parentId))throw Error('ไม่พบหมวดรหัสงานแม่: '+node.parentId);}}for(const link of s.settings.workCodeBudgetLinks||[])if(!byId.has('DOH2565-'+link.code)||!s.budgetAccounts?.some(b=>b.id===link.budgetAccountId)||!['registry','manual'].includes(link.source))throw Error('ความสัมพันธ์บัญชีงบประมาณกับรหัสงานไม่ถูกต้อง');
}
export function applyWorkCodeCatalog(input){
 const next=clone(input);next.settings||={};next.workCodes||=[];next.workNames||=[];
 if(canonicalData(next.settings.workCodeCatalog)!==canonicalData(DOH_WORK_CATALOG))next.settings.workCodeCatalog=clone(DOH_WORK_CATALOG);
 const codes=new Map(next.workCodes.map(c=>[String(c.name).trim(),c]));
 for(const node of DOH_WORK_CATALOG.nodes){if(node.id.endsWith('-admin'))continue;let code=codes.get(node.code);if(!code){code={id:'DOH-WC-'+node.code,name:node.code};next.workCodes.push(code);codes.set(node.code,code);}const p301Code=depreciationWorkCode(node.code),values={...(depreciationSourceRule(p301Code)||{}),catalogNodeId:node.id,officialName:node.name,parentCode:workCatalogIndex(DOH_WORK_CATALOG).byId.get(node.parentId)?.code||'',units:node.units,p301Code,catalogVersion:DOH_WORK_CATALOG.version};for(const [key,value]of Object.entries(values))if(canonicalData(code[key])!==canonicalData(value))code[key]=clone(value);if(!next.workNames.some(w=>w.codeIds?.includes(code.id))){const same=next.workNames.find(w=>w.name===node.name);if(same)same.codeIds=[...new Set([...(same.codeIds||[]),code.id])];else next.workNames.push({id:'DOH-WN-'+node.code,name:node.name,codeIds:[code.id],typeId:''});}}
 const links=workCodeBudgetLinks(next);if(canonicalData(links)!==canonicalData(next.settings.workCodeBudgetLinks||[]))next.settings.workCodeBudgetLinks=links;assignMasterCodes(next);return next;
}

function legacyP301WorkRule(code){
 const key=String(code||'').trim(),asset=(feature,category,years,rate,label)=>({feature,assetCategory:category,usefulLifeYears:years,rate,...(label?{label}:{})}),road=[asset('ลาดยาง','ถนน',7,14.29),asset('คอนกรีต','ถนน',20,5)];
 let variants=[];
 if(/^(11100|11200|11300|11600|12100|12200|12300|13000|23100|24100|32100|32300)$/.test(key))variants=road;
 else if(['11400','12400','14110'].includes(key))variants=[asset('-','สะพาน',15,6.67)];
 else if(['20510','20520'].includes(key))variants=[asset('อาคารหลัก','สิ่งก่อสร้าง',40,2.5),asset('สิ่งก่อสร้างประกอบ','สิ่งก่อสร้าง',15,6.67)];
 else if(['20530','20540'].includes(key))variants=[asset('ปรับปรุงอาคารหลัก','สิ่งก่อสร้าง',10,10),asset('ปรับปรุงสิ่งก่อสร้างประกอบ','สิ่งก่อสร้าง',5,20),{feature:'ซ่อมแซม (รับรู้เป็นค่าใช้จ่าย)',recognitionType:'expense',usefulLifeYears:0,rate:0}];
 else if(/^(21[1-9]00|22[0-6]00)$/.test(key))return {recognitionType:'expense',assetCategory:'',glAccount:'',usefulLifeYears:0,depreciationRate:0,defaultFeature:'-',variants:[]};
 else if(['31410','31420','31500','31510','31200','31310','31320'].includes(key)){const signal=['31310','31320'].includes(key);variants=[asset('-','สินทรัพย์โครงสร้างพื้นฐานอื่น',signal?8:10,signal?12.5:10,'ติดตั้งใหม่'),asset('-','สินทรัพย์โครงสร้างพื้นฐานอื่น',signal?3:5,signal?33.33:20,'ปรับปรุง/ซ่อมแซม')];}
 const first=variants[0];return {recognitionType:'asset',assetCategory:first?.assetCategory||'',glAccount:first?.assetCategory==='ถนน'?'1208010101':first?.assetCategory==='สินทรัพย์โครงสร้างพื้นฐานอื่น'?'1208050101':'',usefulLifeYears:first?.usefulLifeYears||0,depreciationRate:first?.rate||0,defaultFeature:first?.feature||'-',variants};
}
function p301ISO(value,label){const text=String(value||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(text)||Number.isNaN(Date.parse(text+'T00:00:00Z'))||new Date(text+'T00:00:00Z').toISOString().slice(0,10)!==text)throw Error('กรุณาระบุ'+label+'ให้ถูกต้อง');return text;}
export function validateP301Overrides(value){
 if(value===undefined)return;if(!value||typeof value!=='object'||Array.isArray(value))throw Error('ข้อมูลตั้งค่า พ.3-01 ต้องเป็นออบเจ็กต์');
 const numeric={unitCount:[0.001,1e9],usefulLifeYears:[0,100],depreciationRate:[0,100]},allowed=new Set(['recognitionOverride','assetCategory','featureLabel','modelSpec','fundType','procurementMethod','partyRole','acquisitionDate','unitCount','unitLabel','subQuantityText','customDescription','usefulLifeYears','depreciationRate','preparedBy','preparedPosition','approvedBy','approvedPosition','note','confirmed','dayCountMethod','workCodeOverride']);
 for(const [key,item]of Object.entries(value)){if(!allowed.has(key))throw Error('ฟิลด์ พ.3-01 ไม่รองรับ: '+key);if(key==='confirmed'){if(typeof item!=='boolean')throw Error('สถานะยืนยัน พ.3-01 ไม่ถูกต้อง');}else if(numeric[key]){const [min,max]=numeric[key];if(typeof item!=='number'||!Number.isFinite(item)||item<min||item>max||key==='usefulLifeYears'&&!Number.isInteger(item))throw Error('ค่า พ.3-01 ไม่ถูกต้อง: '+key);}else if(typeof item!=='string'||item.length>8000)throw Error('ข้อความ พ.3-01 ไม่ถูกต้อง: '+key);}
 if(value.workCodeOverride!==undefined&&value.workCodeOverride!==''&&!p301ProvinceCode(value.workCodeOverride,workCodePath))throw Error('รหัสงาน พ.3-01 ไม่อยู่ในบัญชีรหัสงานกรมทางหลวง');if(value.dayCountMethod&&!['actual','365','366'].includes(value.dayCountMethod))throw Error('วิธีนับวันต้องเป็นวันจริง 365 หรือ 366');if(value.acquisitionDate)p301ISO(value.acquisitionDate,'วันที่เริ่มคิดค่าเสื่อม');if(value.recognitionOverride&&!['asset','expense'].includes(value.recognitionOverride))throw Error('ประเภทการรับรู้สินทรัพย์ไม่ถูกต้อง');if(value.assetCategory&&!P301_CATEGORIES.includes(value.assetCategory))throw Error('ประเภทสินทรัพย์ไม่ถูกต้อง');if(value.fundType&&!P301_FUNDS.includes(value.fundType))throw Error('ประเภทเงินไม่ถูกต้อง');if(value.procurementMethod&&!P301_METHODS.includes(value.procurementMethod))throw Error('วิธีการได้มาไม่ถูกต้อง');if(value.partyRole&&!P301_PARTY_ROLES.some(x=>x.value===value.partyRole))throw Error('ประเภทผู้ให้สินทรัพย์ไม่ถูกต้อง');
}
export const P301_DAY_METHODS=Object.freeze([{value:'actual',label:'วันจริงในแต่ละปีงบประมาณ (365 / 366 วัน)'},{value:'365',label:'กำหนดปีละ 365 วัน'},{value:'366',label:'กำหนดปีละ 366 วัน'}]);
export function p301DayCountMethod(saved){return saved?.dayCountMethod||(saved&&Object.keys(saved).length?'365':'actual');}
export function calculateP301Schedule(input){
 const acquisitionDate=p301ISO(input.acquisitionDate,'วันที่เริ่มคิดค่าเสื่อม'),cost=Number(input.totalCost),life=Number(input.usefulLifeYears),rate=input.depreciationRate==null||input.depreciationRate===''?+(100/life).toFixed(2):Number(input.depreciationRate),method=String(input.dayCountMethod||'365');
 if(!['actual','365','366'].includes(method))throw Error('วิธีนับวันต้องเป็นวันจริง 365 หรือ 366');
 if(!Number.isFinite(cost)||cost<1||cost>1e12)throw Error('มูลค่าทรัพย์สินต้องตั้งแต่ 1 ถึง 1,000,000,000,000 บาท');
 if(!Number.isInteger(life)||life<1||life>100||!Number.isFinite(rate)||rate<=0||rate>100)throw Error('กรุณาระบุอายุใช้งาน 1–100 ปี และอัตราค่าเสื่อมมากกว่า 0 ถึง 100%');
 const count=Number(input.unitCount??1);if(!Number.isFinite(count)||count<=0)throw Error('จำนวนหน่วยต้องมากกว่า 0');
 const round=n=>Math.round((n+Number.EPSILON)*100)/100,days=(end,start)=>Math.round((Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000)+1,date=new Date(acquisitionDate+'T00:00:00Z'),firstYear=date.getUTCFullYear()+(date.getUTCMonth()>=9?1:0),firstFiscalYearEnd=firstYear+'-09-30',basis=fy=>method==='actual'?days(fy+'-09-30',(fy-1)+'-10-01'):Number(method),daysYear1=days(firstFiscalYearEnd,acquisitionDate),full=date.getUTCMonth()===9&&date.getUTCDate()===1||method==='365'&&daysYear1===365,limit=Math.round(cost*100)-100;
 let accumulated=0;const rows=[{kind:'acquisition',date:acquisitionDate,signedAt:input.signedAt||'',contractNo:input.contractNo||'',description:input.description||'',subQuantityText:input.subQuantityText||'',unitCount:count,unitLabel:input.unitLabel||'แห่ง',unitPrice:round(cost),totalCost:round(cost),usefulLifeYears:life,depreciationRate:rate,annualDepreciation:null,accumulatedDepreciation:null,netBookValue:null,note:input.note||''}];
 const append=(date,dayCount,requested,final=false,wholeYear=false,yearBasis=basis(Number(date.slice(0,4))))=>{const cents=final?limit-accumulated:Math.min(limit-accumulated,Math.max(0,Math.round(requested*100)));accumulated+=cents;rows.push({kind:'depreciation',date,days:dayCount,yearBasis,description:wholeYear?'คำนวณ 1 ปี':'คำนวณ '+dayCount+' วัน',annualDepreciation:cents/100,accumulatedDepreciation:accumulated/100,netBookValue:(Math.round(cost*100)-accumulated)/100,note:''});};
 if(full){for(let i=0;i<life;i++)append((firstYear+i)+'-09-30',basis(firstYear+i),round(cost*rate/100),i===life-1,true);}
 else{append(firstFiscalYearEnd,daysYear1,round(cost*rate/100*daysYear1/basis(firstYear)));for(let i=1;i<life;i++)append((firstYear+i)+'-09-30',basis(firstYear+i),round(cost*rate/100),false,true);const anniversary=new Date(date),endYear=date.getUTCFullYear()+life,month=date.getUTCMonth(),day=date.getUTCDate(),lastDay=new Date(Date.UTC(endYear,month+1,0)).getUTCDate();anniversary.setUTCFullYear(endYear,month,Math.min(day,lastDay));anniversary.setUTCDate(anniversary.getUTCDate()-1);const finalDate=anniversary.toISOString().slice(0,10),daysFinal=method==='actual'?days(finalDate,(firstYear+life-1)+'-10-01'):Number(method)-daysYear1;append(finalDate,daysFinal,0,true,false,basis(firstYear+life));}
 return {acquisitionDate,firstFiscalYearEnd,daysYear1,dayCountMethod:method,firstYearBasis:basis(firstYear),totalCost:round(cost),usefulLifeYears:life,depreciationRate:rate,rows};
}
export function p301Record(s,r){
 const defaults={...P301_DEFAULTS,...s.settings?.p301,...s.settings?.p301?.forms?.[r.funding||s.activeFunding||'DOH']},saved=r.p301||{},province=r.funding==='PROVINCE',manualCode=province?p301ProvinceCode(saved.workCodeOverride,workCodePath):'',registryMaster=s.workCodes?.find(x=>x.id===r.workCodeId)||s.workCodes?.find(x=>x.name===r.workCode),p301Code=depreciationWorkCode(province?manualCode:(r.workCode||s.workCodes?.find(x=>x.id===r.workCodeId)?.name)),master=province?null:registryMaster,rule={...p301WorkRule(p301Code),...master,...depreciationSourceRule(p301Code,saved.featureLabel??master?.defaultFeature??'-')},contractor=s.contractors?.find(x=>x.id===r.contractorId),recognitionType=saved.recognitionOverride||rule.recognitionType||'asset',dateSource='acceptanceDate',acquisitionDate=saved.acquisitionDate||r[dateSource]||'',hasCost=r.actualCost!==''&&r.actualCost!=null,totalCost=hasCost?Number(r.actualCost):Number(r.contractValue||0),route=(r.segments||[]).map(x=>['ทางหลวงหมายเลข '+(x.routeNumber||''),x.controlSection?'ตอนควบคุม '+x.controlSection:'',x.sectionName||'',x.kmStart?'กม. '+x.kmStart+(x.kmEnd?'–'+x.kmEnd:''):'',x.direction||'',x.routeNote||''].filter(Boolean).join(' ')).join('\n'),description=saved.customDescription||[r.title,route].filter(Boolean).join('\n'),sourceRule=depreciationSourceRule(p301Code,saved.featureLabel??rule.defaultFeature??'-'),life=province&&!manualCode?0:Number(sourceRule?.usefulLifeYears??saved.usefulLifeYears??rule.usefulLifeYears??0),rate=life?+(100/life).toFixed(2):0,status=recognitionType==='expense'?'exempt':acquisitionDate?'ready':'pending';
 const issues=[];if(recognitionType!=='expense'){if(province&&!manualCode)issues.push('กรุณาเลือกรหัสงานสำหรับ พ.3-01');if(!acquisitionDate)issues.push('ยังไม่มี'+(dateSource==='deliveryDate'?'วันส่งมอบงาน':'วันตรวจรับงาน'));if(!life||!rate||!(saved.assetCategory||rule.assetCategory))issues.push('กรุณาเลือกประเภทสินทรัพย์และอายุใช้งาน');if(!Number.isFinite(totalCost)||totalCost<1)issues.push('ยังไม่มียอดเบิกจ่ายรวมโครงการ');if(!hasCost)issues.push('กำลังใช้วงเงินสัญญาแทนยอดเบิกจ่าย กรุณาตรวจสอบก่อนยืนยัน');if(['20530','20540'].includes(String(province?manualCode:r.workCode))&&totalCost<50000)issues.push('งานปรับปรุงต่ำกว่า 50,000 บาท กรุณาตรวจสอบการรับรู้เป็นค่าใช้จ่าย');}
 return {...defaults,...saved,modelSpec:saved.modelSpec||'-',dayCountMethod:p301DayCountMethod(r.p301),id:r.id,contractNo:/^\s*(?:ป\s*\.?\s*น|PN)/i.test(r.contract||'')?'ปน.'+String(r.contract).replace(/^\s*(?:ป\s*\.?\s*น\s*\.?\s*|PN[ .-]*)/i,''):r.contract||'',signedAt:r.signedAt||'',description,subQuantityText:saved.subQuantityText??(r.quantity?[r.quantity,r.unit].filter(Boolean).join(' '):''),unitCount:saved.unitCount??1,unitLabel:saved.unitLabel||'แห่ง',totalCost,costSource:hasCost?'ยอดเบิกจ่ายรวมโครงการ':'วงเงินสัญญา (ยังไม่ยืนยัน)',contractorName:contractor?.name||r.contractorRaw||'',contractorAddress:contractor?.address||'',contractorPhone:contractor?.phone||'',workCode:province?manualCode:p301Code,depreciationCode:p301Code,registryWorkCode:r.workCode||registryMaster?.name||'',recognitionType,assetCategory:saved.assetCategory??rule.assetCategory??'',glAccount:rule.glAccount||'',featureLabel:saved.featureLabel??rule.defaultFeature??'-',variants:rule.variants||[],acquisitionDate,dateSource,usefulLifeYears:life,depreciationRate:rate,status,issues,confirmed:saved.confirmed===true};
}
export const P301_COLUMNS=['วัน\nเดือน\nปี','ที่เอกสาร','รายการ','จำนวน\nหน่วย','ราคาต่อ\nหน่วย/ชุด/\nกลุ่ม','มูลค่ารวม','อายุใช้\nงาน','อัตรา\nค่าเสื่อม\nราคา','ค่าเสื่อมราคา\nประจำปี','ค่าเสื่อมราคา\nสะสม','มูลค่าสุทธิ','หมายเหตุ'];
export const P301_DESCRIPTION_PADDING=18;
// Relative widths measured from the owner-supplied P.3-01 workbook (2026-10-28).
export const P301_LAYOUT_DEFAULTS=Object.freeze({widths:[107.97,143.95,319.93,116.93,71.99,111.96,60.97,71.96,107.97,106.96,96.98,96.98],fontSize:16,rowHeight:20,descriptionHeight:128,signatureGap:64,margin:35,maxRows:14});
const p301ShortDate=value=>new Date(p301ISO(value,'วันที่')+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'});
const p301Money=n=>n==null?'–':Number(n).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
export function p301LayoutConfig(value={}){const cfg={...P301_LAYOUT_DEFAULTS,...value,widths:[...(value.widths||P301_LAYOUT_DEFAULTS.widths)]};if(cfg.widths.length!==12||cfg.widths.some(x=>!Number.isFinite(+x)||+x<24||+x>1000))throw Error('กรุณาระบุความกว้าง 12 คอลัมน์ คอลัมน์ละ 24–1,000');for(const [key,min,max]of [['fontSize',10,20],['rowHeight',16,40],['descriptionHeight',80,300],['signatureGap',32,180],['margin',20,55],['maxRows',4,30]]){cfg[key]=Number(cfg[key]);if(!Number.isFinite(cfg[key])||cfg[key]<min||cfg[key]>max)throw Error('ค่ารูปแบบไม่ถูกต้อง: '+key);}cfg.widths=cfg.widths.map(Number);return cfg;}
const p301GlyphAdvances=Object.freeze({" ":0.216,"!":0.147,"\"":0.208,"#":0.403,"$":0.361,"%":0.585,"&":0.423,"'":0.12,"(":0.19,")":0.19,"*":0.285,"+":0.411,",":0.162,"-":0.216,".":0.162,"/":0.27,"0":0.362,"1":0.362,"2":0.362,"3":0.362,"4":0.362,"5":0.362,"6":0.362,"7":0.362,"8":0.362,"9":0.362,":":0.162,";":0.162,"<":0.411,"=":0.411,">":0.411,"?":0.283,"@":0.536,"A":0.4,"B":0.378,"C":0.406,"D":0.431,"E":0.351,"F":0.351,"G":0.425,"H":0.441,"I":0.147,"J":0.264,"K":0.376,"L":0.353,"M":0.548,"N":0.441,"O":0.486,"P":0.378,"Q":0.487,"R":0.379,"S":0.352,"T":0.379,"U":0.466,"V":0.39,"W":0.588,"X":0.418,"Y":0.366,"Z":0.424,"[":0.196,"\\":0.262,"]":0.196,"^":0.412,"_":0.352,"`":0.204,"a":0.344,"b":0.401,"c":0.331,"d":0.401,"e":0.374,"f":0.206,"g":0.311,"h":0.39,"i":0.143,"j":0.155,"k":0.316,"l":0.2,"m":0.601,"n":0.39,"o":0.398,"p":0.401,"q":0.401,"r":0.217,"s":0.282,"t":0.238,"u":0.39,"v":0.341,"w":0.507,"x":0.318,"y":0.337,"z":0.321,"{":0.208,"|":0.153,"}":0.208,"~":0.416,"฀":0.0,"ก":0.386,"ข":0.378,"ฃ":0.382,"ค":0.393,"ฅ":0.393,"ฆ":0.408,"ง":0.294,"จ":0.367,"ฉ":0.377,"ช":0.38,"ซ":0.384,"ฌ":0.519,"ญ":0.519,"ฎ":0.425,"ฏ":0.425,"ฐ":0.343,"ฑ":0.461,"ฒ":0.532,"ณ":0.543,"ด":0.391,"ต":0.391,"ถ":0.378,"ท":0.43,"ธ":0.335,"น":0.42,"บ":0.428,"ป":0.428,"ผ":0.381,"ฝ":0.381,"พ":0.447,"ฟ":0.447,"ภ":0.425,"ม":0.4,"ย":0.375,"ร":0.322,"ฤ":0.378,"ล":0.381,"ฦ":0.425,"ว":0.335,"ศ":0.393,"ษ":0.438,"ส":0.381,"ห":0.427,"ฬ":0.454,"อ":0.387,"ฮ":0.372,"ฯ":0.391,"ะ":0.357,"ั":0.0,"า":0.316,"ำ":0.316,"ิ":0.0,"ี":0.0,"ึ":0.0,"ื":0.0,"ุ":0.0,"ู":0.0,"ฺ":0.0,"฿":0.411,"เ":0.203,"แ":0.377,"โ":0.237,"ใ":0.242,"ไ":0.244,"ๅ":0.205,"ๆ":0.399,"็":0.0,"่":0.0,"้":0.0,"๊":0.0,"๋":0.0,"์":0.0,"ํ":0.0,"๎":0.0,"๏":0.45,"๐":0.449,"๑":0.449,"๒":0.449,"๓":0.449,"๔":0.449,"๕":0.449,"๖":0.449,"๗":0.449,"๘":0.449,"๙":0.449,"๚":0.522,"๛":0.697});
function p301TextMeasure(){if(typeof document==='undefined')return(text,size)=>[...String(text)].reduce((n,c)=>n+(p301GlyphAdvances[c]??.5)*size,0);const ctx=document.createElement('canvas').getContext('2d');return(text,size)=>{ctx.font=size+'px "TH SarabunPSK"';return ctx.measureText(String(text)).width;};}
function p301Wrap(text,width,size,measure){const rows=[];for(const paragraph of String(text??'').split('\n')){let line='';for(const {segment}of new Intl.Segmenter('th',{granularity:'word'}).segment(paragraph)){if(measure(line+segment,size)<=width){line+=segment;continue;}if(line){rows.push(line.trimEnd());line='';}if(measure(segment,size)<=width){line=segment;continue;}for(const c of segment){if(line&&measure(line+c,size)>width){rows.push(line);line='';}line+=c;}}rows.push(line.trimEnd());}return rows;}
function p301Text(page,text,x,y,size=16,align='left',bold=false,runs=null){page.commands.push({type:'text',text:String(text??''),x,y,size,align,bold,...(runs?{runs}:null)});}
function p301Line(page,x,y,x2,y2,dotted=false){page.commands.push({type:'line',x,y,x2,y2,dotted});}
function p301Fit(page,text,x,y,width,size,align,measure){let font=size;while(font>10&&measure(text,font)>width)font-=.5;if(measure(text,font)>width)throw Error('ข้อความยาวเกินคอลัมน์ กรุณาขยายคอลัมน์หรือลดขนาดตัวอักษร');p301Text(page,text,x,y,font,align);}
function p301PartyLabelRuns(record){const selected=record.partyRole||'contractor';return [{text:'ชื่อผู้ขาย',strike:selected!=='seller'},{text:'/'},{text:'ผู้รับจ้าง',strike:selected!=='contractor'},{text:'/'},{text:'ผู้บริจาค',strike:selected!=='donor'}];}
function p301MetadataFields(record,font,measure){return [
 [[0,.2205,38,'ประเภท',record.assetCategory],[.2205,.3308,25,'รหัส',record.workCode],[.3308,.624,82,'ลักษณะ/คุณสมบัติ',record.featureLabel||'-'],[.624,1,48,'รุ่น/แบบ',record.modelSpec||'-']],
 [[0,.4141,0,'สถานที่ตั้ง/หน่วยงานที่รับผิดชอบ',record.location||record.division],[.4141,1,0,'ชื่อผู้ขาย/ผู้รับจ้าง/ผู้บริจาค',record.contractorName]],
 [[0,.4141,25,'ที่อยู่',record.contractorAddress||''],[.4141,1,48,'โทรศัพท์',record.contractorPhone||'']]
].map(row=>row.map(([a,b,minWidth,label,value])=>[a,b,Math.max(minWidth,Math.ceil(measure(label,font))+8),label,value||'']));}
function p301Header(record,layout,measure){const page={width:1122.52,height:793.7,commands:[],layout,record},m=layout.margin,right=page.width-m,font=layout.fontSize,field=(label,value,x,y,w,labelWidth)=>{p301Text(page,label,x,y,font,'left',false,label==='ชื่อผู้ขาย/ผู้รับจ้าง/ผู้บริจาค'?p301PartyLabelRuns(record):null);const valueX=x+labelWidth,valueWidth=w-labelWidth,lines=p301Wrap(value,valueWidth-8,font,measure);for(let i=0;i<lines.length;i++)p301Text(page,lines[i],valueX+valueWidth/2,y+i*(font+1),font,'center');p301Line(page,valueX,y+2+(lines.length-1)*(font+1),x+w,y+2+(lines.length-1)*(font+1),true);return Math.max(19,lines.length*(font+1)+3);};
 p301Text(page,'ทะเบียนคุมทรัพย์สิน',page.width/2,49,18,'center',true);p301Text(page,'พ.3-01',right,70,16,'right');p301Text(page,'เริ่มใช้ ส.ค.2546',right,90,16,'right');p301Text(page,'ส่วนราชการ   '+(record.department||P301_DEFAULTS.department),right-230,109,font);p301Text(page,'หน่วยงาน      '+(record.division||P301_DEFAULTS.division),right-230,129,font);
 const width=right-m;let y=150;for(const row of p301MetadataFields(record,font,measure))y+=Math.max(...row.map(([a,b,labelWidth,label,value])=>field(label,value,m+width*a,y,width*(b-a),labelWidth)));
 const checks=(label,items,current,y)=>{p301Text(page,label,m,y,font);const start=m+125,step=(width-125)/items.length;items.forEach((item,i)=>{const x=start+i*step;page.commands.push({type:'check',x,y:y-12,size:13,checked:item===current});const text=item.includes('อิเล็กทรอนิกส์')?'วิธีอิเล็กทรอนิกส์':item;p301Fit(page,text,x+19,y,step-24,font,'left',measure);});};
 checks('ประเภทเงิน',P301_FUNDS,record.fundType||record.defaultFundType,y+1);checks('วิธีการได้มา',P301_METHODS,record.procurementMethod||record.defaultProcurementMethod,y+21);page.tableY=Math.max(246,y+38);return page;
}
function p301Signatures(page,y,measure){const r=page.record,font=page.layout.fontSize;for(const [x,name,position]of [[page.width*.67,r.preparedBy,r.preparedPosition],[page.width*.89,r.approvedBy,r.approvedPosition]]){p301Text(page,'(ลงชื่อ)........................................................',x,y,font,'center');p301Text(page,'('+(name||'')+')',x,y+20,font,'center');const lines=p301Wrap(position||'',220,font,measure);lines.forEach((line,i)=>p301Text(page,line,x,y+40+i*18,font,'center'));}}
function p301RowValues(row,record){if(row.kind==='acquisition')return[p301ShortDate(row.date),row.contractNo+(row.signedAt?'\nลงวันที่ '+new Date(row.signedAt+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):''),row.description,[row.unitCount,row.unitLabel,row.subQuantityText?'('+row.subQuantityText+')':''].filter(x=>x!==''&&x!=null).join('\n'),'-',row.totalCost,row.usefulLifeYears,row.depreciationRate,'-','-',row.totalCost,row.note??record.note??''];return[p301ShortDate(row.date),row.description,'','','','','','',row.annualDepreciation,row.accumulatedDepreciation,row.netBookValue,''];}
export function p301Document(record,config={},measure=p301TextMeasure()){
 const layout=p301LayoutConfig(config),schedule=calculateP301Schedule(record),width=1122.52-layout.margin*2,total=layout.widths.reduce((a,b)=>a+b,0),widths=layout.widths.map(x=>x/total*width),font=layout.fontSize,headerHeight=Math.max(62,font*3+12),remaining=[...schedule.rows.slice(1)],pages=[],header=p301Header(record,layout,measure),available=header.height-24-header.tableY-headerHeight-layout.rowHeight-(layout.signatureGap+64);let acquisitionFont=font,acquisitionHeight;
 const acquisitionSize=()=>Math.max(layout.descriptionHeight,...[2,3,11].map(i=>p301Wrap(String(p301RowValues(schedule.rows[0],record)[i]),widths[i]-(i===2?P301_DESCRIPTION_PADDING*2:14),acquisitionFont,measure).length*(acquisitionFont+3)+14));acquisitionHeight=acquisitionSize();while(acquisitionHeight>available&&acquisitionFont>10){acquisitionFont-=.5;acquisitionHeight=acquisitionSize();}const lineHeight=font+3,maxAcquisitionLines=Math.max(2,Math.floor((available-14)/(acquisitionFont+3))-1),descriptionLines=p301Wrap(record.description,widths[2]-P301_DESCRIPTION_PADDING*2,acquisitionFont,measure),noteLines=p301Wrap(record.note||'',widths[11]-14,acquisitionFont,measure),chunkCount=Math.max(1,Math.ceil(Math.max(descriptionLines.length,noteLines.length)/maxAcquisitionLines)),acquisitions=chunkCount===1?[schedule.rows[0]]:Array.from({length:chunkCount},(_,i)=>({...schedule.rows[0],description:(i?'รายการ (ต่อ)\n':'')+descriptionLines.slice(i*maxAcquisitionLines,(i+1)*maxAcquisitionLines).join('\n'),note:noteLines.slice(i*maxAcquisitionLines,(i+1)*maxAcquisitionLines).join('\n')}));if(chunkCount>1)acquisitionHeight=Math.max(layout.descriptionHeight,...acquisitions.map(a=>Math.max(...[a.description,a.note].map(t=>t.split('\n').length))*(acquisitionFont+3)+14));let acquisitionIndex=0;
 while(remaining.length||acquisitionIndex<acquisitions.length-1){const acquisition=acquisitions[acquisitionIndex],detailOnly=acquisitionIndex<acquisitions.length-1,page=p301Header(record,layout,measure),room=page.height-24-page.tableY-headerHeight-acquisitionHeight,capacity=Math.min(layout.maxRows,Math.floor(room/layout.rowHeight)),finalCapacity=Math.floor((room-layout.signatureGap-64)/layout.rowHeight);if(capacity<1||finalCapacity<1)throw Error('รูปแบบสูงเกินหน้า A4 กรุณาลดขนาดตัวอักษร ความสูงช่องรายการ หรือระยะขอบ');const last=!detailOnly&&remaining.length<=finalCapacity,take=detailOnly?0:last?remaining.length:Math.min(capacity,remaining.length-1),rows=remaining.splice(0,take),left=layout.margin,xs=[left];widths.forEach(w=>xs.push(xs.at(-1)+w));const top=page.tableY,bottom=top+headerHeight+acquisitionHeight+rows.length*layout.rowHeight;
 page.rows=rows;page.acquisition=acquisition;page.widths=widths;page.headerHeight=headerHeight;page.acquisitionHeight=acquisitionHeight;page.acquisitionFont=acquisitionFont;page.final=last;page.continuation=pages.length>0;
 for(const x of xs)p301Line(page,x,top,x,bottom);p301Line(page,left,top,xs.at(-1),top);p301Line(page,left,top+headerHeight,xs.at(-1),top+headerHeight);p301Line(page,left,bottom,xs.at(-1),bottom);
 P301_COLUMNS.forEach((label,i)=>{const lines=p301Wrap(label,widths[i]-6,font,measure);lines.forEach((text,j)=>p301Text(page,text,xs[i]+widths[i]/2,top+headerHeight/2-(lines.length-1)*lineHeight/2+font*.35+j*lineHeight,font,'center'));});
 const acq=p301RowValues(page.acquisition,record);acq.forEach((value,i)=>{const formatted=typeof value==='number'?([5,7,10].includes(i)?p301Money(value):String(value)):String(value),textFont=[2,3,11].includes(i)?acquisitionFont:font,lines=[2,3,11].includes(i)?p301Wrap(formatted,widths[i]-(i===2?P301_DESCRIPTION_PADDING*2:12),textFont,measure):formatted.split('\n');lines.forEach((text,j)=>{if(!text)return;const align=[2,11].includes(i)?'left':[5,8,9,10].includes(i)?'right':'center',x=align==='left'?xs[i]+(i===2?P301_DESCRIPTION_PADDING:6):align==='right'?xs[i+1]-4:xs[i]+widths[i]/2;p301Fit(page,text,x,top+headerHeight+textFont+3+j*(textFont+3),widths[i]-(i===2?P301_DESCRIPTION_PADDING*2:8),textFont,align,measure);});});
 rows.forEach((row,j)=>p301RowValues(row,record).forEach((value,i)=>{if(value==='')return;const text=typeof value==='number'?p301Money(value):String(value),align=[8,9,10].includes(i)?'right':'center',x=align==='right'?xs[i+1]-4:xs[i]+widths[i]/2;p301Fit(page,text,x,top+headerHeight+acquisitionHeight+j*layout.rowHeight+layout.rowHeight*.75,widths[i]-8,font,align,measure);}));
 if(last)p301Signatures(page,bottom+layout.signatureGap,measure);pages.push(page);if(detailOnly)acquisitionIndex++;
 }
 return {kind:'p301',record,layout,pages,schedule,acquisitionFont};
}
export function p301SVG(page){return `<svg xmlns="http://www.w3.org/2000/svg" width="${page.width}" height="${page.height}" viewBox="0 0 ${page.width} ${page.height}" role="img" aria-label="ทะเบียนคุมทรัพย์สิน ${esc(page.record.contractNo||'')}"><rect width="100%" height="100%" fill="white"/>${page.commands.map(c=>c.type==='text'?`<text x="${c.x}" y="${c.y}" font-family="TH SarabunPSK" font-size="${c.size}" ${c.bold?'font-weight="700"':''} text-anchor="${c.align==='right'?'end':c.align==='center'?'middle':'start'}" fill="black">${c.runs?c.runs.map(r=>`<tspan ${r.strike?'text-decoration="line-through"':''}>${esc(r.text)}</tspan>`).join(''):esc(c.text)}</text>`:c.type==='line'?`<line x1="${c.x}" y1="${c.y}" x2="${c.x2}" y2="${c.y2}" stroke="black" stroke-width=".7" ${c.dotted?'stroke-dasharray="1 1"':''}/>`:`<g><rect x="${c.x}" y="${c.y}" width="${c.size}" height="${c.size}" rx=".5" fill="${c.checked?'#888':'white'}" stroke="#777" stroke-width="1.5"/>${c.checked?`<path d="M${c.x+2} ${c.y+6}l3 3 6-6" fill="none" stroke="white" stroke-width="1.8"/>`:''}</g>`).join('')}</svg>`;}
export function p301ReportHTML(record,config={}){const doc=p301Document(record,config),accessible=`<table class="p301-accessible"><caption>ทะเบียนคุมทรัพย์สิน ${esc(record.contractNo)}</caption><thead><tr>${P301_COLUMNS.map(c=>'<th>'+esc(c.replace(/\n/g,' '))+'</th>').join('')}</tr></thead><tbody>${doc.schedule.rows.map(r=>'<tr>'+p301RowValues(r,record).map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table>`;return `<article class="p301-paper">${accessible}${doc.pages.map((page,i)=>`<section class="p301-page" data-page-number="${i+1}">${p301SVG(page)}</section>`).join('')}</article>`;}
export function p301StudioHTML(record,config={}){
 if(record.status==='ready'&&!record.issues?.length)return p301ReportHTML(record,config);
 const layout=p301LayoutConfig(config),measure=p301TextMeasure(),page=p301Header(record,layout,measure),W=page.width-2*layout.margin,total=layout.widths.reduce((a,b)=>a+b,0),widths=layout.widths.map(x=>x/total*W),xs=[layout.margin];widths.forEach(w=>xs.push(xs.at(-1)+w));const top=page.tableY,headerHeight=70,font=layout.fontSize,description=String(record.description||'').split('\n')[0],lines=p301Wrap(description,widths[2]-P301_DESCRIPTION_PADDING*2,font,measure),height=Math.max(128,lines.length*(font+3)+14),bottom=top+headerHeight+height;
 p301Text(page,'ตัวอย่างการจัดวาง · ข้อมูลยังไม่ครบสำหรับคำนวณค่าเสื่อม',page.width/2,25,14,'center');for(const x of xs)p301Line(page,x,top,x,bottom);for(const y of [top,top+headerHeight,bottom])p301Line(page,xs[0],y,xs.at(-1),y);P301_COLUMNS.forEach((text,i)=>p301Wrap(text,widths[i]-8,font,measure).forEach((line,j)=>p301Text(page,line,xs[i]+widths[i]/2,top+22+j*(font+3),font,'center')));const values=['–',record.contractNo||'–',description,String(record.unitCount||1)+' '+(record.unitLabel||'แห่ง'),'–','–',record.usefulLifeYears||'–',record.depreciationRate||'–','–','–','–',''];values.forEach((value,i)=>{const text=String(value),parts=i===2?p301Wrap(text,widths[i]-P301_DESCRIPTION_PADDING*2,font,measure):[text];parts.forEach((line,j)=>p301Fit(page,line,i===2?xs[i]+P301_DESCRIPTION_PADDING:xs[i]+widths[i]/2,top+headerHeight+font+3+j*(font+3),widths[i]-10,font,i===2?'left':'center',measure));});p301Signatures(page,bottom+layout.signatureGap,measure);return '<article class="p301-paper"><section class="p301-page">'+p301SVG(page)+'</section></article>';
}

export async function p301ImageBlobs(record,config={}){await document.fonts.load('16px "TH SarabunPSK"');return documentImageBlobs(p301Document(record,config));}
async function documentImageBlobs(doc){const result=[];for(const page of doc.pages){const scale=2,canvas=document.createElement('canvas');canvas.width=Math.ceil(page.width*scale);canvas.height=Math.ceil(page.height*scale);const ctx=canvas.getContext('2d');ctx.scale(scale,scale);ctx.fillStyle='white';ctx.fillRect(0,0,page.width,page.height);for(const c of page.commands){if(c.type==='text'){ctx.font=(c.bold?'700 ':'')+c.size+'px "TH SarabunPSK"';ctx.textAlign=c.align;ctx.fillStyle='black';ctx.fillText(c.text,c.x,c.y);if(c.runs){let x=c.x;for(const run of c.runs){const width=ctx.measureText(run.text).width;if(run.strike){ctx.strokeStyle='black';ctx.lineWidth=.8;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(x,c.y-c.size*.34);ctx.lineTo(x+width,c.y-c.size*.34);ctx.stroke();}x+=width;}}}else if(c.type==='line'){ctx.strokeStyle='black';ctx.lineWidth=.7;ctx.setLineDash(c.dotted?[1,1]:[]);ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(c.x2,c.y2);ctx.stroke();}else{ctx.setLineDash([]);ctx.fillStyle=c.checked?'#888':'white';ctx.fillRect(c.x,c.y,c.size,c.size);ctx.strokeStyle='#777';ctx.lineWidth=1.5;ctx.strokeRect(c.x,c.y,c.size,c.size);if(c.checked){ctx.strokeStyle='white';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(c.x+2,c.y+6);ctx.lineTo(c.x+5,c.y+9);ctx.lineTo(c.x+11,c.y+3);ctx.stroke();}}}const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('สร้างภาพไม่สำเร็จ กรุณาลดจำนวนหน้าหรือทดลองใหม่')),'image/png'));result.push(blob);}return result;}
export function p301XlsxBlob(records,config={}){
 const list=Array.isArray(records)?records:[records];if(!list.length)throw Error('ไม่มีรายการพร้อมส่งออก พ.3-01');const documents=list.map(r=>p301Document(r,config)),acquisitionFonts=[...new Set(documents.map(d=>d.acquisitionFont).filter(f=>f!==p301LayoutConfig(config).fontSize))],sheets=[],used=new Set(),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 for(const [recordIndex,record]of list.entries()){const doc=documents[recordIndex],customAcquisitionStyle=acquisitionFonts.includes(doc.acquisitionFont)?16+acquisitionFonts.indexOf(doc.acquisitionFont)*4:null,layout=doc.layout,m=layout.margin,W=1122.52-2*m,tableX=[0];doc.pages[0].widths.forEach(w=>tableX.push(tableX.at(-1)+w));const fields=p301MetadataFields(record,layout.fontSize,p301TextMeasure());const points=[0,W,...tableX];for(const row of fields)for(const [a,b,label]of row)points.push(a*W,a*W+label,b*W);const checkPoints=items=>{const start=125,step=(W-start)/items.length;points.push(start);for(let i=0;i<=items.length;i++)points.push(start+i*step);};checkPoints(P301_FUNDS);checkPoints(P301_METHODS);points.push(W*.5,W*.75,W*.57,W*.81);const xs=[...new Set(points.map(x=>Math.max(0,Math.min(W,+x.toFixed(2)))))].sort((a,b)=>a-b),column=x=>xs.reduce((best,v,i)=>Math.abs(v-x)<Math.abs(xs[best]-x)?i:best,0),merges=[],rows=[],breaks=[],drawings=[];let n=1;
 const spec=(left,right,value,style=0,runs=null)=>({left:column(left),right:column(right)-1,value:value??'',style,runs});
 const row=(specs=[],height=20)=>{const cells=Array.from({length:xs.length-1},()=>({value:'',style:0,runs:null}));for(const c of specs){if(c.right<c.left)continue;cells[c.left]={value:c.value,style:c.style,runs:c.runs};for(let i=c.left+1;i<=c.right;i++)cells[i].style=c.style;if(c.right>c.left)merges.push(`${colName(c.left)}${n}:${colName(c.right)}${n}`);}rows.push(`<row r="${n}" ht="${height*.75}" customHeight="1">${cells.map((c,i)=>`<c r="${colName(i)}${n}" s="${c.style}" ${typeof c.value==='number'?'':'t="inlineStr"'}>${typeof c.value==='number'?`<v>${c.value}</v>`:c.runs?`<is>${c.runs.map(run=>`<r><rPr><rFont val="TH SarabunPSK"/><sz val="${layout.fontSize*.75}"/>${run.strike?'<strike/>':''}</rPr><t xml:space="preserve">${esc(run.text)}</t></r>`).join('')}</is>`:`<is><t xml:space="preserve">${esc(c.value)}</t></is>`}</c>`).join('')}</row>`);n++;};
 const checkRow=(label,items,current)=>{const start=125,step=(W-start)/items.length;for(const [i,item]of items.entries()){const x=start+i*step,col=column(x);drawings.push({col,offset:Math.round((x-xs[col])*9525),row:n-1,checked:item===current});}row([spec(0,start,label,14),...items.map((x,i)=>spec(start+i*step,start+(i+1)*step,'     '+x,14))],20);};
 for(const page of doc.pages){row([],28);row([spec(0,W,'ทะเบียนคุมทรัพย์สิน',7)],26);row([spec(W*.75,W,'พ.3-01',15)],20);row([spec(W*.75,W,'เริ่มใช้ ส.ค.2546',15)],20);row([spec(W*.57,W,'ส่วนราชการ '+record.department,14)],20);row([spec(W*.57,W,'หน่วยงาน '+record.division,14)],20);
  let headerHeight=134;for(const values of fields){const h=Math.max(19,...values.map(([a,b,label,,value])=>p301Wrap(value||'',(b-a)*W-label-8,layout.fontSize,p301TextMeasure()).length*(layout.fontSize+1)+3));row(values.flatMap(([a,b,label,title,value])=>[spec(a*W,a*W+label,title,6,title==='ชื่อผู้ขาย/ผู้รับจ้าง/ผู้บริจาค'?p301PartyLabelRuns(record):null),spec(a*W+label,b*W,value,13)]),h);headerHeight+=h;}checkRow('ประเภทเงิน',P301_FUNDS,record.fundType||record.defaultFundType);checkRow('วิธีการได้มา',P301_METHODS,record.procurementMethod||record.defaultProcurementMethod);headerHeight+=40;row([],Math.max(4,page.tableY-headerHeight));
  row(P301_COLUMNS.map((x,i)=>spec(tableX[i],tableX[i+1],x,1)),page.headerHeight);row(p301RowValues(page.acquisition,record).map((v,i)=>spec(tableX[i],tableX[i+1],i===2?p301Wrap(String(v),page.widths[i]-P301_DESCRIPTION_PADDING*2,page.acquisitionFont,p301TextMeasure()).join('\n'):v,[5,7,10].includes(i)?(page.rows.length?3:4):i===2||i===11?(customAcquisitionStyle===null?(page.rows.length?2:8):customAcquisitionStyle+(page.rows.length?0:2)):i===3?(customAcquisitionStyle===null?(page.rows.length?11:12):customAcquisitionStyle+(page.rows.length?1:3)):(page.rows.length?11:12))),page.acquisitionHeight);
  for(const [j,item]of page.rows.entries())row(p301RowValues(item,record).map((v,i)=>spec(tableX[i],tableX[i+1],v,j===page.rows.length-1?([8,9,10].includes(i)?4:12):[8,9,10].includes(i)?3:11)),layout.rowHeight);
  if(page.final){row([],Math.max(0,layout.signatureGap-layout.fontSize));const signatures=[spec(W*.5,W*.75,'(ลงชื่อ)........................................................',5),spec(W*.75,W,'(ลงชื่อ)........................................................',5)];row(signatures,20);row([spec(W*.5,W*.75,'('+(record.preparedBy||'')+')',5),spec(W*.75,W,'('+(record.approvedBy||'')+')',5)],20);row([spec(W*.5,W*.75,record.preparedPosition||'',5),spec(W*.75,W,record.approvedPosition||'',5)],38);}else breaks.push(n-1);
 }
 let base=String(record.contractNo||'พ.3-01').replace(/[\\/*?:\[\]]/g,'-').slice(0,25),name=base,i=1;while(used.has(name))name=base+' ('+(i++)+')';used.add(name);const measure=p301TextMeasure(),digit=Math.max(...'0123456789'.split('').map(x=>measure(x,layout.fontSize))),widthUnits=pixels=>Math.max(.05,pixels/digit);sheets.push({name,drawings,body:xml+`<worksheet xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols>${xs.slice(0,-1).map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${widthUnits(xs[i+1]-x).toFixed(4)}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(x=>`<mergeCell ref="${x}"/>`).join('')}</mergeCells><pageMargins left="${m/96}" right="${m/96}" top="0" bottom="0" header="0" footer="0"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${breaks.length?`<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map(id=>`<brk id="${id}" max="16383" man="1"/>`).join('')}</rowBreaks>`:''}<drawing r:id="rId1"/></worksheet>`});
 }
 return p301WorkbookPackage(sheets,{...config,acquisitionFonts});
}

function p301CheckboxDrawing(boxes){const ns='http://schemas.openxmlformats.org/drawingml/2006/main',xdr='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';let id=0;const anchor=(box,geometry,fill,line)=>`<xdr:oneCellAnchor><xdr:from><xdr:col>${box.col}</xdr:col><xdr:colOff>${box.offset}</xdr:colOff><xdr:row>${box.row}</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from><xdr:ext cx="123825" cy="123825"/><xdr:sp><xdr:nvSpPr><xdr:cNvPr id="${++id}" name="ช่องเลือก ${id}"/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="123825" cy="123825"/></a:xfrm>${geometry}${fill}<a:ln w="14287" cap="rnd"><a:solidFill><a:srgbClr val="${line}"/></a:solidFill></a:ln></xdr:spPr></xdr:sp><xdr:clientData/></xdr:oneCellAnchor>`;return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="${xdr}" xmlns:a="${ns}">${boxes.map(box=>anchor(box,'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>','<a:solidFill><a:srgbClr val="'+(box.checked?'888888':'FFFFFF')+'"/></a:solidFill>','777777')+(box.checked?anchor(box,'<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="13" h="13" fill="none"><a:moveTo><a:pt x="2" y="6"/></a:moveTo><a:lnTo><a:pt x="5" y="9"/></a:lnTo><a:lnTo><a:pt x="11" y="3"/></a:lnTo></a:path></a:pathLst></a:custGeom>','<a:noFill/>','FFFFFF'):'')).join('')}</xdr:wsDr>`;}

function p301WorkbookPackage(sheets,config={}){const extraFonts=config.acquisitionFonts||[],xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const files={'[Content_Types].xml':xml+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}${sheets.flatMap((sheet,i)=>sheet.drawings?.length?[`<Override PartName="/xl/drawings/drawing${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`]:[]).join('')}</Types>`,'_rels/.rels':xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':xml+`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${esc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,'xl/_rels/workbook.xml.rels':xml+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,'xl/styles.xml':xml+`<styleSheet xmlns="${ns}"><fonts count="${2+extraFonts.length}"><font><sz val="${p301LayoutConfig(config).fontSize*.75}"/><name val="TH SarabunPSK"/></font><font><b/><sz val="13.5"/><name val="TH SarabunPSK"/></font>${extraFonts.map(size=>'<font><sz val="'+(size*.75)+'"/><name val="TH SarabunPSK"/></font>').join('')}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="5"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border><border><left style="thin"/><right style="thin"/></border><border><left style="thin"/><right style="thin"/><bottom style="thin"/></border><border><bottom style="dotted"/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${16+extraFonts.length*4}">${[[0,0,0,'left'],[1,0,0,'center'],[2,0,0,'left'],[2,0,4,'right'],[3,0,4,'right'],[0,0,0,'center'],[0,0,0,'left'],[0,1,0,'center'],[3,0,0,'left'],[1,0,4,'right'],[1,0,0,'left'],[2,0,0,'center'],[3,0,0,'center'],[4,0,0,'center'],[0,0,0,'left'],[0,0,0,'right'],...extraFonts.flatMap((_,i)=>[[2,i+2,0,'left'],[2,i+2,0,'center'],[3,i+2,0,'left'],[3,i+2,0,'center']])].map(([border,font,num,align],i)=>`<xf fontId="${font}" borderId="${border}" numFmtId="${num}" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="${align}" ${align==='left'&&[2,3].includes(border)?'indent="2"':''} vertical="${i===1?'center':[6,13].includes(i)?'bottom':'top'}" wrapText="${[3,4,6,9,13,14,15].includes(i)?0:1}" ${[3,4,6,9,13,14,15].includes(i)?'shrinkToFit="1"':''}/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`};sheets.forEach((s,i)=>{files[`xl/worksheets/sheet${i+1}.xml`]=s.body;if(s.drawings?.length){files[`xl/worksheets/_rels/sheet${i+1}.xml.rels`]=xml+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${i+1}.xml"/></Relationships>`;files[`xl/drawings/drawing${i+1}.xml`]=p301CheckboxDrawing(s.drawings);}});return zip(files);
}
export const assetRouteKey=(route,control)=>JSON.stringify([String(route??'').normalize('NFKC').trim(),String(control??'').normalize('NFKC').trim()]);
export function kmMetres(value){const text=String(value??'').trim(),m=text.match(/^(\d+)\+(\d{1,3}(?:\.\d+)?)$/),number=m&&Number(m[2])<1000?Number(m[1])*1000+Number(m[2]):/^\d+(?:\.\d+)?$/.test(text)?Number(text)*1000:NaN;return Number.isFinite(number)?number:null;}
export function assetRouteDistance(segments){const spans=segments.filter(x=>x.workExtent!=='coverage').map(x=>[kmMetres(x.kmStart),kmMetres(x.kmEnd)]);if(!spans.length||spans.some(x=>x.some(v=>v===null)))return null;const sorted=spans.map(([a,b])=>[Math.min(a,b),Math.max(a,b)]).sort((a,b)=>a[0]-b[0]);let total=0,start=sorted[0][0],end=sorted[0][1];for(const [a,b]of sorted.slice(1)){if(a<=end)end=Math.max(end,b);else{total+=end-start;start=a;end=b;}}return +(total+end-start).toFixed(3)/1000;}
// History displays current registry names but reads original contract keys.
export function currentAssetHistoryCatalog(sections, contractAssets, sectionNameKey) {
 const raw = value => String(value ?? '').normalize('NFKC').trim();
 const component = value => raw(value).replace(/^0+(?=\d+$)/, '');
 const key = row => {
  const code = component(row?.controlSection), name = sectionNameKey(row?.sectionName);
  return code && name ? assetRouteKey(code, name) : '';
 };
 const codeKey = row => {const route=component(row?.routeNumber),code=component(row?.controlSection);return route&&code?assetRouteKey(route,code):'';};
 const byId = new Map(), byCode = new Map(), legacyNames = new Map();
 const add = (map,k,row) => {if(k)map.set(k,[...(map.get(k)||[]),row]);};
 for(const section of sections){add(byId,raw(section.id),section);add(byCode,codeKey(section),section);add(legacyNames,key(section),section);}
 const linked = new Map();
 for (const asset of contractAssets) {
  if (!raw(asset.routeNumber) || !(asset.contractCount > 0)) continue;
  const supplied=raw(asset.highwaySectionId??asset.sectionId), exact=byCode.get(codeKey(asset))||[];
  // Preserve name-based aliases only for ID-less legacy records with no exact route/control-code match.
  const matches=supplied?(byId.get(supplied)||[]):exact.length?exact:(legacyNames.get(key(asset))||[]);
  const chosen=matches.length===1?matches[0]:null;
  if(!chosen||(supplied&&exact.length&&!exact.includes(chosen)))continue;
  const id=raw(chosen.id)||assetRouteKey(chosen.routeNumber,chosen.controlSection);
  const entry = linked.get(id) || { ...chosen, aliases: [] };
  const alias = { routeNumber: raw(asset.routeNumber), controlSection: raw(asset.controlSection) };
  if (!entry.aliases.some(x => assetRouteKey(x.routeNumber, x.controlSection) === assetRouteKey(alias.routeNumber, alias.controlSection))) entry.aliases.push(alias);
  linked.set(id,entry);
 }
 return [...linked.values()].sort((a,b)=>a.routeNumber.localeCompare(b.routeNumber,'th',{numeric:true})||a.controlSection.localeCompare(b.controlSection,'th',{numeric:true}));
}
export function assetHistoryRows(s,{routeNumber,controlSection,year=null,funding=null,aliases=null,sectionId=null}){
 const keyOf = x => assetRouteKey(x.routeNumber,x.controlSection);
 const keys = new Set((aliases || [{routeNumber,controlSection}]).map(keyOf));
 const matchesSection = x => sectionId && x.highwaySectionId ? String(x.highwaySectionId) === String(sectionId) : keys.has(keyOf(x));
 const locationKey = x => matchesSection(x) ? assetRouteKey(routeNumber,controlSection) : sectionId&&x.highwaySectionId ? 'section:'+x.highwaySectionId : keyOf(x);
 const rows=[];
 for(const r of s.contractRegistry||[]){if(year&&Number(r.year)!==Number(year)||funding&&(r.funding||'DOH')!==funding)continue;const all=(r.segments||[]).filter(x=>(String(x.routeNumber||'').trim()&&String(x.controlSection||'').trim())||Boolean(sectionId&&x.highwaySectionId)),matches=all.filter(matchesSection);if(!matches.length)continue;const unique=[...new Map(matches.map(x=>[JSON.stringify([locationKey(x),x.kmStart,x.kmEnd,x.direction,x.workExtent]),x])).values()],locationCount=new Set(all.map(locationKey)).size,ambiguous=locationCount>1||all.length!==(r.segments||[]).length,quantity=!ambiguous&&r.quantity!==''&&r.quantity!=null?Number(r.quantity):null,amount=r.actualCost!==''&&r.actualCost!=null&&Number.isFinite(Number(r.actualCost))?Number(r.actualCost):null;
  rows.push({id:r.id,contract:r.contract,title:r.title,workCode:r.workCode||'',year:r.year,funding:r.funding||'DOH',date:r.acceptanceDate||'',signedAt:r.signedAt||'',amount,quantity:Number.isFinite(quantity)?quantity:null,unit:r.unit||'',contractQuantity:r.quantity??null,contractUnit:r.unit||'',segments:unique,distanceKm:assetRouteDistance(unique),locationCount,amountIsContractTotal:ambiguous,note:[r.note||'',ambiguous?'ยอดเงินและปริมาณเป็นยอดรวมสัญญา ครอบคลุมหลายสายทางหรือตอนควบคุมที่ยังระบุไม่ครบ ยังไม่ได้แยกเฉพาะทรัพย์สินนี้':'',!r.acceptanceDate?'ยังไม่มีวันตรวจรับงาน':'',r.deletedAt?'เก็บประวัติจากสัญญาที่นำออกจากทะเบียนปัจจุบัน':''].filter(Boolean).join(' · ')});
 }
 return rows.sort((a,b)=>Number(a.year)-Number(b.year)||String(a.date||a.signedAt||'').localeCompare(String(b.date||b.signedAt||b.year))||String(a.contract).localeCompare(String(b.contract),'th',{numeric:true})).map((r,i)=>({...r,ordinal:i+1}));
}
export function assetRouteCatalog(s){const groups=new Map();for(const r of s.contractRegistry||[])for(const segment of r.segments||[]){if(!String(segment.routeNumber||'').trim()||!String(segment.controlSection||'').trim())continue;const key=assetRouteKey(segment.routeNumber,segment.controlSection),old=groups.get(key)||{key,routeNumber:String(segment.routeNumber).trim(),controlSection:String(segment.controlSection).trim(),sectionName:segment.sectionName||'',contractIds:new Set(),years:new Set()};old.contractIds.add(r.id);old.years.add(r.year);groups.set(key,old);}return [...groups.values()].map(x=>({...x,contractCount:x.contractIds.size,years:[...x.years].sort((a,b)=>a-b),contractIds:[...x.contractIds]})).sort((a,b)=>a.routeNumber.localeCompare(b.routeNumber,'th',{numeric:true})||a.controlSection.localeCompare(b.controlSection,'th',{numeric:true}));}
export const DOH_MEDIAN_TYPES=Object.freeze(['เกาะกลางแบบสี','เกาะกลางแบบดินถมยกขึ้น','เกาะกลางแบบร่อง','อุปกรณ์กั้นกลางถนน(แบริเออร์)','อุปกรณ์กั้นกลางถนน(การ์ดเรล)','ไม่มีเกาะกลาง']);
export const DOH_SURFACE_TYPES=Object.freeze(['AC.','Conc.','DST.']);
export const DOH_ROAD_TYPES=Object.freeze(['ทางหลัก','ทางขนาน','ทางอื่นๆ']);
export function parseKmText(str){const t=String(str??'').trim();if(!t)return 0;if(t.includes('+')){const [a,b]=t.split('+');const w=parseFloat(a),m=parseFloat(b)||0;return Number.isFinite(w)?+(w+m/1000).toFixed(3):0;}const n=parseFloat(t);return Number.isFinite(n)?+n.toFixed(3):0;}
export function fmtKmPlus(km){const val=Number(km);if(!Number.isFinite(val))return '0+000';const neg=val<0,abs=Math.abs(val);let whole=Math.floor(abs),meters=Math.round((abs-whole)*1000);if(meters>=1000){whole+=1;meters=0;}return (neg?'-':'')+`${whole}+${String(meters).padStart(3,'0')}`;}
export function normalizeSurfaceToken(tok){const u=String(tok||'').toUpperCase();if(u.includes('CONC')||u.includes('คอนกรีต'))return 'Conc.';if(u.includes('DST')||u.includes('SURFACE'))return 'DST.';return 'AC.';}
export function ensureLaneSurfaces(seg){const out=seg||{};const lCount=Math.max(0,parseInt(out.leftLanes,10)||0),rCount=Math.max(0,parseInt(out.rightLanes,10)||0);const parts=String(out.surface||'AC.').split(',').map(p=>normalizeSurfaceToken(p));const defL=parts[0]||'AC.',defR=parts[1]||parts[0]||'AC.';if(!Array.isArray(out.leftLaneSurfaces)||out.leftLaneSurfaces.length!==lCount){const prev=Array.isArray(out.leftLaneSurfaces)?out.leftLaneSurfaces:[];out.leftLaneSurfaces=Array.from({length:lCount},(_,i)=>prev[i]||defL);}if(!Array.isArray(out.rightLaneSurfaces)||out.rightLaneSurfaces.length!==rCount){const prev=Array.isArray(out.rightLaneSurfaces)?out.rightLaneSurfaces:[];out.rightLaneSurfaces=Array.from({length:rCount},(_,i)=>prev[i]||defR);}if(out.eqLeft===undefined)out.eqLeft=0;if(out.eqRight===undefined)out.eqRight=0;if(out.note===undefined)out.note='';return out;}
export function summarizeLaneSurfaces(seg){ensureLaneSurfaces(seg);const all=[...seg.leftLaneSurfaces,...seg.rightLaneSurfaces];const uniq=[...new Set(all)];return uniq.length?uniq.join(', '):(seg.surface||'AC.');}
export const highwayLedgerKey=(routeNumber,controlSection)=>assetRouteKey(routeNumber,controlSection);
export function inferSegmentDirectionSide(segments=[]){const tokens=segments.map(s=>String(s?.direction||'').trim().toUpperCase()).filter(Boolean);if(!tokens.length)return 'ยังไม่ระบุฝั่ง';const hasBoth=tokens.some(d=>d.includes('LT+RT')||d.includes('BOTH')||d.includes('ทั้งสอง'));const hasLeft=tokens.some(d=>d==='LT'||d.startsWith('LT.')||d.includes('ซ้าย'));const hasRight=tokens.some(d=>d==='RT'||d.startsWith('RT.')||d.includes('ขวา'));if(hasBoth||(hasLeft&&hasRight))return 'ทั้งสองฝั่ง';if(hasRight&&!hasLeft)return 'ขวาทาง';return hasLeft?'ซ้ายทาง':'ยังไม่ระบุฝั่ง';}
export function resolveAssetSurfaceSegments(state,asset,rows=[]){const key=asset?highwayLedgerKey(asset.routeNumber,asset.controlSection):'';const saved=key&&state?.settings?.surfaceLedgers?.[key];if(Array.isArray(saved)&&saved.length)return saved.map(x=>ensureLaneSurfaces(clone(x)));const validNums=[];let textHint='';for(const r of rows){textHint+=' '+(r.title||'');for(const s of r.segments||[]){const a=kmMetres(s.kmStart),b=kmMetres(s.kmEnd);if(a!==null&&b!==null){validNums.push(a/1000,b/1000);}}}const minKm=validNums.length?Math.min(...validNums):0;const maxKmRaw=validNums.length?Math.max(...validNums):1;const maxKm=maxKmRaw>minKm?maxKmRaw:+(minKm+1).toFixed(3);const len=+(maxKm-minKm).toFixed(3);const surface=normalizeSurfaceToken(textHint);return [ensureLaneSurfaces({startStr:fmtKmPlus(minKm),endStr:fmtKmPlus(maxKm),startKm:minKm,endKm:maxKm,length:len,eq2Lane:+(len*2).toFixed(3),lanes:4,leftLanes:2,rightLanes:2,medianType:'เกาะกลางแบบดินถมยกขึ้น',medianWidth:'1.6',eqLeft:0,eqRight:0,mission:'ทางบำรุง',roadClass:'ทางหลัก',roadFeature:'ทางหลัก',surface,tambon:'-',amphoe:'-',province:state?.settings?.p301?.division?.replace('แขวงทางหลวง','')||'ปัตตานี',note:asset?.sectionName||''})];}
// Projection for the existing Asset diagram. This never edits either ledger.
export function selectAssetDiagramPavement(context, highwayState, manual = []) {
 const known = value => value != null && value !== '' && value !== '-';
 const num = value => (typeof value === 'number' || typeof value === 'string' && value.trim() !== '')
  && known(value) && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
 const count = value => { const n = num(value); return Number.isInteger(n) && n <= 32 ? n : null; };
 const exact = (km, metres) => Number.isFinite(km) && Math.abs(km * 1000 - metres) < 0.000001;
 const canonical = context?.matched && context.sectionId && !highwayState?.isSyntheticFallback
  ? (highwayState?.pavementForDiagram?.(context.sectionId) ?? highwayState?.pavementSegments ?? []).filter(row =>
   String(row.sectionId ?? row.section_id ?? '') === String(context.sectionId)
   && row.isActive !== false && row.is_active !== false && !row.isReadOnlySample
   && (row.sourceSystem ?? row.source_system) !== 'synthetic_phase2_sample')
  : [];
 const groups = new Map();
 for (const row of canonical) {
  const start = num(row.kmStartM ?? row.km_start_m), end = num(row.kmEndM ?? row.km_end_m);
  if (start === null || end === null || end <= start
      || (context.section?.kmStartM != null && start < context.section.kmStartM)
      || (context.section?.kmEndM != null && end > context.section.kmEndM)) continue;
  const key = `${start}:${end}`;
  const year = num(row.surveyYear ?? row.survey_year) ?? 0;
  const old = groups.get(key);
  if (!old || year > old.year) groups.set(key, { start, end, year, rows: [row] });
  else if (year === old.year) old.rows.push(row);
 }
 const spans = Array.from(groups.values()).sort((a, b) => a.start - b.start || a.end - b.end);
 const records = spans.map(({ start, end, rows }) => {
  const fallback = manual.filter(m => exact(m.startKm, start) && exact(m.endKm, end));
  const old = fallback.length === 1 ? fallback[0] : null;
  const read = (...keys) => {
   const values = [...new Set(rows.map(r => keys.map(k => r[k]).find(known)).filter(known))];
   return values.length === 1 ? values[0] : null;
  };
  const left = count(read('lanesLeft', 'lanes_left'));
  const right = count(read('lanesRight', 'lanes_right'));
  const total = count(read('lanesTotal', 'lanes_total'));
  const leftLanes = left ?? count(old?.leftLanes);
  const rightLanes = right ?? count(old?.rightLanes);
  const combined = leftLanes !== null && rightLanes !== null ? leftLanes + rightLanes : null;
  const matchesLaneCount = combined !== null && combined > 0 && (total === null || total === combined);
  const roadType = read('roadType', 'road_type') ?? old?.roadClass ?? '';
  const surfaceType = read('surfaceType', 'surface_type');
  const widths = Object.fromEntries(['both','left','right'].map(side => {
   const entries = rows.filter(row => row.side === side);
   return [side, entries.length === 1 ? num(entries[0].widthM ?? entries[0].width_m) : null];
  }));
  const formatKm = km => {
   const whole = Math.floor(km / 1000);
   const rest = new Intl.NumberFormat('en', { minimumIntegerDigits: 3, maximumFractionDigits: 6, useGrouping: false }).format(km - whole * 1000);
   return `${whole}+${rest}`;
  };
  const explicitSurfaces = (value, n) => Array.isArray(value) && value.length === n && value.every(known) ? value : [];
  const laneDetails=rows.flatMap(row=>Array.isArray(row.laneDetails??row.lane_details)?(row.laneDetails??row.lane_details):[]);
  const laneSurface=(lane)=>{const types=[...new Set(laneDetails.filter(item=>item?.lane===lane).map(item=>item.surfaceType??item.surface_type).filter(known))];return types.length===1?types[0]:null;};
  const bySide=(side,n,value)=>laneDetails.length&&n>0?Array.from({length:n},(_,i)=>laneSurface(side+(i+1))):explicitSurfaces(value,n);
  return {
   source: old ? 'registry+asset' : 'registry',
   withLaneCounts: matchesLaneCount,
   startKm: start / 1000, endKm: end / 1000, startStr: formatKm(start), endStr: formatKm(end),
   length: (end - start) / 1000, eq2Lane: old?.eq2Lane ?? null,
   lanes: total ?? combined, leftLanes: matchesLaneCount ? leftLanes : null, rightLanes: matchesLaneCount ? rightLanes : null,
   widthM: widths.both, widthLeftM: widths.left, widthRightM: widths.right, medianType: read('medianType', 'median_type') ?? old?.medianType ?? '',
   medianWidth: num(read('medianWidthM', 'median_width_m')) ?? num(old?.medianWidth),
   roadClass: roadType, roadFeature: read('roadForm', 'road_form') ?? old?.roadFeature ?? '',
   surface: surfaceType ?? old?.surface ?? '',
   leftLaneSurfaces: bySide('L',leftLanes,read('leftLaneSurfaces', 'left_lane_surfaces') ?? old?.leftLaneSurfaces),
   rightLaneSurfaces: bySide('R',rightLanes,read('rightLaneSurfaces', 'right_lane_surfaces') ?? old?.rightLaneSurfaces),
   tambon: read('tambon_name','tambonName','tambon','subdistrict_name','subdistrictName') ?? old?.tambon ?? '',
   amphoe: read('amphoe_name','amphoeName','amphoe','district_name','districtName') ?? old?.amphoe ?? '',
   province: read('province_name','provinceName','province') ?? old?.province ?? '',
   note: ''
  };
 });
 // Keep locally recorded rows which do not intersect official spans; never stretch one through an official range.
 for (const raw of manual) {
  if (!Number.isFinite(raw?.startKm) || !Number.isFinite(raw?.endKm) || raw.endKm <= raw.startKm) continue;
  if (spans.some(s => raw.startKm * 1000 < s.end && raw.endKm * 1000 > s.start)) continue;
  const leftLanes = count(raw.leftLanes), rightLanes = count(raw.rightLanes);
  records.push({ ...raw, source: 'asset', withLaneCounts: leftLanes !== null && rightLanes !== null && leftLanes + rightLanes > 0 });
 }
 return records.sort((a, b) => a.startKm - b.startKm || a.endKm - b.endKm);
}

// Derived coverage from the current pavement ledger only. Never read stored equivalent totals.
export function selectControlSectionTwoLaneDistance(section, highwayState){
 const value=(v)=>(typeof v!=='number'&&typeof v!=='string')||String(v).trim()===''?null:Number(v);
 const count=v=>{const n=value(v);return Number.isInteger(n)&&n>=0&&n<=32?n:null;};
 const start=value(section?.kmStartM??section?.km_start_m),end=value(section?.kmEndM??section?.km_end_m);
 const result={km:null,complete:false,overlap:false,incomplete:false,singleLane:false,unknownRoadType:false,stale:highwayState?.stalePavementSections?.has(String(section?.id))??false};
 if(result.stale||!section?.id||highwayState?.isSyntheticFallback||start==null||end==null||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return result;
 const events=new Map([[start,{add:[],del:[]}],[end,{add:[],del:[]}]]);
 const event=m=>{if(!events.has(m))events.set(m,{add:[],del:[]});return events.get(m);};
 for(const row of highwayState?.pavementForDistance??highwayState?.pavementSegments??[]){
  if(String(row.sectionId??row.section_id??'')!==String(section.id)||row.isActive===false||row.is_active===false||row.isReadOnlySample||(row.sourceSystem??row.source_system)==='synthetic_phase2_sample')continue;
  // Section KPI is mainline only. Blank legacy types follow the asset history main-road default.
  const normalizeKind=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const kind=normalizeKind(row.roadType??row.road_type),form=normalizeKind(row.roadForm??row.road_form),legacyLane=normalizeKind(row.lane);
  const separate=v=>/ทางขนาน|ทางคู่ขนาน|^frontage(?: road)?$|^parallel(?: road)?$|u[- ]?turn|ทางกลับรถ/.test(v)||['ทางอื่นๆ','ทางอื่น ๆ'].includes(v);
  if(separate(kind)||separate(form)||(!kind&&!form&&separate(legacyLane)))continue;
  if(kind&&!['ทางหลัก','main road','mainline','main'].includes(kind)){result.unknownRoadType=true;result.incomplete=true;continue;}
  const a=value(row.kmStartM??row.km_start_m),b=value(row.kmEndM??row.km_end_m);
  if(a==null||b==null||!Number.isFinite(a)||!Number.isFinite(b)||a<start||b>end||b<=a){result.incomplete=true;continue;}
  const side=String(row.side??'').toLowerCase();
  const survey=value(row.surveyYear??row.survey_year),year=Number.isInteger(survey)&&survey>=1900&&survey<=2700?survey:null;
  const record={side,year,left:count(row.lanesLeft??row.lanes_left),right:count(row.lanesRight??row.lanes_right),total:count(row.lanesTotal??row.lanes_total)};
  event(a).add.push(record);event(b).del.push(record);
 }
 const active=new Set(), points=[...events.keys()].sort((a,b)=>a-b);
 let laneMetres=0;
 for(let i=0;i<points.length-1;i++){
  const point=points[i],{add,del}=events.get(point);
  del.forEach(row=>active.delete(row));add.forEach(row=>active.add(row));
  // Extend the history diagram's latest-known-vintage rule to every clip interval; never combine years inside one interval.
  let latest=null;for(const row of active)if(row.year!==null&&(latest===null||row.year>latest))latest=row.year;
  const rows=[...active].filter(row=>row.year===latest),unknown=rows.some(row=>!['left','right','both'].includes(row.side));
  const left=rows.filter(row=>row.side==='left'||row.side==='both'),right=rows.filter(row=>row.side==='right'||row.side==='both');
  if(left.length>1||right.length>1){result.overlap=true;result.incomplete=true;continue;}
  const l=left[0]?.left??(!left.length&&right[0]?.left===0?0:null);
  const r=right[0]?.right??(!right.length&&left[0]?.right===0?0:null);
  const sum=l+r, both=rows.find(row=>row.side==='both');
  if(unknown||l===null||r===null||sum===0||(both?.total!=null&&both.total!==sum)){result.incomplete=true;continue;}
  if(sum===1){result.singleLane=true;continue;}
  laneMetres+=(points[i+1]-point)*sum;
 }
 result.complete=!result.incomplete;
 if(laneMetres>0)result.km=laneMetres/2000;
 return result;
}
export function controlSectionTwoLaneCoverageLabel(summary){
 if(summary.stale)return 'บันทึกแล้ว แต่ยังโหลดข้อมูลล่าสุดไม่สำเร็จ';
 if(summary.unknownRoadType&&!summary.overlap)return 'ไม่นับช่วงที่ไม่ทราบประเภททาง';
 if(summary.overlap)return 'ช่วงผิวทางซ้อนกัน ไม่นับช่วงที่ซ้อน';
 if(summary.km===null)return summary.singleLane&&!summary.incomplete?'ช่องเดียว: แสดงเฉพาะระยะทางจริง':'ข้อมูลบัญชีผิวทางยังไม่ครบ';
 if(summary.incomplete)return 'เฉพาะช่วงที่มีข้อมูล ยังไม่ครบตอนควบคุม';
 if(summary.singleLane)return 'ไม่นับช่วงช่องเดียวในระยะทางเทียบ';
 return 'จากบัญชีผิวทางครบตอนควบคุม';
}

function parseSimpleCSVLine(line){const res=[];let cur='',inQ=false;for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(inQ&&line[i+1]==='"'){cur+='"';i++;}else inQ=!inQ;}else if(ch===','&&!inQ){res.push(cur.trim());cur='';}else cur+=ch;}res.push(cur.trim());return res;}
export function parseRoadNetCSV(text){const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.trim());if(lines.length<2)throw Error('ไฟล์ CSV ไม่มีแถวข้อมูล');const headers=parseSimpleCSVLine(lines[0]).map(h=>h.replace(/^\uFEFF/,'').trim());const idx=name=>headers.findIndex(h=>h===name);const iStart=idx('เริ่ม'),iEnd=idx('สิ้นสุด');if(iStart<0||iEnd<0)throw Error('ไม่พบคอลัมน์ "เริ่ม" หรือ "สิ้นสุด" ในไฟล์ RoadNet CSV');const segs=[];let routeNumber='',controlSection='',sectionName='';for(let i=1;i<lines.length;i++){const cols=parseSimpleCSVLine(lines[i]);if(!cols[iStart])continue;const startKm=parseKmText(cols[iStart]),endKm=parseKmText(cols[iEnd]);const rawLen=parseFloat(cols[idx('ระยะทาง (กม.)')]);const len=Number.isFinite(rawLen)?+rawLen.toFixed(3):Math.max(0,+(endKm-startKm).toFixed(3));const lanes=parseInt(cols[idx('ช่อง')],10)||4;const lLanes=idx('ช่องซ้าย')>=0&&cols[idx('ช่องซ้าย')]!==''?(parseInt(cols[idx('ช่องซ้าย')],10)||0):Math.ceil(lanes/2);const rLanes=idx('ช่องขวา')>=0&&cols[idx('ช่องขวา')]!==''?(parseInt(cols[idx('ช่องขวา')],10)||0):Math.floor(lanes/2);const rawEq2=parseFloat(cols[idx('ระยะทางต่อ 2 ช่องจราจร (กม.)')]);if(!routeNumber&&idx('หมายเลขทางหลวง')>=0)routeNumber=cols[idx('หมายเลขทางหลวง')]||'';if(!controlSection&&idx('ตอนควบคุม')>=0)controlSection=cols[idx('ตอนควบคุม')]||'';if(!sectionName&&idx('ชื่อตอน')>=0)sectionName=cols[idx('ชื่อตอน')]||'';segs.push(ensureLaneSurfaces({startStr:cols[iStart],endStr:cols[iEnd],startKm,endKm,length:len,eq2Lane:Number.isFinite(rawEq2)?+rawEq2.toFixed(3):+(len*(lanes/2)).toFixed(3),lanes:lLanes+rLanes||lanes,leftLanes:lLanes,rightLanes:rLanes,medianType:cols[idx('ประเภทฉนวนกั้นกลาง')]||'ไม่มีเกาะกลาง',medianWidth:cols[idx('ความกว้างฉนวนกั้นกลาง')]||'-',mission:cols[idx('ภารกิจ')]||'ทางบำรุง',roadClass:cols[idx('ประเภททาง')]||'ทางหลัก',roadFeature:cols[idx('ลักษณะทาง')]||'ทางหลัก',surface:cols[idx('ผิว')]||'AC.',tambon:cols[idx('ตำบล')]||'-',amphoe:cols[idx('อำเภอ')]||'-',province:cols[idx('จังหวัด')]||'ปัตตานี',note:cols[idx('หมายเหตุ')]&&cols[idx('หมายเหตุ')]!=='-'?cols[idx('หมายเหตุ')]:''}));}if(!segs.length)throw Error('ไม่พบข้อมูลช่วงทางในไฟล์ CSV');const minKm=Math.min(...segs.map(x=>x.startKm)),maxKm=Math.max(...segs.map(x=>x.endKm));return {segments:segs,minKm,maxKm,totalLength:segs.reduce((s,x)=>s+x.length,0),maxLanes:Math.max(...segs.map(x=>x.lanes)),routeNumber,controlSection,sectionName};}
const ASSET_HISTORY_COLUMNS=['ครั้งที่','วัน เดือน ปี','รายการ','จำนวนเงิน','หมายเหตุ'];
function assetHistoryDescription(r){return [r.title,'สัญญา '+r.contract+' · รหัสงาน '+(r.workCode||'–')+' · ปีงบประมาณ '+r.year,...r.segments.map(s=>'กม. '+(s.kmStart||'–')+' ถึง '+(s.kmEnd||'–')+(s.direction?' '+s.direction:'')),r.distanceKm===null?'ระยะทาง: ยังไม่มีข้อมูล กม. ครบ':'ระยะทาง '+r.distanceKm.toLocaleString('th-TH',{maximumFractionDigits:3})+' กม.',r.quantity===null?'ปริมาณรวมสัญญา '+(r.contractQuantity??'–')+' '+r.contractUnit+' (ยังไม่แยกสายทาง)':'ปริมาณ '+r.quantity+' '+r.unit].filter(Boolean).join('\n');}
export function assetHistoryDocument(asset,records,{year=null,department=P301_DEFAULTS.department,division=P301_DEFAULTS.division,layout={}}={}){
 const measure=p301TextMeasure(),pages=[],raw=layout.widths||[52,104,485,130,271];if(!Array.isArray(raw)||raw.length!==5||raw.some(w=>!Number.isFinite(Number(w))||Number(w)<35||Number(w)>1000))throw Error('ความกว้างประวัติทรัพย์สินต้องมี 5 ช่อง ช่องละ 35–1,000 พิกเซล');const scale=1042/raw.reduce((a,b)=>a+Number(b),0),widths=raw.map(w=>Number(w)*scale),xs=[40];widths.forEach(w=>xs.push(xs.at(-1)+w));const create=()=>{const page={width:1122.52,height:793.7,commands:[],record:{contractNo:'ทล.'+asset.routeNumber+' ตอน '+asset.controlSection},historyRows:[],layout:{fontSize:16}};p301Text(page,'ประวัติการซ่อมบำรุงรักษาทรัพย์สิน',page.width/2,50,22,'center',true);p301Text(page,department+' · '+division,40,82,16);p301Text(page,'ทางหลวงหมายเลข '+asset.routeNumber+'  ตอนควบคุม '+asset.controlSection+'  '+(asset.sectionName||''),40,111,18);p301Text(page,year?'ปีงบประมาณ '+year:'ทุกปีงบประมาณ',40,140,16);p301Text(page,'จำนวนเงินเป็นยอดเบิกจ่ายจริงตามสัญญา หากครอบคลุมหลายสายทางจะระบุไว้ในหมายเหตุ โดยไม่รวมยอดซ้ำ',40,165,14);const top=190;ASSET_HISTORY_COLUMNS.forEach((label,i)=>p301Text(page,label,xs[i]+widths[i]/2,top+26,16,'center',true));for(const x of xs)p301Line(page,x,top,x,top+42);p301Line(page,40,top,xs.at(-1),top);p301Line(page,40,top+42,xs.at(-1),top+42);page.y=top+42;return page;};let page=create();
 for(const r of records){const values=[String(r.ordinal),r.date?p301ShortDate(r.date):'–',assetHistoryDescription(r),p301Money(r.amount),r.note||''],lines=values.map((v,i)=>p301Wrap(v,widths[i]-12,16,measure));let offset=0,first=true;const max=Math.max(...lines.map(x=>x.length));while(offset<max){const available=Math.floor((750-page.y-12)/19);if(available<2){pages.push(page);page=create();continue;}const count=Math.min(max-offset,available),height=Math.max(34,count*19+12),chunk=lines.map(a=>a.slice(offset,offset+count).join('\n'));if(!first){chunk[0]=r.ordinal+' (ต่อ)';chunk[1]='';chunk[3]='';}for(const x of xs)p301Line(page,x,page.y,x,page.y+height);p301Line(page,40,page.y+height,xs.at(-1),page.y+height);chunk.forEach((text,i)=>text.split('\n').forEach((line,j)=>{const align=i===2||i===4?'left':i===3?'right':'center',x=align==='left'?xs[i]+6:align==='right'?xs[i+1]-6:xs[i]+widths[i]/2;p301Fit(page,line,x,page.y+22+j*19,widths[i]-12,16,align,measure);}));page.historyRows.push({values:chunk,height});page.y+=height;offset+=count;first=false;}}
 if(!records.length){p301Text(page,'ยังไม่มีโครงการที่เชื่อมโยงกับทางหลวงและตอนควบคุมนี้',page.width/2,280,16,'center');for(const x of xs)p301Line(page,x,page.y,x,320);p301Line(page,40,320,xs.at(-1),320);}pages.push(page);return {kind:'history',asset,records,pages,widths,year,department,division};
}
export function assetHistoryReportHTML(asset,records,scope={}){const doc=assetHistoryDocument(asset,records,scope);return `<article class="p301-paper asset-history-paper">${doc.pages.map((p,i)=>`<section class="p301-page" data-page-number="${i+1}">${p301SVG(p)}</section>`).join('')}</article>`;}
export async function assetHistoryImageBlobs(asset,records,scope={}){await document.fonts.load('16px "TH SarabunPSK"');return documentImageBlobs(assetHistoryDocument(asset,records,scope));}
export function assetHistoryXlsxBlob(asset,records,scope={}){const doc=assetHistoryDocument(asset,records,scope),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rows=[],merges=[],breaks=[];let n=1;const row=(values,height=24,style=0)=>{rows.push(`<row r="${n}" ht="${height*.75}" customHeight="1">${Array.from({length:5},(_,i)=>{let value=values[i]??'';if(i===3&&/^[\d,.]+$/.test(String(value)))value=Number(String(value).replace(/,/g,''));return `<c r="${colName(i)}${n}" s="${typeof value==='number'?9:style===10&&(i===0||i===1)?1:style}" ${typeof value==='number'?'':'t="inlineStr"'}>${typeof value==='number'?`<v>${value}</v>`:`<is><t xml:space="preserve">${esc(value)}</t></is>`}</c>`;}).join('')}</row>`);n++;};for(const [index,page]of doc.pages.entries()){for(const text of ['ประวัติการซ่อมบำรุงรักษาทรัพย์สิน',doc.department+' · '+doc.division,'ทางหลวงหมายเลข '+asset.routeNumber+' ตอนควบคุม '+asset.controlSection+' '+(asset.sectionName||''),doc.year?'ปีงบประมาณ '+doc.year:'ทุกปีงบประมาณ']){merges.push(`A${n}:E${n}`);row([text],28);}row(ASSET_HISTORY_COLUMNS,36,1);for(const r of page.historyRows)row(r.values,r.height,10);if(index<doc.pages.length-1)breaks.push(n-1);}const body=xml+`<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${doc.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w/7}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.3" right="0.3" top="0.3" bottom="0.3" header="0" footer="0"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>${breaks.length?`<rowBreaks count="${breaks.length}" manualBreakCount="${breaks.length}">${breaks.map(id=>`<brk id="${id}" max="16383" man="1"/>`).join('')}</rowBreaks>`:''}</worksheet>`;return p301WorkbookPackage([{name:'ประวัติทรัพย์สิน',body}]);}
/**
 * Check the local paid-entry shape without granting an exemption or mutating the entry.
 * @param {object|null} e Saved entry with progress, payment status, and dates.
 * @param {string} [reportEnd] ISO date bounding the payment date.
 * @returns {boolean} True only for a complete paid entry with valid ordered dates.
 */
export function weeklyPaidCarryCandidate(e,reportEnd){
 return Boolean(e&&e.actual===100&&Number.isFinite(e.weekly)&&e.weekly>=0&&e.weekly<=100&&e.payment==='เบิกจ่ายแล้ว'&&[e.deliveryDate,e.acceptanceDate,e.paymentDate].every(isValidISODate)&&e.deliveryDate<=e.acceptanceDate&&e.acceptanceDate<=e.paymentDate&&(!reportEnd||isValidISODate(reportEnd)&&e.paymentDate<=reportEnd));
}
/**
 * Validate the whole server receipt against the current unlocked report; never change the report.
 * @param {object|null} response RPC response bearing paidCarryVerification with scope, revision, and ids.
 * @param {{reportId:string,year:number,funding:string,revision:number}} scope Expected current scope and safe integer workspace revision.
 * @param {object} report Current non-imported report with id, end, locked, and entries.
 * @returns {Set<string>} Unique verified contract ids, or an empty set if anything disagrees.
 */
export function weeklyVerifiedPaidCarryIds(response,scope,report){
 const proof=response?.paidCarryVerification;
 if(!scope||!report||report.locked||report.imported||report.id!==scope.reportId||!proof||proof.reportId!==scope.reportId||proof.year!==scope.year||proof.funding!==scope.funding||!Number.isSafeInteger(scope.revision)||proof.revision!==scope.revision||!Array.isArray(proof.ids)||proof.ids.some(id=>typeof id!=='string'||!Object.hasOwn(report.entries||{},id)||!weeklyPaidCarryCandidate(report.entries[id],report.end))||new Set(proof.ids).size!==proof.ids.length)return new Set();
 return new Set(proof.ids);
}
/**
 * Filter only the editable queue; input rows, exports, and report history remain unchanged.
 * @param {Array<{p:{id:string},e:object}>} rows Current weekly table rows.
 * @param {Set<string>} verifiedPaidIds Exact ids verified for this scope and revision.
 * @param {boolean} [showAll=false] Restore verified rows to this view without changing edit rules.
 * @returns {Array<{p:{id:string},e:object}>} Visible rows; returns the original array if no filtering is needed.
 */
export function weeklyUpdateQueueRows(rows,verifiedPaidIds,showAll=false){
 return showAll||!verifiedPaidIds.size?rows:rows.filter(({p})=>!verifiedPaidIds.has(p.id));
}
/** @returns {boolean} True only for saved entries that still belong in the weekly review queue. */
export const weeklyReviewEligible=entry=>Boolean(entry&&entry.payment!=='เบิกจ่ายแล้ว');
/**
 * Check all archive prerequisites. Paid rows skip repeat confirmation, not data integrity checks.
 * @param {object} s Workspace containing linked projects.
 * @param {object} r Report proposed for archive.
 * @param {object} [previousEntries] Earlier entries keyed by project id.
 * @returns {Array<{projectId:string,contract:string,kind:string,message:string}>} Unresolved issues without changing the report.
 */
export function weeklyArchiveIssues(s,r,previousEntries={}){
 if(!r)return [{projectId:'',contract:'',kind:'report',message:'ไม่พบรายงาน กรุณาโหลดข้อมูลล่าสุด'}];
 const issues=[];if(!Object.keys(r.entries||{}).length)issues.push({projectId:'',contract:'',kind:'report',message:'ยังไม่มีรายการในรายงาน กรุณาเพิ่มสัญญาก่อน'});
 for(const [id,e]of Object.entries(r.entries||{})){const contract=s.projects.find(p=>p.id===id)?.contract||r.snapshots?.[id]?.contract||id,add=(kind,message)=>issues.push({projectId:id,contract,kind,message});if(!e.confirmed&&weeklyReviewEligible(e))add('confirmation','ยังไม่ได้ยืนยันรายการ');try{validateEntry(e,previousEntries[id]||{actual:0});}catch(error){add('entry',error.message);}try{validateDates(e);}catch(error){add('dates',error.message);}if(e.payment==='เบิกจ่ายแล้ว'&&!e.paymentDate)add('dates','กรุณาระบุวันที่เบิกจ่าย');if(!s.projects.some(p=>p.id===id))add('report','ไม่พบข้อมูลสัญญา กรุณาโหลดข้อมูลล่าสุด');}
 return issues;
}
/**
 * Create an archived report snapshot without mutating the supplied workspace.
 * @param {object} s Workspace containing reports and projects.
 * @param {string} id Report to archive.
 * @param {object} [previousEntries] Earlier entries keyed by project id.
 * @returns {object} Locked snapshot ready for the normal save path, or throws for unresolved issues.
 */
export function archivedWeeklyReport(s,id,previousEntries={}){
 const r=s.reports.find(x=>x.id===id);if(!r||r.locked)throw Error('รายงานถูกเก็บแล้วหรือไม่พบรายงาน กรุณาโหลดล่าสุด');const issues=weeklyArchiveIssues(s,r,previousEntries);if(issues.length)throw Error(issues.map(x=>x.contract+': '+x.message).join(' · '));const next=clone(r);next.snapshots||={};for(const pid of Object.keys(next.entries))next.snapshots[pid]=clone(s.projects.find(p=>p.id===pid));next.settingsSnapshot=reportSettingsSnapshot(s.settings);next.locked=true;next.lockedAt=new Date().toISOString();return next;
}
export function normalizeState(s){
 s.projects||=[];s.reports||=[];s.categories||=[];s.years||=[];s.settings||={};s.audit||=[];
 s.settings.p301={...P301_DEFAULTS,...s.settings.p301};
 s.contractRegistry||=[];s.contractors||=[];s.supervisors||=[];s.workTypes||=[];s.workNames||=[];
 s.fundingSources||=[{id:'DOH',name:'กรมทางหลวง'},{id:'PROVINCE',name:'งบจังหวัด'}];
 const maps={},byId={},newJobs=new Set();const getMap=k=>maps[k]??=new Map(s[k].map(x=>[x.name,x])),getById=k=>byId[k]??=new Map(s[k].map(x=>[x.id,x]));
 const add=(key,name,prefix,preferredId)=>{name=String(name||'').trim();if(!name)return '';const m=getMap(key),idMap=getById(key);let v=m.get(name)||(preferredId&&idMap.get(preferredId));if(!v){v={id:preferredId||stableId(prefix,name),name,archived:false};if(key==='workNames'){v.typeId='';newJobs.add(v.id);}s[key].push(v);m.set(name,v);idMap.set(v.id,v);}return v.id;};
 for(const p of s.projects){p.funding||='DOH';if(!p.registryId)p.contractorId=add('contractors',p.contractor,'CTR',p.contractorId);else if(p.contractorId&&!getById('contractors').has(p.contractorId))p.contractorId=add('contractors',p.contractor,'CTR',p.contractorId);if(p.registryId){if(!p.supervisorId||!getById('supervisors').has(p.supervisorId))p.supervisorId='';}else p.supervisorId=add('supervisors',p.supervisor,'SUP',p.supervisorId);if(!p.workNameId){const {exists,active}=registryCatalogChoices(s.workNames,String(p.title||'').trim());p.workNameId=exists?(active.length===1?active[0].id:''):add('workNames',p.title,'JOB');}if(p.workTypeId&&!getById('workTypes').has(p.workTypeId))p.workTypeId='';p.workTypeId||='';if(Number.isInteger(+p.year)&&+p.year>=2500&&!s.years.includes(+p.year))s.years.push(+p.year);}
 for(const r of s.reports){if(r&&r.id!=='EMPTY'&&Number.isInteger(+r.year)&&+r.year>=2500&&!s.years.includes(+r.year))s.years.push(+r.year);}
 if(s.years.length>1)s.years.sort((a,b)=>a-b);
 if(s.projects.some(p=>p.category==='UNCATEGORIZED')&&!s.categories.some(c=>c.id==='UNCATEGORIZED'))s.categories.push({id:'UNCATEGORIZED',name:'ยังไม่ระบุหมวดเดิม'});
 s.settings.reportTitles||={DOH:s.settings.title||'รายงานความก้าวหน้างาน พรบ.',PROVINCE:'รายงานความก้าวหน้างานงบจังหวัด'};s.settings.systemName||='PLANNET DOH';s.settings.surfaceLedgers=(s.settings.surfaceLedgers&&typeof s.settings.surfaceLedgers==='object'&&!Array.isArray(s.settings.surfaceLedgers))?s.settings.surfaceLedgers:{};s.settings.logo||='';if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.settings.logo))s.settings.logo='';
 ensureRegistry(s,newJobs);s.workCodes=s.workCodes.map(x=>({...p301WorkRule(x.name),...x}));if(Array.isArray(s.settings?.roadSections)&&s.settings.roadSections.length)s.settings.roadSections=[];fillPersonnelPositions(s);for(const r of s.contractRegistry)if(Number.isInteger(+r.year)&&+r.year>=2500&&+r.year<=2700&&!s.years.includes(+r.year))s.years.push(+r.year);s.years.sort((a,b)=>a-b);assignMasterCodes(s);for(const key of Object.keys(masterLabels))if(key!=='years')for(const item of s[key]||[])if(!item.archived||!['budgetAccounts','workCodes','workNames'].includes(key))delete item.archived;for(const item of [...s.projects,...s.contractRegistry])delete item.archived;return s;
}
export function paymentNote(e){if(e.payment==='เบิกจ่ายแล้ว'&&e.paymentDate){const base='เบิกจ่ายแล้ว วันที่ '+new Date(e.paymentDate+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}),custom=String(e.note||'').replace(/^เบิกจ่ายแล้ว วันที่ [^·]*(?:·\s*)?/,'').trim();return base+(custom?' · '+custom:'');}return e.note||(complete(e)?e.payment:'');}
export function applyWeeklyAutoRules(e,k,value,reportObj,prev){let actualVal=Number(e.actual);if(k==='actual'){actualVal=Number(value);e.actual=actualVal;if(prev!==undefined)e.weekly=+(actualVal-Number(prev?.actual||0)).toFixed(2);}else if(k==='weekly'){e.weekly=Number(value);actualVal=+(Number(prev?.actual||0)+Number(value)).toFixed(2);e.actual=actualVal;}if(actualVal===100){if(e.payment!=='เบิกจ่ายแล้ว'){e.payment='รอส่งมอบงาน';if(!e.note||e.note==='รอเบิกจ่าย'||e.note==='งานแล้วเสร็จ รอส่งมอบงาน'){e.note='งานแล้วเสร็จ รอส่งมอบงาน';}}}else if(actualVal<100){if(e.note==='งานแล้วเสร็จ รอส่งมอบงาน'){e.note='';}}if(k==='payment'){e.payment=value;if(value==='เบิกจ่ายแล้ว'){e.paymentDate||=reportObj?.reference||today();e.note=paymentNote(e);}else if(value==='รอเบิกจ่าย'){e.paymentDate='';e.note='รอเบิกจ่าย';}else if(value==='รอส่งมอบงาน'){e.paymentDate='';if(actualVal===100){e.note='งานแล้วเสร็จ รอส่งมอบงาน';}else if(e.note==='รอเบิกจ่าย'||e.note==='งานแล้วเสร็จ รอส่งมอบงาน'||e.note?.startsWith('เบิกจ่ายแล้ว วันที่ ')){e.note='';}}}if(k==='paymentDate'){if(!value&&e.payment==='เบิกจ่ายแล้ว')throw Error('กรุณาเลือกวันที่เบิกจ่าย');if(value)e.note=paymentNote(e);}}
/** @param {object} entry Persisted weekly entry. @returns {{stage: string, label: string, action: string}} Current open-report lifecycle controls. */
export function openWeeklyLifecycle(entry){
 if(Number(entry.actual)!==100)return {stage:'ongoing',label:'ระหว่างดำเนินการ',action:''};
 if(entry.payment==='เบิกจ่ายแล้ว')return {stage:'paid',label:'เบิกจ่ายแล้ว',action:''};
 if(isValidISODate(entry.deliveryDate)&&isValidISODate(entry.acceptanceDate)&&entry.deliveryDate<=entry.acceptanceDate)
  return {stage:'pay',label:'รอเบิกจ่าย',action:'บันทึกวันเบิกจ่าย'};
 return {stage:'deliver',label:'รอส่งมอบงาน',action:'บันทึกส่งมอบ–ตรวจรับ'};
}

/**
 * @param {object} entry Persisted open-report entry, never modified in place.
 * @param {object} patch Explicit user edits from one accepted save.
 * @param {object} previous Previous weekly entry for cumulative progress.
 * @returns {object} Complete entry including validated lifecycle changes.
 */
export function needsArchivePaymentDateRepair(entry){
 return !!entry && openWeeklyLifecycle(entry).stage==='paid' && (!isValidISODate(entry.paymentDate) ||
  (isValidISODate(entry.acceptanceDate) && entry.paymentDate<entry.acceptanceDate));
}

export function applyOpenWeeklyEntryPatch(entry,patch,previous,{archivePaymentRepair=false}={}){
 const has=key=>Object.hasOwn(patch,key),stage=openWeeklyLifecycle(entry).stage;
 if(archivePaymentRepair&&(!needsArchivePaymentDateRepair(entry)||!has('paymentDate')||Object.keys(patch).length!==1))
  throw Error('รายการนี้ไม่ต้องซ่อมวันที่เบิกจ่ายแล้ว กรุณาตรวจข้อมูลล่าสุด');
 if(has('payment'))throw Error('สถานะจะเปลี่ยนตามวันที่ที่บันทึก');
 const next={...entry,...patch};
 const progress=has('actual')||has('weekly');
 if(has('actual')&&!has('weekly'))next.weekly=+(Number(next.actual)-Number(previous?.actual||0)).toFixed(2);
 else if(has('weekly')&&!has('actual'))next.actual=+(Number(previous?.actual||0)+Number(next.weekly)).toFixed(2);
 const paymentChanged=has('paymentDate'),handoverChanged=has('deliveryDate')||has('acceptanceDate');
 if(progress&&Number(next.actual)!==100&&(stage==='paid'||stage==='pay'))
  throw Error('แก้ผลงานต่ำกว่า 100% ไม่ได้หลังบันทึกส่งมอบและตรวจรับแล้ว');
 if(paymentChanged){
  if((stage!=='pay'&&!archivePaymentRepair)||handoverChanged||Number(next.actual)!==100)throw Error('กรุณาบันทึกส่งมอบและตรวจรับก่อนเบิกจ่าย');
  if(!isValidISODate(next.paymentDate))throw Error('กรุณาเลือกวันที่เบิกจ่าย');
  next.payment='เบิกจ่ายแล้ว';
  next.note=paymentNote(archivePaymentRepair?next:{...next,note:''});
 }else if(handoverChanged){
  if(stage!=='deliver'||Number(next.actual)!==100)throw Error('ยังไม่ถึงขั้นบันทึกส่งมอบและตรวจรับ');
  if(!isValidISODate(next.deliveryDate)||!isValidISODate(next.acceptanceDate))throw Error('กรุณาเลือกทั้งวันส่งมอบและวันตรวจรับ');
  next.payment='รอเบิกจ่าย';
  next.note='รอเบิกจ่าย';
 }else if(progress&&Number(entry.actual)!==100&&Number(next.actual)===100&&entry.payment!=='เบิกจ่ายแล้ว'){
  next.payment='รอส่งมอบงาน';
  next.note='งานแล้วเสร็จ รอส่งมอบงาน';
 }else if(progress&&Number(next.actual)<100&&entry.note==='งานแล้วเสร็จ รอส่งมอบงาน'&&!has('note')){
  next.note='';
 }
 validateDates(next);
 validateEntry(next,progress||archivePaymentRepair?(previous??{actual:0}):undefined);
 return next;
}
export const fundingName=(s,id)=>s.fundingSources?.find(x=>x.id===id)?.name||(id==='PROVINCE'?'งบจังหวัด':'กรมทางหลวง');
export function reportTitle(s,r,year,{includeDraftMark=true}={}){const cfg=r.settingsSnapshot||s.settings,group=r.funding||s.activeFunding||'DOH',title=s.settings.reportForms?.[group]?.title||cfg.reportTitles?.[group]||s.settings.reportTitles?.[group]||(group==='DOH'?cfg.title:'รายงานความก้าวหน้างานงบจังหวัด');return title.replace(/(?:กลุ่มงบ\s*)?(?:งบกรมทางหลวง|กรมทางหลวง|งบจังหวัด)/g,'').replace(/(?:พ\.?ศ\.?\s*)?25\d{2}|(?<=พรบ\.)\d{2}/g,'').trim()+' '+year+' '+cfg.organization+(r.locked||!includeDraftMark?'':' (ฉบับร่าง)');}

export function parsePaymentDate(note){const m=String(note||'').match(/วันที่\s*(\d{1,2})\s+([^\s]+)\s+(\d{4})/);if(!m)return '';const months=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];const month=months.indexOf(m[2]==='พฤภาคม'?'พฤษภาคม':m[2])+1;if(!month)return '';const date=String(+m[3]-543)+'-'+String(month).padStart(2,'0')+'-'+m[1].padStart(2,'0');return !Number.isNaN(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date?date:'';}

function nextWeek(state,year,funding){const eligible=state.reports.filter(r=>(r.funding||'DOH')===funding&&(r.year===year||(!r.year&&Object.keys(r.entries).some(id=>state.projects.some(p=>p.id===id&&p.year===year)))));return Math.max(0,...eligible.map(r=>Number(String(r.title||'').match(/(?:รอบที่|สัปดาห์ที่)\s*(\d+)/)?.[1]||0)))+1;}

export const statusKey=e=>!complete(e)?'ongoing':e.payment==='เบิกจ่ายแล้ว'?'paid':e.payment==='รอเบิกจ่าย'?'pay':'deliver';
/** @param {string} value ISO CE calendar day. @returns {boolean} True only for real dates. No side effects. */
export function isValidISODate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
/** @param {object} record Registry financial input. @returns {void} Throws before a write; no mutation. */
export function validateFinancialAmounts(record){for(const key of ['contractValue','actualCost']){const value=record?.[key];if(value!==undefined&&value!==null&&value!==''&&(!Number.isFinite(Number(value))||Number(value)<0))throw Error('วงเงินและยอดเบิกจ่ายต้องเป็นตัวเลขไม่ติดลบ');}const budget=record?.contractValue,paid=record?.actualCost;if(budget!==undefined&&budget!==null&&budget!==''&&paid!==undefined&&paid!==null&&paid!==''&&Number(paid)>Number(budget)+.011)throw Error('ยอดเบิกจ่ายต้องไม่เกินวงเงินสัญญา กรุณาตรวจวงเงินและยอดจริง');}
export function validateDates(e,endDate){if(typeof e==='string'){if(!isValidISODate(e)||!isValidISODate(endDate)||endDate<e)throw Error('วันเริ่มและวันสิ้นสุดไม่ถูกต้อง');return;}if(!e||typeof e!=='object')throw Error('ข้อมูลวันที่ไม่ถูกต้อง');for(const k of ['paymentDate','deliveryDate','acceptanceDate'])if(e[k]&&!isValidISODate(e[k]))throw Error('รูปแบบวันที่ไม่ถูกต้อง');if(e.deliveryDate&&e.acceptanceDate&&e.acceptanceDate<e.deliveryDate)throw Error('วันที่ตรวจรับต้องไม่น้อยกว่าวันที่ส่งมอบ');if(e.acceptanceDate&&e.paymentDate&&e.payment==='เบิกจ่ายแล้ว'&&e.paymentDate<e.acceptanceDate)throw Error('วันที่เบิกจ่ายต้องไม่น้อยกว่าวันที่ตรวจรับ');}
export function amendReport(state,id,patch,at=new Date().toISOString()){
 const s=clone(state),r=s.reports.find(x=>x.id===id);if(!r)throw Error('ไม่พบรายงาน');const before=clone(r),affected=[];let any=false;
 const prior=(id,date)=>s.reports.filter(x=>x.id!==r.id&&x.end&&date&&x.end<date&&x.entries[id]).sort((a,b)=>b.end.localeCompare(a.end))[0]?.entries[id];
 for(const [pid,change]of Object.entries(patch)){const e=r.entries[pid];if(!e)throw Error('ไม่พบสัญญาในรายงาน');if(Object.keys(change).some(k=>!['plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'].includes(k)))throw Error('ช่องแก้ไขไม่ถูกต้อง');const old=clone(e);Object.assign(e,change);const prev=prior(pid,r.start);const actualChanged=Number(e.actual)!==Number(old.actual),weeklyChanged=Number(e.weekly)!==Number(old.weekly);
 if(actualChanged||weeklyChanged){if(!r.start||!r.end)throw Error('รายงานไม่มีช่วงวันที่ จึงยังแก้เปอร์เซ็นต์ย้อนหลังไม่ได้');if(actualChanged)e.weekly=+(Number(e.actual)-Number(prev?.actual||0)).toFixed(2);else e.actual=+(Number(prev?.actual||0)+Number(e.weekly)).toFixed(2);validateEntry(e,prev||{actual:0});}
 validateEntry(e);validateDates(e);if(e.payment==='เบิกจ่ายแล้ว'&&e.paymentDate)e.note=paymentNote(e);else if(old.payment==='เบิกจ่ายแล้ว'&&e.payment!=='เบิกจ่ายแล้ว'&&e.note?.startsWith('เบิกจ่ายแล้ว วันที่ '))e.note='';
 if(JSON.stringify(e)!==JSON.stringify(old))any=true;
 if(Number(e.actual)!==Number(old.actual)){let prevActual=Number(e.actual);for(const next of s.reports.filter(x=>x.end&&x.end>r.end&&x.entries[pid]).sort((a,b)=>a.end.localeCompare(b.end))){const n=next.entries[pid],weekly=+(Number(n.actual)-prevActual).toFixed(2);if(weekly<0||weekly>100)throw Error('ผลงานสะสมใหม่มากกว่าสัปดาห์ถัดไป กรุณาตรวจผลงานสะสมให้สอดคล้องกัน');if(weekly!==Number(n.weekly)){n.weekly=weekly;next.modifiedAt=at;next.amendedVersion=(next.amendedVersion||0)+1;affected.push(next.id);}prevActual=Number(n.actual);}}
 }
 if(!any)throw Error('ยังไม่มีข้อมูลเปลี่ยนแปลง');r.modifiedAt=at;r.amendedVersion=(r.amendedVersion||0)+1;

 if(s.contractRegistry)for(const [pid,change]of Object.entries(patch)){const isLatest=!s.reports.some(later=>later.end>r.end&&later.entries?.[pid]);syncContractDates(s,pid,r.entries[pid],Object.keys(change).filter(k=>isLatest||!['note','payment'].includes(k)));}
 s.amendments||=[];s.amendments.unshift({id:uid(),reportId:id,at,beforeEntries:before.entries,afterEntries:clone(r.entries),affectedReports:[...new Set(affected)]});s.amendments=s.amendments.slice(0,100);
 s.audit.unshift({id:uid(),at,action:'แก้ไขรายงานย้อนหลัง '+r.title});return s;
}


// ==================== 4. MASTER DATA UI ====================
// This module receives UI and persistence callbacks; no separate database state.
// Shared 24px action glyphs. Soft inset planes add depth without changing the silhouette.
const ACTION_GLYPHS=Object.freeze({
 previous:'<path d="m15 6-6 6 6 6"/>',sort:'<path d="m8 8 4-4 4 4m-8 8 4 4 4-4"/>',
 warning:'<path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18m-13 5 2.5 2.5L16 13"/>',
 next:'<path d="m9 6 6 6-6 6"/>',
 street:'<circle cx="12" cy="5" r="2"/><path d="M6 11l6-2 6 2m-6-2v5m0 0-4 6m4-6 4 6"/>',
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
 map:'<path d="M3.4 6.4 9 3.6v14l-5.6 2.8zM15 6.4l5.6-2.8v14L15 20.4z" fill="currentColor" fill-opacity=".24" stroke="none"/><path d="m3.4 6.4 5.6-2.8 6 2.8 5.6-2.8v14L15 20.4l-6-2.8-5.6 2.8zM9 3.6v14m6-11.2v14"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/>',
 eye:'<path d="M2.3 12Q6.1 6 12 6t9.7 6Q17.9 18 12 18t-9.7-6Z" fill="currentColor" fill-opacity=".13"/><circle cx="12" cy="12" r="3.35" fill="currentColor" fill-opacity=".28"/><circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/>',
 open:'<path d="M7 17 17 7M7 7h10v10"/>',
 add:'<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".13" stroke="none"/><path d="M12 5v14M5 12h14"/>',
 edit:'<path d="m3.5 15.8 11-11 4.7 4.7-11 11-4.7.9z" fill="currentColor" fill-opacity=".22"/><path d="m14.5 4.8 1-1a2 2 0 0 1 2.8 0l1.9 1.9a2 2 0 0 1 0 2.8l-1 1m-6.2-3.2 4.7 4.7m-14.2 4.8 3.8 3.8"/>',
 delete:'<path d="M5 6.5 6.1 20h11.8L19 6.5" fill="currentColor" fill-opacity=".2"/><path d="M3 6.5h18m-12-2h6m-5 5.5v6.5m4-6.5v6.5"/>',
 transfer:'<path d="M4 7h15m-4-4 4 4-4 4m5 6H5m4-4-4 4 4 4"/>',
 archive:'<path d="M3 3h18v5H3zM5 8v13h14V8m-10 4h6"/>',
 import:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 export:'<path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
 select:'<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" fill-opacity=".13"/><path d="m8 12 3 3 5-6"/>',
 confirm:'<path d="m4 12 5 5L20 6"/>',
 save:'<path d="M4 3h13l4 4v14H3V3h1Zm3 0v6h9V3M7 21v-8h10v8"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 print:'<rect x="6" y="3" width="12" height="5"/><path d="M6 17H3V8h18v9h-3M6 14h12v7H6zM6 11h.01"/>',retry:'<path d="M20 10a8 8 0 1 0-2 8m2-13v5h-5"/>',
 tools:'<path d="M4 7h7m4 0h5M4 17h3m4 0h9"/><circle cx="13" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
});
export const miniIcon=name=>Object.hasOwn(ACTION_GLYPHS,name)?'<svg class="pn-action-glyph" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ACTION_GLYPHS[name]+'</svg>':'';
const ICON_ACTIONS=Object.freeze({date:['calendar','บันทึกวันที่'],map:["map","ดูบนแผนที่"],detail:["eye","ดูรายละเอียด"],edit:["edit","แก้ไข"],delete:["delete","ลบ"],close:["close","ปิด"],preview:["archive","ดูตัวอย่างรายงาน"],open:["open","เปิดข้อมูลรายสัปดาห์"]});
export function renderIconAction(action,attribute,value,options={}){
 const [icon,defaultLabel]=ICON_ACTIONS[action];
 const label=esc(options.label??defaultLabel),extra=options.className?' '+esc(options.className):'';
 const data=value===undefined?attribute:attribute+`="${esc(value)}"`;
 return `<button type="button" class="btn pn-icon-action${extra}"${options.text?' data-pn-icon-label':''} data-pn-icon-action="${action}" ${data} aria-label="${label}" title="${label}">${miniIcon(icon)}${options.text?'<span>'+esc(options.text)+'</span>':''}</button>`;
}
const MODAL_ACTIONS=Object.freeze({close:['close','ปิด'],cancel:['close','ยกเลิก'],confirm:['confirm','ยืนยัน','primary'],save:['save','บันทึก','primary'],add:['add','เพิ่ม','primary'],edit:['edit','แก้ไข'],delete:['delete','ลบ','danger'],detail:['eye','ดูรายละเอียด'],preview:['eye','ดูตัวอย่าง'],open:['open','เปิด'],import:['import','นำเข้า'],export:['export','ส่งออก'],print:['print','พิมพ์'],calendar:['calendar','เลือกวันที่'],date:['calendar','เลือกวันที่'],previous:['previous','ก่อนหน้า'],next:['next','ถัดไป'],clear:['close','ล้าง'],tools:['tools','เครื่องมือ'],retry:['retry','ลองอีกครั้ง'],archive:['archive','เก็บรายงาน'],transfer:['transfer','ย้าย'],select:['select','เลือก'],map:['map','ดูบนแผนที่'],sort:['sort','เรียงข้อมูล']});
/** Native modal button with an explicit glyph, semantic variant and stable visible label; the caller owns handlers and form state. */
export function renderModalAction(kind,{label,type='button',hook,value,variant,disabled=false,iconOnly=false,id,className,form,describedBy,expanded,hidden=false}={}){
 if(!Object.hasOwn(MODAL_ACTIONS,kind)||!['button','submit','reset'].includes(type)||(hook&&!/^data-[a-z][a-z0-9-]*$/.test(hook)))throw Error('Invalid modal action');
 const [icon,defaultLabel,defaultVariant]=MODAL_ACTIONS[kind],text=esc(String(label??'').trim()||defaultLabel),tone=variant??defaultVariant;
 if(tone&&!['neutral','primary','danger'].includes(tone))throw Error('Invalid modal action variant');
 const data=hook?' '+hook+(value===undefined?'':'="'+esc(value)+'"'):'';
 const attrs=Object.entries({id,form,'aria-describedby':describedBy,'aria-expanded':expanded}).filter(([,v])=>v!=null).map(([name,v])=>' '+name+'="'+esc(v)+'"').join('');
 return `<button type="${type}" class="btn pn-modal-action${tone&&tone!=='neutral'?' '+tone:''}${className?' '+esc(className):''}" data-modal-action="${kind}"${iconOnly?' data-modal-icon-only':''}${data}${attrs}${hidden?' hidden':''}${disabled?' disabled':''} aria-label="${text}"${iconOnly?' title="'+text+'"':''}>${miniIcon(icon)}${iconOnly?'':'<span data-action-label>'+text+'</span>'}</button>`;
}
/** Retain shared decorative glyphs and keep the accessible label synchronized while a workflow changes state. */
export function setModalActionLabel(button,label){const span=button.querySelector('[data-action-label]');if(span)span.textContent=label;else if(!button.hasAttribute('data-modal-icon-only'))button.textContent=label;if(button.hasAttribute('aria-label'))button.setAttribute('aria-label',label);if(button.hasAttribute('title'))button.title=label;}

// Shared native confirmation for forms and details that must stay open on cancel.
export function askActionConfirmation(parent,{kind='save',title,message,confirmText,danger=false,opener=document.activeElement}={}){
 const popup=document.createElement('dialog');popup.className='pn-action-confirmation';popup.dataset.confirmActionPopup=kind;
 if(kind==='archive-delete')popup.dataset.archiveDeleteConfirm='';
 popup.setAttribute('aria-labelledby','pn-action-confirm-title');
 const cancelAttr=kind==='archive-delete'?'data-archive-delete-cancel':'data-action-confirm-cancel';
 const submitAttr=kind==='archive-delete'?'data-archive-delete-submit':'data-action-confirm-submit';
 popup.innerHTML='<div class="dialog-head"><h2 id="pn-action-confirm-title">'+esc(title)+'</h2>'+renderModalAction('close',{hook:'data-action-confirm-close',label:'ปิดหน้าต่างยืนยัน',iconOnly:true})+'</div><div class="dialog-body">'+message+'<div class="dialog-actions">'+renderModalAction('cancel',{hook:cancelAttr})+renderModalAction(danger?'delete':kind==='save'?'save':'confirm',{hook:submitAttr,label:confirmText??'ยืนยัน',variant:danger?'danger':'primary'})+'</div></div>';
 const cancel=popup.querySelector('['+cancelAttr+']'),submit=popup.querySelector('['+submitAttr+']');
 return new Promise(resolve=>{
  let done=false;
  const finish=ok=>{if(done)return;done=true;parent?.removeEventListener('close',parentClosed);if(popup.open)popup.close();popup.remove();resolve(ok);if(!ok)requestAnimationFrame(()=>{if(parent?.open&&opener?.isConnected&&!opener.disabled)opener.focus({preventScroll:true});else if(parent?.open)parent.querySelector('[data-close]')?.focus({preventScroll:true});});};
  const parentClosed=()=>finish(false);
  popup.addEventListener('close',()=>finish(false),{once:true});
  popup.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();finish(false);});
  popup.querySelector('[data-action-confirm-close]').onclick=()=>finish(false);cancel.onclick=()=>finish(false);submit.onclick=()=>finish(true);
  parent?.addEventListener('close',parentClosed,{once:true});
  try{(parent?.open?parent:document.body).append(popup);popup.showModal();cancel.focus({preventScroll:true});}catch{finish(false);}
 });
}

// The same pictograms and presentation for standalone management buttons.
const CATALOG_ACTIONS=Object.freeze({
 add:['data-catalog-add','เพิ่ม','add','primary'],
 edit:['data-catalog-edit','แก้ไข','edit','edit'],
 delete:['data-catalog-delete','ลบ','delete','danger'],
 transfer:['data-transfer-contractor','ย้ายไปใช้ผู้รับจ้างที่ถูกต้อง','transfer','transfer'],
});
function catalogManagementButton(action,esc,id,label){
 const [attribute,defaultLabel,icon,tone]=CATALOG_ACTIONS[action];
 const text=esc(label??defaultLabel);
 if(action==='edit'||action==='delete')return renderIconAction(action,attribute,id,{label:label??defaultLabel,className:'icon-button pn-catalog-icon pn-catalog-tone-'+tone});
 const iconOnly=action!=='add';
 const data=attribute+(iconOnly?'="'+esc(id)+'"':'');
 return `<button type="button" class="${iconOnly?'icon-button pn-catalog-icon':'btn primary pn-catalog-action'} pn-catalog-tone-${tone}" ${data} aria-label="${text}" title="${text}">${miniIcon(icon)}${iconOnly?'':'<span>'+text+'</span>'}</button>`;
}
export const isMasterUsed=(s,key,id)=>{const ref={contractors:'contractorId',supervisors:'supervisorId',workNames:'workNameId',workTypes:'workTypeId',workCodes:'workCodeId',budgetAccounts:'budgetAccountId'}[key];return (key==='supervisors'&&(s.contractRegistry||[]).some(r=>[...(r.committeeIds||[]),...(r.supervisorIds||[]),...(r.personnelAssignments||[]).map(a=>a.personId)].includes(id)))||[...(s.projects||[]),...(s.contractRegistry||[])].some(x=>x?.[ref]===id)||(key==='workTypes'&&(s.workNames||[]).some(x=>x.typeId===id))||(key==='workCodes'&&(s.workNames||[]).some(x=>x.codeIds?.includes(id)));};
// Preview ownership is bound to the selected browser file and the current dialog form.
export function csvPreviewSession(form,input){
 let generation=0,ready=null;
 const dialog=form.closest('dialog'),invalidate=()=>{generation++;ready=null;};
 dialog?.addEventListener('close',invalidate,{once:true});
 const connected=()=>form.isConnected&&dialog?.open===true;
 const current=t=>Boolean(t&&t.generation===generation&&connected()&&input.files[0]===t.file);
 return {
  begin(){ready=null;return {generation:++generation,file:input.files[0]};},
  invalidate,
  clear(){ready=null;},
  current,
  show(t){if(!current(t))return false;ready=t;return true;},
  require(t){if(ready!==t||!current(t))throw Error('ไฟล์หรือข้อมูลตัวอย่างเปลี่ยน กรุณาอ่านไฟล์และตรวจใหม่ก่อนนำเข้า');},
 };
}
export async function commitCSVForm(button,task,onError){
 const form=button.closest('form');if(form.getAttribute('aria-busy')==='true')return;const label=button.textContent,controls=[...form.querySelectorAll('button,input,select')].map(el=>[el,el.disabled]);
 form.setAttribute('aria-busy','true');for(const [el]of controls)el.disabled=true;
 let status=form.querySelector('.form-status');if(!status){status=document.createElement('p');status.className='form-status hint';status.setAttribute('role','status');status.setAttribute('aria-live','polite');form.append(status);}status.textContent='กำลังบันทึกข้อมูลที่เปลี่ยน กรุณารอสักครู่…';button.textContent='กำลังบันทึก…';
 const error=form.querySelector('.form-error');if(error)error.textContent='';
 try{await task();}catch(e){const uncertain=['AbortError','TimeoutError'].includes(e.name)||/Failed to fetch|network|fetch failed/i.test(e.message);operationFeedback('error',{problem:e,retry:uncertain?undefined:()=>button.click()});status.textContent=uncertain?'ยังยืนยันผลบันทึกไม่ได้ กรุณาตรวจข้อมูลล่าสุดก่อนนำเข้าซ้ำ':'บันทึกไม่สำเร็จ กรุณาตรวจข้อความด้านล่าง';let el=(form.id==='contract-form'?$('#modal .dialog-footer > .form-error'):null)||form.querySelector(':scope > .form-error');if(!el){el=document.createElement('p');el.className='form-error';el.setAttribute('role','alert');form.append(el);}el.textContent=e.message+(uncertain?' · ปิดหน้าต่างนี้แล้วโหลดข้อมูลล่าสุด เพื่อตรวจว่ารายการถูกบันทึกแล้วหรือไม่':'');el.tabIndex=-1;el.focus();onError?.(e);}finally{form.removeAttribute('aria-busy');for(const [el,disabled]of controls)el.disabled=disabled;button.textContent=label;}
}
export function catalogUI(api){
 const {getState,esc,mutate,modal,field,buttons,selectField}=api;
 const labels={...masterLabels,roadSections:'ทางหลวงและตอนควบคุม'};
 let tab='contractors',query='',catalogPage=1;
 const used=isMasterUsed;
 const roadRows=()=>typeof api.getRoadCatalog==='function'?api.getRoadCatalog():[];
 const codeMatches=(code,tok)=>typeof highwayCodeMatches==='function'?highwayCodeMatches(code,tok):String(code||'').trim().replace(/^0+(?=\d)/,'').toLowerCase()===String(tok||'').trim().replace(/^0+(?=\d)/,'').toLowerCase();
 function html(){const s=getState(),q=query.toLowerCase(),roads=roadRows(),rows=sortCatalogRows((tab==='years'?s.years.map(y=>({id:y,name:String(y),dataChange:s.settings.yearChanges?.[y],reviewedAt:s.settings.dataReviews?.['years/'+y]?.at})):tab==='roadSections'?roads.map(x=>({...x,name:[x.routeNumber,x.controlSection,x.sectionName,x.kmRangeLabel].filter(Boolean).join(' ')})):s[tab]).filter(x=>{if(!q)return true;if(tab==='roadSections'){const tokens=query.trim().split(/[\s/]+/).filter(Boolean),hay=[x.routeNumber,x.controlSection,x.sectionName,x.kmRangeLabel].filter(Boolean).join(' ').toLowerCase();return tokens.every(tok=>hay.includes(tok.toLowerCase())||codeMatches(x.routeNumber,tok)||codeMatches(x.controlSection,tok));}return [x.name,x.code,x.address,x.phone,...(x.codeIds||[]).map(id=>s.workCodes.find(c=>c.id===id)?.name)].join(' ').toLowerCase().includes(q);}),s,tab);const maxPage=Math.max(1,Math.ceil(rows.length/tableSize('catalog')));catalogPage=Math.min(catalogPage,maxPage);const work=tab==='workNames',contact=tab==='contractors',road=tab==='roadSections';const prevChev='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>',nextChev='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';return `${importResultCard(s,tab)}<div class="card basic-data"><div class="catalog-nav"><button type="button" class="catalog-arrow" data-catalog-scroll="-1" aria-label="เลื่อนหมวดไปทางซ้าย">${prevChev}</button><div class="tabs catalog-tabs" aria-label="หมวดข้อมูลพื้นฐาน">${Object.entries(labels).filter(([k])=>k!=='workCodes').map(([k,v])=>{const cnt=k==='years'?s.years.length:k==='roadSections'?roads.length:(s[k]||[]).length;return `<button type="button" data-catalog-tab="${k}" class="${k===tab?'active':''}">${k==='workNames'?'รหัสงานและชื่องาน':v} <b>${cnt}</b></button>`;}).join('')}<button type="button" id="depreciation-reference">ตารางค่าเสื่อมราคา</button><button type="button" id="work-catalog-reference">หมวดรหัสงานกรมทางหลวง</button></div><button type="button" class="catalog-arrow" data-catalog-scroll="1" aria-label="เลื่อนหมวดไปทางขวา">${nextChev}</button></div><div class="table-top"><input id="catalog-search" class="search" aria-label="ค้นหาข้อมูลพื้นฐาน" placeholder="ค้นหา${labels[tab]}" value="${esc(query)}"><div class="actions">${fileOperationsMenu('catalog')}${catalogManagementButton('add',esc,null,'เพิ่ม'+labels[tab])}</div></div>${work?`<div class="notice">ชื่องานหนึ่งรายการใช้รหัสงานหนึ่งรหัส รายการเดิมที่ยังไม่จับคู่จะแสดงรอระบุรหัสงาน <button type="button" class="text-link" data-unused-work-codes>รหัสที่ยังไม่จับคู่ ${s.workCodes.filter(c=>!s.workNames.some(w=>w.codeIds?.includes(c.id))).length} รายการ</button></div>`:''}<div class="table-scroll"><table class="catalog-table" data-table-owner="catalog" data-column-values="${esc(JSON.stringify(rows.map(x=>road?[x.routeNumber,x.controlSection,[x.sectionName,x.kmRangeLabel].filter(Boolean).join(' · ')]:work?[x.name,s.workCodes.find(c=>c.id===x.codeIds?.[0])?.name,s.workTypes.find(t=>t.id===x.typeId)?.name]:contact?[x.name,x.address,x.phone]:tab==='supervisors'?[x.name,x.position]:[x.name])))}" data-selection-key="catalog:${tab}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>String(x.id))))}"><thead><tr><th>${road?'ทางหลวง':tab==='years'?'ปีงบประมาณ':work?'ชื่องาน':labels[tab]}</th>${road?'<th>ตอนควบคุม</th><th>ชื่อตอน</th>':work?'<th>รหัสงาน</th><th>ประเภทงาน</th>':''}${contact?'<th>ที่อยู่</th><th>โทรศัพท์</th>':''}${tab==='supervisors'?'<th>ตำแหน่งปัจจุบัน</th>':''}<th>จัดการ</th></tr></thead><tbody>${rows.slice((catalogPage-1)*tableSize('catalog'),catalogPage*tableSize('catalog')).map(x=>`<tr data-select-id="${x.id}"><td>${contact?`<div class="pn-contractor-identity"><div class="pn-contractor-name"><strong>${esc(x.name)}</strong>${x.needsNameReview?'<span class="pill warn">รอตรวจชื่อ</span>':''}</div><div class="pn-contractor-review">${dataChangeBadge(x)}</div></div>`:`<strong>${esc(road?x.routeNumber:x.name)}</strong>${x.needsNameReview?'<span class="pill warn">รอตรวจชื่อ</span>':''}<div>${dataChangeBadge(x)}</div>`}</td>${road?`<td>${esc(x.controlSection)}</td><td>${esc(x.sectionName)}${x.kmRangeLabel?`<div class="sub">${esc(x.kmRangeLabel)}</div>`:''}</td>`:''}${work?`<td>${esc(s.workCodes.find(c=>c.id===x.codeIds?.[0])?.name||'รอระบุรหัสงาน')}${x.codeIds?.[0]?`<br><button type="button" class="text-link" data-asset-rule="${esc(x.codeIds[0])}">กฎค่าเสื่อม พ.3-01</button>`:''}</td><td>${esc(s.workTypes.find(t=>t.id===x.typeId)?.name||'–')}</td>`:''}${contact?`<td class="contact-address">${esc(x.address||'–')}</td><td>${esc(x.phone||'–')}</td>`:''}${tab==='supervisors'?`<td>${esc(x.position||'ยังไม่ระบุ')}</td>`:''}<td><div class="actions">${contact?`${catalogManagementButton('transfer',esc,x.id)}`:''}${catalogManagementButton('edit',esc,x.id)}${catalogManagementButton('delete',esc,x.id)}</div></td></tr>`).join('')||'<tr><td colspan="7" class="empty">ยังไม่มีรายการ กดเพิ่มเพื่อเริ่มต้น</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${catalogPage} / ${maxPage}</span><div class="actions"><button type="button" class="btn" data-master-page="${catalogPage-1}" ${catalogPage===1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-master-page="${catalogPage+1}" ${catalogPage===maxPage?'disabled':''}>ถัดไป</button></div></div></div>`;}
 function edit(id,presetCode=''){const s=getState(),key=tab;if(key==='roadSections')return api.editRoad(id);if(key==='years'){if(id)return modal('ปีงบประมาณ',`<p>ปี ${esc(id)} เป็นรหัสอ้างอิงของสัญญาและรายงาน หากต้องการปีอื่นให้เพิ่มปีใหม่</p>`);return api.addYear();}const item=s[key].find(x=>x.id===id),work=key==='workNames';modal((item?'แก้ไข':'เพิ่ม')+labels[key],`<form id="catalog-form"${['workTypes','budgetAccounts'].includes(key)?' data-compact-entry-form':''}>${dataChangeBadge(item)}${item?.dataChange?.at?`<p class="sub">แก้ไขล่าสุด ${esc(new Date(item.dataChange.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}))}</p>`:''}<div class="form-grid">${field(labels[key],'name',item?.name||'','text','required maxlength="300"')}${key==='contractors'?field('ที่อยู่','address',item?.address||'','textarea','maxlength="2000"')+field('เบอร์โทรศัพท์','phone',item?.phone||'','tel','maxlength="80"'):''}${key==='supervisors'?field('ตำแหน่งปัจจุบัน','position',item?.position||''):''}${key==='contractors'?field('ชื่อจากไฟล์ที่ใช้แทนกันได้ (บรรทัดละชื่อ)','aliases',(item?.aliases||[]).join('\n'),'textarea')+`<label class="field"><input type="checkbox" name="nameVerified" ${!item?.needsNameReview?'checked':''}> ตรวจสอบชื่อผู้รับจ้างแล้ว</label>`:''}${work?field('รหัสงาน','workCode',s.workCodes.find(c=>c.id===item?.codeIds?.[0])?.name||presetCode,'text',`${item&&!item.codeIds?.length?'':'required'} list="work-code-options" maxlength="100"`)+`<datalist id="work-code-options">${s.workCodes.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist>`+selectField('ประเภทงาน','typeId',[{value:'',label:'ยังไม่ระบุ'},...s.workTypes.map(t=>({value:t.id,label:t.name}))],item?.typeId||''):''}</div><p class="form-error" role="alert"></p>${buttons()}</form>`,f=>mutate((item?'แก้ไข':'เพิ่ม')+labels[key],next=>{const name=String(f.get('name')).trim();if(!name)throw Error('กรุณาระบุชื่อ');if(next[key].some(x=>x.id!==id&&x.name===name))throw Error('ชื่อซ้ำกับรายการเดิม');let x=next[key].find(x=>x.id===id);if(!x){x={id:key.toUpperCase()+'-'+uid(),name};next[key].push(x);}const priorName=x.name;x.name=name;delete x.archived;if(key==='supervisors')x.position=String(f.get('position')||'').trim();if(key==='contractors'){x.aliases=[];for(const alias of [...String(f.get('aliases')||'').split(/\n+/),...(priorName!==name?[priorName]:[])])rememberContractorAlias(next,x.id,alias);x.needsNameReview=!f.has('nameVerified');}if(key==='contractors'){x.address=String(f.get('address')||'').trim();x.phone=String(f.get('phone')||'').trim();}if(work){const code=String(f.get('workCode')||'').trim();if(!code&&!item)throw Error('กรุณาระบุรหัสงาน');let c=next.workCodes.find(c=>c.name===code);if(code&&!c){c={id:'WORKCODES-'+uid(),name:code};next.workCodes.push(c);}if(c&&next.workNames.some(w=>w.id!==x.id&&w.codeIds?.includes(c.id)))throw Error('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');x.codeIds=c?[c.id]:[];x.typeId=String(f.get('typeId')||'');}assignMasterCodes(next);updateMasterReferences(next,key,x);}));}

 function csvImport(){if(tab==='roadSections')return api.importRoads();let preview=[];const key=tab;modal('นำเข้า CSV · '+labels[key],`<form id="master-import"><label class="field">ไฟล์ CSV<input id="master-file" type="file" accept=".csv" required></label>${renderModalAction('preview',{id:'master-read',label:'อ่านและตรวจข้อมูล'})}<div id="master-preview"></div><p class="form-error" role="alert"></p></form>`);const form=document.querySelector('#master-import'),input=form.querySelector('#master-file'),read=form.querySelector('#master-read'),box=form.querySelector('#master-preview'),error=form.querySelector('.form-error'),session=csvPreviewSession(form,input);const clear=()=>{preview=[];box.replaceChildren();error.textContent='';};input.onchange=()=>{session.invalidate();clear();read.disabled=false;};read.onclick=async()=>{const ticket=session.begin(),f=ticket.file;clear();read.disabled=true;try{if(!f)throw Error('เลือกไฟล์ CSV ก่อน');if(f.size>10000000)throw Error('ไฟล์ต้องไม่เกิน10MB');const source=await f.text();if(!session.current(ticket))return;const currentState=getState(),context=csvPreviewContext(currentState);preview=previewMasterCSV(currentState,key,source).map(x=>({...x,changes:csvPreviewChanges(currentState,key,x,context)}));if(!session.show(ticket))return;const duplicated=preview.filter(x=>x.matchId||x.fileDuplicate).length,bad=preview.filter(x=>x.errors.length).length;document.querySelector('#master-preview').innerHTML=`<div class="notice">อ่าน ${preview.length} รายการ (ซ้ำ ${duplicated}, มีปัญหา ${bad}, แสดงตัวอย่าง 200 แถวแรก) จับคู่ด้วยรหัสรายการ รองรับ ID จากไฟล์เดิม เพิ่มใหม่หรืออัปเดตเฉพาะค่าที่เปลี่ยน รายการนอกไฟล์คงเดิม</div><label class="field">เมื่อชื่อซ้ำ<select id="master-duplicate-policy"><option value="overwrite">บันทึกทับชื่อและรายละเอียดเดิม</option><option value="skip">ข้ามรายการซ้ำ</option></select></label><div class="table-scroll import-scroll"><table data-selection-key="import-master" data-selection-ids="${esc(JSON.stringify(preview.map(x=>String(x.index))))}"><thead><tr><th>รหัส / ชื่อ</th><th>ผลตรวจ / ค่าที่เปลี่ยน</th></tr></thead><tbody>${preview.slice(0,200).map(x=>`<tr data-select-id="${x.index}"><td>${x.code?`<small class="sub">${esc(x.code)}</small><br>`:''}${esc(x.name)}</td><td>${esc(x.errors.join(', ')||(x.fileDuplicate?'ซ้ำในไฟล์ (ข้าม)':x.matchId?'จับคู่รายการเดิม':'เพิ่มรายการใหม่'))}${!x.errors.length&&!x.fileDuplicate?csvChangeHTML(x.changes):''}</td></tr>`).join('')}</tbody></table></div><div class="dialog-actions">${renderModalAction('import',{id:'master-commit',label:'นำเข้าเพิ่ม / อัปเดตข้อมูล',variant:'primary'})}</div>`;api.mountImportSelection(preview,source);const commit=box.querySelector('#master-commit');commit.onclick=async()=>{if(!commit.isConnected||!session.current(ticket))return;await commitCSVForm(commit,async()=>{session.require(ticket);const approved=preview,policy=form.querySelector('#master-duplicate-policy').value,choices=Object.fromEntries(preview.map(x=>[x.index,!api.selectedImportRows(preview.map(x=>x.index)).includes(String(x.index))||x.errors.length||x.fileDuplicate?'skip':x.matchId?policy:'add']));let result;await mutate('นำเข้า CSV '+labels[key],s=>{session.require(ticket);const prior=cloneForMutation(s);result=applyMasterCSV(s,key,approved,choices);if(result.added+result.updated)captureImportResult(s,key,prior,f.name);},{fileName:f.name,format:'CSV'});document.querySelector('#modal').close();api.toast(`เพิ่ม ${result.added} ทับ ${result.updated} ข้าม ${result.skipped} ไม่เปลี่ยน ${result.unchanged}`);},e=>api.toast(e.message,true));};}catch(e){if(session.current(ticket)){error.textContent=e.message;api.toast(e.message,true);}}finally{if(session.current(ticket))read.disabled=false;}};}

 let searchDelay;
 function bind(root=document){root.querySelectorAll('[data-asset-rule]').forEach(b=>b.onclick=()=>withButtonLock(b,async()=>api.editAssetRule(b.dataset.assetRule),e=>api.toast(e.message,true)));root.querySelectorAll('[data-table-size="catalog"]').forEach(el=>el.onchange=()=>{setTableSize('catalog',el.value);catalogPage=1;api.render();});root.querySelector('[data-unused-work-codes]')?.addEventListener('click',()=>{const s=getState(),rows=s.workCodes.filter(c=>!s.workNames.some(w=>w.codeIds?.includes(c.id)));modal('รหัสงานที่รอจับคู่ชื่องาน',rows.length?rows.map(c=>`<p><button type="button" class="text-link" data-pair-work-code="${esc(c.id)}">${esc(c.name)} (เพิ่มชื่องาน)</button></p>`).join(''):'<p>จับคู่ครบแล้ว</p>');root.querySelectorAll('[data-pair-work-code]').forEach(b=>b.onclick=()=>{const code=s.workCodes.find(c=>c.id===b.dataset.pairWorkCode);root.querySelector('#modal').close();edit(undefined,code.name);});});root.querySelector('[data-master-csv-import]')?.addEventListener('click',csvImport);root.querySelector('[data-master-csv-export]')?.addEventListener('click',()=>tab==='roadSections'?api.exportRoads():download(masterCSV(getState(),tab),'ฐานข้อมูล'+labels[tab]+'.csv','text/csv;charset=utf-8'));root.querySelectorAll('[data-master-page]').forEach(b=>b.onclick=()=>{catalogPage=+b.dataset.masterPage;api.render();});root.querySelectorAll('[data-catalog-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.catalogTab;query='';catalogPage=1;api.render();});root.querySelector('[data-catalog-add]')?.addEventListener('click',()=>edit());root.querySelector('#catalog-search')?.addEventListener('input',e=>{if(e.isComposing)return;clearTimeout(searchDelay);const input=e.target;const run=()=>{if(!input.isConnected)return;query=input.value;catalogPage=1;api.refreshCatalog(html());};if(!input.value)run();else searchDelay=setTimeout(run,120);});root.querySelectorAll('[data-catalog-edit]').forEach(b=>b.onclick=()=>edit(b.dataset.catalogEdit));root.querySelectorAll('[data-catalog-delete]').forEach(b=>b.onclick=()=>{const key=tab,id=b.dataset.catalogDelete;if(key==='roadSections')return api.deleteRoad(id);api.confirmAction('ลบ'+labels[key],'ลบได้เมื่อไม่มีข้อมูลอ้างอิง รายงานเดิมจะยังคงอยู่',()=>mutate('ลบ'+labels[key],s=>{if(key==='years'){const y=+id;if(s.years.length===1||s.projects.some(p=>p.year===y)||s.contractRegistry.some(r=>r.year===y)||s.reports.some(r=>r.year===y))throw Error('ยังมีข้อมูลอ้างอิงปีนี้ หรือต้องเหลืออย่างน้อยหนึ่งปี');s.years=s.years.filter(x=>x!==y);}else{if(used(s,key,id))throw Error('ยังมีสัญญาหรือชื่องานอ้างอิงรายการนี้ จึงลบไม่ได้ กรุณาแก้การอ้างอิงก่อน');s[key]=s[key].filter(x=>x.id!==id);}}));});}
 return {html,bind};
}


// Shared selection, file formatting and review semantics.
export function selectedIds(model,ids){return ids.filter(id=>model?.mode==='only'?model.ids.includes(id):!model?.excluded?.includes(id));}
export function selectOne(model,id,checked){model||={mode:'all',excluded:[]};if(model.mode==='only'){model.ids=[...new Set(checked?[...model.ids,id]:model.ids.filter(x=>x!==id))];}else model.excluded=checked?(model.excluded||[]).filter(x=>x!==id):[...new Set([...(model.excluded||[]),id])];return model;}
export function fileDate(value){if(!value)return '';const iso=parseG3Date(value);return iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);}
export function fileDates(value,read=false,key=''){const dateKeys=new Set(['start','end','reference','signedAt','originalEnd','sourceEnd','sourceExtendedEnd','deliveryDate','acceptanceDate','finalPaymentDate','paymentDate','approvedAt','effectiveFrom','acquisitionDate']);if(typeof value==='string'){if(!dateKeys.has(key))return value;if(read&&/^\d{2}\/\d{2}\/\d{4}$/.test(value))return parseG3Date(value);if(!read&&/^\d{4}-\d{2}-\d{2}$/.test(value))return fileDate(value);return value;}if(Array.isArray(value))return value.map(x=>fileDates(x,read,key));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,fileDates(v,read,k)]));return value;}
export function changeFingerprint(record){return canonicalData(Object.fromEntries(Object.entries(record||{}).filter(([k])=>!['updatedAt','reviewedAt','review','dataChange','sourceSheet','sourceRow','sourceEnd'].includes(k))));}
export function markActualChanges(before,next,source){for(const key of ['contractRegistry','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts']){const old=new Map((before[key]||[]).map(r=>[r.id,r]));for(const r of next[key]||[]){const prior=old.get(r.id);if(prior===r)continue;const changes=importChanges(prior||{},r).filter(c=>!c.path.startsWith('dataChange')&&!['reviewedAt','archived'].includes(c.path));if(!changes.length)continue;r.dataChange={kind:prior?'updated':'new',at:new Date().toISOString(),source,changes};delete r.reviewedAt;}}for(const year of next.years||[])if(!before.years?.includes(year)){next.settings.yearChanges||={};next.settings.yearChanges[year]={kind:'new',at:new Date().toISOString(),source,changes:[{path:'year',before:null,after:year,kind:'added'}]};}}
export function captureImportResult(s,key,before,fileName){const rows=key==='years'?s.years.map(y=>({id:String(y),name:String(y)})):s[key]||[],old=key==='years'?new Map((before.years||[]).map(y=>[String(y),{id:String(y),name:String(y)}])):new Map((before[key]||[]).map(r=>[r.id,r]));const changed=rows.filter(r=>canonicalData(old.get(r.id))!==canonicalData(r));if(changed.length)s.settings.lastImportResult={key,fileName,at:new Date().toISOString(),ids:changed.map(r=>String(r.id)),added:changed.filter(r=>!old.has(r.id)).length,updated:changed.filter(r=>old.has(r.id)).length};}
/**
 * Return only surviving, unreviewed records from this import.
 * @param {object} s Workspace, including the latest import and review metadata.
 * @param {string} key Dataset shown by the current page.
 * @returns {string[]} Pending identifiers.
 */
export function pendingImportReviewIds(s,key){
 const result=s.settings.lastImportResult;
 if(result?.key!==key||!Array.isArray(result.ids))return [];
 const rows=key==='years'?s.years.map(y=>({id:String(y),name:String(y)})):s[key]||[];
 const byId=new Map(rows.map(r=>[String(r.id),r]));
 return result.ids.filter(id=>{
  const r=byId.get(id);
  return r&&!(key==='contractRegistry'&&r.deletedAt)
    &&(key==='years'?!s.settings.dataReviews?.['years/'+id]:!recordIsReviewed(s,key,r));
 });
}
export function importResultCard(s,key){const result=s.settings.lastImportResult,pending=pendingImportReviewIds(s,key);return pending.length?`<section class="card import-result" role="status"><h2>ผลนำเข้าล่าสุด: รอตรวจ ${pending.length} รายการ</h2><p>${esc(result.fileName)} (เพิ่มใหม่ ${result.added}, อัปเดต ${result.updated})</p><button type="button" class="btn primary" data-review-import>ดูช่องที่เปลี่ยนและยืนยันตรวจแล้ว</button></section>`:'';}

// Versioned SHA-256 review identity; audit before-images remain in import history.
export function reviewDigest(record){
 const bytes=new TextEncoder().encode(changeFingerprint(record)),length=bytes.length,padded=new Uint8Array(Math.ceil((length+9)/64)*64);padded.set(bytes);padded[length]=128;
 const view=new DataView(padded.buffer);view.setUint32(padded.length-8,Math.floor(length/0x20000000));view.setUint32(padded.length-4,(length*8)>>>0);
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0xfc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x6ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2],h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64),rot=(n,b)=>(n>>>b)|(n<<(32-b));
 for(let offset=0;offset<padded.length;offset+=64){for(let i=0;i<16;i++)w[i]=view.getUint32(offset+i*4);for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10)))>>>0;}let[a,b,c,d,e,f,g,z]=h;for(let i=0;i<64;i++){const t1=(z+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+w[i])>>>0,t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c)))>>>0;z=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}[a,b,c,d,e,f,g,z].forEach((v,i)=>h[i]=(h[i]+v)>>>0);}
 return 'sha256-v1:'+h.map(n=>n.toString(16).padStart(8,'0')).join('');
}
export function recordReview(s,key,ids){s.settings.dataReviews||={};for(const id of ids){if(key==='years'){s.settings.dataReviews['years/'+id]={at:new Date().toISOString(),fingerprint:String(id)};continue;}const r=s[key]?.find(x=>x.id===id);if(r){const at=new Date().toISOString();r.reviewedAt=at;s.settings.dataReviews[key+'/'+id]={at,fingerprint:reviewDigest(r)};}}}
export function recordIsReviewed(s,key,record){const saved=s.settings.dataReviews?.[key+'/'+record.id]?.fingerprint;if(!saved)return false;if(saved.startsWith('sha256-v1:'))return saved===reviewDigest(record);try{return changeFingerprint(JSON.parse(saved))===changeFingerprint(record);}catch{return false;}}
export function qualityReviewKey(issue){return JSON.stringify([issue.type,issue.label,issue.reportId||'',issue.registryId||'',issue.count||0,issue.evidence||null]);}
export function applyDeltaToState(s,delta){const next={...s,settings:{...s.settings}};for(const [key,d]of Object.entries(delta.collections||{})){const remove=new Set(d.remove||[]),upserts=new Map((d.upsert||[]).map(x=>[x.id,x]));next[key]=[...(next[key]||[]).filter(x=>!remove.has(x.id)).map(x=>upserts.has(x.id)?clone(upserts.get(x.id)):x),...(d.upsert||[]).filter(x=>!(next[key]||[]).some(y=>y.id===x.id)).map(clone)];}for(const [key,v]of Object.entries(delta.values||{}))next[key]=key==='settings'?{...next.settings,...clone(v)}:clone(v);return next;}
export function canonicalData(v){if(Array.isArray(v))return JSON.stringify(v.map(x=>JSON.parse(canonicalData(x))));if(v&&typeof v==='object')return JSON.stringify(Object.fromEntries(Object.entries(v).filter(([k])=>!k.startsWith('_')).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,JSON.parse(canonicalData(k==='paymentMonth'?canonicalPaymentMonth(x):x))])));return JSON.stringify(v===undefined?null:v);}
export function rebaseOfflineDelta(base,current,delta){const conflicts=[];const equal=(a,b)=>canonicalData(a)===canonicalData(b);const merge=(old,local,remote,path)=>{if(equal(old,local))return remote;if(equal(old,remote)||equal(local,remote))return local;const objects=[old,local,remote].every(v=>v===undefined||(v&&typeof v==='object'&&!Array.isArray(v)));if(objects&&local!==undefined&&remote!==undefined){const result={};for(const key of new Set([...Object.keys(old||{}),...Object.keys(local||{}),...Object.keys(remote||{})])){const value=merge(old?.[key],local?.[key],remote?.[key],path+'/'+key);if(value!==undefined)result[key]=value;}return result;}conflicts.push(path);return local;};const changes={collections:{},values:{}};for(const [key,d]of Object.entries(delta.collections||{})){const upsert=[],remove=[];for(const id of new Set([...(d.remove||[]),...(d.upsert||[]).map(x=>x.id)])){const old=base[key]?.find(x=>x.id===id),local=d.upsert?.find(x=>x.id===id),remote=current[key]?.find(x=>x.id===id),value=merge(old,local,remote,key+'/'+id);if(value===undefined){if(remote!==undefined)remove.push(id);}else if(!equal(value,remote))upsert.push(value);}if(upsert.length||remove.length)changes.collections[key]={upsert,remove};}for(const [key,local]of Object.entries(delta.values||{})){if(key==='settings'){const value={};for(const [field,v]of Object.entries(local)){const next=merge(base.settings?.[field],v,current.settings?.[field],'settings/'+field);if(!equal(next,current.settings?.[field]))value[field]=next;}if(Object.keys(value).length)changes.values.settings=value;}else{const next=merge(base[key],local,current[key],key);if(!equal(next,current[key]))changes.values[key]=next;}}return {changes,conflicts};}
export function deltaConflicts(base,current,delta){return rebaseOfflineDelta(base,current,delta).conflicts;}
export function reportSelectionBackup(s,ids){const reports=s.reports.filter(r=>ids.includes(r.id));if(reports.some(r=>r._unloaded||(r._storedSnapshot&&Object.keys(r.entries||{}).length&&!Object.keys(r.snapshots||{}).length)))throw Error('รายงานบางสัปดาห์ยังไม่ได้เก็บสำหรับออฟไลน์ กรุณาเชื่อมต่อก่อนส่งออก');const pids=new Set(reports.flatMap(r=>Object.keys(r.entries||{})));const out={...cloneForMutation(s),reports:clone(reports),projects:s.projects.filter(p=>pids.has(p.id)).map(clone),contractRegistry:(s.contractRegistry||[]).filter(r=>pids.has(r.projectId)).map(clone),importHistory:[],audit:[]};out.settings={...out.settings,reportDisplayNames:{},reportSupervisorNames:{},reportContractorNames:{},reportNameHistory:{}};for(const r of reports)for(const pid of Object.keys(r.entries||{})){const p=projectAt(s,r,pid);if(!p)continue;setReportDisplayName(out,r,pid,p.title);setReportDisplayName(out,r,pid,p.supervisor||'',true);setReportDisplayName(out,r,pid,p.contractor||'','contractor');}delete out.loadedScope;delete out.importHistoryDeferred;delete out.sourceArchive;return out;}

export function removeReportRows(s,id,ids){const r=s.reports.find(x=>x.id===id);if(!r||r._unloaded)throw Error('โหลดรายงานให้ครบก่อนลบ');for(const pid of ids){delete r.entries[pid];if(r.snapshots)delete r.snapshots[pid];}r._entryCount=Object.keys(r.entries).length;r.modifiedAt=new Date().toISOString();return r;}
export function removeReports(s,ids){s.reports=s.reports.filter(r=>!ids.includes(r.id));if(!s.reports.length)s.reports=[clone(BOOTSTRAP.reports[0])];}

// Shared safe bulk operations; IDs and historical snapshots remain stable.
export function latestRegistryYear(s,funding){const rows=(s.contractRegistry||[]).filter(r=>!r.deletedAt&&(!funding||(r.funding||'DOH')===funding));const all=rows.length?rows:(s.contractRegistry||[]).filter(r=>!r.deletedAt);return Math.max(0,...all.map(r=>+r.year||0))||Math.max(0,...(s.projects||[]).map(p=>+p.year||0))||Math.max(2569,...(s.years||[]));}
export function reassignContractor(s,fromId,toId,{remember=false}={}){if(fromId===toId)throw Error('เลือกผู้รับจ้างปลายทางคนละรายการ');const from=s.contractors.find(c=>c.id===fromId),to=s.contractors.find(c=>c.id===toId);if(!from||!to)throw Error('ไม่พบผู้รับจ้าง กรุณาโหลดข้อมูลล่าสุด');let count=0;for(const r of s.contractRegistry||[])if(r.contractorId===fromId){r.contractorId=toId;r.contractorNeedsReview=!!to.needsNameReview;count++;}for(const p of s.projects||[])if(p.contractorId===fromId){p.contractorId=toId;p.contractor=to.name;}s.contractors=s.contractors.filter(c=>c.id!==fromId);if(remember)for(const name of [from.name,...(from.aliases||[])])if(!registryImportContractorMatch(s,name).exact.some(c=>c.id!==toId))rememberContractorAlias(s,toId,name);return count;}
export function removeBasicRecords(s,key,ids){const chosen=new Set(ids.map(String));
 if(key==='years'){if(s.years.filter(y=>!chosen.has(String(y))).length===0)throw Error('ต้องเหลือปีงบประมาณอย่างน้อยหนึ่งปี');for(const id of chosen)if([...(s.projects||[]),...(s.contractRegistry||[]),...(s.reports||[])].some(r=>r.year===+id))throw Error('ปี '+id+' ยังมีสัญญาหรือรายงาน กรุณาจัดการข้อมูลปีนั้นก่อน');s.years=s.years.filter(y=>!chosen.has(String(y)));return;}
 for(const x of (s[key]||[]).filter(x=>chosen.has(x.id)))if(isMasterUsed(s,key,x.id))throw Error(x.name+' ยังถูกอ้างอิง '+(key==='contractors'?'ใช้คำสั่งย้ายไปใช้ผู้รับจ้างที่ถูกต้องก่อนลบ':'กรุณาแก้รายการที่อ้างอิงก่อนลบ'));s[key]=s[key].filter(x=>!chosen.has(x.id));}
export function clearFiscalYear(s,year){const registry=s.contractRegistry.filter(r=>r.year===year),projectIds=new Set(s.projects.filter(p=>p.year===year).map(p=>p.id)),reportIds=new Set(s.reports.filter(r=>r.year===year).map(r=>r.id));for(const r of registry)if(r.projectId)projectIds.add(r.projectId);s.contractRegistry=s.contractRegistry.filter(r=>r.year!==year);s.projects=s.projects.filter(p=>!projectIds.has(p.id));s.reports=s.reports.filter(r=>!reportIds.has(r.id));for(const r of s.reports)for(const id of projectIds){delete r.entries?.[id];delete r.snapshots?.[id];}for(const key of ['reportDisplayNames','reportSupervisorNames','reportContractorNames','reportBaselines'])for(const id of Object.keys(s.settings[key]||{})){if(reportIds.has(id))delete s.settings[key][id];else for(const pid of projectIds)delete s.settings[key][id][pid];}for(const id of projectIds)delete s.settings.reportNameHistory?.[id];s.amendments=(s.amendments||[]).filter(a=>!reportIds.has(a.reportId));s.issues=(s.issues||[]).filter(x=>!reportIds.has(x.reportId)&&!projectIds.has(x.projectId));if(!s.reports.length)s.reports=[clone(BOOTSTRAP.reports[0])];return {contracts:registry.length,reports:reportIds.size,projects:projectIds.size};}
export function toProblemDetails(error,status=422,instance='/workspace'){const raw=String(error?.message||error||'บันทึกไม่สำเร็จ');let fix='ตรวจข้อมูลที่กรอก แล้วลองบันทึกอีกครั้ง',field='',type='https://pn-weekly.doh.go.th/problems/validation-error',title='ข้อมูลยังไม่ผ่านเงื่อนไขการบันทึก',code=status||422;if(/อีกหน้าจอ|revision|conflict|ข้อมูลเปลี่ยนแปลง/.test(raw)){fix='เก็บค่าที่กรอกไว้ แล้วโหลดข้อมูลล่าสุดเพื่อตรวจความขัดแย้งก่อนบันทึก';type='https://pn-weekly.doh.go.th/problems/revision-conflict';title='ข้อมูลถูกแก้ไขจากอีกหน้าจอ';code=409;}else if(/fetch|network|timeout|connection|เชื่อมต่อ|ยืนยันผล/i.test(raw)){fix='ตรวจอินเทอร์เน็ตและสถานะงานรอส่ง หากยังไม่ทราบผลให้โหลดตรวจข้อมูลก่อนกดซ้ำ';type='https://pn-weekly.doh.go.th/problems/upstream-unavailable';title='ยังส่งข้อมูลขึ้นฐานข้อมูลกลางไม่สำเร็จ';code=503;}else if(/ผู้รับจ้าง|ชื่อจากไฟล์/.test(raw)){field='contractorId';fix='เลือกผู้รับจ้างที่ถูกต้อง หากชื่อซ้ำให้ย้ายการอ้างอิงจากข้อมูลพื้นฐาน';}else if(/วันที่|วันสิ้นสุด|วันเริ่ม|ระยะเวลา/.test(raw)){field=/สิ้นสุด/.test(raw)?'end':/เริ่ม/.test(raw)?'start':'deliveryDate';fix='ตรวจวันเริ่ม–สิ้นสุด และลำดับส่งมอบ ตรวจรับ เบิกจ่าย';}else if(/ชื่อซ้ำ/.test(raw)){field='name';fix='ใช้รายการเดิม หรือเปลี่ยนชื่อให้ต่างจากรายการที่มีอยู่';}else if(/เปอร์เซ็นต์|สะสม/.test(raw)){field='actual';fix='กรอก 0–100 และให้สะสมเท่ากับรอบก่อนบวกผลงานสัปดาห์นี้';}return {type,title,status:code,detail:raw,instance,reason:raw,fix,field,timestamp:new Date().toISOString()};}
export function saveFailureInfo(error,instance='/workspace'){
 const result=toProblemDetails(error,error?.status||422,instance);
 if(/cannot (delete|insert|update).*view|pn2_registry_work_links/i.test(result.reason))return {...result,title:'ฐานข้อมูลยังไม่รองรับการบันทึกนี้',fix:'เก็บค่าที่กรอกไว้และแจ้งผู้ดูแลให้อัปเดตฐานข้อมูลก่อนลองใหม่',field:''};
 return result;
}
export function knownTransferSize(headers){const total=Number(headers.get('content-length'));return headers.get('content-encoding')==='identity'&&Number.isFinite(total)&&total>0?total:0;}
function syncOperationFeedback(el=document.querySelector('#operation-feedback')){
 if(!el)return;const drawer=document.querySelector('#app-sidebar.open:not([inert])'),host=document.querySelector('#modal[open]')||drawer||document.body,inDrawer=host===drawer;
 if(el.parentElement!==host){try{el.hidePopover?.();}catch{}if(inDrawer)drawer.querySelector('.sidebar-top-brand').after(el);else host.append(el);}
 if(inDrawer)el.removeAttribute('popover');else{el.setAttribute('popover','manual');if(!el.hidden)try{el.showPopover?.();}catch{}}
}
export function operationFeedback(phase,{title='',detail='',progress,problem,retry}={}){
 if(typeof document==='undefined')return;
 let el=document.querySelector('#operation-feedback');if(!el){el=document.createElement('div');el.id='operation-feedback';const place=()=>syncOperationFeedback(el);document.addEventListener('pn:drawer-change',place);document.querySelector('#modal')?.addEventListener('close',place);}
 clearTimeout(operationFeedback.timer);el.dataset.phase=phase;el.setAttribute('role',phase==='error'?'alert':'status');el.setAttribute('aria-live',phase==='error'?'assertive':'polite');
 const ok=phase==='success',error=phase==='error',busy=phase==='loading',info=problem?saveFailureInfo(problem):null;
 el.innerHTML='<button type="button" class="feedback-dismiss" aria-label="ปิดการแจ้งเตือน">'+miniIcon('close')+'</button><div class="feedback-mark" aria-hidden="true">'+(busy?'<span class="feedback-spinner"></span>':ok?'<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="m14 27 8 8 17-19"/></svg>':'!')+'</div><h2>'+esc(title||(ok?'บันทึกสำเร็จ':error?'บันทึกไม่สำเร็จ':'กำลังดำเนินการ'))+'</h2><p>'+esc(detail||info?.reason||'')+'</p>'+(busy?'<div class="operation-progress" role="progressbar" aria-label="ความคืบหน้า" '+(Number.isFinite(progress)?'aria-valuenow="'+Math.min(100,Math.max(0,progress))+'" aria-valuemin="0" aria-valuemax="100"':'')+'><span style="'+(Number.isFinite(progress)?'width:'+Math.min(100,Math.max(0,progress))+'%':'')+'"></span></div><small>'+(Number.isFinite(progress)?Math.floor(progress)+'%':'กำลังรอผลจากระบบ…')+'</small>':'')+(error?'<div class="feedback-fix">แนะนำ: '+esc(info?.fix||'ตรวจข้อมูลแล้วลองอีกครั้ง')+'</div><p class="hint">ค่าที่กรอกยังอยู่ กรุณาตรวจผลบันทึกก่อนส่งซ้ำหากการเชื่อมต่อขาดหาย</p>':'')+(retry?'<button type="button" class="btn primary" data-feedback-retry>ลองอีกครั้ง</button>':'');
 const close=()=>{if(el.hidePopover)try{el.hidePopover();}catch{}el.hidden=true;};el.hidden=false;syncOperationFeedback(el);
 el.querySelector('.feedback-dismiss').onclick=close;
 el.querySelector('[data-feedback-retry]')?.addEventListener('click',()=>withButtonLock(el.querySelector('[data-feedback-retry]'),async()=>{close();await retry();},e=>operationFeedback('error',{problem:e,retry})));
 if(ok)operationFeedback.timer=setTimeout(close,3500);return close;
}
export async function withButtonLock(btn,task,onError){if(btn?.dataset?.loading==='true')return;const wasDisabled=Boolean(btn?.disabled);if(btn){btn.disabled=true;btn.dataset.loading='true';btn.setAttribute('aria-busy','true');}try{return await task();}catch(err){if(onError)onError(err);else throw err;}finally{if(btn){delete btn.dataset.loading;btn.removeAttribute('aria-busy');btn.disabled=wasDisabled;}}}
// Shared management action visuals. Button behavior stays in its page/controller.
const SELECTION_TOOLBAR_ACTIONS=Object.freeze({
 mode:['จัดการ','select'],export:['ส่งออกที่เลือก','export'],review:['ยืนยันตรวจแล้ว','confirm'],
 delete:['ลบที่เลือก','delete'],edit:['แก้ไขรายการที่เลือก','edit'],confirm:['ยืนยันที่เลือก','confirm']
});

const managementActionIcon=miniIcon;
export function selectionToolbarMarkup(key,weeklyLocked=false){
 const button=name=>{
  const [label,icon]=SELECTION_TOOLBAR_ACTIONS[name];
  return `<button type="button" class="btn pn-management-action${name==='delete'?' danger':''}" data-selection-${name}>${miniIcon(icon)}<span data-management-label>${label}</span></button>`;
 };
 const weekly=key.startsWith('weekly:');
 const manage=button('mode');
 const review=key.startsWith('registry:')||(key.startsWith('catalog:')&&key!=='catalog:roadSections')||key==='quality';
 const remove=/^(reports:|registry:|expired:|catalog:)/.test(key);
 const markup=`<span role="status"></span><label class="select-all-label"><input type="checkbox" data-select-all aria-label="เลือกทั้งหมดทุกหน้าตามตัวกรอง"> เลือกทั้งหมด</label>${button('export')}${review?button('review'):''}${remove?button('delete'):''}`;
 return markup+(weekly?button('edit')+(weeklyLocked?'':button('confirm')):'')+manage;
}
// ==================== 5. LOCAL STORAGE ====================
let dbPromise,memoryWorkspace,cachedHistoryReference;const getDB=()=>dbPromise??=new Promise((resolve,reject)=>{try{const q=indexedDB.open('pn-weekly',1);q.onupgradeneeded=()=>q.result.createObjectStore('data');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);}catch(e){reject(e);}});
export async function readStore(options={}){try{const db=await getDB();return await new Promise((resolve,reject)=>{const tx=db.transaction('data'),store=tx.objectStore('data'),q=store.get('workspace');q.onsuccess=()=>{const data=q.result;if(data?.importHistoryCached&&options.deferHistory){delete data.importHistoryCached;data.importHistoryDeferred=true;resolve(data);}else if(data?.importHistoryCached){const history=store.get('importHistory');history.onsuccess=()=>{delete data.importHistoryCached;data.importHistory=history.result||[];cachedHistoryReference=data.importHistory;resolve(data);};history.onerror=()=>reject(history.error);}else resolve(data);};q.onerror=()=>reject(q.error);});}catch{return memoryWorkspace?clone(memoryWorkspace):undefined;}}
export async function writeStore(state,expectedRevision){try{const db=await getDB();return await new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite'),s=tx.objectStore('data');let conflict=false;const save=current=>{if(expectedRevision!==undefined&&current!==undefined&&current!==expectedRevision){conflict=true;tx.abort();return;}const {importHistory,...hot}=state;if(Array.isArray(importHistory)){hot.importHistoryCached=true;if(importHistory!==cachedHistoryReference)s.put(importHistory,'importHistory');}s.put(hot,'workspace');s.put(state.revision||0,'revision');};const q=s.get('revision');q.onsuccess=()=>{if(q.result===undefined&&expectedRevision!==undefined){const legacy=s.get('workspace');legacy.onsuccess=()=>save(legacy.result?.revision);}else save(q.result);};tx.oncomplete=()=>{if(Array.isArray(state.importHistory))cachedHistoryReference=state.importHistory;resolve({durable:true});};tx.onabort=()=>reject(Error(conflict?'ข้อมูลถูกแก้ไขจากอีกแท็บ กรุณารีเฟรชหน้าเว็บก่อนบันทึก':'บันทึกข้อมูลบนอุปกรณ์ไม่สำเร็จ'));tx.onerror=()=>reject(tx.error);});}catch(e){if(e?.message?.includes('อีกแท็บ'))throw e;memoryWorkspace=clone(state);return {durable:false};}}


export function personnelFromForm(form){const tokens=[...new Set([...form.keys()].map(k=>k.match(/^person_(inspection_\d+|supervision_\d+)_name$/)).filter(Boolean).map(m=>m[1]))],result={inspection:[],supervision:[]};for(const token of tokens){const get=k=>String(form.get('person_'+token+'_'+k)||'').trim(),group=get('group');if(!result[group])throw Error('ประเภทบุคลากรไม่ถูกต้อง');const row={name:get('name'),position:get('position'),ordinal:+get('ordinal'),duty:get('duty')};if(!row.name||!Number.isInteger(row.ordinal)||row.ordinal<1)throw Error('ชื่อหรือลำดับบุคลากรไม่ถูกต้อง');result[group].push(row);}for(const rows of Object.values(result)){rows.sort((a,b)=>a.ordinal-b.ordinal);if(new Set(rows.map(x=>x.ordinal)).size!==rows.length)throw Error('ลำดับบุคลากรซ้ำในประเภทเดียวกัน');rows.forEach((row,i)=>row.ordinal=i+1);}return result;}
function personnelManageButton(group){const label=group==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน';return renderModalAction('edit',{hook:'data-manage-people',value:group,label:'จัดการ'+label,className:'pencil-action',iconOnly:true});}
export function personnelTableHTML(s,r,group){const rows=assignmentDetails(s,r,group);return (rows.length?`<div class="table-scroll"><table class="personnel-read-table" data-contract-dossier-personnel data-pn-personnel-group="${esc(group)}"><thead><tr><th>ลำดับ</th><th>ชื่อ–สกุล</th><th>ตำแหน่ง</th><th>บทบาท</th><th scope="col">จัดการ</th></tr></thead><tbody>${rows.map(a=>`<tr><td>${a.ordinal}</td><td>${esc(a.name)}</td><td>${esc(a.position||'ยังไม่ระบุ')}</td><td>${esc(a.duty)}</td><td class="management-column"><div class="row-actions"></div></td></tr>`).join('')}</tbody></table></div>`:'<p class="record-empty">ยังไม่ระบุ</p>');}
const SEGMENT_LINK_KEYS=['highwaySectionId','highwayRouteId','highwaySectionLabel','highwayLinkedAt'];
// Only validate newly added rows. Legacy segments can be edited without re-entering their direction.
export function validateNewContractSegmentLinks(form){
 for(const key of form.keys()){
  const index=key.match(/^seg_(\d+)_requireSection$/)?.[1];
  if(index===undefined)continue;
  const read=key=>String(form.get('seg_'+index+'_'+key)??'').trim();
  if(!['highwaySectionId','routeNumber','controlSection','sectionName','kmStart','kmEnd','direction','workExtent','routeNote'].some(key=>read(key)))continue;
  if(!read('highwaySectionId'))throw Error('กรุณาเลือกตอนควบคุมจากทะเบียนทางหลวงสำหรับช่วงงานที่เพิ่ม');
  if(!['LT','RT','LT+RT'].includes(read('direction')))throw Error('กรุณาเลือกฝั่งที่ทำงานสำหรับช่วงงานที่เพิ่ม');
 }
}
export function segmentsFromForm(form){const indexes=[...new Set([...form.keys()].map(k=>k.match(/^seg_(\d+)_/)).filter(Boolean).map(m=>m[1]))];return indexes.map(i=>{const row=Object.fromEntries(['routeNumber','controlSection','sectionName','kmStart','kmEnd','direction','routeNote'].map(k=>[k,String(form.get('seg_'+i+'_'+k)||'').trim()]));for(const k of SEGMENT_LINK_KEYS){const val=String(form.get('seg_'+i+'_'+k)||'').trim();if(val)row[k]=val;}if(form.get('seg_'+i+'_workExtent')==='coverage')row.workExtent='coverage';return row;}).filter(row=>Object.values(row).some(Boolean));}
const money=v=>v===undefined||v===null||v===''?'–':Number(v).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
// Read-only contract dossier: shared formatters distinguish missing data from a genuine zero.
export function registryDetailHTML(s,r){
 const current=registryCurrent(s,r),latest=latestContractEntry(s,r),contractor=s.contractors.find(x=>x.id===r.contractorId),missing=v=>v===undefined||v===null||v==='',text=v=>esc(missing(v)?'ยังไม่ระบุ':String(v)),amount=v=>missing(v)?'ยังไม่ระบุ':money(v)+' บาท',date=v=>v?fmt(v):'ยังไม่ระบุ',days=v=>missing(v)?'ยังไม่ระบุ':text(v)+' วัน';
 const facts=items=>`<dl class="record-facts">${items.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${value}</dd></div>`).join('')}</dl>`,section=(title,body,wide=false)=>`<section class="record-section${wide?' record-wide':''}"><h3 class="section-title">${esc(title)}${title==='ช่วงทางและปริมาณงาน'?renderModalAction('edit',{hook:'data-toggle-detail-tools',label:'จัดการช่วงทางและปริมาณงาน',expanded:false,className:'pencil-action',iconOnly:true}): ''}</h3>${body}</section>`;
 const progress=latest||!missing(r.sourceActual)||!missing(r.actual)?text(current.currentActual)+'%':'ยังไม่ระบุ',month=(()=>{try{const v=parsePaymentMonth(r.paymentMonth);return v?String(+v.slice(5))+'/'+(+v.slice(0,4)+543):'ยังไม่ระบุ';}catch{return text(r.paymentMonth);}})();
 const totalExtension=(r.extensions||[]).filter(x=>x.approved).reduce((n,x)=>n+x.days,0),status=current.currentPayment==='เบิกจ่ายแล้ว'?'เบิกจ่ายแล้ว':current.physicalComplete?'ผลงานครบ 100%':current.currentPayment||'กำลังดำเนินการ';
 const hwReg=typeof highwayState==='object'&&highwayState?.registryData?highwayState.registryData:null;
 const hwSections=Array.isArray(hwReg?.sections)?hwReg.sections:[];
 const hwRoutes=Array.isArray(hwReg?.routes)?hwReg.routes:[];
 const segmentLinkPill=seg=>{if(!seg?.highwaySectionId)return '';const sec=hwSections.find(x=>String(x.id)===String(seg.highwaySectionId))||null;const rt=sec?(hwRoutes.find(x=>String(x.id)===String(sec.routeId??sec.route_id??seg.highwayRouteId??''))||null):(hwRoutes.find(x=>String(x.id)===String(seg.highwayRouteId??''))||null);const summary=typeof formatSegmentLinkSummary==='function'?formatSegmentLinkSummary(seg,sec,rt):{linked:true,badgeText:'เชื่อมทะเบียน: '+(seg.highwaySectionLabel||seg.highwaySectionId),detailText:''};if(!summary?.linked||!summary.badgeText)return '';return `<span class="hw-link-pill" title="${esc(summary.detailText||summary.badgeText)}">${esc(summary.badgeText)}</span>`;};
 const routes=r.segments?.length?`<div class="table-scroll"><table class="record-routes"><caption>รายละเอียด ${r.segments.length} ช่วงทาง</caption><thead><tr>${['สาย / ช่วง','ทางหลวง','ตอนควบคุม','ชื่อตอน','กม.เริ่มต้น','กม.สิ้นสุด','ทิศทาง','จัดการ'].map(v=>`<th scope="col" ${v==='จัดการ'?'data-detail-tools hidden':''}>${v}</th>`).join('')}</tr></thead><tbody>${r.segments.map((seg,i)=>`<tr><th scope="row">สาย / ช่วงที่ ${i+1}</th>${['routeNumber','controlSection','sectionName','kmStart','kmEnd','direction'].map(k=>`<td>${text(seg[k])}${k==='sectionName'&&seg.routeNote?'<small class="record-route-note">หมายเหตุ: '+text(seg.routeNote)+'</small>':''}${k==='sectionName'?segmentLinkPill(seg):''}</td>`).join('')}<td data-detail-tools hidden><div class="row-actions">${renderModalAction('edit',{hook:'data-open-route-editor',value:i})}${renderModalAction('delete',{hook:'data-request-route-delete',value:i})}</div></td></tr>`).join('')}</tbody></table></div>`:'<p class="record-empty">ยังไม่ระบุช่วงทาง</p>';
 return `<article class="contract-dossier pn-grouped-dossier" aria-label="รายละเอียดสัญญา ${esc(r.contract)}"><header class="record-overview"><div class="record-state"><span class="pill">${esc(status)}</span>${dataChangeBadge(r)}${registryExpired(s,r)?'<span class="pill warn">หมดอายุสัญญาแล้ว</span>':''}</div><p class="record-contract">เลขสัญญา ${text(r.contract)}</p><h3 class="record-title">${text(r.title)}</h3><p class="record-identity">ID Code <strong>${text(r.sourceId)}</strong><span>รหัสงาน <strong>${text(r.workCode)}</strong></span><span>ปีงบประมาณ ${text(r.year)}</span><span>${text(fundingName(s,r.funding))}</span></p><h4 class="pn-dossier-summary-title">สรุปสัญญา</h4><dl class="record-summary"><div><dt>วงเงินสัญญา</dt><dd>${amount(r.contractValue)}</dd></div><div><dt>ผลงานสะสมล่าสุด</dt><dd>${progress}</dd></div><div><dt>สิ้นสุดสัญญาปัจจุบัน</dt><dd>${date(r.end)}</dd></div></dl></header><div class="record-sections">${section('โครงการและระยะสัญญา',facts([['ประเภทงาน',text(s.workTypes.find(x=>x.id===r.workTypeId)?.name)],['ลงนามสัญญา',date(r.signedAt)],['เริ่มต้นสัญญา',date(r.start)],['สิ้นสุดเดิมก่อนขยาย',date(r.originalEnd||r.end)],['ระยะเวลาเดิม',days(r.duration)],['ขยายเวลาที่อนุมัติแล้ว',days(totalExtension)],['วันสิ้นสุดหลังขยายจากต้นฉบับ',date(r.sourceExtendedEnd)],['จำนวนวันขยายจากต้นฉบับ',days(r.sourceExtensionDays)]])+(r.extensions?.length?`<h4>ประวัติขยายสัญญา</h4><ul class="record-extensions">${r.extensions.map(x=>`<li><strong>${text(x.reference)}</strong> · ${days(x.days)} · ${x.approved?'อนุมัติแล้ว':'ยังไม่อนุมัติ'}<br>อนุมัติ ${date(x.approvedAt)} · สิ้นสุด ${date(x.end)}</li>`).join('')}</ul>`:''))}${section('งบประมาณและวงเงิน',facts([['บัญชีงบประมาณ',text(r.budgetAccount||s.budgetAccounts?.find(b=>b.id===r.budgetAccountId)?.name)],['บัญชีงบประมาณตามต้นฉบับ',text(r.budgetAccountSource)],['พ.ร.บ.',amount(r.budgetAct)],['จัดสรร',amount(r.allocatedBudget)],['PO',amount(r.poAmount)],['เงินกันปีถัดไป',amount(r.carryBudget)]]))}${section('การเบิกจ่าย',facts([['ยอดเบิกจ่ายรวมโครงการ',amount(r.actualCost)],['ภายในปีงบประมาณ',amount(r.paidFiscal)],['เบิกจ่ายเงินกันปีถัดไป',amount(r.paidCarry)],['เดือน / ปีจากต้นฉบับ',month],['วันที่เบิกเงินงวดสุดท้าย',r.finalPaymentDate||latest?.entry?.paymentDate?date(r.finalPaymentDate||latest.entry.paymentDate):esc(paymentDateReviewHint(r.paymentMonth)||'ยังไม่ระบุ')],['สถานะทะเบียน',text(current.sourceStatus||'ยังไม่แล้วเสร็จ')]]))}${section('ส่งมอบและตรวจรับ',facts([['วันส่งมอบงาน',date(r.deliveryDate)],['วันตรวจรับงาน',date(r.acceptanceDate)],['อ้างอิงรายงานล่าสุด',latest?.report?date(latest.report.end):latest?'รายงานล่าสุดของโครงการ':'ข้อมูลต้นฉบับ'],['ผลงานสะสมตามต้นฉบับ',missing(r.sourceActual)?'ยังไม่ระบุ':text(r.sourceActual)+'%']]))}${section('ผู้รับจ้างและบุคลากร',facts([['ผู้รับจ้าง',text(contractor?.name||r.contractorRaw)],...(r.contractorRaw&&r.contractorRaw!==contractor?.name?[['ชื่อจากไฟล์',text(r.contractorRaw)]]:[]),...(r.contractorNeedsReview?[['ตรวจชื่อผู้รับจ้าง','รอตรวจชื่อ']]:[])])+`<h4 class="section-title">คณะกรรมการตรวจรับพัสดุ ${personnelManageButton('inspection')}</h4>${personnelTableHTML(s,r,'inspection')}<h4 class="section-title">ผู้ควบคุมงาน ${personnelManageButton('supervision')}</h4>${personnelTableHTML(s,r,'supervision')}`)}${section('ช่วงทางและปริมาณงาน',`<div class="detail-management"></div>`+routes+`${renderModalAction('add',{id:'detail-add-route',hook:'data-detail-tools',label:'เพิ่มสาย / ช่วงทาง',variant:'neutral',hidden:true})}`+facts([['ระยะทางจริง',missing(r.distance)?'ยังไม่ระบุ':text(r.distance)+' กม.'],['ระยะทางเทียบ 2 ช่องจราจร',missing(r.twoLaneDistance)?'ยังไม่ระบุ':text(r.twoLaneDistance)+' กม.'],['ปริมาณงาน',missing(r.quantity)?'ยังไม่ระบุ':text(r.quantity)+(r.unit?' '+text(r.unit):'')],['หน่วยนับ',text(r.unit)]]),true)}${section('หมวดรหัสงานกรมทางหลวง',facts([['โครงการ',text(workCodePath(r.workCode).project?.name)],['กิจกรรม',text(workCodePath(r.workCode).activity?.name)],['รหัสค่าเสื่อม พ.3-01',text(depreciationWorkCode(r.workCode))]]),true)}${section('หมายเหตุและข้อมูลเพิ่มเติม',`<p class="record-note">${text(current.note)}</p>`+((s.settings.customFields||[]).length?facts(s.settings.customFields.map(c=>[c.name,text(r.extras?.[c.id])])):''),true)}</div></article>`;
}

// ==================== 6. SUPABASE RPC ====================
export async function readOutbox({strict=false}={}){try{const db=await getDB();return await new Promise((resolve,reject)=>{const q=db.transaction('data').objectStore('data').get('outbox');q.onsuccess=()=>resolve(q.result||[]);q.onerror=()=>reject(q.error);});}catch(error){if(strict)throw error;return [];}}
export async function writeOfflineBundle(state,outbox,expectedOutbox){const db=await getDB();return new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite'),store=tx.objectStore('data');let conflict=false;const save=()=>{const {importHistory,...hot}=state;store.put(outbox,'outbox');if(Array.isArray(importHistory)){hot.importHistoryCached=true;if(importHistory!==cachedHistoryReference)store.put(importHistory,'importHistory');}store.put(hot,'workspace');store.put(state.revision||0,'revision');};if(expectedOutbox){const q=store.get('outbox');q.onsuccess=()=>{if(JSON.stringify((q.result||[]).map(j=>j.id))!==JSON.stringify(expectedOutbox.map(j=>j.id))){conflict=true;tx.abort();}else save();};}else save();tx.oncomplete=()=>{if(Array.isArray(state.importHistory))cachedHistoryReference=state.importHistory;resolve({durable:true});};tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(Error(conflict?'งานรอส่งเปลี่ยนจากอีกแท็บ กรุณาโหลดหน้าใหม่ก่อนบันทึก':tx.error?.message||'บันทึกงานออฟไลน์ไม่สำเร็จ'));});}
export function deltaBase(s,delta){const base={settings:{}};for(const [key,d]of Object.entries(delta.collections||{})){const ids=new Set([...(d.remove||[]),...(d.upsert||[]).map(x=>x.id)]);base[key]=(s[key]||[]).filter(x=>ids.has(x.id)).map(clone);}for(const key of Object.keys(delta.values||{}))base[key]=key==='settings'?Object.fromEntries(Object.keys(delta.values.settings).map(k=>[k,s.settings?.[k]])):(s[key]===undefined?undefined:clone(s[key]));return base;}

export function jsonImportPayload(payload){const {importHistory,importHistoryDeferred,importHistoryCached,loadedScope,...active}=payload;return active;}
/** Coalesce pending reads whose loader produces a fresh response value. */
export function createReadCoalescer(){
 const pending=new Map();
 return async(key,load)=>{
  let job=pending.get(key);
  if(job)job.shared=true;
  else{job={result:Promise.resolve().then(load),shared:false};pending.set(key,job);}
  try{
   const value=await job.result;
   // A single reader can own the parsed response; shared readers each need a copy.
   return job.shared?structuredClone(value):value;
  }finally{if(pending.get(key)===job)pending.delete(key);}
 };
}
/** Reuse a complete immutable report only after the server confirms its revision. */
export function reusableReportDetail(data,cached){
 const scope=data?.loadedScope,prior=cached?.loadedScope;
 if(data?.revision==null||data.revision!==cached?.revision||!scope||!prior||scope.funding!==prior.funding||scope.year!==prior.year||scope.reportId!==prior.reportId)return null;
 const report=cached.reports?.find(r=>r.id===scope.reportId);
 if(!report?.locked||report._unloaded||!Object.keys(report.snapshots||{}).length)return null;
 if(Object.keys(report.entries||{}).some(id=>!Object.hasOwn(report.snapshots,id)))return null;
 return structuredClone({report,revision:cached.revision,previousEntries:prior.previousEntries||{}});
}
/** Parse HTTP RPC failures without retaining server detail, hint, or row identifiers. */
export function cloudRpcResponseError(name,data,status){
 const message=data?.message||data?.error_description||'เชื่อมต่อฐานข้อมูลไม่สำเร็จ HTTP '+status;
 const code=typeof data?.code==='string'&&/^[0-9A-Z]{5}$/.test(data.code)?data.code:undefined;
 const rowRpc=name==='pn2_highway_upsert_row_segment'||name==='pn2_highway_toggle_active'||name==='pn2_highway_commit_import'||(name==='pn2_highway_commit_row_csv_v1'&&code==='23P01');
 const rowOverlap=rowRpc&&((code==='23P01'&&/\bdoh_highway_row_active_interval_excl\b/.test(message))||
  (code==='P0001'&&/^ช่วง กม\. ทับซ้อนกับข้อมูลเขตทางที่ใช้งานอยู่ \([^\r\n]+\)$/.test(message)));
 const err=Error(rowOverlap?'ช่วง กม. เขตทางทับซ้อนกับรายการที่ใช้งานอยู่ กรุณาตรวจช่วง กม. และฝั่งทางแล้วตรวจข้อมูลใหม่':
  /statement timeout/i.test(message)?'ฐานข้อมูลใช้เวลานานเกินกำหนด กรุณาโหลดข้อมูลล่าสุดและตรวจสถานะก่อนลองอีกครั้ง':message);
 err.status=status;
 if(code)err.code=code;
 if(rowOverlap)err.rowOverlap=true;
 return err;
}
export const cloud=(()=>{
const DEFAULT_CONFIG={"url": "https://iiuearxdsbilcpsfzhyp.supabase.co", "key": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlpdWVhcnhkc2JpbGNwc2Z6aHlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE3ODAyMTksImV4cCI6MjEwNzM1NjIxOX0.NlmieOWIm9medTsUzHkQdEvUySj-tat4KwIDOsCVvxg"};let runtimeOverride;const KEY='pn-weekly-cloud';
const config=()=>runtimeOverride===undefined?DEFAULT_CONFIG:runtimeOverride;
function setConfig(url,key){url=url.trim().replace(/\/$/,'');key=key.trim();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))throw Error('ใช้ URL รูปแบบ https://project.supabase.co');if(!key||key.startsWith('sb_secret_'))throw Error('ใช้ publishable key หรือ anon key');try{const claims=JSON.parse(atob(key.split('.')[1]));if(claims.role==='service_role')throw Error('ใช้ publishable / anon key ไม่ใช่ service-role key');}catch(e){if(e.message.includes('service-role'))throw e;}runtimeOverride={url,key};}
const coalesceRead=createReadCoalescer();
/**
 * Dispatch an RPC, sharing only identical requests for a read endpoint.
 * @param {string} name RPC name.
 * @param {object} body RPC arguments.
 * @param {string} [xClientInfo] Version marker kept in the read coalescing key.
 * @returns {Promise<unknown>} Parsed RPC result.
 */
function request(name,body,xClientInfo){
 if(!/^pn2_load_/.test(name))return requestOnce(name,body);
 return coalesceRead(JSON.stringify([config(),name,body,xClientInfo]),()=>requestOnce(name,body,xClientInfo));
}
/**
 * Perform an RPC; marked reads use a short timeout without taking over the ordinary progress indicator.
 * @param {string} name RPC name.
 * @param {object} body RPC arguments.
 * @param {string} [xClientInfo] Optional versioned read marker.
 * @returns {Promise<unknown>} Parsed result or a rejected promise with an RPC or network error.
 */
async function requestOnce(name,body,xClientInfo){
 const c=config();if(!c)throw Error('ยังไม่ได้ตั้งค่า Supabase');
 const read=/^pn2_load_/.test(name),quiet=name==='pn2_record_activity'||Boolean(xClientInfo),token=Symbol(name);if(!quiet){request.close?.();request.current=token;}
 let close;const timer=setTimeout(()=>{if(!quiet&&request.current===token){close=operationFeedback('loading',{title:read?'กำลังโหลดข้อมูล':'กำลังบันทึกข้อมูล',detail:read?'กำลังรับข้อมูลล่าสุด':'กำลังส่งข้อมูลและรอฐานข้อมูลยืนยันผล'});request.close=close;}},350);
 try{
 const res=await fetch(c.url+'/rest/v1/rpc/'+name,{method:'POST',signal:AbortSignal.timeout(xClientInfo?3500:30000),headers:{apikey:c.key,'Content-Type':'application/json',...(xClientInfo?{'x-client-info':xClientInfo}:{})},body:JSON.stringify(body)});
 let data;try{
 const total=knownTransferSize(res.headers);if(res.body&&total>0){const reader=res.body.getReader(),decoder=new TextDecoder();let received=0,text='';while(true){const part=await reader.read();if(part.done)break;received+=part.value.length;text+=decoder.decode(part.value,{stream:true});if(close&&request.current===token)operationFeedback('loading',{title:read?'กำลังโหลดข้อมูล':'กำลังตรวจผลบันทึก',detail:'กำลังรับข้อมูลจากระบบ',progress:Math.min(99,received/total*100)});}text+=decoder.decode();data=JSON.parse(text);}else data=await res.json();
 }catch{throw Error('Supabase ตอบกลับไม่ถูกต้อง HTTP '+res.status);}
 if(!res.ok){
  const err=cloudRpcResponseError(name,data,res.status);
  err.problem=toProblemDetails(err,res.status,'/rest/v1/rpc/'+name);
  throw err;
 }
 return data;
 }catch(e){e.problem||=toProblemDetails(e,e.status||503,'/rest/v1/rpc/'+name);throw e;}
 finally{clearTimeout(timer);if(request.current===token){close?.();request.close=undefined;}}
}
const loadDetailCloud=id=>request('pn2_load_report_detail',{requested_report:id});
const loadCloud=(scope={})=>request(scope.screen?'pn2_load_screen':'pn2_load_scope',{requested_funding:scope.funding||null,requested_year:scope.year||null,requested_report:scope.reportId||null});
/**
 * Request the live default weekly scope with an optional conditional validator in the version marker.
 * @param {{funding?:string|null}} scope Requested funding.
 * @param {string} marker Weekly revalidation capability marker.
 * @returns {Promise<unknown>} Screen payload or a versioned validator receipt.
 */
const revalidateWeeklyScreen=(scope,marker)=>request('pn2_load_screen',{requested_funding:scope.funding||null,requested_year:null,requested_report:null},marker);
/**
 * Request a scoped paid proof; the caller must validate the returned revision.
 * @param {{funding:string,year:number,reportId:string}} scope Report scope to check.
 * @returns {Promise<unknown>} Proof receipt or an incompatible response that the caller will reject.
 */
const loadPaidCarryProofCloud=({funding,year,reportId})=>request('pn2_load_screen',{requested_funding:funding,requested_year:year,requested_report:reportId},'pn-weekly/paid-saved-v2');
const patchCloud=(changes,revision,action)=>request('pn2_patch_workspace',{changes,expected_revision:revision,action});
const loadP301ExportCloud=funding=>request('pn2_load_p301_export',{requested_funding:funding});
const loadWeeklyProjectionCloud=({funding,year,reportId})=>request('pn2_load_weekly_scope_v2',{requested_funding:funding,requested_year:year,requested_report:reportId});
// Explicit physical deletion only. Never substitute a generic workspace patch.
const deleteRegistryHardCloud=(ids,revision,bulk=false)=>bulk
 ?request('pn2_delete_registry_contracts_v1',{requested_registry_ids:ids,expected_revision:revision})
 :request('pn2_delete_registry_contract_v1',{requested_registry_id:ids[0],expected_revision:revision});
const loadFullCloud=()=>request('pn2_load_workspace',{});const loadActiveCloud=()=>request('pn2_load_active_workspace',{});
const loadAssetHistoryCloud=({route=null,control=null,year=null,funding=null}={})=>request('pn2_load_asset_history',{requested_route:route||null,requested_control:control||null,requested_year:year,requested_funding:funding});
const loadHistoryCloud=()=>request('pn2_load_import_history',{});const loadHistoryPageCloud=(page,query='',kind='all')=>request('pn2_search_history',{requested_page:page||1,requested_query:query,requested_kind:kind});const loadHistoryChangeCloud=(id,index)=>request('pn2_load_history_change',{requested_run:id,requested_index:index});const loadBrandingCloud=knownHash=>request('pn2_load_branding',{known_hash:knownHash||''});
const saveCloud=(state,revision)=>{const {importHistory,importHistoryDeferred,...payload}=state;return request('pn2_save_workspace',{payload,expected_revision:revision});};
function disconnect(){runtimeOverride=null;}

const saveEntryCloud=(reportId,contractId,entry,changes,revision,action)=>request('pn2_save_entry',{report_id:reportId,contract_id:contractId,entry,changes,expected_revision:revision,action});
const amendCloud=(id,patch,revision)=>request('pn2_amend_report_delta',{report_id:id,entries_patch:patch,expected_revision:revision});

const importCloud=(payload,revision,source)=>request('pn2_import_workspace',{payload:jsonImportPayload(payload),expected_revision:revision,source});
const importChangesCloud=(changes,revision,source)=>request('pn2_import_changes',{changes,expected_revision:revision,source});
const activityCloud=event=>request('pn2_record_activity',{event});
const loadHighwayRegistryCloud=({province=null,query=null,includeInactive=false}={})=>request('pn2_highway_list_registry',{requested_province:province||null,requested_query:query||null,requested_include_inactive:Boolean(includeInactive)});
const upsertHighwayRouteCloud=payload=>request('pn2_highway_upsert_route',{payload});
const upsertHighwaySectionCloud=payload=>request('pn2_highway_upsert_control_section',{payload});
const toggleHighwayActiveCloud=(entityKind,targetId,nextActive)=>request('pn2_highway_toggle_active',{entity_kind:entityKind,target_id:targetId,next_active:Boolean(nextActive)});
const upsertHighwayPavementCloud=payload=>request('pn2_highway_upsert_pavement_segment',{payload});
const upsertHighwayRowCloud=payload=>request('pn2_highway_upsert_row_segment',{payload});
const stageHighwayImportCloud=(payload,guarded=false)=>request(guarded?'pn2_highway_stage_row_csv_v1':'pn2_highway_stage_import',{payload});
const loadHighwayImportBatchCloud=(batchId=null)=>request('pn2_highway_list_import_batch',{requested_batch_id:batchId||null});
const commitHighwayImportCloud=(batchId,guarded=false)=>request(guarded?'pn2_highway_commit_row_csv_v1':'pn2_highway_commit_import',{requested_batch_id:batchId});
const discardHighwayImportCloud=batchId=>request('pn2_highway_discard_import',{requested_batch_id:batchId});
const loadHighwaySegmentsCloud=({sectionId=null,kind='pavement',surveyYear=null}={})=>request('pn2_highway_list_segments',{requested_section_id:sectionId||null,requested_kind:kind||'pavement',requested_survey_year:surveyYear??null});
const loadHighwayPavementDistanceCloud=()=>request('pn2_highway_pavement_distance_v1',{});
return {loadHighwayPavementDistanceCloud,loadWeeklyProjectionCloud,revalidateWeeklyScreen,loadPaidCarryProofCloud,loadP301ExportCloud,loadAssetHistoryCloud,loadHighwayRegistryCloud,upsertHighwayRouteCloud,upsertHighwaySectionCloud,toggleHighwayActiveCloud,upsertHighwayPavementCloud,upsertHighwayRowCloud,stageHighwayImportCloud,loadHighwayImportBatchCloud,commitHighwayImportCloud,discardHighwayImportCloud,loadHighwaySegmentsCloud,config,setConfig,loadCloud,loadDetailCloud,loadFullCloud,loadActiveCloud,deleteRegistryHardCloud,loadHistoryCloud,loadHistoryPageCloud,loadHistoryChangeCloud,loadBrandingCloud,patchCloud,saveCloud,saveEntryCloud,amendCloud,importCloud,importChangesCloud,activityCloud,disconnect};})();


export function validateRegistryRelations(s){const people=new Set((s.supervisors||[]).map(p=>p.id)),sourceIds=new Set();for(const r of s.contractRegistry||[]){validateP301Overrides(r.p301);if(r.sourceId){const key=[r.year,r.funding||'DOH',String(r.sourceId).trim()].join('|');if(sourceIds.has(key))throw Error('ID Code ซ้ำในกลุ่มงบและปี: '+r.sourceId);sourceIds.add(key);}if(r.segments!==undefined&&(!Array.isArray(r.segments)||r.segments.some(x=>!x||typeof x!=='object'||Array.isArray(x))))throw Error('รูปแบบช่วงทางไม่ถูกต้อง: '+r.contract);for(const key of ['committeeIds','supervisorIds'])if(r[key]!==undefined){if(!Array.isArray(r[key])||new Set(r[key]).size!==r[key].length)throw Error('รายชื่อบุคลากรซ้ำหรือรูปแบบไม่ถูกต้อง: '+r.contract);for(const id of r[key])if(!people.has(id))throw Error('ไม่พบคีย์บุคลากรที่อ้างอิงในสัญญา '+r.contract+' กรุณานำเข้าข้อมูลบุคลากรให้ครบ');}if(r.personnelAssignments!==undefined){if(!Array.isArray(r.personnelAssignments)||r.personnelAssignments.some(a=>!a||typeof a!=='object'||typeof a.position!=='string'))throw Error('รูปแบบบุคลากรไม่ถูกต้อง');for(const group of ['inspection','supervision']){const rows=r.personnelAssignments.filter(a=>a.group===group).sort((a,b)=>a.ordinal-b.ordinal),ids=rows.map(a=>a.personId);if(rows.length&&rows.filter(a=>a.duty===(group==='inspection'?'ประธาน':'ผู้ควบคุมงาน')).length!==1)throw Error(group==='inspection'?'คณะกรรมการตรวจรับต้องมีประธานหนึ่งคน':'กลุ่มผู้ควบคุมต้องมีผู้ควบคุมงานหลักหนึ่งคน');if(JSON.stringify(ids)!==JSON.stringify(r[group==='inspection'?'committeeIds':'supervisorIds']||[]))throw Error('คีย์บุคลากรและรายการบทบาทไม่ตรงกัน');for(let i=0;i<rows.length;i++){const a=rows[i];if(!people.has(a.personId)||a.ordinal!==i+1||!(group==='inspection'?['ประธาน','กรรมการ']:['ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน']).includes(a.duty))throw Error('ลำดับหรือบทบาทบุคลากรไม่ถูกต้อง');}}if(r.personnelAssignments.some(a=>!['inspection','supervision'].includes(a.group)))throw Error('ประเภทบุคลากรไม่ถูกต้อง');}}return s;}

// Plannet source profiles retain official identity without replacing internal keys.
export const plannetColumns=[['sourceId','ID Code','โครงการ'],['workCode','รหัสงาน','โครงการ'],['title','ลักษณะงาน','โครงการ'],['routeNumber','หมายเลขทางหลวง','ช่วงทาง'],['controlSection','ตอนควบคุม','ช่วงทาง'],['sectionName','ชื่อตอน/โครงการ','ช่วงทาง'],['kmStart','กม.เริ่มต้น','ช่วงทาง'],['kmEnd','กม.สิ้นสุด','ช่วงทาง'],['routeNote','หมายเหตุช่วงทาง','ช่วงทาง'],['direction','ทิศทาง','ช่วงทาง'],['distance','ระยะทาง กม.จริง','ผลผลิต'],['twoLaneDistance','ระยะทาง/2 ช่องจราจร','ผลผลิต'],['quantity','จำนวน','ปริมาณงาน'],['unit','หน่วย','ปริมาณงาน'],['signedAt','ลงวันที่','สัญญา'],['contract','เลขที่','สัญญา'],['start','เริ่มต้น','สัญญา'],['end','สิ้นสุด','สัญญา'],['sourceExtendedEnd','ขยายระยะเวลา','สัญญา'],['budgetAct','พ.ร.บ.','งบประมาณ'],['allocatedBudget','จัดสรร','งบประมาณ'],['contractValue','วงเงินสัญญา','งบประมาณ'],['poAmount','PO','งบประมาณ'],['duration','ระยะเวลา (วัน)','งบประมาณ'],['sourceExtensionDays','ขยายระยะเวลา (วัน)','งบประมาณ'],['carryBudget','เงินกันไปปี','งบประมาณ'],['contractorRaw','ผู้ดำเนินการ','ผู้รับจ้าง'],['sourceActual','ผลงาน (%)','การดำเนินงานสะสม'],['deliveryDate','วันส่งมอบงาน','การดำเนินงานสะสม'],['acceptanceDate','วันตรวจรับงาน','การดำเนินงานสะสม'],['paidFiscal','ภายในปีงบประมาณ','เบิกจ่าย'],['paidCarry','เบิกจ่ายในส่วนเงินกัน','เบิกจ่าย'],['actualCost','รวมโครงการ','เบิกจ่าย'],['paymentMonth','เดือน/ปี','เบิกจ่าย'],['sourceStatus','สถานะ','เบิกจ่าย'],['budgetAccount','บัญชีงบประมาณ','ข้อมูลประกอบ'],['note','หมายเหตุ','ข้อมูลประกอบ'],['contractorCanonicalName','ชื่อผู้รับจ้างมาตรฐาน','ข้อมูลอ้างอิง'],['contractorAliases','ชื่อเรียกอื่นผู้รับจ้าง JSON','ข้อมูลอ้างอิง']];
const plannetNumeric=new Set(['distance','twoLaneDistance','quantity','budgetAct','allocatedBudget','contractValue','poAmount','duration','sourceExtensionDays','carryBudget','sourceActual','paidFiscal','paidCarry','actualCost']);
export const cleanSource=v=>String(v??'').replace(/_x000D_/gi,'\n').replace(/_x0009_/gi,'\t').replace(/\r/g,'').trim();
export const personnelDuty=(group,ordinal)=>group==='inspection'?(ordinal===1?'ประธาน':'กรรมการ'):(ordinal===1?'ผู้ควบคุมงาน':'ผู้ช่วยผู้ควบคุมงาน');
export function parsePersonnelDetails(value,group='supervision'){const entries=[];let buffer='',open=0;for(const part of cleanSource(value).split(/\n+/)){if(!part.trim())continue;if(!open&&buffer){entries.push(buffer);buffer='';}buffer+=(buffer?' ':'')+part;open+=(part.match(/\(/g)||[]).length-(part.match(/\)/g)||[]).length;}if(buffer)entries.push(buffer);const seen=new Set(),result=[];for(const line of entries){let source=line.replace(/^\s*\d+(?:\.\d+)*[.)]?\s*/,''),name='',position='',depth=0;for(const ch of source){if(ch==='('){if(depth++)position+=ch;}else if(ch===')'){if(depth>0){if(--depth)position+=ch;}else name+=ch;}else if(depth)position+=ch;else name+=ch;}if(depth)throw Error('วงเล็บตำแหน่งบุคลากรไม่ครบ');name=name.normalize('NFKC').replace(/\s+/g,' ').trim();position=position.replace(/\s+/g,' ').trim();if(!name||seen.has(name))continue;seen.add(name);const ordinal=result.length+1;result.push({name,position,ordinal,duty:personnelDuty(group,ordinal)});}return result;}
export function parsePersonnel(value){return parsePersonnelDetails(value).map(x=>x.name);}
export function assignmentDetails(s,r,group){const assignments=(r.personnelAssignments||[]).filter(x=>x.group===group).sort((a,b)=>a.ordinal-b.ordinal);if(assignments.length)return assignments.map(x=>({...x,name:s.supervisors.find(p=>p.id===x.personId)?.name||x.name||''}));const ids=group==='inspection'?r.committeeIds:r.supervisorIds;return (ids|| (group==='supervision'&&r.supervisorId?[r.supervisorId]:[])).map((personId,i)=>({personId,group,ordinal:i+1,name:s.supervisors.find(p=>p.id===personId)?.name||'',position:'',duty:personnelDuty(group,i+1)})).filter(x=>x.name);}
export function setContractPersonnel(s,r,group,members){s.supervisors||=[];const byName=new Map(s.supervisors.map(p=>[p.name.normalize('NFKC').replace(/\s+/g,' ').trim(),p])),seen=new Set(),assignments=[];let created=0;for(const input of members){const name=String(input.name||'').normalize('NFKC').replace(/\s+/g,' ').trim();if(!name)throw Error('ชื่อบุคลากรว่าง');let person=s.supervisors.find(p=>p.id===input.personId)||byName.get(name);if(!person){person={id:'PERSON-'+uid(),name,personRoles:[]};s.supervisors.push(person);byName.set(name,person);created++;}if(seen.has(person.id))throw Error('บุคลากรซ้ำในกลุ่มเดียวกัน: '+name);seen.add(person.id);if(!person.position&&input.position?.trim())person.position=input.position.trim();person.personRoles=[...new Set([...(person.personRoles||[]),group])];const ordinal=assignments.length+1;assignments.push({personId:person.id,group,ordinal,position:String(input.position||'').trim(),duty:input.duty||personnelDuty(group,ordinal)});}
 r.personnelAssignments=[...(r.personnelAssignments||[]).filter(x=>x.group!==group),...assignments];r[group==='inspection'?'committeeIds':'supervisorIds']=assignments.map(x=>x.personId);r.personnelImported=true;r.personnelManaged=true;if(group==='supervision'){r.supervisorId=assignments[0]?.personId||'';r.supervisor=s.supervisors.find(p=>p.id===r.supervisorId)?.name||'';}return created;}
export const shortSupervisor=v=>String(v||'').trim().split(/\s+/)[0]+'ฯ';
export function registrySourceMatch(s,row,year,funding){const list=(s.contractRegistry||[]).filter(r=>r.year===+year&&(r.funding||'DOH')===funding);return row.id?list.find(r=>r.id===row.id):row.sourceId?list.find(r=>String(r.sourceId||'').trim()===String(row.sourceId).trim())||list.find(r=>contractKey(r.contract)===contractKey(row.contract)):list.find(r=>contractKey(r.contract)===contractKey(row.contract));}
export function latestContractEntry(s,r){const pid=r.projectId;if(!pid)return null;const latest=s.reports.filter(x=>x.end&&x.entries?.[pid]).sort((a,b)=>b.end.localeCompare(a.end))[0];const unloaded=s.reports.filter(x=>x._unloaded&&x.end&&x.year===r.year&&(x.funding||'DOH')===(r.funding||'DOH')).some(x=>!latest||x.end>latest.end);if(unloaded&&s.loadedScope?.latestEntries?.[pid])return {entry:s.loadedScope.latestEntries[pid],report:null};return latest?{entry:latest.entries[pid],report:latest}:s.loadedScope?.latestEntries?.[pid]?{entry:s.loadedScope.latestEntries[pid],report:null}:null;}
export function registryCurrent(s,r){const latest=latestContractEntry(s,r),e=latest?.entry,actual=e?+e.actual:r.sourceActual??r.actual??0;return {...r,currentActual:actual,currentPayment:e?.payment||r.payment||'',currentReport:latest?.report?.id||'',note:r.note??e?.note??'',sourceStatus:(e?.payment==='เบิกจ่ายแล้ว'||r.payment==='เบิกจ่ายแล้ว')?'แล้วเสร็จ':'',physicalComplete:actual>=100};}
export const registryExpired=(s,r)=>expired(r)&&!registryCurrent(s,r).physicalComplete&&registryCurrent(s,r).currentPayment!=='เบิกจ่ายแล้ว';
export function personnelNames(s,r,role='supervision'){const ids=role==='inspection'?r.committeeIds:r.supervisorIds,byId=new Map(s.supervisors.map(x=>[x.id,x]));return ids?.length?ids.map(id=>byId.get(id)?.name).filter(Boolean):role==='supervision'?[s.supervisors.find(x=>x.id===r.supervisorId)?.name||r.supervisor].filter(Boolean):[];}
export function g4RowsToPersonnel(rows,sheet=''){const header=rows.slice(0,6).find(r=>r.some(v=>cleanSource(v)==='ID Code'));if(!header)return [];const idCol=header.findIndex(v=>cleanSource(v)==='ID Code'),supervisorCol=header.findIndex(v=>cleanSource(v)==='ผู้ควบคุมงาน'),second=rows[rows.indexOf(header)+1]||[],flatCommitteeCol=header.findIndex(v=>cleanSource(v)==='ตรวจรับพัสดุ'),committeeCol=flatCommitteeCol>=0?flatCommitteeCol:second.findIndex(v=>cleanSource(v)==='ตรวจรับพัสดุ'),contractCol=header.findIndex(v=>cleanSource(v)==='เลขที่');if(supervisorCol<0||committeeCol<0)throw Error('ไม่พบคณะกรรมการตรวจรับพัสดุ/ผู้ควบคุมงาน');return rows.slice(rows.indexOf(header)+(flatCommitteeCol>=0?1:2)).filter(r=>cleanSource(r[idCol])||cleanSource(r[contractCol])).map((r,i)=>{const committeeMembers=parsePersonnelDetails(r[committeeCol],'inspection'),supervisorMembers=parsePersonnelDetails(r[supervisorCol],'supervision');for(const [members,label,group]of [[committeeMembers,'บทบาทตรวจรับ JSON','inspection'],[supervisorMembers,'บทบาทผู้ควบคุม JSON','supervision']]){const c=header.findIndex(v=>cleanSource(v)===label);if(c>=0&&r[c]){let roles;try{roles=JSON.parse(r[c]);}catch{throw Error('รูปแบบบทบาทบุคลากรไม่ถูกต้อง');}if(!Array.isArray(roles)||roles.length!==members.length)throw Error('จำนวนบทบาทไม่ตรงรายชื่อ');members.forEach((m,j)=>{if(!(group==='inspection'?['ประธาน','กรรมการ']:['ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน']).includes(roles[j]))throw Error('บทบาทไม่ตรงประเภทบุคลากร');m.duty=roles[j];});}}return {sourceId:cleanSource(r[idCol]),contract:cleanSource(r[contractCol]),committee:committeeMembers.map(x=>x.name),supervisors:supervisorMembers.map(x=>x.name),committeeMembers,supervisorMembers,sourceRow:i+6,sourceSheet:sheet};});}
export function previewPersonnelImport(s,records,year,funding){const seen=new Set();return records.map((row,index)=>{const r=registrySourceMatch(s,{sourceId:row.sourceId,contract:row.contract},year,funding),errors=[];if(!r)errors.push('ไม่พบ ID Code ในทะเบียนของปีและกลุ่มงบที่เลือก');if(seen.has(row.sourceId||contractKey(row.contract)))errors.push('ID Code หรือสัญญาซ้ำในไฟล์');seen.add(row.sourceId||contractKey(row.contract));if(r&&row.contract&&contractKey(row.contract)!==contractKey(r.contract))errors.push('ID Code ตรงแต่เลขสัญญาต่าง กรุณาตรวจทะเบียน');const simple=xs=>xs.map(({name,position,ordinal,duty})=>({name:name.normalize('NFKC'),position,ordinal,duty})),before=r?{committeeMembers:simple(assignmentDetails(s,r,'inspection')),supervisorMembers:simple(assignmentDetails(s,r,'supervision'))}:{committeeMembers:[],supervisorMembers:[]};const next={};for(const [key,namesKey,group]of [['committeeMembers','committee','inspection'],['supervisorMembers','supervisors','supervision']]){let members=row[key]||row[namesKey]?.map((name,i)=>({name,position:'',ordinal:i+1,duty:personnelDuty(group,i+1)}))||[];next[key]=members.length?simple(members):before[key];}return {index,record:{...row,...next,committee:next.committeeMembers.map(x=>x.name),supervisors:next.supervisorMembers.map(x=>x.name)},registryId:r?.id,errors,changes:canonicalData(before)===canonicalData(next)?[]:importChanges(before,next)};});}
export function applyPersonnelImport(s,preview,selected){const next=cloneForMutation(s),at=new Date().toISOString();let updated=0,unchanged=0,created=0,updatedPeople=0;for(const x of preview){if(selected&&!selected.includes(String(x.index)))continue;if(x.errors.length)throw Error(x.errors.join(' · '));updatedPeople+=seedPersonnelMasterPositions(next,[x.record]);const r=next.contractRegistry.find(r=>r.id===x.registryId);if(!x.changes.length){unchanged++;continue;}for(const [key,group]of [['committeeMembers','inspection'],['supervisorMembers','supervision']])if(x.record[key]?.length)created+=setContractPersonnel(next,r,group,x.record[key]);const old=s.contractRegistry.find(v=>v.id===r.id);r.dataChange={kind:'updated',at,source:'นำเข้า ก-4 ชื่อ ตำแหน่ง และบทบาท',changes:importChanges(old,r).filter(c=>!c.path.startsWith('dataChange'))};delete r.reviewedAt;const p=next.projects.find(p=>p.id===r.projectId);if(p)Object.assign(p,{supervisorId:principalSupervisor(next,r)?.personId||r.supervisorId,supervisor:(principalSupervisor(next,r)?shortSupervisor(principalSupervisor(next,r).name):''),supervisorIds:clone(r.supervisorIds||[]),committeeIds:clone(r.committeeIds||[])});updated++;}return {state:next,updated,unchanged,created,updatedPeople};}
export async function registryWorkbook(s,records,profile='plannet',year){if(records.length<200||typeof Worker==='undefined')return profile==='personnel'?personnelExportXLSX(s,records):registryXLSX(profile==='plannet'?plannetExportRows(s,records):profile==='system'?registrySystemRows(s,records):profile==='human'?registryHumanRows(s,records):registryExportRows(s,records),profile==='plannet'?{columns:plannetColumns,plannet:true,year}:profile==='system'?{columns:registrySystemColumns}:profile==='human'?{columns:registryHumanColumns}:{});const code=`import * as A from ${JSON.stringify(import.meta.url)};onmessage=async e=>{try{const {s,records,profile,year}=e.data,blob=profile==='personnel'?A.personnelExportXLSX(s,records):A.registryXLSX(profile==='plannet'?A.plannetExportRows(s,records):profile==='system'?A.registrySystemRows(s,records):profile==='human'?A.registryHumanRows(s,records):A.registryExportRows(s,records),profile==='plannet'?{columns:A.plannetColumns,plannet:true,year}:profile==='system'?{columns:A.registrySystemColumns}:profile==='human'?{columns:A.registryHumanColumns}:{}),buffer=await blob.arrayBuffer();postMessage({buffer},[buffer]);}catch(error){postMessage({error:error.message});}};`,url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));let worker;const systemFallback=()=>registryXLSX(registrySystemRows(s,records),{columns:registrySystemColumns});try{try{worker=new Worker(url,{type:'module'});}catch(error){if(profile==='system')return systemFallback();throw error;}const output=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{worker.terminate();reject(Error('สร้างไฟล์นานเกินกำหนด กรุณาส่งออกเป็นชุดย่อย'));},60000);worker.onmessage=e=>{clearTimeout(timeout);e.data.error?reject(Error(e.data.error)):resolve(new Blob([e.data.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));};worker.onerror=event=>{clearTimeout(timeout);if(profile==='system'){event.preventDefault();resolve(null);}else reject(Error('สร้างไฟล์ไม่สำเร็จ กรุณาลองส่งออกใหม่'));};const {importHistory,...active}=s;worker.postMessage({s:active,records,profile,year});});return output??systemFallback();}finally{worker?.terminate();URL.revokeObjectURL(url);}}

export function personnelExportXLSX(s,records){const format=(r,group)=>assignmentDetails(s,r,group).map(a=>a.ordinal+'.'+a.name+(a.position?' ('+a.position+')':'')).join('\n');return registryXLSX(records.map(r=>({sourceId:r.sourceId||'',contract:r.contract,committeeText:format(r,'inspection'),supervisorText:format(r,'supervision'),committeeRoles:JSON.stringify(assignmentDetails(s,r,'inspection').map(a=>a.duty)),supervisorRoles:JSON.stringify(assignmentDetails(s,r,'supervision').map(a=>a.duty))})),{columns:[['sourceId','ID Code'],['contract','เลขที่'],['committeeText','ตรวจรับพัสดุ'],['supervisorText','ผู้ควบคุมงาน'],['committeeRoles','บทบาทตรวจรับ JSON'],['supervisorRoles','บทบาทผู้ควบคุม JSON']],hiddenKeys:['committeeRoles','supervisorRoles']});}

export function rebuildReferenceMasters(before,sourcePersonnel=[]){const next=clone(before),norm=v=>String(v||'').normalize('NFKC').replace(/\s+/g,' ').trim(),oldContractors=new Map(before.contractors.map(x=>[x.id,x])),oldNames=new Map(before.contractors.map(x=>[norm(x.name),x])),oldPeople=new Map(before.supervisors.map(x=>[norm(x.name),x]));const sourceNames=new Set(sourcePersonnel.flatMap(r=>[...(r.committeeMembers||[]),...(r.supervisorMembers||[])].map(m=>norm(m.name)))),sourceContracts=new Set();const members=new Map(before.contractRegistry.map(r=>[r.id,{inspection:assignmentDetails(before,r,'inspection').filter(m=>sourceNames.has(norm(m.name))),supervision:assignmentDetails(before,r,'supervision').filter(m=>sourceNames.has(norm(m.name)))}]));for(const row of sourcePersonnel){const r=registrySourceMatch(next,row,2569,'DOH');if(!r)throw Error('ไม่พบโครงการสำหรับสร้างบุคลากรใหม่: '+row.sourceId);sourceContracts.add(r.id);members.set(r.id,{inspection:row.committeeMembers||[],supervision:row.supervisorMembers||[]});}next.contractors=[];next.supervisors=[];const contractors=new Map(),people=new Map();for(const r of next.contractRegistry){const prior=oldContractors.get(r.contractorId),name=norm(r.contractorRaw||prior?.name);if(name){let master=contractors.get(name);if(!master){const existing=oldNames.get(name);master={id:existing?.id||stableId('CTR',name),name,...(existing?.code?{code:existing.code}:{}),address:existing?.address||prior?.address||'',phone:existing?.phone||prior?.phone||''};next.contractors.push(master);contractors.set(name,master);}r.contractorId=master.id;r.contractorNeedsReview=false;}else{r.contractorId='';r.contractorNeedsReview=true;}
 const legacyText=r.supervisor||next.projects.find(p=>p.id===r.projectId)?.supervisor||'',groups=members.get(r.id)||{inspection:[],supervision:[]};r.personnelAssignments=[];r.committeeIds=[];r.supervisorIds=[];r.supervisorId='';for(const group of ['inspection','supervision']){for(const m of groups[group]){const name=norm(m.name);if(!name)continue;if(!people.has(name)){const existing=oldPeople.get(name),person={id:existing?.id||stableId('PERSON',name),name,personRoles:[],...(existing?.code?{code:existing.code}:{})};people.set(name,person);next.supervisors.push(person);}}setContractPersonnel(next,r,group,groups[group].map(m=>({...m,personId:people.get(norm(m.name))?.id,name:norm(m.name)})));}
 if(!sourceContracts.has(r.id)&&!r.supervisorIds.length&&legacyText){r.legacySupervisorText=legacyText;r.supervisor=legacyText;r.personnelImported=false;}const p=next.projects.find(p=>p.id===r.projectId);if(p){p.registryId=r.id;p.contractorId=r.contractorId;p.contractor=contractors.get(name)?.name||r.contractorRaw||'';p.supervisorId=principalSupervisor(next,r)?.personId||r.supervisorId;p.supervisor=r.personnelImported?(principalSupervisor(next,r)?shortSupervisor(principalSupervisor(next,r).name):''):r.supervisor||'';}}
 normalizeState(next);validateRegistryRelations(next);return {state:next,removedContractors:before.contractors.filter(x=>!next.contractors.some(y=>y.id===x.id)).length,removedPeople:before.supervisors.filter(x=>!next.supervisors.some(y=>y.id===x.id)).length,contractors:next.contractors.length,people:next.supervisors.length};}
export const canonicalSectionName=v=>String(v||'').normalize('NFKC').replace(/\s+ตอน(?:ที่)?\s*[0-9๐-๙]+(?:\s*[-–]\s*[0-9๐-๙]+)?\s*$/u,'').replace(/\s*[-–]\s*/g,' - ').replace(/\s+/g,' ').trim();
export const contractorNameKey=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s.\-–()]/g,'');
const contractorCore=v=>contractorNameKey(v).replace(/^(?:บริษัท|บจก|ห้างหุ้นส่วนจำกัด|หจก)/,'').replace(/จำกัด(?:มหาชน)?$/,'');
export function contractorCandidates(s,name){const raw=contractorNameKey(name);if(!raw)return {matches:[],suggestions:[]};let matches=s.contractors.filter(c=>[c.name,...(c.aliases||[])].some(n=>contractorNameKey(n)===raw));const verified=matches.filter(c=>!c.needsNameReview);if(verified.length)matches=verified;if(matches.length)return {matches,suggestions:[]};const similarity=(a,b)=>{if(a===b)return 1;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=row;}return 1-prev[b.length]/Math.max(a.length,b.length,1);};const core=contractorCore(name),suggestions=s.contractors.map(c=>({id:c.id,name:c.name,score:Math.max(...[c.name,...(c.aliases||[])].map(n=>similarity(core,contractorCore(n))))})).filter(c=>c.score>=.65).sort((a,b)=>b.score-a.score).slice(0,5);return {matches,suggestions};}
export function rememberContractorAlias(s,id,name){const c=s.contractors.find(x=>x.id===id);if(!c)throw Error('ไม่พบผู้รับจ้างที่เลือก');const key=contractorNameKey(name);if(!key||key===contractorNameKey(c.name))return;const owners=contractorCandidates(s,name).matches;if(owners.some(x=>x.id!==id&&!x.needsNameReview))throw Error('ชื่อจากไฟล์นี้ผูกกับผู้รับจ้างรายอื่นแล้ว กรุณาตรวจสอบก่อน');if((c.aliases||[]).some(x=>contractorNameKey(x)===key))return;c.aliases=[...new Set([...(c.aliases||[]),String(name).trim()])];}
export function fillPersonnelPositions(s){const people=new Map((s.supervisors||[]).map(p=>[p.id,p])),positions=new Map();for(const r of s.contractRegistry||[])for(const a of r.personnelAssignments||[]){if(!a.position?.trim())continue;if(!positions.has(a.personId))positions.set(a.personId,new Set());positions.get(a.personId).add(a.position.trim());}for(const [id,values]of positions){const p=people.get(id);if(p&&!p.position&&values.size===1)p.position=[...values][0];}return s;}
export function seedPersonnelMasterPositions(s,records){let count=0;const people=new Map(s.supervisors.map(p=>[p.name.normalize('NFKC').replace(/\s+/g,' ').trim(),p]));for(const r of records)for(const m of [...(r.committeeMembers||[]),...(r.supervisorMembers||[])]){const p=people.get(m.name.normalize('NFKC').replace(/\s+/g,' ').trim());if(p&&!p.position&&m.position?.trim()){p.position=m.position.trim();count++;}}return count;}
export function principalSupervisor(s,r){return assignmentDetails(s,r,'supervision').find(a=>a.duty==='ผู้ควบคุมงาน')||null;}
export function weeklyExpired(p,e,reference){return !!reference&&statusKey(e)==='ongoing'&&!!effectiveEnd(p)&&effectiveEnd(p)<reference;}
export function pruneClosedReports(s){const next=clone(s),latest=new Map();for(const r of next.reports||[]){if(!r.locked)continue;const key=[r.year,r.funding||'DOH'].join('|'),old=latest.get(key);if(!old||(r.end||r.reference||'')>(old.end||old.reference||''))latest.set(key,r);}const kept=next.reports.filter(r=>!r.locked||latest.get([r.year,r.funding||'DOH'].join('|'))?.id===r.id),ids=new Set(kept.map(r=>r.id));next.settings.reportBaselines||={};for(const r of kept){const entries={...(next.settings.reportBaselines[r.id]||{})};for(const prior of next.reports.filter(x=>x.id!==r.id&&x.year===r.year&&(x.funding||'DOH')===(r.funding||'DOH')&&x.end<r.start).sort((a,b)=>b.end.localeCompare(a.end)))for(const [id,e]of Object.entries(prior.entries||{}))entries[id]??=clone(e);if(Object.keys(entries).length)next.settings.reportBaselines[r.id]=entries;for(const id of Object.keys(r.entries||{})){const p=r.snapshots?.[id]||next.projects.find(p=>p.id===id);if(!p)continue;const names=effectiveReportNames(s,r,p);for(const [field,supervisor]of [['title',false],['supervisor',true],['contractor','contractor']])if(names[field]!==undefined)setReportDisplayName(next,r,id,names[field],supervisor);}}next.reports=kept;for(const key of ['reportDisplayNames','reportSupervisorNames','reportContractorNames','reportBaselines'])if(next.settings[key])for(const id of Object.keys(next.settings[key]))if(!ids.has(id))delete next.settings[key][id];return {state:next,removed:s.reports.filter(r=>!ids.has(r.id)).map(r=>r.id),kept:kept.map(r=>r.id)};}

export function quantityUnits(s,current=''){return [...new Set([current,...(s.contractRegistry||[]).map(r=>r.unit)].map(x=>String(x||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th'));}

export function syncRoadMasters(s){s.settings||={};const previous=s.settings.roadSections||[];if(!Array.isArray(previous)||previous.some(r=>!r||!r.id||['routeNumber','controlSection','sectionName'].some(k=>typeof r[k]!=='string'))||new Set(previous.map(r=>r.id)).size!==previous.length)throw Error('ข้อมูลพื้นฐานทางหลวงไม่ถูกต้อง');const byKey=new Map();for(const src of [...previous,...(s.contractRegistry||[]).flatMap(r=>r.segments||[])]){const row={routeNumber:src.routeNumber||'',controlSection:src.controlSection||'',sectionName:canonicalSectionName(src.sectionName)};if(!Object.values(row).some(Boolean))continue;const key=[row.routeNumber,row.controlSection,row.sectionName].join('|');if(!byKey.has(key))byKey.set(key,src.id&&src.routeNumber===row.routeNumber&&src.controlSection===row.controlSection&&src.sectionName===row.sectionName?src:{id:src.id||stableId('ROAD',key),...row});}const next=[...byKey.values()];if(JSON.stringify(previous)!==JSON.stringify(next))s.settings.roadSections=next;return s;}
export function readG3HTML(text,profile='plannet'){
 const doc=new DOMParser().parseFromString(text,'text/html'),table=doc.querySelector('table');
 if(!table)throw Error('ไม่พบตารางในไฟล์');const grid=[];
 for(const [i,tr]of [...doc.querySelectorAll('table')].filter(t=>!t.parentElement.closest('table')).flatMap(t=>[...t.rows]).entries()){grid[i]||=[];let c=0;for(const cell of tr.cells){while(grid[i][c]!==undefined)c++;const value=cell.innerHTML.replace(/<br\s*\/?\s*>/gi,'\n'),node=new DOMParser().parseFromString(value,'text/html'),content=node.body.textContent.trim();const rs=Math.min(100,cell.rowSpan||1),cs=Math.min(150,cell.colSpan||1);for(let r=0;r<rs;r++){grid[i+r]||=[];for(let k=0;k<cs;k++)grid[i+r][c+k]=r===0&&k===0?content:'';}c+=cs;}if(c>150||i>10000)throw Error('ตารางเกินขนาดที่รองรับ');}
 const dataStart=grid.findIndex(row=>/^\d+$/.test(row[3]||'')&&!!row[39]&&!!row[5]);if(dataStart<0)throw Error('ไม่พบแถวสัญญาในไฟล์ ก-3');
 const headers=grid.slice(0,dataStart).map(row=>row.map(v=>String(v||'').replace(/\s*\(วัน\)/g,'').trim()));
 const emergency=profile==='emergency'||headers.some(row=>row.includes('แจ้งคืนเงินเหลือ'));const find=label=>{for(const row of headers){const i=row.findIndex(v=>v.replace(/\s/g,'')===label);if(i>=0)return i;}return -1;};
 const account=find('บัญชีงบประมาณ'),notes=headers.reduce((n,row)=>row.findIndex((v,i)=>i>50&&v==='หมายเหตุ')>=0?row.findIndex((v,i)=>i>50&&v==='หมายเหตุ'):n,-1);
 const data=grid.slice(dataStart).filter(row=>/^\d+$/.test(row[3]||'')&&row[39]).map(row=>{const out=row.slice(0,59);out[59]=emergency?'งบฉุกเฉิน':row[account]||'';out[60]='';out[61]=row[notes]||'';return out;});
 // Reuse the established G-3 normalizer with its seven-row header contract.
 const normalized=[...headers];while(normalized.length<7)normalized.push([]);const records=plannetRowsToRegistry([...normalized,...data],'HTML G-3');
 return {records,sheets:['HTML G-3'],fiscalYear:+String(grid[0]?.[0]).match(/ปีงบประมาณ\s*(\d{4})/)?.[1]||undefined};
}
export function plannetRowsToRegistry(rows,sheet=''){if(rows.slice(0,7).some(r=>r.some(v=>cleanSource(v)==='แจ้งคืนเงินเหลือ')))rows=rows.map(r=>!r[39]||!/^[A-Za-z0-9._-]+$/.test(cleanSource(r[3]))?r:r.map((v,c)=>c===59?'งบฉุกเฉิน':c===61?r[65]||'':v));const records=g3RowsToRegistry(rows,sheet),source=records.map(r=>rows[r.sourceRow-1]);for(let i=0;i<records.length;i++){const r=records[i],v=source[i];if(typeof v[39]==='number'||v._dateColumns?.includes(39))throw Error('เลขสัญญาแถว '+r.sourceRow+' ถูกแปลงเป็นตัวเลข/วันที่ กรุณาใช้ข้อความจากต้นฉบับ');if(v._missingFormulaColumns?.some(c=>[3,4,5,7,8,9,11,12,13,14,15,16,17,18,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,61].includes(c)))throw Error('แถว '+r.sourceRow+' มีสูตรที่ยังไม่มีผลคำนวณ กรุณาเปิด Excel คำนวณและบันทึกก่อน');const cols={distance:15,twoLaneDistance:16,budgetAct:43,allocatedBudget:44,contractValue:45,poAmount:46,carryBudget:49,sourceActual:51,paidFiscal:54,paidCarry:55,actualCost:56,sourceStatus:58,budgetAccount:59,note:61};for(const [k,col]of Object.entries(cols)){const raw=cleanSource(v[col]);if(raw!==''){const n=Number(raw.replace(/,/g,''));if(plannetNumeric.has(k)&&!Number.isFinite(n))throw Error('แถว '+r.sourceRow+' '+k+' ไม่ใช่ตัวเลข');r[k]=plannetNumeric.has(k)?n:raw;}}r.segments=[];const pieces=[7,8,9,11,12,13,14].map(col=>cleanSource(v[col]).split('\n').map(x=>x.trim()));for(let j=0;j<Math.max(...pieces.map(x=>x.length));j++){const seg=Object.fromEntries(['routeNumber','controlSection','sectionName','kmStart','kmEnd','routeNote','direction'].map((k,a)=>[k,pieces[a][j]||'']));if(Object.values(seg).some(Boolean))r.segments.push(seg);}r.sourceStatus=cleanSource(v[58]);r.warnings=r.warnings.filter(x=>x!=='รอจับคู่ผู้รับจ้าง');}return records;}
export function plannetExportRows(s,records){return records.map(row=>{const r=registryCurrent(s,row),out={...r,budgetAccount:r.budgetAccountSource&&r.budgetAccountSource.split(/\s+-\s+/)[0].trim()===r.budgetAccount?r.budgetAccountSource:r.budgetAccount,sourceActual:r.currentActual,contractorRaw:r.contractorRaw||s.contractors.find(p=>p.id===r.contractorId)?.name,contractorCanonicalName:s.contractors.find(p=>p.id===r.contractorId)?.name||r.contractorRaw,contractorAliases:JSON.stringify(s.contractors.find(p=>p.id===r.contractorId)?.aliases||[])};for(const k of ['routeNumber','controlSection','sectionName','kmStart','kmEnd','routeNote','direction'])out[k]=(r.segments||[]).map(x=>x[k]||'').join('\n');for(const k of ['deliveryDate','acceptanceDate'])out[k]=r[k]||latestContractEntry(s,r)?.entry?.[k]||'';const paidDate=r.finalPaymentDate||latestContractEntry(s,r)?.entry?.paymentDate,month=parsePaymentMonth(paidDate?paidDate.slice(0,7):r.paymentMonth||'');out.paymentMonth=month?month.slice(5)+'/'+(+month.slice(0,4)+543):'';return out;});}
export function effectiveReportNames(s,r,p){const candidates=(s.reports||[]).filter(x=>x.end&&r.end&&x.end<=r.end).sort((a,b)=>b.end.localeCompare(a.end));const resolve=(key,field)=>{const direct=s.settings?.[key]?.[r.id]?.[p.id];if(direct!==undefined)return direct;const values=candidates.filter(x=>s.settings?.[key]?.[x.id]?.[p.id]!==undefined).map(x=>({from:x.end,value:s.settings[key][x.id][p.id]}));for(const item of s.settings?.reportNameHistory?.[p.id]||[])if(item.effectiveFrom<=r.end&&item[field]!==undefined)values.unshift({from:item.effectiveFrom,value:item[field]});return values.sort((a,b)=>b.from.localeCompare(a.from))[0]?.value;};return {title:resolve('reportDisplayNames','title'),supervisor:resolve('reportSupervisorNames','supervisor'),contractor:resolve('reportContractorNames','contractor')};}
export function setReportDisplayName(s,r,pid,value,supervisor=false){const key=supervisor==='contractor'?'reportContractorNames':supervisor?'reportSupervisorNames':'reportDisplayNames',field=supervisor==='contractor'?'contractor':supervisor?'supervisor':'title';s.settings[key]||={};s.settings[key][r.id]||={};s.settings[key][r.id][pid]=value;s.settings.reportNameHistory||={};const list=s.settings.reportNameHistory[pid]||=[];let item=list.find(x=>x.effectiveFrom===r.end);if(!item){item={effectiveFrom:r.end};list.push(item);}item[field]=value;}

function canonicalPaymentMonth(v){try{return parsePaymentMonth(v);}catch{return v;}}
export function paymentDateReviewHint(month,actual){if(actual)return '';try{const value=parsePaymentMonth(month);return value?'วันที่เสนอ 01/'+value.slice(5)+'/'+(+value.slice(0,4)+543)+' · รอตรวจสอบวันที่':'';}catch{return '';}} export function parsePaymentMonth(value){if(value===null||value===undefined||String(value).trim()==='')return '';if(typeof value==='number')return parseG3Date(value).slice(0,7);const raw=cleanSource(value),thai=raw.match(/^([^\s-]+)[\s-]+(\d{2,4})$/);if(thai&&!/^\d{4}-/.test(raw))return parseG3Date('1 '+thai[1]+' '+thai[2]).slice(0,7);if(/^\d{4}-(0[1-9]|1[0-2])$/.test(raw))return raw;const m=raw.match(/^(\d{1,2})\/(\d{4})$/);if(!m||+m[1]<1||+m[1]>12)throw Error('เดือน/ปีเบิกจ่ายไม่ถูกต้อง: '+raw);return String(+m[2]>2400?+m[2]-543:+m[2])+'-'+m[1].padStart(2,'0');}
export function readPlannetSubset(rows,sheet='',date1904=false){const keys=rows[0].map(label=>plannetColumns.find(([,name])=>name===cleanSource(label).replace(/\s+25\d{2}$/,''))?.[0]);return rows.slice(1).filter(row=>row.some(x=>cleanSource(x))).map((row,i)=>{const out={sourceSheet:sheet,sourceRow:i+2,sourceProfile:'pn-export'};for(let c=0;c<keys.length;c++){const key=keys[c];if(!key)continue;let value=row[c]??'';if(key==='paymentMonth')value=parsePaymentMonth(typeof value==='number'&&date1904?value+1462:value);else if(registryDateKeys.has(key)&&value!=='')value=parseG3Date(typeof value==='number'&&date1904?value+1462:value);else if(plannetNumeric.has(key)&&cleanSource(value)!==''){value=Number(String(value).replace(/,/g,''));if(!Number.isFinite(value))throw Error('แถว '+(i+2)+' '+key+' ต้องเป็นตัวเลข');}else value=cleanSource(value);out[key]=value;}const routeKeys=['routeNumber','controlSection','sectionName','kmStart','kmEnd','routeNote','direction'],pieces=routeKeys.map(k=>String(out[k]||'').split('\n'));out.segments=[];for(let i=0;i<Math.max(...pieces.map(a=>a.length));i++){const seg=Object.fromEntries(routeKeys.map((k,j)=>[k,pieces[j][i]||'']));if(Object.values(seg).some(Boolean))out.segments.push(seg);}for(const k of routeKeys)delete out[k];if(out.paymentMonth){const m=out.paymentMonth.match(/^(\d{1,2})\/(\d{4})$/);out.paymentMonth=m?String(+m[2]>2400?+m[2]-543:+m[2])+'-'+m[1].padStart(2,'0'):out.paymentMonth;}return out;});}
export function syncRegistryCurrent(s,pid,e,keys){const r=s.contractRegistry?.find(r=>r.projectId===pid);if(!r)return;for(const [target,key]of [['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['finalPaymentDate','paymentDate'],['note','note'],['payment','payment']])if(keys.includes(key)&&e[key]!==undefined)r[target]=e[key];if(keys.includes('payment'))r.sourceStatus=e.payment==='เบิกจ่ายแล้ว'?'แล้วเสร็จ':'';r.updatedAt=new Date().toISOString();}

export const WEEKLY_REVALIDATION='weekly-revalidate-v1';
const WEEKLY_REVALIDATE_MARKER='pn-weekly/'+WEEKLY_REVALIDATION;
const WEEKLY_TAG=/^[a-f0-9]{64}$/;
/**
 * Encode the current connection for equality checks and the hashed key; this raw value is not persisted.
 * @param {{url?:string,key?:string}|null} c Current connection, if any.
 * @returns {string} Encoded connection identity.
 */
const weeklyConfigIdentity=c=>JSON.stringify([c?.url,c?.key]);
/**
 * Encode the same funding/year/report tuple that the server includes in its validator receipt.
 * @param {object} d Hydrated screen with a loadedScope.
 * @returns {string} Encoded scope tuple.
 */
const weeklyScopeIdentity=d=>JSON.stringify([d?.loadedScope?.funding,d?.loadedScope?.year,d?.loadedScope?.reportId]);
/**
 * Reject revisions that cannot be compared exactly in JavaScript.
 * @param {unknown} v Workspace revision.
 * @returns {boolean} True for a nonnegative safe integer.
 */
const weeklyValidRevision=v=>Number.isSafeInteger(v)&&v>=0;
/**
 * Require an editable, hydrated screen with its matching unlocked report, not a partial receipt.
 * @param {object|null} d Candidate screen data from the RPC or cache.
 * @returns {boolean} Whether the required arrays, scope, settings, and revision are available.
 */
const weeklyValidScreen=d=>weeklyValidRevision(d?.revision)&&Array.isArray(d.contractors)&&Array.isArray(d.projects)&&Array.isArray(d.reports)&&d.settings&&
 typeof d.loadedScope?.funding==='string'&&Number.isInteger(d.loadedScope?.year)&&typeof d.loadedScope?.reportId==='string'&&
 d.reports.some(r=>r.id===d.loadedScope.reportId&&r.locked===false);
/**
 * Accept a candidate snapshot only with a valid tag and matching funding when specified.
 * @param {{tag?:string,data?:object}|null} record Candidate cache or full receipt record.
 * @param {string|null} [funding] Requested funding, if explicit.
 * @returns {boolean} Whether the record can be considered for revalidation.
 */
const weeklyValidRecord=(record,funding)=>WEEKLY_TAG.test(record?.tag||'')&&weeklyValidScreen(record.data)&&(!funding||funding===record.data.loadedScope.funding);
/**
 * Read the current weekly screen, reusing a snapshot only when the server confirms its scope, revision, and tag.
 * @param {object} options
 * @param {{year?: number|null, reportId?: string|null, funding?: string|null}} options.scope Requested scope; explicit year/report uses the ordinary loader.
 * @param {() => ({url: string, key: string}|null|undefined)} options.config Current connection, checked again before using an asynchronous result.
 * @param {() => Promise<unknown>} options.ordinary Normal loader for unsupported scopes or invalid receipts.
 * @param {(scope: object, marker: string) => Promise<unknown>} options.request Version-aware screen request, with a conditional marker if a usable snapshot exists.
 * @param {{read: (key: string) => Promise<unknown>, write: (key: string, record: {tag: string, data: unknown}) => Promise<unknown>}} options.cache Verified snapshot store, keyed by connection and funding.
 * @param {() => Promise<boolean>} options.clean Whether no pending workspace changes can invalidate the snapshot.
 * @returns {Promise<unknown>} A normal screen response or a full verified snapshot; full receipts refresh the cache when writable.
 * @throws {Error} If pending changes or a changed connection invalidate revalidation.
 */
export async function readWeeklyRevalidated({scope,config,ordinary,request,cache,clean}){
 const initial=weeklyConfigIdentity(config());
 if(scope.year!=null||scope.reportId!=null||!config()||!globalThis.crypto?.subtle)return ordinary();
 if(!await clean())throw Error('Weekly revalidation requires no pending changes');
 /**
  * @returns {Promise<void>} Rejects changed scope credentials or newly pending writes before returning data.
  */
 const guard=async()=>{if(weeklyConfigIdentity(config())!==initial||!await clean())throw Error('Weekly revalidation context changed');};
 let key,stored;
 try{
  const keyBytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([initial,scope.funding??null])));
  key=Array.from(new Uint8Array(keyBytes),b=>b.toString(16).padStart(2,'0')).join('');
  stored=await cache.read(key);
 }catch{return ordinary();}
 await guard();
 const cached=weeklyValidRecord(stored,scope.funding)?stored:null;
 const marker=cached?WEEKLY_REVALIDATE_MARKER+';'+cached.data.revision+';'+cached.tag:WEEKLY_REVALIDATE_MARKER;
 let response;
 try{response=await request(scope,marker);}catch{await guard();return ordinary();}
 await guard();
 if(response?.version!==WEEKLY_REVALIDATION)return response;
 if(response.status==='notModified'&&cached&&response.revision===cached.data.revision&&response.tag===cached.tag&&
  Array.isArray(response.scope)&&JSON.stringify(response.scope)===weeklyScopeIdentity(cached.data))return structuredClone(cached.data);
 if(response.status==='full'&&weeklyValidRecord(response,scope.funding)){
  try{await cache.write(key,{tag:response.tag,data:structuredClone(response.data)});}catch{}
  await guard();return response.data;
 }
 return ordinary();
}

/**
 * Open the revalidation snapshot store lazily; writes replace only the given key.
 * @returns {{read: (key: string) => Promise<unknown>, write: (key: string, record: {tag: string, data: unknown}) => Promise<unknown>}} Read and write after the IndexedDB transaction completes; unavailable storage rejects.
 */
export function weeklyRawScreenCache(){
 let db;
 /**
  * @returns {Promise<IDBDatabase>} Opens the snapshot store once; rejects if it is unavailable.
  */
 const open=()=>db??=new Promise((resolve,reject)=>{
  try{
   const req=indexedDB.open('pn-weekly-raw-screen-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('verified');
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
   req.onblocked=()=>reject(Error('Cache blocked'));
  }catch(error){reject(error);}
 });
 /**
  * Run a single keyed IndexedDB transaction and wait for completion.
  * @param {boolean} write Use a readwrite transaction if true.
  * @param {string} k Hashed connection and scope key.
  * @param {unknown} [value] Verified record for writes.
  * @returns {Promise<unknown>} Read result or written key.
  */
 async function run(write,k,value){
  const store=await open();
  return new Promise((resolve,reject)=>{
   const tx=store.transaction('verified',write?'readwrite':'readonly'), object=tx.objectStore('verified');
   const req=write?object.put(value,k):object.get(k);
   tx.oncomplete=()=>resolve(req.result);
   tx.onabort=()=>reject(tx.error);
   tx.onerror=()=>reject(tx.error);
  });
 }
 return {read:k=>run(false,k),write:(k,v)=>run(true,k,v)};
}
export const CSV_WORKSPACE_ID='00000000-0000-0000-0000-000000000001';
export const registryColumns=[['id','ID'],['workspaceId','workspace_id'],['year','ปีงบประมาณ'],['funding','กลุ่มงบ'],['contract','เลขสัญญา'],['title','ชื่องาน'],['workTypeId','ประเภทงาน'],['workCode','รหัสงาน'],['budgetAccount','บัญชีงบประมาณ'],['signedAt','วันที่ลงนาม'],['start','เริ่มต้นสัญญา'],['end','วันสิ้นสุดปัจจุบัน'],['duration','ระยะเวลาเดิม (วัน)'],['contractorRaw','ผู้ดำเนินการ (รอจับคู่)'],['contractValue','วงเงินค่างานตามสัญญา(บาท)'],['actualCost','ยอดเบิกจ่ายรวมโครงการ(บาท)'],['quantity','ปริมาณงาน'],['unit','หน่วยนับ'],['budgetAccountSource','บัญชีงบประมาณตามไฟล์ต้นฉบับ'],['finalPaymentDate','วันที่เบิกเงินงวดสุดท้าย'],['deliveryDate','วันส่งมอบงาน'],['acceptanceDate','วันตรวจรับงาน'],['paymentMonth','เดือนเบิกจ่ายจากต้นฉบับ'],['sourceExtendedEnd','วันสิ้นสุดหลังขยายจากต้นฉบับ'],['sourceExtensionDays','จำนวนวันขยายจากต้นฉบับ'],['sourceId','รหัสโครงการต้นฉบับ'],['sourceRow','แถวต้นฉบับ'],['supervisor','ผู้ควบคุมงาน'],['originalEnd','วันสิ้นสุดเดิมก่อนขยาย'],['extensions','ประวัติขยายสัญญา JSON'],['extras','ข้อมูลเพิ่มเติม JSON'],['warnings','ข้อควรตรวจสอบ']];
for(const [key,label]of plannetColumns)if(!registryColumns.some(([k])=>k===key))registryColumns.push([key,label]);registryColumns.push(['p301','ตั้งค่า พ.3-01 JSON'],['segments','ช่วงทาง JSON'],['committeeIds','คณะกรรมการ ID JSON'],['supervisorIds','ผู้ควบคุม ID JSON'],['personnelAssignments','บุคลากรและบทบาท JSON'],['legacySupervisorText','ข้อมูลผู้ควบคุมเดิมที่ยังไม่เชื่อม']);
const cleanCell=v=>String(v??'').replace(/_x000D_/gi,'\n').trim();
export const contractKey=v=>cleanCell(v).normalize('NFKC').replace(/^ป\s*\.?\s*น\s*\.?\s*/,'').replace(/\s/g,'').toUpperCase();
export function parseG3Date(v){if(v===null||v===undefined||v==='')return '';if(typeof v==='number'){if(!Number.isFinite(v)||v<=0||v>2958465)throw Error('วันที่ตัวเลขใน Excel ไม่ถูกต้อง');return new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000).toISOString().slice(0,10);}let text=cleanCell(v).replace(/\s+0{1,2}:00(?::00)?$/,'');if(/^\d{4}-\d{2}-\d{2}/.test(text)){const date=text.slice(0,10);if(Number.isNaN(Date.parse(date+'T00:00:00Z'))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('วันที่ไม่ถูกต้อง: '+text);return date;}const months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];let m=text.match(/^(\d{1,2})[\s-]+([^\s]+?)[\s-]+(\d{2,4})$/),d,month,y;if(m){d=+m[1];month=months.indexOf(m[2])+1;if(!month)month=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'].indexOf(m[2])+1;y=+m[3];}else{m=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);if(!m)throw Error('อ่านวันที่ไม่ได้: '+text);d=+m[1];month=+m[2];y=+m[3];}if(y<100)y+=2500;if(y>2400)y-=543;const iso=String(y)+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(month<1||month>12||new Date(iso+'T00:00:00Z').toISOString().slice(0,10)!==iso)throw Error('วันที่ไม่ถูกต้อง: '+text);return iso;}
export const registryFileColumns=registryColumns.filter(([k])=>!['workspaceId','sourceRow','warnings'].includes(k));
const registryHumanKeys=new Set('sourceId year funding contract title workTypeId workCode budgetAccount signedAt start end originalEnd duration contractValue actualCost quantity unit contractorRaw supervisor note routeNumber controlSection sectionName kmStart kmEnd finalPaymentDate deliveryDate acceptanceDate payment'.split(' '));export const registryHumanColumns=registryFileColumns.filter(([key])=>registryHumanKeys.has(key)).map(([key,label])=>[key,({sourceId:'ID Code',contractorRaw:'ผู้รับจ้าง'})[key]||label]);export function registryHumanRows(s,records){return registryExportRows(s,records).map(row=>({...row,contractorRaw:row.contractorCanonicalName||row.contractorRaw}));} export const registrySystemColumns=registryHumanColumns.map(([k,label])=>[k,({controlSection:'รหัสตอนควบคุม',sectionName:'ชื่อตอน'})[k]||label]).concat([['paymentMonth','เดือน/ปีเบิกจ่ายจากต้นฉบับ'],['direction','ฝั่งที่ทำงาน'],['routeNote','หมายเหตุช่วงทาง'],['segments','ช่วงทาง JSON']]); export function registrySystemRows(s,records){return registryHumanRows(s,records).map((row,i)=>systemRegistryFileRow({...row,workTypeId:s.workTypes?.find(t=>t.id===records[i].workTypeId||t.name===records[i].workTypeId)?.name||''}));}
export function registryCSV(records,columns=registryFileColumns){const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';return '\ufeff'+[columns.map(x=>quote(x[1])).join(','),...records.map(r=>columns.map(([k])=>quote(registryDateKeys.has(k)&&r[k]?fileDate(r[k]):k==='workspaceId'?CSV_WORKSPACE_ID:['extensions','extras','p301','segments','committeeIds','supervisorIds','personnelAssignments'].includes(k)&&r[k]!==undefined&&r[k]!==''?JSON.stringify(fileDates(r[k])):Array.isArray(r[k])?r[k].join(' | '):r[k])).join(','))].join('\r\n');}
export function registryExportRows(s,records){return records.map(r=>({...r,contractorCanonicalName:s.contractors.find(c=>c.id===r.contractorId)?.name||r.contractorRaw,contractorAliases:JSON.stringify(s.contractors.find(c=>c.id===r.contractorId)?.aliases||[]),contractorRaw:r.contractorRaw||s.contractors.find(c=>c.id===r.contractorId)?.name||'',supervisor:r.supervisor||s.supervisors.find(x=>x.id===r.supervisorId)?.name||'',workTypeId:s.workTypes.find(t=>t.id===r.workTypeId)?.name||r.workTypeId||'',...(r.personnelAssignments?{personnelAssignments:r.personnelAssignments.map(a=>({...a,name:s.supervisors.find(p=>p.id===a.personId)?.name||''}))}:{})}));}
const registryNumericKeys=new Set([...plannetNumeric,'year','duration','contractValue','actualCost','quantity','sourceExtensionDays','sourceRow']);
const registryDateKeys=new Set(['signedAt','start','end','originalEnd','finalPaymentDate','deliveryDate','acceptanceDate','sourceExtendedEnd']);
export function registryXLSX(records=[],options={}){
 const columns=options.columns?.map(c=>[c[0],options.plannet&&['carryBudget','paidCarry'].includes(c[0])?c[1]+' '+(+options.year+1):c[1],c[2]])||[...registryFileColumns.filter(([k])=>k!=='id'),...registryFileColumns.filter(([k])=>k==='id')],style=k=>registryDateKeys.has(k)?(options.plannet?1:2):registryNumericKeys.has(k)?(['contractValue','actualCost','quantity'].includes(k)?4:3):1;
 const cell=(value,i,row,key,header=false)=>{let valueType='inlineStr',body='';if(!header&&options.plannet&&registryDateKeys.has(key)&&value)value=fmt(value);if(!header&&!options.plannet&&registryDateKeys.has(key)&&value!==''){try{const date=parseG3Date(value);if(/^\d{4}-\d{2}-\d{2}$/.test(date)){value=Math.round((Date.parse(date+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000);valueType='n';}}catch{}}
 if(!header&&registryNumericKeys.has(key)&&value!==''&&value!==undefined&&Number.isFinite(Number(value))){value=Number(value);valueType='n';}
 if(valueType==='n')body=`<v>${value}</v>`;else body=`<is><t xml:space="preserve">${esc(value??'')}</t></is>`;
 return `<c r="${colName(i)}${row}" s="${header?5:style(key)}" t="${valueType}">${body}</c>`;};
 const offset=options.plannet?3:0,headerRow=1+offset,merges=[];const prefix=options.plannet?[`<row r="1">${cell('รายงานความก้าวหน้าผลการดำเนินงาน (แบบ ก-3) ปีงบประมาณ '+(options.year||''),0,1,'',true)}</row>`,`<row r="2">${cell('ข้อมูล ณ วันที่ '+fmt(today()),0,2,'',false)}</row>`,`<row r="3">${columns.map((c,i)=>cell(c[2]||'',i,3,'',true)).join('')}</row>`]:[];if(options.plannet){merges.push('A1:'+colName(columns.length-1)+'1','A2:'+colName(columns.length-1)+'2');for(let i=0;i<columns.length;){let j=i;while(j+1<columns.length&&columns[j+1][2]===columns[i][2])j++;if(j>i)merges.push(colName(i)+'3:'+colName(j)+'3');i=j+1;}}
 const rows=[...prefix,`<row r="${headerRow}">${columns.map(([k,label],i)=>cell(label,i,headerRow,k,true)).join('')}</row>`,...records.map((r,index)=>`<row r="${index+headerRow+1}">${columns.map(([k],i)=>cell(k==='workspaceId'?'':['extensions','extras','p301','segments','committeeIds','supervisorIds','personnelAssignments'].includes(k)&&r[k]!==undefined&&r[k]!==''?JSON.stringify(fileDates(r[k])):Array.isArray(r[k])?r[k].join(' | '):r[k]??'',i,index+headerRow+1,k)).join('')}</row>`)];
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',last=colName(columns.length-1),styles=`<styleSheet xmlns="${ns}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF145D47"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${[0,49,164,0,4,49].map((format,i)=>`<xf numFmtId="${format}" fontId="${i===5?1:0}" fillId="${i===5?2:0}" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
 return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
 '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr date1904="0"/><sheets><sheet name="ทะเบียนสัญญา" sheetId="1" r:id="rId1"/></sheets></workbook>`,
 'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
 'xl/styles.xml':styles,'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}"><dimension ref="A1:${last}${Math.max(headerRow,records.length+headerRow)}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRow}" topLeftCell="A${headerRow+1}" state="frozen"/></sheetView></sheetViews><cols>${columns.map(([k],i)=>`<col min="${i+1}" max="${i+1}" width="${k==='title'?55:k==='contract'?20:22}" customWidth="1" style="${style(k)}" ${['id','workspaceId','contractorCanonicalName','contractorAliases',...(options.hiddenKeys||[])].includes(k)?'hidden="1"':''}/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>${merges.length?`<mergeCells count="${merges.length}">${merges.map(ref=>`<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`:''}<autoFilter ref="A${headerRow}:${last}${Math.max(headerRow,records.length+headerRow)}"/></worksheet>`});
}

const registryHeaderName=v=>String(v??'').replace(/^\ufeff/,'').replace(/\s+/g,'').toLowerCase(); const systemRegistryHeaders=k=>[k,...[registryColumns,registrySystemColumns].flatMap(columns=>columns.filter(([key])=>key===k).map(([,label])=>label)),...(k==='actualCost'?['ค่าก่อสร้างจริง(บาท)']:[]),...(k==='sectionName'?['ชื่อตอน/โครงการ']:[])].map(registryHeaderName); const systemRegistryKey=name=>registryColumns.find(([k])=>systemRegistryHeaders(k).includes(registryHeaderName(name)))?.[0]; export function parseRegistryCSV(text,system=false){const rows=parseCSVTable(text);if(rows.length<2)throw Error('CSV ไม่มีข้อมูล');const normH=s=>String(s??'').replace(/^\ufeff/,'').replace(/\s+/g,'').toLowerCase();const header=rows.shift().map(x=>x.trim()),normHeader=header.map(normH),human=normHeader.includes(normH('ID Code'))&&normHeader.includes(normH('ผู้รับจ้าง'))&&!normHeader.some(h=>['id','workspaceid','workspace_id'].includes(h));if(new Set(normHeader).size!==normHeader.length)throw Error('CSV มีชื่อคอลัมน์ซ้ำ');const map=registryColumns.map(([k,label])=>{if(system){const hits=normHeader.flatMap((x,i)=>systemRegistryHeaders(k).includes(x)?[i]:[]);if(hits.length>1)throw Error('CSV มีคอลัมน์ข้อมูลซ้ำ: '+label);return [k,hits[0]??-1];}let idx=header.indexOf(label);if(idx<0&&k==='sourceId')idx=normHeader.indexOf(normH('ID Code'));if(idx<0&&k==='contractorRaw')idx=normHeader.indexOf(normH('ผู้รับจ้าง'));if(idx<0&&k==='actualCost')idx=normHeader.indexOf(normH('ค่าก่อสร้างจริง(บาท)'));if(idx<0)idx=header.indexOf(k);if(idx<0)idx=normHeader.indexOf(normH(label));if(idx<0)idx=normHeader.indexOf(normH(k));return[k,idx];});for(const k of ['contract','title','start','end','duration'])if(map.find(x=>x[0]===k)[1]<0)throw Error('CSV ขาดคอลัมน์ '+registryColumns.find(x=>x[0]===k)[1]);return rows.map((values,i)=>{const out={};for(const [k,col]of map)out[k]=col>=0?values[col]??'':'';for(const k of ['id','workspaceId','funding','contract','workTypeId','workCode','budgetAccount','signedAt','start','end','unit','finalPaymentDate','deliveryDate','acceptanceDate','paymentMonth','sourceExtendedEnd','sourceId'])if(typeof out[k]==='string')out[k]=out[k].trim();for(const k of new Set([...plannetNumeric,'year','duration','contractValue','actualCost','quantity','sourceExtensionDays'])){const raw=String(out[k]??'').trim();if(raw==='')out[k]='';else{const n=Number(raw.replace(/,/g,''));if(!Number.isFinite(n))throw Error('แถว '+(i+2)+' '+k+' ไม่ใช่ตัวเลข');out[k]=n;}}if(out.sourceRow!==''&&Number.isInteger(+String(out.sourceRow).trim()))out.sourceRow=+String(out.sourceRow).trim();for(const k of ['extensions','extras','p301','segments','committeeIds','supervisorIds','personnelAssignments'])if(out[k]!==''){try{out[k]=fileDates(JSON.parse(out[k]),true);if(!['extras','p301'].includes(k)?!Array.isArray(out[k]):(!out[k]||Array.isArray(out[k])||typeof out[k]!=='object'))throw Error();if(JSON.stringify(out[k]).match(/"(?:__proto__|constructor|prototype)"\s*:/))throw Error();}catch{throw Error('แถว '+(i+2)+' '+k+' ต้องเป็น JSON ที่ถูกต้อง');}}if(out.paymentMonth)out.paymentMonth=parsePaymentMonth(out.paymentMonth);for(const key of registryDateKeys)if(out[key]){try{out[key]=parseG3Date(out[key]);}catch{}}if(out.p301==='')delete out.p301;else validateP301Overrides(out.p301);out.csvRow=i+2;if(system)out.sourceProfile='pn-system';else if(human)out.sourceProfile='pn-human';return out;});}
export function g3RowsToRegistry(rows,sheet=''){const norm=v=>cleanCell(v).replace(/\s/g,'').replace(/\(วัน\)$/,'');const headers=rows.slice(0,7);const find=(name,min=0,max=999)=>{for(const row of headers)for(let i=min;i<Math.min(row.length,max);i++)if(norm(row[i])===norm(name))return i;return -1;};const contractCol=find('เลขที่'),startCol=find('เริ่มต้น',contractCol),endCol=find('สิ้นสุด',contractCol);const fields={contract:contractCol,title:find('ลักษณะงาน'),workCode:find('รหัสงาน'),budgetAccount:find('บัญชีงบประมาณ'),signedAt:find('ลงวันที่'),start:startCol,end:endCol,duration:find('ระยะเวลา',contractCol),contractorRaw:find('ผู้ดำเนินการ'),contractValue:find('PO'),actualCost:find('รวมโครงการ'),quantity:find('จำนวน'),unit:find('หน่วย'),deliveryDate:find('วันส่งมอบงาน'),acceptanceDate:find('วันตรวจรับงาน'),paymentMonth:find('เดือน/ปี'),sourceExtendedEnd:find('ขยายระยะเวลา',endCol+1,endCol+2),sourceExtensionDays:find('ขยายระยะเวลา',find('PO')+1),sourceId:find('ID Code')};if(['contract','title','start','end','duration','contractValue','actualCost'].some(k=>fields[k]<0))throw Error('หัวตารางไม่ตรงแบบ ก-3: '+sheet);const records=[];
 for(let i=Math.max(0,rows.findIndex((cells,index)=>index>0&&cleanCell(cells[3])&&cleanCell(cells[fields.title])&&/^[0-9A-Za-z-]+$/.test(cleanCell(cells[3]))));i<rows.length;i++){const cells=rows[i],r={workTypeId:'',finalPaymentDate:'',sourceRow:i+1,sourceSheet:sheet,warnings:[]};if(!cleanCell(cells[contractCol])&&!cleanCell(cells[fields.title]))continue;for(const [k,col]of Object.entries(fields))r[k]=col>=0?cells[col]??'':'';for(const k of ['contract','title','workCode','contractorRaw','unit','sourceId'])r[k]=cleanCell(r[k]);r.budgetAccount=cleanCell(r.budgetAccount).split(/\s+-\s+/)[0];for(const k of ['signedAt','start','end','deliveryDate','acceptanceDate','sourceExtendedEnd']){try{r[k]=parseG3Date(r[k]);}catch(e){r.warnings.push(k+': '+e.message);r[k]='';}}for(const k of ['duration','contractValue','actualCost','quantity','sourceExtensionDays']){if(r[k]===''||r[k]===null)r[k]='';else{const n=Number(String(r[k]).replace(/,/g,''));if(Number.isFinite(n))r[k]=n;else{r.warnings.push(k+' ไม่ใช่ตัวเลข');r[k]='';}}}try{r.paymentMonth=parsePaymentMonth(r.paymentMonth);}catch(e){r.warnings.push(e.message);r.paymentMonth='';}if(r.contractorRaw)r.warnings.push('รอจับคู่ผู้รับจ้าง');if(!r.contract)r.warnings.push('เลขสัญญาและข้อมูลสัญญายังว่างในต้นฉบับ');if(r.contractValue==='')r.warnings.push('PO ว่างในต้นฉบับ');if(r.paymentMonth)r.warnings.push('ต้นฉบับมีเพียงเดือนเบิกจ่าย ไม่ระบุวัน');if(r.sourceExtendedEnd)r.warnings.push('มีวันสิ้นสุดหลังขยายแยกจากสิ้นสุดสัญญา กรุณาตรวจหนังสือ');records.push(r);}
 return records;
}
import {parseProvinceG3Rows,isScopedRegistryFile} from './province-g3.js'; export const provinceG3Rows=(rows,year,date1904=false)=>parseProvinceG3Rows(rows,year,date1904,{cleanCell,parseG3Date,parsePaymentMonth});
export async function readG3Workbook(buffer,profile='registry',expectedYear){if(buffer.byteLength>10000000)throw Error('ไฟล์ต้องไม่เกิน 10 MB');const signature=new TextDecoder().decode(new Uint8Array(buffer).slice(0,1024)).trim();if(profile==='province'&&/^\s*</.test(signature))throw Error('กรุณาใช้ไฟล์ Excel แม่แบบ ก-3 งบจังหวัด');if(/^(?:\uFEFF)?\s*<(?:!doctype|html|table)/i.test(signature))return readG3HTML(new TextDecoder().decode(buffer),profile);if(typeof DecompressionStream==='undefined')throw Error('เบราว์เซอร์นี้ยังแปลง XLSX ไม่ได้ กรุณาใช้ CSV ที่เตรียมไว้หรือเปิดด้วย Chrome');if(buffer.byteLength>10000000)throw Error('ไฟล์ Excel ต้องไม่เกิน 10 MB');const b=new Uint8Array(buffer),v=new DataView(buffer);let end=b.length-22;while(end>=Math.max(0,b.length-65557)&&v.getUint32(end,true)!==0x06054b50)end--;if(end<0)throw Error('ไม่ใช่ไฟล์ XLSX ที่รองรับ');const count=v.getUint16(end+10,true),offset=v.getUint32(end+16,true),entries=new Map();let pos=offset,total=0;for(let i=0;i<count;i++){if(v.getUint32(pos,true)!==0x02014b50)throw Error('โครงสร้าง XLSX ไม่สมบูรณ์');const method=v.getUint16(pos+10,true),size=v.getUint32(pos+20,true),expanded=v.getUint32(pos+24,true),n=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),local=v.getUint32(pos+42,true),name=new TextDecoder().decode(b.slice(pos+46,pos+46+n));total+=expanded;if(total>25000000||count>3000)throw Error('ข้อมูลภายใน Excel ใหญ่เกินกำหนด');entries.set(name,{method,size,local});pos+=46+n+extra+comment;}
 const xml=async name=>{const e=entries.get(name);if(!e)return null;const start=e.local+30+v.getUint16(e.local+26,true)+v.getUint16(e.local+28,true),bytes=b.slice(start,start+e.size);let raw;if(e.method===0)raw=bytes;else if(e.method===8)raw=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else throw Error('รูปแบบ ZIP ไม่รองรับ');const doc=new DOMParser().parseFromString(new TextDecoder().decode(raw),'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('XML ใน Excel ไม่สมบูรณ์');return doc;};
 const strings=await xml('xl/sharedStrings.xml'),shared=strings?[...strings.getElementsByTagName('si')].map(x=>[...x.getElementsByTagName('t')].map(t=>t.textContent).join('')):[];const wb=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');if(!wb||!rels)throw Error('ไม่พบ workbook ใน XLSX');const targets=new Map([...rels.getElementsByTagName('Relationship')].map(x=>[x.getAttribute('Id'),new URL(x.getAttribute('Target'),'https://xlsx.local/xl/workbook.xml').pathname.slice(1)]));const records=[],sheets=[];const date1904=['1','true'].includes(wb.getElementsByTagName('workbookPr')[0]?.getAttribute('date1904'));let fiscalYear;for(const sheet of wb.getElementsByTagName('sheet')){const id=sheet.getAttribute('r:id'),path=targets.get(id),doc=await xml(path);if(!doc)continue;const rows=[];let decodedRows=0;for(const row of doc.getElementsByTagName('row')){if(++decodedRows%500===0)await new Promise(resolve=>setTimeout(resolve,0));const values=[];for(const cell of row.getElementsByTagName('c')){const ref=cell.getAttribute('r')||'',letters=ref.match(/^[A-Z]+/)?.[0];if(!letters)continue;let col=0;for(const c of letters)col=col*26+c.charCodeAt(0)-64;const t=cell.getAttribute('t'),value=cell.getElementsByTagName('v')[0]?.textContent;if(t==='d'){values._dateColumns||=[];values._dateColumns.push(col-1);}if(cell.getElementsByTagName('f').length&&value===undefined){values._missingFormulaColumns||=[];values._missingFormulaColumns.push(col-1);}values[col-1]=t==='s'?shared[+value]??'':t==='inlineStr'?[...cell.getElementsByTagName('t')].map(x=>x.textContent).join(''):value===undefined?'':t==='str'||t==='d'?value:Number.isFinite(+value)?+value:value;}rows[+row.getAttribute('r')-1]=values;}for(let i=0;i<rows.length;i++)rows[i]||=[];const name=sheet.getAttribute('name');if(profile==='province'){if(wb.getElementsByTagName('sheet').length!==1)throw Error('ไฟล์ ก-3 งบจังหวัดต้องมีแผ่นงานเดียว');records.push(...provinceG3Rows(rows,expectedYear,date1904));sheets.push(name);continue;}const fy=String(rows[0]?.[0]||'').match(/ปีงบประมาณ\s*(\d{4})/);if(fy)fiscalYear=+fy[1];const plannetHeaderIndex=rows.findIndex(r=>r.includes('ID Code')&&r.includes('เลขที่')&&r.includes('ลักษณะงาน'));if(plannetHeaderIndex>=0){records.push(...readPlannetSubset(rows.slice(plannetHeaderIndex),name,date1904));sheets.push(name);continue;}const normalHeader=rows[0]?.map(x=>cleanCell(x));const system=profile==='system',normalKeys=system?normalHeader?.map(systemRegistryKey):null;if(system?normalKeys?.includes('contract')&&normalKeys.includes('title'):normalHeader?.includes('เลขสัญญา')&&normalHeader.includes('ชื่องาน')){const contractIndex=system?normalKeys.indexOf('contract'):normalHeader.indexOf('เลขสัญญา');for(let i=1;i<rows.length;i++){if(typeof rows[i][contractIndex]==='number'||rows[i]._dateColumns?.includes(contractIndex))throw Error('เลขสัญญาแถว '+(i+1)+' ถูกเก็บเป็นตัวเลขหรือวันที่ กรุณาใช้แม่แบบ Excel และตั้งคอลัมน์เป็นข้อความ');for(let j=0;j<normalHeader.length;j++){const key=system?normalKeys[j]:registryColumns.find(([,label])=>label===normalHeader[j])?.[0];if(key&&rows[i]._missingFormulaColumns?.includes(j))throw Error('แถว '+(i+1)+' คอลัมน์ '+normalHeader[j]+' มีสูตรที่ยังไม่มีผลคำนวณ กรุณาเปิด Excel คำนวณและบันทึกไฟล์ก่อนนำเข้า');if(key==='paymentMonth'&&typeof rows[i][j]==='number')rows[i][j]=parsePaymentMonth(rows[i][j]+(date1904?1462:0));else if(registryDateKeys.has(key)&&typeof rows[i][j]==='number')rows[i][j]=parseG3Date(rows[i][j]+(date1904?1462:0));}}const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';const text=rows.filter((r,i)=>i===0||r.some(x=>x!==''&&x!==undefined&&x!==null)).map(r=>normalHeader.map((_,i)=>q(r[i])).join(',')).join('\r\n');records.push(...parseRegistryCSV(text,system));sheets.push(name);}else if(profile==='personnel'){const people=g4RowsToPersonnel(rows,name);if(people.length){records.push(...people);sheets.push(name);}}else if(rows.slice(0,7).some(r=>r.some(x=>cleanCell(x)==='ลักษณะงาน'))){if(date1904)for(const row of rows.slice(7))for(const col of [38,40,41,42,52,53,57])if(typeof row[col]==='number')row[col]+=1462;records.push(...plannetRowsToRegistry(rows,name));sheets.push(name);}}if(!records.length)throw Error('ไม่พบหัวตารางทะเบียนสัญญาหรือรายงานแบบ ก-3 ที่รองรับ');return {records,sheets,fiscalYear};}
const registryImportCatalogFields=[['workCode','workCodes','workCodeId','รหัสงาน'],['budgetAccount','budgetAccounts','budgetAccountId','บัญชีงบประมาณ']];function registryImportCatalogLinks(s,prior,r,errors){const links={};for(const [field,key,id,label] of registryImportCatalogFields){const name=String(r[field]??'').trim();if(!name||(prior?.[id]&&name===String(prior[field]??'').trim()))continue;const {exists,active}=registryCatalogChoices(s[key],name);if(active.length===1)links[id]=active[0].id;else if(exists||prior?.[id])errors.push(label+'ที่เปลี่ยนไม่พบรายการที่ใช้งานหรือมีหลายรายการในข้อมูลกลาง กรุณาตรวจสอบก่อนนำเข้า');}return links;}
import {systemRegistryFileRow,registryImportSegments,registryImportRoadNote,contractSegmentDisplay,resolveImportedContractSection,contractImportSplitProposal,contractImportSplitMarkup,contractImportConfirmSplits} from './contract-import-review.js';
export function previewRegistryImport(state,records,year,funding,human=false){const existing=state.contractRegistry||[],seen=new Set(),seenIds=new Set(),seenSourceIds=new Set();return records.map((row,index)=>{const system=isScopedRegistryFile(row),r={...row,year:Number(year),funding};if(system)for(const k of ['id','projectId','personnelAssignments','committeeIds','supervisorIds','supervisorId','legacySupervisorText','contractorId','contractorChoiceId','contractorNeedsReview','contractorAliases','contractorCanonicalName','p301','extras','extensions','sourceRow','sourceSheet','warnings','payment'])delete r[k];if(r.budgetAccount){const prefix=String(r.budgetAccount).split(/\s+-\s+/)[0].trim(),account=state.budgetAccounts?.find(a=>a.name===r.budgetAccount)||state.budgetAccounts?.find(a=>a.name===prefix);if(account&&account.name!==r.budgetAccount){r.budgetAccountSource=r.budgetAccount;r.budgetAccount=account.name;}}const key=funding+'|'+year+'|'+contractKey(r.contract),errors=[];if(row.sourceProfile==='pn-province-g3'){const confirmed=existing.filter(p=>p.year===+year&&p.funding===funding&&contractKey(p.contract)===contractKey(r.contract)&&String(p.sourceId||'')===String(r.sourceId||''));if(confirmed.length===1)for(const k of ['start','end','duration'])if(r[k]===undefined||r[k]==='')r[k]=confirmed[0][k];}try{validateFinancialAmounts(r);}catch(error){errors.push(error.message);}if(['paidFiscal','paidCarry','actualCost'].every(k=>r[k]!==''&&r[k]!==undefined)&&Math.abs(+r.paidFiscal+ +r.paidCarry- +r.actualCost)>.011)errors.push('ยอดเบิกจ่ายรวมไม่เท่ากับภายในปีและเงินกันรวมกัน');if(row.workspaceId&&row.workspaceId!==CSV_WORKSPACE_ID)errors.push('workspace_id ไม่ตรงกับพื้นที่ข้อมูลนี้');if(row.year&&+row.year!==+year)errors.push('ปีในไฟล์ไม่ตรงกับปีที่เลือก');if(row.funding&&row.funding!==funding)errors.push('กลุ่มงบในไฟล์ไม่ตรงกับกลุ่มงบที่เลือก');if(r.id&&!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(r.id))errors.push('รูปแบบ ID ไม่ถูกต้อง');if(r.id&&seenIds.has(r.id))errors.push('ID ซ้ำภายในไฟล์');if(r.id)seenIds.add(r.id);if(r.sourceId&&seenSourceIds.has(String(r.sourceId)))errors.push('ID Code ซ้ำภายในไฟล์');if(r.sourceId)seenSourceIds.add(String(r.sourceId));if(row.sourceProfile==='pn-province-g3'&&!r.sourceId)errors.push('ขาด ID Code');if(!r.contract?.trim()||(!r.title?.trim()&&row.sourceProfile!=='pn-province-g3'))errors.push('เลขสัญญาหรือชื่องานว่าง');for(const k of ['start','end']){try{r[k]=parseG3Date(r[k]);if(!r[k])errors.push('ขาด'+k);}catch(e){errors.push(e.message);}}for(const k of ['signedAt','finalPaymentDate','deliveryDate','acceptanceDate','sourceExtendedEnd','originalEnd'])if(r[k]!==''&&r[k]!==undefined&&r[k]!==null){try{r[k]=parseG3Date(r[k]);}catch(e){errors.push(e.message);}}if(r.end&&r.start&&r.end<r.start)errors.push('สิ้นสุดก่อนเริ่มต้น');try{validateDates({deliveryDate:r.deliveryDate,acceptanceDate:r.acceptanceDate,paymentDate:r.finalPaymentDate,payment:r.finalPaymentDate?'เบิกจ่ายแล้ว':'รอเบิกจ่าย'});}catch(e){errors.push(e.message);}if(!Number.isInteger(+r.duration)||+r.duration<=0)errors.push('ระยะเวลาเดิมต้องเป็นจำนวนเต็มมากกว่า 0');if(r.sourceActual!==undefined&&r.sourceActual!==''&&(!Number.isFinite(+r.sourceActual)||+r.sourceActual<0||+r.sourceActual>100))errors.push('ผลงานสะสมต้องอยู่ระหว่าง 0–100%');if(r.paymentMonth){try{r.paymentMonth=parsePaymentMonth(r.paymentMonth);}catch(e){errors.push(e.message);}}if(r.paymentMonth&&!r.finalPaymentDate)delete r.payment;for(const k of plannetNumeric)if(k!=='sourceActual'&&r[k]!==''&&r[k]!==undefined&&(!Number.isFinite(+r[k])||+r[k]<0))errors.push(k+' ต้องเป็นตัวเลขไม่ติดลบ');const idMatch=r.id?existing.find(p=>p.id===r.id):null,naturalMatch=existing.find(p=>(p.funding||'DOH')===funding&&p.year===+year&&contractKey(p.contract)===contractKey(r.contract));if(idMatch&&((idMatch.funding||'DOH')!==funding||idMatch.year!==+year))errors.push('ID อยู่คนละกลุ่มงบหรือปี');if(r.id&&naturalMatch&&naturalMatch.id!==r.id)errors.push('ID และเลขสัญญาอ้างอิงคนละรายการ');if(Array.isArray(r.extensions)&&r.extensions.some(x=>!x.id||!Number.isInteger(x.days)||x.days<=0||typeof x.approved!=='boolean'))errors.push('ประวัติขยายสัญญาต้องมีรหัส จำนวนวัน และสถานะอนุมัติ');/* Contract titles describe an individual project; catalog code/name uniqueness is validated in master imports. */const sourceMatch=r.sourceId?existing.find(p=>p.year===+year&&(p.funding||'DOH')===funding&&String(p.sourceId||'')===String(r.sourceId)):null;if(sourceMatch&&naturalMatch&&sourceMatch.id!==naturalMatch.id)errors.push('ID Code และเลขสัญญาอ้างอิงคนละรายการ');if(sourceMatch&&idMatch&&sourceMatch.id!==idMatch.id)errors.push('ID และ ID Code อ้างอิงคนละรายการ');if(system&&r.sourceId&&naturalMatch?.sourceId&&String(naturalMatch.sourceId)!==String(r.sourceId))errors.push('ID Code ไม่ตรงกับสัญญาเดิม กรุณาตรวจทะเบียนก่อนนำเข้า');if(system&&sourceMatch&&contractKey(sourceMatch.contract)!==contractKey(r.contract))errors.push('ID Code ตรงกับสัญญาเดิม แต่เลขสัญญาไม่ตรงกับทะเบียน');if(human){const scoped=existing.filter(p=>p.year===+year&&(p.funding||'DOH')===funding);if(scoped.filter(p=>contractKey(p.contract)===contractKey(r.contract)).length>1||r.sourceId&&scoped.filter(p=>String(p.sourceId||'')===String(r.sourceId)).length>1)errors.push('พบรหัสอ้างอิงซ้ำหลายสัญญา กรุณาตรวจสอบก่อน');}const duplicate=idMatch||sourceMatch||(!r.id?naturalMatch:null);if(duplicate)r.id=duplicate.id;const fileDuplicate=seen.has(key);if(system&&fileDuplicate)errors.push('เลขสัญญาซ้ำภายในไฟล์');seen.add(key);const baseMatch=p=>p.year===+year&&(p.funding||'DOH')===funding&&contractKey(p.contract)===contractKey(r.contract),baseMatches=system?state.projects.filter(baseMatch):null,base=system?(baseMatches.length===1?baseMatches[0]:null):state.projects.find(baseMatch);if(r.workTypeId){const type=state.workTypes.find(t=>t.id===r.workTypeId||t.name===r.workTypeId);if(!type){if(/^[A-Za-z]+-[0-9a-f-]{8,}$/i.test(r.workTypeId))errors.push('ไม่พบ ID ประเภทงานในทะเบียน');else r.pendingWorkTypeName=r.workTypeId;}else r.workTypeId=type.id;}else if(r.title){const {active}=registryCatalogChoices(state.workNames,String(r.title).trim());if(active.length===1)r.workTypeId=active[0].typeId||'';}const road=registryImportSegments(r,duplicate,canonicalData,system);if(road.error)errors.push(road.error);return {index,record:r,sourceRow:row.sourceRow,roadNote:registryImportRoadNote(r,duplicate,road.segments,canonicalData,p301WorkRule),importRoadSegments:system&&road.segments===duplicate?.segments?undefined:road.segments,duplicateId:duplicate?.id||(base?'BASE-'+base.id:''),fileDuplicate,errors,catalogLinks:registryImportCatalogLinks(state,duplicate,r,errors)};});}
export function dataChangeBadge(record){const change=record?.dataChange;if(record?.reviewedAt)return '';if(!['new','updated'].includes(change?.kind))return '';return `<button type="button" class="pill ${change.kind==='new'?'success':'info'}" data-change-kind="${change.kind}" data-review-record="${esc(record.id)}">${change.kind==='new'?'ข้อมูลใหม่':'อัปเดต'}${record.reviewedAt?' · ตรวจแล้ว':' · รอตรวจ'}</button>`;}
export function resolveRegistryContractor(s,r,at=new Date().toISOString()){s.contractors||=[];const name=String(r.contractorRaw||s.contractors.find(c=>c.id===r.contractorId)?.name||'').trim();if(!name)return;let contractor=r.contractorChoiceId?s.contractors.find(c=>c.id===r.contractorChoiceId):null;if(r.contractorChoiceId&&!contractor)throw Error('ไม่พบผู้รับจ้างที่เลือก');if(contractor&&!contractorCandidates(s,name).matches.some(x=>x.id!==contractor.id&&!x.needsNameReview))rememberContractorAlias(s,contractor.id,name);if(!contractor){const {matches}=contractorCandidates(s,name);if(matches.length===1)contractor=matches[0];}if(!contractor){contractor={id:'CTR-'+uid(),name:r.contractorCanonicalName||name,address:'',phone:'',needsNameReview:true,dataChange:{kind:'new',at,source:'นำเข้าทะเบียนสัญญา',changes:[{path:'name',before:null,after:name,kind:'added'}]}};s.contractors.push(contractor);if(contractor.name!==name)rememberContractorAlias(s,contractor.id,name);}if(r.contractorAliases){const aliases=Array.isArray(r.contractorAliases)?r.contractorAliases:JSON.parse(r.contractorAliases);if(!Array.isArray(aliases)||aliases.some(x=>typeof x!=='string'))throw Error('ชื่อเรียกอื่นของผู้รับจ้างไม่ถูกต้อง');for(const alias of aliases)rememberContractorAlias(s,contractor.id,alias);}r.contractorRaw=name;r.contractorId=contractor.id;r.contractorNeedsReview=!!contractor.needsNameReview;delete r.contractorChoiceId;delete r.contractorAliases;delete r.contractorCanonicalName;}
const registryContractorKey=name=>{const k=contractorNameKey(name);return k.replace(/^บริษัท(.+)จํากัดมหาชน$/,'บมจ$1').replace(/^บริษัท(.+)จํากัด$/,'บจก$1').replace(/^ห้างหุ้นส่วนจํากัด(.+)$/,'หจก$1');}; const registryContractorActive=c=>!c?.needsNameReview&&!c?.archived&&!c?.deletedAt; export function registryImportContractorMatch(s,name,previous){const key=registryContractorKey(name),rows=s.contractors||[],exact=key?rows.filter(c=>[c.name,...(c.aliases||[])].some(n=>registryContractorKey(n)===key)):[],incumbent=rows.find(c=>c.id===previous?.contractorId),unique=exact.length===1&&registryContractorActive(exact[0])?exact[0]:null,automatic=!key?null:unique&&(!previous?.contractorId||incumbent?.id===unique.id)?unique:!exact.length&&incumbent&&registryContractorActive(incumbent)&&key===registryContractorKey(previous.contractorRaw)?incumbent:null;return {exact,automatic,incumbent,suggestions:key&&!exact.length?contractorCandidates({...s,contractors:rows},name).suggestions:[]};} function resolveHumanRegistryContractor(s,base,result,row,previous,decision={}){const raw=String(row.contractorRaw||'').trim();if(!raw)return;const {exact,automatic}=registryImportContractorMatch(base,raw,previous),chosen=decision.id?base.contractors?.find(c=>c.id===decision.id&&registryContractorActive(c)):automatic;if(!chosen)throw Error(decision.id?'รายชื่อผู้รับจ้างเปลี่ยนแล้ว กรุณาตรวจไฟล์อีกครั้ง':exact.length>1?'พบผู้รับจ้างชื่อเดียวกันหลายราย กรุณาเลือกหรือข้ามรายการ':'กรุณาเลือกผู้รับจ้างในทะเบียนหรือข้ามรายการ');if(decision.remember===true){if(!decision.id||registryImportContractorMatch(s,raw).exact.some(c=>c.id!==chosen.id))throw Error('ยังไม่สามารถบันทึกชื่อเรียกนี้ กรุณาตรวจผู้รับจ้างที่เลือก');rememberContractorAlias(s,chosen.id,raw);}result.contractorId=chosen.id;if(row.sourceProfile!=='pn-system'||previous?.contractorId!==chosen.id||decision.id)result.contractorNeedsReview=false;result.contractorRaw=['pn-human','pn-export','pn-system'].includes(row.sourceProfile)&&previous?.contractorId===chosen.id&&previous.contractorRaw&&registryContractorKey(raw)===registryContractorKey(chosen.name)?previous.contractorRaw:raw;}
export function applyRegistryImport(state,preview,choices={},human=null){const next=clone(state);next.contractRegistry||=[];const provinceIds=new Set();let added=0,updated=0,skipped=0,unchanged=0;for(const item of preview){if(item.errors.length){if(choices[item.index]==='skip'){skipped++;continue;}throw Error('แถว '+(item.index+1)+': '+item.errors.join(', '));}const r=clone(item.record),system=isScopedRegistryFile(r),province=r.sourceProfile==='pn-province-g3',action=choices[item.index]||'skip';if(r.paymentMonth&&!r.finalPaymentDate)delete r.payment;if(human){delete r.contractorChoiceId;delete r.contractorId;delete r.contractorNeedsReview;delete r.contractorAliases;delete r.contractorCanonicalName;}if(choices[item.index]==='skip'||((item.duplicateId||item.fileDuplicate)&&action==='skip')){skipped++;continue;}if(Array.isArray(r.personnelAssignments)){const prior=registrySourceMatch(next,r,r.year,r.funding),bare=r.personnelAssignments.map(a=>({personId:a.personId,group:a.group,ordinal:a.ordinal,position:a.position||'',duty:a.duty}));if(prior&&canonicalData(bare)===canonicalData(prior.personnelAssignments||[]))r.personnelAssignments=clone(prior.personnelAssignments||[]);else for(const group of ['inspection','supervision']){const members=r.personnelAssignments.filter(a=>a.group===group).sort((a,b)=>a.ordinal-b.ordinal).map(a=>({...a,name:next.supervisors.find(p=>p.id===a.personId)?.name||a.name||''}));setContractPersonnel(next,r,group,members);}}if(typeof r.warnings==='string'){if(!r.warnings.trim())delete r.warnings;else r.warnings=r.warnings.split(/\s*\|\s*/).filter(Boolean);}if(r.pendingWorkTypeName){next.workTypes||=[];let type=next.workTypes.find(x=>x.name===r.pendingWorkTypeName);if(!type){type={id:'WORKTYPES-'+uid(),name:r.pendingWorkTypeName,dataChange:{kind:'new',at:new Date().toISOString(),source:'นำเข้าทะเบียนสัญญา',changes:[{path:'name',before:null,after:r.pendingWorkTypeName,kind:'added'}]}};next.workTypes.push(type);}r.workTypeId=type.id;delete r.pendingWorkTypeName;}if(r.sourceProfile==='pn-province-g3'&&!r.title?.trim())throw Error('กรอกชื่องานแถว '+(item.sourceRow||item.index+1));const previous=r.id?next.contractRegistry.find(x=>x.id===r.id):next.contractRegistry.find(x=>x.year===r.year&&(x.funding||'DOH')===r.funding&&contractKey(x.contract)===contractKey(r.contract));if(human){const scoped=next.contractRegistry.filter(p=>p.year===+r.year&&(p.funding||'DOH')===r.funding),refs=scoped.filter(p=>contractKey(p.contract)===contractKey(r.contract)||r.sourceId&&String(p.sourceId||'')===String(r.sourceId));if(refs.length>1||refs.length&&refs[0].id!==previous?.id||previous&&((previous.funding||'DOH')!==r.funding||previous.year!==+r.year)||r.id&&!previous&&item.duplicateId===r.id)throw Error('รายการสัญญาเปลี่ยน กรุณาตรวจไฟล์อีกครั้ง');}if(system&&previous&&(contractKey(previous.contract)!==contractKey(r.contract)||r.sourceId&&previous.sourceId&&String(r.sourceId)!==String(previous.sourceId)))throw Error('ID Code หรือเลขสัญญาไม่ตรงกับสัญญาเดิม กรุณาตรวจทะเบียนก่อนนำเข้า');const ownExport=r.sourceProfile==='pn-export',humanExport=r.sourceProfile==='pn-human'||system;delete r.sourceProfile;if(ownExport&&previous){const expected=plannetExportRows(next,[previous])[0],segmentValue=v=>JSON.stringify((v||[]).map(x=>Object.fromEntries(['routeNumber','controlSection','sectionName','kmStart','kmEnd','routeNote','direction','workExtent'].map(k=>[k,String(x[k]||'')]))));for(const k of [...plannetColumns.map(x=>x[0]),'segments','budgetAccountSource']){if(!Object.hasOwn(r,k))continue;let equal=k==='segments'?segmentValue(r[k])===segmentValue(expected[k]):k==='paymentMonth'?canonicalPaymentMonth(r[k])===canonicalPaymentMonth(expected[k]):JSON.stringify(r[k]??'')===JSON.stringify(expected[k]??'');if(equal){if(Object.hasOwn(previous,k))r[k]=clone(previous[k]);else delete r[k];}}delete r.warnings;delete r.sourceRow;delete r.sourceSheet;}if(!ownExport&&!humanExport&&r.sourceId&&previous?.extensions?.some(x=>x.approved)){r.originalEnd=r.end;r.end=addDays(r.end,previous.extensions.filter(x=>x.approved).reduce((n,x)=>n+x.days,0));}const road=registryImportSegments(r,previous,canonicalData,system);if(road.error)throw Error(road.error);if(road.segments!==undefined)r.segments=road.segments;else delete r.segments;if(system){for(const k of ['routeNumber','controlSection','sectionName','kmStart','kmEnd','direction','routeNote'])delete r[k];if(previous)delete r.supervisor;}const basis=previous&&(state.contractRegistry||[]).find(x=>x.id===previous.id),linkErrors=[],links=registryImportCatalogLinks(state,basis,r,linkErrors);if(linkErrors.length||canonicalData(links)!==canonicalData(item.catalogLinks||{}))throw Error(linkErrors[0]||'ข้อมูลกลางเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจอีกครั้ง');const result={...(previous||{})};for(const [k,v]of Object.entries(r))if(v!==''&&v!==undefined&&v!==null&&!(k==='warnings'&&Array.isArray(v)&&!v.length&&previous?.warnings===undefined))result[k]=v;for(const [field,,id] of registryImportCatalogFields){const name=String(r[field]??'').trim();if(!name)continue;if(Object.hasOwn(links,id))result[id]=links[id];else if(basis?.[id]&&name===String(basis[field]??'').trim())result[id]=basis[id];else if(!basis?.[id])delete result[id];}result.id=previous?.id||r.id||'REG-'+uid();delete result.workspaceId;delete result.csvRow;delete result.archived;delete result.deletedAt;if(human)resolveHumanRegistryContractor(next,state,result,item.record,previous,human[item.index]);else if(!r.contractorChoiceId&&previous?.contractorId&&next.contractors?.some(c=>c.id===previous.contractorId)&&String(previous.contractorRaw||'').trim()===String(result.contractorRaw||'').trim()&&!previous.contractorNeedsReview){result.contractorId=previous.contractorId;result.contractorNeedsReview=false;}else resolveRegistryContractor(next,result);delete result.contractorCanonicalName;delete result.contractorAliases;if(!system&&r.supervisor&&!previous?.personnelManaged)result.supervisorId=next.supervisors?.find(x=>x.name===r.supervisor)?.id||'';
 const matches=p=>p.year===r.year&&(p.funding||'DOH')===r.funding&&contractKey(p.contract)===contractKey(r.contract);const eligible=system?next.projects.filter(matches):[],project=system?(previous?eligible.find(p=>p.id===previous.projectId):eligible.length===1?eligible[0]:null):next.projects.find(matches);if(!system||!previous)result.projectId=project?.id||previous?.projectId||'';if(province)provinceIds.add(result.id);const latest=project&&!province?next.reports.filter(x=>x.entries[project.id]&&x.end).sort((a,b)=>b.end.localeCompare(a.end))[0]?.entries[project.id]:null;for(const [field,k]of [['finalPaymentDate','paymentDate'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate']])if(!result[field]){const value=latest?.[k]||(k==='paymentDate'?parsePaymentDate(latest?.note):'');if(value)result[field]=value;}if(previous&&canonicalData(previous)===canonicalData(result)){unchanged++;continue;}delete result.reviewedAt;result.updatedAt=new Date().toISOString();result.dataChange={kind:previous?'updated':'new',at:result.updatedAt,source:'นำเข้าทะเบียนสัญญา',changes:importChanges(previous||{},result).filter(c=>!c.path.startsWith('dataChange'))};if(previous){next.contractRegistry[next.contractRegistry.findIndex(x=>x.id===previous.id)]=result;updated++;}else{next.contractRegistry.push(result);if(item.duplicateId)updated++;else added++;}}
 for(const reg of next.contractRegistry){if(provinceIds.has(reg.id))continue;const latest=latestContractEntry(next,reg);if(latest?.report&&!latest.report.locked){const prior=state.contractRegistry?.find(x=>x.id===reg.id);for(const [key,field]of [['note','note'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['finalPaymentDate','paymentDate']])if(reg[key]!==undefined&&reg[key]!==prior?.[key])latest.entry[field]=reg[key];}}return {state:next,added,updated,skipped,unchanged};}
// Audited file imports: match business identity while preserving existing PK/FKs, auto-routing by funding, year, and reporting week range.
export function inferFunding(item,fallback='DOH'){
 if(item?.funding==='PROVINCE'||item?.funding==='DOH')return item.funding;
 const text=`${item?.id||''} ${item?.title||''} ${item?.sourceTitle||''} ${item?.sourceFile||''} ${item?.sourceSheet||''}`;
 if(/PROVINCE|งบจังหวัด/i.test(text))return 'PROVINCE';
 if(/DOH|กรมทางหลวง|พรบ/i.test(text))return 'DOH';
 const snapFunding=Object.values(item?.snapshots||{})[0]?.funding;
 if(snapFunding==='PROVINCE'||snapFunding==='DOH')return snapFunding;
 return fallback;
}
export function inferYear(item,fallbackYear=2569){
 if(Number.isInteger(+item?.year)&&+item.year>=2500&&+item.year<=2700)return +item.year;
 const cMatch=String(item?.contract||'').match(/\/(\d{2,4})$/);
 if(cMatch){const y=+cMatch[1];return y<100?2500+y:y;}
 const snapYear=Object.values(item?.snapshots||{})[0]?.year;
 if(Number.isInteger(+snapYear)&&+snapYear>=2500)return +snapYear;
 const tMatch=String(`${item?.id||''} ${item?.title||''} ${item?.sourceTitle||''} ${item?.sourceFile||''}`).match(/(?:พ\.?ศ\.?\s*|พรบ\.?\s*|งบจังหวัด\s*|XLSX-(?:DOH|PROVINCE)-)(25\d{2}|\d{2})/);
 if(tMatch){const y=+tMatch[1];return y<100?2500+y:y;}
 return fallbackYear;
}
export function parseThaiWeekRange(text,defaultYear=2569){
 const s=String(text||'').replace(/\s+/g,' ').trim();
 const months=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
 const fullMonths=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
 const mIdx=tok=>{if(!tok)return 0;const t=tok.trim().replace(/\.$/,'');let i=months.findIndex(m=>t.startsWith(m.replace(/\.$/,'')));if(i>=0)return i+1;i=fullMonths.findIndex(m=>t.startsWith(m));return i>=0?i+1:0;};
 const toIso=(d,m,y)=>{y=+y||defaultYear;if(y<100)y+=2500;if(y>2400)y-=543;return `${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(+d).padStart(2,'0')}`;};
 const m=s.match(/(\d{1,2})\s*([^\d\s–-]*?)\s*(?:พ\.?ศ\.?\s*(\d{2,4}))?\s*[–-]\s*(\d{1,2})\s*([^\d\s–-]+)\s*(?:พ\.?ศ\.?\s*(\d{2,4}))?/);
 if(!m)return null;
 const m2=mIdx(m[5]),m1=mIdx(m[2])||m2,y2=+(m[6]||defaultYear),y1=+(m[3]||(m1>m2?y2-1:y2));
 if(!m1||!m2)return null;
 const start=toIso(m[1],m1,y1),end=toIso(m[4],m2,y2);
 return {start,end,reference:end};
}
export function summarizeWorkspaceImport(incoming){
 const groups=new Map();
 const ensure=(funding,year)=>{const k=`${funding}|${year}`;if(!groups.has(k))groups.set(k,{funding,year,contracts:new Set(),reports:[],ranges:new Set(),minStart:'',maxEnd:''});return groups.get(k);};
 for(const p of incoming?.projects||[]){const f=inferFunding(p),y=inferYear(p,incoming?.years?.[0]||2569);ensure(f,y).contracts.add(contractKey(p.contract||p.id));}
 for(const r of incoming?.contractRegistry||[]){const f=inferFunding(r),y=inferYear(r,incoming?.years?.[0]||2569);ensure(f,y).contracts.add(contractKey(r.contract||r.id));}
 for(const r of (incoming?.reports||[]).filter(x=>x&&x.id!=='EMPTY')){
  const f=inferFunding(r),y=inferYear(r,incoming?.years?.[0]||2569),g=ensure(f,y);
  const range=(r.start&&r.end)?{start:r.start,end:r.end}:parseThaiWeekRange(r.sourceTitle||r.title,y);
  const start=range?.start||'',end=range?.end||'';
  g.reports.push(r);if(start&&end){g.ranges.add(`${start}|${end}`);if(!g.minStart||start<g.minStart)g.minStart=start;if(!g.maxEnd||end>g.maxEnd)g.maxEnd=end;}
 }
 return [...groups.values()].map(g=>({funding:g.funding,year:g.year,contractsCount:g.contracts.size,reportsCount:g.reports.length,uniqueWeeksCount:g.ranges.size,duplicateWeeksCount:Math.max(0,g.reports.length-g.ranges.size),minStart:g.minStart,maxEnd:g.maxEnd})).sort((a,b)=>b.year-a.year||a.funding.localeCompare(b.funding));
}
export function prepareWorkspaceImport(current,incoming,options={}){
 const next=clone(incoming),ids=new Map();delete next.sourceArchive;delete next.importHistory;
 const defaultYear=Number(next.years?.[0]||current?.years?.[0]||2569);
 next.categories||=clone(current?.categories?.length?current.categories:[{id:'CAT-001',name:'งานก่อสร้างทาง'}]);
 next.fundingSources||=clone(current?.fundingSources?.length?current.fundingSources:[{id:'DOH',name:'กรมทางหลวง'},{id:'PROVINCE',name:'งบจังหวัด'}]);
 next.settings||=clone(next.reports?.find(r=>r?.settingsSnapshot)?.settingsSnapshot||current?.settings||{organization:'แขวงทางหลวงปัตตานี',title:'รายงานความก้าวหน้างาน พรบ.',weekMode:'tue',systemName:'PLANNET DOH',reportTitles:{DOH:'รายงานความก้าวหน้างาน พรบ.',PROVINCE:'รายงานความก้าวหน้างานงบจังหวัด'}});
 next.audit||=[];next.projects||=[];next.reports||=[];
 const contractIdentity=x=>`${x.funding||'DOH'}|${x.year}|${contractKey(x.contract||'')}`;
 const reportIdentity=x=>`${x.funding||'DOH'}|${x.year||Object.values(x.snapshots||{})[0]?.year||''}|${x.start||''}|${x.end||''}`;
 const roundOf=x=>String(x?.title||'').match(/(?:รอบที่|สัปดาห์ที่)\s*(\d+)/)?.[1]||'';
 for(const p of next.projects){p.funding=inferFunding(p);p.year=inferYear(p,defaultYear);p.category||=next.categories[0]?.id||'CAT-001';p.originalEnd||=p.end;p.extensions||=[];}
 for(const r of next.contractRegistry||[]){r.funding=inferFunding(r);r.year=inferYear(r,defaultYear);}
 const projByContract=new Map(next.projects.map(p=>[contractIdentity(p),p])),projById=new Map(next.projects.map(p=>[p.id,p]));
 for(const r of next.reports){
  if(!r||r.id==='EMPTY')continue;
  r.funding=inferFunding(r);r.year=inferYear(r,defaultYear);
  if((!r.start||!r.end)&&(r.sourceTitle||r.title)){const range=parseThaiWeekRange(r.sourceTitle||r.title,r.year);if(range){r.start||=range.start;r.end||=range.end;r.reference||=range.reference;}}
  r.reference||=r.end;r.locked=Boolean(r.locked??true);r.imported=Boolean(r.imported??true);r.entries||={};r.snapshots||={};
  const remappedEntries={},remappedSnaps={};
  for(const [k,e]of Object.entries(r.entries)){
   const p=projById.get(k)||projByContract.get(`${r.funding}|${r.year}|${contractKey(k)}`);
   const pid=p?p.id:k;remappedEntries[pid]=e;
   if(r.snapshots?.[k])remappedSnaps[pid]=r.snapshots[k];
   else if(r.snapshots?.[pid])remappedSnaps[pid]=r.snapshots[pid];
   else if(r.locked&&p)remappedSnaps[pid]=clone(p);
  }
  r.entries=remappedEntries;if(Object.keys(remappedSnaps).length)r.snapshots={...r.snapshots,...remappedSnaps};
 }
 if(options.targetFunding&&options.targetFunding!=='all'){
  next.projects=next.projects.filter(p=>p.funding===options.targetFunding);
  if(Array.isArray(next.contractRegistry))next.contractRegistry=next.contractRegistry.filter(r=>r.funding===options.targetFunding);
  next.reports=next.reports.filter(r=>r.id!=='EMPTY'&&r.funding===options.targetFunding);
 }
 if(options.targetYear&&options.targetYear!=='all'){
  const ty=Number(options.targetYear);
  next.projects=next.projects.filter(p=>p.year===ty);
  if(Array.isArray(next.contractRegistry))next.contractRegistry=next.contractRegistry.filter(r=>r.year===ty);
  next.reports=next.reports.filter(r=>r.id!=='EMPTY'&&r.year===ty);
 }
 // Deduplicate or auto-create weekly reports by (funding, year, start, end)
 const dedupReports=[];const byPeriod=new Map();
 for(const r of next.reports.filter(x=>x&&x.id!=='EMPTY')){
  const pKey=reportIdentity(r),rNum=roundOf(r);
  const uKey=options.mergeByDateRange?pKey:`${pKey}|${rNum||r.id||''}`;
  if(byPeriod.has(uKey)){
   const existing=byPeriod.get(uKey);
   if((+rNum||0)>=(+roundOf(existing)||0)){existing.entries={...existing.entries,...r.entries};existing.snapshots={...existing.snapshots,...r.snapshots};if(r.title)existing.title=r.title;if(r.sourceSheet)existing.sourceSheet=r.sourceSheet;}
   else{existing.entries={...r.entries,...existing.entries};existing.snapshots={...r.snapshots,...existing.snapshots};}
  }else{byPeriod.set(uKey,r);dedupReports.push(r);}
 }
 next.reports=dedupReports;
 // Auto-assign chronological week titles for any report missing a title
 const byGroupYear=new Map();
 for(const r of next.reports){const gk=`${r.funding}|${r.year}`;if(!byGroupYear.has(gk))byGroupYear.set(gk,[]);byGroupYear.get(gk).push(r);}
 for(const list of byGroupYear.values()){
  list.slice().sort((a,b)=>(a.start||a.end||'').localeCompare(b.start||b.end||'')||(+roundOf(a)||0)-(+roundOf(b)||0)).forEach((r,idx)=>{
   r.id||=`RPT-${r.end||idx+1}-${r.year}-${r.funding}`;
   r.title||=`สัปดาห์ที่ ${idx+1}`;
  });
 }
 normalizeState(next);
 const scopeOf=x=>`${x.funding||'DOH'}|${Number(x.year||Object.values(x.snapshots||{})[0]?.year||0)}`;
 const importedScopes=new Set([...next.projects.map(scopeOf),...(next.contractRegistry||[]).map(scopeOf),...next.reports.map(scopeOf)]);
 const groups=['categories','contractors','supervisors','workTypes','workNames','budgetAccounts','workCodes','fundingSources','projects','contractRegistry','reports'];
 for(const group of groups){const old=current[group]||[],items=next[group]||[];const seen=new Set(),matchedOld=new Set();const uniqueItems=[];for(const item of items){
  const baseKey=group==='projects'||group==='contractRegistry'?contractIdentity(item):group==='reports'?reportIdentity(item):item.name;
  const fileKey=group==='reports'?`${baseKey}|${roundOf(item)||item.id}`:baseKey;
  if(seen.has(fileKey))continue;seen.add(fileKey);uniqueItems.push(item);
  const match=old.find(x=>!matchedOld.has(x.id)&&x.id===item.id)||(group==='reports'?old.find(x=>!matchedOld.has(x.id)&&reportIdentity(x)===baseKey&&roundOf(x)===roundOf(item)):null)||old.find(x=>!matchedOld.has(x.id)&&(group==='projects'||group==='contractRegistry'?contractIdentity(x):group==='reports'?reportIdentity(x):x.name)===baseKey);
  if(match){matchedOld.add(match.id);ids.set(item.id,match.id);if(match.code)item.code=match.code;}
  else if(item.code&&old.some(x=>x.code===item.code))delete item.code;
 }next[group]=uniqueItems;}
 const remap=(v,key='')=>{if(Array.isArray(v))return v.map(x=>remap(x,key));if(v&&typeof v==='object'){const out={};for(const [k,x]of Object.entries(v)){const name=['entries','snapshots','beforeEntries','afterEntries','reportDisplayNames','reportSupervisorNames','reportContractorNames','reportNameHistory','reportBaselines'].includes(key)||key==='reportDisplayNameProjects'||key==='reportSupervisorProjects'||key==='reportContractorProjects'||key==='reportBaselineProjects'?ids.get(k)||k:k;out[name]=remap(x,key==='reportDisplayNames'?'reportDisplayNameProjects':key==='reportSupervisorNames'?'reportSupervisorProjects':key==='reportContractorNames'?'reportContractorProjects':key==='reportBaselines'?'reportBaselineProjects':k);}return out;}return typeof v==='string'&&(key==='id'||key.endsWith('Id')||key==='codeIds'||key==='affectedReports'||key==='committeeIds'||key==='supervisorIds')?ids.get(v)||v:v;};
 const out=remap(next);
 if(options.preserveOtherScopes!==false&&importedScopes.size){
  const keepOther=x=>x&&x.id!=='EMPTY'&&!importedScopes.has(scopeOf(x));
  const keptProjects=(current.projects||[]).filter(keepOther),keptRegistry=(current.contractRegistry||[]).filter(keepOther),keptReports=(current.reports||[]).filter(keepOther);
  if(keptProjects.length||keptRegistry.length||keptReports.length){
   const existingIds=arr=>new Set((arr||[]).map(x=>x.id));
   const pIds=existingIds(out.projects),regIds=existingIds(out.contractRegistry),repIds=existingIds(out.reports);
   for(const p of keptProjects)if(!pIds.has(p.id))out.projects.push(clone(p));
   for(const r of keptRegistry)if(!regIds.has(r.id))out.contractRegistry.push(clone(r));
   for(const r of keptReports)if(!repIds.has(r.id)){out.reports.push(clone(r));for(const key of ['reportDisplayNames','reportSupervisorNames','reportContractorNames'])if(current.settings?.[key]?.[r.id]){out.settings[key]||={};out.settings[key][r.id]=clone(current.settings[key][r.id]);}if(current.settings?.reportNameHistory)for(const pid of Object.keys(r.entries||{}))if(current.settings.reportNameHistory[pid]){out.settings.reportNameHistory||={};out.settings.reportNameHistory[pid]=clone(current.settings.reportNameHistory[pid]);}}
   for(const mKey of ['categories','contractors','supervisors','workTypes','workNames','budgetAccounts','workCodes','fundingSources']){
    const mIds=existingIds(out[mKey]),mNames=new Set((out[mKey]||[]).map(x=>x.name));
    for(const item of current[mKey]||[])if(!mIds.has(item.id)&&!mNames.has(item.name))out[mKey].push(clone(item));
   }
  }
 }
 for(const r of out.reports)if(typeof r.imported!=='boolean'){r.imported=true;}
 out.reports.sort((a,b)=>(b.end||'').localeCompare(a.end||'')||(+roundOf(b)||0)-(+roundOf(a)||0));
 out.revision=current.revision||0;out.importHistory=clone(current.importHistory||[]);out.audit=clone(current.audit||[]);
 out.masterSequences={...current.masterSequences,...out.masterSequences};for(const [k,v]of Object.entries(current.masterSequences||{}))out.masterSequences[k]=Math.max(v,out.masterSequences[k]||0);
 out.yearCodes={...current.yearCodes,...out.yearCodes};for(const y of out.years||[])if(current.yearCodes?.[y])out.yearCodes[y]=current.yearCodes[y];
 normalizeState(out);return out;
}
export function importChanges(before,after,path=[]){
 const ignored=new Set(['revision','audit','importHistory','sourceArchive','masterSequences','yearCodes','updatedAt','sourceImported','sourceFile','sourceSheet','sourceRow','createdAt']);
 if(before===after)return [];
 if((typeof before!=='object'||before===null)&&(typeof after!=='object'||after===null))return [{path:path.join(' / '),before:before??null,after:after??null,kind:before===undefined?'added':after===undefined?'removed':'updated'}];
 if((Array.isArray(before)||before===undefined)&&(Array.isArray(after)||after===undefined)&&[...(before||[]),...(after||[])].every(x=>x&&typeof x==='object'&&x.id!==undefined)){
  before=Object.fromEntries((before||[]).map(x=>[x.id,x]));after=Object.fromEntries((after||[]).map(x=>[x.id,x]));
 }
 if((before===undefined||(before&&typeof before==='object'&&!Array.isArray(before)))&&(after===undefined||(after&&typeof after==='object'&&!Array.isArray(after)))){before=before||{};after=after||{};return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>!ignored.has(k)&&before[k]!==after[k]).flatMap(k=>importChanges(before[k],after[k],[...path,k]));}
 if(JSON.stringify(before)===JSON.stringify(after))return [];
 return [{path:path.join(' / '),before:before??null,after:after??null,kind:before===undefined?'added':after===undefined?'removed':'updated'}];
}
export function recordImport(current,next,source,at=new Date().toISOString()){
 const changes=importChanges(current,next);if(!changes.length)return null;
 const needed=new Set();for(const c of changes){for(const p of c.path.split(' / '))needed.add(p);if(typeof c.before==='string')needed.add(c.before);if(typeof c.after==='string')needed.add(c.after);}
 const labels=Object.fromEntries(['projects','reports','contractRegistry','categories','contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts'].flatMap(k=>[...(current[k]||[]),...(next[k]||[])].filter(x=>x?.id&&needed.has(x.id)).map(x=>[x.id,x.contract||x.title||x.name||x.id])));
 const run={id:uid(),at,labels,fileName:source.fileName||'ไฟล์นำเข้า',format:source.format||'JSON',changes};
 next.importHistory=[run,...clone(current.importHistory||[])].slice(0,200);return run;
}
const importFieldLabels={sourceId:'ID Code',surfaceLedgers:'บัญชีลักษณะผิวทาง',segments:'ช่วงทาง',committee:'คณะกรรมการตรวจรับพัสดุ',committeeIds:'คณะกรรมการตรวจรับพัสดุ',supervisorIds:'ผู้ควบคุมงาน',personRoles:'บทบาท',sourceActual:'ผลงานสะสมจากไฟล์',budgetAct:'วงเงิน พ.ร.บ.',allocatedBudget:'วงเงินจัดสรร',poAmount:'PO',carryBudget:'เงินกันปีถัดไป',paidFiscal:'เบิกจ่ายภายในปี',paidCarry:'เบิกจ่ายเงินกัน',budgetAccountSource:'บัญชีงบประมาณตามต้นฉบับ',sourceStatus:'สถานะ',note:'หมายเหตุ',address:'ที่อยู่',phone:'เบอร์โทรศัพท์',code:'รหัสรายการ',typeId:'ประเภทงาน',pendingWorkTypeName:'เพิ่มประเภทงานจากไฟล์',codeIds:'รหัสงาน',projects:'สัญญาที่รายงาน',contractRegistry:'ทะเบียนสัญญา',reports:'รายงาน',entries:'ผลงาน',snapshots:'ข้อมูลสัญญาขณะรายงาน',contractors:'ผู้รับจ้าง',supervisors:'บุคลากร',workTypes:'ประเภทงาน',workNames:'ชื่องาน',workCodes:'รหัสงาน',budgetAccounts:'บัญชีงบประมาณ',years:'ปีงบประมาณ',categories:'หมวดหมู่เดิม',fundingSources:'แหล่งงบประมาณ',plan:'แผนงานสะสม (%)',weekly:'ผลงานรายสัปดาห์ (%)',actual:'ผลงานสะสม (%)',note:'หมายเหตุ',payment:'สถานะเบิกจ่าย',paymentDate:'วันที่เบิกจ่าย',deliveryDate:'วันส่งมอบงาน',acceptanceDate:'วันตรวจรับงาน',finalPaymentDate:'วันที่เบิกเงินงวดสุดท้าย',signedAt:'วันที่ลงนาม',start:'วันเริ่มต้น',end:'วันสิ้นสุด',title:'ชื่องาน / รายงาน',contract:'เลขสัญญา',duration:'ระยะเวลา',contractor:'ผู้รับจ้าง',contractorRaw:'ผู้ดำเนินการ (ต้นฉบับ)',contractorNeedsReview:'รอจับคู่ผู้รับจ้าง',supervisor:'ผู้ควบคุม',name:'ชื่อ',settings:'ตั้งค่าระบบ',year:'ปีงบประมาณ',funding:'กลุ่มงบ',archived:'เก็บเข้าคลัง',category:'หมวดงาน',originalEnd:'วันสิ้นสุดเดิม',confirmed:'ยืนยันแล้ว',locked:'ปิดรายงานแล้ว',imported:'นำเข้าจากไฟล์',workCode:'รหัสงาน',budgetAccount:'บัญชีงบประมาณ',contractValue:'วงเงินสัญญา (บาท)',actualCost:'ค่าก่อสร้างจริง (บาท)',quantity:'ปริมาณงาน',unit:'หน่วยนับ',paymentMonth:'เดือนเบิกจ่ายต้นฉบับ',sourceExtendedEnd:'วันสิ้นสุดหลังขยายต้นฉบับ',sourceExtensionDays:'จำนวนวันขยายต้นฉบับ',warnings:'ข้อควรตรวจสอบ',contractorId:'ผู้รับจ้างที่อ้างอิง',supervisorId:'ผู้ควบคุมที่อ้างอิง',workNameId:'ชื่องานที่อ้างอิง',workTypeId:'ประเภทงานที่อ้างอิง',workCodeId:'รหัสงานที่อ้างอิง',budgetAccountId:'บัญชีงบที่อ้างอิง',projectId:'สัญญาที่เชื่อม',registryId:'ทะเบียนที่เชื่อม',code:'รหัสข้อมูล',id:'รายการอ้างอิง',typeId:'ประเภทงานที่เชื่อม',codeIds:'รหัสงานที่เชื่อม',extensions:'การขยายสัญญา'};
const formatImportValue=(v,c,run)=>v?._historyPreview?v.label+' · '+v.text+'…':v===null?'ไม่มีค่า':typeof v==='boolean'?(v?'ใช่':'ไม่ใช่'):(c.path.split(' / ').at(-1)==='id'||c.path.split(' / ').at(-1).endsWith('Id'))&&typeof v==='string'?(run.labels?.[v]||(v?'รายการอ้างอิง':'ไม่มีค่า')):typeof v==='object'?JSON.stringify(v):String(v);
export function importHistoryCSV(runs){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const rows=[['ID ชุดนำเข้า','workspace_id','เส้นทางคีย์ข้อมูล','ไฟล์','วันเวลา','รายการ / ช่อง','ค่าเดิม','ค่าปัจจุบัน','สถานะ'],...runs.flatMap(r=>r.changes.slice().sort((a,b)=>({updated:0,added:1,removed:2}[a.kind]-{updated:0,added:1,removed:2}[b.kind])).map(c=>[r.id,CSV_WORKSPACE_ID,c.path,r.fileName,r.at,c.path.split(' / ').map(x=>importFieldLabels[x]||r.labels?.[x]||x).join(' / '),formatImportValue(c.before,c,r),formatImportValue(c.after,c,r),c.kind==='added'?'เพิ่มใหม่':c.kind==='removed'?'เอาออกจากชุดปัจจุบัน':'อัปเดตจากไฟล์']))];return '\ufeff'+rows.map(row=>row.map(q).join(',')).join('\r\n');}
const historyFieldName=(change,run)=>change.path.split(' / ').map(key=>importFieldLabels[key]||run.labels?.[key]||key).join(' / ');
const historyKindLabel=kind=>kind==='added'?'เพิ่มใหม่':kind==='removed'?'เอาออกจากชุดปัจจุบัน':'อัปเดตจากไฟล์';
const historySummary=(value,change,run)=>{
 const summary=formatImportValue(value,change,run).replace(/\s+/g,' ').trim();
 const characters=Array.from(summary);
 return esc(characters.length>60?characters.slice(0,59).join('')+'…':summary||'ข้อความว่าง');
};
export function importHistoryDetailHTML(run,change){
 const exact=value=>value===null||value===undefined?'ไม่มีค่า':value===''?'ข้อความว่าง':typeof value==='string'?value:JSON.stringify(value,null,2);
 return `<p><strong>${esc(historyFieldName(change,run))}</strong><br><span class="sub">${esc(run.fileName)} · ${esc(historyKindLabel(change.kind))}</span></p>
 <section><h3>ค่าเดิม</h3><pre class="history-full-value">${esc(exact(change.before))}</pre></section>
 <section><h3>ค่าปัจจุบัน</h3><pre class="history-full-value">${esc(exact(change.after))}</pre></section>`;
}
export function importHistoryHTML(runs,page=1){
 const paged=!Array.isArray(runs);
 const rows=paged?runs.rows:runs.flatMap(run=>run.changes.map((change,changeIndex)=>({run,change,changeIndex})).sort((a,b)=>({updated:0,added:1,removed:2}[a.change.kind]-{updated:0,added:1,removed:2}[b.change.kind])));
 const count=paged?runs.total:rows.length,max=paged?runs.pages:Math.max(1,Math.ceil(count/25));page=Math.max(1,Math.min(page,max));
 if(!count)return '<div class="empty">ยังไม่มีประวัติการนำเข้า</div>';
 return `<div class="table-scroll audit-history-scroll" role="region" aria-label="ตารางประวัติการเปลี่ยนแปลง" tabindex="0"><table class="import-history-table" data-own-row-details><thead><tr><th scope="col">สถานะ</th><th scope="col">ไฟล์ / วันเวลา</th><th scope="col">รายการ / ช่องที่เปลี่ยน</th><th scope="col">สรุปค่าที่เปลี่ยน</th></tr></thead><tbody>${(paged?rows:rows.slice((page-1)*25,page*25)).map(({run,change:c,changeIndex})=>{
  const label=historyFieldName(c,run);
  return `<tr><td><span class="pill">${historyKindLabel(c.kind)}</span><button type="button" class="text-link" data-history-detail="${esc(run.id)}" data-history-index="${changeIndex}" aria-label="ดูค่าที่เปลี่ยน (ค่าเดิมและค่าปัจจุบัน): ${esc(label)}">ดูค่าที่เปลี่ยน</button></td><td>${esc(run.fileName)}<small>${new Date(run.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})}</small></td><td>${esc(label)}</td><td><div><span class="sub">เดิม:</span> ${historySummary(c.before,c,run)}</div><div><strong>ปัจจุบัน:</strong> ${historySummary(c.after,c,run)}</div></td></tr>`;
 }).join('')}</tbody></table></div><div class="dialog-actions"><span class="sub">${count} ช่อง · หน้า ${page}/${max}</span><button class="btn" data-import-history-page="${page-1}" ${page<=1?'disabled':''}>ก่อนหน้า</button><button class="btn" data-import-history-page="${page+1}" ${page>=max?'disabled':''}>ถัดไป</button></div>`;
}

export function validateBackup(s){
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('รูปแบบไฟล์สำรองไม่ถูกต้อง');
 const safe=(v)=>{if(v&&typeof v==='object')for(const [k,x]of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))throw Error('ไฟล์มีชื่อช่องที่ไม่อนุญาต');safe(x);}};safe(s);validateWorkCodeCatalog(s);
 if(!s||typeof s!=='object'||s.version!==1||!Array.isArray(s.projects)||!Array.isArray(s.reports)||!s.reports.length)throw Error('รูปแบบไฟล์สำรองไม่ถูกต้อง');
 s.categories||=[{id:'CAT-001',name:'งานก่อสร้างทาง'}];s.audit||=[];
 s.settings||=clone(s.reports.find(r=>r?.settingsSnapshot)?.settingsSnapshot||{organization:'แขวงทางหลวงปัตตานี',title:'รายงานความก้าวหน้างาน พรบ.',weekMode:'tue',systemName:'PLANNET DOH',reportTitles:{DOH:'รายงานความก้าวหน้างาน พรบ.',PROVINCE:'รายงานความก้าวหน้างานงบจังหวัด'}});
 for(const p of s.projects){if(p&&typeof p==='object'){p.funding=inferFunding(p);if(!Number.isInteger(p.year))p.year=inferYear(p);p.category||=s.categories[0]?.id||'CAT-001';p.extensions||=[];}}
 s.years||=[];for(const p of s.projects)if(Number.isInteger(p?.year)&&!s.years.includes(p.year))s.years.push(p.year);
 for(const r of s.reports){if(r&&typeof r==='object'&&r.id!=='EMPTY'){r.funding=inferFunding(r);r.year=inferYear(r,s.years[0]||2569);if(!s.years.includes(r.year))s.years.push(r.year);if((!r.start||!r.end)&&(r.sourceTitle||r.title)){const rng=parseThaiWeekRange(r.sourceTitle||r.title,r.year);if(rng){r.start||=rng.start;r.end||=rng.end;r.reference||=rng.reference;}}r.reference||=r.end;}}
 if(!Array.isArray(s.categories)||!Array.isArray(s.years)||!s.settings||!Array.isArray(s.audit))throw Error('รูปแบบไฟล์สำรองไม่ถูกต้อง');
 const unique=(items,label)=>{if(items.some(x=>!x||typeof x.id!=='string'||!x.id)||new Set(items.map(x=>x.id)).size!==items.length)throw Error(label+'มีรหัสว่างหรือซ้ำ');};unique(s.projects,'สัญญา');unique(s.reports,'รายงาน');if(Array.isArray(s.contractRegistry))unique(s.contractRegistry,'ทะเบียนสัญญา');
 const projectIds=new Set(s.projects.map(p=>p.id));const dates=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 for(const p of s.projects){if(!Array.isArray(p.extensions)||!dates(p.start)||!dates(p.end)||p.end<p.start||!Number.isInteger(p.duration)||p.duration<=0||!Number.isInteger(p.year)||!s.years.includes(p.year)||!(s.categories.some(c=>c.id===p.category)||p.category==='UNCATEGORIZED'))throw Error('ข้อมูลสัญญาในไฟล์ไม่ครบหรือวันที่/ปี/หมวดไม่ถูกต้อง');}
 for(const r of s.contractRegistry||[]){if(!dates(r.start)||!dates(r.end)||r.end<r.start||!Number.isInteger(+r.duration)||+r.duration<=0||!Number.isInteger(r.year)||!s.years.includes(r.year))throw Error('ข้อมูลทะเบียนสัญญาในไฟล์ไม่ถูกต้อง');}
 for(const r of s.reports){if(!r.entries||typeof r.entries!=='object'||Array.isArray(r.entries)||typeof r.locked!=='boolean')throw Error('ข้อมูลรายงานไม่ครบ');if((r.start&&!dates(r.start))||(r.end&&!dates(r.end))||(r.start&&r.end&&r.end<r.start))throw Error('วันที่รายงานไม่ถูกต้อง');for(const [id,e]of Object.entries(r.entries)){if(!projectIds.has(id)||!e||typeof e.confirmed!=='boolean')throw Error('รายงานอ้างอิงสัญญาที่ไม่มีหรือไม่มีสถานะยืนยัน');validateEntry(e);validateDates(e);if(r.locked&&!r.snapshots?.[id])throw Error('รายงานปิดแล้วต้องมีข้อมูลสัญญาขณะรายงาน');}}
 validateRegistryRelations(s);return s;
}
export function replaceMasterCSV(s,key,preview,choices={}){
 const result=applyMasterCSV(s,key,preview,choices),names=new Set(preview.filter(x=>!x.errors.length).map(x=>x.name.toLowerCase().replace(/\s+/g,' '))),keepIds=new Set(preview.filter(x=>!x.errors.length).map(x=>x.matchId).filter(Boolean));let removed=0,archived=0;
 if(key==='years'){s.years=s.years.filter(y=>{if(names.has(String(y))||s.projects.some(p=>p.year===y)||s.reports.some(r=>r.year===y)||s.contractRegistry.some(r=>r.year===y))return true;if(s.yearCodes)delete s.yearCodes[y];removed++;return false;});if(!s.years.length)throw Error('ต้องมีปีงบประมาณอย่างน้อยหนึ่งปี');}
 else s[key]=s[key].filter(x=>{if(keepIds.has(x.id)||names.has(x.name.toLowerCase().replace(/\s+/g,' ')))return true;if(isMasterUsed(s,key,x.id)){return true;}removed++;return false;});
 return {...result,removed,archived};
}
export function replaceRegistryCSV(s,preview,choices={}){
 if(!preview.length)throw Error('CSV ไม่มีรายการสำหรับแทนข้อมูล');const result=applyRegistryImport(s,preview,choices);const group=preview[0].record.funding||'DOH',year=preview[0].record.year;const keys=new Set(preview.filter(x=>!x.errors.length).map(x=>contractKey(x.record.contract)).filter(Boolean));let removed=0;
 for(const r of result.state.contractRegistry.slice()){
  if((r.funding||'DOH')===group&&r.year===year){
   if(!keys.has(contractKey(r.contract))){if(!r.deletedAt){deleteRegistryRecord(result.state,r.id);removed++;}}
   else if(r.projectId){const p=result.state.projects.find(p=>p.id===r.projectId);if(p)delete p.deletedAt;}
  }
 }
 return {...result,removed};
}

// ==================== 7. APPLICATION UI ====================
const BOOTSTRAP={"version": 1, "revision": 0, "projects": [], "categories": [{"id": "CAT-001", "name": "งานก่อสร้างทาง"}], "years": [2568, 2569, 2570], "reports": [{"id": "EMPTY", "title": "ยังไม่มีรายงาน", "start": null, "end": null, "reference": null, "locked": true, "imported": true, "entries": {}, "snapshots": {}}], "audit": [], "issues": [], "settings": {"organization": "แขวงทางหลวงปัตตานี", "title": "รายงานความก้าวหน้างาน พรบ.", "weekMode": "tue", "reportTitles": {"DOH": "รายงานความก้าวหน้างาน พรบ.", "PROVINCE": "รายงานความก้าวหน้างานงบจังหวัด"}}};
// Shared Path URL Router & Page Registry (Single Source of Truth for all 10 routes).
const PN_PAGES = Object.create(null);

export const ROUTE_SLUGS = Object.freeze({
 dashboard: 'dashboard',
 weekly: 'weekly',
 projects: 'projects',
 p301: 'p301',
 assetHistory: 'asset-history',
 highways: 'highways',
 reports: 'reports',
 catalog: 'catalog',
 audit: 'audit',
 settings: 'settings',
 quality: 'quality'
});

const SLUG_TO_VIEW = Object.freeze(
 Object.fromEntries(Object.entries(ROUTE_SLUGS).map(([k, v]) => [v.toLowerCase(), k]))
);

/** Detect deployment base path ('/pn-weekly' on GitHub Pages or subpath, '' at root). */
export function detectBasePath(pathname = (typeof location !== 'undefined' ? location.pathname : '/')) {
 const clean = String(pathname || '/');
 if (clean === '/pn-weekly' || clean.startsWith('/pn-weekly/')) return '/pn-weekly';
 return '';
}

/** Resolve canonical app directory URL (with trailing slash) safe for relative assets. */
export function appBaseHref() {
 try {
  if (typeof import.meta !== 'undefined' && import.meta.url && /^https?:/.test(import.meta.url)) {
   return new URL('./', import.meta.url).href;
  }
 } catch {}
 if (typeof location !== 'undefined') {
  const base = detectBasePath(location.pathname);
  return location.origin + (base || '') + '/';
 }
 return '/';
}

/** Map canonical view key to clean path URL (e.g. '/pn-weekly/dashboard' or '/dashboard'). */
export function viewToPath(view, basePath = detectBasePath()) {
 const slug = ROUTE_SLUGS[view] || ROUTE_SLUGS.dashboard;
 const prefix = basePath && basePath !== '/' ? basePath.replace(/\/+$/, '') : '';
 return `${prefix}/${slug}`;
}

/** Map incoming URL pathname to a canonical view key, defaulting cleanly to 'dashboard'. */
export function pathToView(pathname = (typeof location !== 'undefined' ? location.pathname : '/'), basePath = detectBasePath(pathname)) {
 let rel = String(pathname || '/');
 if (basePath && rel.startsWith(basePath)) rel = rel.slice(basePath.length);
 rel = rel.replace(/^\/+|\/+$/g, '');
 if (!rel || rel === 'index.html' || rel === '404.html') return 'dashboard';
 const firstSegment = rel.split('/')[0].replace(/\.html$/i, '').toLowerCase();
 return SLUG_TO_VIEW[firstSegment] || 'dashboard';
}

/** Synchronize browser address bar with active view without reloading. */
export function syncBrowserRoute(view, { replace = false } = {}) {
 if (typeof history === 'undefined' || typeof location === 'undefined') return;
 if (!/^https?:/.test(location.protocol)) return;
 const targetPath = viewToPath(view, detectBasePath(location.pathname));
 if (location.pathname !== targetPath) {
  const method = replace ? 'replaceState' : 'pushState';
  try {
   history[method]({ view }, '', targetPath + (location.search || '') + (location.hash || ''));
  } catch {}
 }
}
export function registryCatalogChoices(rows,name){const all=(rows||[]).filter(x=>x.name===name);return {exists:all.length>0,active:all.filter(x=>x.id&&!x.archived&&!x.deletedAt)};}
export function ensureRegistry(s,newJobs=new Set()){
 s.contractRegistry||=[];s.budgetAccounts||=[];s.workCodes||=[];s.workNames||=[];s.supervisors||=[];s.contractors||=[];
 const maps={},byId={};const getMap=k=>maps[k]??=new Map(s[k].map(x=>[x.name,x])),getById=k=>byId[k]??=new Map(s[k].map(x=>[x.id,x]));
 const add=(key,name,prefix)=>{name=String(name||'').trim();if(!name)return '';const catalog=['budgetAccounts','workCodes','workNames'].includes(key);if(catalog){const {exists,active}=registryCatalogChoices(s[key],name);if(exists)return active.length===1?active[0].id:'';}const m=getMap(key);let x=m.get(name);if(!x){x={id:stableId(prefix,name),name,archived:false};s[key].push(x);if(key==='workNames')newJobs.add(x.id);m.set(name,x);getById(key).set(x.id,x);}return x.id;};
 const projById=new Map((s.projects||[]).map(p=>[p.id,p]));
 const registryByProject=new Map(s.contractRegistry.filter(r=>r.projectId).map(r=>[r.projectId,r])),registryByContract=new Map(s.contractRegistry.map(r=>[[r.year,r.funding||'DOH',contractKey(r.contract)].join('|'),r]));for(const p of s.projects||[]){if(!p.contract||!p.start||!p.end)continue;let r=registryByProject.get(p.id)||registryByContract.get([p.year,p.funding||'DOH',contractKey(p.contract)].join('|'));if(!r){r={...clone(p),id:'REG-'+p.id,projectId:p.id,contractorRaw:p.contractor,contractorNeedsReview:false};s.contractRegistry.push(r);registryByProject.set(p.id,r);registryByContract.set([p.year,p.funding||'DOH',contractKey(p.contract)].join('|'),r);}r.projectId||=p.id;}
 for(const r of s.contractRegistry){r.funding||='DOH';r.extensions||=[];const lp=projById.get(r.projectId);if(lp&&!r.deletedAt)delete lp.deletedAt;r.originalEnd||=lp?.originalEnd||r.end;r.budgetAccountId||=add('budgetAccounts',r.budgetAccount,'BUD');r.workCodeId||=add('workCodes',r.workCode,'WKC');r.workNameId||=add('workNames',r.title,'JOB');const job=newJobs.has(r.workNameId)&&getById('workNames').get(r.workNameId);if(job){job.typeId||=r.workTypeId||'';job.codeIds||=[];if(r.workCodeId&&!job.codeIds.includes(r.workCodeId))job.codeIds.push(r.workCodeId);}if(r.personnelManaged)r.supervisorId=r.supervisorIds?.[0]||'';else r.supervisorId||=lp?.supervisorId||(r.supervisor?add('supervisors',r.supervisor,'SUP'):'');if(r.supervisorId&&!getById('supervisors').has(r.supervisorId))r.supervisorId=r.supervisor?add('supervisors',r.supervisor,'SUP'):'';if(r.contractorId&&!getById('contractors').has(r.contractorId))r.contractorId=r.contractorRaw&&!r.contractorNeedsReview?add('contractors',r.contractorRaw,'CTR'):'';delete r.archived;}
 return s;
}
export function registryRecords(s,year,funding){ensureRegistry(s);return s.contractRegistry.filter(r=>!r.deletedAt&&r.year===year&&(r.funding||'DOH')===funding);}
export function projectFromRegistry(s,r){const old=s.projects.find(p=>p.id===r.projectId);return {...clone(old||{}),id:r.projectId||'PN-'+r.id,registryId:r.id,contract:r.contract,year:r.year,funding:r.funding||'DOH',title:r.title,category:old?.category||'UNCATEGORIZED',start:r.start,end:r.end,originalEnd:r.originalEnd||old?.originalEnd||r.end,duration:+r.duration,extensions:clone(r.extensions||old?.extensions||[]),contractorId:r.contractorId||'',contractor:s.contractors?.find(x=>x.id===r.contractorId)?.name||r.contractorRaw||'',supervisorId:principalSupervisor(s,r)?.personId||r.supervisorId||'',supervisor:r.personnelImported?(principalSupervisor(s,r)?shortSupervisor(principalSupervisor(s,r).name):''):s.supervisors?.find(x=>x.id===r.supervisorId)?.name||r.supervisor||'',workNameId:r.workNameId||'',workTypeId:r.workTypeId||'',workCodeId:r.workCodeId||'',budgetAccountId:r.budgetAccountId||'',extras:clone(r.extras||old?.extras||{}),archived:!!r.deletedAt};}
export function linkRegistryForReport(s,year,funding){const rows=registryRecords(s,year,funding);for(const r of rows){const p=projectFromRegistry(s,r);r.projectId=p.id;const i=s.projects.findIndex(x=>x.id===p.id);if(i<0)s.projects.push(p);else s.projects[i]=p;}if(rows.length&&!s.categories?.some(x=>x.id==='UNCATEGORIZED')){s.categories||=[];s.categories.push({id:'UNCATEGORIZED',name:'ยังไม่ระบุหมวดเดิม'});}return rows;}
export function contractDatePatch(entry,values){return Object.fromEntries(['deliveryDate','acceptanceDate','paymentDate'].filter(k=>String(values[k]||'')!==String(entry[k]||'')).map(k=>[k,String(values[k]||'')]));}
export function syncContractDates(s,pid,e,keys=['deliveryDate','acceptanceDate','paymentDate']){syncRegistryCurrent(s,pid,e,keys);}
export function deleteRegistryRecord(s,id){ensureRegistry(s);const r=s.contractRegistry.find(x=>x.id===id);if(!r)throw Error('ไม่พบสัญญา');const used=s.reports.some(x=>x.entries?.[r.projectId]);if(used){r.deletedAt=new Date().toISOString();delete r.archived;const p=s.projects.find(p=>p.id===r.projectId);if(p){p.deletedAt=r.deletedAt;delete p.archived;}}else{s.contractRegistry=s.contractRegistry.filter(x=>x.id!==id);s.projects=s.projects.filter(p=>p.id!==r.projectId);}return used?'retained-history':'deleted';}
export function compareData(a,b,key,direction=1){const av=key.split('.').reduce((v,k)=>v?.[k],a),bv=key.split('.').reduce((v,k)=>v?.[k],b);if(av==null||av==='')return bv==null||bv===''?0:1;if(bv==null||bv==='')return -1;const numeric=['duration','contractValue','actualCost','quantity','e.plan','e.weekly','e.actual'].includes(key);return direction*(numeric?Number(av)-Number(bv):String(av).localeCompare(String(bv),'th',{numeric:true,sensitivity:'base'}));}

/** Shared read-only contract facets for overview, weekly reports and registry. */
export const CONTRACT_VIEWS=Object.freeze(['dashboard','weekly','projects']);
export const contractFilterDefaults=()=>({budget:'',plan:'',workCode:'',route:'',contractor:'',supervisor:'',category:'',status:'all',query:''});
const contractFacet_clean=value=>String(value??'').trim();
const contractFacet_lower=value=>contractFacet_clean(value).toLocaleLowerCase('th');
// Route numbers are identifiers, not quantities; keep their registered leading zeros.
const contractFacet_normRoute=contractFacet_clean;
const contractFacet_normSection=value=>/^\d+$/.test(contractFacet_clean(value))?contractFacet_clean(value).padStart(4,'0'):contractFacet_clean(value);
const contractFacet_NO_VALUE='__not_recorded__';
const contractFacet_pair=(id,label=id)=>({value:id,label});
const contractFacet_distinct=list=>[...new Map(list.filter(x=>x.value).map(x=>[x.value,x])).values()].sort((a,b)=>a.label.localeCompare(b.label,'th',{numeric:true}));
/** All entry/status timestamps are supplied by the view; the mapping remains identical. */
export function createContractFilterIndex({registry=[],workCodes=[],supervisors=[],contractors=[],stage=()=>''}={}){
 const byId=new Map();
 for(const r of registry){if(r.id)byId.set(r.id,r);if(r.projectId)byId.set(r.projectId,r);}
 const codesById=new Map(workCodes.map(c=>[c.id,c]));
 const codes=new Map(workCodes.map(c=>[contractFacet_clean(c.codeNumber||c.name),c]));
 const people=new Map(supervisors.map(p=>[p.id,p.name]));
 const firms=new Map(contractors.map(p=>[p.id,p.name]));
 function profile(row){
  const p=row.p||row.r||row,r=row.r||byId.get(p.registryId)||byId.get(p.id)||p;
  const registered=contractFacet_clean(r.workCode||p.workCode), master=codesById.get(r.workCodeId||p.workCodeId)||(registered?codes.get(registered):null);
  const code=contractFacet_clean(master?.codeNumber||master?.name||registered);
  let plan='', planLabel='';
  if(master){
   let node=master;const seen=new Set();
   while(node?.parentCode&&!seen.has(node)){seen.add(node);node=codes.get(contractFacet_clean(node.parentCode));}
   if(node){plan=contractFacet_clean(node.codeNumber||node.name);planLabel=contractFacet_clean(node.officialName||node.label||plan);}
  }
  const routes=(r.segments||p.segments||[]).map(s=>{const route=contractFacet_normRoute(s.routeNumber),section=contractFacet_normSection(s.controlSection);return {route,section,key:route?route+(section?'/'+section:''):'',title:s.sectionName};}).filter(x=>x.key);
  const firm=contractFacet_clean(r.contractorId||p.contractorId||r.contractorName||r.contractorRaw||p.contractor);
  const firmLabel=contractFacet_clean(firms.get(firm)||r.contractorName||r.contractorRaw||p.contractor||firm);
  const ids=r.supervisorIds?.length?r.supervisorIds:[r.supervisorId||p.supervisorId].filter(Boolean);
  const personnel=ids.map(id=>contractFacet_pair(id,people.get(id)||(id===(r.supervisorId||p.supervisorId)?r.supervisor||p.supervisor:'')||id));
  if(!personnel.length&&(p.supervisor||r.supervisor)){const name=contractFacet_clean(p.supervisor||r.supervisor);personnel.push(contractFacet_pair(name));}
  return {budget:contractFacet_clean(r.budgetAccount||p.budgetAccount),plan,planLabel,code,codeRef:r.workCodeId||p.workCodeId,masterCode:master?.code,codeLabel:contractFacet_clean(master?.officialName||''),routes,firm,firmLabel,personnel,category:contractFacet_clean(p.workTypeId||r.workTypeId),p,r};
 }
 function matches(row,f={}){
  const x=profile(row),{p,r}=x;
  if(f.budget&&(x.budget||contractFacet_NO_VALUE)!==f.budget)return false;
  if(f.plan&&(x.plan||contractFacet_NO_VALUE)!==f.plan)return false;
  if(f.workCode&&x.code!==f.workCode)return false;
  if(f.route&&!x.routes.some(y=>f.route.includes('/')?y.key===f.route:y.route===contractFacet_normRoute(f.route)))return false;
  if(f.contractor&&x.firm!==f.contractor)return false;
  if(f.supervisor&&!x.personnel.some(y=>y.value===f.supervisor||y.label===f.supervisor))return false;
  if(f.category&&(f.category==='__none__'?Boolean(x.category):x.category!==f.category))return false;
  if(f.status&&f.status!=='all'&&stage(row)!==f.status)return false;
  const q=contractFacet_lower(f.query);
  return !q||contractFacet_lower([p.contract,p.title,p.id,r.sourceId,x.firmLabel,x.budget,x.planLabel,x.code,x.codeRef,x.masterCode,x.codeLabel,...x.personnel.map(y=>y.label),...x.routes.flatMap(y=>[y.route,y.section,y.title])].join(' ')).includes(q);
 }
 function options(rows,plan=''){
  const profiles=rows.map(profile);
  return {
   budget:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.budget||contractFacet_NO_VALUE,x.budget||'ยังไม่ระบุบัญชีงบประมาณ'))),
   plan:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.plan||contractFacet_NO_VALUE,x.plan?x.plan+' · '+x.planLabel:'ยังไม่ระบุหมวดแผนงาน'))),
   workCode:contractFacet_distinct(profiles.filter(x=>!plan||(x.plan||contractFacet_NO_VALUE)===plan).map(x=>contractFacet_pair(x.code,[x.code,x.codeLabel].filter(Boolean).join(' · ')))),
   route:contractFacet_distinct(profiles.flatMap(x=>x.routes.map(y=>contractFacet_pair(y.key,'ทล. '+y.route+(y.section?' · ตอน '+y.section:''))))),
   contractor:contractFacet_distinct(profiles.map(x=>contractFacet_pair(x.firm,x.firmLabel))),
   supervisor:contractFacet_distinct(profiles.flatMap(x=>x.personnel))
  };
 }
 return Object.freeze({matches,options,profile});
}
// Pure dashboard projections. Existing persisted schemas and lifecycle remain canonical.
export const DASHBOARD_STAGES=Object.freeze([
 {key:'ongoing',label:'กำลังดำเนินการ',color:'#d97a0b'},
 {key:'deliver',label:'รอส่งมอบงาน',color:'#e5a50f'},
 {key:'pay',label:'รอเบิกจ่าย',color:'#50565a'},
 {key:'paid',label:'เบิกจ่ายแล้ว',color:'#16946a'},
 {key:'expired',label:'หมดอายุสัญญา',color:'#e11d48'}
]);
/** Presentation defaults for the two dashboard summary tables and work-type chart. */
export const DASHBOARD_VIEW_CONFIG=Object.freeze({pageSize:8,recentPageSize:2,pendingPageSize:1,workTypeColors:Object.freeze(['#0f766e','#22a06b','#4fbf9f','#c99a2e','#5b6f8f','#d45b72','#8b6bb1','#6b7c72'])});
/** Project the four reference KPI cards from the selected, real weekly rows.
 * @param {Array} rows Canonical report rows, including historical snapshots.
 * @returns {Array<object>} Display-ready metrics; no writes or inferred progress.
 */
export function selectWeeklyReferenceMetrics(rows=[]){
 const count=rows.length,average=key=>count?rows.reduce((sum,x)=>sum+(Number(x.e?.[key])||0),0)/count:0;
 const avgWeekly=average('weekly'),avgActual=average('actual'),avgPlan=average('plan');
 const confirmed=rows.filter(x=>x.e?.confirmed).length,paid=rows.filter(x=>x.e?.payment==='เบิกจ่ายแล้ว').length;
 return [
  {tone:'green',label:'ผลงานเฉลี่ยสัปดาห์นี้',value:(avgWeekly>=0?'+':'')+avgWeekly.toFixed(2)+'%',detail:'จากผลงานรายสัปดาห์ของสัญญาในรอบนี้'},
  {tone:avgActual>=avgPlan?'blue':'amber',label:'ผลงานสะสมจริง',value:avgActual.toFixed(2)+'%',detail:'เป้าหมายแผนสะสม '+avgPlan.toFixed(2)+'%',progress:avgActual,target:avgPlan},
  {tone:'amber',label:'ตรวจยืนยันความถูกต้อง',value:confirmed+' / '+count,detail:'เหลืออีก '+(count-confirmed)+' งานรอตรวจยืนยัน',progress:count?confirmed/count*100:0},
  {tone:'violet',label:'การเบิกจ่ายงวดงาน',value:paid+' สัญญา',detail:'เบิกจ่ายแล้วตามรายงานรอบนี้',progress:count?paid/count*100:0}
 ];
}
/** Project registry summary cards using canonical finance/progress/expiry owners.
 * @param {object} state Live workspace. @param {Array} records Scoped registry records.
 * @returns {Array<object>} Display-ready registry metrics, without mutation.
 */
export function selectRegistryReferenceMetrics(state,records=[]){
 const finance=financialSummary(records),finished=records.filter(r=>registryCurrent(state,r).physicalComplete||registryCurrent(state,r).currentPayment==='เบิกจ่ายแล้ว').length;
 const extended=records.filter(r=>(r.extensions||[]).some(x=>x.approved!==false&&Number(x.days)>0)).length;
 const expiredCount=records.filter(r=>registryExpired(state,r)).length;
 const disburseRatio=finance.contractValue>0?Math.min(100,finance.actualCost/finance.contractValue*100):0;
 return [
  {tone:'blue',label:'วงเงินสัญญารวมทั้งหมด',value:(finance.contractValue/1000000).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' ลบ.',detail:records.length+' สัญญาในขอบเขตที่เลือก',ratio:disburseRatio},
  {tone:'green',label:'สัญญาที่แล้วเสร็จ / ส่งมอบ',value:finished+' สัญญา',detail:'คิดเป็น '+(records.length?finished/records.length*100:0).toFixed(0)+'% ของสัญญาทั้งหมด',ratio:records.length?finished/records.length*100:0},
  {tone:'amber',label:'สัญญาที่ได้รับอนุมัติขยายเวลา',value:extended+' สัญญา',detail:'ตามบันทึกการขยายอายุสัญญา',ratio:records.length?extended/records.length*100:0},
  {tone:'red',label:'สัญญาที่เลยกำหนดสิ้นสุด',value:expiredCount+' สัญญา',detail:'ยังไม่แล้วเสร็จและยังไม่เบิกจ่ายครบ',ratio:records.length?expiredCount/records.length*100:0}
 ];
}
/** Map real highway segments to non-overlapping year lanes on a shared distance axis.
 * @param {Array} rows Canonical assetHistoryRows output.
 * @returns {object} Chart coordinates and explicit missing-range count. No invented ranges.
 */
export function selectHighwayReferenceTimeline(rows=[]){
 const segments=[],missing=[];
 for(const row of rows)for(const segment of row.segments||[]){const a=kmMetres(segment.kmStart),b=kmMetres(segment.kmEnd);if(a===null||b===null||a===b){missing.push(row.id);continue;}segments.push({id:row.id,contract:row.contract,title:row.title,year:row.year,start:Math.min(a,b),end:Math.max(a,b),direction:segment.direction||''});}
 if(!segments.length)return {years:[],ticks:[],missingCount:new Set(missing).size,minKm:null,maxKm:null};
 const min=Math.min(...segments.map(x=>x.start)),max=Math.max(...segments.map(x=>x.end)),span=max-min;
 const years=[...new Set(segments.map(x=>x.year))].sort((a,b)=>Number(b)-Number(a)).map((year,index)=>{const laneEnds=[],items=segments.filter(x=>x.year===year).sort((a,b)=>a.start-b.start||a.end-b.end).map(item=>{let lane=laneEnds.findIndex(end=>end<item.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=item.end;return {...item,lane,left:(item.start-min)/span*100,width:(item.end-item.start)/span*100,startLabel:(item.start/1000).toFixed(3),endLabel:(item.end/1000).toFixed(3)};});return {year,index,items,laneCount:laneEnds.length,count:new Set(items.map(x=>x.id)).size};});
 return {years,ticks:Array.from({length:6},(_,i)=>({position:i*20,label:((min+span*i/5)/1000).toFixed(3)})),missingCount:new Set(missing).size,minKm:min/1000,maxKm:max/1000};
}
/** UI-only layout presets. They never change the live dashboard view model or business calculations. */
export const DASHBOARD_LAYOUT_PRESETS=Object.freeze({
 operational:Object.freeze({showBudgetChart:true,showStatusDonut:true,showPendingBreakdown:true,cardOrder:Object.freeze(['summary','pipeline','budget','distribution'])}),
 executive:Object.freeze({showBudgetChart:true,showStatusDonut:false,showPendingBreakdown:false,cardOrder:Object.freeze(['summary','budget','pipeline'])})
});
/** Resolve a safe UI-only Dashboard layout preset.
 * @param {string} name Requested preset name.
 * @returns {Readonly<object>} A known layout preset, falling back to operational.
 */
export function dashboardLayoutPreset(name='operational'){
 return DASHBOARD_LAYOUT_PRESETS[name]||DASHBOARD_LAYOUT_PRESETS.operational;
}
/** @param {Array} rows Report rows. @param {object} filters Committed filters.
 * @param {Array} registry Scope registry. @param {string} date Reference date.
 * @param {Array} workCodes Loaded work-code masters.
 * @returns {Array} Matching projections; never mutates data or accesses DOM.
 */
export function filterDashboardRows(rows=[],filters={},registry=[],date=today(),workCodes=[],masters={}){
 const index=createContractFilterIndex({registry,workCodes,supervisors:masters.supervisors,contractors:masters.contractors,stage:row=>deriveContractStage(row,date)});
 return rows.filter(row=>index.matches(row,filters));
}
/** Derive one display stage from a report projection without changing its entry.
 * @param {{p:object,e:object}} row Report snapshot and entry.
 * @param {string} asOfDate ISO CE reference day. @returns {string} Display stage. No side effects.
 */
export function deriveContractStage({p={},e={}}={},asOfDate=today()){
 const stage=statusKey(e);
 if(stage==='paid')return 'paid';
 if(stage==='pay')return 'pay';
 if(Number(e.actual)>=100||stage==='deliver')return 'deliver';
 const end=effectiveEnd(p);
 return end&&end<asOfDate?'expired':'ongoing';
}
/** @param {Array} rows Report rows. @param {string} asOfDate Reference date.
 * @returns {Array} New priority-sorted pending projections; never mutates inputs.
 */
export function selectPendingActionRows(rows=[],asOfDate=today()){
 const priority={expired:0,pay:1,deliver:2,ongoing:3};
 return rows.map(row=>({...row,stage:deriveContractStage(row,asOfDate),diffPct:Number(row.e?.actual||0)-Number(row.e?.plan||0),remainingDays:effectiveEnd(row.p||{})?days(effectiveEnd(row.p),asOfDate):null})).filter(row=>row.stage!=='paid').sort((a,b)=>priority[a.stage]-priority[b.stage]||a.diffPct-b.diffPct||String(a.p?.contract).localeCompare(String(b.p?.contract),'th'));
}
/** @param {Array} rows Report projections. @param {string} asOfDate Reference date.
 * @returns {Array} Exclusive distribution summing to the row count. No side effects.
 */
export function computeStatusDistribution(rows=[],asOfDate=today()){
 const counts=new Map(DASHBOARD_STAGES.map(stage=>[stage.key,0]));
 for(const row of rows){const key=deriveContractStage(row,asOfDate);counts.set(key,counts.get(key)+1);}
 return DASHBOARD_STAGES.map(stage=>({...stage,count:counts.get(stage.key),percent:rows.length?counts.get(stage.key)/rows.length*100:0}));
}
/** @param {Array} rows Report projections. @param {Array} registry Scoped registry records.
 * @returns {Array} Account averages and counts. No mutation or DOM access.
 */
export function aggregateProgressByBudgetAccount(rows=[],registry=[]){
 const byId=new Map(),groups=new Map();for(const record of registry){byId.set(record.id,record);if(record.projectId)byId.set(record.projectId,record);}
 for(const {p={},e={}}of rows){const record=byId.get(p.registryId)||byId.get(p.id),name=record?.budgetAccount||'ยังไม่ระบุ',g=groups.get(name)||{name,count:0,sumActual:0,sumPlan:0};g.count++;g.sumActual+=Number(e.actual||0);g.sumPlan+=Number(e.plan||0);groups.set(name,g);}
 return [...groups.values()].map(g=>({name:g.name,count:g.count,actual:g.sumActual/g.count,plan:g.sumPlan/g.count})).sort((a,b)=>b.actual-a.actual||b.count-a.count);
}
/** @param {Array} rows Filtered report rows. @param {Array} registry Scoped contracts.
 * @returns {object} Known finance and plan-comparison counts. No side effects.
 */
export function computeKpiMetrics(rows=[],registry=[]){const ids=new Set(rows.map(x=>x.p?.id)),records=registry.filter(r=>ids.has(r.id)||ids.has(r.projectId)),comparison={ahead:0,onPlan:0,behind:0};for(const row of rows){const difference=Number(row.e?.actual||0)-Number(row.e?.plan||0);comparison[difference>.005?'ahead':difference<-.005?'behind':'onPlan']++;}return {total:rows.length,finance:financialSummary(records),...comparison};}

/** Build the dashboard's read-only view model from the loaded scope. No DOM or writes.
 * @param {{state:object,rows:Array,filters:object,year:number,funding:string,asOfDate:string}} input Loaded workspace and selected scope.
 * @returns {object} Resolved metrics, trend, charts and table rows for presentation.
 */
export function selectDashboardViewModel({state,rows=[],filters={},pendingQuery='',pendingMode='all',year,funding,asOfDate=today()}){
 const registry=state.contractRegistry||[];
 rows=filterDashboardRows(rows,filters,registry,asOfDate,state.workCodes||[],state);
 const scopedRegistry=registry.filter(r=>!r.deletedAt&&(r.funding||'DOH')===funding&&r.year===year);
 const average=(items,key)=>items.length?items.reduce((sum,row)=>sum+Number(row.e?.[key]||0),0)/items.length:0;
 const actual=average(rows,'actual'),plan=average(rows,'plan');
 const known=key=>rows.length>0&&rows.every(({e})=>{
  const value=e?.[key];return (typeof value==='number'||typeof value==='string')&&String(value).trim()!==''&&Number.isFinite(Number(value));
 });
 const comparison={actual:known('actual')?actual:null,plan:known('plan')?plan:null};
 comparison.gap=comparison.actual===null||comparison.plan===null?null:actual-plan;
 const history=(state.reports||[]).filter(r=>reportMatchesScope(state,r,year,funding)&&Object.keys(r.entries||{}).length).sort((a,b)=>(b.end||b.reference||'').localeCompare(a.end||a.reference||'')).slice(0,6).reverse().map(report=>{
  const reportRows=filterDashboardRows(rowsFor({...state,activeFunding:funding},report,year),filters,registry,report.reference||report.end||asOfDate,state.workCodes||[],state);
  return {report,rows:reportRows,actual:average(reportRows,'actual'),plan:average(reportRows,'plan'),pendingCount:selectPendingActionRows(reportRows,report.end||asOfDate).length,entryCount:Object.keys(report.entries||{}).length};
 });
 const previous=history.length>1?history[history.length-2]:null;
 const diffActual=rows.length&&previous?.rows.length?actual-previous.actual:null;
 const metrics=computeKpiMetrics(rows,scopedRegistry),finance=metrics.finance;
 const delayedDiff=metrics.behind-(previous?computeKpiMetrics(previous.rows,scopedRegistry).behind:metrics.behind);
 const byId=new Map();for(const record of registry){byId.set(record.id,record);if(record.projectId)byId.set(record.projectId,record);}
 const projectTypes=new Map((state.projects||[]).map(p=>[p.id,p.workTypeId]));
 const typeNames=new Map((state.workTypes||[]).map(type=>[type.id,type.name]));
 const workTypeMap=new Map();
 for(const {p={}} of rows){const id=p.workTypeId||projectTypes.get(p.id)||(byId.get(p.registryId)||byId.get(p.id))?.workTypeId||'__none__',name=typeNames.get(id)||'ยังไม่ระบุประเภทงาน',item=workTypeMap.get(id)||{id,name,count:0};item.count++;workTypeMap.set(id,item);}
 let offset=0;
 const workTypes=[...workTypeMap.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'th')).map(item=>{const percent=rows.length?item.count/rows.length*100:0,result={...item,percent,offset};offset+=percent;return result;});
 const projectRows=rows.map(({p={},e={}})=>{const record=byId.get(p.registryId)||byId.get(p.id)||{},stage=deriveContractStage({p,e},asOfDate);const behind=Number(e.actual)<Number(e.plan)&&!complete(e);return {p,e,record,stage:DASHBOARD_STAGES.find(item=>item.key===stage),actualPct:Math.min(100,Math.max(0,Number(e.actual)||0)),planPct:Math.min(100,Math.max(0,Number(e.plan)||0)),statusLabel:stage==='ongoing'&&behind?'ล่าช้า':DASHBOARD_STAGES.find(item=>item.key===stage)?.label||'ยังไม่ระบุ',statusTone:stage==='expired'||behind?'red':stage==='paid'?'green':stage==='deliver'||stage==='pay'?'blue':'amber'};});
 const attention=rows.filter(({p={},e={}})=>!complete(e)&&(expired(p,asOfDate)||Number(e.actual)<Number(e.plan))).sort((a,b)=>(Number(b.e?.plan)-Number(b.e?.actual))-(Number(a.e?.plan)-Number(a.e?.actual)));
 const pendingAll=selectPendingActionRows(rows,asOfDate),projectById=new Map(projectRows.map(item=>[item.p.id,item]));
 const pendingCounts={all:pendingAll.length,incomplete:pendingAll.filter(item=>!complete(item.e)).length,expired:pendingAll.filter(item=>item.stage==='expired').length,followup:pendingAll.filter(item=>['deliver','pay'].includes(item.stage)).length};
 const needle=String(pendingQuery||'').trim().toLocaleLowerCase('th');
 const pendingProjectRows=pendingAll.filter(item=>(pendingMode==='all'||pendingMode==='incomplete'&&!complete(item.e)||pendingMode==='expired'&&item.stage==='expired'||pendingMode==='followup'&&['deliver','pay'].includes(item.stage))&&(!needle||[item.p.contract,item.p.title,item.p.contractor].join(' ').toLocaleLowerCase('th').includes(needle))).map(item=>projectById.get(item.p.id)).filter(Boolean);
 return {routeOptions:[...new Set(scopedRegistry.flatMap(record=>(record.segments||[]).map(segment=>segment.routeNumber)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th',{numeric:true})),supervisorOptions:[...new Set(rows.map(item=>item.p.supervisor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th')),rows,pendingCounts,pendingProjectRows,comparison,incompleteCount:rows.filter(item=>!complete(item.e)).length,actual,plan,overallDiff:actual-plan,done:rows.filter(({e})=>complete(e)).length,metrics,finance,budgetSummary:selectScopeBudgetSummary(state,scopedRegistry,rows),disbursedMB:finance.actualCost/1000000,disbursedPct:finance.percent===null?null:+finance.percent.toFixed(1),diffActual,delayedDiff,history,attention,statusDistribution:computeStatusDistribution(rows,asOfDate),pendingRows:selectPendingActionRows(rows,asOfDate),budgetGroups:aggregateProgressByBudgetAccount(rows,registry),workTypes,projectRows};
}
const formatMillionsTH=amount=>(Number(amount||0)/1000000).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})+' ลบ.';
/** Summarize contract value and disbursement from live registry and report rows. No mock values.
 * @param {object} state Live workspace. @param {Array} records Scoped registry records. @param {Array} rows Report rows.
 * @returns {object} Display-ready budget totals and ratios.
 */
export function selectScopeBudgetSummary(state,records=[],rows=[]){
 const finance=financialSummary(records),totalValue=Number(finance.contractValue||0),actualCost=Number(finance.actualCost||0);
 const remaining=Math.max(0,totalValue-actualCost),disbursePct=totalValue>0?+(actualCost/totalValue*100).toFixed(1):null;
 const count=rows.length,avgActual=count?rows.reduce((sum,x)=>sum+(Number(x.e?.actual)||0),0)/count:0,avgPlan=count?rows.reduce((sum,x)=>sum+(Number(x.e?.plan)||0),0)/count:0;
 const completed=records.filter(r=>registryCurrent(state,r).physicalComplete||registryCurrent(state,r).currentPayment==='เบิกจ่ายแล้ว').length;
 const expiredCount=records.filter(r=>registryExpired(state,r)).length;
 return {contractCount:records.length,known:finance.known,totalValue,actualCost,remaining,disbursePct,disbursedMB:formatMillionsTH(actualCost),totalValueMB:formatMillionsTH(totalValue),remainingMB:formatMillionsTH(remaining),avgActual,avgPlan,completed,expiredCount,percentCompleted:records.length?+(completed/records.length*100).toFixed(1):0};
}
/** Project P.3-01 asset value and readiness cards from live registry records. No writes.
 * @param {Array} items Evaluated P.3-01 records `{r,data}`.
 * @returns {Array<object>} 4 executive KPI cards with live values and ratios.
 */
export function selectP301ReferenceMetrics(items=[]){
 const total=items.length;
 const readyCount=items.filter(x=>p301WorkflowStatus(x.data)==='ready').length;
 const doneCount=items.filter(x=>p301WorkflowStatus(x.data)==='done').length;
 const pendingCount=items.filter(x=>p301WorkflowStatus(x.data)==='pending').length;
 const exemptCount=items.filter(x=>p301WorkflowStatus(x.data)==='exempt').length;
 return [
  {filterKey:'ready',tone:'blue',label:'พร้อมจัดทำ',value:String(readyCount),detail:'สัญญาพร้อมพิมพ์ พ.3-01',ratio:total?readyCount/total*100:0},
  {filterKey:'done',tone:'green',label:'จัดทำแล้ว',value:String(doneCount),detail:'ยืนยันทะเบียนทรัพย์สินแล้ว',ratio:total?doneCount/total*100:0},
  {filterKey:'pending',tone:'amber',label:'รอคิดค่าเสื่อม',value:String(pendingCount),detail:'รอวันตรวจรับหรือยอดเบิกจ่าย',ratio:total?pendingCount/total*100:0},
  {filterKey:'exempt',tone:'slate',label:'รับรู้เป็นค่าใช้จ่าย',value:String(exemptCount),detail:'งานบำรุง/ซ่อมที่ไม่คิดค่าเสื่อม',ratio:total?exemptCount/total*100:0}
 ];
}
/** Project Highway Asset History KPI cards from live filtered asset rows. No writes.
 * @param {Array} rows Filtered asset history rows. @param {object|null} payload Loaded route catalog payload.
 * @returns {Array<object>} 4 summary cards grounded in actual road-segment records.
 */
export function selectAssetHistoryReferenceMetrics(rows=[],payload=null){
 const total=rows.length,totalKm=rows.reduce((sum,r)=>sum+(Number.isFinite(r.distanceKm)?r.distanceKm:0),0);
 const totalValue=rows.reduce((sum,r)=>sum+(Number.isFinite(r.amount)?r.amount:0),0);
 const yearsCount=new Set(rows.map(r=>r.year).filter(Boolean)).size;
 return [
  {tone:'forest',label:'ประวัติงานบนสายทาง',value:total+' สัญญา',detail:payload?.asset?'ทล. '+payload.asset.routeNumber+' ตอน '+payload.asset.controlSection:'เลือกสายทางเพื่อดูรายละเอียด',ratio:total?100:0},
  {tone:'green',label:'ระยะทางซ่อมบำรุงรวม',value:totalKm.toLocaleString('th-TH',{maximumFractionDigits:2})+' กม.',detail:'คำนวณจากช่วง กม. ที่บันทึกครบถ้วน',ratio:rows.some(r=>r.distanceKm>0)?100:0},
  {tone:'blue',label:'งบประมาณตามประวัติสายทาง',value:formatMillionsTH(totalValue),detail:'รวมจากยอดเบิกจ่าย / วงเงินสัญญาจริง',ratio:totalValue>0?100:0},
  {tone:'amber',label:'ความครอบคลุมรายปีงบฯ',value:yearsCount+' ปีงบ',detail:payload?.unlinkedContracts?'ยังมี '+payload.unlinkedContracts+' สัญญายังไม่ผูกตอน':'เชื่อมตอนควบคุมครบถ้วน',ratio:yearsCount?Math.min(100,yearsCount*20):0}
 ];
}
/** Project Report Archive KPI cards from live weekly reports in scope. No writes.
 * @param {Array} reports Scoped reports list.
 * @returns {Array<object>} 4 archive summary cards.
 */
export function selectReportsReferenceMetrics(reports=[]){
 const realReports=reports.filter(r=>r.id!=='EMPTY'),total=realReports.length;
 const locked=realReports.filter(r=>r.locked).length,drafts=total-locked,amended=realReports.filter(r=>r.modifiedAt).length;
 return [
  {tone:'forest',label:'สัปดาห์รายงานทั้งหมด',value:total+' รอบ',detail:'เฉพาะกลุ่มงบและปีงบประมาณที่เลือก',ratio:total?100:0},
  {tone:'green',label:'ปิดและเก็บเข้าคลังแล้ว',value:locked+' รอบ',detail:'ล็อกข้อมูลอ้างอิงรายงานราชการ',ratio:total?locked/total*100:0},
  {tone:'amber',label:'ฉบับร่างกำลังอัปเดต',value:drafts+' รอบ',detail:'แก้ไขและตรวจยืนยันก่อนเก็บเข้าคลัง',ratio:total?drafts/total*100:0},
  {tone:'blue',label:'รอบที่มีแก้ไขย้อนหลัง',value:amended+' รอบ',detail:'บันทึกประวัติผู้แก้ไขและเหตุผลครบถ้วน',ratio:total?amended/total*100:0}
 ];
}
/** Project Master Data & Management KPI cards from live state and highway registry. No writes.
 * @param {object} [state] Live workspace.
 * @param {object|null} [registryData] Highway registry `{ routes, sections }`; falls back to `state.settings?.roadSections` only when null/omitted.
 * @returns {Array<object>} 4 catalog summary cards.
 */
export function selectCatalogReferenceMetrics(state={},registryData=null){
 const contractors=(state.contractors||[]).filter(x=>!x.deletedAt).length;
 const supervisors=(state.supervisors||[]).filter(x=>!x.deletedAt).length;
 const hasRegistry=registryData!==null&&registryData!==undefined;
 const inactiveRouteIds=hasRegistry&&Array.isArray(registryData.routes)?new Set(registryData.routes.filter(r=>r&&(r.isActive??r.is_active??true)===false).map(r=>String(r.id??''))):new Set();
 const roads=hasRegistry?(Array.isArray(registryData.sections)?registryData.sections.filter(s=>s&&(s.isActive??s.is_active??true)!==false&&!inactiveRouteIds.has(String(s.routeId??s.route_id??''))).length:0):(state.settings?.roadSections||[]).length;
 const workCodes=(state.workCodes||[]).filter(x=>!x.deletedAt).length;
 const budgets=(state.budgetAccounts||[]).filter(x=>!x.deletedAt).length;
 return [
  {tone:'forest',label:'ผู้รับจ้างในระบบ',value:contractors+' ราย',detail:'เชื่อมโยงกับรหัสหลัก 6 หลักอัตโนมัติ',ratio:contractors?100:0},
  {tone:'green',label:'บุคลากรผู้ควบคุม/ตรวจรับ',value:supervisors+' คน',detail:'พร้อมระบุตำแหน่งและบทบาทใน ก-4',ratio:supervisors?100:0},
  {tone:'blue',label:'ตอนควบคุมทางหลวง',value:roads+' ตอน',detail:'ใช้เชื่อมโยงประวัติทรัพย์สินสายทาง',ratio:roads?100:0},
  {tone:'amber',label:'รหัสงานและบัญชีงบ',value:workCodes+' / '+budgets,detail:'รหัสงานมาตรฐาน / บัญชีงบประมาณ',ratio:workCodes?100:0}
 ];
}
/** Project Data Quality & Audit summary metrics from live counts. No writes.
 * @param {object} counts Counts derived from live quality/audit collections.
 * @returns {Array<object>} 4 summary cards.
 */
export function selectManagementReferenceMetrics({openIssues=0,reviewedIssues=0,importCount=0,auditCount=0}={}){
 const totalIssues=openIssues+reviewedIssues,resolvedPct=totalIssues?reviewedIssues/totalIssues*100:100;
 return [
  {tone:'amber',label:'ประเด็นรอตรวจสอบ',value:openIssues+' รายการ',detail:'รายการที่ควรตรวจแก้ในทะเบียนสัญญา',ratio:totalIssues?openIssues/totalIssues*100:0},
  {tone:'green',label:'ตรวจสอบแล้ว / ผ่าน',value:reviewedIssues+' รายการ',detail:'บันทึกการตรวจยืนยันความถูกต้องแล้ว',ratio:resolvedPct},
  {tone:'blue',label:'ประวัตินำเข้าและแก้ไข',value:importCount+' ครั้ง',detail:'ติดตามความเปลี่ยนแปลงรายฟิลด์ได้ครบ',ratio:importCount?100:0},
  {tone:'forest',label:'กิจกรรมในระบบล่าสุด',value:auditCount+' รายการ',detail:'Audit Trail พร้อมเวลาอ้างอิงประเทศไทย',ratio:auditCount?100:0}
 ];
}

const PN_STATUS_ART=Object.freeze({
 all:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h10M7 12h10M7 16h6"/>',
 ongoing:'<path d="M4 20h16M6 20 10 4h4l4 16M8.5 10h7M7.3 15h9.4"/>',
 deliver:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 13 2 2 4-4M9 18h6"/>',
 pay:'<path d="M20 8H6a3 3 0 0 1 0-6h11v3M3 5v12a2 2 0 0 0 2 2h6M20 8v3m-11 1h2"/><circle cx="17.5" cy="17" r="4.5"/><path d="M17.5 14.8V17l1.3 1"/>',
 paid:'<path d="M3 8h18v6H3zM5 5h14M5 17h6M6 20h5m3-2 2 2 4-4"/><circle cx="12" cy="11" r="1.3"/>',
 expired:'<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 10h16m-8 3v2m0 3h.01"/>'
});

/** Presentation-only status artwork shared by overview and weekly views. */
function renderPnStatusIcon(key, className){
 const path=PN_STATUS_ART[key];
 return path?`<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`:'';
}
const REFERENCE_TONE_COLORS={forest:'var(--tone-forest, var(--primary))',green:'var(--tone-green, var(--status-success-fg))',blue:'var(--tone-blue, var(--status-info-fg))',amber:'var(--tone-amber, var(--status-warning-fg))',violet:'var(--tone-violet, var(--status-delivery-fg))',red:'var(--tone-red, var(--status-danger-fg))',slate:'var(--tone-slate, var(--text-muted))'};
/** Render crisp SVG progress ring matching plannet_doh_(2).html .v282-ring without external libraries. */
function kpiRingSVG(ratio,color='var(--tone-green, var(--primary))'){
 if(!Number.isFinite(Number(ratio)))return '';
 const pct=Math.max(0,Math.min(100,Number(ratio)||0));
 return `<svg class="v282-ring" viewBox="0 0 64 64" role="img" aria-label="${pct.toFixed(1)}%"><circle cx="32" cy="32" r="25" fill="none" stroke="${esc(color)}" stroke-opacity=".18" stroke-width="5"/><circle cx="32" cy="32" r="25" fill="none" stroke="${esc(color)}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(pct*1.5708).toFixed(2)} 157.08" transform="rotate(-90 32 32)"/><text x="32" y="36" text-anchor="middle" fill="${esc(color)}" font-size="12" font-weight="700">${Math.round(pct)}%</text></svg>`;
}
/** Render executive budget summary banner matching plannet_doh_(2).html slim tinted ribbon. */
function renderScopeBudgetStrip(b){
 if(!b)return '';
 const totalVal=(Number(b.totalValue||0)).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const actualVal=(Number(b.actualCost||0)).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const pctText=b.disbursePct===null?'0%':b.disbursePct.toFixed(1)+'%';
 return `<div class="ref-budget-ribbon" aria-label="สรุปงบประมาณตามขอบเขตที่เลือก">
  <strong>ทุกบัญชีงบประมาณ</strong><span class="sep">|</span>
  <span class="tabular-nums">${b.contractCount} สัญญา</span><span class="sep">|</span>
  <span class="tabular-nums">วงเงิน ${esc(totalVal)} บาท</span><span class="sep">|</span>
  <span class="tabular-nums">เบิกจ่ายจริง ${esc(actualVal)} บาท (${esc(pctText)})</span>
 </div>`;
}
/** Render v282 top-accent + circular ring KPI cards from resolved view model.
 * @param {Array<object>} metrics Resolved labels and values. @param {string} owner Stable section key.
 * @returns {string} Escaped HTML; never binds new business handlers.
 */
function renderReferenceMetrics(metrics,owner){
 return `<section class="reference-metrics v282-kpi-grid" data-reference-metrics="${esc(owner)}" aria-label="ตัวเลขสรุป">${metrics.map((m,i)=>{
  const fallbackColor=['var(--tone-blue, var(--status-info-fg))','var(--tone-green, var(--status-success-fg))','var(--tone-amber, var(--status-warning-fg))','var(--tone-red, var(--status-danger-fg))'][i%4];
  const color=REFERENCE_TONE_COLORS[m.tone]||fallbackColor;
  const tag=m.filterKey?'button':'article';
  const attrs=m.filterKey?`type="button" data-p301-filter="${esc(m.filterKey)}" aria-pressed="${m.active?'true':'false'}"`:'';
  const progressBar=Number.isFinite(m.progress)?`<div class="v282-progress-track" aria-hidden="true"><span class="v283-progress" style="width:${Math.min(100,Math.max(0,m.progress))}%;background:${color}"></span>${Number.isFinite(m.target)?`<i class="weekly-metric-target" style="inset-inline-start:${Math.min(100,Math.max(0,m.target))}%"></i>`:''}</div>`:'';
  return `<${tag} ${attrs} class="card relative overflow-hidden reference-metric v282-kpi v283-enter ${esc(m.tone)} ${m.active?'active':''} ${Number.isFinite(Number(m.ratio))?'has-ring':''}"><span class="v282-top-accent tone-${esc(m.tone)}" aria-hidden="true"></span>${Number.isFinite(Number(m.ratio))?kpiRingSVG(m.ratio,color):''}<div class="reference-metric-copy v282-kpi-copy"><span class="kpi-label">${esc(m.label)}</span><div class="v"><b>${esc(m.value)}</b></div>${progressBar}<div class="s">${esc(m.detail)}</div></div></${tag}>`;
 }).join('')}</section>`;
}

/** Place existing bound fragments cleanly matching plannet_doh_(2).html hierarchy.
 * @returns {void} Moves original nodes; leaves CRUD, filter and export handlers intact.
 */

/** Match the reviewed first-visible sweep and read-only percentage tooltip. */
let pnOverviewRingObserver;
function mountPnOverviewRing(app){
 pnOverviewRingObserver?.disconnect();
 pnOverviewRingEvents?.abort();
 const panel=app.querySelector('.pn-overview-progress'),ring=panel?.querySelector('.pn-overview-ring');
 const group=ring?.parentElement,tip=group?.querySelector('.pn-overview-ring-tip');
 if(!ring||!tip||ring.dataset.completion==='')return;
 const pct=Number(ring.dataset.completion),done=ring.querySelector('.pn-overview-ring-completed');
 if(!Number.isFinite(pct))return;
 const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.uiMotion!=='off';
 if(done&&motion()&&typeof IntersectionObserver==='function'){
  pnOverviewRingObserver=new IntersectionObserver(entries=>{
   if(!entries.some(e=>e.isIntersecting&&e.intersectionRatio>=.3))return;
   pnOverviewRingObserver.unobserve(ring);
   if(!motion())return;
   // Same 1180ms ease-out sweep as the reviewed project-progress card.
   const frames=draw=>Array.from({length:21},(_,i)=>draw(1-Math.pow(1-i/20,1.75)));
   const timing={duration:1180,easing:'linear'};
   done.animate(frames(n=>({strokeDasharray:(pct*n)+' 100'})),timing);
   for(const meter of panel.querySelectorAll('.pn-stage-meter i[data-status-percent]')){
    const target=Math.max(0,Math.min(100,Number(meter.dataset.statusPercent)||0));
    meter.animate(frames(n=>({width:(target*n)+'%'})),timing);
   }
  },{threshold:.3});pnOverviewRingObserver.observe(ring);
 }
 const labels=[
  ring.querySelector('.pn-overview-ring-completed title')?.textContent||'แล้วเสร็จ 0%',
  ring.querySelector('.pn-overview-ring-remaining title')?.textContent||'ยังไม่แล้วเสร็จ 0%'
 ];
 let pinned=null;
 const hide=()=>{tip.hidden=true;tip.textContent='';};
 const show=i=>{tip.textContent=labels[i];tip.hidden=false;};
 const segment=event=>{
  const box=ring.getBoundingClientRect();
  const x=(event.clientX-box.left-box.width/2)*120/box.width;
  const y=(event.clientY-box.top-box.height/2)*120/box.height;
  const radius=Math.hypot(x,y);if(radius<39||radius>58)return null;
  return (Math.atan2(y,x)*180/Math.PI+450)%360/3.6<pct?0:1;
 };
 ring.addEventListener('pointermove',event=>{if(event.pointerType==='touch'||pinned!==null)return;const i=segment(event);if(i===null)hide();else show(i);});
 ring.addEventListener('pointerleave',()=>{if(pinned===null)hide();});
 ring.addEventListener('click',event=>{const i=segment(event);pinned=pinned===i?null:i;if(pinned===null)hide();else show(pinned);});
 for(const [i,button] of [...group.querySelectorAll('.pn-overview-key button')].entries()){
  button.addEventListener('focus',()=>{button.setAttribute('aria-describedby',tip.id);show(i);});
  button.addEventListener('blur',()=>{button.removeAttribute('aria-describedby');if(pinned===null)hide();});
 }
 const close=()=>{pinned=null;hide();};
 const abort=new AbortController();
 pnOverviewRingEvents=abort;
 document.addEventListener('pointerdown',event=>{if(!group.contains(event.target))close();},{capture:true,passive:true,signal:abort.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')close();},{signal:abort.signal});
}
let pnOverviewRingEvents;
function mountReferenceLayout({$,view,state,report,sharedRegistryRows}){
 const app=$('#app'),context=$('.topbar .page-context');
 if(view==='dashboard'){
  const tools=app.querySelector('.dash-reference-tools'),bar=app.querySelector('.dash-v25-filter');
  if(tools&&bar)bar.append(tools);
 }
 if(view==='weekly'||view==='projects'){
  if(view==='weekly'){
   const extra=app.querySelector('.weekly-control-tools'),host=app.querySelector('.weekly-table-panel .table-density');
   if(extra&&host){host.append(extra);extra.classList.remove('filters');}
   const empty=app.querySelector('.weekly-controls');
   if(empty&&!empty.querySelector('input,select,button,details'))empty.remove();
  }
  const dock=app.querySelector('.operational-dock');
  if(view==='weekly'){
   // Place status summary first, leaving the existing actions and archive controls in place.
   const summary=app.querySelector('.weekly-summary');
   if(dock&&summary)dock.before(summary);
  }else{
   const template=document.createElement('template');
   template.innerHTML=renderReferenceMetrics(selectRegistryReferenceMetrics(state,sharedRegistryRows()),view);
   if(dock)dock.after(template.content);else app.prepend(template.content);
  }
 }
 if(view==='p301'){
  const all=app.querySelector('[data-p301-filter=all]'),tools=app.querySelector('.p301-table-tools');
  if(all&&tools){all.classList.add('reference-all-assets');tools.append(all);}
  const scope=app.querySelector('.p301-scope');
  if(scope){const hint=scope.querySelector('.hint');if(hint)$('#page-description').textContent=hint.textContent;scope.remove();}
 }
 if(view==='catalog'){
  const tabs=app.querySelector('.catalog-tabs');
  if(tabs&&!tabs.closest('.basic-data')){app.querySelector('.basic-data')?.prepend(tabs);}
 }
 if(view==='dashboard')mountPnOverviewRing(app);
 else {pnOverviewRingObserver?.disconnect();pnOverviewRingEvents?.abort();}
 if(view!=='dashboard'){
  const dock=app.querySelector('.operational-dock');
  if(dock){
   // Keep dock cleanly at top under hero matching plannet_doh_(2).html action bars!
   dock.classList.add('ref-top-action-strip');
   const metrics=app.querySelector('.reference-metrics');
   if(metrics&&view!=='weekly'&&view!=='assetHistory')metrics.before(dock);
  }
  for(const empty of app.querySelectorAll('.table-top,.command-search-row,.registry-control-tools,.weekly-control-tools'))if(!empty.textContent.trim()&&!empty.querySelector('input,select,button,details'))empty.remove();
  if(view==='settings')app.querySelector('.operational-dock')?.remove();
  if(view==='settings'){
   const heading=app.querySelector('#theme-settings-title');
   if(heading)heading.textContent='การแสดงผลบนอุปกรณ์นี้';
   const save=app.querySelector('#settings-form [type=submit]');
   if(save)save.textContent='บันทึกข้อมูลระบบส่วนกลาง';
  }
 }
 if(view==='weekly'){
  app.dataset.reportLocked=String(!!report().locked);
 }
}
// Bind split page module dependencies at render time, after the app has initialized.
PN_PAGES.dashboard = createDashboardPage(() => ({ dashboardLayoutPreset, esc, miniSparklineSVG, renderPnStatusIcon, selectDashboardViewModel, today }));

PN_PAGES.catalog = createCatalogPage();
PN_PAGES.audit = createAuditPage(() => ({ esc, historyRowMatches, importHistoryHTML }));
PN_PAGES.settings = createSettingsPage();
PN_PAGES.quality = createQualityPage(() => ({ esc, managementActionIcon, qualityIssues, qualityReviewKey, sortTableRecords }));
// Bind page dependencies at render time, after the app has initialized.
let highwayPageRequest, highwayPageError;
function loadHighwayPage(onReady){
 if(PN_PAGES.highways||highwayPageRequest||highwayPageError)return;
 highwayPageRequest=import('./highway-page.js').then(({createHighwayPage,createHighwayRowDetail})=>{
  PN_PAGES.highways=createHighwayPage(getHighwayPageBindings);
  PN_PAGES.highwayRowDetail=createHighwayRowDetail(getHighwayPageBindings);
 }).catch(()=>{highwayPageError=true;}).finally(()=>{
  highwayPageRequest=undefined;
  onReady();
 });
}
const getHighwayPageBindings=()=>({ PN_PAVEMENT_FORM_ENABLED,
  canManageHighwayRoadManager, esc, formatControlSectionOption, formatKmPlusFromMetres, pavementTablePresentation,
  highwayPavementDisplayColors, highwayRouteDisplayStyles, highwaySectionDisplayColors, selectHighwayWorkspaceViewModel,
  renderIconAction, selectPavementViewModel, selectRowViewModel, viewToPath, visibleHighwayLineStyles, selectControlSectionTwoLaneDistance, controlSectionTwoLaneCoverageLabel
});
// The weekly page shares the shell's scope and save handlers but is fetched only when needed.
let weeklyPageRequest,weeklyPageFailed=false,weeklyPageRenderers;

function loadWeeklyPage(getBindings,onReady){
 if(PN_PAGES.weekly||weeklyPageRequest||weeklyPageFailed)return;
 weeklyPageRequest=import('./weekly-page.js').then(({createWeeklyPage,createWeeklyRenderers})=>{
  weeklyPageRenderers=createWeeklyRenderers(getBindings);
  PN_PAGES.weekly=createWeeklyPage(getBindings);
 }).catch(()=>{weeklyPageFailed=true;}).finally(()=>{
  weeklyPageRequest=undefined;
  onReady();
 });
}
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
// Asset-history diagram and page renderer load only on this route.
let assetHistoryPageRequest,assetHistoryPageFailed=false;
function loadAssetHistoryPage(getBindings,onReady){
 if(PN_PAGES.assetHistory||assetHistoryPageRequest||assetHistoryPageFailed)return;
 assetHistoryPageRequest=import('./asset-history-page.js').then(({createAssetHistoryPage,createAssetHistoryDetail,createMaintenanceTools,createAssetHistoryChoiceLifecycle})=>{
  PN_PAGES.assetHistory=createAssetHistoryPage(getBindings);
  PN_PAGES.assetHistoryDetail=createAssetHistoryDetail(getBindings);PN_PAGES.assetHistoryPrint=createMaintenanceTools(getBindings);PN_PAGES.assetHistoryChoices=createAssetHistoryChoiceLifecycle();
 }).catch(()=>{assetHistoryPageFailed=true;}).finally(()=>{
  assetHistoryPageRequest=undefined;
  onReady();
 });
}
// P.3-01 asset registry renderer load only on this route.
let p301PageRequest,p301PageFailed=false;
function loadP301Page(getBindings,onReady){
 if(PN_PAGES.p301||p301PageRequest||p301PageFailed)return;
 p301PageRequest=import('./p301-page.js').then(({createP301Page,createP301Detail})=>{
  PN_PAGES.p301=createP301Page(getBindings);
  PN_PAGES.p301Detail=createP301Detail(getBindings);
 }).catch(()=>{p301PageFailed=true;}).finally(()=>{
  p301PageRequest=undefined;
  onReady();
 });
}
// Report archive renderer load only on this route.
let reportsPageRequest,reportsPageFailed=false;
function loadReportsPage(getBindings,onReady){
 if(PN_PAGES.reports||reportsPageRequest||reportsPageFailed)return;
 reportsPageRequest=import('./reports-page.js').then(({createReportsPage})=>{
  PN_PAGES.reports=createReportsPage(getBindings);
 }).catch(()=>{reportsPageFailed=true;}).finally(()=>{
  reportsPageRequest=undefined;
  onReady();
 });
}
// Presentation wrapper for existing filters. All search and filter handlers remain on their original controls.
const mountPNCompactFilters=(()=>{
 const elt=(tag,cls)=>{const node=document.createElement(tag);if(cls)node.className=cls;return node;};
 const firstText=el=>[...el?.childNodes||[]].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
 const foldOpen=new Map();
 function filterIcon(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [key,value] of Object.entries({viewBox:'0 0 24 24',width:'21',height:'21',fill:'none',stroke:'currentColor','stroke-width':'1.8','aria-hidden':'true'}))svg.setAttribute(key,value);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d','M4 7h16M7 12h10m-7 5h4');path.setAttribute('stroke-linecap','round');
  svg.append(path);return svg;
 }
 function moveSearch(host,selector){
  const input=host.closest('#app')?.querySelector(selector);if(!input)return;
  const existing=input.closest('.search-field');
  const source=existing?.contains(input)?existing:input;
  if(source.parentElement===host&&source.classList.contains('pn-filter-search'))return;
  const focused=input===document.activeElement;
  if(!input.hasAttribute('aria-label')){
   const title=firstText(input.closest('label'));
   input.setAttribute('aria-label',title||'ค้นหา');
  }
  const field=existing||elt('div','search-field');
  if(!existing){
   const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
   for(const [key,val] of Object.entries({viewBox:'0 0 24 24',width:'16',height:'16',fill:'none',stroke:'currentColor','stroke-width':'1.8','aria-hidden':'true'}))icon.setAttribute(key,val);
   const shape=document.createElementNS(icon.namespaceURI,'path');
   shape.setAttribute('d','M16 16l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z');icon.append(shape);field.append(icon,input);
  }
  field.classList.add('pn-filter-search');host.prepend(field);
  if(focused)input.focus({preventScroll:true});
 }
 function compactFacets(panel){
  for(const select of panel.querySelectorAll('label>select')){
   const wrap=select.parentElement;
   if(!wrap.hasAttribute('data-pn-facet-value')){
    const title=select.getAttribute('aria-label')||firstText(wrap);
    if(!title)continue;
    select.setAttribute('aria-label',title);
    for(const node of [...wrap.childNodes])if(node.nodeType===3&&node.textContent.trim())node.remove();
    const defaultOption=[...select.options].find(o=>/^(?:|all)$/.test(o.value));
    if(defaultOption&&/^\s*(ทุก|ทั้งหมด)/.test(defaultOption.textContent))defaultOption.textContent=title+' (ทั้งหมด)';
    select.addEventListener('change',()=>sync());
   }
   function sync(){const visible=select.selectedOptions[0]?.textContent.trim()||'';if(wrap.dataset.pnFacetValue!==visible)wrap.dataset.pnFacetValue=visible;}
   sync();
  }
 }
 function setupFilterHost(host,panel,key,search){
  if(!host||!panel)return;
  host.classList.add('pn-filter-host');
  if(search)moveSearch(host,search);
  if(!panel.hasAttribute('data-pn-fold-panel')){
   const control=elt('button','btn pn-filter-icon');
   control.type='button';control.dataset.pnFoldToggle='';control.append(filterIcon());control.setAttribute('aria-label','ตัวกรอง');
   panel.id||='pn-fold-'+key.replace(/[^a-z0-9-]/gi,'-');
   control.setAttribute('aria-controls',panel.id);
   panel.setAttribute('data-pn-fold-panel','');
   const set=open=>{foldOpen.set(key,open);panel.hidden=!open;control.setAttribute('aria-expanded',String(open));};
   control.addEventListener('click',()=>set(panel.hidden));
   panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();set(false);control.focus();}});
   host.append(control,panel);set(foldOpen.get(key)??false);
  }
  compactFacets(panel);
 }
 return function mountPNCompactFilters(app,view){
  if(!app)return;
  if(['dashboard','weekly','projects'].includes(view)){
   const host=app.querySelector('.pn-contract-controls'),toggle=host?.querySelector('#dashboard-tools-toggle');
   if(!toggle)return;
   host.classList.add('pn-filter-host','pn-filter-shared');
   toggle.classList.add('pn-filter-icon');toggle.setAttribute('aria-label','ตัวกรอง');
   moveSearch(host,view==='projects'?'#registry-search':'#search');
   if(view==='weekly'){
    const pending=app.querySelector('[data-filter-unconfirmed]');
    const panel=host.querySelector('#dashboard-tools-panel');
    const actions=panel?.querySelector('.pn-review-filter-actions');
    if(pending&&actions&&!panel.contains(pending)){
     pending.classList.add('pn-weekly-unconfirmed-facet');
     pending.setAttribute('aria-pressed',String(pending.classList.contains('active')));
     panel.insertBefore(pending,actions);
    }
   }
  }
  if(view==='highways'){
   const host=app.querySelector('.hw-filter-bar');
   if(!host)return;
   let panel=host.querySelector('[data-pn-fold-panel]');
   const grid=host.querySelector('.hw-filter-grid,.hw-list-toolbar');
   if(!grid)return;
   const field=grid.querySelector('.hw-filter-search,.hw-toolbar-search');
   const input=field?.querySelector('input.search');
   const selector=input?.id?'#'+input.id:host.querySelector('.pn-filter-search input')?.id?'#'+host.querySelector('.pn-filter-search input').id:null;
   if(!panel){
    if(input&&selector){moveSearch(host,selector);field.remove();}
    panel=elt('div','pn-filter-road-panel');panel.append(grid);
    const actions=host.querySelector('.hw-filter-actions');if(actions)panel.append(actions);
    grid.classList.add('pn-filter-grid');
   }
   setupFilterHost(host,panel,host.getAttribute('aria-label')||'highways',selector);
  }
  if(view==='assetHistory'){
   const host=app.querySelector('.ah-filter-card'),panel=host?.querySelector('.history-filters');
   if(panel)panel.classList.add('pn-filter-grid');
   setupFilterHost(host,panel,'asset-history','#history-search');
  }
  if(view==='reports'){
   const host=app.querySelector('.archive-period.filter-bar-inline'),panel=host?.querySelector('.period-control');
   if(host&&panel){
    // The existing global year/funding controls already scope this page.
    // The local archive panel contains only their intentionally hidden duplicates.
    panel.hidden=true;
    panel.setAttribute('data-pn-fold-panel','');
    host.classList.add('pn-filter-host','pn-filter-search-only');
    moveSearch(host,'#archive-search');
   }
  }
  if(view==='audit'){
   const host=app.querySelector('.audit-toolbar'),panel=host?.querySelector('.audit-filter-tabs');
   if(panel)panel.classList.add('pn-filter-grid');
   setupFilterHost(host,panel,'audit','#audit-search');
  }
  if(view==='quality'){
   const panel=app.querySelector('.quality-panel>.tabs');
   if(panel){
    let host=panel.closest('.pn-filter-host');
    if(!host){host=elt('div','pn-quality-filter');panel.before(host);}
    panel.classList.add('pn-filter-grid');
    setupFilterHost(host,panel,'quality');
   }
  }
  if(view==='p301'){
   const host=app.querySelector('.p301-table-tools'),details=host?.querySelector('.advanced-filter-menu'),control=details?.querySelector('summary'),panel=details?.querySelector('.advanced-filter-panel');
   if(!panel||!control)return;
   host.classList.add('pn-filter-host','pn-filter-asset');
   moveSearch(host,'#p301-search');
   if(!control.classList.contains('pn-filter-icon')){
    control.classList.add('pn-filter-icon');control.replaceChildren(filterIcon());
    panel.id='pn-fold-p301';control.setAttribute('aria-controls',panel.id);
    details.addEventListener('keydown',event=>{
     if(event.key!=='Escape'||event.defaultPrevented||!details.open)return;
     event.preventDefault();
     details.open=false;
     control.focus();
    });
   }
   details.querySelector('.advanced-filter-grid')?.classList.add('pn-filter-grid');
   compactFacets(panel);
  }
 };
})();
import {createReleaseRouter,bindCoherentRefreshNotice,matchesReleaseStylesheet,releasePrintStylesheet} from './offline-release-pins.js';
const PN_OFFLINE_ID="37c93e90a8822770";
const PN_OFFLINE_DIGESTS={"styles.css":"f907e2a11fcc141868d3eb8df4b0921c7759523230246e1c83403b2c656060a3","roadnet.js":"79010e8c2e6d1d5ff9bbf766b40e6e3d1bab6ab87ea14ed04a0d585a9e733fe8","highway-page.js":"1ede4125e61de0da148953950ce6621c9261ea64c88f55254fc60067251ded05","report-output.js":"1edd25ade6e4a5383516edba00333643a15e638c76cd4da79325038dcf95e6bc","weekly-image-renderer.js":"ece1e8965ea1e6466ab985708c0bfc89ea2fcbea8c12b0bc0fdf7c13d5562ebc","dashboard-page.js":"b8480ba192bbd25eb9dd6d4fa698affd1638506979fe39e513c57b0806d787a5","weekly-page.js":"cef4d8ac86a06cc96cc07e0bd806ae8b0cca48e31f316e0472580ef75991ae02","projects-page.js":"5ca7a055a1425bfd428d8dce9cc18da4a5e5f6bba30ce8ddc2e6b8c140e26351","p301-page.js":"0719c0a7fec972e967ff4305603335fc9a429d9bb937a1cdfb04d0c341aa94ac","asset-history-page.js":"1ec3779c28034038657946e25188e685570a1a0ea908ef84e0ee8bd570f8c5a8","reports-page.js":"bab3e6cc904acb670a14179bc8914a438dfc6be956378c5da9f9cf7b26e28081","catalog-page.js":"b3d6a2b8fa60ac16df24eebb179426d124b2f909ce311753ef469b385c03d0b0","audit-page.js":"149b13441a24497be69dc1a32e06c91e95de3227e894e9be5a999dc25c3b6c06","settings-page.js":"25d51102b43c8e548b7de8668934e7b37f39659715e6c2af9bca6ee83e7ea0e5","quality-page.js":"cbda0db95c83893f5b9b03b7ae645e2dbadb0220208b8075db1f1df7315b22ed","pavement-ledger.js":"9162f476798f69bbd29d3881f725c85e67e368f63f84df00fb7b7909549bdf2e","highway-controller.js":"218142839a7619998f3100aef3efe3b10cde3c3888a8e505cb2f7826e51e7a50","contract-controls-page.js":"ef43e11e1d13d5a414399854691bb327ccadf41cffb0f5c0f76b921293e28f8c","contract-import-review.js":"db3550e9582fde405942248c43cd93d07fa1973f3ec9a90548ec0182ee47d5d1","province-g3.js":"6a3693de346fcb6a4c1aa7c968781cb36fc6150fba815963cfb1d2df9993ff0d","offline-release-pins.js":"fafabf207e2f581146e0235871d242d51e1c7920ec2714ddd59b3f73b864b7a3","THSarabun.ttf":"2936ea292bf2b82c572ed50837dc4a04170076b561bbfc5a9306037a989b470a","manifest.webmanifest":"f9c5da0ca8ca479e61d4432f2aea06b8c9fc9f90a0873137ffe6a38d11c0b739","icons/icon-192.png":"0a05857467fce63c561f923709377f0049cc146f707dbcadf6beed0b1843b164","icons/icon-512.png":"5b259e05ca5933624593825e52ff6daf62962c847fff1aa297da986cc4fe400e","icons/apple-touch-icon.png":"3c57f72cde0c0e6b09fe1e7038ac184b76898251554e9086b40d0f0624b5ab79"};
const pnOfflineHash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export function offlineAppURL(html,scope){
 const scripts=[...String(html).matchAll(/<script\b[^>]*\bsrc="(app\.js\?v=(?:[a-f0-9]{16}|27\.3\.5))"/g)];
 if(scripts.length!==1)throw Error('Offline index must identify one app build');
 return new URL(scripts[0][1],scope);
}
async function startOfflineAppPrecache(worker,storage,request){
 const scope=new URL('./',worker.location.href),indexUrl=new URL('index.html',scope);
 const cacheName='pn-weekly-shell-build-'+PN_OFFLINE_ID;
 const marker=new URL('__pn_weekly_shell_complete__',scope),router=createReleaseRouter(worker,storage,request,scope,{cacheName,marker,indexUrl,hash:pnOfflineHash,appURL:offlineAppURL,buildId:PN_OFFLINE_ID,styleDigest:PN_OFFLINE_DIGESTS['styles.css'],nativeMembers:Object.keys(PN_OFFLINE_DIGESTS)});
 const fetchChecked=async(url,expected)=>{
  const read=async cache=>{const r=await request(url,{cache});if(!r.ok)throw Error('Missing offline asset');return r;};
  const check=async r=>await pnOfflineHash(await r.clone().arrayBuffer())===expected;
  const first=await read('default');
  if(await check(first))return first;
  const next=await read('reload');
  if(!await check(next))throw Error('Mixed offline dependency');
  return next;
 };
 async function install(){
  const cache=await storage.open(cacheName);
  // A worker update can pair an old root with changed unversioned imports.
  // Its failed install must not replace or delete the active complete cache.
  if(await cache.match(marker))throw Error('Offline shell already complete for this build');
  try{
   const index=await request(indexUrl,{cache:'reload'});
   if(!index.ok)throw Error('Missing offline index');
   const indexText=await index.clone().text(),appURL=offlineAppURL(indexText,scope);
   const releaseHash=appURL.searchParams.get('v');if(releaseHash!=='27.3.5'&&!matchesReleaseStylesheet(indexText,PN_OFFLINE_DIGESTS['styles.css']))throw Error('Mixed offline stylesheet and index');
   let app=await request(appURL);
   const checkApp=async r=>{
    if(!r.ok)return false;
    const bytes=await r.clone().arrayBuffer();
    const markerPresent=new TextDecoder().decode(bytes).includes('const PN_OFFLINE_ID="'+PN_OFFLINE_ID+'";');
    return markerPresent&&(releaseHash==='27.3.5'||(await pnOfflineHash(bytes)).startsWith(releaseHash));
   };
   if(!await checkApp(app)){app=await request(appURL,{cache:'reload'});if(!await checkApp(app))throw Error('Mixed offline app and index');}
   await Promise.all(Object.entries(PN_OFFLINE_DIGESTS).map(async([name,hash])=>{
    const url=new URL(name,scope);
    await cache.put(url,await fetchChecked(url,hash));
   }));
   await cache.put(appURL,app);
   await cache.put(scope,index.clone());await cache.put(indexUrl,index);
   await cache.put(marker,new Response(appURL.href));
  }catch(e){await storage.delete(cacheName);throw e;}
 }
 async function activate(){
  const cache=await storage.open(cacheName);
  if(!await cache.match(marker))throw Error('Offline shell not complete');
  await Promise.all((await storage.keys()).filter(name=>name.startsWith('pn-weekly-shell-')&&name!==cacheName).map(name=>storage.delete(name)));
  await worker.clients.claim();
 }
 async function fetchScoped(event,url){
  const cache=await storage.open(cacheName);
  const isApp=url.pathname===new URL('app.js',scope).pathname,relative=url.pathname.slice(scope.pathname.length), navigation=event.request.mode==='navigate'&&(!relative.includes('.')||relative==='index.html'||relative==='404.html');
  const exact=await cache.match(event.request), coherent=await (navigation?router.navigate(event):router.pinnedAsset(event,url,relative)).catch(()=>navigation?null:router.browserFailure());if(coherent)return coherent;
  if(navigation)return (await cache.match(marker)&&await cache.match(indexUrl))||router.browserFailure();
  if(isApp||Object.hasOwn(PN_OFFLINE_DIGESTS,relative)){
   // A verified shell member may be lost to cache eviction. Never substitute
   // mutable deployed bytes for that member; explicit refresh can recover it.
   if(!await cache.match(marker))return router.browserFailure();
   return (isApp?exact:exact||await cache.match(new URL(relative,scope)))||router.browserFailure();
  }
  const fallback=()=>cache.match(indexUrl);
  try{
   const response=await request(event.request);
   if(event.request.mode==='navigate'&&response.ok){
    const active=await cache.match(marker);
    let next;try{next=offlineAppURL(await response.clone().text(),scope).href;}catch{return response;}
    if(active&&next!==await active.text())return (await fallback())||response;
   }
   if(response.ok&&['document','script','style','font','image','manifest'].includes(event.request.destination)){
    event.waitUntil(cache.put(event.request,response.clone()).catch(()=>{}));
   }
   return response;
  }catch(e){
   if(event.request.mode==='navigate')return (await fallback())||(await cache.match(scope))||Promise.reject(e);
   return exact||await cache.match(event.request,{ignoreSearch:true})||Promise.reject(e);
  }
 }
 worker.addEventListener('install',event=>event.waitUntil(install())); // Native waiting keeps active older tabs intact.
 worker.addEventListener('activate',event=>event.waitUntil(activate()));
 worker.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method==='GET'&&url.origin===scope.origin&&url.pathname.startsWith(scope.pathname))
   event.respondWith(fetchScoped(event,url));
 });
}
// Shared table surface; owner-specific actions and write flows remain in their own modules.
export function findTableManagementHeading(table){
 const row=table.tHead?.rows[0];
 return row&&[...row.cells].find(cell=>cell.colSpan===1&&/^(จัดการ|ดำเนินการ)$/.test(cell.textContent.trim()));
}

export function alignTableManagementColumn(table,heading=findTableManagementHeading(table)){
 if(!heading||table.tHead?.rows.length!==1||!table.tBodies[0])return false;
 const index=heading.cellIndex,count=heading.parentElement.cells.length;
 for(const row of [heading.parentElement,...table.tBodies[0].rows]){
  if(row.cells.length!==count||[...row.cells].some(cell=>cell.colSpan!==1))continue;
  const cell=row.cells[index];
  cell.classList.add('management-column');
  if(cell!==row.lastElementChild)row.append(cell);
 }
 return true;
}

// Tables without a bulk model still disclose their existing row actions consistently.
export function mountStandaloneTableManagement(root){
 for(const table of root?.querySelectorAll('table')||[]){
  if(table.dataset.selectionKey||table.hasAttribute('data-standalone-management'))continue;
  const owner=table.dataset.tableOwner;
  const editableContractTable=table.closest('#modal-content')&&table.matches('.segment-edit-table,.personnel-edit-table,[data-contract-child-managed],[data-contract-dossier-personnel]');
  if(!editableContractTable&&!['pending','highways-import-batches'].includes(owner))continue;
  if(table.closest('.report-preview,.print-report,.p301-paper,.history-paper'))continue;
  const heading=findTableManagementHeading(table);
  if(!alignTableManagementColumn(table,heading))continue;
  heading.textContent='จัดการ';
  table.dataset.standaloneManagement='';
  const scroll=table.closest('.table-scroll')||table;
  let bar=scroll.previousElementSibling;
  if(!bar?.classList.contains('table-density')){
   bar=document.createElement('div');bar.className='table-density';scroll.before(bar);
  }
  bar.classList.add('pn-standalone-table-controls');
  const button=document.createElement('button');
  button.type='button';button.className='btn pn-management-action';button.dataset.selectionMode='';
  const paint=active=>{
   table.classList.toggle('standalone-management-open',active);
   button.setAttribute('aria-expanded',String(active));
   button.innerHTML=miniIcon(active?'close':'edit')+'<span data-management-label>'+(active?'ยกเลิกการเลือก':'จัดการ')+'</span>';
  };
  button.onclick=()=>paint(!table.classList.contains('standalone-management-open'));
  bar.append(button);paint(false);
 }
}
// ==================== 10. MASTER CSV / STABLE SIX-DIGIT CODES ====================
export const masterLabels={contractors:'ผู้รับจ้าง',supervisors:'บุคลากร',workTypes:'ประเภทงาน',workNames:'ชื่องาน',workCodes:'รหัสงาน',budgetAccounts:'บัญชีงบประมาณ',years:'ปีงบประมาณ'};
export const masterPrefixes={contractors:'C',supervisors:'S',workTypes:'T',workNames:'J',workCodes:'W',budgetAccounts:'B',years:'Y'};
export function assignMasterCodes(s){s.masterSequences||={};s.yearCodes||={};for(const [key,prefix]of Object.entries(masterPrefixes)){const items=key==='years'?(s.years||[]).map(y=>({id:String(y),code:s.yearCodes[y]})):(s[key]||[]);const re=new RegExp('^'+prefix+'(\\d{6})$');let seq=s.masterSequences[key]||0;const used=new Set();for(const item of items){const m=re.exec(item.code||'');if(m){const n=+m[1];if(n>seq)seq=n;used.add(item.code);}}for(const item of items){if(!re.test(item.code||'')){do{seq++;if(seq>999999)throw Error('รหัสข้อมูลเต็มในประเภท '+masterLabels[key]);item.code=prefix+String(seq).padStart(6,'0');}while(used.has(item.code));used.add(item.code);}if(key==='years')s.yearCodes[item.id]=item.code;}s.masterSequences[key]=seq;}return s;}
export function parseCSVTable(text){
 const rows=[];let row=[],cell='',quoted=false,closed=false;const data=String(text).replace(/^\ufeff/,'');
 const finish=()=>{row.push(cell);cell='';closed=false;};
 for(let i=0;i<data.length;i++){const c=data[i];if(quoted){if(c==='"'){if(data[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'){if((cell!==''&&!/^\s+$/.test(cell))||closed)throw Error('CSV มีเครื่องหมายคำพูดผิดตำแหน่ง');cell='';quoted=true;}
  else if(c===','||c==='\n'||c==='\r'){finish();if(c!==','){if(c==='\r'&&data[i+1]==='\n')i++;if(row.some(x=>x.trim()!==''))rows.push(row);row=[];}}
  else if(closed){if(!/\s/.test(c))throw Error('CSV มีข้อความหลังเครื่องหมายคำพูดปิด');}
  else cell+=c;
 }
 if(quoted)throw Error('CSV ปิดเครื่องหมายคำพูดไม่ครบ');if(cell||row.length||closed){finish();if(row.some(x=>x.trim()!==''))rows.push(row);}
 if(rows.length&&rows.some(r=>r.length!==rows[0].length))throw Error('CSV มีจำนวนคอลัมน์ไม่ตรงหัวตาราง');return rows;
}
export function csvPreviewContext(s){return Object.fromEntries(Object.keys(masterLabels).filter(k=>k!=='years').map(k=>[k,new Map((s[k]||[]).map(x=>[x.id,x]))]));}
export function csvPreviewChanges(s,key,item,context,human=null){key=item.masterKey||key;
 if(item.errors.length||item.fileDuplicate)return [];
 if(key==='registry'){
  const old=s.contractRegistry.find(x=>x.id===item.duplicateId),small={contractRegistry:old?[old]:[],projects:[],reports:[],contractors:s.contractors||[]};
  const result=applyRegistryImport(small,[item],{[item.index]:'overwrite'},human);return importChanges(old||{},result.state.contractRegistry[0]||{}).filter(c=>!['id','year','funding'].includes(c.path)&&!c.path.startsWith('dataChange'));
 }
 const record=key==='years'?null:(context?.[key]?context[key].get(item.matchId):(s[key]||[]).find(x=>x.id===item.matchId)),old=record?{...record}:key==='years'?{year:s.years.find(y=>String(y)===item.matchId)}:{},now={...old};
 if(key==='years'){now.year=+item.name;return importChanges(old,now);}
 now.name=item.name;if(item.hasPositionColumn){old.position||='';now.position=item.position;}if(item.hasAliasesColumn){old.aliases||=[];now.aliases=item.aliases;}if(item.hasNameReviewColumn){old.needsNameReview=!!old.needsNameReview;now.needsNameReview=item.needsNameReview;}if(key==='supervisors'&&item.personRoles)now.personRoles=item.personRoles;if(item.code)now.code=item.code;delete old.archived;delete now.archived;
 if(key==='contractors'){if(item.hasAddressColumn){old.address||='';now.address=item.address;}if(item.hasPhoneColumn){old.phone||='';now.phone=item.phone;}}
 if(key==='workNames'){if(item.hasTypeColumn){old.typeId||='';now.typeId=s.workTypes.find(x=>x.name===item.typeName)?.id||'';}if(item.hasCodeColumn){old.codeIds=(record?.codeIds||[]).map(id=>s.workCodes.find(c=>c.id===id)?.name||id);now.codeIds=item.codes;}}
 return importChanges(old,now).filter(c=>c.path!=='id');
}
export function csvChangeHTML(changes,s){const hidden=new Set(['id','workspaceId','projectId','contractorId','supervisorId','workNameId','workCodeId','budgetAccountId','contractorNeedsReview','reviewedAt','personnelImported']);changes=changes.filter(c=>{const parts=c.path.split(' / ');return !hidden.has(parts.at(-1))&&!parts.includes('dataChange');});const names=s?Object.fromEntries(['contractors','supervisors','workTypes','workNames','workCodes','budgetAccounts'].flatMap(k=>(s[k]||[]).map(r=>[r.id,r.name]))):{};const value=(x,c)=>{if(x==null||x==='')return 'ไม่มีค่า';const key=c.path.split(' / ').at(-1);if(x&&typeof x==='object'&&!Array.isArray(x)&&x.entries&&x.id)return esc('รายงาน '+(x.title||x.id)+' · '+Object.keys(x.entries).length+' งาน · เก็บรายละเอียดครบในไฟล์ประวัติ');if(Array.isArray(x)&&/Ids$/.test(key))return esc(x.map(v=>names[v]||'รายการอ้างอิงจากไฟล์').join(' / ')||'ไม่มีรายการ');if(Array.isArray(x)&&key==='personRoles')return esc(x.map(v=>v==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' / '));if(Array.isArray(x)&&key==='segments')return esc(x.map((v,i)=>`${i+1}. ทาง ${v.routeNumber||'–'} ตอน ${v.controlSection||'–'} ${v.sectionName||''} กม.${v.kmStart||'–'} ถึง ${v.kmEnd||'–'} ${v.direction||''}`).join('\n')||'ไม่มีช่วงทาง');if(typeof x==='string'&&/Id$/.test(c.path.split(' / ').at(-1)))return esc(names[x]||'รายการอ้างอิงใหม่จากไฟล์');return esc(typeof x==='object'?JSON.stringify(x):/^\d{4}-\d{2}-\d{2}$/.test(String(x))?fmt(x):String(x));};return changes.length?`<details class="csv-diff"><summary>เปลี่ยน ${changes.length} ช่อง · ดูค่าเดิม / ค่าใหม่</summary><dl>${changes.map(c=>`<div><dt>${esc(importFieldLabels[c.path.split(' / ').at(-1)]||c.path.split(' / ').at(-1))}</dt><dd><span>เดิม: ${value(c.before,c)}</span><strong>ใหม่: ${value(c.after,c)}</strong></dd></div>`).join('')}</dl></details>`:'<span class="csv-unchanged">ข้อมูลตรงกัน · ไม่เขียนทับ</span>';}

export function masterCSV(s,key){
 assignMasterCodes(s);const names={contractors:'ชื่อผู้รับจ้าง',supervisors:'ชื่อบุคลากร',workTypes:'ประเภทงาน',budgetAccounts:'บัญชีงบประมาณ',workNames:'ชื่องาน',workCodes:'รหัสงาน',years:'ปีงบประมาณ'};
 const head=key==='years'?['ปีงบประมาณ']:['รหัส',names[key],...(key==='contractors'?['ที่อยู่','เบอร์โทรศัพท์','ชื่อเรียกอื่น JSON','รอตรวจชื่อ']:key==='workNames'?['รหัสงาน','ประเภทงาน']:key==='supervisors'?['บทบาท','ตำแหน่ง']:[])];
 const rows=key==='years'?s.years.map(y=>[y]):s[key].map(x=>[x.code,x.name,...(key==='contractors'?[x.address||'',x.phone||'',JSON.stringify(x.aliases||[]),x.needsNameReview?'ใช่':'']:key==='workNames'?[(x.codeIds||[]).map(id=>s.workCodes.find(c=>c.id===id)?.name||'').filter(Boolean).join(' | '),s.workTypes.find(t=>t.id===x.typeId)?.name||'']:key==='supervisors'?[(x.personRoles||[]).map(role=>role==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' | '),x.position||'']:[])]);
 if(key==='workNames')for(const c of s.workCodes.filter(c=>!s.workNames.some(w=>w.codeIds?.includes(c.id))))rows.push([c.code,'',c.name,'']);
 const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';return '\ufeff'+[head,...rows].map(r=>r.map(q).join(',')).join('\r\n');
}
export function previewMasterCSV(s,key,text){
 const table=parseCSVTable(text);if(table.length<2)throw Error('CSV ไม่มีข้อมูล');const head=table[0].map(x=>x.replace(/^\ufeff/,'').trim()),aliases={contractors:'ชื่อผู้รับจ้าง',supervisors:'ชื่อบุคลากร',workTypes:'ประเภทงาน',budgetAccounts:'บัญชีงบประมาณ',workNames:'ชื่องาน',workCodes:'รหัสงาน',years:'ปีงบประมาณ'};
 const nameIndex=key==='supervisors'?head.findIndex(h=>['ชื่อบุคลากร','ชื่อผู้ควบคุมงาน','ชื่อคณะกรรมการ','ชื่อ'].includes(h)):head.indexOf(aliases[key]),addressIndex=head.indexOf('ที่อยู่'),phoneIndex=head.indexOf('เบอร์โทรศัพท์');const normalizedHead=head.map((h,i)=>i===nameIndex?'ชื่อ':h).map(h=>h==='เก็บเข้าคลัง'?'legacy_ignored_archive':h);
 const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"',normalized=[normalizedHead,...table.slice(1)].map(r=>r.map(q).join(',')).join('\r\n');
 const preview=previewMasterCSVLegacy(s,key,normalized),claimed=new Map();if(key==='workNames'&&nameIndex>=0){const codeIndex=head.indexOf('รหัสงาน'),identityIndex=head.indexOf('รหัส');for(let i=0;i<preview.length;i++){const row=table[i+1];if(!String(row[nameIndex]||'').trim()&&String(row[codeIndex]||'').trim()){const lone=previewMasterCSVLegacy(s,'workCodes',[['รหัส','ชื่อ'],[row[identityIndex]||'',row[codeIndex]]].map(r=>r.map(q).join(',')).join('\r\n'))[0];lone.index=i;lone.masterKey='workCodes';if(!lone.matchId)lone.errors.push('รหัสงานใหม่ต้องระบุชื่องานด้วย');preview[i]=lone;}}}
 for(const item of preview){const row=table[item.index+1];if(key==='supervisors'&&head.includes('ตำแหน่ง')){item.hasPositionColumn=true;item.position=String(row[head.indexOf('ตำแหน่ง')]||'').trim();}if(key==='contractors'&&head.includes('ชื่อเรียกอื่น JSON')){item.hasAliasesColumn=true;try{item.aliases=JSON.parse(row[head.indexOf('ชื่อเรียกอื่น JSON')]||'[]');if(!Array.isArray(item.aliases)||item.aliases.some(x=>typeof x!=='string'))throw Error();}catch{item.errors.push('ชื่อเรียกอื่น JSON ไม่ถูกต้อง');}}if(key==='contractors'&&head.includes('รอตรวจชื่อ')){item.hasNameReviewColumn=true;item.needsNameReview=row[head.indexOf('รอตรวจชื่อ')]==='ใช่';}if(key==='supervisors'&&head.includes('บทบาท')){const value=String(row[head.indexOf('บทบาท')]||'').trim();if(value){item.personRoles=[...new Set(value.split('|').map(x=>x.trim()).map(x=>x==='คณะกรรมการตรวจรับพัสดุ'?'inspection':x==='ผู้ควบคุมงาน'?'supervision':x))];if(item.personRoles.some(x=>!['inspection','supervision'].includes(x)))item.errors.push('บทบาทบุคลากรไม่ถูกต้อง');}}if(key==='contractors'){item.hasAddressColumn=addressIndex>=0;item.hasPhoneColumn=phoneIndex>=0;item.address=String(row[addressIndex]||'').trim();item.phone=String(row[phoneIndex]||'').trim();if(item.address.length>2000)item.errors.push('ที่อยู่ยาวเกิน 2000 ตัวอักษร');if(item.phone.length>80)item.errors.push('เบอร์โทรศัพท์ยาวเกิน 80 ตัวอักษร');}
 if(key==='workNames'&&!item.masterKey){if(!item.matchId&&!item.codes.length)item.errors.push('รายการใหม่ต้องระบุรหัสงาน');for(const code of item.codes){const codeId=s.workCodes.find(c=>c.name===code)?.id,owner=s.workNames.find(w=>w.id!==item.matchId&&w.codeIds?.includes(codeId));if((owner||claimed.has(code)&&claimed.get(code)!==item.index)&&!s.workNames.find(w=>w.id===item.matchId)?.codeIds?.includes(codeId))item.errors.push('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');claimed.set(code,item.index);}}
 }return preview;
}

export function legacyMasterCSV(s,key){assignMasterCodes(s);const items=key==='years'?s.years.map(y=>({id:String(y),code:s.yearCodes[y],name:String(y)})):s[key];const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';return '\ufeff'+[['ID','workspace_id','รหัส','ชื่อ','ประเภทงาน','รหัสงาน','เก็บเข้าคลัง'],...items.map(x=>[x.id,CSV_WORKSPACE_ID,x.code,x.name,s.workTypes?.find(t=>t.id===x.typeId)?.name||'',(x.codeIds||[]).map(id=>s.workCodes?.find(c=>c.id===id)?.name||'').filter(Boolean).join(' | '),x.archived?'1':'0'])].map(row=>row.map(q).join(',')).join('\r\n');}
export function previewMasterCSVLegacy(s,key,text){assignMasterCodes(s);const table=parseCSVTable(text);if(table.length<2)throw Error('CSV ไม่มีข้อมูล');const head=table.shift().map(x=>x.replace(/^\ufeff/,'').trim());if(new Set(head).size!==head.length)throw Error('CSV มีชื่อคอลัมน์ซ้ำ');const nameAt=['ชื่อ','ชื่อกิจการ','name','รายการ','ปี','ปี พ.ศ.',masterLabels[key]].map(h=>head.indexOf(h)).find(i=>i>=0)??-1;if(nameAt<0)throw Error('ต้องมีหัวคอลัมน์ ชื่อ หรือ ชื่อกิจการ');const idx=k=>head.indexOf(k),items=key==='years'?s.years.map(y=>({id:String(y),name:String(y),code:s.yearCodes[y]})):s[key];const normalizedName=x=>x.toLowerCase().replace(/\s+/g,' '),byName=new Map(items.map(x=>[normalizedName(x.name),x])),byCode=new Map(items.filter(x=>x.code).map(x=>[x.code,x])),byId=new Map(items.map(x=>[String(x.id),x]));const seen=new Set(),seenIds=new Set(),seenCodes=new Set(),seenMatches=new Set(),codeRe=new RegExp('^'+masterPrefixes[key]+'\\d{6}$');return table.map((row,i)=>{const id=String(row[idx('ID')]||row[idx('id')]||'').trim(),workspaceId=String(row[idx('workspace_id')]||'').trim(),name=String(row[nameAt]||'').trim(),code=String(row[idx('รหัส')]||'').trim().toUpperCase(),typeName=String(row[idx('ประเภทงาน')]||'').trim(),codes=String(row[idx('รหัสงาน')]||'').split('|').map(x=>x.trim()).filter(Boolean),archRaw=idx('เก็บเข้าคลัง')>=0?String(row[idx('เก็บเข้าคลัง')]??'').trim().toLowerCase():'',errors=[];if(workspaceId&&workspaceId!==CSV_WORKSPACE_ID)errors.push('workspace_id ไม่ตรงกับพื้นที่ข้อมูลนี้');if(id&&!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(id))errors.push('รูปแบบ ID ไม่ถูกต้อง');if(id&&seenIds.has(id))errors.push('ID ซ้ำภายในไฟล์');if(id)seenIds.add(id);if(key==='years'&&id&&id!==name)errors.push('ปีเป็นคีย์หลัก กรุณาเพิ่มปีใหม่แทนการเปลี่ยน ID');if(code&&!codeRe.test(code))errors.push('รูปแบบรหัสไม่ถูกต้อง');if(code&&seenCodes.has(code))errors.push('รหัสซ้ำภายในไฟล์');if(code)seenCodes.add(code);if(!name||name.length>300)errors.push('ชื่อว่างหรือยาวเกิน 300 ตัวอักษร');if(idx('เก็บเข้าคลัง')>=0&&!['','0','1','true','false','ใช่','ไม่ใช่','เก็บเข้าคลัง','ปกติ'].includes(archRaw))errors.push('ค่าเก็บเข้าคลังต้องเป็น 0 หรือ 1');if(key==='years'&&(!/^\d{4}$/.test(name)||+name<2500||+name>2700))errors.push('ปีต้องเป็น พ.ศ.2500–2700');if(key==='workNames'&&typeName&&!s.workTypes.some(x=>x.name===typeName))errors.push('ยังไม่มีประเภทงาน '+typeName);if(key==='workNames'&&codes.length>1)errors.push('ชื่องานหนึ่งรายการใช้รหัสงานได้หนึ่งรหัส');const normalized=name.toLowerCase().replace(/\s+/g,' '),nameMatch=byName.get(normalized),codeMatch=code?byCode.get(code):null,idMatch=id?byId.get(id):null,match=id?idMatch:codeMatch||nameMatch,fileDuplicate=seen.has(normalized)||(!!match&&seenMatches.has(match.id));seen.add(normalized);if(match)seenMatches.add(match.id);if(match&&code&&match.code&&match.code!==code)errors.push('รหัสรายการเดิมแก้ไขไม่ได้ กรุณาคงรหัสเดิมไว้');if(nameMatch&&codeMatch&&nameMatch.id!==codeMatch.id)errors.push('ชื่อและรหัสอ้างอิงคนละรายการ');if(id&&[nameMatch,codeMatch].some(x=>x&&String(x.id)!==id))errors.push('ID และชื่อหรือรหัสอ้างอิงคนละรายการ');return{index:i,id,name,code,typeName,codes,hasTypeColumn:idx('ประเภทงาน')>=0,hasCodeColumn:idx('รหัสงาน')>=0,hasArchiveColumn:idx('เก็บเข้าคลัง')>=0,archived:['1','true','ใช่','เก็บเข้าคลัง'].includes(archRaw),matchId:match?.id,fileDuplicate,errors};});}
export function applyMasterCSV(s,key,preview,choices={}){let added=0,updated=0,skipped=0,unchanged=0;s.yearCodes||={};const norm=x=>x.toLowerCase().replace(/\s+/g,' '),byId=new Map((s[key]||[]).filter(x=>x?.id).map(x=>[x.id,x])),byName=new Map((s[key]||[]).filter(x=>x?.name).map(x=>[norm(x.name),x]));for(const item of preview){if(item.masterKey&&item.masterKey!==key){const result=applyMasterCSV(s,item.masterKey,[item],choices);added+=result.added;updated+=result.updated;skipped+=result.skipped;unchanged+=result.unchanged;continue;}const choice=choices[item.index]||((item.errors.length||item.matchId||item.fileDuplicate)?'skip':'add');if(choice==='skip'){skipped++;continue;}if(item.errors.length)throw Error(item.errors.join(', '));if(key==='years'){const y=+item.name;if(s.years.includes(y)){if(choice!=='overwrite'){skipped++;continue;}if(!item.code||s.yearCodes[item.name]===item.code){unchanged++;continue;}if(item.code&&!Object.entries(s.yearCodes).some(([k,c])=>c===item.code&&+k!==y))s.yearCodes[item.name]=item.code;updated++;continue;}s.years.push(y);s.settings||={};s.settings.yearChanges||={};s.settings.yearChanges[y]={kind:'new',at:new Date().toISOString(),source:'นำเข้า CSV ปีงบประมาณ',changes:[{path:'year',before:null,after:y,kind:'added'}]};if(item.code&&!Object.values(s.yearCodes).includes(item.code))s.yearCodes[item.name]=item.code;s.years.sort();added++;continue;}let record=byId.get(item.matchId)||byName.get(norm(item.name));if(record&&choice!=='overwrite'){skipped++;continue;}const recordBefore=record?clone(record):null;if(!record){record={id:item.id||key.toUpperCase()+'-'+uid(),name:item.name,archived:false};if(item.code)record.code=item.code;s[key].push(record);added++;}else{if(byName.has(norm(item.name))&&byName.get(norm(item.name)).id!==record.id)throw Error('ชื่อซ้ำกับรายการอื่น');if(item.code)record.code=item.code;updated++;}byName.delete(norm(record.name));record.name=item.name;if(item.hasPositionColumn&&(item.position||Object.hasOwn(record,'position')))record.position=item.position;if(item.hasAliasesColumn&&(item.aliases.length||Object.hasOwn(record,'aliases')))record.aliases=item.aliases;if(item.hasNameReviewColumn&&(item.needsNameReview||Object.hasOwn(record,'needsNameReview')))record.needsNameReview=item.needsNameReview;if(key==='supervisors'&&item.personRoles)record.personRoles=item.personRoles;if(key==='contractors'){if(item.hasAddressColumn)record.address=item.address;if(item.hasPhoneColumn)record.phone=item.phone;}byName.set(norm(item.name),record);byId.set(record.id,record);delete record.archived;if(key==='workNames'){if(item.hasTypeColumn)record.typeId=s.workTypes.find(x=>x.name===item.typeName)?.id||'';record.typeId||='';if(item.hasCodeColumn)record.codeIds=[...new Set(item.codes.map(name=>{let c=s.workCodes.find(x=>x.name===name);if(!c){c={id:'WORKCODES-'+uid(),name};s.workCodes.push(c);}if(s.workNames.some(w=>w.id!==record.id&&w.codeIds?.includes(c.id))&&!recordBefore?.codeIds?.includes(c.id))throw Error('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');return c.id;}))];record.codeIds||=[];}if(recordBefore&&!importChanges({...recordBefore,archived:false,...(key==='contractors'?{address:recordBefore.address||'',phone:recordBefore.phone||''}:{}),...(key==='workNames'?{typeId:recordBefore.typeId||'',codeIds:recordBefore.codeIds||[]}: {})},{...record,archived:false,...(key==='contractors'?{address:record.address||'',phone:record.phone||''}:{}),...(key==='workNames'?{typeId:record.typeId||'',codeIds:record.codeIds||[]}: {})}).length){for(const k of Object.keys(record))delete record[k];Object.assign(record,recordBefore);delete record.archived;updated--;unchanged++;continue;}delete record.reviewedAt;record.dataChange={kind:recordBefore?'updated':'new',at:new Date().toISOString(),source:'นำเข้า CSV ข้อมูลพื้นฐาน',changes:importChanges(recordBefore||{},record).filter(c=>!c.path.startsWith('dataChange'))};updateMasterReferences(s,key,record);}
assignMasterCodes(s);return{added,updated,skipped,unchanged};}
export function updateMasterReferences(s,key,item){if(key!=='contractors'&&key!=='supervisors')return;for(const p of s.projects||[]){if(key==='contractors'&&p.contractorId===item.id)p.contractor=item.name;if(key==='supervisors'&&p.supervisorId===item.id)p.supervisor=item.name;}for(const r of s.contractRegistry||[]){if(key==='contractors'&&r.contractorId===item.id)r.contractorNeedsReview=!!item.needsNameReview;if(key==='supervisors'&&r.supervisorId===item.id)r.supervisor=item.name;}}
export function changeDraftWeek(s,id,range){const r=s.reports.find(x=>x.id===id);if(!r||r.locked)throw Error('แก้ช่วงวันที่ได้เฉพาะรายงานฉบับร่าง');if(s.reports.some(x=>x.id!==id&&x.end&&x.end>r.end&&(x.funding||'DOH')===(r.funding||'DOH')&&x.year===r.year))throw Error('มีสัปดาห์ถัดไปแล้ว กรุณาแก้เฉพาะฉบับร่างล่าสุด');if(days(range.end,range.start)!==6||new Date(range.end+'T00:00:00Z').getUTCDay()!==1)throw Error('ช่วงรายงานต้องเป็นอังคาร–จันทร์ครบ7วัน');if(s.reports.some(x=>x.id!==id&&x.start===range.start&&x.year===r.year&&(x.funding||'DOH')===(r.funding||'DOH')))throw Error('มีสัปดาห์ที่ใช้ช่วงวันที่นี้แล้ว');const otherEnds=s.reports.filter(x=>x.id!==id&&x.end&&(x.funding||'DOH')===(r.funding||'DOH')&&(x.year===r.year||(!x.year&&Object.keys(x.entries||{}).some(pid=>s.projects.some(p=>p.id===pid&&p.year===r.year))))).map(x=>x.end);if(otherEnds.some(end=>end>=range.start))throw Error('ช่วงใหม่ต้องอยู่หลังรายงานก่อนหน้าของกลุ่มงบและปีนี้');for(const [pid,e]of Object.entries(r.entries)){const prev=s.reports.filter(x=>x.id!==id&&x.end&&x.end<range.start&&x.entries[pid]).sort((a,b)=>b.end.localeCompare(a.end))[0]?.entries[pid];e.weekly=+(Number(e.actual)-Number(prev?.actual||0)).toFixed(2);validateEntry(e,prev||{actual:0});e.confirmed=false;}Object.assign(r,range,{reference:range.end,modifiedAt:new Date().toISOString()});return r;}


// Maintained flatpickr 4.6.13, MIT; bundled locally to preserve offline shell.
const datePickerFactory=(()=>{if(typeof document==='undefined')return null;const module={exports:{}},exports=module.exports;/* flatpickr v4.6.13,, @license MIT */
!function(e,n){"object"==typeof exports&&"undefined"!=typeof module?module.exports=n():"function"==typeof define&&define.amd?define(n):(e="undefined"!=typeof globalThis?globalThis:e||self).flatpickr=n()}(this,(function(){"use strict";var e=function(){return(e=Object.assign||function(e){for(var n,t=1,a=arguments.length;t<a;t++)for(var i in n=arguments[t])Object.prototype.hasOwnProperty.call(n,i)&&(e[i]=n[i]);return e}).apply(this,arguments)};function n(){for(var e=0,n=0,t=arguments.length;n<t;n++)e+=arguments[n].length;var a=Array(e),i=0;for(n=0;n<t;n++)for(var o=arguments[n],r=0,l=o.length;r<l;r++,i++)a[i]=o[r];return a}var t=["onChange","onClose","onDayCreate","onDestroy","onKeyDown","onMonthChange","onOpen","onParseConfig","onReady","onValueUpdate","onYearChange","onPreCalendarPosition"],a={_disable:[],allowInput:!1,allowInvalidPreload:!1,altFormat:"F j, Y",altInput:!1,altInputClass:"form-control input",animate:"object"==typeof window&&-1===window.navigator.userAgent.indexOf("MSIE"),ariaDateFormat:"F j, Y",autoFillDefaultTime:!0,clickOpens:!0,closeOnSelect:!0,conjunction:", ",dateFormat:"Y-m-d",defaultHour:12,defaultMinute:0,defaultSeconds:0,disable:[],disableMobile:!1,enableSeconds:!1,enableTime:!1,errorHandler:function(e){return"undefined"!=typeof console&&console.warn(e)},getWeek:function(e){var n=new Date(e.getTime());n.setHours(0,0,0,0),n.setDate(n.getDate()+3-(n.getDay()+6)%7);var t=new Date(n.getFullYear(),0,4);return 1+Math.round(((n.getTime()-t.getTime())/864e5-3+(t.getDay()+6)%7)/7)},hourIncrement:1,ignoredFocusElements:[],inline:!1,locale:"default",minuteIncrement:5,mode:"single",monthSelectorType:"dropdown",nextArrow:"<svg version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' viewBox='0 0 17 17'><g></g><path d='M13.207 8.472l-7.854 7.854-0.707-0.707 7.146-7.146-7.146-7.148 0.707-0.707 7.854 7.854z' /></svg>",noCalendar:!1,now:new Date,onChange:[],onClose:[],onDayCreate:[],onDestroy:[],onKeyDown:[],onMonthChange:[],onOpen:[],onParseConfig:[],onReady:[],onValueUpdate:[],onYearChange:[],onPreCalendarPosition:[],plugins:[],position:"auto",positionElement:void 0,prevArrow:"<svg version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' viewBox='0 0 17 17'><g></g><path d='M5.207 8.471l7.146 7.147-0.707 0.707-7.853-7.854 7.854-7.853 0.707 0.707-7.147 7.146z' /></svg>",shorthandCurrentMonth:!1,showMonths:1,static:!1,time_24hr:!1,weekNumbers:!1,wrap:!1},i={weekdays:{shorthand:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],longhand:["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]},months:{shorthand:["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],longhand:["January","February","March","April","May","June","July","August","September","October","November","December"]},daysInMonth:[31,28,31,30,31,30,31,31,30,31,30,31],firstDayOfWeek:0,ordinal:function(e){var n=e%100;if(n>3&&n<21)return"th";switch(n%10){case 1:return"st";case 2:return"nd";case 3:return"rd";default:return"th"}},rangeSeparator:" to ",weekAbbreviation:"Wk",scrollTitle:"Scroll to increment",toggleTitle:"Click to toggle",amPM:["AM","PM"],yearAriaLabel:"Year",monthAriaLabel:"Month",hourAriaLabel:"Hour",minuteAriaLabel:"Minute",time_24hr:!1},o=function(e,n){return void 0===n&&(n=2),("000"+e).slice(-1*n)},r=function(e){return!0===e?1:0};function l(e,n){var t;return function(){var a=this,i=arguments;clearTimeout(t),t=setTimeout((function(){return e.apply(a,i)}),n)}}var c=function(e){return e instanceof Array?e:[e]};function s(e,n,t){if(!0===t)return e.classList.add(n);e.classList.remove(n)}function d(e,n,t){var a=window.document.createElement(e);return n=n||"",t=t||"",a.className=n,void 0!==t&&(a.textContent=t),a}function u(e){for(;e.firstChild;)e.removeChild(e.firstChild)}function f(e,n){return n(e)?e:e.parentNode?f(e.parentNode,n):void 0}function m(e,n){var t=d("div","numInputWrapper"),a=d("input","numInput "+e),i=d("span","arrowUp"),o=d("span","arrowDown");if(-1===navigator.userAgent.indexOf("MSIE 9.0")?a.type="number":(a.type="text",a.pattern="\\d*"),void 0!==n)for(var r in n)a.setAttribute(r,n[r]);return t.appendChild(a),t.appendChild(i),t.appendChild(o),t}function g(e){try{return"function"==typeof e.composedPath?e.composedPath()[0]:e.target}catch(n){return e.target}}var p=function(){},h=function(e,n,t){return t.months[n?"shorthand":"longhand"][e]},v={D:p,F:function(e,n,t){e.setMonth(t.months.longhand.indexOf(n))},G:function(e,n){e.setHours((e.getHours()>=12?12:0)+parseFloat(n))},H:function(e,n){e.setHours(parseFloat(n))},J:function(e,n){e.setDate(parseFloat(n))},K:function(e,n,t){e.setHours(e.getHours()%12+12*r(new RegExp(t.amPM[1],"i").test(n)))},M:function(e,n,t){e.setMonth(t.months.shorthand.indexOf(n))},S:function(e,n){e.setSeconds(parseFloat(n))},U:function(e,n){return new Date(1e3*parseFloat(n))},W:function(e,n,t){var a=parseInt(n),i=new Date(e.getFullYear(),0,2+7*(a-1),0,0,0,0);return i.setDate(i.getDate()-i.getDay()+t.firstDayOfWeek),i},Y:function(e,n){e.setFullYear(parseFloat(n))},Z:function(e,n){return new Date(n)},d:function(e,n){e.setDate(parseFloat(n))},h:function(e,n){e.setHours((e.getHours()>=12?12:0)+parseFloat(n))},i:function(e,n){e.setMinutes(parseFloat(n))},j:function(e,n){e.setDate(parseFloat(n))},l:p,m:function(e,n){e.setMonth(parseFloat(n)-1)},n:function(e,n){e.setMonth(parseFloat(n)-1)},s:function(e,n){e.setSeconds(parseFloat(n))},u:function(e,n){return new Date(parseFloat(n))},w:p,y:function(e,n){e.setFullYear(2e3+parseFloat(n))}},D={D:"",F:"",G:"(\\d\\d|\\d)",H:"(\\d\\d|\\d)",J:"(\\d\\d|\\d)\\w+",K:"",M:"",S:"(\\d\\d|\\d)",U:"(.+)",W:"(\\d\\d|\\d)",Y:"(\\d{4})",Z:"(.+)",d:"(\\d\\d|\\d)",h:"(\\d\\d|\\d)",i:"(\\d\\d|\\d)",j:"(\\d\\d|\\d)",l:"",m:"(\\d\\d|\\d)",n:"(\\d\\d|\\d)",s:"(\\d\\d|\\d)",u:"(.+)",w:"(\\d\\d|\\d)",y:"(\\d{2})"},w={Z:function(e){return e.toISOString()},D:function(e,n,t){return n.weekdays.shorthand[w.w(e,n,t)]},F:function(e,n,t){return h(w.n(e,n,t)-1,!1,n)},G:function(e,n,t){return o(w.h(e,n,t))},H:function(e){return o(e.getHours())},J:function(e,n){return void 0!==n.ordinal?e.getDate()+n.ordinal(e.getDate()):e.getDate()},K:function(e,n){return n.amPM[r(e.getHours()>11)]},M:function(e,n){return h(e.getMonth(),!0,n)},S:function(e){return o(e.getSeconds())},U:function(e){return e.getTime()/1e3},W:function(e,n,t){return t.getWeek(e)},Y:function(e){return o(e.getFullYear(),4)},d:function(e){return o(e.getDate())},h:function(e){return e.getHours()%12?e.getHours()%12:12},i:function(e){return o(e.getMinutes())},j:function(e){return e.getDate()},l:function(e,n){return n.weekdays.longhand[e.getDay()]},m:function(e){return o(e.getMonth()+1)},n:function(e){return e.getMonth()+1},s:function(e){return e.getSeconds()},u:function(e){return e.getTime()},w:function(e){return e.getDay()},y:function(e){return String(e.getFullYear()).substring(2)}},b=function(e){var n=e.config,t=void 0===n?a:n,o=e.l10n,r=void 0===o?i:o,l=e.isMobile,c=void 0!==l&&l;return function(e,n,a){var i=a||r;return void 0===t.formatDate||c?n.split("").map((function(n,a,o){return w[n]&&"\\"!==o[a-1]?w[n](e,i,t):"\\"!==n?n:""})).join(""):t.formatDate(e,n,i)}},C=function(e){var n=e.config,t=void 0===n?a:n,o=e.l10n,r=void 0===o?i:o;return function(e,n,i,o){if(0===e||e){var l,c=o||r,s=e;if(e instanceof Date)l=new Date(e.getTime());else if("string"!=typeof e&&void 0!==e.toFixed)l=new Date(e);else if("string"==typeof e){var d=n||(t||a).dateFormat,u=String(e).trim();if("today"===u)l=new Date,i=!0;else if(t&&t.parseDate)l=t.parseDate(e,d);else if(/Z$/.test(u)||/GMT$/.test(u))l=new Date(e);else{for(var f=void 0,m=[],g=0,p=0,h="";g<d.length;g++){var w=d[g],b="\\"===w,C="\\"===d[g-1]||b;if(D[w]&&!C){h+=D[w];var M=new RegExp(h).exec(e);M&&(f=!0)&&m["Y"!==w?"push":"unshift"]({fn:v[w],val:M[++p]})}else b||(h+=".")}l=t&&t.noCalendar?new Date((new Date).setHours(0,0,0,0)):new Date((new Date).getFullYear(),0,1,0,0,0,0),m.forEach((function(e){var n=e.fn,t=e.val;return l=n(l,t,c)||l})),l=f?l:void 0}}if(l instanceof Date&&!isNaN(l.getTime()))return!0===i&&l.setHours(0,0,0,0),l;t.errorHandler(new Error("Invalid date provided: "+s))}}};function M(e,n,t){return void 0===t&&(t=!0),!1!==t?new Date(e.getTime()).setHours(0,0,0,0)-new Date(n.getTime()).setHours(0,0,0,0):e.getTime()-n.getTime()}var y=function(e,n,t){return 3600*e+60*n+t},x=864e5;function E(e){var n=e.defaultHour,t=e.defaultMinute,a=e.defaultSeconds;if(void 0!==e.minDate){var i=e.minDate.getHours(),o=e.minDate.getMinutes(),r=e.minDate.getSeconds();n<i&&(n=i),n===i&&t<o&&(t=o),n===i&&t===o&&a<r&&(a=e.minDate.getSeconds())}if(void 0!==e.maxDate){var l=e.maxDate.getHours(),c=e.maxDate.getMinutes();(n=Math.min(n,l))===l&&(t=Math.min(c,t)),n===l&&t===c&&(a=e.maxDate.getSeconds())}return{hours:n,minutes:t,seconds:a}}"function"!=typeof Object.assign&&(Object.assign=function(e){for(var n=[],t=1;t<arguments.length;t++)n[t-1]=arguments[t];if(!e)throw TypeError("Cannot convert undefined or null to object");for(var a=function(n){n&&Object.keys(n).forEach((function(t){return e[t]=n[t]}))},i=0,o=n;i<o.length;i++){var r=o[i];a(r)}return e});function k(p,v){var w={config:e(e({},a),I.defaultConfig),l10n:i};function k(){var e;return(null===(e=w.calendarContainer)||void 0===e?void 0:e.getRootNode()).activeElement||document.activeElement}function T(e){return e.bind(w)}function S(){var e=w.config;!1===e.weekNumbers&&1===e.showMonths||!0!==e.noCalendar&&window.requestAnimationFrame((function(){if(void 0!==w.calendarContainer&&(w.calendarContainer.style.visibility="hidden",w.calendarContainer.style.display="block"),void 0!==w.daysContainer){var n=(w.days.offsetWidth+1)*e.showMonths;w.daysContainer.style.width=n+"px",w.calendarContainer.style.width=n+(void 0!==w.weekWrapper?w.weekWrapper.offsetWidth:0)+"px",w.calendarContainer.style.removeProperty("visibility"),w.calendarContainer.style.removeProperty("display")}}))}function _(e){if(0===w.selectedDates.length){var n=void 0===w.config.minDate||M(new Date,w.config.minDate)>=0?new Date:new Date(w.config.minDate.getTime()),t=E(w.config);n.setHours(t.hours,t.minutes,t.seconds,n.getMilliseconds()),w.selectedDates=[n],w.latestSelectedDateObj=n}void 0!==e&&"blur"!==e.type&&function(e){e.preventDefault();var n="keydown"===e.type,t=g(e),a=t;void 0!==w.amPM&&t===w.amPM&&(w.amPM.textContent=w.l10n.amPM[r(w.amPM.textContent===w.l10n.amPM[0])]);var i=parseFloat(a.getAttribute("min")),l=parseFloat(a.getAttribute("max")),c=parseFloat(a.getAttribute("step")),s=parseInt(a.value,10),d=e.delta||(n?38===e.which?1:-1:0),u=s+c*d;if(void 0!==a.value&&2===a.value.length){var f=a===w.hourElement,m=a===w.minuteElement;u<i?(u=l+u+r(!f)+(r(f)&&r(!w.amPM)),m&&L(void 0,-1,w.hourElement)):u>l&&(u=a===w.hourElement?u-l-r(!w.amPM):i,m&&L(void 0,1,w.hourElement)),w.amPM&&f&&(1===c?u+s===23:Math.abs(u-s)>c)&&(w.amPM.textContent=w.l10n.amPM[r(w.amPM.textContent===w.l10n.amPM[0])]),a.value=o(u)}}(e);var a=w._input.value;O(),ye(),w._input.value!==a&&w._debouncedChange()}function O(){if(void 0!==w.hourElement&&void 0!==w.minuteElement){var e,n,t=(parseInt(w.hourElement.value.slice(-2),10)||0)%24,a=(parseInt(w.minuteElement.value,10)||0)%60,i=void 0!==w.secondElement?(parseInt(w.secondElement.value,10)||0)%60:0;void 0!==w.amPM&&(e=t,n=w.amPM.textContent,t=e%12+12*r(n===w.l10n.amPM[1]));var o=void 0!==w.config.minTime||w.config.minDate&&w.minDateHasTime&&w.latestSelectedDateObj&&0===M(w.latestSelectedDateObj,w.config.minDate,!0),l=void 0!==w.config.maxTime||w.config.maxDate&&w.maxDateHasTime&&w.latestSelectedDateObj&&0===M(w.latestSelectedDateObj,w.config.maxDate,!0);if(void 0!==w.config.maxTime&&void 0!==w.config.minTime&&w.config.minTime>w.config.maxTime){var c=y(w.config.minTime.getHours(),w.config.minTime.getMinutes(),w.config.minTime.getSeconds()),s=y(w.config.maxTime.getHours(),w.config.maxTime.getMinutes(),w.config.maxTime.getSeconds()),d=y(t,a,i);if(d>s&&d<c){var u=function(e){var n=Math.floor(e/3600),t=(e-3600*n)/60;return[n,t,e-3600*n-60*t]}(c);t=u[0],a=u[1],i=u[2]}}else{if(l){var f=void 0!==w.config.maxTime?w.config.maxTime:w.config.maxDate;(t=Math.min(t,f.getHours()))===f.getHours()&&(a=Math.min(a,f.getMinutes())),a===f.getMinutes()&&(i=Math.min(i,f.getSeconds()))}if(o){var m=void 0!==w.config.minTime?w.config.minTime:w.config.minDate;(t=Math.max(t,m.getHours()))===m.getHours()&&a<m.getMinutes()&&(a=m.getMinutes()),a===m.getMinutes()&&(i=Math.max(i,m.getSeconds()))}}A(t,a,i)}}function F(e){var n=e||w.latestSelectedDateObj;n&&n instanceof Date&&A(n.getHours(),n.getMinutes(),n.getSeconds())}function A(e,n,t){void 0!==w.latestSelectedDateObj&&w.latestSelectedDateObj.setHours(e%24,n,t||0,0),w.hourElement&&w.minuteElement&&!w.isMobile&&(w.hourElement.value=o(w.config.time_24hr?e:(12+e)%12+12*r(e%12==0)),w.minuteElement.value=o(n),void 0!==w.amPM&&(w.amPM.textContent=w.l10n.amPM[r(e>=12)]),void 0!==w.secondElement&&(w.secondElement.value=o(t)))}function N(e){var n=g(e),t=parseInt(n.value)+(e.delta||0);(t/1e3>1||"Enter"===e.key&&!/[^\d]/.test(t.toString()))&&ee(t)}function P(e,n,t,a){return n instanceof Array?n.forEach((function(n){return P(e,n,t,a)})):e instanceof Array?e.forEach((function(e){return P(e,n,t,a)})):(e.addEventListener(n,t,a),void w._handlers.push({remove:function(){return e.removeEventListener(n,t,a)}}))}function Y(){De("onChange")}function j(e,n){var t=void 0!==e?w.parseDate(e):w.latestSelectedDateObj||(w.config.minDate&&w.config.minDate>w.now?w.config.minDate:w.config.maxDate&&w.config.maxDate<w.now?w.config.maxDate:w.now),a=w.currentYear,i=w.currentMonth;try{void 0!==t&&(w.currentYear=t.getFullYear(),w.currentMonth=t.getMonth())}catch(e){e.message="Invalid date supplied: "+t,w.config.errorHandler(e)}n&&w.currentYear!==a&&(De("onYearChange"),q()),!n||w.currentYear===a&&w.currentMonth===i||De("onMonthChange"),w.redraw()}function H(e){var n=g(e);~n.className.indexOf("arrow")&&L(e,n.classList.contains("arrowUp")?1:-1)}function L(e,n,t){var a=e&&g(e),i=t||a&&a.parentNode&&a.parentNode.firstChild,o=we("increment");o.delta=n,i&&i.dispatchEvent(o)}function R(e,n,t,a){var i=ne(n,!0),o=d("span",e,n.getDate().toString());return o.dateObj=n,o.$i=a,o.setAttribute("aria-label",w.formatDate(n,w.config.ariaDateFormat)),-1===e.indexOf("hidden")&&0===M(n,w.now)&&(w.todayDateElem=o,o.classList.add("today"),o.setAttribute("aria-current","date")),i?(o.tabIndex=-1,be(n)&&(o.classList.add("selected"),w.selectedDateElem=o,"range"===w.config.mode&&(s(o,"startRange",w.selectedDates[0]&&0===M(n,w.selectedDates[0],!0)),s(o,"endRange",w.selectedDates[1]&&0===M(n,w.selectedDates[1],!0)),"nextMonthDay"===e&&o.classList.add("inRange")))):o.classList.add("flatpickr-disabled"),"range"===w.config.mode&&function(e){return!("range"!==w.config.mode||w.selectedDates.length<2)&&(M(e,w.selectedDates[0])>=0&&M(e,w.selectedDates[1])<=0)}(n)&&!be(n)&&o.classList.add("inRange"),w.weekNumbers&&1===w.config.showMonths&&"prevMonthDay"!==e&&a%7==6&&w.weekNumbers.insertAdjacentHTML("beforeend","<span class='flatpickr-day'>"+w.config.getWeek(n)+"</span>"),De("onDayCreate",o),o}function W(e){e.focus(),"range"===w.config.mode&&oe(e)}function B(e){for(var n=e>0?0:w.config.showMonths-1,t=e>0?w.config.showMonths:-1,a=n;a!=t;a+=e)for(var i=w.daysContainer.children[a],o=e>0?0:i.children.length-1,r=e>0?i.children.length:-1,l=o;l!=r;l+=e){var c=i.children[l];if(-1===c.className.indexOf("hidden")&&ne(c.dateObj))return c}}function J(e,n){var t=k(),a=te(t||document.body),i=void 0!==e?e:a?t:void 0!==w.selectedDateElem&&te(w.selectedDateElem)?w.selectedDateElem:void 0!==w.todayDateElem&&te(w.todayDateElem)?w.todayDateElem:B(n>0?1:-1);void 0===i?w._input.focus():a?function(e,n){for(var t=-1===e.className.indexOf("Month")?e.dateObj.getMonth():w.currentMonth,a=n>0?w.config.showMonths:-1,i=n>0?1:-1,o=t-w.currentMonth;o!=a;o+=i)for(var r=w.daysContainer.children[o],l=t-w.currentMonth===o?e.$i+n:n<0?r.children.length-1:0,c=r.children.length,s=l;s>=0&&s<c&&s!=(n>0?c:-1);s+=i){var d=r.children[s];if(-1===d.className.indexOf("hidden")&&ne(d.dateObj)&&Math.abs(e.$i-s)>=Math.abs(n))return W(d)}w.changeMonth(i),J(B(i),0)}(i,n):W(i)}function K(e,n){for(var t=(new Date(e,n,1).getDay()-w.l10n.firstDayOfWeek+7)%7,a=w.utils.getDaysInMonth((n-1+12)%12,e),i=w.utils.getDaysInMonth(n,e),o=window.document.createDocumentFragment(),r=w.config.showMonths>1,l=r?"prevMonthDay hidden":"prevMonthDay",c=r?"nextMonthDay hidden":"nextMonthDay",s=a+1-t,u=0;s<=a;s++,u++)o.appendChild(R("flatpickr-day "+l,new Date(e,n-1,s),0,u));for(s=1;s<=i;s++,u++)o.appendChild(R("flatpickr-day",new Date(e,n,s),0,u));for(var f=i+1;f<=42-t&&(1===w.config.showMonths||u%7!=0);f++,u++)o.appendChild(R("flatpickr-day "+c,new Date(e,n+1,f%i),0,u));var m=d("div","dayContainer");return m.appendChild(o),m}function U(){if(void 0!==w.daysContainer){u(w.daysContainer),w.weekNumbers&&u(w.weekNumbers);for(var e=document.createDocumentFragment(),n=0;n<w.config.showMonths;n++){var t=new Date(w.currentYear,w.currentMonth,1);t.setMonth(w.currentMonth+n),e.appendChild(K(t.getFullYear(),t.getMonth()))}w.daysContainer.appendChild(e),w.days=w.daysContainer.firstChild,"range"===w.config.mode&&1===w.selectedDates.length&&oe()}}function q(){if(!(w.config.showMonths>1||"dropdown"!==w.config.monthSelectorType)){var e=function(e){return!(void 0!==w.config.minDate&&w.currentYear===w.config.minDate.getFullYear()&&e<w.config.minDate.getMonth())&&!(void 0!==w.config.maxDate&&w.currentYear===w.config.maxDate.getFullYear()&&e>w.config.maxDate.getMonth())};w.monthsDropdownContainer.tabIndex=-1,w.monthsDropdownContainer.innerHTML="";for(var n=0;n<12;n++)if(e(n)){var t=d("option","flatpickr-monthDropdown-month");t.value=new Date(w.currentYear,n).getMonth().toString(),t.textContent=h(n,w.config.shorthandCurrentMonth,w.l10n),t.tabIndex=-1,w.currentMonth===n&&(t.selected=!0),w.monthsDropdownContainer.appendChild(t)}}}function $(){var e,n=d("div","flatpickr-month"),t=window.document.createDocumentFragment();w.config.showMonths>1||"static"===w.config.monthSelectorType?e=d("span","cur-month"):(w.monthsDropdownContainer=d("select","flatpickr-monthDropdown-months"),w.monthsDropdownContainer.setAttribute("aria-label",w.l10n.monthAriaLabel),P(w.monthsDropdownContainer,"change",(function(e){var n=g(e),t=parseInt(n.value,10);w.changeMonth(t-w.currentMonth),De("onMonthChange")})),q(),e=w.monthsDropdownContainer);var a=m("cur-year",{tabindex:"-1"}),i=a.getElementsByTagName("input")[0];i.setAttribute("aria-label",w.l10n.yearAriaLabel),w.config.minDate&&i.setAttribute("min",w.config.minDate.getFullYear().toString()),w.config.maxDate&&(i.setAttribute("max",w.config.maxDate.getFullYear().toString()),i.disabled=!!w.config.minDate&&w.config.minDate.getFullYear()===w.config.maxDate.getFullYear());var o=d("div","flatpickr-current-month");return o.appendChild(e),o.appendChild(a),t.appendChild(o),n.appendChild(t),{container:n,yearElement:i,monthElement:e}}function V(){u(w.monthNav),w.monthNav.appendChild(w.prevMonthNav),w.config.showMonths&&(w.yearElements=[],w.monthElements=[]);for(var e=w.config.showMonths;e--;){var n=$();w.yearElements.push(n.yearElement),w.monthElements.push(n.monthElement),w.monthNav.appendChild(n.container)}w.monthNav.appendChild(w.nextMonthNav)}function z(){w.weekdayContainer?u(w.weekdayContainer):w.weekdayContainer=d("div","flatpickr-weekdays");for(var e=w.config.showMonths;e--;){var n=d("div","flatpickr-weekdaycontainer");w.weekdayContainer.appendChild(n)}return G(),w.weekdayContainer}function G(){if(w.weekdayContainer){var e=w.l10n.firstDayOfWeek,t=n(w.l10n.weekdays.shorthand);e>0&&e<t.length&&(t=n(t.splice(e,t.length),t.splice(0,e)));for(var a=w.config.showMonths;a--;)w.weekdayContainer.children[a].innerHTML="\n      <span class='flatpickr-weekday'>\n        "+t.join("</span><span class='flatpickr-weekday'>")+"\n      </span>\n      "}}function Z(e,n){void 0===n&&(n=!0);var t=n?e:e-w.currentMonth;t<0&&!0===w._hidePrevMonthArrow||t>0&&!0===w._hideNextMonthArrow||(w.currentMonth+=t,(w.currentMonth<0||w.currentMonth>11)&&(w.currentYear+=w.currentMonth>11?1:-1,w.currentMonth=(w.currentMonth+12)%12,De("onYearChange"),q()),U(),De("onMonthChange"),Ce())}function Q(e){return w.calendarContainer.contains(e)}function X(e){if(w.isOpen&&!w.config.inline){var n=g(e),t=Q(n),a=!(n===w.input||n===w.altInput||w.element.contains(n)||e.path&&e.path.indexOf&&(~e.path.indexOf(w.input)||~e.path.indexOf(w.altInput)))&&!t&&!Q(e.relatedTarget),i=!w.config.ignoredFocusElements.some((function(e){return e.contains(n)}));a&&i&&(w.config.allowInput&&w.setDate(w._input.value,!1,w.config.altInput?w.config.altFormat:w.config.dateFormat),void 0!==w.timeContainer&&void 0!==w.minuteElement&&void 0!==w.hourElement&&""!==w.input.value&&void 0!==w.input.value&&_(),w.close(),w.config&&"range"===w.config.mode&&1===w.selectedDates.length&&w.clear(!1))}}function ee(e){if(!(!e||w.config.minDate&&e<w.config.minDate.getFullYear()||w.config.maxDate&&e>w.config.maxDate.getFullYear())){var n=e,t=w.currentYear!==n;w.currentYear=n||w.currentYear,w.config.maxDate&&w.currentYear===w.config.maxDate.getFullYear()?w.currentMonth=Math.min(w.config.maxDate.getMonth(),w.currentMonth):w.config.minDate&&w.currentYear===w.config.minDate.getFullYear()&&(w.currentMonth=Math.max(w.config.minDate.getMonth(),w.currentMonth)),t&&(w.redraw(),De("onYearChange"),q())}}function ne(e,n){var t;void 0===n&&(n=!0);var a=w.parseDate(e,void 0,n);if(w.config.minDate&&a&&M(a,w.config.minDate,void 0!==n?n:!w.minDateHasTime)<0||w.config.maxDate&&a&&M(a,w.config.maxDate,void 0!==n?n:!w.maxDateHasTime)>0)return!1;if(!w.config.enable&&0===w.config.disable.length)return!0;if(void 0===a)return!1;for(var i=!!w.config.enable,o=null!==(t=w.config.enable)&&void 0!==t?t:w.config.disable,r=0,l=void 0;r<o.length;r++){if("function"==typeof(l=o[r])&&l(a))return i;if(l instanceof Date&&void 0!==a&&l.getTime()===a.getTime())return i;if("string"==typeof l){var c=w.parseDate(l,void 0,!0);return c&&c.getTime()===a.getTime()?i:!i}if("object"==typeof l&&void 0!==a&&l.from&&l.to&&a.getTime()>=l.from.getTime()&&a.getTime()<=l.to.getTime())return i}return!i}function te(e){return void 0!==w.daysContainer&&(-1===e.className.indexOf("hidden")&&-1===e.className.indexOf("flatpickr-disabled")&&w.daysContainer.contains(e))}function ae(e){var n=e.target===w._input,t=w._input.value.trimEnd()!==Me();!n||!t||e.relatedTarget&&Q(e.relatedTarget)||w.setDate(w._input.value,!0,e.target===w.altInput?w.config.altFormat:w.config.dateFormat)}function ie(e){var n=g(e),t=w.config.wrap?p.contains(n):n===w._input,a=w.config.allowInput,i=w.isOpen&&(!a||!t),o=w.config.inline&&t&&!a;if(13===e.keyCode&&t){if(a)return w.setDate(w._input.value,!0,n===w.altInput?w.config.altFormat:w.config.dateFormat),w.close(),n.blur();w.open()}else if(Q(n)||i||o){var r=!!w.timeContainer&&w.timeContainer.contains(n);switch(e.keyCode){case 13:r?(e.preventDefault(),_(),fe()):me(e);break;case 27:e.preventDefault(),fe();break;case 8:case 46:t&&!w.config.allowInput&&(e.preventDefault(),w.clear());break;case 37:case 39:if(r||t)w.hourElement&&w.hourElement.focus();else{e.preventDefault();var l=k();if(void 0!==w.daysContainer&&(!1===a||l&&te(l))){var c=39===e.keyCode?1:-1;e.ctrlKey?(e.stopPropagation(),Z(c),J(B(1),0)):J(void 0,c)}}break;case 38:case 40:e.preventDefault();var s=40===e.keyCode?1:-1;w.daysContainer&&void 0!==n.$i||n===w.input||n===w.altInput?e.ctrlKey?(e.stopPropagation(),ee(w.currentYear-s),J(B(1),0)):r||J(void 0,7*s):n===w.currentYearElement?ee(w.currentYear-s):w.config.enableTime&&(!r&&w.hourElement&&w.hourElement.focus(),_(e),w._debouncedChange());break;case 9:if(r){var d=[w.hourElement,w.minuteElement,w.secondElement,w.amPM].concat(w.pluginElements).filter((function(e){return e})),u=d.indexOf(n);if(-1!==u){var f=d[u+(e.shiftKey?-1:1)];e.preventDefault(),(f||w._input).focus()}}else!w.config.noCalendar&&w.daysContainer&&w.daysContainer.contains(n)&&e.shiftKey&&(e.preventDefault(),w._input.focus())}}if(void 0!==w.amPM&&n===w.amPM)switch(e.key){case w.l10n.amPM[0].charAt(0):case w.l10n.amPM[0].charAt(0).toLowerCase():w.amPM.textContent=w.l10n.amPM[0],O(),ye();break;case w.l10n.amPM[1].charAt(0):case w.l10n.amPM[1].charAt(0).toLowerCase():w.amPM.textContent=w.l10n.amPM[1],O(),ye()}(t||Q(n))&&De("onKeyDown",e)}function oe(e,n){if(void 0===n&&(n="flatpickr-day"),1===w.selectedDates.length&&(!e||e.classList.contains(n)&&!e.classList.contains("flatpickr-disabled"))){for(var t=e?e.dateObj.getTime():w.days.firstElementChild.dateObj.getTime(),a=w.parseDate(w.selectedDates[0],void 0,!0).getTime(),i=Math.min(t,w.selectedDates[0].getTime()),o=Math.max(t,w.selectedDates[0].getTime()),r=!1,l=0,c=0,s=i;s<o;s+=x)ne(new Date(s),!0)||(r=r||s>i&&s<o,s<a&&(!l||s>l)?l=s:s>a&&(!c||s<c)&&(c=s));Array.from(w.rContainer.querySelectorAll("*:nth-child(-n+"+w.config.showMonths+") > ."+n)).forEach((function(n){var i,o,s,d=n.dateObj.getTime(),u=l>0&&d<l||c>0&&d>c;if(u)return n.classList.add("notAllowed"),void["inRange","startRange","endRange"].forEach((function(e){n.classList.remove(e)}));r&&!u||(["startRange","inRange","endRange","notAllowed"].forEach((function(e){n.classList.remove(e)})),void 0!==e&&(e.classList.add(t<=w.selectedDates[0].getTime()?"startRange":"endRange"),a<t&&d===a?n.classList.add("startRange"):a>t&&d===a&&n.classList.add("endRange"),d>=l&&(0===c||d<=c)&&(o=a,s=t,(i=d)>Math.min(o,s)&&i<Math.max(o,s))&&n.classList.add("inRange")))}))}}function re(){!w.isOpen||w.config.static||w.config.inline||de()}function le(e){return function(n){var t=w.config["_"+e+"Date"]=w.parseDate(n,w.config.dateFormat),a=w.config["_"+("min"===e?"max":"min")+"Date"];void 0!==t&&(w["min"===e?"minDateHasTime":"maxDateHasTime"]=t.getHours()>0||t.getMinutes()>0||t.getSeconds()>0),w.selectedDates&&(w.selectedDates=w.selectedDates.filter((function(e){return ne(e)})),w.selectedDates.length||"min"!==e||F(t),ye()),w.daysContainer&&(ue(),void 0!==t?w.currentYearElement[e]=t.getFullYear().toString():w.currentYearElement.removeAttribute(e),w.currentYearElement.disabled=!!a&&void 0!==t&&a.getFullYear()===t.getFullYear())}}function ce(){return w.config.wrap?p.querySelector("[data-input]"):p}function se(){"object"!=typeof w.config.locale&&void 0===I.l10ns[w.config.locale]&&w.config.errorHandler(new Error("flatpickr: invalid locale "+w.config.locale)),w.l10n=e(e({},I.l10ns.default),"object"==typeof w.config.locale?w.config.locale:"default"!==w.config.locale?I.l10ns[w.config.locale]:void 0),D.D="("+w.l10n.weekdays.shorthand.join("|")+")",D.l="("+w.l10n.weekdays.longhand.join("|")+")",D.M="("+w.l10n.months.shorthand.join("|")+")",D.F="("+w.l10n.months.longhand.join("|")+")",D.K="("+w.l10n.amPM[0]+"|"+w.l10n.amPM[1]+"|"+w.l10n.amPM[0].toLowerCase()+"|"+w.l10n.amPM[1].toLowerCase()+")",void 0===e(e({},v),JSON.parse(JSON.stringify(p.dataset||{}))).time_24hr&&void 0===I.defaultConfig.time_24hr&&(w.config.time_24hr=w.l10n.time_24hr),w.formatDate=b(w),w.parseDate=C({config:w.config,l10n:w.l10n})}function de(e){if("function"!=typeof w.config.position){if(void 0!==w.calendarContainer){De("onPreCalendarPosition");var n=e||w._positionElement,t=Array.prototype.reduce.call(w.calendarContainer.children,(function(e,n){return e+n.offsetHeight}),0),a=w.calendarContainer.offsetWidth,i=w.config.position.split(" "),o=i[0],r=i.length>1?i[1]:null,l=n.getBoundingClientRect(),c=window.innerHeight-l.bottom,d="above"===o||"below"!==o&&c<t&&l.top>t,u=window.pageYOffset+l.top+(d?-t-2:n.offsetHeight+2);if(s(w.calendarContainer,"arrowTop",!d),s(w.calendarContainer,"arrowBottom",d),!w.config.inline){var f=window.pageXOffset+l.left,m=!1,g=!1;"center"===r?(f-=(a-l.width)/2,m=!0):"right"===r&&(f-=a-l.width,g=!0),s(w.calendarContainer,"arrowLeft",!m&&!g),s(w.calendarContainer,"arrowCenter",m),s(w.calendarContainer,"arrowRight",g);var p=window.document.body.offsetWidth-(window.pageXOffset+l.right),h=f+a>window.document.body.offsetWidth,v=p+a>window.document.body.offsetWidth;if(s(w.calendarContainer,"rightMost",h),!w.config.static)if(w.calendarContainer.style.top=u+"px",h)if(v){var D=function(){for(var e=null,n=0;n<document.styleSheets.length;n++){var t=document.styleSheets[n];if(t.cssRules){try{t.cssRules}catch(e){continue}e=t;break}}return null!=e?e:(a=document.createElement("style"),document.head.appendChild(a),a.sheet);var a}();if(void 0===D)return;var b=window.document.body.offsetWidth,C=Math.max(0,b/2-a/2),M=D.cssRules.length,y="{left:"+l.left+"px;right:auto;}";s(w.calendarContainer,"rightMost",!1),s(w.calendarContainer,"centerMost",!0),D.insertRule(".flatpickr-calendar.centerMost:before,.flatpickr-calendar.centerMost:after"+y,M),w.calendarContainer.style.left=C+"px",w.calendarContainer.style.right="auto"}else w.calendarContainer.style.left="auto",w.calendarContainer.style.right=p+"px";else w.calendarContainer.style.left=f+"px",w.calendarContainer.style.right="auto"}}}else w.config.position(w,e)}function ue(){w.config.noCalendar||w.isMobile||(q(),Ce(),U())}function fe(){w._input.focus(),-1!==window.navigator.userAgent.indexOf("MSIE")||void 0!==navigator.msMaxTouchPoints?setTimeout(w.close,0):w.close()}function me(e){e.preventDefault(),e.stopPropagation();var n=f(g(e),(function(e){return e.classList&&e.classList.contains("flatpickr-day")&&!e.classList.contains("flatpickr-disabled")&&!e.classList.contains("notAllowed")}));if(void 0!==n){var t=n,a=w.latestSelectedDateObj=new Date(t.dateObj.getTime()),i=(a.getMonth()<w.currentMonth||a.getMonth()>w.currentMonth+w.config.showMonths-1)&&"range"!==w.config.mode;if(w.selectedDateElem=t,"single"===w.config.mode)w.selectedDates=[a];else if("multiple"===w.config.mode){var o=be(a);o?w.selectedDates.splice(parseInt(o),1):w.selectedDates.push(a)}else"range"===w.config.mode&&(2===w.selectedDates.length&&w.clear(!1,!1),w.latestSelectedDateObj=a,w.selectedDates.push(a),0!==M(a,w.selectedDates[0],!0)&&w.selectedDates.sort((function(e,n){return e.getTime()-n.getTime()})));if(O(),i){var r=w.currentYear!==a.getFullYear();w.currentYear=a.getFullYear(),w.currentMonth=a.getMonth(),r&&(De("onYearChange"),q()),De("onMonthChange")}if(Ce(),U(),ye(),i||"range"===w.config.mode||1!==w.config.showMonths?void 0!==w.selectedDateElem&&void 0===w.hourElement&&w.selectedDateElem&&w.selectedDateElem.focus():W(t),void 0!==w.hourElement&&void 0!==w.hourElement&&w.hourElement.focus(),w.config.closeOnSelect){var l="single"===w.config.mode&&!w.config.enableTime,c="range"===w.config.mode&&2===w.selectedDates.length&&!w.config.enableTime;(l||c)&&fe()}Y()}}w.parseDate=C({config:w.config,l10n:w.l10n}),w._handlers=[],w.pluginElements=[],w.loadedPlugins=[],w._bind=P,w._setHoursFromDate=F,w._positionCalendar=de,w.changeMonth=Z,w.changeYear=ee,w.clear=function(e,n){void 0===e&&(e=!0);void 0===n&&(n=!0);w.input.value="",void 0!==w.altInput&&(w.altInput.value="");void 0!==w.mobileInput&&(w.mobileInput.value="");w.selectedDates=[],w.latestSelectedDateObj=void 0,!0===n&&(w.currentYear=w._initialDate.getFullYear(),w.currentMonth=w._initialDate.getMonth());if(!0===w.config.enableTime){var t=E(w.config),a=t.hours,i=t.minutes,o=t.seconds;A(a,i,o)}w.redraw(),e&&De("onChange")},w.close=function(){w.isOpen=!1,w.isMobile||(void 0!==w.calendarContainer&&w.calendarContainer.classList.remove("open"),void 0!==w._input&&w._input.classList.remove("active"));De("onClose")},w.onMouseOver=oe,w._createElement=d,w.createDay=R,w.destroy=function(){void 0!==w.config&&De("onDestroy");for(var e=w._handlers.length;e--;)w._handlers[e].remove();if(w._handlers=[],w.mobileInput)w.mobileInput.parentNode&&w.mobileInput.parentNode.removeChild(w.mobileInput),w.mobileInput=void 0;else if(w.calendarContainer&&w.calendarContainer.parentNode)if(w.config.static&&w.calendarContainer.parentNode){var n=w.calendarContainer.parentNode;if(n.lastChild&&n.removeChild(n.lastChild),n.parentNode){for(;n.firstChild;)n.parentNode.insertBefore(n.firstChild,n);n.parentNode.removeChild(n)}}else w.calendarContainer.parentNode.removeChild(w.calendarContainer);w.altInput&&(w.input.type="text",w.altInput.parentNode&&w.altInput.parentNode.removeChild(w.altInput),delete w.altInput);w.input&&(w.input.type=w.input._type,w.input.classList.remove("flatpickr-input"),w.input.removeAttribute("readonly"));["_showTimeInput","latestSelectedDateObj","_hideNextMonthArrow","_hidePrevMonthArrow","__hideNextMonthArrow","__hidePrevMonthArrow","isMobile","isOpen","selectedDateElem","minDateHasTime","maxDateHasTime","days","daysContainer","_input","_positionElement","innerContainer","rContainer","monthNav","todayDateElem","calendarContainer","weekdayContainer","prevMonthNav","nextMonthNav","monthsDropdownContainer","currentMonthElement","currentYearElement","navigationCurrentMonth","selectedDateElem","config"].forEach((function(e){try{delete w[e]}catch(e){}}))},w.isEnabled=ne,w.jumpToDate=j,w.updateValue=ye,w.open=function(e,n){void 0===n&&(n=w._positionElement);if(!0===w.isMobile){if(e){e.preventDefault();var t=g(e);t&&t.blur()}return void 0!==w.mobileInput&&(w.mobileInput.focus(),w.mobileInput.click()),void De("onOpen")}if(w._input.disabled||w.config.inline)return;var a=w.isOpen;w.isOpen=!0,a||(w.calendarContainer.classList.add("open"),w._input.classList.add("active"),De("onOpen"),de(n));!0===w.config.enableTime&&!0===w.config.noCalendar&&(!1!==w.config.allowInput||void 0!==e&&w.timeContainer.contains(e.relatedTarget)||setTimeout((function(){return w.hourElement.select()}),50))},w.redraw=ue,w.set=function(e,n){if(null!==e&&"object"==typeof e)for(var a in Object.assign(w.config,e),e)void 0!==ge[a]&&ge[a].forEach((function(e){return e()}));else w.config[e]=n,void 0!==ge[e]?ge[e].forEach((function(e){return e()})):t.indexOf(e)>-1&&(w.config[e]=c(n));w.redraw(),ye(!0)},w.setDate=function(e,n,t){void 0===n&&(n=!1);void 0===t&&(t=w.config.dateFormat);if(0!==e&&!e||e instanceof Array&&0===e.length)return w.clear(n);pe(e,t),w.latestSelectedDateObj=w.selectedDates[w.selectedDates.length-1],w.redraw(),j(void 0,n),F(),0===w.selectedDates.length&&w.clear(!1);ye(n),n&&De("onChange")},w.toggle=function(e){if(!0===w.isOpen)return w.close();w.open(e)};var ge={locale:[se,G],showMonths:[V,S,z],minDate:[j],maxDate:[j],positionElement:[ve],clickOpens:[function(){!0===w.config.clickOpens?(P(w._input,"focus",w.open),P(w._input,"click",w.open)):(w._input.removeEventListener("focus",w.open),w._input.removeEventListener("click",w.open))}]};function pe(e,n){var t=[];if(e instanceof Array)t=e.map((function(e){return w.parseDate(e,n)}));else if(e instanceof Date||"number"==typeof e)t=[w.parseDate(e,n)];else if("string"==typeof e)switch(w.config.mode){case"single":case"time":t=[w.parseDate(e,n)];break;case"multiple":t=e.split(w.config.conjunction).map((function(e){return w.parseDate(e,n)}));break;case"range":t=e.split(w.l10n.rangeSeparator).map((function(e){return w.parseDate(e,n)}))}else w.config.errorHandler(new Error("Invalid date supplied: "+JSON.stringify(e)));w.selectedDates=w.config.allowInvalidPreload?t:t.filter((function(e){return e instanceof Date&&ne(e,!1)})),"range"===w.config.mode&&w.selectedDates.sort((function(e,n){return e.getTime()-n.getTime()}))}function he(e){return e.slice().map((function(e){return"string"==typeof e||"number"==typeof e||e instanceof Date?w.parseDate(e,void 0,!0):e&&"object"==typeof e&&e.from&&e.to?{from:w.parseDate(e.from,void 0),to:w.parseDate(e.to,void 0)}:e})).filter((function(e){return e}))}function ve(){w._positionElement=w.config.positionElement||w._input}function De(e,n){if(void 0!==w.config){var t=w.config[e];if(void 0!==t&&t.length>0)for(var a=0;t[a]&&a<t.length;a++)t[a](w.selectedDates,w.input.value,w,n);"onChange"===e&&(w.input.dispatchEvent(we("change")),w.input.dispatchEvent(we("input")))}}function we(e){var n=document.createEvent("Event");return n.initEvent(e,!0,!0),n}function be(e){for(var n=0;n<w.selectedDates.length;n++){var t=w.selectedDates[n];if(t instanceof Date&&0===M(t,e))return""+n}return!1}function Ce(){w.config.noCalendar||w.isMobile||!w.monthNav||(w.yearElements.forEach((function(e,n){var t=new Date(w.currentYear,w.currentMonth,1);t.setMonth(w.currentMonth+n),w.config.showMonths>1||"static"===w.config.monthSelectorType?w.monthElements[n].textContent=h(t.getMonth(),w.config.shorthandCurrentMonth,w.l10n)+" ":w.monthsDropdownContainer.value=t.getMonth().toString(),e.value=t.getFullYear().toString()})),w._hidePrevMonthArrow=void 0!==w.config.minDate&&(w.currentYear===w.config.minDate.getFullYear()?w.currentMonth<=w.config.minDate.getMonth():w.currentYear<w.config.minDate.getFullYear()),w._hideNextMonthArrow=void 0!==w.config.maxDate&&(w.currentYear===w.config.maxDate.getFullYear()?w.currentMonth+1>w.config.maxDate.getMonth():w.currentYear>w.config.maxDate.getFullYear()))}function Me(e){var n=e||(w.config.altInput?w.config.altFormat:w.config.dateFormat);return w.selectedDates.map((function(e){return w.formatDate(e,n)})).filter((function(e,n,t){return"range"!==w.config.mode||w.config.enableTime||t.indexOf(e)===n})).join("range"!==w.config.mode?w.config.conjunction:w.l10n.rangeSeparator)}function ye(e){void 0===e&&(e=!0),void 0!==w.mobileInput&&w.mobileFormatStr&&(w.mobileInput.value=void 0!==w.latestSelectedDateObj?w.formatDate(w.latestSelectedDateObj,w.mobileFormatStr):""),w.input.value=Me(w.config.dateFormat),void 0!==w.altInput&&(w.altInput.value=Me(w.config.altFormat)),!1!==e&&De("onValueUpdate")}function xe(e){var n=g(e),t=w.prevMonthNav.contains(n),a=w.nextMonthNav.contains(n);t||a?Z(t?-1:1):w.yearElements.indexOf(n)>=0?n.select():n.classList.contains("arrowUp")?w.changeYear(w.currentYear+1):n.classList.contains("arrowDown")&&w.changeYear(w.currentYear-1)}return function(){w.element=w.input=p,w.isOpen=!1,function(){var n=["wrap","weekNumbers","allowInput","allowInvalidPreload","clickOpens","time_24hr","enableTime","noCalendar","altInput","shorthandCurrentMonth","inline","static","enableSeconds","disableMobile"],i=e(e({},JSON.parse(JSON.stringify(p.dataset||{}))),v),o={};w.config.parseDate=i.parseDate,w.config.formatDate=i.formatDate,Object.defineProperty(w.config,"enable",{get:function(){return w.config._enable},set:function(e){w.config._enable=he(e)}}),Object.defineProperty(w.config,"disable",{get:function(){return w.config._disable},set:function(e){w.config._disable=he(e)}});var r="time"===i.mode;if(!i.dateFormat&&(i.enableTime||r)){var l=I.defaultConfig.dateFormat||a.dateFormat;o.dateFormat=i.noCalendar||r?"H:i"+(i.enableSeconds?":S":""):l+" H:i"+(i.enableSeconds?":S":"")}if(i.altInput&&(i.enableTime||r)&&!i.altFormat){var s=I.defaultConfig.altFormat||a.altFormat;o.altFormat=i.noCalendar||r?"h:i"+(i.enableSeconds?":S K":" K"):s+" h:i"+(i.enableSeconds?":S":"")+" K"}Object.defineProperty(w.config,"minDate",{get:function(){return w.config._minDate},set:le("min")}),Object.defineProperty(w.config,"maxDate",{get:function(){return w.config._maxDate},set:le("max")});var d=function(e){return function(n){w.config["min"===e?"_minTime":"_maxTime"]=w.parseDate(n,"H:i:S")}};Object.defineProperty(w.config,"minTime",{get:function(){return w.config._minTime},set:d("min")}),Object.defineProperty(w.config,"maxTime",{get:function(){return w.config._maxTime},set:d("max")}),"time"===i.mode&&(w.config.noCalendar=!0,w.config.enableTime=!0);Object.assign(w.config,o,i);for(var u=0;u<n.length;u++)w.config[n[u]]=!0===w.config[n[u]]||"true"===w.config[n[u]];t.filter((function(e){return void 0!==w.config[e]})).forEach((function(e){w.config[e]=c(w.config[e]||[]).map(T)})),w.isMobile=!w.config.disableMobile&&!w.config.inline&&"single"===w.config.mode&&!w.config.disable.length&&!w.config.enable&&!w.config.weekNumbers&&/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);for(u=0;u<w.config.plugins.length;u++){var f=w.config.plugins[u](w)||{};for(var m in f)t.indexOf(m)>-1?w.config[m]=c(f[m]).map(T).concat(w.config[m]):void 0===i[m]&&(w.config[m]=f[m])}i.altInputClass||(w.config.altInputClass=ce().className+" "+w.config.altInputClass);De("onParseConfig")}(),se(),function(){if(w.input=ce(),!w.input)return void w.config.errorHandler(new Error("Invalid input element specified"));w.input._type=w.input.type,w.input.type="text",w.input.classList.add("flatpickr-input"),w._input=w.input,w.config.altInput&&(w.altInput=d(w.input.nodeName,w.config.altInputClass),w._input=w.altInput,w.altInput.placeholder=w.input.placeholder,w.altInput.disabled=w.input.disabled,w.altInput.required=w.input.required,w.altInput.tabIndex=w.input.tabIndex,w.altInput.type="text",w.input.setAttribute("type","hidden"),!w.config.static&&w.input.parentNode&&w.input.parentNode.insertBefore(w.altInput,w.input.nextSibling));w.config.allowInput||w._input.setAttribute("readonly","readonly");ve()}(),function(){w.selectedDates=[],w.now=w.parseDate(w.config.now)||new Date;var e=w.config.defaultDate||("INPUT"!==w.input.nodeName&&"TEXTAREA"!==w.input.nodeName||!w.input.placeholder||w.input.value!==w.input.placeholder?w.input.value:null);e&&pe(e,w.config.dateFormat);w._initialDate=w.selectedDates.length>0?w.selectedDates[0]:w.config.minDate&&w.config.minDate.getTime()>w.now.getTime()?w.config.minDate:w.config.maxDate&&w.config.maxDate.getTime()<w.now.getTime()?w.config.maxDate:w.now,w.currentYear=w._initialDate.getFullYear(),w.currentMonth=w._initialDate.getMonth(),w.selectedDates.length>0&&(w.latestSelectedDateObj=w.selectedDates[0]);void 0!==w.config.minTime&&(w.config.minTime=w.parseDate(w.config.minTime,"H:i"));void 0!==w.config.maxTime&&(w.config.maxTime=w.parseDate(w.config.maxTime,"H:i"));w.minDateHasTime=!!w.config.minDate&&(w.config.minDate.getHours()>0||w.config.minDate.getMinutes()>0||w.config.minDate.getSeconds()>0),w.maxDateHasTime=!!w.config.maxDate&&(w.config.maxDate.getHours()>0||w.config.maxDate.getMinutes()>0||w.config.maxDate.getSeconds()>0)}(),w.utils={getDaysInMonth:function(e,n){return void 0===e&&(e=w.currentMonth),void 0===n&&(n=w.currentYear),1===e&&(n%4==0&&n%100!=0||n%400==0)?29:w.l10n.daysInMonth[e]}},w.isMobile||function(){var e=window.document.createDocumentFragment();if(w.calendarContainer=d("div","flatpickr-calendar"),w.calendarContainer.tabIndex=-1,!w.config.noCalendar){if(e.appendChild((w.monthNav=d("div","flatpickr-months"),w.yearElements=[],w.monthElements=[],w.prevMonthNav=d("span","flatpickr-prev-month"),w.prevMonthNav.innerHTML=w.config.prevArrow,w.nextMonthNav=d("span","flatpickr-next-month"),w.nextMonthNav.innerHTML=w.config.nextArrow,V(),Object.defineProperty(w,"_hidePrevMonthArrow",{get:function(){return w.__hidePrevMonthArrow},set:function(e){w.__hidePrevMonthArrow!==e&&(s(w.prevMonthNav,"flatpickr-disabled",e),w.__hidePrevMonthArrow=e)}}),Object.defineProperty(w,"_hideNextMonthArrow",{get:function(){return w.__hideNextMonthArrow},set:function(e){w.__hideNextMonthArrow!==e&&(s(w.nextMonthNav,"flatpickr-disabled",e),w.__hideNextMonthArrow=e)}}),w.currentYearElement=w.yearElements[0],Ce(),w.monthNav)),w.innerContainer=d("div","flatpickr-innerContainer"),w.config.weekNumbers){var n=function(){w.calendarContainer.classList.add("hasWeeks");var e=d("div","flatpickr-weekwrapper");e.appendChild(d("span","flatpickr-weekday",w.l10n.weekAbbreviation));var n=d("div","flatpickr-weeks");return e.appendChild(n),{weekWrapper:e,weekNumbers:n}}(),t=n.weekWrapper,a=n.weekNumbers;w.innerContainer.appendChild(t),w.weekNumbers=a,w.weekWrapper=t}w.rContainer=d("div","flatpickr-rContainer"),w.rContainer.appendChild(z()),w.daysContainer||(w.daysContainer=d("div","flatpickr-days"),w.daysContainer.tabIndex=-1),U(),w.rContainer.appendChild(w.daysContainer),w.innerContainer.appendChild(w.rContainer),e.appendChild(w.innerContainer)}w.config.enableTime&&e.appendChild(function(){w.calendarContainer.classList.add("hasTime"),w.config.noCalendar&&w.calendarContainer.classList.add("noCalendar");var e=E(w.config);w.timeContainer=d("div","flatpickr-time"),w.timeContainer.tabIndex=-1;var n=d("span","flatpickr-time-separator",":"),t=m("flatpickr-hour",{"aria-label":w.l10n.hourAriaLabel});w.hourElement=t.getElementsByTagName("input")[0];var a=m("flatpickr-minute",{"aria-label":w.l10n.minuteAriaLabel});w.minuteElement=a.getElementsByTagName("input")[0],w.hourElement.tabIndex=w.minuteElement.tabIndex=-1,w.hourElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getHours():w.config.time_24hr?e.hours:function(e){switch(e%24){case 0:case 12:return 12;default:return e%12}}(e.hours)),w.minuteElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getMinutes():e.minutes),w.hourElement.setAttribute("step",w.config.hourIncrement.toString()),w.minuteElement.setAttribute("step",w.config.minuteIncrement.toString()),w.hourElement.setAttribute("min",w.config.time_24hr?"0":"1"),w.hourElement.setAttribute("max",w.config.time_24hr?"23":"12"),w.hourElement.setAttribute("maxlength","2"),w.minuteElement.setAttribute("min","0"),w.minuteElement.setAttribute("max","59"),w.minuteElement.setAttribute("maxlength","2"),w.timeContainer.appendChild(t),w.timeContainer.appendChild(n),w.timeContainer.appendChild(a),w.config.time_24hr&&w.timeContainer.classList.add("time24hr");if(w.config.enableSeconds){w.timeContainer.classList.add("hasSeconds");var i=m("flatpickr-second");w.secondElement=i.getElementsByTagName("input")[0],w.secondElement.value=o(w.latestSelectedDateObj?w.latestSelectedDateObj.getSeconds():e.seconds),w.secondElement.setAttribute("step",w.minuteElement.getAttribute("step")),w.secondElement.setAttribute("min","0"),w.secondElement.setAttribute("max","59"),w.secondElement.setAttribute("maxlength","2"),w.timeContainer.appendChild(d("span","flatpickr-time-separator",":")),w.timeContainer.appendChild(i)}w.config.time_24hr||(w.amPM=d("span","flatpickr-am-pm",w.l10n.amPM[r((w.latestSelectedDateObj?w.hourElement.value:w.config.defaultHour)>11)]),w.amPM.title=w.l10n.toggleTitle,w.amPM.tabIndex=-1,w.timeContainer.appendChild(w.amPM));return w.timeContainer}());s(w.calendarContainer,"rangeMode","range"===w.config.mode),s(w.calendarContainer,"animate",!0===w.config.animate),s(w.calendarContainer,"multiMonth",w.config.showMonths>1),w.calendarContainer.appendChild(e);var i=void 0!==w.config.appendTo&&void 0!==w.config.appendTo.nodeType;if((w.config.inline||w.config.static)&&(w.calendarContainer.classList.add(w.config.inline?"inline":"static"),w.config.inline&&(!i&&w.element.parentNode?w.element.parentNode.insertBefore(w.calendarContainer,w._input.nextSibling):void 0!==w.config.appendTo&&w.config.appendTo.appendChild(w.calendarContainer)),w.config.static)){var l=d("div","flatpickr-wrapper");w.element.parentNode&&w.element.parentNode.insertBefore(l,w.element),l.appendChild(w.element),w.altInput&&l.appendChild(w.altInput),l.appendChild(w.calendarContainer)}w.config.static||w.config.inline||(void 0!==w.config.appendTo?w.config.appendTo:window.document.body).appendChild(w.calendarContainer)}(),function(){w.config.wrap&&["open","close","toggle","clear"].forEach((function(e){Array.prototype.forEach.call(w.element.querySelectorAll("[data-"+e+"]"),(function(n){return P(n,"click",w[e])}))}));if(w.isMobile)return void function(){var e=w.config.enableTime?w.config.noCalendar?"time":"datetime-local":"date";w.mobileInput=d("input",w.input.className+" flatpickr-mobile"),w.mobileInput.tabIndex=1,w.mobileInput.type=e,w.mobileInput.disabled=w.input.disabled,w.mobileInput.required=w.input.required,w.mobileInput.placeholder=w.input.placeholder,w.mobileFormatStr="datetime-local"===e?"Y-m-d\\TH:i:S":"date"===e?"Y-m-d":"H:i:S",w.selectedDates.length>0&&(w.mobileInput.defaultValue=w.mobileInput.value=w.formatDate(w.selectedDates[0],w.mobileFormatStr));w.config.minDate&&(w.mobileInput.min=w.formatDate(w.config.minDate,"Y-m-d"));w.config.maxDate&&(w.mobileInput.max=w.formatDate(w.config.maxDate,"Y-m-d"));w.input.getAttribute("step")&&(w.mobileInput.step=String(w.input.getAttribute("step")));w.input.type="hidden",void 0!==w.altInput&&(w.altInput.type="hidden");try{w.input.parentNode&&w.input.parentNode.insertBefore(w.mobileInput,w.input.nextSibling)}catch(e){}P(w.mobileInput,"change",(function(e){w.setDate(g(e).value,!1,w.mobileFormatStr),De("onChange"),De("onClose")}))}();var e=l(re,50);w._debouncedChange=l(Y,300),w.daysContainer&&!/iPhone|iPad|iPod/i.test(navigator.userAgent)&&P(w.daysContainer,"mouseover",(function(e){"range"===w.config.mode&&oe(g(e))}));P(w._input,"keydown",ie),void 0!==w.calendarContainer&&P(w.calendarContainer,"keydown",ie);w.config.inline||w.config.static||P(window,"resize",e);void 0!==window.ontouchstart?P(window.document,"touchstart",X):P(window.document,"mousedown",X);P(window.document,"focus",X,{capture:!0}),!0===w.config.clickOpens&&(P(w._input,"focus",w.open),P(w._input,"click",w.open));void 0!==w.daysContainer&&(P(w.monthNav,"click",xe),P(w.monthNav,["keyup","increment"],N),P(w.daysContainer,"click",me));if(void 0!==w.timeContainer&&void 0!==w.minuteElement&&void 0!==w.hourElement){var n=function(e){return g(e).select()};P(w.timeContainer,["increment"],_),P(w.timeContainer,"blur",_,{capture:!0}),P(w.timeContainer,"click",H),P([w.hourElement,w.minuteElement],["focus","click"],n),void 0!==w.secondElement&&P(w.secondElement,"focus",(function(){return w.secondElement&&w.secondElement.select()})),void 0!==w.amPM&&P(w.amPM,"click",(function(e){_(e)}))}w.config.allowInput&&P(w._input,"blur",ae)}(),(w.selectedDates.length||w.config.noCalendar)&&(w.config.enableTime&&F(w.config.noCalendar?w.latestSelectedDateObj:void 0),ye(!1)),S();var n=/^((?!chrome|android).)*safari/i.test(navigator.userAgent);!w.isMobile&&n&&de(),De("onReady")}(),w}function T(e,n){for(var t=Array.prototype.slice.call(e).filter((function(e){return e instanceof HTMLElement})),a=[],i=0;i<t.length;i++){var o=t[i];try{if(null!==o.getAttribute("data-fp-omit"))continue;void 0!==o._flatpickr&&(o._flatpickr.destroy(),o._flatpickr=void 0),o._flatpickr=k(o,n||{}),a.push(o._flatpickr)}catch(e){console.error(e)}}return 1===a.length?a[0]:a}"undefined"!=typeof HTMLElement&&"undefined"!=typeof HTMLCollection&&"undefined"!=typeof NodeList&&(HTMLCollection.prototype.flatpickr=NodeList.prototype.flatpickr=function(e){return T(this,e)},HTMLElement.prototype.flatpickr=function(e){return T([this],e)});var I=function(e,n){return"string"==typeof e?T(window.document.querySelectorAll(e),n):e instanceof Node?T([e],n):T(e,n)};return I.defaultConfig={},I.l10ns={en:e({},i),default:e({},i)},I.localize=function(n){I.l10ns.default=e(e({},I.l10ns.default),n)},I.setDefaults=function(n){I.defaultConfig=e(e({},I.defaultConfig),n)},I.parseDate=C({}),I.formatDate=b({}),I.compareDates=M,"undefined"!=typeof jQuery&&void 0!==jQuery.fn&&(jQuery.fn.flatpickr=function(e){return T(this,e)}),Date.prototype.fp_incr=function(e){return new Date(this.getFullYear(),this.getMonth(),this.getDate()+("string"==typeof e?parseInt(e,10):e))},"undefined"!=typeof window&&(window.flatpickr=I),I}));;return module.exports;})();
const thaiDateLocale=(()=>{if(typeof document==='undefined')return {};const module={exports:{}},exports=module.exports;(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
  typeof define === 'function' && define.amd ? define(['exports'], factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.th = {}));
}(this, (function (exports) { 'use strict';

  var fp = typeof window !== "undefined" && window.flatpickr !== undefined
      ? window.flatpickr
      : {
          l10ns: {},
      };
  var Thai = {
      weekdays: {
          shorthand: ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"],
          longhand: [
              "อาทิตย์",
              "จันทร์",
              "อังคาร",
              "พุธ",
              "พฤหัสบดี",
              "ศุกร์",
              "เสาร์",
          ],
      },
      months: {
          shorthand: [
              "ม.ค.",
              "ก.พ.",
              "มี.ค.",
              "เม.ย.",
              "พ.ค.",
              "มิ.ย.",
              "ก.ค.",
              "ส.ค.",
              "ก.ย.",
              "ต.ค.",
              "พ.ย.",
              "ธ.ค.",
          ],
          longhand: [
              "มกราคม",
              "กุมภาพันธ์",
              "มีนาคม",
              "เมษายน",
              "พฤษภาคม",
              "มิถุนายน",
              "กรกฎาคม",
              "สิงหาคม",
              "กันยายน",
              "ตุลาคม",
              "พฤศจิกายน",
              "ธันวาคม",
          ],
      },
      firstDayOfWeek: 1,
      rangeSeparator: " ถึง ",
      scrollTitle: "เลื่อนเพื่อเพิ่มหรือลด",
      toggleTitle: "คลิกเพื่อเปลี่ยน",
      time_24hr: true,
      ordinal: function () {
          return "";
      },
  };
  fp.l10ns.th = Thai;
  var th = fp.l10ns;

  exports.Thai = Thai;
  exports.default = th;

  Object.defineProperty(exports, '__esModule', { value: true });

})));
;return module.exports;})();
async function initializeUI(){
const escapeCsvReview = value => String(value).replace(/[&<>"']/g, ch => ({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const formatCsvReviewValue = value => value == null || value === '' ? 'ไม่ระบุ' :
 Array.isArray(value) ? value.map(formatCsvReviewValue).join(', ') :
 typeof value === 'object' ? JSON.stringify(value) : String(value);
const formatCell = value => escapeCsvReview(formatCsvReviewValue(value));

function renderCsvReviewPanel({ rows, excludedConflicts = [], omittedColumns = [], blankWidthCount = 0, manual = false, allowConfirm = false, stale = false, showUpdatedPopup = false, archiveSegment = false }) {
 const groups = { new:[], changed:[], unchanged:[], conflict:[] };
 for (const row of rows) {
  if (!Object.hasOwn(groups,row.status)) throw Error('สถานะการตรวจไฟล์ไม่ถูกต้อง');
  groups[row.status].push(row);
 }
 groups.conflict.push(...excludedConflicts);
 const partial=allowConfirm&&excludedConflicts.length>0;
 const heading=manual?'ตรวจค่าที่แก้ในทะเบียน':'ตรวจข้อมูลก่อนนำเข้า CSV';
 const tableName=manual?'เปรียบเทียบค่าที่แก้':'รายการข้อมูลเดิมและข้อมูลจาก CSV';
 const ready = allowConfirm && !stale && !groups.conflict.length && !!(groups.new.length + groups.changed.length);
 const statuses = ['เพิ่มใหม่','เปลี่ยน','เหมือนเดิม (ข้าม)','ขัดกัน'];
 const diffRows = ['new','changed'].flatMap(status => groups[status].flatMap(row =>
  (row.changes?.length ? row.changes : [{label:'ข้อมูลใหม่',before:null,after:row.summary}]).map(change =>
   `<tr><td>${formatCell(row.label)}</td><td>${formatCell(change.label||change.field)}</td><td>${formatCell(change.before)}</td><td>${formatCell(change.after)}</td></tr>`
  )
 )).join('');
 const errors = groups.conflict.map(r => `<li>${formatCell(r.label)}: ${formatCell(r.reason)}</li>`).join('');
 return `<section class="hw-import-card" style="background:var(--bg-surface);color:var(--text-primary)" aria-label="${heading}">
  <h2>${heading}</h2>
  <p role="status">ยังไม่ได้บันทึกข้อมูล • ${Object.values(groups).map((group, i) => `${statuses[i]} ${group.length}`).join(' · ')}</p>
  ${stale ? '<p role="alert">กำลังตรวจข้อมูลล่าสุด ยังไม่ได้บันทึก</p>' : showUpdatedPopup ? (manual?'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ตรวจค่าล่าสุดเทียบกับค่าที่กรอก แล้วกดยืนยันอีกครั้ง</p>':'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ด้านล่างคือค่าล่าสุดเทียบกับ CSV หากต้องการใช้ค่าจาก CSV ให้กดยืนยันและบันทึก</p>') : ''}
  ${omittedColumns.length ? `<div role="note"><strong>คอลัมน์จากไฟล์ที่รอบนี้ไม่บันทึก</strong><p>ปุ่มยืนยันจะบันทึกเฉพาะค่าที่แสดงในตารางเปรียบเทียบด้านล่าง เก็บ CSV ต้นฉบับไว้สำหรับข้อมูลที่ยังไม่ลงทะเบียน</p><ul>${omittedColumns.map(c=>`<li><strong>${formatCell(c.header)}</strong> · แถวข้อมูล ${formatCell(c.rowNumbers.join(', '))} · ${formatCell(c.availability)}</li>`).join('')}</ul></div>` : ''}
  ${blankWidthCount ? `<p role="note">ช่วงผิวทางใหม่ ${formatCell(blankWidthCount)} แถวไม่มีความกว้างในไฟล์ ระบบจะไม่ใส่ค่าแทน</p>` : ''}
  ${errors ? `<details class="pn-csv-conflicts"${partial?'':' open'}><summary>${partial?'แถวที่ข้ามและจะไม่บันทึก':'พบช่วงที่ต้องตรวจ ไม่สามารถยืนยันชุดนี้'} (${groups.conflict.length} แถว)</summary><ul>${errors}</ul></details>` : ''}
  ${diffRows ? `<div class="hw-table-scroll pn-csv-review-scroll" tabindex="0" role="region" aria-label="${tableName}"><table aria-label="${tableName}"><thead><tr><th scope="col">รายการ</th><th scope="col">ช่องข้อมูล</th><th scope="col">ค่าเดิม</th><th scope="col">ค่าใหม่</th></tr></thead><tbody>${diffRows}</tbody></table></div>` : ''}
  ${!ready&&!stale&&!errors ? `<p class="hint" role="status">${groups.new.length+groups.changed.length?'ชุดตรวจนี้ยังยืนยันไม่ได้ กรุณาตรวจข้อมูลใหม่':'ไม่มีรายการใหม่หรือค่าที่เปลี่ยน จึงไม่ต้องบันทึก'}</p>` : ''}
  ${partial?`<label class="pn-csv-partial"><input type="checkbox" data-csv-accept-partial> บันทึกเฉพาะ ${groups.new.length+groups.changed.length} รายการที่ผ่าน ข้าม ${excludedConflicts.length} แถวที่ต้องแก้</label>`:''}
  <div class="dialog-actions pn-csv-confirm-actions">${archiveSegment?renderModalAction('delete',{hook:'data-hw-action',value:'confirm-csv-review',label:'ยืนยันลบออกจากบัญชี',disabled:!ready}):'<button type="button" class="btn primary" data-hw-action="confirm-csv-review"'+(ready?'':' disabled')+'>ยืนยันและบันทึก</button>'}</div>
 </section>`;
}

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];let archiveQuery='',archivePage=1;const filterDisclosures=new Map();const remembered=(()=>{try{return JSON.parse(localStorage.getItem('pn-weekly-filters')||'{}');}catch{return {};}})();let funding=remembered.funding||'DOH',catalogTab='contractors',catalogQuery='';let state,view=pathToView(),year=Number(remembered.year)||0,selected,filter='all',query='',category='',page=1,busy=false,cloudMode=false,connectionError='',filterUnconfirmed=false,registryFilter='',auditQuery='',auditFilter='all';const names={assetHistory:'ประวัติทรัพย์สิน',highways:'ทะเบียนทางหลวง',p301:'ทะเบียนคุมทรัพย์สิน',dashboard:'ภาพรวมโครงการ',weekly:'อัปเดตรายสัปดาห์',projects:'ทะเบียนสัญญา',reports:'คลังรายงาน',catalog:'ข้อมูลพื้นฐาน',audit:'ประวัติการเปลี่ยนแปลง',settings:'ตั้งค่าระบบ',quality:'ตรวจข้อมูล'};
function requestedStartupFiscalYear(value){
 const n=Number(value);
 return Number.isInteger(n)&&n>=1900&&n<=2700?n:undefined;
}
// The static shell is interactive before the first workspace read finishes.
const startupNav=new AbortController();let queuedView;
let startupPath=location.pathname;
document.addEventListener('click',event=>{const button=event.target.closest?.('button[data-view]:not(:disabled)');if(!button)return;if(button.onclick){queuedView=undefined;return;}queuedView=button;}, {capture:true,signal:startupNav.signal});
const selectStartupRoute=()=>{startupPath=location.pathname;queuedView=undefined;view=pathToView();};
window.addEventListener('popstate',selectStartupRoute,{signal:startupNav.signal});
let storageWarning=false;async function cacheWorkspace(data,revision){const result=await writeStore(data,revision);storageWarning=result?.durable===false;return result;}
const weeklyColdIntent=view==='weekly'&&new URLSearchParams(location.search).get('weekly-scope-preview')==='1'?
 await import('./weekly-page.js').then(({tryWeeklyColdPreview})=>tryWeeklyColdPreview({cloud,getView:()=>view,readOutbox:()=>readOutbox({strict:true}),
  validateWorkspace:validateLoadedWorkspace,mayEdit:(workspace,id,pid)=>{const r=workspace.reports.find(row=>row.id===id);return !!r?.entries?.[pid]&&!weeklyInlinePaidLocked(r,r.entries[pid]);}})).catch(()=>null):null;
if(weeklyColdIntent){state=weeklyColdIntent.workspace;funding=weeklyColdIntent.funding;year=weeklyColdIntent.year;cloudMode=true;}else try{const stored=await readStore({deferHistory:true});state=stored||clone(BOOTSTRAP);if(stored?.loadedScope){funding=stored.loadedScope.funding;year=stored.loadedScope.year;}if(cloud.config()&&navigator.onLine&&!(await readOutbox()).some(j=>j.kind!=='activity')){try{const remote=await loadWorkspace({funding:remembered.funding,year:requestedStartupFiscalYear(remembered.year)},{revalidate:view==='weekly'&&document.querySelector('meta[name="pn-weekly-revalidate"]')?.content===WEEKLY_REVALIDATION});if(remote){state=remote;funding=remote.loadedScope?.funding||funding;year=remote.loadedScope?.year||year;const cache=await cacheWorkspace(state);if(cache?.durable===false)storageWarning=true;}else state.revision=0;cloudMode=true;}catch(e){connectionError=e.message;cloudMode=false;}}}catch(e){startupNav.abort();$('#app').innerHTML='<div class="notice">เปิดข้อมูลไม่สำเร็จ กรุณาเปิดผ่าน HTTP server และตรวจสอบไฟล์ seed.json</div>';throw e;}
normalizeState(state);if(!cloudMode)year=latestRegistryYear(state,funding);
selected=weeklyColdIntent?.reportId||state.loadedScope?.reportId||state.reports.find(r=>r.end)?.id||state.reports[0]?.id;
const report=()=>state.reports.find(r=>r.id===selected)||{id:'EMPTY',year,funding,title:'ยังไม่มีรายงาน',entries:{},snapshots:{},locked:true};
const latestScopeReport=()=>state.reports.filter(r=>reportMatchesScope(state,r,year,funding)).sort((a,b)=>(b.end||b.reference||'').localeCompare(a.end||a.reference||''))[0];
const toast=(text,error=false)=>{const t=$('#toast');t.textContent=text;if(error)operationFeedback('error',{problem:Error(text)});else if(/บันทึก|ยืนยัน.*แล้ว|ตรวจ.*แล้ว|นำเข้า.*แล้ว/.test(text))operationFeedback('success',{title:/รอส่ง|บนเครื่อง/.test(text)?'บันทึกบนเครื่องแล้ว · รอส่งฐานข้อมูล':'บันทึกสำเร็จ',detail:text});t.style.background=error?'#a74d43':'#173f34';t.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.style.display='none',5000);};
function singleModalCloseTarget(dialog){
 const close=dialog.querySelector('[data-close]');if(!close||close.disabled||!close.getClientRects().length)return null;
 const potential='a[href],area[href],button,input,select,textarea,summary,iframe,object,embed,audio[controls],video[controls],[tabindex],[contenteditable]:not([contenteditable="false"])';
 const hasOther=[...dialog.querySelectorAll(potential)].some(el=>el!==close&&(el.tabIndex>=0||!el.hasAttribute('tabindex')&&el.isContentEditable&&!el.parentElement?.isContentEditable)&&!el.matches(':disabled')&&!el.closest('[inert],[hidden]')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
 return hasOther?null:close;
}
function keepSingleCloseTabStop(event){
 const dialog=event.currentTarget;
 if(event.key!=='Tab'||event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||!dialog.open||!event.target.matches('[data-close]'))return;
 // A one-control native dialog sends Tab to browser chrome before wrapping.
 if(singleModalCloseTarget(dialog)===event.target)event.preventDefault();
}
const KEEP_PAID_EDIT_FORM_OPEN=Symbol('paid-edit-first-confirmation');
function modal(title,html,submit){$('#modal').addEventListener('keydown',keepSingleCloseTabStop);$('#modal').style.width='';html=html.replace(/<form(?![^>]*novalidate)/g,'<form novalidate');$('#modal-content').innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${renderModalAction('close',{hook:'data-close',iconOnly:true})}</div><div class="dialog-body">${html}</div>`;$('#modal').showModal();for(const cancel of $$('#modal [data-modal-cancel]'))cancel.onclick=()=>{if(!cancel.closest('form')?.matches('[aria-busy=true]'))$('#modal').close();};$('#modal').scrollTop=0;$('#modal-content').scrollTop=0;$('#modal .dialog-body').scrollTop=0;bindThaiDates($('#modal-content'));mountMobileInputs();mountContractFooter();bindClearSearches($('#modal-content'));mountReadTables($('#modal-content'));mountResponsiveRows();if(!$('#modal').contains(document.activeElement))$('#modal [data-close]')?.focus({preventScroll:true});$('[data-close]').onclick=()=>{if($('#modal form')?.getAttribute('aria-busy')!=='true')$('#modal').close();};const f=$('#modal form');let submitting=false;if(f&&submit)f.onsubmit=async e=>{e.preventDefault();if(submitting||f.hasAttribute('data-save-reconciliation'))return;const invalid=[...f.querySelectorAll('input,select,textarea')].find(x=>(x.required&&!x.value.trim())||(x.type==='number'&&x.value!==''&&(!Number.isFinite(+x.value)||(x.min!==''&&+x.value<+x.min)||(x.max!==''&&+x.value>+x.max))));if(invalid){showFormError(f,'กรุณากรอกข้อมูลให้ครบและอยู่ในช่วงที่กำหนด',invalid);return;}const b=[...f.elements].find(x=>x.type==='submit');submitting=true;f.setAttribute('aria-busy','true');if(b)b.disabled=true;const cancel=$('#modal [data-cancel-contract]')||f.querySelector('[type=button]');if(cancel)cancel.disabled=true;let status=f.querySelector('.form-status');if(!status){status=document.createElement('p');status.className='form-status hint';status.setAttribute('role','status');f.append(status);}status.textContent=f.id==='contract-form'?'':'กำลังบันทึก กรุณารอสักครู่…';const values=new FormData(f);await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));try{if(f.hasAttribute('data-confirm-save')&&!await askActionConfirmation($('#modal'),{title:'ยืนยันการบันทึก',message:'<p>ตรวจข้อมูลในฟอร์มแล้วกดยืนยันเพื่อบันทึกการแก้ไข</p>',confirmText:'ยืนยันการบันทึก',opener:b}))return;if((await submit(values))!==KEEP_PAID_EDIT_FORM_OPEN)$('#modal').close();}catch(err){showFormError(f,err.message);}finally{submitting=false;f.removeAttribute('aria-busy');status.textContent='';if(b)b.disabled=f.hasAttribute('data-save-reconciliation');if(cancel)cancel.disabled=false;}};}
let thaiCalendar;
function bindThaiDates(root=document){root.querySelectorAll('input[type=date]').forEach(input=>{if(input.dataset.thaiDate)return;input.dataset.thaiDate='true';const wrap=document.createElement('span');wrap.className='thai-date-field';input.replaceWith(wrap);wrap.append(input);const display=document.createElement('span');display.className='thai-date-text';display.setAttribute('aria-hidden','true');wrap.append(display);const refresh=()=>{display.textContent=input.value?new Date(input.value+'T00:00:00Z').toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'เลือกวันที่ (พ.ศ.)';};input.addEventListener('input',refresh);input.addEventListener('change',refresh);if(!input.readOnly){input.addEventListener('click',e=>{e.preventDefault();openThaiCalendar(input);});input.addEventListener('keydown',e=>{if(e.key==='Tab')return;e.preventDefault();openThaiCalendar(input);});}refresh();});}
function openThaiCalendar(input){thaiCalendar?.destroy();const dummy=document.createElement('input');dummy.type='hidden';dummy.hidden=true;dummy.tabIndex=-1;dummy.dataset.pnCalendarAnchor='';dummy.setAttribute('aria-hidden','true');const host=input.closest('dialog')?.querySelector('#modal-content')||document.body;host.append(dummy);const place=fp=>{const r=input.getBoundingClientRect(),el=fp.calendarContainer;el.style.position='fixed';el.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-el.offsetHeight-8))+'px';el.style.left=Math.max(8,Math.min(r.left,innerWidth-el.offsetWidth-8))+'px';},onResize=()=>{if(thaiCalendar?.isOpen)place(thaiCalendar);},cleanup=()=>{window.removeEventListener('resize',onResize);dummy.remove();},restore=()=>{cleanup();input.focus();},thaiYear=(_,__,fp)=>{fp.currentYearElement.value=String(fp.currentYear+543);fp.currentYearElement.setAttribute('aria-label','ปี พ.ศ.');},fp=datePickerFactory(dummy,{locale:{...thaiDateLocale.Thai,scrollTitle:'เลื่อนเพื่อเปลี่ยนค่า',toggleTitle:'คลิกเพื่อเปลี่ยนค่า',yearAriaLabel:'ปี พ.ศ.',monthAriaLabel:'เดือน'},ariaDateFormat:'j F Y',formatDate:(date,format,locale)=>format==='j F Y'?date.toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric'}):datePickerFactory.formatDate(date,format,locale),disableMobile:true,clickOpens:false,positionElement:input,appendTo:host,position:place,defaultDate:input.value||today(),dateFormat:'Y-m-d',minDate:input.min||undefined,maxDate:input.max||undefined,onReady:[thaiYear,(_,__,fp)=>{fp.calendarContainer.classList.add('thai-owned-calendar');fp.calendarContainer.setAttribute('role','dialog');fp.calendarContainer.setAttribute('aria-label','เลือกวันที่ พ.ศ.');for(const [cls,label]of [['flatpickr-prev-month','เดือนก่อน'],['flatpickr-next-month','เดือนถัดไป']]){const b=fp.calendarContainer.querySelector('.'+cls);b.setAttribute('role','button');b.setAttribute('tabindex','0');b.setAttribute('aria-label',label);b.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();b.dispatchEvent(new MouseEvent('click',{bubbles:true}));}};}const footer=document.createElement('div');footer.className='calendar-footer';footer.innerHTML='<button type="button" class="btn" data-calendar-clear>ล้างวันที่</button><button type="button" class="btn" data-calendar-close>ปิด</button>';fp.calendarContainer.append(footer);footer.querySelector('[data-calendar-clear]').onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));fp.close();};footer.querySelector('[data-calendar-close]').onclick=()=>fp.close();const year=fp.currentYearElement;year.addEventListener('increment',e=>{e.stopImmediatePropagation();fp.changeYear(fp.currentYear+(e.delta||0));thaiYear(null,null,fp);},true);year.addEventListener('keyup',e=>e.stopPropagation());year.addEventListener('change',e=>{e.stopImmediatePropagation();const y=+year.value;if(y>=2443&&y<=2743)fp.changeYear(y-543);thaiYear(null,null,fp);},true);year.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','Enter'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Enter'){const y=+year.value;if(y>=2443&&y<=2743)fp.changeYear(y-543);}else fp.changeYear(fp.currentYear+(e.key==='ArrowUp'?1:-1));thaiYear(null,null,fp);}},true);fp.calendarContainer.querySelector('.numInputWrapper').setAttribute('aria-label','ปี พ.ศ.');fp.calendarContainer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();fp.close();}});}],onOpen:[thaiYear,(_,__,fp)=>{place(fp);window.addEventListener('resize',onResize);fp.selectedDateElem?.focus();}],onYearChange:thaiYear,onMonthChange:thaiYear,onChange:dates=>{if(dates[0]){const d=dates[0];input.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}},onClose:restore,onDestroy:cleanup});thaiCalendar=fp;fp.open();}

const buttons=(label,kind='save')=>`<div class="dialog-actions">${renderModalAction('cancel',{hook:'data-modal-cancel'})}${renderModalAction(kind,{label:label||(kind==='save'?'บันทึกข้อมูล':undefined),type:'submit'})}</div>`;
const field=(label,name,value='',type='text',extra='')=>`<label class="field ${type==='textarea'?'wide':''}">${label}${type==='textarea'?`<textarea class="resize-none" name="${name}" ${extra}>${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" ${type==='number'?'inputmode="'+(['year','duration','days','usefulLifeYears'].includes(name)?'numeric':'decimal')+'" enterkeyhint="next"':type==='search'?'inputmode="search" enterkeyhint="search" autocomplete="off"':''} ${extra}>`}</label>`;
const selectField=(label,name,options,value)=>`<label class="field">${label}<select name="${name}">${options.map(o=>`<option value="${esc(o.value??o)}" ${String(o.value??o)===String(value)?'selected':''}>${esc(o.label??o)}</option>`).join('')}</select></label>`;
let searchTimer;
let mutationTail=Promise.resolve(),pendingWrites=0,lastSavedAt,scopeLoading=false,scopeRequest=0;const editDrafts=(()=>{try{return new Map(JSON.parse(localStorage.getItem('pn-weekly-pending-edits')||'[]').map(([key,x])=>[key,{...x,error:'มีค่าค้างจากครั้งก่อน กรุณาตรวจสอบแล้วลองบันทึกอีกครั้ง'}]));}catch{return new Map();}})();
const tableSelections=new Map();
function tableModel(key){if(!tableSelections.has(key))tableSelections.set(key,{mode:'all',excluded:[],active:false});return tableSelections.get(key);}
function selectionFor(key,ids){const m=tableModel(key);return !m.active?ids.map(String):selectedIds(m,ids.map(String));}
function requiredRegistryExport(){const rows=registryExportRecords();if(!rows.length)throw Error('กรุณาเลือกรายการที่จะส่งออก');return rows;}
function registryExportRecords(){const rows=registryVisibleRecords().filter(r=>(!budgetFilter||(r.budgetAccount||'ยังไม่ระบุ')===budgetFilter)&&(!query||[r.sourceId,r.contract,r.title,r.workCode,r.budgetAccount,r.contractorRaw,r.contractorName,...personnelNames(state,r)].join(' ').toLowerCase().includes(query.toLowerCase()))),ids=new Set(selectionFor('registry:'+funding+':'+year,rows.map(r=>r.id)));return rows.filter(r=>ids.has(r.id));}
function setSharedContractStage(value){dashboardStage=value;if(view!=='weekly')return;query=$('#search')?.value??query;if(value==='paid')filterUnconfirmed=false;}
function reportRowsMatching(rows,{omitStatus=false}={}){if(view==='weekly'){const current=report(),idx=sharedIndex(current.reference||current.end||today()),filters=sharedContractFilters();if(omitStatus)filters.status='all';return rows.filter(row=>idx.matches(row,filters)&&(!filterUnconfirmed||!row.e?.confirmed&&weeklyReviewEligible(row.e)));}return rows.filter(({p,e})=>{const workTypeId=p.workTypeId||state.projects.find(x=>x.id===p.id)?.workTypeId||'';return(view!=='weekly'||advancedFilterMatch(p))&&(!filterUnconfirmed||!e.confirmed)&&(filter==='all'||(filter==='expired'?weeklyExpired(p,e,report().reference||report().end):filter===statusKey(e)))&&(!budgetFilter||(state.contractRegistry.find(r=>r.projectId===p.id)?.budgetAccount||'ยังไม่ระบุ')===budgetFilter)&&(!category||(category==='__none__'?!workTypeId:workTypeId===category))&&(!query||[p.title,p.contract,p.contractor,p.id].join(' ').toLowerCase().includes(query.toLowerCase()));});}
document.addEventListener('click',event=>{const button=event.target.closest('[data-dashboard-work-type]');if(!button)return;category=category===button.dataset.dashboardWorkType?'':button.dataset.dashboardWorkType;filter='all';page=1;render();requestAnimationFrame(()=>$('#app .table-card')?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));});
function selectedReport(){const r=clone(report()),ids=new Set(selectionFor('weekly:'+selected,rowsFor({...state,activeFunding:funding},r,year).map(x=>x.p.id)));r.entries=Object.fromEntries(Object.entries(r.entries).filter(([id])=>ids.has(id)));return r;}
const selectionAdapters=new Map();
function mountSelections(){for(const table of $$('table[data-selection-key]')){if(table.dataset.selectionMounted)continue;table.dataset.selectionMounted='true';const key=table.dataset.selectionKey,ids=JSON.parse(table.dataset.selectionIds||'[]').map(String),head=document.createElement('th'),all=document.createElement('input');all.type='checkbox';all.setAttribute('aria-label','เลือกทั้งหมดทุกหน้าตามตัวกรอง');const allTarget=document.createElement('label');allTarget.className='row-select-target';allTarget.append(all);head.append(allTarget);table.tHead?.rows[0]?.prepend(head);const toolbar=document.createElement('div');toolbar.className='selection-toolbar';toolbar.dataset.selectionFor=key;toolbar.innerHTML=selectionToolbarMarkup(key,key.startsWith('weekly:')&&report().locked);const owner=key.startsWith('registry:')?$('#registry-control-tools'):key.startsWith('weekly:')?$('#weekly-control-tools'):null;if(owner)owner.append(toolbar);else table.closest('.table-scroll').before(toolbar);const toolbarAll=toolbar.querySelector('[data-select-all]');const paint=()=>{const model=tableModel(key),active=!!model.active,chosen=active?selectedIds(model,ids):[],complete=ids.length>0&&chosen.length===ids.length;table.classList.toggle('selection-active',active);requestAnimationFrame(pinIdentityColumns);if(key.startsWith('weekly:'))requestAnimationFrame(syncWeeklyArchivedCards);if(key.startsWith('p301:'))requestAnimationFrame(syncAssetPreviewCards);toolbar.classList.toggle('is-selecting',active);toolbar.querySelector('[data-selection-mode] [data-management-label]').textContent=active?'ยกเลิกการเลือก':'จัดการ';for(const box of [all,toolbarAll]){box.checked=complete;box.indeterminate=chosen.length>0&&!complete;}toolbar.querySelector('[role=status]').textContent=active?`เลือก ${chosen.length} / ${ids.length} รายการ · ทุกหน้าตามตัวกรอง`:'';for(const row of table.tBodies[0]?.rows||[]){const box=row.querySelector('[data-row-selector]');if(box)box.checked=chosen.includes(String(row.dataset.selectId||row.dataset.registryRow||row.dataset.id));}toolbar.querySelectorAll('button:not([data-selection-mode])').forEach(b=>b.disabled=active&&!chosen.length);if(key==='import-registry'&&$('#commit-registry-import'))$('#commit-registry-import').disabled=active&&!chosen.length;if(key==='import-master'&&$('#master-commit'))$('#master-commit').disabled=active&&!chosen.length;if(key==='import-personnel'&&$('#commit-personnel'))$('#commit-personnel').disabled=active&&!chosen.length;};const toggleAll=checked=>{tableSelections.set(key,checked?{mode:'all',excluded:[],active:true}:{mode:'only',ids:[],active:true});paint();};all.onchange=()=>toggleAll(all.checked);toolbarAll.onchange=()=>toggleAll(toolbarAll.checked);for(const row of table.tBodies[0]?.rows||[]){const id=row.dataset.selectId||row.dataset.registryRow||row.dataset.id;if(!id)continue;const label=[...row.cells].slice(0,2).map(c=>c.textContent.trim()).join(' · '),td=document.createElement('td'),box=document.createElement('input');box.type='checkbox';box.dataset.rowSelector='';box.setAttribute('aria-label','เลือกรายการ '+label.slice(0,200));box.onclick=e=>e.stopPropagation();box.onchange=()=>{tableSelections.set(key,{...selectOne(tableModel(key),String(id),box.checked),active:true});paint();};const target=document.createElement('label');target.className='row-select-target';target.append(box);td.append(target);row.prepend(td);}toolbar.querySelector('[data-selection-mode]').onclick=()=>{const active=!!tableModel(key).active;tableSelections.set(key,{mode:active?'all':'only',ids:[],excluded:[],active:!active});paint();};const chosen=()=>selectionFor(key,ids);if(key.startsWith('catalog:')){const main=$('[data-master-csv-export]');if(main)main.onclick=()=>exportSelection(key,chosen());}toolbar.querySelector('[data-selection-export]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>exportSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-review]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>reviewSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-delete]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>deleteSelection(key,chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-confirm]')?.addEventListener('click',event=>withButtonLock(event.currentTarget,()=>confirmWeeklySelection(chosen()),e=>toast(e.message,true)));toolbar.querySelector('[data-selection-edit]')?.addEventListener('click',()=>{const values=chosen();if(values.length!==1)return toast('เลือกรายการเดียวเพื่อแก้ไข',true);amendDialog(values[0]);});paint();}mountReadTables($('#modal-content'));mountResponsiveRows();}
async function exportSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);if(selectionAdapters.has(key)){await selectionAdapters.get(key)(ids);await logActivity('ส่งออกตัวอย่างนำเข้าที่เลือก',[],{count:ids.length});return;}if(key.startsWith('registry:')||key.startsWith('expired:')){const records=registryVisibleRecords().filter(r=>ids.includes(r.id));download(await registryWorkbook(state,records,'system',year),'ทะเบียนที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}else if(key.startsWith('weekly:')){download(xlsxBlob(state,selectedReport(),year),'รายงานที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}else if(key.startsWith('catalog:')){const kind=key.split(':')[1];if(kind==='roadSections'){exportRoads(selectSyncedRoadCatalogRows(highwayState.registryData).filter(r=>ids.includes(String(r.id))));return;}const copy={...state,[kind]:kind==='years'?state.years.filter(y=>ids.includes(String(y))):state[kind].filter(x=>ids.includes(x.id))};download(masterCSV(copy,kind),'ฐานข้อมูล'+masterLabels[kind]+'.csv','text/csv;charset=utf-8');}else if(key==='quality'){download(JSON.stringify(qualityIssues(state,year,funding).filter(x=>ids.includes(qualityReviewKey(x))),null,2),'รายการตรวจที่เลือก.json','application/json');}else{let source=state;if(source.reports.some(r=>ids.includes(r.id)&&(r._unloaded||(r._storedSnapshot&&Object.keys(r.entries||{}).length&&!Object.keys(r.snapshots||{}).length)))){if(!navigator.onLine)throw Error('รายงานบางสัปดาห์ยังไม่ได้เก็บสำหรับออฟไลน์');source=await cloud.loadFullCloud();}download(JSON.stringify(fileDates(reportSelectionBackup(source,ids)),null,2),'รายงานที่เลือก.json','application/json');}await logActivity('ส่งออกรายการที่เลือก',[],{table:key,count:ids.length,ids});toast('ส่งออก '+ids.length+' รายการแล้ว');}
async function reviewSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);if(key==='quality'){await mutate('ยืนยันตรวจประเด็น '+ids.length+' รายการ',s=>{s.settings.qualityReviews||={};for(const id of ids)s.settings.qualityReviews[id]={at:new Date().toISOString()};});return;}const kind=key.startsWith('registry:')?'contractRegistry':key.split(':')[1];await mutate('ยืนยันตรวจข้อมูล '+ids.length+' รายการ',s=>recordReview(s,kind,ids));toast('ยืนยันตรวจแล้ว '+ids.length+' รายการ');}
const loadRegistryDeleteModule=()=>import('./projects-page.js');
/** Confirm exact registry IDs and verify the physical-delete result against a fresh full read. */
function confirmRegistryHardDelete(ids,{opener,key}={}){
 const targetIds=[...ids],bulk=key!==undefined,revision=state.revision;
 const origin={funding,year,view,scopeRequest};
 const records=targetIds.map(id=>state.contractRegistry.find(r=>r.id===id&&!r.deletedAt));
 const sameScope=()=>funding===origin.funding&&year===origin.year&&view===origin.view&&scopeRequest===origin.scopeRequest;
 const ready=(own=0)=>navigator.onLine&&cloudMode&&!scopeLoading&&!syncing&&pendingWrites===own&&!editDrafts.size&&!outbox.some(job=>job.kind!=='activity');
 const refreshText='ข้อมูลเปลี่ยนหรือมีงานรอบันทึก กรุณาโหลดข้อมูลล่าสุดและตรวจรายการก่อนลบ';
 if(!targetIds.length||targetIds.length>20||new Set(targetIds).size!==targetIds.length||records.some(r=>!r))
  return toast('กรุณาเลือกสัญญาที่มีอยู่จริงและไม่ซ้ำกัน 1 ถึง 20 รายการ',true);
 if(!ready()||!Number.isSafeInteger(revision))return toast(refreshText,true);
 const contractLabels=records.map(r=>r.contract).join(', ');
 confirmAction('ยืนยันลบสัญญา '+(bulk?targetIds.length+' รายการ':contractLabels),
  'ลบถาวรจากทะเบียน: '+contractLabels+' · หากมีรายงานหรือประวัติอ้างอิง ระบบจะไม่ลบทั้งชุด',()=>{
  if(!ready()||!sameScope()||state.revision!==revision)throw Error(refreshText);
  return enqueueSave(async()=>{
   if(!ready(1)||!sameScope()||state.revision!==revision)throw Error(refreshText);
   const {executeRegistryHardDelete}=await loadRegistryDeleteModule();
   const verified=await executeRegistryHardDelete({cloud,targetIds,revision,bulk,refreshText,
    isCurrent:()=>ready(1)&&sameScope()&&state.revision===revision});
   state=normalizeState(verified);cloudMode=true;lastSavedAt=new Date();
   try{await cacheWorkspace(state);}catch{storageWarning=true;}
   if(key)tableSelections.delete(key);
   render();toast('ลบสัญญาถาวรแล้ว '+targetIds.length+' รายการ');
  });
 },{opener});
}
async function deleteSelection(key,ids){if(!ids.length)return toast('กรุณาเลือกรายการก่อน',true);if(/^(registry:|expired:)/.test(key))return confirmRegistryHardDelete(ids,{key});const revision=state.revision,weeklyId=key.startsWith('weekly:')?key.slice(7):null,whole=key.startsWith('reports:'),master=key.startsWith('catalog:')?key.split(':')[1]:null,label=master?(masterLabels[master]||'ทางหลวงและตอนควบคุม'):whole?'รายงาน':'รายการในรายงาน';if(master==='roadSections'){if(ids.length===1){toggleHighwayActiveRecord('section',ids[0],false);tableSelections.delete(key);return;}confirmAction('ปิดใช้งาน '+ids.length+' ตอนควบคุมทางหลวง','ซ่อนรายการที่เลือกจากการใช้งานปกติโดยเก็บประวัติและการอ้างอิงทั้งหมดไว้ (Soft Deactivate)',async()=>{if(cloudMode&&navigator.onLine&&!highwayState.isSyntheticFallback&&typeof cloud.toggleHighwayActiveCloud==='function'){for(const id of ids)await cloud.toggleHighwayActiveCloud('section',id,false);await loadHighwayRegistry(true);}else{ensureHighwayRegistrySeed();const now=new Date().toISOString(),chosen=new Set(ids.map(String)),audits=[];highwayState.registryData.sections=(highwayState.registryData.sections||[]).map(item=>{if(!chosen.has(String(item.id)))return item;const beforeDoc=clone(item),updated={...item,isActive:false,updatedAt:now};audits.push({id:'LOCAL-AUDIT-'+uid(),entityKind:'section',entityId:item.id,action:'deactivate',beforeDoc,afterDoc:updated,changedAt:now});return updated;});highwayState.registryData.audit=[...audits,...(highwayState.registryData.audit||[])];}tableSelections.delete(key);render();toast('ปิดใช้งาน '+ids.length+' ตอนควบคุมแล้ว');});return;}confirmAction('ลบ '+ids.length+' '+label,weeklyId?'ลบเฉพาะข้อมูลของรายการที่เลือกในรายงานสัปดาห์นี้ ไม่ลบสัญญาต้นทางหรือรายงานย้อนหลัง':'ลบเฉพาะรายการที่เลือก · รายการที่ยังถูกอ้างอิงจะไม่ถูกลบ · รายงานเดิมเก็บตามกติกา',async()=>{if(navigator.onLine&&!outbox.some(j=>j.kind!=='activity')){const fresh=await cloud.loadActiveCloud();if(fresh.revision!==revision)throw Error('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดล่าสุดและตรวจรายการก่อนลบ');state=fresh;state.importHistoryDeferred=true;cloudMode=true;}await mutate('ลบ '+label+' '+ids.length+' รายการ',s=>{if(master)removeBasicRecords(s,master,ids);else if(whole)removeReports(s,ids);else if(weeklyId){const r=s.reports.find(x=>x.id===weeklyId);if(!r||r.locked||r._unloaded||view!=='weekly'||selected!==weeklyId||s.revision!==revision||ids.some(id=>!r.entries?.[id]||weeklyInlinePaidLocked(r,r.entries[id])))throw Error('รายการเปลี่ยนไปหรือเบิกจ่ายแล้ว กรุณาโหลดข้อมูลล่าสุด');removeReportRows(s,weeklyId,ids);}else removeReportRows(s,selected,ids);},{fileName:'ลบ '+label,format:'CSV'});tableSelections.delete(key);render();});}
function editReportName(pid,supervisor=false){const r=report(),p=projectAt(state,r,pid);if(!p)return;const label=supervisor?'ชื่อผู้ควบคุมงานที่แสดง':'ชื่องานที่แสดง';modal(label+'ในรายงาน · '+p.contract,`<p class="hint">ใช้ในตัวอย่าง PDF, Excel และรูปภาพ ตั้งแต่สัปดาห์นี้เป็นต้นไปจนกว่าจะเปลี่ยนใหม่ ไม่เปลี่ยนชื่อจริงในทะเบียน</p><form>${field(label,'displayTitle',supervisor?p.supervisor:p.title,'text','required maxlength="1000"')}${buttons('บันทึกชื่อในรายงาน')}</form>`,f=>mutate('แก้ชื่อที่แสดงในรายงาน '+p.contract,s=>{setReportDisplayName(s,r,pid,String(f.get('displayTitle')).trim(),supervisor);}));}
function reviewLastImport(){const result=state.settings.lastImportResult;if(!result)return;const key=result.key,pending=pendingImportReviewIds(state,key);if(!pending.length)return;const rows=key==='years'?state.years.map(y=>({id:String(y),name:String(y),dataChange:state.settings.yearChanges?.[y]})):state[key]||[];modal('ตรวจผลนำเข้า · '+result.fileName,`<form id="import-review-form">${pending.map(id=>{const r=rows.find(x=>String(x.id)===id);return r?`<section class="review-result-row"><label><input type="checkbox" name="reviewId" value="${esc(id)}" checked> ${esc(r.contract||r.name)}</label>${r.dataChange?.changes?.length?csvChangeHTML(r.dataChange.changes,state):'<p class="sub">ดูรายละเอียดการเปลี่ยนแปลงเพิ่มเติมได้จากประวัติ</p>'}</section>`:'';}).join('')}${buttons('ยืนยันรายการที่ตรวจแล้ว')}</form>`,f=>{const ids=f.getAll('reviewId');if(!ids.length)throw Error('กรุณาเลือกรายการที่ตรวจแล้ว');return mutate('ยืนยันผลนำเข้า '+ids.length+' รายการ',s=>recordReview(s,key,ids));});}
function changeReviewDialog(id){let kind='contractRegistry',r=state.contractRegistry.find(x=>x.id===id);if(!r)for(const key of Object.keys(masterLabels).filter(x=>x!=='years')){r=state[key]?.find(x=>x.id===id);if(r){kind=key;break;}}if(!r&&state.years.includes(+id)){kind='years';r={id,name:String(id),dataChange:state.settings.yearChanges?.[id]};}if(!r)return;const change=r.dataChange;modal('ตรวจการเปลี่ยนแปลง · '+(r.contract||r.name),`${change?.changes?.length?csvChangeHTML(change.changes,state):'<p>รายการนี้ถูกเพิ่มหรือเปลี่ยนแปลงก่อนเริ่มเก็บรายละเอียดรายช่อง สามารถดูประวัติการนำเข้าเดิมได้จากประวัติการเปลี่ยนแปลง</p>'}<p class="sub">${esc(change?.source||'')}</p><form>${buttons('ยืนยันตรวจแล้ว')}</form>`,()=>mutate('ยืนยันตรวจ '+(r.contract||r.name),s=>recordReview(s,kind,[id])));$('#modal .csv-diff')?.setAttribute('open','');}

let outbox=await readOutbox(),syncing=false,syncError='',outboxConflict=null;
async function saveLocalJob(before,next,delta,action,source,edit,kind='mutation',extra={}){const job={id:uid(),at:new Date().toISOString(),kind,base:deltaBase(before,delta),delta,action,source,edit,scope:{funding,year},...extra};const jobs=[...outbox,job];await writeOfflineBundle(next,jobs,outbox);outbox=jobs;return job;}
async function logActivity(action,changes=[],details={}){try{changes=changes.filter(c=>!c.path.split(' / ').includes('dataChange')&&c.path.split(' / ').at(-1)!=='fingerprint');const event={id:uid(),at:new Date().toISOString(),action,changes,details};const job={id:event.id,kind:'activity',event},previous=outbox;outbox=[...outbox,job];await writeOfflineBundle(state,outbox,previous);updateSaveStatus();if(navigator.onLine&&!syncing)void flushOutbox();}catch(e){syncError='เก็บประวัติรอส่งบนเครื่องไม่สำเร็จ: '+e.message;updateSaveStatus();}}
async function flushOutbox(){if(syncing||!navigator.onLine||!outbox.length)return;syncing=true;syncError='';outboxConflict=null;updateSaveStatus();try{let remote;while(outbox.length){const job=outbox[0];if(job.kind==='activity'){const recorded=await cloud.activityCloud(job.event);if(Array.isArray(state.importHistory)&&recorded.changes&&!state.importHistory.some(r=>r.id===recorded.id))state.importHistory=[recorded,...state.importHistory];const previous=outbox;outbox=outbox.slice(1);await writeOfflineBundle(state,outbox,previous);continue;}if(!remote){remote=await (job.source?.format==='JSON'?cloud.loadFullCloud():cloud.loadActiveCloud());normalizeState(remote);}const rebased=rebaseOfflineDelta(job.base,remote,job.delta),conflicts=rebased.conflicts;if(job.edit&&!job.lifecycleConfirmed&&remote.reports.find(r=>r.id===job.edit.reportId)?.locked){const old=job.base.reports?.find(r=>r.id===job.edit.reportId)?.entries?.[job.edit.id]||{},local=job.delta.collections.reports?.upsert?.find(r=>r.id===job.edit.reportId)?.entries?.[job.edit.id]||{},patch=Object.fromEntries(['plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'].filter(k=>canonicalData(old[k])!==canonicalData(local[k])).map(k=>[k,local[k]]));if(Object.keys(patch).length){job.amendOnReview={reportId:job.edit.reportId,patch:{[job.edit.id]:patch}};conflicts.push('รายงานถูกปิดแล้ว ต้องยืนยันแก้ไขย้อนหลัง');}}if(conflicts.length){outboxConflict={job,remote,rebased};syncError='ข้อมูลขัดแย้ง '+conflicts.length+' ช่อง — โปรดตรวจงานรอส่ง';break;}const target=applyDeltaToState(remote,rebased.changes),delta=workspaceChanges(remote,target);let receipt;if(!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){receipt={revision:remote.revision};}else if(job.kind==='amendment'){const same=Object.entries(job.patch).every(([id,patch])=>Object.entries(patch).every(([k,v])=>canonicalData(remote.reports.find(r=>r.id===job.reportId)?.entries?.[id]?.[k])===canonicalData(v)));receipt=same?{revision:remote.revision}:await cloud.amendCloud(job.reportId,job.patch,remote.revision);remote=await cloud.loadActiveCloud();}else if(job.source){receipt=job.source.format==='JSON'?await cloud.importCloud(target,remote.revision,job.source):await cloud.importChangesCloud(delta,remote.revision,job.source);}else if(job.edit){const {reportId,id}=job.edit,rest={...delta,collections:{...delta.collections}};delete rest.collections.reports;receipt=await cloud.saveEntryCloud(reportId,id,target.reports.find(r=>r.id===reportId).entries[id],rest,remote.revision,job.action);}else receipt=await cloud.patchCloud(delta,remote.revision,job.action);if(job.kind!=='amendment')remote={...target,revision:receipt.revision};if(!job.source)await cloud.activityCloud({id:job.id,at:job.at,action:job.action,changes:importChanges(job.base,deltaBase(job.kind==='amendment'?remote:target,job.delta)),details:{offline:true}});const previous=outbox;outbox=outbox.slice(1);await writeOfflineBundle(state,outbox,previous);}if(!outbox.length&&remote){state=await cloud.loadCloud({funding,year,reportId:selected});normalizeState(state);selected=state.loadedScope?.reportId||selected;cloudMode=true;lastSavedAt=new Date();await cacheWorkspace(state);render();}else if(!outbox.length)cloudMode=true;}catch(e){syncError=e.message;}finally{syncing=false;updateSaveStatus();}}
/** Dismiss a read-only dialog and restore focus to its connected, enabled opener. @param {HTMLDialogElement} dialog @param {?HTMLElement} opener @returns {void} */
function closeReadDialog(dialog,opener){
 dialog.close();
 if(opener?.isConnected&&!opener.matches(':disabled'))opener.focus({preventScroll:true});
}
/** Use the same close and focus path for Escape and the close button of a read-only reference. @param {?HTMLElement} opener @returns {void} */
function bindReadDialogClose(opener){
 if(typeof opener?.focus!=='function')return;
 const dialog=$('#modal'),close=dialog.querySelector('[data-close]');
 close.dataset.escapeRead='';close.onclick=()=>closeReadDialog(dialog,opener);
}
/** @param {Event} event Dismiss read-only dialogs without discarding form edits. @returns {void} */
function handleOperationalModalCancel(event){
 event.preventDefault();
 const dialog=event.currentTarget;
 if(dialog.querySelector('form,dialog[open],button[aria-busy="true"]'))return;
 const closeOnEscape=dialog.querySelector('[data-escape-read],[data-outbox-panel],.pn-weekly-detail-actions,.report-preview--document,[data-archive-row-detail],.dialog-body > .contract-dossier');
 if(closeOnEscape||singleModalCloseTarget(dialog)){
  // Use the same close button so native dialog focus restoration is retained.
  dialog.querySelector('[data-close]')?.click();
 }
}
function outboxDialog(){modal('งานรอส่งฐานข้อมูล',`<p role="status" data-outbox-panel>${esc(syncError||'ข้อมูลที่บันทึกบนอุปกรณ์นี้')}</p>${outboxConflict?`<h3>ค่าบนฐานข้อมูลที่เปลี่ยนไป</h3>${csvChangeHTML(importChanges(outboxConflict.job.base,deltaBase(outboxConflict.remote,outboxConflict.job.delta)))}<h3>ค่าที่รอส่งจากเครื่องนี้</h3>${csvChangeHTML(importChanges(outboxConflict.job.base,deltaBase(applyDeltaToState(outboxConflict.remote,outboxConflict.rebased.changes),outboxConflict.job.delta)))}`:''}<ul>${outbox.map(j=>`<li>${esc(j.action||j.event?.action||'บันทึกข้อมูล')} · ${esc(new Date(j.at||j.event?.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}))}</li>`).join('')}</ul><p class="hint">ข้อมูลขัดแย้งจะไม่ถูกเขียนทับอัตโนมัติ ดาวน์โหลดสำเนารวมก่อนทบทวนกับข้อมูลล่าสุด</p><div class="dialog-actions"><button type="button" class="btn" id="outbox-backup">สำรองงานในเครื่อง</button><button type="button" class="btn" id="outbox-restore">กู้คิวจากไฟล์</button><button type="button" class="btn primary" id="outbox-retry">ลองส่งอีกครั้ง</button>${outboxConflict?'<button type="button" class="btn" id="outbox-use-local">ยืนยันใช้ค่าที่รอส่งในช่องขัดแย้ง</button>':''}${syncError?'<button type="button" class="btn danger" id="outbox-use-server">ใช้ข้อมูลฐานข้อมูลแทนงานรอส่ง</button>':''}</div>`);$$('#modal .csv-diff').forEach(d=>d.open=true);$('#outbox-backup').onclick=()=>download(JSON.stringify({format:'PN-OFFLINE-RECOVERY-V1',workspace:fileDates(state),outbox:fileDates(outbox)},null,2),'PN-offline-'+today()+'.json','application/json');$('#outbox-restore').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{if(outbox.length)throw Error('มีงานรอส่งเดิม กรุณาส่งหรือสำรองและจัดการให้เสร็จก่อนกู้คิวอื่น');const file=input.files[0];if(!file||file.size>30000000)throw Error('ไฟล์กู้คิวต้องไม่เกิน 30 MB');const data=JSON.parse(await file.text());if(data.format!=='PN-OFFLINE-RECOVERY-V1'||!Array.isArray(data.outbox)||!data.workspace)throw Error('ไม่ใช่ไฟล์กู้คิวออฟไลน์');const workspace=fileDates(data.workspace,true),jobs=fileDates(data.outbox,true);validateLoadedWorkspace(workspace);if(jobs.some(j=>!j.id||!['activity','mutation','amendment'].includes(j.kind)))throw Error('ชนิดงานรอส่งไม่ถูกต้อง');confirmAction('กู้คิวออฟไลน์ '+jobs.length+' รายการ','แทนสำเนาในเครื่องด้วยไฟล์นี้ และเตรียมส่งฐานข้อมูลเมื่อมีอินเทอร์เน็ต ระบบจะตรวจความขัดแย้งก่อนส่ง',async()=>{await writeOfflineBundle(workspace,jobs,[]);state=workspace;outbox=jobs;cloudMode=false;render();if(navigator.onLine)void flushOutbox();});}catch(e){toast(e.message,true);}};input.click();};$('#outbox-use-local')?.addEventListener('click',()=>confirmAction('ยืนยันค่าจากเครื่องนี้','แทนเฉพาะช่องขัดแย้งด้วยค่าที่ตรวจแล้ว ข้อมูลช่องอื่นจากฐานข้อมูลยังคงอยู่',async()=>{const {job,remote,rebased}=outboxConflict;job.delta=rebased.changes;job.base=deltaBase(remote,job.delta);if(job.amendOnReview){job.kind='amendment';job.reportId=job.amendOnReview.reportId;job.patch=job.amendOnReview.patch;job.lifecycleConfirmed=true;delete job.amendOnReview;}await writeOfflineBundle(state,outbox);await flushOutbox();render();}));$('#outbox-use-server')?.addEventListener('click',()=>confirmAction('ยืนยันแทนงานรอส่งด้วยฐานข้อมูล','งานรอส่งในเครื่องจะถูกนำออก ควรดาวน์โหลดสำเนาก่อน ข้อมูลบนฐานข้อมูลจะไม่เปลี่ยน',async()=>{const remote=await cloud.loadFullCloud();await writeOfflineBundle(remote,[],outbox);outbox=[];state=remote;cloudMode=true;syncError='';render();}));$('#outbox-retry').onclick=event=>withButtonLock(event.currentTarget,async()=>{await flushOutbox();$('#modal').close();render();},e=>toast(e.message,true));}
let networkEpoch=0;
async function reconnectWorkspace(){
 const idle=()=>!cloudMode&&navigator.onLine&&!!cloud.config()&&!busy&&!scopePending&&pendingWrites===1
  &&!editDrafts.size&&!outbox.some(j=>j.kind!=='activity')&&!$('#modal[open]');
 if(!idle())return;
 const before=state,startView=view,reportId=selected,epoch=networkEpoch;
 const scope={funding,year,reportId:state.reports.some(r=>r.id===reportId&&reportMatchesScope(state,r,year,funding))?reportId:null};
 const current=()=>idle()&&epoch===networkEpoch&&state===before&&startView===view&&scope.funding===funding
  &&scope.year===year&&reportId===selected;
 try{
  const fresh=await loadWorkspace(scope,{allowRepair:false});
  if(!current())return;
  validateLoadedWorkspace(fresh);
  if(!fresh.loadedScope||fresh.loadedScope.funding!==scope.funding||Number(fresh.loadedScope.year)!==Number(scope.year)
   ||(scope.reportId&&fresh.loadedScope.reportId!==scope.reportId)||Number(fresh.revision)<Number(before.revision)){
   throw Error('ข้อมูลล่าสุดไม่ตรงกับชุดที่เปิดอยู่');
  }
  normalizeState(fresh);
  state=fresh;selected=fresh.loadedScope.reportId||selected;activeRowsCache=undefined;historyCache.clear();
  cloudMode=true;connectionError='';syncError='';
  try{await cacheWorkspace(fresh);}catch{storageWarning=true;}
  if(epoch!==networkEpoch||state!==fresh||view!==startView||editDrafts.size||$('#modal[open]'))return;
  render();
  if(view==='highways'||view==='catalog')void loadHighwayRegistry({force:true,silent:true,renderAfter:true});
  else if(view==='assetHistory')void loadAssetHistory();
 }catch(e){
  if(current()){connectionError=e.message;syncError='ยังโหลดข้อมูลล่าสุดไม่ได้ ข้อมูลบนเครื่องยังอยู่';}
 }finally{updateSaveStatus();}
}
window.addEventListener('online',()=>{void enqueueSave(async()=>{
 if(outbox.some(j=>j.kind!=='activity'))return flushOutbox();
 await reconnectWorkspace();
 if(outbox.length&&cloudMode)await flushOutbox();
});});window.addEventListener('offline',()=>{
 networkEpoch++;cloudMode=false;archiveRowDeleteProbe=null;
 $$('#modal [data-archive-row-delete],#modal [data-archive-delete-submit]').forEach(button=>{button.disabled=true;});
 updateSaveStatus();
});
if('serviceWorker'in navigator)navigator.serviceWorker.register(new URL('app.js?v=27.3.5',appBaseHref()),{type:'module',scope:new URL('./',appBaseHref()).pathname}).then(reg=>{if(!reg)return;
 const show=bindCoherentRefreshNotice(reg,navigator.serviceWorker,$('#pwa-update-status'),PN_OFFLINE_ID);
 let checking=false;const check=()=>{show();if(!navigator.onLine||reg.waiting||reg.installing||checking)return;checking=true;void reg.update().catch(()=>{}).finally(()=>{checking=false;show();});};show();
 reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',show));window.addEventListener('online',check);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
}).catch(e=>{syncError='ติดตั้งการเปิดเว็บออฟไลน์ไม่สำเร็จ: '+e.message;updateSaveStatus();});
function enqueueSave(task){pendingWrites++;updateSaveStatus();const job=mutationTail.then(task);mutationTail=job.catch(()=>{});return job.finally(()=>{pendingWrites--;updateSaveStatus();});}
function mutate(action,fn,importSource,afterSave,edit,requireOnline=false,onStage){return enqueueSave(()=>runMutation(action,fn,importSource,afterSave,edit,requireOnline,onStage));}
async function runMutation(action,fn,importSource,afterSave,edit,requireOnline,onStage){busy=true;let receipt='acknowledged';try{if(requireOnline&&(!cloudMode||!navigator.onLine||outbox.some(j=>j.kind!=='activity')))throw Error('เชื่อมต่อฐานข้อมูลและส่งงานที่ค้างให้เสร็จ เพื่อตรวจผู้รับจ้างก่อนนำเข้า');if(importSource?.format==='JSON'&&cloudMode&&state.loadedScope){state=await cloud.loadActiveCloud();state.importHistoryDeferred=true;}const before=state;const next=edit?{...state,audit:[...state.audit],reports:state.reports.map(r=>r.id===edit.reportId?{...r,entries:{...r.entries,[edit.id]:{...r.entries[edit.id]}}}:r),projects:state.projects.map(p=>p.id===edit.id?{...p}:p),contractRegistry:state.contractRegistry.map(r=>r.projectId===edit.id?{...r}:r)}:cloneForMutation(state);fn(next);if(next.projects.some(p=>p.category==='UNCATEGORIZED')&&!next.categories.some(c=>c.id==='UNCATEGORIZED'))next.categories.push({id:'UNCATEGORIZED',name:'ยังไม่ระบุหมวดเดิม'});if(!edit)normalizeState(next);validateRegistryRelations(next);validateWorkCodeCatalog(next);if(importSource&&importSource.format!=='JSON'){const delta=workspaceChanges(before,next);if(!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){state=before;afterSave?.();render();return;}}next.audit.unshift({id:uid(),at:new Date().toISOString(),action});next.audit=next.audit.slice(0,2000);if(importSource&&!cloudMode)recordImport(state,next,importSource);if(!cloudMode||!navigator.onLine||outbox.some(j=>j.kind!=='activity')){const delta=workspaceChanges(before,next);if(onStage&&!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){afterSave?.();return 'unchanged';}if(Object.keys(delta.collections).length||Object.keys(delta.values).length){await saveLocalJob(before,next,delta,action,importSource,edit);onStage?.('queued');}state=next;afterSave?.();render();if(!onStage)toast('บันทึกบนเครื่องแล้ว — รอส่งฐานข้อมูล');if(navigator.onLine)void flushOutbox();return onStage?'queued':undefined;}if(cloudMode){const delta=workspaceChanges(before,next);if(!importSource&&!Object.keys(delta.collections).length&&!Object.keys(delta.values).length){afterSave?.();return onStage?'unchanged':undefined;}let entryDelta;if(edit){entryDelta={...delta,collections:{...delta.collections}};delete entryDelta.collections.reports;}const expectedRevision=state.revision||0;onStage?.('request');const result=await (async()=>edit?await cloud.saveEntryCloud(edit.reportId,edit.id,next.reports.find(r=>r.id===edit.reportId).entries[edit.id],entryDelta,state.revision||0,action):importSource?(importSource.format==='JSON'?await cloud.importCloud(next,state.revision||0,importSource):await cloud.importChangesCloud(delta,state.revision||0,importSource)):await cloud.patchCloud(delta,expectedRevision,action))().catch(async e=>{if(onStage){if(!(e.code&&e.status>=400&&e.status<500&&e.status!==408&&e.status!==429))onStage('uncertain');throw e;}if(!['TypeError','AbortError','TimeoutError'].includes(e.name))throw e;if(requireOnline)throw Error('ยังยืนยันผลการนำเข้าไม่ได้ กรุณาโหลดทะเบียนและตรวจผลก่อนลองอีกครั้ง');await saveLocalJob(before,next,delta,action,importSource,edit);cloudMode=false;receipt='unconfirmed';syncError='ยังยืนยันการเชื่อมต่อไม่ได้ งานถูกเก็บรอส่งแล้ว';return {revision:state.revision};});if(receipt==='acknowledged'){if(onStage&&(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!Number.isSafeInteger(result?.revision)||result.revision!==expectedRevision+1||result.error!=null||result.code!=null||result.ok===false||result.success===false)){onStage('uncertain');throw Error('ระบบยังไม่ยืนยันผลบันทึก กรุณาโหลดทะเบียนก่อนลองอีกครั้ง');}onStage?.('acknowledged');}if(result.auditEntry)next.audit=[result.auditEntry,...state.audit].slice(0,2000);if(result.importRun&&Array.isArray(state.importHistory))next.importHistory=[result.importRun,...state.importHistory];if(result.document)Object.assign(next,result.document);next.revision=result.revision;}if(!cloudMode)next.revision=(state.revision||0)+1;if(importSource?.format==='JSON'){delete next.importHistory;next.importHistoryDeferred=true;}try{const cache=await cacheWorkspace(next,cloudMode?undefined:(state.revision||0));storageWarning=cache?.durable===false;}catch(e){if(!cloudMode)throw Error('พื้นที่จัดเก็บเต็ม กรุณาสำรองข้อมูลหรือต่อ Supabase');toast('บันทึกบน Supabase แล้ว แต่สำรองบนอุปกรณ์ไม่สำเร็จ',true);}state=next;lastSavedAt=new Date();if(!importSource&&cloudMode)void logActivity(action,importChanges(before,next));if(importSource)importHistoryPage=1;afterSave?.();if(edit&&view==='weekly'&&selected===edit.reportId)updateWeeklyRowDOM(edit.id);else render();if(!onStage)toast(storageWarning&&!cloudMode?'ข้อมูลอยู่ชั่วคราว กรุณาสำรองก่อนปิดหน้านี้':outbox.some(j=>j.kind!=='activity')?'บันทึกบนเครื่องแล้ว — รอส่ง':'บันทึกเรียบร้อย',storageWarning&&!cloudMode);return onStage?receipt:undefined;}finally{busy=false;}}
function persistEdits(){try{localStorage.setItem('pn-weekly-pending-edits',JSON.stringify([...editDrafts]));}catch{storageWarning=true;}}
function updateSaveStatus(){const banner=$('#sync-status');if(banner){banner.hidden=!syncError&&!syncing&&!outbox.length&&navigator.onLine;banner.textContent=syncError|| (syncing?'กำลังส่งงานรอคิว…':outbox.length?'บันทึกบนเครื่องแล้ว · รอส่ง '+outbox.length+' รายการ':!navigator.onLine?'ออฟไลน์ · บันทึกงานไว้บนเครื่องได้':'');banner.classList.toggle('warn',!!syncError||!!outbox.length);}const el=$('#save-status');if(!el)return;const failed=[...editDrafts.values()].filter(x=>x.error).length,unsent=[...editDrafts.values()].filter(x=>!x.token).length;el.textContent=failed?`บันทึกไม่สำเร็จ ${failed} ช่อง — ค่าที่กรอกยังอยู่`:scopeLoading?'กำลังโหลดรายงาน…':pendingWrites?`กำลังบันทึก ${pendingWrites} รายการ…`:unsent?'มีค่าที่กำลังแก้ไข ยังไม่ได้บันทึก':!cloudMode&&cloud.config()?'ออฟไลน์ — ค่าที่แก้จะค้างรอส่ง':lastSavedAt&&view!=='projects'?'บันทึกแล้ว '+lastSavedAt.toLocaleTimeString('th-TH',{timeZone:'Asia/Bangkok'}):'';el.closest('.save-status-bar')?.toggleAttribute('hidden',!el.textContent&&!failed);$('#retry-edits')?.toggleAttribute('hidden',!failed);$('#discard-edits')?.toggleAttribute('hidden',!failed);if($('#discard-edits'))$('#discard-edits').disabled=pendingWrites>0;if($('#save-weekly-drafts'))syncWeeklyUpdateButton();}
function restoreEdits(){for(const tr of $$('tr[data-id]')){const id=tr.dataset.id;let hasDraft=false;const r=report(),e={...(r?.entries?.[id]||{})};for(const input of tr.querySelectorAll('[data-entry]')){const key=selected+'|'+id+'|'+input.dataset.entry,draft=editDrafts.get(key);if(draft){hasDraft=true;if(input.type==='checkbox')input.checked=draft.value;else input.value=draft.value;e[input.dataset.entry]=draft.value;if(draft.error)input.setAttribute('aria-invalid','true');}}if(hasDraft){const st=statusKey(e);tr.className=st==='paid'?'paid':st==='deliver'?'waiting-delivery':st==='pay'?'waiting-payment':'';}}updateSaveStatus();}

let registrySyncRunning=false,registrySyncFailure='';
async function synchronizeReport(id=selected){
 const r=state.reports.find(r=>r.id===id);if(registrySyncRunning||!r||r.id==='EMPTY'||r._unloaded||!reportMatchesScope(state,r,year,funding))return;
 if(state.loadedScope&&(state.loadedScope.year!==year||state.loadedScope.funding!==funding))return;
 const a=reportLinkAudit(state,r,year,funding);if(!a.missing.length){registrySyncFailure='';return;}
 if(a.duplicates.length||a.unresolved.length||a.outside.length){registrySyncFailure='เชื่อมโยงไม่สำเร็จ: พบรายการซ้ำหรืออ้างอิงไม่ครบ กรุณาเปิดไอคอนลิงก์เพื่อตรวจสอบ';return;}
 registrySyncRunning=true;
 try{await mutate('เชื่อมโยงสัญญาเข้ารายงานอัตโนมัติ',s=>{fillMissingReportContracts(s,id,{automatic:true});},{format:'CSV',fileName:'เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'});registrySyncFailure='';}
 catch(e){registrySyncFailure='เชื่อมโยงสัญญาไม่สำเร็จ: '+e.message;}
 finally{registrySyncRunning=false;}
}

async function runEnsureScope(reportId,syncReport){await mutationTail;if(!navigator.onLine&&state.loadedScope&&(state.loadedScope.funding!==funding||state.loadedScope.year!==year)){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;throw Error('ชุดข้อมูลนี้ยังไม่ได้เก็บสำหรับออฟไลน์ กรุณาเปิดขณะมีอินเทอร์เน็ตก่อน');}if(outbox.some(j=>j.kind!=='activity')){if(state.loadedScope&&(state.loadedScope.funding!==funding||state.loadedScope.year!==year)){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;throw Error('มีงานรอส่งในพื้นที่เดิม โปรดส่งหรือสำรองงานก่อนเปลี่ยนชุดข้อมูล');}cloudMode=false;}const target=reportId||(view==='dashboard'?latestScopeReport()?.id:null)||(state.reports.find(r=>r.id===selected&&reportMatchesScope(state,r,year,funding))?.id)||state.reports.find(r=>reportMatchesScope(state,r,year,funding))?.id;const candidate=state.reports.find(r=>r.id===target),needed=candidate?._unloaded||!!(candidate?._storedSnapshot&&Object.keys(candidate.entries||{}).length&&!Object.keys(candidate.snapshots||{}).length);if(needed&&!navigator.onLine){selected=state.loadedScope?.reportId||selected;throw Error('รายงานนี้ยังไม่ได้เก็บข้อมูลครบสำหรับออฟไลน์ กรุณาเปิดขณะมีอินเทอร์เน็ตก่อน');}const different=state.loadedScope&&(state.loadedScope.year!==year||state.loadedScope.funding!==funding);if(cloudMode&&(needed||different||view==='weekly')){const token=++scopeRequest,requestedFunding=funding,requestedYear=year;scopeLoading=true;updateSaveStatus();try{let data;if(needed&&!different&&state.loadedScope){const detail=await (candidate?.locked?loadArchiveRowDeleteDetail(target,state.revision):cloud.loadDetailCloud(target));if(detail?.revision===state.revision&&detail.report)data={...state,reports:state.reports.map(r=>r.id===target?detail.report:r),loadedScope:{...state.loadedScope,reportId:target,previousEntries:detail.previousEntries||{}}};}data||=await loadWorkspace({funding,year,reportId:target});if(token!==scopeRequest||funding!==requestedFunding||year!==requestedYear)return;validateLoadedWorkspace(data);state=data;activeRowsCache=undefined;selected=data.loadedScope?.reportId||target;const cache=await cacheWorkspace(state);storageWarning=cache?.durable===false;}catch(e){if(token===scopeRequest&&state.loadedScope){funding=state.loadedScope.funding;year=state.loadedScope.year;selected=state.loadedScope.reportId;}throw e;}finally{if(token===scopeRequest){scopeLoading=false;updateSaveStatus();}}}if(syncReport&&(['weekly','dashboard'].includes(view)||reportId))await synchronizeReport(target);}

let scopePending;
/** Hydrate the requested scope; read-only consumers can skip automatic membership writes. */
async function ensureScope(reportId,{syncReport=true}={}){
 const key=[funding,year,reportId||'',syncReport].join('|');if(scopePending?.key===key)return scopePending.promise;
 const job={key,promise:runEnsureScope(reportId,syncReport)};scopePending=job;
 try{return await job.promise;}finally{if(scopePending===job)scopePending=undefined;}
}
const previousCache=new WeakMap();
function previousEntry(r,id){let cache=previousCache.get(state);if(!cache){cache=new Map();previousCache.set(state,cache);}if(!cache.has(r.id)){const entries={};for(const x of state.reports.filter(x=>x.id!==r.id&&x.end&&r.start&&x.end<r.start&&(x.funding||'DOH')===(r.funding||'DOH')&&(!x.year||x.year===r.year)).sort((a,b)=>b.end.localeCompare(a.end)))for(const [pid,e]of Object.entries(x.entries))entries[pid]??=e;cache.set(r.id,{...(state.settings.reportBaselines?.[r.id]||{}),...((r.id===state.loadedScope?.reportId?state.loadedScope.previousEntries:state.loadedScope?.latestEntries)||{}),...entries});}const e=cache.get(r.id)[id];return e?{...e,paymentDate:e.paymentDate||parsePaymentDate(e.note)}:undefined;}
let activeRowsCache;const activeRows=()=>activeRowsCache??=rowsFor({...state,activeFunding:funding},report(),year);
function bindCatalogScroll(){const tabs=$('.catalog-tabs');if(!tabs)return;const arrows=$$('[data-catalog-scroll]');const update=()=>{const overflow=tabs.scrollWidth>tabs.clientWidth+2;for(const b of arrows){b.hidden=!overflow;b.disabled=+b.dataset.catalogScroll<0?tabs.scrollLeft<=1:tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-2;}};for(const b of arrows)b.onclick=()=>tabs.scrollBy({left:+b.dataset.catalogScroll*Math.max(160,tabs.clientWidth*.7),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});tabs.addEventListener('scroll',update,{passive:true});tabs.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'});requestAnimationFrame(update);}
function exportRoads(rows){const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';download('\ufeff'+[['หมายเลขทางหลวง','ตอนควบคุม','ชื่อตอน/โครงการ'],...rows.map(r=>[r.routeNumber,r.controlSection,r.sectionName])].map(r=>r.map(q).join(',')).join('\r\n'),datasetExportStem('ฐานข้อมูลทางหลวง',rows)+'.csv','text/csv;charset=utf-8');}
// Shared search affordance. Dispatch through the existing input/change owners.
function bindClearSearches(root=document){for(const input of root.querySelectorAll('input.search,input[type=search],input[id*="search"],input[list]')){if(input.closest('.search-field,.datalist-field,.pn-smart-choice')||input.type==='hidden'||input.disabled||input.readOnly)continue;const isSearch=input.classList.contains('search')||input.type==='search'||/search/i.test(input.id);const wrap=document.createElement('span');wrap.className=isSearch?('search-box search-field'+(input.classList.contains('search')?' search':'')):'datalist-field';input.before(wrap);let kbd=null;if(isSearch){const icon=document.createElement('span');icon.className='search-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML=smartChoiceSearchIcon;wrap.append(icon);wrap.append(input);kbd=document.createElement('kbd');kbd.className='search-shortcut';kbd.setAttribute('aria-hidden','true');kbd.textContent='/';wrap.append(kbd);}else{wrap.append(input);}const clear=document.createElement('button');clear.type='button';clear.className='search-clear';clear.title=isSearch?'ล้างคำค้น':'ล้างข้อความ';clear.setAttribute('aria-label',clear.title);clear.dataset.clearSearch='true';clear.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';wrap.append(clear);const update=()=>{const hasVal=Boolean(input.value);clear.hidden=!hasVal;if(kbd)kbd.hidden=hasVal;};input.addEventListener('input',update);input.addEventListener('change',update);input.addEventListener('compositionend',()=>input.dispatchEvent(new Event('input',{bubbles:true})));clear.onpointerdown=e=>e.preventDefault();clear.onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));if(input.isConnected){input.dispatchEvent(new Event('change',{bubbles:true}));input.focus();update();}else if(input.id)document.getElementById(input.id)?.focus();};update();}}
function mountContractFooter(){const form=$('#contract-form');if(!form)return;const actions=form.querySelector('.dialog-actions');if(!actions)return;const footer=document.createElement('div');footer.className='dialog-footer';for(const button of actions.querySelectorAll('button'))button.setAttribute('form',form.id);const error=form.querySelector(':scope > .form-error');if(error)footer.append(error);footer.append(actions);$('#modal-content').append(footer);}


function alignEditorManagement(root){
 for(const table of root.querySelectorAll('.personnel-edit-table,.segment-edit-table')){
  const head=table.tHead?.rows[0],body=table.tBodies[0];if(!head||!body||table.dataset.managementMounted)continue;table.dataset.managementMounted='true';table.classList.add('operational-table');if(table.hasAttribute('data-contract-child-managed'))continue;const h=[...head.cells].find(x=>x.textContent.trim()==='จัดการ');if(h){h.classList.add('management-column');head.append(h);}
  const align=()=>{for(const button of body.querySelectorAll('.row-actions button')){const remove=/ลบ|นำ.*ออก/.test(button.textContent+' '+(button.getAttribute('aria-label')||''))||button.hasAttribute('data-remove-segment')||button.hasAttribute('data-remove-person');const label=button.getAttribute('aria-label')||button.textContent.trim()||(remove?'ลบ':'แก้ไข');button.className='pencil-action'+(remove?' danger-text':'');button.setAttribute('aria-label',label);button.title=label;button.innerHTML=miniIcon(remove?'delete':'edit');}for(const row of body.rows){if(row.cells.length!==head.cells.length)continue;const cell=row.querySelector('.row-actions')?.closest('td');if(cell&&cell!==row.cells[row.cells.length-1]){cell.classList.add('management-column');row.append(cell);}}};align();new MutationObserver(align).observe(body,{childList:true});
 }
}
const refreshReadTableRows=new WeakMap();
function mountReadTables(root){alignEditorManagement(root);
 mountStandaloneTableManagement(root);
 for(const table of root.querySelectorAll('.table-scroll > table')){
  const responsive=!!table.closest('[data-contract-child-responsive]');
  if(table.dataset.tableOwner||table.closest('.report-preview')||table.dataset.readMounted||(!responsive&&table.matches('.personnel-edit-table,.segment-edit-table'))||table.matches('.ah-ledger-edit-table,.import-history-table'))continue;
  table.dataset.readMounted='true';table.classList.add('operational-table');
  const head=table.tHead?.rows[0],body=table.tBodies[0];if(!head||!body)continue;
  const manage=findTableManagementHeading(table);alignTableManagementColumn(table,manage);
  const readRows=()=>[...body.rows].filter(r=>r.cells.length-Number(!!r.querySelector('[data-contract-add-footer]'))===head.cells.length&&!r.querySelector('.empty'));let rows=readRows();
  const inline=!!table.closest('.contract-dossier')&&table.matches('.record-routes,.personnel-read-table[data-pn-personnel-group="supervision"]');
  const scroll=table.closest('.table-scroll'),reuseToolbar=responsive||table.hasAttribute('data-contract-dossier-personnel'),bar=inline?null:reuseToolbar?scroll.previousElementSibling:document.createElement('div');let pageNo=1,sortIndex=-1,dir=1;if(bar){bar.classList.add('table-density','tw-table-toolbar');bar.insertAdjacentHTML('afterbegin','<label>แสดง <select aria-label="จำนวนแถวต่อหน้า">'+[10,25,50,100].map(n=>'<option>'+n+'</option>').join('')+'</select> แถว</label><button type="button" class="btn" data-read-prev aria-label="หน้าก่อนหน้า"><svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button><span></span><button type="button" class="btn" data-read-next aria-label="หน้าถัดไป"><svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>');if(!reuseToolbar)scroll.before(bar);}
  const paint=()=>{if(inline){for(const row of rows)body.append(row);return;}const size=+bar.querySelector('select').value,max=Math.max(1,Math.ceil(rows.length/size));pageNo=Math.max(1,Math.min(max,pageNo));rows.forEach((row,i)=>{row.style.display=i>=(pageNo-1)*size&&i<pageNo*size?'':'none';body.append(row);});bar.querySelector('span').textContent='หน้า '+pageNo+' / '+max;bar.querySelector('[data-read-prev]').disabled=pageNo===1;bar.querySelector('[data-read-next]').disabled=pageNo===max;if(responsive)placeContractChildAdd(table.closest('[data-contract-child-responsive]'));};
  if(bar){bar.querySelector('select').onchange=()=>{pageNo=1;paint();};bar.querySelector('[data-read-prev]').onclick=()=>{pageNo--;paint();};bar.querySelector('[data-read-next]').onclick=()=>{pageNo++;paint();};}
  const sortRows=()=>{if(sortIndex>=0)rows.sort((a,b)=>compareTableValues(a.cells[sortIndex]?.textContent,b.cells[sortIndex]?.textContent)*dir);};
  if(table.hasAttribute('data-contract-child-managed'))refreshReadTableRows.set(table,()=>{rows=readRows();sortRows();paint();});
  for(const h of head.cells){if(h===manage||h.querySelector('input')||h.colSpan>1||!h.textContent.trim())continue;const index=h.cellIndex,label=h.textContent;h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{dir=sortIndex===index?-dir:1;sortIndex=index;sortRows();for(const th of head.cells)th.removeAttribute('aria-sort');h.setAttribute('aria-sort',dir===1?'ascending':'descending');pageNo=1;paint();};if(bar&&table.closest('[data-contract-child-table="extensions"]')&&label.trim()==='จำนวนวัน'){bar.insertAdjacentHTML('beforeend',renderModalAction('sort',{className:'contract-sort-mobile',label:'เรียงตามจำนวนวัน'}));bar.querySelector('.contract-sort-mobile').onclick=()=>h.querySelector('button').click();}}paint();
 }
 sizeOperationalColumns(root);
}

function arrangeOperationalControls(){
 if(['dashboard','weekly'].includes(view)){const period=$('#app .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions){period.classList.add('period-actions-frame');if(view==='dashboard')period.classList.add('dashboard-scope-frame');if(view==='weekly'){actions.querySelector('[data-action=restore]')?.remove();period.querySelector(':scope > .sub')?.remove();}period.append(actions);}if(view==='weekly'){$$('#app .notice').filter(x=>!x.textContent.trim()).forEach(x=>x.remove());}}
 if(view==='catalog'){const top=$('#app .basic-data .table-top');if(top){top.classList.add('catalog-control-stack');const actions=top.querySelector(':scope > .actions');if(actions)top.prepend(actions);}}
}
async function confirmWeeklySelection(ids){
 if(!ids.length)throw Error('เลือกรายการก่อนยืนยัน');
 const id=selected;if(report().locked)throw Error('รายงานนี้ปิดแล้ว');
 if(view!=='weekly'||selected!==id)throw Error('รายงานเปลี่ยนไป กรุณาเลือกใหม่');
 const checkedRevision=state.revision,weeklyReport=report();ids=ids.filter(pid=>weeklyReviewEligible(weeklyReport.entries?.[pid]));if(!ids.length){toast('รายการที่เลือกไม่ต้องยืนยันซ้ำ');return;}
 await mutate('ยืนยันรายการที่เลือก '+ids.length+' รายการ',s=>{const r=s.reports.find(x=>x.id===id);if(!r||r.locked||s.revision!==checkedRevision)throw Error('ข้อมูลรายงานเปลี่ยนไป กรุณาเลือกใหม่');for(const pid of ids){if(!weeklyReviewEligible(r.entries[pid]))throw Error('รายการที่เลือกเปลี่ยนสถานะ กรุณาเลือกใหม่');validateEntry(r.entries[pid]);r.entries[pid].confirmed=true;}});
 if(!outbox.some(job=>job.kind!=='activity')){const current=state.reports.find(r=>r.id===id),review=Object.values(current.entries).filter(weeklyReviewEligible),count=review.filter(e=>e.confirmed).length,total=review.length;modal('ยืนยันรายการสำเร็จ',`<p>ยืนยันแล้ว <strong>${count} / ${total} รายการ</strong></p><p class="notice">รายงานยังเป็นฉบับร่าง กดตรวจสอบและเก็บรายงานเพื่อบันทึกเข้าคลังรายงาน</p><div class="actions"><button type="button" class="btn" data-confirmed-close>กลับไปตรวจรายการ</button><button type="button" class="btn primary" data-confirmed-archive>ตรวจสอบและเก็บรายงาน</button></div>`);$('[data-confirmed-close]').onclick=()=>$('#modal').close();$('[data-confirmed-archive]').onclick=()=>withButtonLock($('[data-confirmed-archive]'),weeklyArchiveDialog,e=>toast(e.message,true));}
}

function finishCommandLayout(){
 const frame=$('#app .weekly-controls'),period=frame?.querySelector('.period-bar'),controls=period?.querySelector('.period-control');
 if(frame&&controls){const week=frame.querySelector('.weekly-period');if(week)controls.append(week);const primary=period.querySelector(':scope>.actions'),menu=frame.querySelector('.weekly-secondary');if(primary&&menu){menu.className='command-menu';menu.querySelector('summary').textContent='จัดการ';const panel=document.createElement('div');panel.className='command-menu-panel';[...menu.children].filter(n=>n.tagName!=='SUMMARY').forEach(n=>panel.append(n));menu.append(panel);primary.append(menu);}}
 for(const menu of $$('#app .command-menu')){menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});menu.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>menu.open=false));}
}
// Read interaction belongs to the row; editing/selection controls keep their own gestures.
function operationalTable(table){return !!table.tHead&&!!table.tBodies[0]&&!table.closest('.report-preview,.print-report,.p301-paper,.history-paper')&&!table.matches('.main-report,.p301-accessible,.dash-v25-clean-table,.ah-ledger-edit-table');}
function tableLabels(table){const grid=[];for(const [y,row]of [...table.tHead.rows].entries()){grid[y]||=[];let x=0;for(const cell of row.cells){while(grid[y][x]!==undefined)x++;const label=cell.querySelector('input')?'จัดการรายการ':cell.textContent.trim();for(let dy=0;dy<cell.rowSpan;dy++){grid[y+dy]||=[];for(let dx=0;dx<cell.colSpan;dx++)grid[y+dy][x+dx]=label;}x+=cell.colSpan;}}return grid.at(-1)||[];}
function cellReadValue(cell){const copy=cell.cloneNode(true);copy.querySelectorAll('[data-row-details],.row-actions,.actions').forEach(el=>el.remove());copy.querySelectorAll('button').forEach(button=>{const span=document.createElement('span');span.textContent=button.textContent.trim();button.replaceWith(span);});const controls=[...copy.querySelectorAll('input,textarea,select')];for(const input of controls){const original=cell.querySelectorAll('input,textarea,select')[controls.indexOf(input)],span=document.createElement('span');span.textContent=original.type==='checkbox'?(original.checked?'เลือกแล้ว':'ยังไม่เลือก'):original.tagName==='SELECT'?original.selectedOptions[0]?.textContent||'':original.value;input.replaceWith(span);}return copy.textContent.trim()||'ยังไม่ระบุ';}
function rowIdentityCell(table,row){const cells=[...row.cells].filter(c=>!c.querySelector('[data-row-selector]')&&!c.classList.contains('management-column')),labels=tableLabels(table),owner=table.dataset.tableOwner;const preferred=owner==='assetHistory'?/^รายการ$/:owner==='registry'||owner==='p301'?/เลขสัญญา/:table.matches('.personnel-edit-table,.personnel-read-table')?/ชื่อ[–-]สกุล/:table.matches('.segment-edit-table,.record-routes')?/^ทางหลวง$/:null;return (preferred&&cells.find(c=>preferred.test(labels[c.cellIndex])))||cells[0];}
function rowReadFacts(table,row){const labels=tableLabels(table);return [...row.cells].filter(c=>!c.querySelector('[data-row-selector]')&&!c.matches('.management-column,.archive-open')&&!/^(จัดการ|ดำเนินการ)$/.test(labels[c.cellIndex])).map(c=>[labels[c.cellIndex]||'ข้อมูล',cellReadValue(c)]);}
function groupedDetailSection(title,facts){return '<section class="record-section"><h3>'+esc(title)+'</h3>'+rowFactsHTML(facts)+'</section>';}
function rowFactsHTML(facts){return '<dl class="record-facts">'+facts.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value===null||value===undefined||value===''?'ยังไม่ระบุ':value)+'</dd></div>').join('')+'</dl>';}
let archiveRowDeleteProbe;
/**
 * Reuse report hydration for the same configuration, report and revision.
 * @param {string} reportId Selected archive report.
 * @param {number} revision Current workspace revision.
 * @returns {Promise<unknown>} Detail response from the existing read RPC.
 */
function loadArchiveRowDeleteDetail(reportId,revision){
 const config=cloud.config(),current=archiveRowDeleteProbe;
 if(current?.reportId===reportId&&current.revision===revision&&current.config===config)return current.promise;
 const promise=cloud.loadDetailCloud(reportId).catch(error=>{
  if(archiveRowDeleteProbe?.promise===promise)archiveRowDeleteProbe=undefined;
  throw error;
 });
 archiveRowDeleteProbe={reportId,revision,config,promise};
 return promise;
}
/**
 * Check the selected UI scope and refuse to race local writes or pending edits.
 * @param {string} reportId Selected archive report.
 * @param {string} entryId Existing row identifier.
 * @param {number} revision Expected workspace revision.
 * @returns {boolean} Whether the current UI can still submit that exact command.
 */
function archiveRowDeleteContext(reportId,entryId,revision){
 const r=report();
 return navigator.onLine&&cloudMode&&view==='weekly'&&selected===reportId&&r.id===reportId&&r.locked===true
    &&state.revision===revision&&Object.hasOwn(r.entries||{},entryId)&&!busy&&!pendingWrites&&!scopePending&&!editDrafts.size
    &&!outbox.some(job=>job.kind!=='activity');
}
/**
 * Reread the same archive after an attempt and verify persisted removal before reporting success.
 * @param {object} target Reviewed archive row and revision.
 * @param {object|null} receipt Versioned RPC response, if obtained.
 * @param {Error|null} error Failed or ambiguous attempt, if any.
 * @param {HTMLDialogElement} dialog Originating detail dialog.
 * @param {HTMLTableRowElement} row Originating table row.
 * @returns {Promise<void>} Refreshes authorized scope and restores focus without replaying the mutation.
 */
async function finishArchiveRowDelete(target,receipt,error,dialog,row){
 if(view!=='weekly'||selected!==target.reportId)return;
 const next=row.nextElementSibling?.dataset.id||row.previousElementSibling?.dataset.id;
 const acknowledged=archiveRowDeletionAcknowledged(receipt,target);
 let verified=false;
 try{
  if(!navigator.onLine||!cloudMode)throw Error('ไม่สามารถโหลดผลการลบ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วโหลดรายงานใหม่');
  archiveRowDeleteProbe=null;
  await ensureScope(target.reportId,{syncReport:false});
  if(view!=='weekly'||selected!==target.reportId)return;
  const updated=report();
  verified=acknowledged&&state.revision>=receipt.archiveRowDeletion.revision&&updated.id===target.reportId
    &&updated.locked===true&&!updated._unloaded&&!Object.hasOwn(updated.entries||{},target.entryId)
    &&Array.isArray(updated._archiveRemovedEntryIds)&&updated._archiveRemovedEntryIds.includes(target.entryId);
 }catch(e){error||=e;}
 if(view!=='weekly'||selected!==target.reportId)return;
 if(dialog.open)dialog.close();
 render();
 requestAnimationFrame(()=>{
  const tableRows=$$('#app .weekly-table tr[data-id]'),id=verified?next:target.entryId;
  const candidate=tableRows.find(x=>x.dataset.id===id&&x.getClientRects().length)
    ||$$('#app .pn-archived-open').find(x=>x.getClientRects().length)||$('#report-select');
  candidate?.focus({preventScroll:true});
 });
 if(verified)toast('ลบรายการออกจากรายงานนี้แล้ว');
 else toast(error?.message||'ยังยืนยันผลการลบไม่ได้ ตรวจรายงานล่าสุดก่อนลองใหม่',true);
}
/**
 * Bind a permanent single-row action only on a verified current locked detail.
 * @param {HTMLDialogElement} dialog Active detail dialog.
 * @param {HTMLTableRowElement} row Originating archived row.
 * @param {HTMLButtonElement} disabledDelete Initially unavailable action.
 * @param {string} reportId Current archived report.
 * @param {string} entryId Frozen entry id.
 * @param {number} revision Current workspace revision.
 * @returns {Promise<void>} Leaves the action inactive if scope, capability or receipt checks fail.
 */
async function bindArchiveRowDelete(dialog,row,disabledDelete,reportId,entryId,revision){
 if(!disabledDelete?.disabled||!archiveRowDeleteContext(reportId,entryId,revision))return;
 let detail;
 try{detail=await loadArchiveRowDeleteDetail(reportId,revision);}catch{return;}
 const target=verifiedArchiveRowDeletion(detail,reportId,entryId,revision);
 if(!target||!dialog.open||!disabledDelete.isConnected||!archiveRowDeleteContext(reportId,entryId,revision))return;
 const launch=document.createElement('button');
 launch.type='button';launch.className='btn pn-icon-action danger';launch.dataset.archiveRowDelete='';launch.dataset.pnIconAction='delete';
 launch.setAttribute('aria-label','ลบออกจากรายงานนี้');launch.title='ลบออกจากรายงานนี้';launch.innerHTML=miniIcon('delete');
 disabledDelete.replaceWith(launch);
 const limits=dialog.querySelector('#row-detail-limits');
 if(limits)limits.textContent='ลบได้เฉพาะรายการในรายงานนี้ ไม่ลบสัญญาจากทะเบียน';
 let waiting=false;
 launch.onclick=async()=>{
  if(waiting)return;
  if(!archiveRowDeleteContext(reportId,entryId,revision))return toast('รายงานเปลี่ยนแล้ว กรุณาเปิดรายละเอียดจากข้อมูลล่าสุด',true);
  const headerClose=dialog.querySelector('[data-close]');waiting=true;
  try{
   const message='<p>รายงาน <strong>'+esc(target.title)+'</strong> · เลขสัญญา <strong>'+esc(target.contract)+'</strong> · ช่วงรายงาน '+esc(archiveDateRange(target.start,target.end))+'</p><p>ลบเฉพาะรายการนี้จากรายงานที่เลือก ไม่ลบสัญญาจากทะเบียนหรือแก้ไขสัปดาห์อื่น</p>';
   if(!await askActionConfirmation(dialog,{kind:'archive-delete',title:'ยืนยันการลบรายการ',message,confirmText:'ยืนยันลบ',danger:true,opener:launch}))return;
   if(!dialog.open||!archiveRowDeleteContext(reportId,entryId,revision))return toast('รายงานเปลี่ยนแล้ว กรุณาเปิดรายละเอียดจากข้อมูลล่าสุด',true);
   launch.disabled=true;launch.setAttribute('aria-busy','true');if(headerClose)headerClose.disabled=true;
   let receipt,error;try{receipt=await cloud.amendCloud(reportId,{'$archive-row-delete-v1':{entryId}},revision);}catch(e){error=e;}
   await finishArchiveRowDelete(target,receipt,error,dialog,row);
  }finally{waiting=false;if(headerClose)headerClose.disabled=false;}
 };
}
function rowDetailDialog(table,row,opener=document.activeElement){
 const owner=table.dataset.tableOwner,id=row.dataset.registryRow||row.dataset.selectId||row.dataset.id,dialog=$('#modal'),parent=dialog.open?{nodes:[...$('#modal-content').childNodes],width:dialog.style.width,focus:opener,scroll:$('#modal .dialog-body')?.scrollTop||0}:null;
 if(owner==='registry'){registryDetailDialog(id);return;} if(owner==='assetHistory'){openAssetHistoryContract(id,opener);return;}
 const highwayLedger=['highways-routes','highways-sections','highways-row'].includes(owner), rowRecord=owner==='highways-row'?selectRowViewModel({registryData:highwayState.registryData,rowSegments:highwayState.rowSegments,config:state.settings.highwayConfig}).filteredSegments.find(item=>String(item.id)===row.dataset.hwSelectRow):null;
 const addHighwayRow=owner==='highways-row'?(rowRecord&&!rowRecord.isReadOnlySample&&!highwayState.isSyntheticFallback?()=>{
  const target=(highwayState.rowSegments??[]).find(r=>String(r.id)===row.dataset.hwSelectRow);
  openPnPublicCsvDialog({rowEntry:true,sectionId:target?.sectionId??target?.section_id});
 }:null):highwayLedger
  ? (owner==='highways-routes'?openHighwayRouteDialog:openHighwaySectionDialog):null;
 const contractDates=owner==='weekly'?row.querySelector('[data-contract-dates]:not(:disabled)'):null;
 const assetActions=owner==='p301'?(PN_PAGES.p301Detail?.actions(row)??[]):[],assetDetailCommands=assetActions.length?PN_PAGES.p301Detail.commands(assetActions):'';
 const facts=owner==='weekly'?[]:rowReadFacts(table,row),title=table.caption?.textContent.trim()||table.closest('section')?.querySelector('h2,h3')?.textContent.trim()||names[view]||'รายการ',buttons=[...row.querySelectorAll('button:not([data-row-details])')];
 let edit=buttons.find(b=>b.matches('[data-catalog-edit],[data-registry-edit],[data-road-edit],[data-edit-road-master],[data-edit-segment],[data-edit-person],[data-open-route-editor],[data-p301-edit],[data-edit],[data-hw-edit-row]')),
 remove=buttons.find(b=>b.matches('[data-catalog-delete],[data-registry-delete],[data-road-delete],[data-delete-road-master],[data-remove-segment],[data-remove-person],[data-request-route-delete],[data-hw-remove-row],[data-hw-toggle-active$=":false"]')),
 open=buttons.find(b=>b.matches('[data-open-report],[data-history-contract]')),extra='',editAction=edit?()=>edit.click():null,deleteAction=remove?()=>remove.click():null,editReason='รายการอ้างอิงนี้แก้ไขผ่านข้อมูลต้นทาง',deleteReason='รายการอ้างอิงและประวัติไม่สามารถลบจากหน้ารายละเอียดนี้';
 if(highwayLedger){editReason='คำสั่งแก้ไขยังใช้ไม่ได้สำหรับรายการนี้';deleteReason='คำสั่งลบหรือปิดใช้งานยังใช้ไม่ได้สำหรับรายการนี้';}
 const reg=['weekly','projects','expired','p301'].includes(owner)?findRegistryRecord(id):null;
 if(reg){
  extra=owner==='p301'?'':(owner==='projects'?'<section class="record-section"><h3>ทะเบียนสัญญาปัจจุบัน</h3><p class="hint">ข้อมูลด้านบนอ้างอิงรายงานที่เลือก ส่วนนี้แสดงข้อมูลทะเบียนล่าสุด</p>':'')+registryDetailHTML(state,reg)+(owner==='projects'?'</section>':'');
  if(owner==='weekly') {extra='';editAction=()=>amendDialog(id);deleteAction=null;deleteReason='สัญญาเชื่อมจากทะเบียนอัตโนมัติ หากต้องการนำออกให้ลบที่ทะเบียนสัญญา ประวัติรายงานเดิมยังคงอยู่';}
  else {editAction=()=>registryRowAction(reg,owner==='p301'?'p301':'edit').catch(e=>toast(e.message,true));deleteAction=()=>registryRowAction(reg,'delete').catch(e=>toast(e.message,true));}
 }
 if(owner==='weekly'){
  const r=report(),project=projectAt(state,r,id),entry=r.entries?.[id];
  editAction=()=>amendDialog(id);deleteAction=null;deleteReason='สัญญาเชื่อมจากทะเบียนอัตโนมัติ หากต้องการนำออกให้ลบที่ทะเบียนสัญญา ประวัติรายงานเดิมยังคงอยู่';
  extra=weeklyPageRenderers.detail({project,entry,week:weekLabel(r),range:archiveDateRange(r.start,r.end),expired:project&&entry&&weeklyExpired(project,entry,r.reference||r.end),fmt});
 }
 if(owner==='catalog'){
  const tab=$('[data-catalog-tab].active')?.dataset.catalogTab,item=tab==='roadSections'?selectSyncedRoadCatalogRows(highwayState.registryData).find(x=>String(x.id)===id):state[tab]?.find?.(x=>String(x.id)===id);
  if(item){const extraFacts=[...(item.aliases?.length?[['ชื่อที่ใช้แทนกัน',item.aliases.join('\n')]]:[]),...(item.personRoles?.length?[['กลุ่มบุคลากร',item.personRoles.map(r=>r==='inspection'?'คณะกรรมการตรวจรับพัสดุ':'ผู้ควบคุมงาน').join(' / ')]]:[]),...(tab==='roadSections'?[['ช่วง กม.',item.kmRangeLabel],['ทิศอ้างอิง กม.',item.kmDirectionStatus]].filter(([,v])=>v):[]),...(item.note?[['หมายเหตุ',item.note]]:[])];if(extraFacts.length)extra='<section class="record-section"><h3>ข้อมูลเพิ่มเติม</h3>'+rowFactsHTML(extraFacts)+'</section>';}
 }
 if(owner==='archive'){editAction=()=>{if(open)open.click();};deleteAction=()=>deleteSelection(table.dataset.selectionKey,[id]);extra='<p class="hint">เปิดรายงานเพื่อแก้ไขข้อมูลด้วยขั้นตอนเดิม ประวัติสัญญาและการแก้ไขยังคงอยู่</p>';}
 if(owner==='quality'){editAction=()=>buttons.find(b=>!b.hasAttribute('data-quality-review'))?.click();editReason='เปิดรายการที่เกี่ยวข้องเพื่อตรวจแก้ข้อมูล';}
 if(!editAction){const button=buttons.find(b=>/แก้ไข|ผูกบัญชี/.test(b.textContent+' '+(b.getAttribute('aria-label')||'')));if(button){editAction=()=>button.click();if(/ผูกบัญชี/.test(button.textContent))extra+='<p class="hint">ปุ่มแก้ไขใช้ปรับความสัมพันธ์บัญชีงบประมาณ ไม่เปลี่ยนรหัสและชื่องานต้นทาง</p>';}}
 // Detach rather than serialize the parent: unsaved values, handlers and child editor state survive.
 if(parent)for(const node of parent.nodes)node.remove();
 const weeklyDetail=owner==='weekly',assetDetail=owner==='p301'&&reg;
 const weeklyAction=(kind,hook,label)=>renderModalAction(kind,{hook:'data-row-detail-'+hook,label});
 const rowMarkup=()=>`<article class="row-detail">${PN_PAGES.highwayRowDetail(rowRecord,groupedDetailSection)}<div class="dialog-actions record-actions" role="group" aria-label="คำสั่งเขตทาง">${deleteAction?weeklyAction('delete','delete','ลบ'):''}${addHighwayRow?renderModalAction('add',{hook:'data-hw-popup-add',label:"เพิ่มรายการ",variant:'neutral'}):''}${weeklyAction('close','close','ปิดหน้าต่าง')}${editAction?weeklyAction('edit','edit','แก้ไข'):''}</div></article>`;
 modal(weeklyDetail?'รายละเอียดอัปเดตรายสัปดาห์':assetDetail?'รายละเอียดทะเบียนคุมทรัพย์สิน พ.3-01':rowRecord?"รายละเอียดทะเบียนเขตทาง":'รายละเอียด · '+title,weeklyDetail?weeklyPageRenderers.detailDialog(extra,deleteReason,!!open,contractDates?(contractDates.getAttribute('aria-label')||'บันทึกวันที่'):'',weeklyAction):assetDetail?PN_PAGES.p301Detail.render(state,reg,assetDetailCommands):rowRecord?rowMarkup():`<article class="row-detail"${owner==='archive'?' data-archive-row-detail':''}><header class="record-overview"><h3 class="record-title">${esc(facts[0]?.[1]||'รายละเอียดรายการ')}</h3></header><section class="record-section">${rowFactsHTML(facts)}</section>${extra}${assetDetailCommands}<p class="hint" id="row-detail-limits">${!editAction?esc(editReason)+' · ':''}${!deleteAction?esc(deleteReason):''}</p><div class="dialog-actions record-actions">${addHighwayRow?'<button type="button" class="btn" data-hw-popup-add>เพิ่มรายการ</button>':highwayLedger?'<button type="button" class="btn" disabled aria-describedby="row-detail-limits">เพิ่มรายการ</button>':''}<button type="button" class="btn danger" ${'data-row-detail-delete'} ${deleteAction?'':'disabled aria-describedby="row-detail-limits"'}>${['highways-routes','highways-sections','highways-search'].includes(owner)?'ปิดใช้งาน':'ลบ'}</button><button type="button" class="btn" data-row-detail-close>ปิด</button>${open?'<button type="button" class="btn" data-row-detail-open>เปิดรายงาน</button>':''}<button type="button" class="btn primary" ${'data-row-detail-edit'} ${editAction?'':'disabled aria-describedby="row-detail-limits"'}>แก้ไข</button></div></article>`);
 dialog.style.width=weeklyDetail?'760px':rowRecord?'860px':'1040px';$('#modal .row-detail').querySelectorAll('[data-toggle-detail-tools],[data-manage-people],[data-detail-tools]').forEach(el=>el.remove());
 const back=()=>{if(weeklyDetail&&dialog.querySelector('button[aria-busy="true"],dialog[open]'))return false;if(parent){$('#modal-content').replaceChildren(...parent.nodes);dialog.style.width=parent.width;const body=$('#modal .dialog-body');if(body)body.scrollTop=parent.scroll;parent.focus?.focus({preventScroll:true});}else if(weeklyDetail||assetDetail||owner==='catalog')closeReadDialog(dialog,opener);else dialog.close();};
 const topClose=$('#modal [data-close]');
 if(owner==='catalog'||assetDetail||rowRecord)topClose.dataset.escapeRead='';
 if(weeklyDetail||assetDetail){topClose.classList.add('btn','pn-icon-action');topClose.dataset.pnIconAction='close';topClose.dataset.escapeRead='';setModalActionLabel(topClose,"ปิดหน้าต่าง");}

 $('[data-row-detail-close]').onclick=back;topClose.onclick=back;
 const assetContract=$('[data-open-asset-contract]');if(assetContract)assetContract.onclick=()=>{back();openAssetHistoryContractDossier(id,opener,reg);};
 const editBtn=$('[data-row-detail-edit]'),deleteBtn=$('[data-row-detail-delete]'),addBtn=$('[data-hw-popup-add]');
 if(editBtn)editBtn.onclick=()=>{if(back()!==false)editAction?.();};
 if(deleteBtn)deleteBtn.onclick=()=>{if(back()!==false)deleteAction?.();};
 if(weeklyDetail&&deleteBtn&&!deleteAction){deleteBtn.disabled=true;deleteBtn.setAttribute('aria-describedby','row-detail-limits');}
 if(owner==='weekly'&&report().locked&&deleteBtn?.disabled){
  void bindArchiveRowDelete(dialog,row,deleteBtn,report().id,id,state.revision);
 }
 if(addBtn)addBtn.onclick=()=>{back();addHighwayRow?.();};
 const detailsDates=$('[data-row-detail-dates]');if(detailsDates)detailsDates.onclick=()=>{if(back()!==false)contractDates?.click();};
 for(const [key,button] of assetActions){
  const action=$(`[data-asset-detail-action="${key}"]`);
  if(action&&!button.disabled)action.onclick=()=>{back();button.click();};
 }

 if(open)$('[data-row-detail-open]').onclick=()=>{if(back()!==false)open.click();};
}
async function registryRowAction(record,action){if(record.funding!==funding||record.year!==year||!findRegistryRecord(record.id)){funding=record.funding;year=record.year;await ensureScope();view='projects';render();}if(action==='delete')registryDelete(record.id);else if(action==='p301')p301EditDialog(record.id);else registryEditDialog(record.id);}
function mountRowDetails(root=document){
 for(const table of root.querySelectorAll('#app table,#modal table')){if(!operationalTable(table)||table.hasAttribute('data-own-row-details'))continue;for(const body of table.tBodies)for(const row of body.rows){
  if((row.dataset.rowDetailMounted&&row.querySelector('[data-row-details]'))||row.cells.length<2||[...row.cells].some(c=>c.colSpan>1)||row.querySelector('.empty')||row.matches('.source-group,[data-person-editor],[data-segment-editor-for]'))continue;
  row.dataset.rowDetailMounted='true';row.tabIndex=0;row.title='ดับเบิลคลิกเพื่อดูรายละเอียด';
  const show=(opener)=>rowDetailDialog(table,row,opener);row.ondblclick=e=>{if(e.target.closest('button,a,input,textarea,select,label,[contenteditable=true],[data-inline-name]'))return;e.preventDefault();show(row);};row.onkeydown=e=>{if(e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();show(row);}};
  const identity=rowIdentityCell(table,row);if(!identity)continue;
  const button=document.createElement('button');button.type='button';button.className='btn pn-icon-action';button.dataset.rowDetails='';button.dataset.pnIconAction='detail';button.innerHTML=miniIcon('eye');button.title='ดูรายละเอียด '+cellReadValue(identity).slice(0,150);button.setAttribute('aria-label',button.title);button.onclick=e=>{e.stopPropagation();show(button);};
  const weeklyActions=row.querySelector('[data-weekly-row-actions]');
  if(weeklyActions){
   const r=report(),entry=r.entries?.[row.dataset.id],paid=weeklyInlinePaidLocked(r,entry);
   weeklyActions.prepend(button);
   if(r.locked)continue;
   weeklyActions.insertAdjacentHTML('beforeend',renderIconAction('edit','data-weekly-manage-edit',row.dataset.id,{label:paid?'รายการเบิกจ่ายแล้วไม่แก้จากหน้านี้':'แก้ไขผลงานรายสัปดาห์',disabled:paid})+
    renderIconAction('delete','data-weekly-manage-delete',row.dataset.id,{label:paid?'รายการเบิกจ่ายแล้วไม่ลบจากหน้านี้':'ลบรายการออกจากรายงานสัปดาห์นี้'}));
   const edit=weeklyActions.querySelector('[data-weekly-manage-edit]');
   const remove=weeklyActions.querySelector('[data-weekly-manage-delete]');edit.disabled=remove.disabled=paid;
   edit.onclick=()=>{const current=report();if(current.id===r.id&&!current.locked&&current.entries?.[row.dataset.id]&&!weeklyInlinePaidLocked(current,current.entries[row.dataset.id]))amendDialog(row.dataset.id);};
   remove.onclick=()=>{const current=report();if(current.id===r.id&&!current.locked&&current.entries?.[row.dataset.id]&&!weeklyInlinePaidLocked(current,current.entries[row.dataset.id]))void deleteSelection(table.dataset.selectionKey,[row.dataset.id]);};
   continue;
  }
  const owner=table.dataset.tableOwner,actions=['highways-routes','highways-sections','highways-row'].includes(owner)?row.querySelector('.row-actions'):null;
  const management=row.querySelector('.management-column')||row.cells[findTableManagementHeading(table)?.cellIndex];
  if(actions){actions.classList.add('hw-pav-actions');const mapButton=actions.querySelector('[data-hw-map-row],[data-hw-map-section]');if(mapButton)mapButton.after(button);else actions.prepend(button);}
  else if(management){
   const group=management.querySelector('.row-actions,.actions')||management.querySelector('.mobile-cell-value')||management;
   group.prepend(button);
  }
  else {button.classList.add('pn-row-detail-tail');row.cells[row.cells.length-1].append(button);}
 }}
}

const archivedCardViewport=matchMedia('(max-width:640px)'),archivedCardSource=new WeakMap();
/* Presentation only: use the rendered real row and its existing detail action. */
function syncWeeklyArchivedCards(){
 const table=$('#app .weekly-table'),wrap=table?.closest('.table-scroll');
 if(!wrap)return;
 const [old,...duplicates]=wrap.parentElement.querySelectorAll(':scope > .pn-archived-cards');
 duplicates.forEach(list=>list.remove());
 const eligible=view==='weekly'&&archivedCardViewport.matches&&report().locked&&!weeklyBatchModeActive()&&!table.classList.contains('selection-active');
 const rows=eligible?[...table.tBodies[0]?.rows||[]].filter(row=>row.querySelector('[data-row-details]')):[];
 if(!rows.length){
  old?.remove();wrap.classList.remove('pn-archived-original');return;
 }
 const key=rows.map(row=>row.dataset.id).join('|');
 if(old&&archivedCardSource.get(old)===table&&old.dataset.rows===key)return;
 const make=(tag,name,text)=>{
  const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e;
 };
 const value=(row,selector)=>row.querySelector(selector)?.textContent.trim()||'';
 const number=new Intl.NumberFormat('th-TH',{maximumFractionDigits:2});
 const list=make('section','pn-archived-cards');list.setAttribute('aria-label','รายการรายงานสัปดาห์');
 archivedCardSource.set(list,table);list.dataset.rows=key;
 for(const row of rows){
  const card=make('article','pn-archived-card'),head=make('div','pn-archived-card-head'),identity=make('div','pn-archived-identity');
  const contract=value(row,'.record-card-identity .contract-link,.record-card-identity .code')||(row.querySelector('.record-card-identity')?cellReadValue(row.querySelector('.record-card-identity')):'')||'';
  const contractAction=row.querySelector('[data-linked-contract]');
  const badge=make(contractAction?'button':'span','pn-archived-contract',contract);
  if(contractAction){badge.type='button';badge.onclick=()=>contractAction.click();badge.setAttribute('aria-label','เปิดรายละเอียดสัญญา '+contract);}
  identity.append(badge);
  const expired=value(row,'.weekly-name-line .pill.warn,.pill.warn');
  if(expired)identity.append(make('span','pill warn pn-weekly-contract-expired',expired));
  const stage=row.querySelector('.pn-weekly-lifecycle');if(stage)identity.append(stage.cloneNode(true));
  head.append(identity);
  const names=make('div','pn-archived-people');
  for(const [kind,label] of [['contractor','ผู้รับจ้าง'],['supervisor','ผู้ควบคุมงาน']]){
   const line=make('div','pn-archived-person');
   line.innerHTML=renderWeeklyPersonPrefix(kind,label);
   line.append(make('span','',value(row,'[data-name-kind="'+kind+'"]')||'ไม่ระบุ'));
   names.append(line);
  }
  const metrics=make('dl','pn-archived-metrics');
  for(const [key,label] of [['plan','แผนสะสม %'],['weekly','ผลสัปดาห์ %'],['actual','ผลสะสม']]){
   const metric=make('div','pn-archived-metric');
   const control=row.querySelector('[data-entry="'+key+'"]');
   const raw=control?.value||control?.textContent.trim()||'';
   const n=Number(raw.replace(/[% ,]/g,''));
   metric.append(make('dt','',label),make('dd','',raw&&Number.isFinite(n)?number.format(n)+'%':'—'));
   metrics.append(metric);
  }
  card.append(head,make('h2','pn-archived-title',value(row,'[data-name-kind="title"]')||'ไม่ระบุชื่องาน'),names,metrics);
  list.append(card);
 }
 if(old)old.replaceWith(list);else wrap.after(list);
 wrap.classList.add('pn-archived-original');
}
archivedCardViewport.addEventListener('change',syncWeeklyArchivedCards);
const assetCardSource=new WeakMap();
function syncAssetPreviewCards(){
 const table=$('#app .p301-table'),wrap=table?.closest('.table-scroll');
 if(!wrap)return;
 const [old,...duplicates]=wrap.parentElement.querySelectorAll(':scope > .pn-asset-preview-cards');
 duplicates.forEach(list=>list.remove());
 const rows=view==='p301'&&archivedCardViewport.matches&&!table.classList.contains('selection-active')
  ?[...table.tBodies[0]?.rows||[]].filter(row=>row.querySelector('[data-row-details]')):[];
 if(!rows.length){old?.remove();wrap.classList.remove('pn-archived-original');return;}
 const key=rows.map(row=>row.dataset.selectId).join('|');
 if(old&&assetCardSource.get(old)===table&&old.dataset.rows===key)return;
 const make=(tag,name,text)=>{const e=document.createElement(tag);if(name)e.className=name;if(text!==undefined)e.textContent=text;return e;};
 const lookup=(row,label)=>[...row.cells].find(c=>c.dataset.label===label);
 const read=e=>e?.textContent.trim()||'';
 const list=make('section','pn-archived-cards pn-asset-preview-cards');
 list.setAttribute('aria-label','รายการทรัพย์สิน');assetCardSource.set(list,table);list.dataset.rows=key;
 for(const row of rows){
  const original=row.querySelector('[data-row-details]');
  const id=read(row.querySelector('.contract-link')),job=read(row.querySelector('.p301-job strong'));
  const status=lookup(row,'สถานะ พ.3-01'),value=lookup(row,'มูลค่าทรัพย์สิน')?.querySelector('.mobile-cell-value');
  const cost=read(value?.querySelector('.p301-no-cost'))||[...value?.childNodes||[]].filter(node=>node.nodeType===3).map(read).join(' ').trim()||'ยังไม่ระบุ';
  const warning=read(status?.querySelector('small'));
  const card=make('article','pn-archived-card'),head=make('div','pn-archived-card-head');
  const details=make('button','btn pn-archived-open pn-management-action','ดูรายละเอียด');details.insertAdjacentHTML('afterbegin',miniIcon('eye'));details.type='button';
  details.setAttribute('aria-label','ดูรายละเอียด '+id);details.onclick=()=>original.click();
  head.append(make('span','pn-archived-contract',id));
  const name=make('h2','pn-archived-title',job),caption=make('span','pn-archived-status',read(status?.querySelector('.pill')));
  const metrics=make('dl','pn-archived-metrics pn-asset-preview-metrics'),metric=make('div','pn-archived-metric');
  metric.append(make('dt','','มูลค่าทรัพย์สิน'),make('dd','',cost));metrics.append(metric);
  card.append(head,name,caption,metrics);
  if(warning){const more=make('details','pn-asset-preview-reason');more.append(make('summary','','เหตุที่ยังไม่พร้อม'),make('p','',warning));card.append(more);}
  details.classList.add('pn-row-detail-tail');card.append(details);list.append(card);
 }
 if(old)old.replaceWith(list);else wrap.after(list);
 wrap.classList.add('pn-archived-original');
}
archivedCardViewport.addEventListener('change',syncAssetPreviewCards);


function mountResponsiveRows(root=document){
 for(const table of root.querySelectorAll('#app table,#modal table')){
  if(!operationalTable(table)||table.hasAttribute('data-own-mobile-layout')||table.classList.contains('dash-v25-clean-table'))continue;const labels=tableLabels(table);if(labels.length<=3)continue;table.classList.add('mobile-records');
  for(const row of table.tBodies[0].rows){if([...row.cells].some(c=>c.colSpan>1))continue;const identity=rowIdentityCell(table,row);
   for(const cell of row.cells){cell.dataset.label=labels[cell.cellIndex]||'ข้อมูล';if(cell.querySelector('[data-row-selector]'))cell.classList.add('record-card-selection');else if(cell.classList.contains('management-column'))cell.classList.add('record-card-actions');else if(cell===identity)cell.classList.add('record-card-identity');if(/สถานะ/.test(cell.dataset.label))cell.classList.add('record-card-status');
    if(!cell.querySelector(':scope>.mobile-cell-value')){const value=document.createElement('div');value.className='mobile-cell-value';while(cell.firstChild)value.append(cell.firstChild);cell.append(value);}
   }
  }
 }
 mountMobileInputs();mountStandaloneTableManagement($('#app'));mountRowDetails();syncWeeklyArchivedCards();syncAssetPreviewCards();
}

function mountMobileInputs(){for(const input of $$('#app input,#modal input,#app select,#modal select,#app textarea,#modal textarea')){
 if(['hidden','file','checkbox','radio','color','button','submit','reset'].includes(input.type))continue;
 const key=input.name||input.id||'',search=input.type==='search'||input.classList.contains('search')||/search/i.test(input.id),integer=/^(year|duration|days|usefulLifeYears|unitCount|historyYear|ordinal)$/.test(key)||/_(ordinal|routeNumber|controlSection)$/.test(key)||/^(routeNumber|controlSection)$/.test(key)||input.classList.contains('cur-year'),decimal=input.type==='number'||/^(plan|weekly|actual|contractValue|actualCost|quantity|depreciationRate)$/.test(key);
 input.setAttribute('inputmode',search?'search':input.type==='tel'||/phone/i.test(key)?'tel':input.type==='email'?'email':integer?'numeric':decimal?'decimal':'text');
 input.setAttribute('enterkeyhint',search?'search':input.tagName==='TEXTAREA'?'done':'next');
 if(!input.hasAttribute('autocomplete'))input.setAttribute('autocomplete',search?'off':input.type==='tel'||/phone/i.test(key)?'tel':input.type==='email'?'email':key==='address'?'street-address':'off');
}}
let resizeFrame;window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{sizeOperationalColumns();pinIdentityColumns();});});
function labelOperationalCards(){mountResponsiveRows();}
let operationalTableScrollObserver;
function mountOperationalTableScroll(){
 operationalTableScrollObserver?.disconnect();
 operationalTableScrollObserver=null;
 const weekly=$('#app[data-screen="weekly"] .weekly-table-panel .weekly-table');
 const browse=$('#app[data-screen="highways"] [data-hw-browse-layout] .hw-table');
 const table=weekly||browse;
 const scroll=table?.closest('.table-scroll');
 if(!scroll)return;
 const hintId=weekly?'weekly-table-scroll-guide':'highway-browse-table-scroll-guide';
 let hint=scroll.parentElement?.querySelector(':scope > #'+hintId);
 if(!hint){
  hint=document.createElement('p');
  hint.id=hintId;
  hint.className='mobile-scroll-hint '+(weekly?'weekly-table-scroll-hint':'hw-browse-scroll-hint');
  hint.textContent='เลื่อนซ้าย–ขวาเพื่อดูคอลัมน์ที่เหลือ หรือเลือกกรอบตารางแล้วกดปุ่มลูกศร';
  hint.hidden=true;
  const density=scroll.previousElementSibling;
  if(density?.classList.contains('table-density'))density.before(hint);
  else scroll.after(hint);
 }
 const update=()=>{
  const overflow=scroll.clientWidth>0&&scroll.scrollWidth>scroll.clientWidth+1;
  hint.hidden=!overflow;
  if(overflow){
   scroll.tabIndex=0;
   scroll.setAttribute('role','region');
   scroll.setAttribute('aria-label',weekly?'ตารางรายสัปดาห์':table.dataset.tableOwner==='highways-sections'?'ตารางตอนควบคุม':'ตารางทะเบียนสายทาง');
   scroll.setAttribute('aria-describedby',hintId);
  }else{
   for(const attr of ['tabindex','role','aria-label','aria-describedby'])scroll.removeAttribute(attr);
  }
 };
 update();
 operationalTableScrollObserver=new ResizeObserver(update);
 operationalTableScrollObserver.observe(scroll);
 operationalTableScrollObserver.observe(table);
}
function mountHighwayManagementToolbar(table,bar,owner){
 if(!/^highways-(search|routes|sections|pavement|row)$/.test(owner)||!table.querySelector('thead .management-column'))return;
 const existing=owner==='highways-search'?table.closest('.hw-table-pane')?.querySelector('[data-hw-manage-search]'):null;
 const button=existing||document.createElement('button');
 table.dataset.highwayManagement='';
 bar.classList.add('hw-table-management-toolbar');
 if(existing){
  table.classList.toggle('is-highway-managing',highwayState.searchManageRows===true);
 }else{
  const setOpen=active=>{
   (highwayState.manageTableModes??={})[owner]=active;
   table.classList.toggle('is-highway-managing',active);
   button.setAttribute('aria-pressed',String(active));
  };
  button.type='button';button.className='btn pn-management-action';
  button.textContent='จัดการ';
  button.onclick=()=>setOpen(!table.classList.contains('is-highway-managing'));
  setOpen(highwayState.manageTableModes?.[owner]===true);
 }
 button.dataset.highwayTableManage='';
 bar.append(button);
}
function mountTablePresentation(){
 for(const table of $$('#app table')){
  if(table.closest('.report-preview')||table.matches('.dash-v25-clean-table,.import-history-table')||!table.tHead||table.dataset.presentationMounted)continue;
  table.dataset.presentationMounted='true';table.classList.add('operational-table');
  const manage=findTableManagementHeading(table);alignTableManagementColumn(table,manage);
  // Sort the complete loaded master dataset before its owner slices pages.
  if(table.classList.contains('catalog-table')){let index=0;for(const h of table.tHead.rows[0].cells){if(h===manage||h.querySelector('input'))continue;const column=index++,tab=$('[data-catalog-tab].active')?.dataset.catalogTab,sort=tableSorts.get('catalog:'+tab);const label=h.textContent;h.setAttribute('aria-sort',sort?.index===column?(sort.dir===1?'ascending':'descending'):'none');h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{tableSorts.set('catalog:'+tab,{index:column,dir:sort?.index===column?-sort.dir:1});$('#catalog-search').dispatchEvent(new Event('input',{bubbles:true}));};}}
  const range=table.closest('.card')?.querySelector('.table-foot > span');if(range&&/^แสดง /.test(range.textContent))range.remove();const owner=table.dataset.tableOwner;if(['archive','quality','projects','expired','pending'].includes(owner)){let i=0;for(const h of table.tHead.rows[0].cells){if(h.querySelector('input')||h.matches('.management-column,[data-table-action-header]')||!h.textContent.trim())continue;const column=i++,label=h.textContent,sort=tableSorts.get(owner);h.setAttribute('aria-sort',sort?.index===column?(sort.dir===1?'ascending':'descending'):'none');h.innerHTML='<button type="button" class="sort-head" aria-label="เรียงตาม'+esc(label)+'">'+esc(label)+svgIcon('sort')+'</button>';h.querySelector('button').onclick=()=>{tableSorts.set(owner,{index:column,dir:sort?.index===column?-sort.dir:1});archivePage=qualityPage=1;render();};}}const scroll=table.closest('.table-scroll');if(owner&&scroll&&!table.classList.contains('dash-v25-clean-table')){const bar=document.createElement('div');bar.className='table-density'+(owner==='registry'?' registry-density':'');bar.innerHTML='<label>แสดง <select aria-label="จำนวนแถวต่อหน้า" data-table-size="'+owner+'">'+[10,25,50,100].map(n=>'<option '+(tableSize(owner)===n?'selected':'')+'>'+n+'</option>').join('')+'</select> แถว</label>';scroll.before(bar);mountHighwayManagementToolbar(table,bar,owner);bar.querySelector('select').onchange=e=>{setTableSize(owner,e.target.value);page=1;archivePage=1;qualityPage=1;expiredPage=1;if(owner==='catalog')$('#catalog-search').dispatchEvent(new Event('input',{bubbles:true}));else{const restore=owner==='registry'&&document.activeElement?.id==='registry-row-count-trigger';render();if(restore)$('#registry-row-count-trigger')?.focus({preventScroll:true});}};}
 }
 // One density/selection owner, right aligned, independent of page filtering.
 for(const table of $$('#app table[data-selection-key]')){
  const key=table.dataset.selectionKey,toolbar=[...$$('#app .selection-toolbar')].find(t=>t.dataset.selectionFor===key);
  const density=table.closest('.table-scroll')?.previousElementSibling;
  if(toolbar&&density?.classList.contains('table-density')){const size=density.querySelector(':scope > label');const owner=table.dataset.tableOwner;if(owner==='registry'||owner==='archive')density.append(toolbar);else density.insertBefore(toolbar,size);const search=owner==='registry'?$('#registry-search'):owner==='weekly'||owner==='projects'?$('#search'):owner==='catalog'?$('#catalog-search'):owner==='archive'?$('#archive-search'):owner==='p301'?$('#p301-search'):owner==='assetHistory'?$('#history-search'):null;const field=search?(search.closest('.search-field')||search):null;if(field)density.prepend(field);if(owner==='weekly'){const toggle=$('#app .filter-toggle');if(toggle&&field)field.after(toggle);else if(toggle)density.prepend(toggle);const tools=$('#app .command-search-row');if(tools&&!tools.querySelector('input,button,select'))tools.remove();}toolbar.classList.remove('beside-search');}
 }
 $$('#app .period-bar').forEach(p=>{p.classList.add('scope-command-bar','tw-scope-command-bar');const control=p.querySelector('.period-control');control?.classList.add('tw-period-control');p.querySelectorAll('.period-control > label').forEach(l=>l.classList.add('inline-period-field','tw-inline-period-field'));});sizeOperationalColumns();pinIdentityColumns();document.fonts?.ready.then(()=>{sizeOperationalColumns();pinIdentityColumns();});finishCommandLayout();labelOperationalCards();mountOperationalTableScroll();

}


function weeklyBatchModeActive(){return view==='weekly'&&localStorage.getItem('pn-weekly-batch-mode')==='true';}
function syncWeeklyUpdateButton(){
 const button=$('#save-weekly-drafts');if(!button)return;
 const count=[...editDrafts.keys()].filter(key=>key.startsWith(selected+'|')).length, mode=count?'save':weeklyBatchModeActive()?'close':'edit';
 button.disabled=button.dataset.loading==='true';
 if(button.dataset.weeklyUpdate!==mode||button.dataset.count!==String(count)){
  button.dataset.weeklyUpdate=mode;button.dataset.count=count;
  button.innerHTML=miniIcon(mode)+'<span>'+({edit:'อัปเดตข้อมูล',close:'ยกเลิกอัปเดตข้อมูล',save:'บันทึกค่าที่แก้ไข <span class="pn-draft-total">(<span id="draft-count">'+count+'</span>)</span>'}[mode])+'</span>';
 }
}
function bindInlineEntries(){const isBatch=weeklyBatchModeActive();for(const input of $$('[data-inline-entry]')){
 const pid=input.closest('tr')?.dataset.id,r=report();
 if(weeklyInlinePaidLocked(r,r.entries?.[pid])){
  input.readOnly=true;
  input.setAttribute('title','เปิดแก้ไขรายการที่เบิกจ่ายแล้ว');
  const deliberate=()=>amendDialog(pid);
  input.ondblclick=deliberate;input.onclick=()=>{if(matchMedia('(pointer:coarse)').matches)deliberate();};
  input.onkeydown=e=>{if(e.key==='F2'||e.key==='Enter'){e.preventDefault();deliberate();}};
  input.onblur=null;
  continue;
 }
 if(isBatch)input.readOnly=false;const unlock=()=>{if(!input.readOnly)return;input.readOnly=false;input.dataset.originalValue=input.value;input.focus();input.select();};input.ondblclick=unlock;input.onclick=()=>{if(matchMedia('(pointer:coarse)').matches&&input.readOnly)unlock();};input.onkeydown=e=>{if(e.key==='F2'||(e.key==='Enter'&&input.readOnly)){e.preventDefault();unlock();}else if(e.key==='Escape'&&!input.readOnly){e.preventDefault();input.value=input.dataset.originalValue;editDrafts.delete(selected+'|'+input.closest('tr').dataset.id+'|'+input.dataset.entry);persistEdits();if(!isBatch)input.readOnly=true;input.blur();void refreshWeeklyPaidCarry({paint:true});}else if(e.key==='Enter'){e.preventDefault();if(!isBatch)input.blur();else{const all=[...$$('.weekly-table [data-entry]:not([type=checkbox])')],idx=all.indexOf(input);if(idx>=0&&idx<all.length-1){all[idx+1].focus();if(all[idx+1].select)all[idx+1].select();}else input.blur();}}};input.onblur=()=>{if(!weeklyBatchModeActive())input.readOnly=true;};}}

function sizeOperationalColumns(root=$('#app')){if(matchMedia('(max-width: 640px)').matches){for(const cell of root.querySelectorAll('.mobile-records th,.mobile-records td')){cell.style.removeProperty('min-width');cell.style.removeProperty('width');}return;}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 for(const table of root.querySelectorAll('table.operational-table:not(.personnel-edit-table):not(.segment-edit-table):not(.p301-table):not(.asset-history-table):not(.archive-table):not(.catalog-table):not([data-table-owner="quality"])')){
 const heads=[...table.tHead?.rows[0]?.cells||[]];if(!heads.length)continue;
 const data=table.dataset.columnValues?JSON.parse(table.dataset.columnValues):null;let column=0;
 for(const head of heads){if(head.querySelector('input')||head.classList.contains('management-column'))continue;
 const colIndex=column++;
 if(head.hidden){head.style.removeProperty('width');head.style.removeProperty('min-width');continue;}
 ctx.font=getComputedStyle(head).font;let width=ctx.measureText(head.textContent.trim()).width+48;
 const index=head.cellIndex,values=data?data.map(row=>row[colIndex]):[...table.tBodies[0]?.rows||[]].map(row=>row.cells[index]?.textContent);
 ctx.font=getComputedStyle(table.tBodies[0]?.rows[0]?.cells[index]||head).font;
 for(const value of values)for(const line of String(value??'').split(/\n/))width=Math.max(width,ctx.measureText(line).width+48);
 if(table.dataset.tableOwner==='registry'){const limits=[[88,116],[132,176],[280,420],[180,260],[220,300],[220,300]][colIndex];if(limits)width=Math.max(limits[0],Math.min(width,limits[1]));head.style.setProperty('width',Math.ceil(width)+'px','important');}head.style.minWidth=Math.ceil(width)+'px';
 }
 }
}

function pinIdentityColumns(){
 for(const table of $$('#app table[data-table-owner]')){
 const owner=table.dataset.tableOwner;if(!['weekly','registry'].includes(owner))continue;
 for(const cell of table.querySelectorAll('.identity-column')){cell.classList.remove('identity-column');cell.style.removeProperty('left');}
 if(matchMedia('(max-width: 640px)').matches)continue;
 const count=owner==='registry'?2:1,headers=[...table.tHead.rows[0].cells].filter(c=>!c.hidden&&!c.querySelector('input')&&!c.classList.contains('management-column'));let left=table.classList.contains('selection-active')?44:0;
 headers.slice(0,count).forEach(h=>{const index=h.cellIndex;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows]){if(row.cells.length!==table.tHead.rows[0].cells.length)continue;row.cells[index].classList.add('identity-column');row.cells[index].style.left=Math.round(left)+'px';}left+=h.getBoundingClientRect().width;});
 }
}
function disclosureFilters(host,nodes,key){nodes=nodes.filter(Boolean);if(!host||!nodes.length)return;const box=document.createElement('div');box.className='filter-disclosure';box.id='filters-'+key;nodes.forEach(n=>box.append(n));host.after(box);const toggle=document.createElement('button');toggle.type='button';toggle.className='btn icon-action filter-toggle';toggle.setAttribute('aria-label','เปิดหรือซ่อนตัวกรอง');toggle.setAttribute('title','ตัวกรอง');toggle.setAttribute('aria-controls',box.id);toggle.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 5h18M6 12h12M9 19h6"/><circle cx="8" cy="5" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/></svg>';host.querySelector('.search-field')?.after(toggle);if(!toggle.parentElement)host.prepend(toggle);const paint=()=>{box.hidden=!filterDisclosures.get(key);toggle.setAttribute('aria-expanded',String(!box.hidden));};toggle.onclick=()=>{filterDisclosures.set(key,!filterDisclosures.get(key));paint();};paint();}
function arrangeNextControls(){
 if(view==='dashboard'&&$('#app .dash-reference-dashboard')){bindReferenceDashboardControls();return;}
 if(view==='dashboard'){
  const period=$('#app .period-bar'),controls=period?.querySelector('.period-control'),headingActions=$('#app .page-heading>.actions');
  if(period&&controls){
   period.classList.add('dashboard-command-bar','dash-v25-filter');document.querySelector('#app .page-heading')?.classList.add('dash-v25-header-bar');
   const type=document.createElement('label');type.className='field dashboard-work-type';type.innerHTML=`ประเภทงาน<select id="category-filter"><option value="">ทุกประเภทงาน</option><option value="__none__" ${category==='__none__'?'selected':''}>ยังไม่ระบุประเภทงาน</option>${state.workTypes.filter(c=>!c.deletedAt).map(c=>`<option value="${c.id}" ${category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`;controls.append(type);
   type.querySelector('select').onchange=event=>{category=event.target.value;page=1;render();};
   const search=document.createElement('label');search.className='field dashboard-search-field';search.innerHTML=`ค้นหา<input id="search" class="search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="ค้นหาโครงการหรือเลขสัญญา" value="${esc(query)}">`;controls.append(search);
   if(headingActions?.children.length){const slot=document.createElement('div');slot.className='dashboard-primary-slot';for(const child of [...headingActions.children])slot.append(child);period.append(slot);headingActions.remove();}
   for(const duplicate of [...$$('#app #search')].slice(1))duplicate.remove();
   for(const duplicate of [...$$('#app #category-filter')].slice(1))duplicate.remove();
   const choices=[['dashboard-route','สายทาง',dashboardRoute,[...new Set(registryVisibleRecords().flatMap(r=>(r.segments||[]).map(s=>s.routeNumber)).filter(Boolean))].map(value=>({value,label:'ทล. '+value}))],['dashboard-supervisor','ผู้ควบคุมงาน',dashboardSupervisor,[...new Set(activeRows().map(x=>x.p.supervisor).filter(Boolean))].map(value=>({value,label:value}))],['dashboard-stage','สถานะสัญญา',dashboardStage,DASHBOARD_STAGES.map(x=>({value:x.key,label:x.label}))]];
   for(const [id,label,current,options]of choices){const field=document.createElement('label');field.className='field';field.innerHTML=`${esc(label)}<select id="${id}"><option value="${id==='dashboard-stage'?'all':''}">ทั้งหมด</option>${options.map(x=>`<option value="${esc(x.value)}" ${current===x.value?'selected':''}>${esc(x.label)}</option>`).join('')}</select>`;controls.append(field);field.querySelector('select').onchange=e=>{if(id==='dashboard-route')dashboardRoute=e.target.value;if(id==='dashboard-supervisor')dashboardSupervisor=e.target.value;if(id==='dashboard-stage')dashboardStage=e.target.value;page=1;render();};}
   const clear=document.createElement('button');clear.type='button';clear.className='btn';clear.textContent='ล้างตัวกรอง';clear.onclick=()=>{dashboardRoute='';dashboardSupervisor='';dashboardStage='all';query='';category='';filter='all';budgetFilter='';page=1;render();};controls.append(clear);
   const tools=document.createElement('details');tools.className='dashboard-export-tools';tools.innerHTML='<summary class="btn" aria-label="เครื่องมือภาพรวม">เครื่องมือเพิ่มเติม</summary><div class="dashboard-export-menu"></div>';for(const [label,task]of [['รีเฟรชข้อมูล',()=>actions['refresh-cloud']()],['ส่งออก CSV',()=>{const rows=filterDashboardRows(activeRows(),{query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage},state.contractRegistry);const cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';download('\ufeff'+[['เลขสัญญา','โครงการ','แผนสะสม %','ผลงานสะสม %','สถานะ'],...rows.map(row=>[row.p.contract,row.p.title,row.e.plan,row.e.actual,DASHBOARD_STAGES.find(x=>x.key===deriveContractStage(row))?.label])].map(row=>row.map(cell).join(',')).join('\r\n'),'ภาพรวมโครงการ-'+today()+'.csv','text/csv;charset=utf-8');}],['พิมพ์สรุป',()=>{const rows=filterDashboardRows(activeRows(),{query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage},state.contractRegistry);modal('พิมพ์สรุปภาพรวมโครงการ',`${renderModalAction('print',{id:'dashboard-print',label:'พิมพ์ / บันทึก PDF',variant:'primary',disabled:true})}<iframe id="dashboard-print-frame" title="สรุปภาพรวมโครงการ" style="width:100%;height:65vh;border:0"></iframe>`);const frame=$('#dashboard-print-frame');frame.srcdoc='<!doctype html><html lang="th"><meta charset="utf-8"><style>body{font:16px Tahoma,sans-serif;color:#111}table{border-collapse:collapse;width:100%}td,th{padding:8px;border:1px solid #777}</style><h1>ภาพรวมโครงการ</h1><p>'+esc(fundingName(state,funding))+' · ปีงบประมาณ '+year+'</p>'+renderContractStatusSection(computeStatusDistribution(rows))+renderPendingActionsTable(selectPendingActionRows(rows),true)+'</html>';frame.onload=()=>{$('#dashboard-print').disabled=false;};$('#dashboard-print').onclick=()=>withButtonLock($('#dashboard-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},error=>toast(error.message,true));}]]){const button=document.createElement('button');button.type='button';button.className='btn';button.textContent=label;button.onclick=()=>withButtonLock(button,task,error=>toast(error.message,true));tools.querySelector('.dashboard-export-menu').append(button);}period.append(tools);
   bindClearSearches(period);
  }
 }
 if(view==='p301'){const period=$('#app .p301-scope .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions){period.classList.add('period-actions-frame');period.append(actions);}}
 if(view==='projects'){const period=$('#app .registry-controls .period-bar'),actions=$('#app .page-heading > .actions');if(period&&actions)period.append(actions);}
 if(view==='weekly'){const tools=$('#search')?.closest('.filters'),period=$('#app .period-bar'),actions=period?.querySelector(':scope > .actions');if(tools){tools.classList.add('command-search-row');const row=document.createElement('div');row.className='actions';const batchBox=document.createElement('div');batchBox.className='weekly-batch-tools';batchBox.innerHTML='<button type="button" class="btn" id="save-weekly-drafts"></button>';row.append(batchBox);const saveBtn=batchBox.firstElementChild;saveBtn.onclick=()=>{syncWeeklyUpdateButton();if(saveBtn.disabled)return;if(saveBtn.dataset.weeklyUpdate==='save'){void withButtonLock(saveBtn,()=>saveAllWeeklyDrafts(selected),e=>toast(e.message,true)).finally(updateSaveStatus);return;}localStorage.setItem('pn-weekly-batch-mode',String(saveBtn.dataset.weeklyUpdate==='edit'));render();$('#save-weekly-drafts')?.focus({preventScroll:true});};for(const action of ['preview','new-report']){let b=$('#app [data-action="'+action+'"]');if(!b&&action==='new-report'){b=document.createElement('button');b.className='btn';b.type='button';b.dataset.action=action;b.onclick=newReport;}if(action==='new-report'&&b){b.classList.add('primary');b.innerHTML=miniIcon('add')+'<span>สร้างสัปดาห์ถัดไป</span>';}if(b)row.append(b);}const formButton=document.createElement('button');formButton.type='button';formButton.className='btn';formButton.id='weekly-form-settings';formButton.textContent='ตั้งค่าแบบฟอร์ม';formButton.onclick=()=>withButtonLock(formButton,weeklyFormDialog,e=>toast(e.message,true));row.insertBefore(formButton,row.querySelector('[data-action=new-report]'));const audit=document.createElement('button');audit.className='btn pn-management-action registry-link';audit.type='button';audit.id='weekly-registry-sync';audit.title='ดึงสัญญาที่ขาดจากทะเบียน โดยคงผลงานเดิม';audit.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 0) scale(.9)"/></svg><span>ซิงก์จากทะเบียนสัญญา</span>';audit.onclick=()=>withButtonLock(audit,checkReportLinks,e=>toast(e.message,true));$('#app .page-heading h1')?.append(audit);tools.append(row);const controls=period?.querySelector('.period-control');const week=controls?.querySelector('.week-control');if(week){week.classList.add('weekly-period');period.after(week);}disclosureFilters(tools,[$('#weekly-status'),$('#category-filter')],'weekly');const frame=$('.weekly-controls');if(frame&&row){if(actions?.children.length){const extra=document.createElement('details');extra.className='weekly-secondary';extra.innerHTML='<summary class="btn">จัดการสัปดาห์</summary>';extra.append(actions);const manage=frame.querySelector('.week-management');if(manage)extra.append(manage);frame.querySelector('.weekly-summary')?.before(extra);}period?.append(row);frame.prepend(period);}}}
 if(view==='reports'){$('#app .period-bar')?.classList.add('archive-period');}
 for(const table of $$('#app table[data-table-owner="expired"]')){const h=[...table.tHead.rows[0].cells].find(c=>c.textContent.trim()==='จัดการ');if(h){const index=h.cellIndex,count=table.tHead.rows[0].cells.length;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows])if(row.cells.length===count)row.cells[index]?.remove();}for(const row of table.tBodies[0].rows){if(!row.dataset.selectId)continue;row.tabIndex=0;row.title='ดับเบิลคลิกเพื่อดูรายละเอียดสัญญา';row.ondblclick=()=>registryDetailDialog(row.dataset.selectId);row.onkeydown=e=>{if(e.target===row&&e.key==='Enter')registryDetailDialog(row.dataset.selectId);};}}
 for(const row of $$('.archive-table tbody tr[data-select-id]')){row.tabIndex=0;row.ondblclick=e=>{if(!e.target.closest('button,a,input,select,label'))row.querySelector('[data-preview-archive-report]')?.click();};row.onkeydown=e=>{if(e.target===row&&['Enter',' '].includes(e.key)){e.preventDefault();row.querySelector('[data-preview-archive-report]')?.click();}};}
}
async function checkReportLinks(){try{
 await mutationTail;if(cloudMode&&navigator.onLine&&!outbox.some(j=>j.kind!=='activity')){if(editDrafts.size)throw Error('กรุณาบันทึกหรือยกเลิกค่าที่ค้างก่อนตรวจข้อมูลล่าสุด');const fresh=await loadWorkspace({funding,year,reportId:selected});if(fresh){state=fresh;normalizeState(state);activeRowsCache=undefined;await cacheWorkspace(state);render();}}
 await synchronizeReport();const r=report();if(r.id==='EMPTY')return toast('กรุณาสร้างรายงานก่อน',true);const a=reportLinkAudit(state,r,year,funding),visible=reportRowsMatching(activeRows()).length,hidden=a.visibleCount-visible;
 modal('ตรวจสอบการเชื่อมโยงทะเบียนสัญญา',`<p>${esc(fundingName(state,funding))} · ${year} · ${esc(weekLabel(r))}</p><div class="link-audit-summary">ทะเบียน ${a.registryCount} · ในรายงาน ${a.entryCount} · แสดงตามตัวกรอง ${visible} · ถูกกรองซ่อน ${hidden}</div><p>เชื่อมโยงตามทะเบียนสัญญาอัตโนมัติ โดยคงผลงานและหมายเหตุที่บันทึกไว้</p>${a.missing.length?'<h3>ยังไม่มีในรายงาน</h3><ul>'+a.missing.map(x=>'<li>'+esc(x.contract)+' · '+esc(x.title)+'</li>').join('')+'</ul>':'<p>สัญญาจากทะเบียนครบแล้ว</p>'}<p>เชื่อมซ้ำ ${a.duplicates.length} · ไม่พบข้อมูลสัญญา ${a.unresolved.length} · ผิดกลุ่มงบหรือปี ${a.outside.length}</p><div class="actions"><button type="button" class="btn" id="clear-report-filters">แสดงทุกรายการในรายงาน</button>${a.missing.length?'<button type="button" class="btn primary" id="fill-report-links">ลองเชื่อมโยงอีกครั้ง</button>':''}</div>`);
 $('#clear-report-filters').onclick=()=>{filter='all';budgetFilter='';category='';query='';page=1;tableSelections.delete('weekly:'+selected);$('#modal').close();render();};
 $('#fill-report-links')?.addEventListener('click',async e=>{const button=e.currentTarget;button.disabled=true;try{let added=0;await mutate('เติมสัญญาที่ขาดในรายงาน',s=>{added=fillMissingReportContracts(s,r.id,{automatic:true});},{format:'CSV',fileName:'เชื่อมโยงทะเบียนสัญญาอัตโนมัติ'});$('#modal').close();toast('เพิ่ม '+added+' สัญญาแล้ว');}catch(error){button.disabled=false;let el=$('#modal .link-audit-error');if(!el){el=document.createElement('p');el.className='link-audit-error form-error';el.setAttribute('role','alert');$('#modal .dialog-body').append(el);}el.textContent=error.message;}});
 }catch(e){toast(e.message,true);}}

function arrangeWeeklyControls(){if(view!=='weekly')return;const table=$('#app .table-card'),period=$('#app .period-bar');if(!table||!period)return;const frame=document.createElement('section');frame.className='card registry-controls weekly-controls';frame.setAttribute('aria-label','ตัวกรองและสรุปรายสัปดาห์');period.before(frame);frame.append(period);const manage=$('#app .week-management')||document.createElement('div');manage.classList.add('week-management');table.querySelector('.review-count')?.remove();if(manage.childNodes.length)frame.append(manage);const summary=$('#app .weekly-summary');if(summary){summary.querySelector('.summary-title')?.remove();frame.append(summary);}const filters=table.querySelector('.filters');if(filters){filters.querySelector('.sub')?.remove();filters.classList.add('weekly-control-tools');const select=document.createElement('div');select.id='weekly-control-tools';filters.append(select);frame.append(filters);}table.querySelector('.table-top')?.remove();table.classList.add('weekly-table-panel');}
function searchableContractorField(){return `<div class="field contractor-choice"><label for="contractor-choice-search">ผู้รับจ้างปลายทาง</label><input id="contractor-choice-search" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="contractor-choice-options" autocomplete="off" placeholder="พิมพ์ชื่อผู้รับจ้างหรือชื่อเรียกอื่น" required><input type="hidden" name="targetId"><div id="contractor-choice-options" role="listbox" aria-label="ผู้รับจ้างที่พบ" hidden></div><span class="choice-status" role="status"></span></div>`;}
function bindContractorChoice(options){const input=$('#contractor-choice-search'),list=$('#contractor-choice-options'),id=$('#modal [name=targetId]'),status=$('#modal .choice-status');let matches=[],active=-1,chosen='';const close=()=>{list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');};const select=index=>{const item=matches[index];if(!item)return;chosen=item.name;input.value=item.name;id.value=item.id;input.removeAttribute('aria-invalid');status.textContent='เลือก: '+item.name;const error=$('#modal .form-error');if(error)error.textContent='';input.dispatchEvent(new Event('change',{bubbles:true}));close();input.focus();};const paint=()=>{input.setAttribute('aria-expanded','true');list.hidden=false;list.innerHTML=matches.length?matches.map((item,i)=>`<button type="button" role="option" tabindex="-1" id="contractor-option-${i}" aria-selected="${i===active}" data-choice-index="${i}">${esc(item.name)}</button>`).join(''):'<p class="empty">ไม่พบผู้รับจ้าง ลองค้นหาชื่อส่วนอื่น</p>';if(active>=0){input.setAttribute('aria-activedescendant','contractor-option-'+active);list.children[active]?.scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');};const search=()=>{if(input.value!==chosen){id.value='';status.textContent='';}const q=contractorNameKey(input.value),direct=options.filter(x=>[x.name,...(x.aliases||[])].some(n=>contractorNameKey(n).includes(q))),suggested=q?contractorCandidates({contractors:options},input.value).suggestions:[];matches=[...direct,...suggested.map(x=>options.find(o=>o.id===x.id)).filter(x=>x&&!direct.some(o=>o.id===x.id))];active=-1;paint();};input.addEventListener('input',e=>{if(!e.isComposing)search();});input.addEventListener('compositionend',search);input.addEventListener('focus',search);input.addEventListener('keydown',e=>{if(e.isComposing)return;if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(list.hidden)search();active=matches.length?Math.max(0,Math.min(matches.length-1,active+(e.key==='ArrowDown'?1:-1))):-1;paint();}else if(e.key==='Enter'&&!list.hidden){e.preventDefault();if(active>=0)select(active);}else if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();}else if(e.key==='Tab')close();});list.onpointerdown=e=>e.preventDefault();list.onclick=e=>{const button=e.target.closest('[data-choice-index]');if(button)select(+button.dataset.choiceIndex);};input.onblur=()=>{setTimeout(()=>{if(!input.closest('.contractor-choice')?.contains(document.activeElement))close();},0);};}

async function contractorTransferDialog(id){try{await mutationTail;if(!navigator.onLine||!cloudMode||outbox.some(j=>j.kind!=='activity'))throw Error('การย้ายหลายสัญญาต้องเชื่อมต่อและส่งงานค้างให้ครบก่อน');const fresh=await cloud.loadActiveCloud();if(fresh.revision!==state.revision)throw Error('ข้อมูลเปลี่ยนแปลงแล้ว กรุณาโหลดล่าสุดก่อนย้าย');state={...fresh,importHistoryDeferred:true};const from=state.contractors.find(c=>c.id===id);if(!from)return;const refs=state.contractRegistry.filter(r=>r.contractorId===id);modal('ย้ายไปใช้ผู้รับจ้างที่ถูกต้อง',`<p><strong>${esc(from.name)}</strong> · ${refs.length} สัญญาในทุกปี</p><form>${searchableContractorField()}<details><summary>สัญญาที่จะย้าย</summary>${refs.map(r=>`<p>${esc(r.contract)} · ${r.year} · ${esc(fundingName(state,r.funding))}</p>`).join('')||'<p>ไม่มีสัญญาอ้างอิง</p>'}</details><p class="hint">ย้ายการอ้างอิงแล้วลบชื่อเก่าจากข้อมูลพื้นฐาน ชื่อต้นฉบับและรายงานที่ปิดแล้วคงเดิม</p><label><input type="checkbox" name="rememberAlias"> บันทึกชื่อเดิมเป็นชื่อเรียกอื่นของผู้รับจ้างปลายทาง</label>${buttons('ยืนยันย้ายการอ้างอิง')}</form>`,f=>mutate('ย้ายผู้รับจ้าง '+from.name,s=>{if(!f.get('targetId'))throw Error('เลือกผู้รับจ้างปลายทางจากรายการค้นหาก่อนยืนยัน');reassignContractor(s,id,String(f.get('targetId')),{remember:f.has('rememberAlias')});},{format:'CSV',fileName:'ย้ายการอ้างอิงผู้รับจ้าง'}));bindContractorChoice(state.contractors.filter(c=>c.id!==id));}catch(e){toast(e.message,true);}}
function bindInlineReportNames(){for(const el of $$('[data-inline-name]')){el.ondblclick=()=>startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);el.onclick=()=>{if(matchMedia('(pointer:coarse)').matches)startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);};el.onkeydown=e=>{if(e.key==='Enter'||e.key==='F2'){e.preventDefault();startInlineReportName(el.dataset.inlineName,el.dataset.nameKind);}};}$$('[data-transfer-contractor]').forEach(b=>b.onclick=()=>contractorTransferDialog(b.dataset.transferContractor));}
function startInlineReportName(pid,kind='title'){const reportId=selected,r=report(),p=projectAt(state,r,pid),host=$$('[data-inline-name]').find(x=>x.dataset.inlineName===pid&&x.dataset.nameKind===kind);if(!p||!host||host.querySelector('input'))return;const value=p[kind]||'',original=host.innerHTML,input=document.createElement('input'),label=kind==='title'?'ชื่องาน':kind==='contractor'?'ผู้รับจ้าง':'ผู้ควบคุมงาน',options=kind==='title'?state.workNames:kind==='contractor'?state.contractors:state.supervisors,list=document.createElement('datalist'),openedAt=Date.now();input.className='inline-name-input';input.value=value;input.maxLength=1000;input.setAttribute('aria-label','แก้'+label+'ในรายงาน');list.id='inline-report-options';list.innerHTML=[...new Set(options.map(x=>x.name))].map(n=>`<option value="${esc(n)}"></option>`).join('');input.setAttribute('list',list.id);host.replaceChildren(input,list);bindClearSearches(host);input.focus();input.select();let saving=false,cancelled=false;const commit=async()=>{if(saving||cancelled)return;let text=input.value.trim();if(!text){input.setAttribute('aria-invalid','true');toast('กรุณาระบุ'+label+' หรือกด Escape เพื่อยกเลิก',true);return;}if(kind==='supervisor'&&state.supervisors.some(x=>x.name===text))text=shortSupervisor(text);if(text===value){cancelled=true;host.innerHTML=original;return;}saving=true;input.disabled=true;try{await mutate('แก้'+label+'ที่แสดงในรายงาน '+p.contract,s=>{const rr=s.reports.find(x=>x.id===reportId);if(!rr)throw Error('ไม่พบรายงาน กรุณาโหลดข้อมูลล่าสุด');setReportDisplayName(s,rr,pid,text,kind==='contractor'?'contractor':kind==='supervisor');});}catch(e){saving=false;input.disabled=false;input.setAttribute('aria-invalid','true');const info=saveFailureInfo(e),message=document.createElement('span');message.className='inline-save-error';message.setAttribute('role','alert');message.textContent=info.reason+' · '+info.fix;host.querySelector('.inline-save-error')?.remove();host.append(message);input.focus();}};input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();void commit();}if(e.key==='Escape'){e.preventDefault();cancelled=true;host.innerHTML=original;host.focus();}};input.onblur=()=>{if(!cancelled&&!saving&&input.value.trim()){if(Date.now()-openedAt<180&&input.value.trim()===value){requestAnimationFrame(()=>{if(input.isConnected)input.focus({preventScroll:true});});return;}void commit();}};}

let p301Filter='all',p301Query='';
const p301StatusLabel={all:'สัญญาทั้งหมด',ready:'พร้อมจัดทำ',done:'จัดทำแล้ว',pending:'รอคิดค่าเสื่อม',exempt:'รับรู้เป็นค่าใช้จ่าย'};
/** Render p301 from the current validated scope. @returns {string} HTML; does not save business records. */
const getP301Bindings=() => ({ esc, fmt, money, registryCurrent, latestContractEntry, rowFactsHTML, renderIconAction, renderModalAction, p301Record, p301WorkflowStatus, p301MatchesFilteredRecord, registryRecords, renderReferenceMetrics, selectP301ReferenceMetrics });
function p301(){
 if(!PN_PAGES.p301){
  loadP301Page(getP301Bindings,()=>{if(view==='p301')render();});
  return p301PageFailed
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนคุมทรัพย์สินไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าทะเบียนคุมทรัพย์สิน…</div>';
 }
 return PN_PAGES.p301(getPageContext());
}
function p301EditDialog(id){
 const r=findRegistryRecord(id),d=p301Record(state,r),scope=r.funding,province=scope==='PROVINCE',before=canonicalData(r.p301||{}),options=[{value:'',label:'กำหนดเอง / คงค่าปัจจุบัน'},...d.variants.map((v,i)=>({value:String(i),label:(v.label||v.feature)+' · '+v.usefulLifeYears+' ปี / '+v.rate+'%'}))];
 modal('ตั้งค่า พ.3-01 · '+r.contract,`<form id="p301-form" novalidate><section class="p301-source"><strong>${esc(r.title)}</strong><p>${esc(d.contractorName)} · ${esc(d.contractorAddress||'ยังไม่มีที่อยู่ในข้อมูลพื้นฐาน')} · ${esc(d.contractorPhone||'ยังไม่มีโทรศัพท์')}</p><p>รหัสทะเบียน ${esc(d.registryWorkCode)}${!province&&d.workCode!==d.registryWorkCode?' → รหัสค่าเสื่อม '+esc(d.workCode):''}</p><p>ลงนาม ${r.signedAt?fmt(r.signedAt):'–'} · ส่งมอบ ${r.deliveryDate?fmt(r.deliveryDate):'–'} · ตรวจรับ ${r.acceptanceDate?fmt(r.acceptanceDate):'–'}</p><p>${esc(d.costSource)} ${d.totalCost.toLocaleString('th-TH',{minimumFractionDigits:2})} บาท</p></section><div class="form-grid">${province?smartChoiceField('รหัสงานกรมทางหลวงสำหรับ พ.3-01','p301-work-code','workCodeOverride',d.workCode)+'<p class="hint" data-p301-province-code-note>เลือกเองเฉพาะ พ.3-01 ไม่เปลี่ยนรหัสในทะเบียนสัญญา</p>':''}${selectField('ลักษณะย่อยตามรหัสงาน','variant',options,'')}${selectField('การรับรู้','recognitionOverride',[{value:'asset',label:'สินทรัพย์ — จัดทำ พ.3-01'},{value:'expense',label:'ค่าใช้จ่าย — ไม่คิดค่าเสื่อม'}],d.recognitionType)}${selectField('ประเภทสินทรัพย์','assetCategory',P301_CATEGORIES,d.assetCategory)}${field('ลักษณะ / คุณสมบัติ','featureLabel',d.featureLabel)}${field('รุ่น / แบบ / รายละเอียด','modelSpec',d.modelSpec)}${selectField('วิธีนับวันคำนวณค่าเสื่อมราคา','dayCountMethod',P301_DAY_METHODS,d.dayCountMethod)}${field('วันที่เริ่มคิดค่าเสื่อม (ปรับเองได้)','acquisitionDate',d.acquisitionDate,'date')}${field('อายุใช้งาน (ปี)','usefulLifeYears',d.usefulLifeYears,'number','min="0" max="100" step="1"')}${field('อัตราค่าเสื่อมต่อปี (%)','depreciationRate',d.depreciationRate,'number','min="0" max="100" step="0.01" readonly')}${selectField('ประเภทเงิน','fundType',P301_FUNDS,d.fundType||d.defaultFundType)}${selectField('วิธีการได้มา','procurementMethod',P301_METHODS,d.procurementMethod||d.defaultProcurementMethod)}${selectField('ชื่อในแบบฟอร์ม','partyRole',P301_PARTY_ROLES,d.partyRole||'contractor')}${field('จำนวนหน่วย','unitCount',d.unitCount,'number','min="0.001" step="any"')}<label class="field">หน่วยนับ<input name="unitLabel" list="p301-unit-options" value="${esc(d.unitLabel||'')}" autocomplete="off" placeholder="เลือกหรือพิมพ์หน่วยนับ"><datalist id="p301-unit-options">${quantityUnits(state,d.unitLabel).map(x=>`<option value="${esc(x.value||x)}">`).join('')}</datalist></label>${field('ปริมาณงานใต้รายการ','subQuantityText',d.subQuantityText)}${field('ข้อความรายการ (เว้นว่างเพื่อดึงจากสัญญา)','customDescription',r.p301?.customDescription||'','textarea')}${field('ชื่อหัวหน้างาน','preparedBy',d.preparedBy)}${field('ตำแหน่งหัวหน้างาน','preparedPosition',d.preparedPosition)}${field('ชื่อผู้อำนวยการ','approvedBy',d.approvedBy)}${field('ตำแหน่งผู้อำนวยการ','approvedPosition',d.approvedPosition)}${field('หมายเหตุ','note',d.note||'','textarea')}</div><label><input type="checkbox" name="confirmed" ${d.confirmed?'checked':''}> ตรวจสอบข้อมูล พ.3-01 แล้ว</label><div class="dialog-actions"><button type="submit" class="btn primary">บันทึก พ.3-01</button></div></form>`,async values=>withButtonLock($('#p301-form [type=submit]'),async()=>{
 const next=Object.fromEntries([...values.entries()].filter(([k])=>k!=='variant'));for(const key of ['unitCount','usefulLifeYears','depreciationRate'])next[key]=Number(next[key]);next.confirmed=values.has('confirmed');if(province){if(next.workCodeOverride&&!p301ProvinceCode(next.workCodeOverride,workCodePath))throw Error('เลือกรหัสงานจากบัญชีกรมทางหลวง');if(next.confirmed&&next.recognitionOverride==='asset'&&!next.workCodeOverride)throw Error('กรุณาเลือกรหัสงานสำหรับ พ.3-01 ก่อนยืนยัน');}else delete next.workCodeOverride;if(next.recognitionOverride==='asset'){const check=p301Record(state,{...r,p301:next});if(next.confirmed){calculateP301Schedule(check);if(check.issues.length)throw Error(check.issues.join(' · '));}else if(check.acquisitionDate&&check.usefulLifeYears&&check.depreciationRate&&check.totalCost>=1)calculateP301Schedule(check);}await mutate('ตั้งค่า พ.3-01 '+r.contract,s=>{const target=s.contractRegistry.find(x=>x.id===id);if(!target||target.funding!==scope||canonicalData(target.p301||{})!==before)throw Error('ข้อมูล พ.3-01 เปลี่ยนแล้ว กรุณาเปิดใหม่ก่อนบันทึก');const base=p301Record(s,{...target,p301:province?{workCodeOverride:next.workCodeOverride}:{}});target.p301=Object.fromEntries(Object.entries(next).filter(([key,value])=>key==='dayCountMethod'?true:key==='confirmed'?value===true:['customDescription','workCodeOverride'].includes(key)?Boolean(value):key==='recognitionOverride'?value!==base.recognitionType:key==='fundType'?value!==base.defaultFundType:key==='procurementMethod'?value!==base.defaultProcurementMethod:value!==(base[key]??'')));});
 }));
 const form=$('#p301-form'),featureInput=form.elements.featureLabel,lifeInput=form.elements.usefulLifeYears,rateInput=form.elements.depreciationRate;let current=d;const rules=()=>{lifeInput.readOnly=Boolean(depreciationSourceRule(current.depreciationCode));};rules();if(province)bindP301ProvinceCode(form,workCodeOptions({}),()=>{const next=p301Record(state,{...r,p301:{...r.p301,workCodeOverride:form.elements.workCodeOverride.value}});refreshP301ManualCode(form,current,next);current=next;rules();});featureInput.oninput=()=>{const rule=depreciationSourceRule(current.depreciationCode,featureInput.value);if(rule){lifeInput.value=rule.usefulLifeYears;rateInput.value=rule.depreciationRate;}};lifeInput.oninput=()=>{rateInput.value=Number(lifeInput.value)>0?+(100/Number(lifeInput.value)).toFixed(2):0;};form.elements.variant.onchange=e=>{const v=current.variants[Number(e.target.value)];if(e.target.value===''||!v)return;for(const [key,value]of Object.entries({featureLabel:v.label&&v.feature==='-'?v.label:v.feature,assetCategory:v.assetCategory||'',usefulLifeYears:v.usefulLifeYears,depreciationRate:v.rate,recognitionOverride:v.recognitionType||'asset'}))form.elements[key].value=value;};
}
function p301CurrentLayout(){return p301LayoutConfig(state.settings.p301.layouts?.[funding]||{});}
function p301ReadyRecords(){const filters={p301Filter,p301Query,advancedFilterMatch,p301WorkflowStatus};let rows=registryRecords(state,year,funding).map(r=>({r,data:p301Record(state,r)})).filter(item=>p301MatchesFilteredRecord(item,filters)).map(item=>item.data);const key='p301:'+funding+':'+year;if(tableModel(key).active){const ids=selectionFor(key,rows.map(r=>r.id));if(!ids.length)throw Error('กรุณาเลือกรายการที่จะออกรายงาน');rows=rows.filter(r=>ids.includes(r.id));if(rows.some(r=>r.status!=='ready'||r.issues.length))throw Error('รายการที่เลือกยังมีข้อมูลไม่ครบ กรุณาตรวจ พ.3-01 ก่อนออกรายงาน');}const ready=rows.filter(d=>d.status==='ready'&&!d.issues.length);if(!ready.length)throw Error('ยังไม่มีรายการพร้อมจัดทำ กรุณาระบุวันตรวจรับ ยอดเบิกจ่าย และกฎค่าเสื่อมก่อน');return ready;}
async function p301AllYearsPDF(){await mutationTail;if(!navigator.onLine||!cloudMode)throw Error('PDF รวมทุกปีต้องอ่านข้อมูลครบจากฐานข้อมูล กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วโหลดข้อมูลล่าสุด');if(outbox.some(j=>j.kind!=='activity'))throw Error('มีข้อมูลรอส่ง กรุณาส่งข้อมูลให้สำเร็จก่อนสร้าง PDF รวมทุกปี');const data=await cloud.loadP301ExportCloud(funding);const all=(data.contractRegistry||[]).filter(r=>!r.deletedAt&&(r.funding||'DOH')===funding).sort((a,b)=>Number(a.year)-Number(b.year)||String(a.contract).localeCompare(String(b.contract),'th',{numeric:true})).map(r=>({...p301Record(data,r),fiscalYear:r.year})),records=all.filter(r=>r.status==='ready'&&!r.issues.length),pending=all.filter(r=>r.recognitionType!=='expense'&&(r.status!=='ready'||r.issues.length));if(!records.length)throw Error('ยังไม่มีสัญญาพร้อมส่งออกในทุกปีของกลุ่มงบนี้ กรุณาตรวจวันตรวจรับ ยอดเบิกจ่าย และกฎค่าเสื่อม');await document.fonts.load('16px "TH SarabunPSK"');const paper=records.map(r=>p301ReportHTML(r,p301CurrentLayout())).join('');modal('PDF ทะเบียนคุมทรัพย์สิน · รวมทุกปี',`<p class="hint">${esc(fundingName(state,funding))} · ${records.length} สัญญา · ปี ${[...new Set(records.map(r=>r.fiscalYear))].join(', ')} · รวมเป็น PDF ไฟล์เดียว · ไม่ต้องจัดทำ ${all.filter(r=>r.recognitionType==='expense').length} สัญญา</p>${pending.length?'<details class="notice"><summary>ยังส่งออกไม่ได้ '+pending.length+' สัญญา — ดูข้อมูลที่ต้องเติม</summary>'+pending.map(r=>'<p>'+esc(r.contractNo)+' · '+esc(r.issues.join(' · '))+'</p>').join('')+'</details>':''}${renderModalAction('print',{id:'p301-all-print',label:'พิมพ์ / บันทึก PDF ไฟล์เดียว',variant:'primary',disabled:true})}<iframe class="p301-preview" title="ทะเบียนคุมทรัพย์สินทุกปี"></iframe>`);$('#modal').style.width='1320px';const frame=$('.p301-preview');frame.onload=()=>{$('#p301-all-print').disabled=false;};frame.srcdoc=p301PreviewHTML(paper).replace('<head>','<head><title>'+esc(p301PdfStem(records,{allYears:true}))+'</title>');$('#p301-all-print').onclick=()=>withButtonLock($('#p301-all-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},e=>toast(e.message,true));}
async function p301DownloadImages(records,layout){const files={};let count=0;for(const record of records){const images=await p301ImageBlobs(record,layout);for(const [i,blob]of images.entries()){count++;files[(record.contractNo||'พ.3-01').replace(/[\\/:*?"<>|]/g,'-')+'-หน้า-'+(i+1)+'.png']=new Uint8Array(await blob.arrayBuffer());}}if(count===1){const [name,bytes]=Object.entries(files)[0];download(bytes,name,'image/png');}else download(zip(files),'พ.3-01-รูปภาพ.zip','application/zip');}
async function p301PreviewDialog(ids){await ensureScope();await document.fonts.load('16px "TH SarabunPSK"');const records=ids?(Array.isArray(ids)?ids:[ids]).map(id=>p301Record(state,findRegistryRecord(id))):p301ReadyRecords();if(records.some(r=>r.issues.length||r.status!=='ready'))throw Error('รายการนี้ยังไม่พร้อมจัดทำ กรุณาตรวจข้อมูลก่อน');const layout=p301CurrentLayout();modal('ตัวอย่างทะเบียนคุมทรัพย์สิน พ.3-01',`<div class="p301-preview-actions"><span class="hint">${records.length} สัญญา · หน้าต่อซ้ำข้อมูลตั้งต้น · ลงนามหน้าสุดท้าย</span>${renderModalAction('tools',{id:'p301-layout',label:'ตั้งค่าแบบฟอร์ม'})}${renderModalAction('print',{id:'p301-print',label:'พิมพ์ / บันทึก PDF',variant:'primary',disabled:true})}${renderModalAction('export',{id:'p301-preview-image',label:'ดาวน์โหลดภาพ'})}${renderModalAction('export',{id:'p301-preview-xlsx',label:'ดาวน์โหลด Excel'})}</div><iframe class="p301-preview" title="ตัวอย่างทะเบียนคุมทรัพย์สิน พ.3-01"></iframe>`);$('#modal').style.width='1320px';const frame=$('.p301-preview');frame.onload=()=>{$('#p301-print').disabled=false;};frame.srcdoc=p301PreviewHTML(records.map(r=>p301ReportHTML(r,layout)).join('')).replace('<head>','<head><title>'+esc(p301PdfStem(records))+'</title>');const safe=(selector,task)=>{$(selector).onclick=()=>withButtonLock($(selector),task,e=>toast(e.message,true));};safe('#p301-print',async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.focus();frame.contentWindow.print();});safe('#p301-preview-image',()=>p301DownloadImages(records,layout));safe('#p301-preview-xlsx',async()=>download(p301XlsxBlob(records,layout),'พ.3-01.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));safe('#p301-layout',async()=>p301LayoutDialog(records,true));}
function p301PreviewHTML(body){return `<!doctype html><html lang="th"><head><meta charset="utf-8"><base href="${esc(appBaseHref())}"><link rel="stylesheet" href="${esc(releasePrintStylesheet(appBaseHref(),import.meta.url,PN_OFFLINE_DIGESTS['styles.css']))}"></head><body class="p301-print-body">${body}</body></html>`;}
function p301LayoutDialog(records=[],formSettings=false){const group=funding,baseline=p301CurrentLayout(),formConfig={...state.settings.p301,...state.settings.p301.forms?.[group]},formFields=[['ส่วนราชการ','department'],['หน่วยงาน','division'],['ชื่อหัวหน้างาน','preparedBy'],['ตำแหน่งหัวหน้างาน','preparedPosition'],['ชื่อผู้อำนวยการ','approvedBy'],['ตำแหน่งผู้อำนวยการ','approvedPosition']];modal((formSettings?'ตั้งค่าแบบฟอร์ม พ.3-01 · ':'ปรับรูปแบบตาราง พ.3-01 · ')+fundingName(state,group),`<form id="p301-layout-form" novalidate><p class="hint">บันทึกแยกตามกลุ่มงบ ใช้กับ PDF ภาพ และ Excel โดยไม่เปลี่ยนข้อมูลสัญญาหรือสูตรค่าเสื่อม</p><div class="p301-layout-workspace"><section class="p301-layout-controls">${formSettings?'<section class="p301-form-config">'+formFields.map(([label,key])=>field(label,key,formConfig[key])).join('')+selectField('ประเภทเงินเริ่มต้น','defaultFundType',P301_FUNDS,formConfig.defaultFundType)+selectField('วิธีการได้มาเริ่มต้น','defaultProcurementMethod',P301_METHODS,formConfig.defaultProcurementMethod)+'</section>':''}${P301_COLUMNS.map((label,i)=>field(label.replace(/\n/g,' '),'width'+i,baseline.widths[i],'number','min="24" max="1000" step="1"')).join('')}${field('ขนาดตัวอักษร','fontSize',baseline.fontSize,'number','min="10" max="20" step="0.5"')}${field('ความสูงแถวค่าเสื่อม','rowHeight',baseline.rowHeight,'number','min="16" max="40"')}${field('ความสูงช่องรายการตั้งต้น','descriptionHeight',baseline.descriptionHeight,'number','min="80" max="300"')}${field('ระยะห่างก่อนลงนาม','signatureGap',baseline.signatureGap,'number','min="32" max="180"')}${field('ระยะขอบซ้าย / ขวา','margin',baseline.margin,'number','min="20" max="55"')}${field('จำนวนแถวสูงสุดต่อหน้า','maxRows',baseline.maxRows,'number','min="4" max="30"')}${renderModalAction('clear',{id:'p301-layout-reset',label:'คืนค่าเริ่มต้น'})}</section><section class="p301-layout-output"><div class="p301-preview-actions">${renderModalAction('preview',{id:'p301-layout-preview',label:'แสดงตัวอย่าง'})}${renderModalAction('print',{id:'p301-layout-print',label:'ทดสอบพิมพ์ / PDF',variant:'neutral',disabled:true})}${renderModalAction('export',{id:'p301-layout-image',label:'ดาวน์โหลดภาพตัวอย่าง',variant:'neutral',disabled:!records.length})}${renderModalAction('export',{id:'p301-layout-excel',label:'ดาวน์โหลด Excel ตัวอย่าง',variant:'neutral',disabled:!records.length})}</div><p class="hint" id="p301-layout-status" role="status">รูปแบบที่ใช้อยู่</p><iframe class="p301-preview" title="ตัวอย่างรูปแบบตาราง พ.3-01"></iframe></section></div><div class="dialog-actions">${renderModalAction('save',{type:'submit',label:'บันทึกและนำไปใช้'})}</div></form>`,async values=>withButtonLock($('#p301-layout-form [type=submit]'),async()=>{const cfg=read(values);if(records[0]?.status==='ready'&&!records[0].issues.length)p301Document(records[0],cfg);await mutate('ปรับรูปแบบ พ.3-01 '+fundingName(state,group),s=>{s.settings.p301.layouts={...s.settings.p301.layouts,[group]:cfg};if(formSettings){s.settings.p301.dateSource='acceptanceDate';s.settings.p301.forms={...s.settings.p301.forms,[group]:Object.fromEntries([...values].filter(([k])=>formFields.some(([,field])=>field===k)||['defaultFundType','defaultProcurementMethod'].includes(k)))};}});}));$('#modal').style.width='1380px';const controlHost=$('#modal .p301-layout-controls');if(controlHost){const groups=[['หน่วยงานและผู้ลงนาม',['department','division','preparedBy','preparedPosition','approvedBy','approvedPosition','defaultFundType','defaultProcurementMethod']],['คอลัมน์ในเอกสาร',Array.from({length:12},(_,i)=>'width'+i)],['ขนาดและระยะห่าง',['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows']]];for(const [title,keys]of groups){const nodes=keys.map(key=>controlHost.querySelector('[name='+key+']')?.closest('label')).filter(Boolean);if(!nodes.length)continue;const section=document.createElement('details');section.className='p301-settings-group';section.open=true;const summary=document.createElement('summary');summary.textContent=title;section.append(summary,...nodes);controlHost.insertBefore(section,controlHost.querySelector('#p301-layout-reset'));}controlHost.querySelector('.p301-form-config')?.remove();}const read=values=>p301LayoutConfig({widths:Array.from({length:12},(_,i)=>Number(values.get('width'+i))),...Object.fromEntries(['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows'].map(k=>[k,Number(values.get(k))]))}),current=()=>read(new FormData($('#p301-layout-form'))),frame=$('.p301-preview');let previewConfig;
 const sampleRecords=()=>{if(!formSettings)return records;const values=new FormData($('#p301-layout-form')),draft=Object.fromEntries([...values].filter(([k])=>formFields.some(([,field])=>field===k)||['defaultFundType','defaultProcurementMethod'].includes(k)));return records.map(r=>({...r,...draft}));};const refresh=()=>{const cfg=current(),previewReady=!!records[0]&&records[0].status==='ready'&&!records[0].issues.length;previewConfig=cfg;frame.onload=()=>{$('#p301-layout-print').disabled=!previewReady;};for(const id of ['#p301-layout-image','#p301-layout-excel'])$(id).disabled=!previewReady;frame.srcdoc=p301PreviewHTML(records.length?p301StudioHTML(sampleRecords()[0],cfg):'<p>ยังไม่มีสัญญาพร้อมคำนวณในกลุ่มงบนี้ สามารถบันทึกรูปแบบไว้ก่อนได้</p>');$('#p301-layout-status').textContent=records.length?(previewReady?p301Document(sampleRecords()[0],cfg).pages.length+' หน้า · ตัวอย่างยังไม่บันทึก':'ตัวอย่างข้อมูลล่าสุด · ยังไม่ส่งออก: '+records[0].issues.join(' · ')):'ยังไม่มีข้อมูลพร้อมแสดงตัวอย่าง';};const safe=(selector,fn)=>{$(selector).onclick=()=>withButtonLock($(selector),fn,e=>toast(e.message,true));};safe('#p301-layout-preview',async()=>refresh());safe('#p301-layout-print',async()=>{if(canonicalData(current())!==canonicalData(previewConfig))await new Promise(resolve=>{frame.addEventListener('load',resolve,{once:true});refresh();});await frame.contentDocument.fonts.ready;frame.contentWindow.print();});safe('#p301-layout-image',()=>p301DownloadImages(sampleRecords().slice(0,1),current()));safe('#p301-layout-excel',async()=>download(p301XlsxBlob(sampleRecords().slice(0,1),current()),'ตัวอย่างรูปแบบ-พ.3-01.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));safe('#p301-layout-reset',async()=>{const cfg=p301LayoutConfig();for(const [i,w]of cfg.widths.entries())$('#p301-layout-form [name=width'+i+']').value=w;for(const key of ['fontSize','rowHeight','descriptionHeight','signatureGap','margin','maxRows'])$('#p301-layout-form [name='+key+']').value=cfg[key];refresh();});let formPreviewTimer;$('#p301-layout-form').oninput=e=>{if(formSettings){clearTimeout(formPreviewTimer);if(!e.isComposing)formPreviewTimer=setTimeout(()=>{if($('#p301-layout-form'))try{refresh();}catch(error){$('#p301-layout-status').textContent=error.message;}},180);}$('#p301-layout-status').textContent='มีการปรับค่า ยังไม่ได้บันทึก กดแสดงตัวอย่างเพื่อตรวจทุกประเภทไฟล์';};refresh();}
let historyPayload=null,historyLoading=false,historyError='',historyYear='all',historyFunding='all',historyRoute='',historyControl='',historySide='all',historyZoom=1,historyScrollLeft=0,historyShowSegments=false,historyShowAllKm=false,historyQuery='',historyToken=0;const historyCache=new Map();
function mergedAssetCatalog(payload=historyPayload){
 const local={contractRegistry:(state?.contractRegistry||[]).filter(r=>(historyYear==='all'||Number(r.year)===Number(historyYear))&&(historyFunding==='all'||(r.funding||'DOH')===historyFunding))};
 const assets=payload?.assets ?? assetRouteCatalog(local).map(a=>({...a,contractCount:a.contractIds.length}));
 return currentAssetHistoryCatalog(selectSyncedRoadCatalogRows(highwayState.registryData),assets,canonicalSectionName);
}
function chooseHistoryAsset(list,route=historyRoute,control=historyControl){return list.find(a=>a.routeNumber===route&&a.controlSection===control)||list[0]||null;}
function activeHistoryAsset(){return chooseHistoryAsset(mergedAssetCatalog());}
async function loadAssetHistory(focusId){
 const token=++historyToken,route=historyRoute,control=historyControl;
 const year=historyYear==='all'?null:Number(historyYear),funding=historyFunding==='all'?null:historyFunding;
 const key=JSON.stringify([route,control,year,funding]);
 const redraw=(id=focusId)=>{const restore=id&&document.activeElement?.id===id;render();if(restore)$('#'+id)?.focus({preventScroll:true});};historyLoading=true;historyError='';redraw();
 try{
  let data;
  if(cloudMode&&navigator.onLine){
   const read=(route,control)=>cloud.loadAssetHistoryCloud({route,control,year,funding});
   const [initial]=await Promise.all([read(route,control),highwayState.loaded?null:loadHighwayRegistry({silent:true})]);
   if(token!==historyToken)return;
   if(!highwayState.loaded&&highwayState.error)throw Error(highwayState.error);
   const chosen=chooseHistoryAsset(mergedAssetCatalog(initial),route,control);
   const [batches]=chosen?await Promise.all([Promise.all(chosen.aliases.map(a=>a.routeNumber===initial.asset?.routeNumber&&a.controlSection===initial.asset?.controlSection
    ? initial : read(a.routeNumber,a.controlSection))),loadAssetPavementSection(selectAssetHighwayContext(chosen,highwayState.registryData||{}).sectionId)]):[[]];
   if(token!==historyToken)return;
   const records=new Map(batches.flatMap(b=>(b.contractRegistry||[]).map(r=>[r.id,r])));
   data={...initial,asset:chosen,contractRegistry:[...records.values()]};
   historyCache.set(key,data);
   if(chosen)historyCache.set(JSON.stringify([chosen.routeNumber,chosen.controlSection,year,funding]),data);
  }else{
   if(!highwayState.loaded&&!highwayState.loading)await loadHighwayRegistry({silent:true});
   if(token!==historyToken)return;
   const cached=historyCache.get(key);
   data=cached?{...cached,offline:true}:{asset:chooseHistoryAsset(mergedAssetCatalog(null),route,control),contractRegistry:state.contractRegistry,years:state.years,fundingSources:state.fundingSources,offline:true,unlinkedContracts:state.contractRegistry.filter(r=>!(r.segments||[]).some(x=>x.routeNumber&&x.controlSection)).length};
  }
  historyPayload=data;
  historyRoute=data.asset?.routeNumber||'';historyControl=data.asset?.controlSection||'';
 }catch(e){if(token===historyToken){historyPayload=null;historyError=e.message;}}
 finally{if(token===historyToken){historyLoading=false;if(view==='assetHistory'){const picker=$('.ah-filter-card .pn-smart-choice-trigger[aria-expanded=true]');if(picker)PN_PAGES.assetHistoryChoices.defer(picker,id=>{if(view==='assetHistory'&&token===historyToken)redraw(id);});else redraw();}}}
}
function historyRows(){const active=activeHistoryAsset();return active?assetHistoryRows(historyPayload||state,{routeNumber:active.routeNumber,controlSection:active.controlSection,aliases:active.aliases,sectionId:active.id,year:historyYear==='all'?null:Number(historyYear),funding:historyFunding==='all'?null:historyFunding}):[];}
/** Render assetHistory from the current validated scope. @returns {string} HTML; does not save business records. */
const getAssetHistoryBindings=()=> ({renderIconAction,districtOptions:frame=>{if(!cloudMode||!navigator.onLine||!highwayState.loaded||highwayState.isSyntheticFallback)throw Error('ต้องออนไลน์และโหลดทะเบียนทางหลวงก่อนส่งออกทุกตอนควบคุม');const dialog=frame.closest('dialog'),registry=highwayState.registryData,token=historyToken,year=historyYear==='all'?null:Number(historyYear),funding=historyFunding==='all'?null:historyFunding,table=$('.asset-history-table'),key=table?.dataset.selectionKey,selected=key&&tableModel(key).active?new Set(selectionFor(key,JSON.parse(table.dataset.selectionIds))):null,sections=selectSyncedRoadCatalogRows(registry).filter(s=>selectAssetHighwayContext(s,registry).sectionId===s.id);return {sections,read:(route,control)=>cloud.loadAssetHistoryCloud({route,control,year,funding}),active:()=>dialog?.open&&dialog.querySelector('.p301-preview')===frame&&frame.isConnected&&navigator.onLine&&view==='assetHistory'&&historyToken===token&&registry===highwayState.registryData,selected,query:historyQuery,side:historySide,sideOf:inferSegmentDirectionSide,project:(s,a)=>assetHistoryRows(s,{routeNumber:a.routeNumber,controlSection:a.controlSection,sectionId:a.id,aliases:[],year,funding})};}, districtStem:assetHistoryDistrictExcelStem,zip,maintenanceOptions:(asset,layout)=>({layout:layout??state.settings.p301.historyLayouts?.[historyFunding],canonical:selectAssetHighwayContext(asset,highwayState.registryData),contracts:(historyPayload||state).contractRegistry,contractors:state.contractors,formatSection:formatControlSectionOption}), ASSET_HISTORY_COLUMNS, assetRouteKey, esc, fmt, fmtKmPlus, formatControlSectionOption, inferSegmentDirectionSide, kmMetres, p301Money, selectAssetDiagramPavement, selectControlSectionTwoLaneDistance, controlSectionTwoLaneCoverageLabel, selectAssetHighwayContext, selectPavementViewModel, pavementTablePresentation, highwayPavementDisplayColors });
function assetHistory(){
 if(!PN_PAGES.assetHistory){
  loadAssetHistoryPage(getAssetHistoryBindings,()=>{if(view==='assetHistory')render();});
  return assetHistoryPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าประวัติทรัพย์สินไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าประวัติทรัพย์สิน…</div>';
 }
 return PN_PAGES.assetHistory(getPageContext());
}
function historySelectedRows(){const table=$('.asset-history-table'),rows=historyRows();if(!table)return rows;const ids=selectionFor(table.dataset.selectionKey,JSON.parse(table.dataset.selectionIds));if(!ids.length&&tableModel(table.dataset.selectionKey).active)throw Error('กรุณาเลือกรายการที่จะออกรายงาน');return rows.filter(r=>ids.includes(r.id));}
function historyPreviewDialog(){const opener=$('#history-preview'),asset=activeHistoryAsset(),api=PN_PAGES.assetHistoryPrint,rows=historySelectedRows();if(!asset)throw Error('กรุณาเลือกสายทางก่อนดูตัวอย่างรายงาน');const report=api.build(asset,rows),filename=assetHistoryExportStem(asset,selectAssetHighwayContext(asset,highwayState.registryData).section,formatKmPlusFromMetres);modal('ตัวอย่างประวัติการซ่อมบำรุงรักษาทรัพย์สิน',`<div class="p301-preview-actions">${renderModalAction('print',{id:'history-print',label:'พิมพ์ / บันทึก PDF',variant:'primary',disabled:true})}${renderModalAction('export',{id:'history-image',label:'ดาวน์โหลดภาพ'})}${selectField('ขอบเขต Excel','historyExcelScope',[{value:'current',label:'ตอนควบคุมที่เลือก'},{value:'all',label:'ทุกตอนควบคุม'}],'current')}${renderModalAction('export',{id:'history-excel',label:'ดาวน์โหลด Excel'})}${renderModalAction('tools',{id:'history-layout',label:'ปรับรูปแบบตาราง'})}</div><iframe class="p301-preview" title="ตัวอย่างประวัติทรัพย์สิน"></iframe>`);$('#modal').style.width='1320px';bindReadDialogClose(opener);const extent=mountNativeSmartChoice($('[name=historyExcelScope]'),'history-excel-scope','ขอบเขต Excel'),frame=$('.p301-preview');frame.onload=()=>{frame.contentDocument.title=filename;$('#history-print').disabled=false;};frame.srcdoc=p301PreviewHTML(api.html(report));const safe=(id,fn)=>{$(id).onclick=()=>withButtonLock($(id),fn,e=>toast(e.message,true));};safe('#history-layout',async()=>{extent?.dispose?.();historyLayoutDialog();const close=$('#modal [data-close]'),dismiss=close.onclick;close.onclick=event=>{dismiss.call(close,event);if(!close.closest('dialog').open&&opener.isConnected&&!opener.disabled)opener.focus({preventScroll:true});};});safe('#history-print',async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();});safe('#history-excel',async()=>{await document.fonts.load('16px "TH SarabunPSK"');const output=$('[name=historyExcelScope]').value==='all'?await api.districtExcel(frame):{workbook:api.excel(report,zip),stem:filename};download(output.workbook,output.stem+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',{timestamp:false});});safe('#history-image',async()=>{const images=await documentImageBlobs(api.image(report));if(images.length===1)return download(images[0],filename+'.png','image/png',{timestamp:false});const files={};for(const [i,b]of images.entries())files[filename+'-หน้า-'+(i+1)+'.png']=new Uint8Array(await b.arrayBuffer());download(zip(files),filename+'.zip','application/zip',{timestamp:false});});}
function historyLayoutDialog(){const asset=activeHistoryAsset(),api=PN_PAGES.assetHistoryPrint,saved=state.settings.p301.historyLayouts?.[historyFunding],preset=api.widths(saved).map(w=>Math.max(28,Math.round(w)));modal('ปรับรูปแบบประวัติทรัพย์สิน',`<form id="history-layout-form" novalidate><p class="hint">ปรับสัดส่วนทั้ง 13 คอลัมน์บน A4 แนวนอน ใช้ร่วมกับ PDF ภาพ และ Excel ในกลุ่มงบที่เลือก${saved?.widths?.length===5?' · ใช้ความกว้างเริ่มต้นใหม่สำหรับแบบ 13 คอลัมน์ ค่ารูปแบบเดิมเก็บไว้จนกดบันทึก':''}</p><div class="form-grid">${api.headings.map((c,i)=>field(c,'historyWidth'+i,preset[i],'number','min="28" max="600"')).join('')}</div><div class="actions">${renderModalAction('preview',{id:'history-layout-test',label:'แสดงตัวอย่าง'})}${renderModalAction('save',{type:'submit',label:'บันทึกและใช้รูปแบบ'})}</div><iframe class="p301-preview" title="ตัวอย่างสัดส่วนประวัติทรัพย์สิน"></iframe></form>`,async values=>withButtonLock($('#history-layout-form [type=submit]'),async()=>{const layout={widths:api.headings.map((_,i)=>Number(values.get('historyWidth'+i)))};api.build(asset,historySelectedRows(),layout);await mutate('ปรับรูปแบบประวัติทรัพย์สิน',s=>{s.settings.p301.historyLayouts={...s.settings.p301.historyLayouts,[historyFunding]:layout};});}));$('#modal').style.width='1200px';const form=$('#history-layout-form'),read=()=>({widths:api.headings.map((_,i)=>Number(form.elements['historyWidth'+i].value))}),preview=()=>{$('.p301-preview').srcdoc=p301PreviewHTML(api.html(api.build(asset,historySelectedRows(),read())));};$('#history-layout-test').onclick=()=>withButtonLock($('#history-layout-test'),async()=>preview(),e=>toast(e.message,true));preview();}
function openAssetHistoryContractDossier(id,opener,record){const r=record||(historyPayload?.contractRegistry||state.contractRegistry||[]).find(x=>x.id===id)||findRegistryRecord(id);if(!r)return toast('ไม่พบรายละเอียดสัญญา',true);modal('รายละเอียดสัญญา · '+r.contract,registryDetailHTML(state,r));$('#modal').style.width='1040px';$$('#modal [data-toggle-detail-tools],#modal [data-manage-people],#modal [data-detail-tools]').forEach(x=>x.remove());bindReadDialogClose(opener);}
function openAssetHistoryContract(id,opener){const history=historyRows().find(x=>String(x.id)===String(id));if(!history||!PN_PAGES.assetHistoryDetail)return toast('ไม่พบรายละเอียดประวัติทรัพย์สิน',true);const record=(historyPayload||state).contractRegistry.find(r=>String(r.id)===String(id)),label='ปิดหน้าต่าง';modal('รายละเอียดประวัติทรัพย์สิน',`<article class="row-detail">${PN_PAGES.assetHistoryDetail(history,groupedDetailSection,record)}<div class="dialog-actions record-actions">${renderModalAction('close',{hook:'data-history-detail-close',label})}${record&&!record.deletedAt?renderModalAction('edit',{hook:'data-history-warranty-edit',label:'แก้วันหมดประกัน'}):''}</div></article>`);$('#modal').style.width='860px';bindReadDialogClose(opener);$('[data-history-detail-close]').onclick=$('#modal [data-close]').onclick;const edit=$('[data-history-warranty-edit]');if(edit)edit.onclick=()=>{$('#modal').close();registryRowAction(record,'edit').then(()=>$('#contract-form [data-form-jump=cf-sec-5]')?.click()).catch(e=>toast(e.message,true));};}
function bindAssetHistory(){
 if(view!=='assetHistory')return;
 const safe=(id,fn)=>{if($(id))$(id).onclick=()=>withButtonLock($(id),fn,e=>toast(e.message,true));};
 safe('#history-back',async()=>{view='p301';page=1;render();});
 safe('#history-refresh',loadAssetHistory);
 safe('#history-preview',async()=>{await document.fonts.load('16px "TH SarabunPSK"');historyPreviewDialog();});
 const disclosure=(selector,toggle)=>$(selector)?.addEventListener('click',event=>{
  const focused=document.activeElement===event.currentTarget;
  toggle();render();
  if(focused)$(selector)?.focus({preventScroll:true});
 });
 disclosure('#toggle-ah-segments',()=>{historyShowSegments=!historyShowSegments;});
 disclosure('#toggle-ah-all-km',()=>{historyShowAllKm=!historyShowAllKm;});
 for(const [key,label] of [['historyYear','ปีงบประมาณ'],['historyFunding','กลุ่มงบ'],['historyAsset','ทางหลวง / ตอนควบคุม'],['historySide','ฝั่งทาง']]){const input=$('.ah-filter-card select[name='+key+']'),id='history-choice-'+key;if(!input)continue;PN_PAGES.assetHistoryChoices?.track(mountNativeSmartChoice(input,id,label));input.onchange=()=>{const focusId=document.activeElement?.id===id+'-trigger'?id+'-trigger':null;if(key==='historyYear')historyYear=input.value;if(key==='historyFunding')historyFunding=input.value;if(key==='historySide'){historySide=input.value;page=1;render();if(focusId)$('#'+focusId)?.focus({preventScroll:true});return;}if(key==='historyAsset')[historyRoute,historyControl]=JSON.parse(input.value);page=1;historyScrollLeft=0;void loadAssetHistory(focusId);};}
 const setZoom=(next)=>{const vp=$('#roadViewport'),ratio=vp&&vp.scrollWidth>vp.clientWidth?(vp.scrollLeft+vp.clientWidth/2)/vp.scrollWidth:0.5;historyZoom=Math.max(1,Math.min(5,Number(next)||1));render();const vpAfter=$('#roadViewport');if(vpAfter&&historyZoom>1){historyScrollLeft=Math.max(0,ratio*vpAfter.scrollWidth-vpAfter.clientWidth/2);vpAfter.scrollLeft=historyScrollLeft;}};
 $('#ah-zoom-slider')?.addEventListener('change',e=>setZoom(e.target.value));
 $('#ah-zoom-out')?.addEventListener('click',()=>setZoom(historyZoom-0.5));
 $('#ah-zoom-in')?.addEventListener('click',()=>setZoom(historyZoom+0.5));
 $$('[data-ah-zoom]').forEach(b=>b.onclick=()=>setZoom(b.dataset.ahZoom));
 $$('[data-ah-pan]').forEach(b=>b.onclick=()=>{const vp=$('#roadViewport');if(!vp)return;vp.scrollBy({left:Number(b.dataset.ahPan),behavior:'smooth'});historyScrollLeft=vp.scrollLeft;});
 const vp=$('#roadViewport');
 if(vp){
  if(historyScrollLeft>0&&historyZoom>1)vp.scrollLeft=historyScrollLeft;
  vp.addEventListener('scroll',()=>{historyScrollLeft=vp.scrollLeft;},{passive:true});
  let dragging=false,startX=0,startScroll=0;
  vp.addEventListener('mousedown',e=>{if(e.target.closest('[data-history-contract],button,a,input,select'))return;dragging=true;startX=e.clientX;startScroll=vp.scrollLeft;vp.classList.add('is-panning');});
  const endPan=()=>{dragging=false;vp.classList.remove('is-panning');};
  vp.addEventListener('mousemove',e=>{if(!dragging)return;e.preventDefault();vp.scrollLeft=startScroll-(e.clientX-startX);historyScrollLeft=vp.scrollLeft;});
  vp.addEventListener('mouseup',endPan);vp.addEventListener('mouseleave',endPan);
  vp.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();setZoom(historyZoom+(e.deltaY<0?0.5:-0.5));},{passive:false});
 }
 $('#history-search')?.addEventListener('input',e=>{const pos=e.target.selectionStart;historyQuery=e.target.value;page=1;render();$('#history-search')?.focus();$('#history-search')?.setSelectionRange(pos,pos);});
 $$('[data-history-contract]').forEach(el=>{el.addEventListener('click',()=>openAssetHistoryContract(el.dataset.historyContract,el));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAssetHistoryContract(el.dataset.historyContract,el);}});});
 const table=$('.asset-history-table');
 if(table)selectionAdapters.set(table.dataset.selectionKey,async ids=>{const asset=activeHistoryAsset(),rows=historyRows().filter(r=>ids.includes(r.id));await document.fonts.load('16px "TH SarabunPSK"');download(PN_PAGES.assetHistoryPrint.excel(PN_PAGES.assetHistoryPrint.build(asset,rows),zip),assetHistoryExportStem(asset,selectAssetHighwayContext(asset,highwayState.registryData).section,formatKmPlusFromMetres)+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',{timestamp:false});});
 $$('[data-jump-highways]').forEach(btn=>btn.onclick=()=>{
  const sectionId=String(btn.dataset.jumpHighways||'').trim();
  const routeCode=String(btn.dataset.jumpRoute||'').trim();
  const sectionCode=String(btn.dataset.jumpSection||'').trim();
  highwayState.tab='search';
  highwayState.selectedSectionId=sectionId;
  highwayState.filters={...highwayState.filters,query:sectionId?'':(sectionCode||routeCode),statusFilter:'all',routeId:''};
  highwayState.searchPage=1;
  view='highways';
  page=1;
  render();
 });
 if(!highwayState.loaded&&!highwayState.loading){
  const wasLoaded=highwayState.loaded;
  void loadHighwayRegistry({silent:true}).then(()=>{
   if(view==='assetHistory'&&!wasLoaded&&highwayState.loaded)render();
  });
 }
 if(!historyPayload&&!historyLoading&&!historyError)void loadAssetHistory();
}
// Bind the shared highway and ledger controller without copying mutable shell values.
const {
 bindHighways, ensureHighwayRegistrySeed, highwayState,
 highways, loadHighwayRegistry, loadAssetPavementSection, openHighwayRouteDialog,
 openHighwaySectionDialog, openPnPublicCsvDialog, toggleHighwayActiveRecord
}=createHighwayController({
 get online(){return navigator.onLine;},
 get $(){return $;},
 get $$(){return $$;},
 get DEFAULT_HIGHWAY_CONFIG(){return DEFAULT_HIGHWAY_CONFIG;},
 get PN_PAGES(){return PN_PAGES;},
 get PN_PAVEMENT_FORM_ENABLED(){return PN_PAVEMENT_FORM_ENABLED;},
 get PN_PAVEMENT_FORM_FIELDS(){return PN_PAVEMENT_FORM_FIELDS;},
 get askActionConfirmation(){return askActionConfirmation;},
 get buildPavementPublicExportCsv(){return buildPavementPublicExportCsv;},
 get buildSegmentsCsv(){return buildSegmentsCsv;},
 get buildSegmentsGeoJson(){return buildSegmentsGeoJson;},
 get buildVisibleHighwayRegistryCsv(){return buildVisibleHighwayRegistryCsv;},
 get buildVisibleHighwaySegmentsCsv(){return buildVisibleHighwaySegmentsCsv;},
 get buttons(){return buttons;},
 get canManageHighwayRoadManager(){return canManageHighwayRoadManager;},
 get clone(){return clone;},
 get cloud(){return cloud;},
 get cloudMode(){return cloudMode;},
 get confirmAction(){return confirmAction;},
 get createPnPavementDialogs(){return deps=>createPnPavementDialogs({...deps,pavementTablePresentation});},
 get datasetExportStem(){return datasetExportStem;},
 get destroyHighwayMap(){return destroyHighwayMap;},
 get download(){return download;},
 get esc(){return esc;},
 get field(){return field;},
 get filterRoadnetSampleRegistry(){return filterRoadnetSampleRegistry;},
 get filterRoadnetSampleSegments(){return filterRoadnetSampleSegments;},
 get formatControlSectionOption(){return formatControlSectionOption;},
 get formatKmPlusFromMetres(){return formatKmPlusFromMetres;},
 get funding(){return funding;},
 get fundingName(){return fundingName;},
 get getPageContext(){return getPageContext;},
 get highwayPageError(){return highwayPageError;},
 get highwayPavementDisplayColors(){return highwayPavementDisplayColors;},
 get highwayRouteDisplayStyles(){return highwayRouteDisplayStyles;},
 get highwaySectionDisplayColors(){return highwaySectionDisplayColors;},
 get highwayStylePreviewForRegistry(){return highwayStylePreviewForRegistry;},
 get isPavementExchangeCsv(){return isPavementExchangeCsv;},
 get isSameNetworkRoute(){return isSameNetworkRoute;},
 get kmIntervalsOverlap(){return kmIntervalsOverlap;},
 get kmMetres(){return kmMetres;},
 get loadHighwayPage(){return loadHighwayPage;},
 get makeLedgerSaveSession(){return makeLedgerSaveSession;},get mountNativeSmartChoice(){return mountNativeSmartChoice;},
 get mergeRegistrySources(){return mergeRegistrySources;},
 get miniIcon(){return miniIcon;},
 get modal(){return modal;},
 get mountHighwayMap(){return mountHighwayMap;},
 get normalizeHighwayCodeInput(){return normalizeHighwayCodeInput;},
 get normalizeImportBatch(){return normalizeImportBatch;},
 get operationFeedback(){return operationFeedback;},
 get parseHighwayLineStyle(){return parseHighwayLineStyle;},
 get parseKmMetresStrict(){return parseKmMetresStrict;},
 get parsePavementGml(){return parsePavementGml;},
 get parseRegistryCsv(){return parseRegistryCsv;},
 get parseRowCsv(){return parseRowCsv;},
 get parseShapefileZip(){return parseShapefileZip;},
 get planPavementExchangeCsv(){return planPavementExchangeCsv;},
 get render(){return render;},
 get renderCsvReviewPanel(){return renderCsvReviewPanel;},
 get renderIconAction(){return renderIconAction;},get renderModalAction(){return renderModalAction;},get setModalActionLabel(){return setModalActionLabel;},
 get rowDetailDialog(){return rowDetailDialog;},
 get selectConstructionMapOverlays(){return selectConstructionMapOverlays;},
 get selectField(){return selectField;},
 get selectHighwayWorkspaceViewModel(){return selectHighwayWorkspaceViewModel;},
 get selectPavementViewModel(){return selectPavementViewModel;},
 get selectRowViewModel(){return selectRowViewModel;},
 get state(){return state;},
 get summarizeImportBatch(){return summarizeImportBatch;},
 get toast(){return toast;},
 get uid(){return uid;},
 get updateHighwayMap(){return updateHighwayMap;},
 get validateControlSectionInput(){return validateControlSectionInput;},
 get view(){return view;},
 get visibleHighwayLineStyles(){return visibleHighwayLineStyles;},
 get withButtonLock(){return withButtonLock;},
 get year(){return year;},
 get zoomToHighwaySection(){return zoomToHighwaySection;}
},{deferRowReads:true,deferPavementReads:true});
async function p301DefaultsDialog(){await ensureScope();await document.fonts.load('16px "TH SarabunPSK"');const records=registryRecords(state,year,funding).map(r=>p301Record(state,r)).filter(r=>r.recognitionType!=='expense').sort((a,b)=>String(b.signedAt||b.acquisitionDate).localeCompare(String(a.signedAt||a.acquisitionDate)));p301LayoutDialog(records.slice(0,1),true);}

function depreciationCatalogDialog(code='',opener){
 let query=String(code),group='',pageNo=1;const source=state.settings.depreciationCatalog||P301_DEPRECIATION_SOURCE,rows=source.rows.filter(r=>r.life||r.asset||r.expense),groups=source.groups||[];
 modal('ตารางค่าเสื่อมราคาตามรหัสงาน',`<p class="hint">อ้างอิงชีตค่าเสื่อมราคา · แยกกลุ่มตามช่วงตารางต้นทาง · รหัสตรงกันเชื่อมกับข้อมูลพื้นฐานและ พ.3-01 อัตโนมัติ · อัตรา = 100 ÷ อายุใช้งาน</p><div class="form-grid"><label class="field">ค้นหารหัสงาน / ประเภทงาน<input type="search" id="depreciation-search" class="search" value="${esc(query)}"></label>${selectField('กลุ่มตามชีต','depreciationGroup',[{value:'',label:'ทุกกลุ่ม'},...groups.map(g=>({value:g.rows,label:g.title}))],'')}</div><div class="table-scroll"><table class="depreciation-reference-table"><thead><tr><th>รหัสงาน / ชื่องาน</th><th>ประเภทสินทรัพย์ / บัญชี</th><th>อายุใช้งาน</th><th>อัตราต่อปี</th><th>การรับรู้</th></tr></thead><tbody></tbody></table></div><div class="table-foot"><span id="depreciation-count" role="status"></span><div class="actions"><button type="button" class="btn" id="depreciation-prev">ก่อนหน้า</button><button type="button" class="btn" id="depreciation-next">ถัดไป</button></div></div>`);$('#modal').style.width='1200px';
 const paint=()=>{const bounds=group?group.split(':').map(Number):null,list=rows.filter(r=>(!bounds||r.row>=bounds[0]&&r.row<=bounds[1])&&(!query||[r.code,r.name,r.account,r.description].join(' ').toLowerCase().includes(query.toLowerCase()))),max=Math.max(1,Math.ceil(list.length/25));pageNo=Math.min(max,pageNo);let previous='';$('.depreciation-reference-table tbody').innerHTML=list.slice((pageNo-1)*25,pageNo*25).map(r=>{const g=groups.find(g=>{const [a,b]=g.rows.split(':').map(Number);return r.row>=a&&r.row<=b;}),label=g?.title||(r.row<11?'แถว 2–10':'แถว 73–85'),heading=label!==previous?'<tr class="source-group"><th colspan="5">'+esc(label)+'</th></tr>':'';previous=label;return heading+'<tr><td><strong>'+esc(r.code)+' · '+esc(r.name||'ตามรหัสงานเดียวกัน')+'</strong><details><summary>รายละเอียดงานต้นทาง</summary>'+esc(r.description||source.rows.find(x=>x.code===r.code&&x.description)?.description||'')+'</details></td><td>'+esc(r.account||source.rows.find(x=>x.code===r.code&&x.account)?.account||'–')+'</td><td>'+(r.life?r.life+' ปี':'–')+'</td><td>'+(r.life?(100/r.life).toFixed(2)+'%':'–')+'</td><td>'+(r.life?'สินทรัพย์':r.expense?'ค่าใช้จ่าย':'ยังไม่กำหนด')+'</td></tr>';}).join('')||'<tr><td colspan="5">ไม่พบรหัสงาน ลองล้างคำค้นหรือเปลี่ยนกลุ่ม</td></tr>';$('#depreciation-count').textContent=list.length+' รายการ · หน้า '+pageNo+' / '+max;$('#depreciation-prev').disabled=pageNo===1;$('#depreciation-next').disabled=pageNo===max;};
 bindReadDialogClose(opener);
 $('#depreciation-search').oninput=e=>{query=e.target.value;pageNo=1;paint();};$('[name=depreciationGroup]').onchange=e=>{group=e.target.value;pageNo=1;paint();};$('#depreciation-prev').onclick=()=>{pageNo--;paint();};$('#depreciation-next').onclick=()=>{pageNo++;paint();};paint();
}

function p301RuleDialog(id){const master=state.workCodes.find(x=>x.id===id);if(!master)throw Error('กรุณาระบุรหัสงานในทะเบียนสัญญาก่อน');if(depreciationSourceRule(master.name))return depreciationCatalogDialog(master.name);const rule={...p301WorkRule(master.name),...master};modal('กฎสินทรัพย์ · รหัสงาน '+master.name,`<form id="p301-rule-form" novalidate><p class="hint">ใช้ร่วมกับข้อมูลพื้นฐาน ทุกสัญญาที่อ้างรหัสนี้และไม่ได้กำหนดเองจะใช้กฎเดียวกัน</p><div class="form-grid">${selectField('การรับรู้','recognitionType',[{value:'asset',label:'สินทรัพย์'},{value:'expense',label:'ค่าใช้จ่าย'}],rule.recognitionType)}${selectField('ประเภทสินทรัพย์','assetCategory',P301_CATEGORIES,rule.assetCategory)}${field('รหัสบัญชีแยกประเภท','glAccount',rule.glAccount)}${field('อายุใช้งาน (ปี)','usefulLifeYears',rule.usefulLifeYears,'number','min="0" max="100" step="1"')}${field('อัตราค่าเสื่อม (%)','depreciationRate',rule.depreciationRate,'number','min="0" max="100" step="0.01"')}${field('ลักษณะเริ่มต้น','defaultFeature',rule.defaultFeature)}</div><div class="dialog-actions"><button type="submit" class="btn primary">บันทึกกฎรหัสงาน</button></div></form>`,async values=>withButtonLock($('#p301-rule-form [type=submit]'),async()=>mutate('ตั้งค่ากฎสินทรัพย์ '+master.name,s=>{const target=s.workCodes.find(x=>x.id===id),next=Object.fromEntries(values);next.usefulLifeYears=Number(next.usefulLifeYears);next.depreciationRate=Number(next.depreciationRate);Object.assign(target,next);})));}
function bindP301(){if(view!=='p301'||!PN_PAGES.p301)return;$('#p301-preview-all').onclick=()=>withButtonLock($('#p301-preview-all'),()=>p301PreviewDialog(),e=>toast(e.message,true));$('#p301-routes').onclick=()=>{view='assetHistory';page=1;historyPayload=null;historyError='';render();};selectionAdapters.set('p301:'+funding+':'+year,async ids=>{const records=registryRecords(state,year,funding).filter(r=>ids.includes(r.id)).map(r=>p301Record(state,r));if(records.some(r=>r.status!=='ready'||r.issues.length))throw Error('รายการที่เลือกมีข้อมูลไม่พร้อม กรุณาตรวจตั้งค่า พ.3-01 ก่อนส่งออก');await document.fonts.load('16px "TH SarabunPSK"');download(p301XlsxBlob(records,p301CurrentLayout()),'พ.3-01-ที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');});const safe=(button,fn)=>{button.onclick=()=>withButtonLock(button,fn,e=>operationFeedback('error',{title:'ดำเนินการไม่สำเร็จ',problem:e}));};$$('[data-p301-filter]').forEach(b=>b.onclick=()=>{p301Filter=b.dataset.p301Filter;page=1;render();});$('#p301-search').oninput=e=>{const pos=e.target.selectionStart;p301Query=e.target.value;page=1;render();$('#p301-search').focus();$('#p301-search').setSelectionRange(pos,pos);};$$('[data-p301-edit]').forEach(b=>safe(b,async()=>p301EditDialog(b.dataset.p301Edit)));$$('[data-p301-preview]').forEach(b=>safe(b,async()=>p301PreviewDialog(b.dataset.p301Preview)));$$('[data-p301-rule]').forEach(b=>safe(b,async()=>p301RuleDialog(b.dataset.p301Rule)));$$('[data-p301-export]').forEach(b=>safe(b,async()=>{const d=p301Record(state,findRegistryRecord(b.dataset.p301Export));if(d.issues.length)throw Error(d.issues.join(' · '));await document.fonts.load('16px "TH SarabunPSK"');download(p301XlsxBlob(d,p301CurrentLayout()),'พ.3-01-'+d.contractNo.replace(/[/\\]/g,'-')+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');}));safe($('#p301-defaults'),async()=>p301DefaultsDialog());safe($('#p301-year-export'),p301AllYearsPDF);}
function header(title,sub,actions=''){return `<div class="page-heading ${actions?'has-actions':'no-actions'}"><div class="duplicate-page-intro"><h1>${esc(title)}</h1><p class="page-description">${esc(sub)}</p></div>${actions?`<div class="actions page-actions-only">${actions}</div>`:''}</div>`;}
function periodBar(showWeek=true){return `<div class="period-bar"><div class="period-control"><label class="field">กลุ่มงบ<select id="funding-select">${state.fundingSources.map(x=>`<option value="${x.id}" ${x.id===funding?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field">ปีงบประมาณ<select id="year">${[...state.years].sort((a,b)=>b-a).map(y=>`<option value="${y}" ${y===year?'selected':''}>ปีงบฯ ${y}</option>`).join('')}</select></label>${showWeek?`<label class="field week-control">สัปดาห์รายงาน<select id="report-select">${state.reports.filter(r=>reportMatchesScope(state,r,year,funding)).map(r=>`<option value="${r.id}" ${r.id===selected?'selected':''}>${esc(weekLabel(r)+' ('+(r.end?archiveDateRange(r.start,r.end):'ต้นฉบับ')+')')}</option>`).join('')}</select></label>`:''}</div>${showWeek?`<div class="sub">${report().locked?'รายงานเก็บประวัติแล้ว':'ฉบับร่าง (กำลังอัปเดต)'}</div>`:''}</div>`;}
function stat(label,n,foot,icon,cls=''){return `<div class="stat ${cls}"><div class="stat-label">${label}</div><span class="stat-icon">${icon}</span><div class="stat-number">${n}<small>โครงการ</small></div><div class="stat-foot">${foot}</div></div>`;}
function miniSparklineSVG(values,stroke='var(--primary)',fill=null){if(!values||values.length<2)return '';const min=Math.min(...values),max=Math.max(...values),range=max-min||1;const pts=values.map((v,i)=>(i*(60/(values.length-1))).toFixed(1)+','+(20-((v-min)/range)*16+2).toFixed(1)).join(' ');const fillPath=fill?`<polygon fill="${fill}" points="0,24 ${pts} 60,24"/>`:'';return `<svg class="mini-sparkline" viewBox="0 0 60 24" aria-hidden="true">${fillPath}<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;}
function deltaBadge(delta,invert=false){if(delta===0)return '<span class="delta-badge neutral">0</span>';const isPos=delta>0;const cls=(isPos!==invert)?'pos':'neg';const sign=isPos?'+':'';return `<span class="delta-badge ${cls}">${sign}${delta.toFixed(delta%1===0?0:1)}</span>`;}
function ovSpark(values,color){const v=(values||[]).map(Number).filter(Number.isFinite),a=v.length>1?v:[v[0]??0,v[0]??0],min=Math.min(...a),max=Math.max(...a),range=max-min||1,w=120,h=36,line=a.map((n,i)=>(i*w/(a.length-1)).toFixed(1)+','+(h-4-((n-min)/range)*(h-10)).toFixed(1)).join(' ');return `<svg class="ov-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${line} ${w},${h}" fill="${color}" opacity=".12"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;}
function ovBadge(delta,invert=false){const d=Math.round(delta*10)/10;if(!d)return '<span class="ov-badge">0</span>';return `<span class="ov-badge ${(d>0)!==invert?'pos':'neg'}">${d>0?'+':''}${d}</span>`;}
function ovMillions(v){return (v/1e6).toLocaleString('th-TH',{minimumFractionDigits:v?2:0,maximumFractionDigits:2})+' ลบ.';}
function ovPercent(n,total){return total?(n/total*100).toFixed(1).replace(/\.0$/,''):'0';}
const OV_COLORS=['var(--bg-sidebar)','var(--status-success-fg)','var(--accent)','var(--text-muted)','var(--status-delivery-fg)','var(--status-warning-fg)'];
let dashboardRoute='',dashboardSupervisor='',dashboardStage='all',dashboardPendingPage=1,dashboardPendingQuery='',dashboardPendingMode='all',dashboardCompletion='',dashboardToolsOpen=false;
let sharedPlan='',sharedWorkCode='',sharedContractor='',sharedPeopleOpen=false;
const usesSharedContracts=(name=view)=>CONTRACT_VIEWS.includes(name);
function sharedContractFilters(){return {...contractFilterDefaults(),query,category,budget:budgetFilter,route:dashboardRoute,supervisor:dashboardSupervisor,status:dashboardStage,plan:sharedPlan,workCode:sharedWorkCode,contractor:sharedContractor};}
function resetSharedContracts(){dashboardRoute=dashboardSupervisor=sharedPlan=sharedWorkCode=sharedContractor='';dashboardStage='all';dashboardCompletion='';dashboardPendingPage=1;}
function sharedIndex(date=today()){return createContractFilterIndex({registry:state.contractRegistry,workCodes:state.workCodes,supervisors:state.supervisors,contractors:state.contractors,stage:row=>{if(row.p)return deriveContractStage(row,date);const r=row.r,latest=latestContractEntry(state,r);return deriveContractStage({p:r,e:latest?.entry||{actual:r.sourceActual??r.actual,payment:r.payment,deliveryDate:r.deliveryDate,acceptanceDate:r.acceptanceDate}},date);}});}
function sharedRegistryRows(rows){const index=sharedIndex(),filters=sharedContractFilters();return rows.filter(r=>index.matches({r},filters));}
function sharedFilterSection(){return `<section class="pn-shared-contract-filter pn-contract-controls card" aria-label="ตัวกรองร่วมของสัญญา">${renderReferenceDashboardTools()}</section>`;}

/** Render a precomputed exclusive status model. Escapes all labels; no state writes. */

/** Render a precomputed exclusive status model. Escapes all labels; no state writes. */
function renderContractStatusSection(distribution){return `<section class="card dash-v25-card pipe dash-pipeline-card"><div class="dash-pipeline-header"><h2>สถานะสัญญา</h2><span>สัดส่วนสถานะสัญญา ${distribution.some(x=>x.count)?'100':'0'}%</span></div><div class="pipeline-bar-track">${distribution.map(x=>`<button type="button" class="bar-seg ${x.key}" data-dashboard-status="${x.key}" style="width:${x.percent}%;background:var(--stage-${x.key}, ${x.color})" aria-label="${esc(x.label)}: ${x.count} สัญญา (${x.percent.toFixed(2)}%)" title="${esc(x.label)}: ${x.count} สัญญา (${x.percent.toFixed(2)}%)"></button>`).join('')}</div><div class="pipeline-stages">${distribution.map(x=>`<button type="button" class="pipeline-stage ${x.key}" data-dashboard-status="${x.key}"><span class="stage-label">${esc(x.label)}</span><span class="stage-val"><strong>${x.count}</strong> สัญญา</span><span class="stage-badge">${x.percent.toFixed(2)}%</span><span class="stage-mini-track"><span style="display:block;height:100%;width:${x.percent}%;background:var(--stage-${x.key}, ${x.color})"></span></span></button>`).join('')}</div></section>`;}
/** Render pending projections; paginated by the shared read-table owner. No writes. */
function renderPendingActionsTable(rows,printing=false){const size=printing?Math.max(1,rows.length):DASHBOARD_VIEW_CONFIG.pendingPageSize,pages=Math.max(1,Math.ceil(rows.length/size)),current=printing?1:Math.min(dashboardPendingPage,pages);rows=sortTableRecords(rows,'pending',x=>[x.p.contract,x.p.title,x.stage,x.diffPct,x.remainingDays]);const total=rows.length;rows=rows.slice((current-1)*size,current*size);return `<section class="card dash-pending"><h2>งานค้างดำเนินการ <span class="pill">${total}</span></h2><p class="sub">รวมงานยังไม่แล้วเสร็จ รอส่งมอบ และรอเบิกจ่าย เรียงตามความเร่งด่วน</p><div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="pending"><thead><tr><th>เลขสัญญา</th><th>โครงการ</th><th>สถานะ</th><th>ผลต่างแผน/ผล</th><th>วันคงเหลือ</th><th>ดำเนินการ</th></tr></thead><tbody>${rows.map(({p,e,stage,diffPct,remainingDays})=>`<tr><td>${esc(p.contract)}</td><td>${esc(p.title)}</td><td>${esc(DASHBOARD_STAGES.find(x=>x.key===stage)?.label)}</td><td>${diffPct.toFixed(2)}%</td><td>${remainingDays===null?'ยังไม่ระบุ':remainingDays}</td><td><button type="button" class="btn" data-edit="${esc(p.id)}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="6">ไม่มีงานค้างดำเนินการตามตัวกรอง</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" data-pending-page="${current-1}" ${current<=1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-pending-page="${current+1}" ${current>=pages?'disabled':''}>ถัดไป</button></div></div></section>`;}
/** @param {Array} rows Filtered rows. @returns {string} Escaped, bounded main table. No state writes. */
function renderDashboardProjectsTable(rows){
 rows=sortTableRecords(rows,'projects',x=>[x.p.contract,x.p.title,x.record?.contractValue,x.e.actual,x.stage?.key]);
 const size=DASHBOARD_VIEW_CONFIG.recentPageSize,pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(page,pages);
 return `<section class="card table-card"><div class="table-top"><h2>ตารางโครงการทั้งหมด</h2><span>${rows.length} สัญญา</span></div><div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="projects" data-selection-key="weekly:${selected}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>x.p.id)))}"><thead><tr><th>เลขสัญญา / สายทาง</th><th>โครงการ / ผู้รับจ้าง</th><th>ความก้าวหน้า</th><th>สถานะ / รายละเอียด</th></tr></thead><tbody>${rows.slice((current-1)*size,current*size).map(({p,e,record:r,stage,actualPct})=>`<tr data-id="${esc(p.id)}"><td>${esc(p.contract)}<div class="sub">${(r.segments||[]).map(segment=>esc(['ทล. '+segment.routeNumber,segment.controlSection].filter(Boolean).join(' / '))).join('<br>')}</div></td><td>${esc(p.title)}<div class="sub">${esc(p.contractor)} · ${r.contractValue==null||r.contractValue===''?'ยังไม่ระบุวงเงิน':money(r.contractValue)}</div></td><td><div class="dash-table-progress"><span style="width:${actualPct}%"></span></div><strong>${Number(e.actual).toFixed(1)}%</strong><div class="sub">แผน ${Number(e.plan).toFixed(1)}%</div></td><td><span class="pill">${esc(stage?.label||'ยังไม่ระบุ')}</span><button type="button" class="btn" data-edit="${esc(p.id)}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="4">ไม่พบโครงการตามตัวกรอง</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" data-page="${current-1}" ${current<=1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-page="${current+1}" ${current>=pages?'disabled':''}>ถัดไป</button></div></div></section>`;
}
/** @param {Array} groups Computed account metrics. @param {string} insightHeadline Trusted numeric insight markup. @returns {string} Escaped chart; no state writes. */
function renderBudgetAccountChart(groups,insightHeadline){return `<section class="card dash-v25-card dash-budget-progress"><div class="card-header"><div><h2>ความคืบหน้าตามบัญชีงบประมาณ</h2><div class="sub">${insightHeadline}</div></div></div><div class="budget-chart-container">${groups.map(bg=>`<div class="budget-chart-row"><button type="button" class="budget-row-label" data-filter-budget="${esc(bg.name)}" title="กรองตาม ${esc(bg.name)}">${esc(bg.name)}</button><div class="budget-row-chart"><div class="budget-grid-lines"><span style="left:0%"></span><span style="left:20%"></span><span style="left:40%"></span><span style="left:60%"></span><span style="left:80%"></span><span style="left:100%"></span></div><div class="budget-bar" style="width:${Math.min(100,Math.max(0,bg.actual))}%"></div><div class="budget-plan-marker" style="left:${Math.min(100,Math.max(0,bg.plan))}%" title="แผน ${bg.plan.toFixed(1)}%"></div></div><div class="budget-row-val">${bg.actual.toFixed(1)}%<small>${bg.count} สัญญา</small></div></div>`).join('')||'<p class="empty">ยังไม่มีข้อมูลบัญชีงบประมาณในรายงานที่เลือก</p>'}<div class="budget-axis-labels"><span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>100</span></div></div></section>`;}
/** Render secondary dashboard controls without crowding the reference filter row.
 * @param {object} model Resolved dashboard view model. @returns {string} Escaped disclosure HTML.
 */
function renderReferenceDashboardTools(){
 const f=sharedContractFilters(),rows=view==='projects'?registryVisibleRecords().map(r=>({r})):activeRows();
 const opts=sharedIndex().options(rows,f.plan),stages=DASHBOARD_STAGES.map(x=>({value:x.key,label:x.label}));
 const field=(key,label,options,value='',empty='',extra='')=>{
  const fallback=value&&value!==empty&&!options.some(o=>o.value===value)?[{value,label:'ค่าที่เลือกไว้ · ไม่พบในหน้านี้'}]:[];
  return `<label ${extra}><select id="dashboard-${key}" aria-label="${esc(label)}"><option value="${empty}">${esc(label)} (ทั้งหมด)</option>${[...options,...fallback].map(o=>`<option value="${esc(o.value)}" ${o.value===value?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
 };
 const optional=[f.contractor,f.supervisor].some(Boolean);
 const activeType=f.category==='__none__'?'ยังไม่ระบุประเภทงาน':state.workTypes.find(x=>x.id===f.category&&!x.deletedAt)?.name||'ค่าที่เลือกไว้';
 const activeTypeControl=view!=='weekly'&&f.category?`<button type="button" class="btn pn-active-work-type" id="dashboard-clear-category" aria-label="ล้างประเภทงาน: ${esc(activeType)}"><span>ประเภทงาน: ${esc(activeType)}</span><svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`:'';
 return `<button type="button" class="btn pn-review-filter-toggle" id="dashboard-tools-toggle" aria-expanded="${dashboardToolsOpen}" aria-controls="dashboard-tools-panel"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="1.8" fill="none" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4" stroke-linecap="round"/></svg><span>ตัวกรอง</span></button>
 ${activeTypeControl}
 <div id="dashboard-tools-panel" class="dash-reference-tools-panel pn-facet-panel" ${dashboardToolsOpen?'':'hidden'}>
 ${field('budget','บัญชีงบประมาณ',opts.budget,f.budget)}
 ${field('plan','หมวดแผนงาน',opts.plan,f.plan)}
 ${view==='weekly'?field('category','ประเภทงาน',[{value:'__none__',label:'ยังไม่ระบุประเภทงาน'},...state.workTypes.filter(x=>!x.deletedAt).map(x=>({value:x.id,label:x.name}))],f.category):''}
 ${field('stage','สถานะสัญญา',stages,f.status,'all')}
 ${field('route','ทางหลวง / ตอนควบคุม',opts.route,f.route)}
 ${(f.plan||f.workCode)?field('work-code','รหัสงาน',opts.workCode,f.workCode,'','class="pn-filter-wide"'):''}
 <div id="dashboard-people-panel" class="pn-filter-people" ${sharedPeopleOpen||optional?'':'hidden'}>
 ${field('contractor','ผู้รับจ้าง',opts.contractor,f.contractor)}
 ${field('supervisor','ผู้ควบคุมงาน',opts.supervisor,f.supervisor)}
 </div>
 <div class="pn-review-filter-actions">
 <button type="button" class="btn" id="dashboard-clear">ล้างตัวกรอง</button>
 <button type="button" class="btn pn-facet-disclosure" id="dashboard-people-toggle" aria-expanded="${sharedPeopleOpen||optional}" aria-controls="dashboard-people-panel">ผู้เกี่ยวข้อง</button>
 </div></div>`;
}
function bindSharedContractTools(){
 const toggle=$('#dashboard-tools-toggle'),panel=$('#dashboard-tools-panel');
 if(!toggle||!panel)return;
 const people=$('#dashboard-people-toggle'),peoplePanel=$('#dashboard-people-panel');
 const setPeople=open=>{sharedPeopleOpen=open;peoplePanel.hidden=!open;people.setAttribute('aria-expanded',String(open));};
 const setOpen=open=>{dashboardToolsOpen=open;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));};
 toggle.onclick=()=>setOpen(!dashboardToolsOpen);
 people.onclick=()=>setPeople(peoplePanel.hidden);
 panel.onkeydown=event=>{
  if(event.key!=='Escape'||event.defaultPrevented)return;
  event.preventDefault();
  setOpen(false);toggle.focus({preventScroll:true});
 };
 const rerenderFilter=id=>{const active=document.activeElement?.id,focused=active===id||active==='registry-filter-'+id.slice(10)+'-trigger';page=dashboardPendingPage=1;render();if(focused)$('#'+active)?.focus({preventScroll:true});};
 const controls={'category':v=>category=v,'budget':v=>budgetFilter=v,'plan':v=>{sharedPlan=v;sharedWorkCode='';},'work-code':v=>sharedWorkCode=v,'stage':setSharedContractStage,'route':v=>dashboardRoute=v,'contractor':v=>sharedContractor=v,'supervisor':v=>dashboardSupervisor=v};
 for(const [key,set] of Object.entries(controls)){const id='dashboard-'+key,control=$('#'+id);if(!control)continue;control.onchange=()=>{set(control.value);rerenderFilter(id);};if(view==='projects'&&mountNativeSmartChoice(control,'registry-filter-'+key,control.getAttribute('aria-label'))&&control.closest('label').classList.contains('pn-filter-wide'))control.closest('label').nextElementSibling.classList.add('pn-filter-wide');}
 const clearCategory=$('#dashboard-clear-category');
 if(clearCategory)clearCategory.onclick=()=>{category='';rerenderFilter('dashboard-clear-category');$('#dashboard-tools-toggle')?.focus({preventScroll:true});};
 $('#dashboard-clear').onclick=()=>{query=category=budgetFilter=dashboardPendingQuery='';dashboardPendingMode='all';filter='all';filterUnconfirmed=false;registryFilter='';sharedPeopleOpen=false;resetSharedContracts();rerenderFilter('dashboard-clear');};
}
/** Bind reference dashboard filters to the existing read state and export owners.
 * @returns {void} Attaches idempotent handlers; no automatic persistence writes.
 */
function bindReferenceDashboardControls(){
 $$('[data-dashboard-completion]').forEach(button=>button.onclick=()=>{
  dashboardCompletion=button.dataset.dashboardCompletion===dashboardCompletion?'':button.dataset.dashboardCompletion;
  page=1;render();const table=$('#dashboard-project-table');table?.focus({preventScroll:true});
  table?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});
 });
 bindSharedContractTools();
 const pending=$('#dashboard-pending-search');if(pending)pending.oninput=()=>{dashboardPendingQuery=pending.value;dashboardPendingPage=1;render();const next=$('#dashboard-pending-search');next?.focus();next?.setSelectionRange?.(next.value.length,next.value.length);};
 $$('[data-dashboard-pending-mode]').forEach(button=>button.onclick=()=>{dashboardPendingMode=button.dataset.dashboardPendingMode;dashboardPendingPage=1;render();});
 $$('[data-go-pending]').forEach(button=>button.onclick=()=>{dashboardPendingMode='incomplete';dashboardPendingPage=1;render();document.querySelector('.dash-pending')?.scrollIntoView({behavior:'smooth',block:'nearest'});});
 $('#dashboard-table-type')?.addEventListener('change',event=>{category=event.target.value;page=1;render();});
 $('#dashboard-csv').onclick=()=>{const m=selectDashboardViewModel({state,rows:activeRows(),filters:sharedContractFilters(),year,funding,asOfDate:today()}),cell=value=>'"'+String(value??'').replaceAll('"','""')+'"';download('\ufeff'+[['เลขสัญญา','โครงการ','แผนสะสม %','ผลงานสะสม %','สถานะ'],...dashboardVisibleProjects(m.projectRows).map(item=>[item.p.contract,item.p.title,item.e.plan,item.e.actual,item.stage.label])].map(row=>row.map(cell).join(',')).join('\r\n'),'ภาพรวมโครงการ-'+today()+'.csv','text/csv;charset=utf-8');};
 $('#dashboard-print-summary').onclick=()=>{const m=selectDashboardViewModel({state,rows:activeRows(),filters:sharedContractFilters(),year,funding,asOfDate:today()});modal('พิมพ์สรุปภาพรวมโครงการ',renderModalAction('print',{id:'dashboard-print',label:'พิมพ์ / บันทึก PDF',variant:'primary',disabled:true})+'<iframe id="dashboard-print-frame" title="สรุปภาพรวมโครงการ" style="width:100%;height:65vh;border:0"></iframe>');const frame=$('#dashboard-print-frame');frame.srcdoc='<!doctype html><html lang="th"><meta charset="utf-8"><style>body{font:16px Tahoma,sans-serif;color:#111}table{border-collapse:collapse;width:100%}td,th{padding:8px;border:1px solid #777}</style><h1>ภาพรวมโครงการ</h1><p>'+esc(fundingName(state,funding))+' · ปีงบประมาณ '+year+'</p>'+renderContractStatusSection(m.statusDistribution)+renderPendingActionsTable(m.pendingRows,true)+'</html>';frame.onload=()=>{$('#dashboard-print').disabled=false;};$('#dashboard-print').onclick=()=>withButtonLock($('#dashboard-print'),async()=>{await frame.contentDocument.fonts.ready;frame.contentWindow.print();},error=>toast(error.message,true));};
}
/** Render the approved reference dashboard from resolved live view models. No writes. */
function dashboard(){return PN_PAGES.dashboard(getPageContext());}
function shortTrendAxisLabel(report,count){const raw=String(report?.title||weekLabel(report)||'').trim(),m=raw.match(/สัปดาห์(?:ที่)?\s*(\d+)/);if(m)return count>6?`ส.${m[1]}`:`สัปดาห์ ${m[1]}`;const clean=raw.replace(/\s*\([^)]*\)?\s*$/,'').trim();if(clean&&clean.length<=12)return clean;if(report?.end&&/^\d{4}-\d{2}-\d{2}$/.test(report.end)){const [,mo,d]=report.end.split('-');return `${Number(d)}/${Number(mo)}`;}return clean.slice(0,10);}
function renderDashboardTrendPanel(history){
 const list=Array.isArray(history)?history:[];
 if(!list.length)return '<section class="dash-v25-card card premium-panel trend-card"><h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg><span>แนวโน้มความก้าวหน้า (สะสม)</span></h2><p class="empty">ยังไม่มีประวัติรายงานเพียงพอสำหรับแสดงแนวโน้ม</p><p class="premium-note">อ้างอิงคลังรายงานเดิม (ไม่แยกตามตัวกรองโครงการ)</p></section>';
 const pts=list.length===1?[list[0],list[0]]:list,w=580,h=190,padL=44,padR=22,padT=14,padB=28,innerW=w-padL-padR,innerH=h-padT-padB;
 const x=i=>padL+(i/(pts.length-1))*innerW,y=v=>padT+innerH-(Math.min(100,Math.max(0,Number(v)||0))/100)*innerH;
 const actualLine=pts.map((item,i)=>x(i).toFixed(1)+','+y(item.actual).toFixed(1)).join(' '),area=`${padL},${padT+innerH} ${actualLine} ${w-padR},${padT+innerH}`;
 const grid=[0,20,40,60,80,100].map(val=>{const py=y(val).toFixed(1);return `<line x1="${padL}" y1="${py}" x2="${w-padR}" y2="${py}" stroke="currentColor" stroke-opacity=".09"/><text x="${padL-8}" y="${Number(py)+3.5}" text-anchor="end" font-size="11" fill="currentColor" opacity=".62">${val}%</text>`;}).join('');
 const dots=pts.map((item,i)=>`<g><title>${esc(String(item.report?.title||weekLabel(item.report)))}: ผลงาน ${item.actual.toFixed(2)}% / แผน ${item.plan.toFixed(2)}%</title><circle cx="${x(i).toFixed(1)}" cy="${y(item.actual).toFixed(1)}" r="4.8" fill="var(--chart-trend, var(--hero-accent))" stroke="var(--chart-trend-stroke, var(--bg-surface))" stroke-width="1.6"/><text x="${x(i).toFixed(1)}" y="${h-6}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".72">${esc(shortTrendAxisLabel(item.report,pts.length))}</text></g>`).join('');
 return `<section class="dash-v25-card card premium-panel trend-card"><h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg><span>แนวโน้มความก้าวหน้า (สะสม)</span></h2><div class="premium-chart"><svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="กราฟแนวโน้มความก้าวหน้าสะสม"><defs><linearGradient id="pnTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--chart-trend, var(--hero-accent))" stop-opacity=".38"/><stop offset="100%" stop-color="var(--chart-trend, var(--hero-accent))" stop-opacity=".02"/></linearGradient></defs>${grid}<polygon points="${area}" fill="url(#pnTrendFill)"/><polyline points="${actualLine}" fill="none" stroke="var(--chart-trend, var(--hero-accent))" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg></div><p class="premium-note">อ้างอิงคลังรายงานเดิม (ไม่แยกตามตัวกรองโครงการ)</p></section>`;
}
function renderDashboardVisualPanels(layout,{stages,m,omitStatusCard=false}){
 const stageColors={ongoing:'var(--stage-ongoing)',deliver:'var(--stage-deliver)',pay:'var(--stage-pay)',paid:'var(--stage-paid)',expired:'var(--stage-expired)'};
 let donutOff=0;const donutStops=stages.map(s=>{const from=donutOff;donutOff+=Number(s.percent)||0;return `${stageColors[s.key]||'var(--primary)'} ${from.toFixed(2)}% ${donutOff.toFixed(2)}%`;}).join(',');
 const workPalette=['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--chart-6)','var(--chart-7)','var(--chart-8)'];
 const renderWorkDonut=()=>{if(!m.workTypes.length)return '';const r=60,circ=2*Math.PI*r;let cum=0;const segs=m.workTypes.map((item,idx)=>{const len=circ*(item.percent/100),dash=`${len.toFixed(2)} ${(circ-len).toFixed(2)}`,offset=-(circ*(cum/100));cum+=item.percent;return `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${workPalette[idx%workPalette.length]}" stroke-width="34" stroke-dasharray="${dash}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 90 90)"><title>${esc(item.name)}: ${item.count} สัญญา (${item.percent.toFixed(1)}%)</title></circle>`;}).join('');return `<svg class="work-type-donut-svg" viewBox="0 0 180 180" role="img" aria-label="กราฟสัดส่วนสัญญาตามประเภทงาน">${segs}</svg>`;};
 const pipelineCard=layout.showStatusDonut&&!omitStatusCard?`<section class="dash-v25-card card premium-panel pipe dash-pipeline-card v283-enter"><h2><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 16V11M12 16V7M16 16v-3"/></svg><span>สถานะสัญญา (${m.rows.length} สัญญา)</span></h2><div class="premium-status"><div class="premium-donut" style="background:${m.rows.length?`conic-gradient(${donutStops})`:'var(--border)'}"><div><strong>${m.rows.length}</strong><span>สัญญา</span></div></div><div class="pills pipeline-stages">${stages.map(item=>`<button type="button" class="pill-box premium-status-row pipeline-stage ${dashboardStage===item.key?'active':''}" data-dashboard-status="${item.key}" title="${esc(item.label)}"><span class="swatch" style="background:${stageColors[item.key]||'var(--primary)'}"></span><span>${esc(item.label)}</span><b>${item.count}</b><em class="pill-tag">${item.percent.toFixed(2)}%</em></button>`).join('')}</div></div><div class="pipeline-bar-track" aria-hidden="true">${stages.map(item=>`<span style="width:${item.percent}%;background:${stageColors[item.key]||'var(--primary)'}"></span>`).join('')}</div><p class="premium-note">สถานะรวมของปีและกลุ่มงบที่เลือก คลิกสถานะเพื่อกรอง</p></section>`:'';
 const budgetCard=layout.showBudgetChart?`<section class="dash-v25-card card premium-panel route dash-budget-progress v283-enter"><h2>ผลงานเทียบแผนตามบัญชีงบประมาณ</h2><div class="vbar-legend"><span><i class="act"></i>ผลงานจริง (%)</span><span><i class="plan"></i>แผนสะสม (%)</span></div><div class="budget-chart-container v282-vertical-bars">${m.budgetGroups.length?`<div class="vbar-grid">${[100,90,80,70,60,50,40,30,20,10,0].map(t=>`<div class="vbar-tick" style="top:${100-t}%"><span>${t}</span><i></i></div>`).join('')}</div><div class="vbar-cols">${m.budgetGroups.map(item=>`<button type="button" class="vbar-group budget-chart-row ${budgetFilter===item.name?'selected':''}" data-filter-budget="${esc(item.name)}" title="${esc(item.name)} ผลงาน ${item.actual.toFixed(1)}% แผน ${item.plan.toFixed(1)}% (${item.count} สัญญา)"><div class="vbar-pair"><span class="vbar-actual budget-bar" style="height:${Math.min(100,Math.max(0,item.actual)).toFixed(1)}%"></span><span class="vbar-plan budget-plan-marker" style="height:${Math.min(100,Math.max(0,item.plan)).toFixed(1)}%"></span></div><span class="vbar-label">${esc(item.name)}</span></button>`).join('')}</div>`:'<p class="empty">ยังไม่มีข้อมูลบัญชีงบประมาณ</p>'}</div></section>`:'';
 const distCard=layout.showStatusDonut?`<section class="dash-v25-card card premium-panel donut-card work-type-panel v283-enter"><h2>สัดส่วนสัญญาตามประเภทงาน</h2><p class="chart-description">จาก ${m.rows.length} สัญญาตามตัวกรองปัจจุบัน</p><div class="work-type-split">${renderWorkDonut()}<ul class="work-type-bars">${m.workTypes.map((item,index)=>`<li><button type="button" class="${category===item.id?'active':''}" data-dashboard-work-type="${esc(item.id)}" aria-label="${esc(item.name)} ${item.count} สัญญา ${item.percent.toFixed(1)} เปอร์เซ็นต์ เลือกเพื่อกรองรายการ"><span class="work-type-swatch" style="background:${workPalette[index%workPalette.length]}"></span><span class="work-type-label">${esc(item.name)}</span><span class="work-type-percent">${item.count} (${item.percent.toFixed(0)}%)</span></button></li>`).join('')||'<li class="empty">ไม่พบประเภทงานตามตัวกรอง</li>'}</ul></div></section>`:'';
 return ((pipelineCard||layout.showStatusDonut)?`<section class="premium-analytics">${pipelineCard}${renderDashboardTrendPanel(m.history)}</section>`:'')+`<div class="dash-visual-grid">${budgetCard}${distCard}</div>`;
}
function dashboardVisibleProjects(rows){return dashboardCompletion?rows.filter(({e})=>complete(e)===(dashboardCompletion==='complete')):rows;}
function renderReferenceDashboardTable(rows,model,pending,chip){
 if(!pending)rows=dashboardVisibleProjects(rows);
 const scopeIndex=sharedIndex(),size=DASHBOARD_VIEW_CONFIG.pageSize,current=Math.max(1,Math.min(pending?dashboardPendingPage:page,Math.max(1,Math.ceil(rows.length/size)))),pages=Math.max(1,Math.ceil(rows.length/size)),shown=rows.slice((current-1)*size,current*size);
 const prevSvg='<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',nextSvg='<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',openSvg='<svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>',checkSvg='<svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
 const footer=`<div class="table-foot"><span>หน้า ${current} / ${pages}</span><div class="actions"><button type="button" class="btn" ${pending?'data-pending-page':'data-page'}="${current-1}" ${current<=1?'disabled':''}>${prevSvg}<span>ก่อนหน้า</span></button><button type="button" class="btn" ${pending?'data-pending-page':'data-page'}="${current+1}" ${current>=pages?'disabled':''}><span>ถัดไป</span>${nextSvg}</button></div></div>`;
 return `<section class="dash-v25-card card ${pending?'mini dash-pending':'tcard table-card'}" ${pending?'':'id="dashboard-project-table" tabindex="-1" aria-labelledby="dashboard-project-heading"'}>${pending?`<div class="mtop mtop-head"><h2 class="mtitle">งานค้างดำเนินการ</h2><div class="mtop-actions"><button type="button" class="btn-primary mbtn" data-action="new-project">${miniIcon('add')}<span>เพิ่มสัญญา</span></button><button type="button" class="btn-ghost mfull" data-view="projects"><span>เปิดทะเบียนเต็ม</span>${openSvg}</button></div></div><div class="mtop mtop-filter"><input type="search" id="dashboard-pending-search" class="msearch input-ctrl" aria-label="ค้นหางานค้างดำเนินการ" placeholder="ค้นหางานค้าง..." value="${esc(dashboardPendingQuery)}"><div class="chips">${[['all','ทั้งหมด',model.pendingCounts.all],['incomplete','ยังไม่แล้วเสร็จ',model.pendingCounts.incomplete],['expired','หมดอายุสัญญา',model.pendingCounts.expired],['followup','ต้องตามต่อ/รอเบิก',model.pendingCounts.followup]].map(([key,label,count])=>`<button type="button" class="chip ${dashboardPendingMode===key?'on':''}" data-dashboard-pending-mode="${key}">${label}</button>`).join('')}</div></div>`:`<div class="pn-project-table-heading"><h2 id="dashboard-project-heading">ทะเบียนโครงการ</h2><details class="dashboard-export-tools pn-project-table-export"><summary class="btn">ส่งออก / พิมพ์</summary><div class="pn-project-export-panel"><button type="button" class="btn" id="dashboard-csv">ส่งออก CSV</button><button type="button" class="btn" id="dashboard-print-summary">พิมพ์สรุป</button><button type="button" class="btn" data-action="refresh-cloud">รีเฟรชข้อมูล</button></div></details></div><div class="chips">${chip('all','ทั้งหมด',model.metrics.total)}${model.statusDistribution.filter(item=>item.key!=='expired').map(item=>chip(item.key,item.label,item.count)).join('')}</div>${dashboardCompletion?`<div class="pn-project-table-heading"><span>${dashboardCompletion==='complete'?'โครงการที่แล้วเสร็จ':'โครงการที่ยังไม่แล้วเสร็จ'}</span><button class="btn" type="button" data-dashboard-completion="${dashboardCompletion}">ล้างตัวกรองสถานะนี้</button></div>`:''}`}<div class="table-scroll"><table class="tbl dash-v25-clean-table" data-table-owner="${pending?'pending':'projects'}"><thead><tr>${pending?'<th>ยืนยัน</th>':''}<th>เลขสัญญา</th><th>${pending?'ชื่อสัญญา / งาน':'ชื่องาน'}</th>${pending?'<th>ผู้รับจ้าง</th>':'<th>ความคืบหน้า</th><th>สถานะ</th>'}</tr></thead><tbody>${shown.map(item=>`<tr data-id="${esc(item.p.id)}" data-route="${esc((item.record.segments||[]).map(segment=>segment.routeNumber).join('|'))}" data-route-sections="${esc(scopeIndex.profile(item).routes.map(segment=>segment.key).join('|'))}">${pending?`<td><button type="button" class="ck ${item.e.confirmed?'confirmed':''}" data-edit="${esc(item.p.id)}" aria-label="รายละเอียด ${esc(item.p.contract)}">${item.e.confirmed?checkSvg:''}</button></td>`:''}<td><button type="button" class="contract-link" data-edit="${esc(item.p.id)}">${esc(item.p.contract)}</button></td><td><button type="button" class="contract-open" data-edit="${esc(item.p.id)}">${esc(item.p.title)}</button></td>${pending?`<td class="sub-cell"><span class="pending-contractor-name">${esc(item.p.contractor||'ยังไม่ระบุ')}</span><small class="pending-status-sub">${esc(item.statusLabel)}</small></td>`:`<td><div class="tbar-wrap"><span class="tbar"><i class="a v283-progress" style="width:${item.actualPct}%"></i></span><span class="tpct">${item.actualPct.toFixed(1)}%</span></div></td><td><span class="st ${item.statusTone}">${esc(item.statusLabel)}</span></td>`}</tr>`).join('')||`<tr><td colspan="4" class="empty">ไม่พบโครงการตามตัวกรอง</td></tr>`}</tbody></table></div>${footer}</section>`;
}
let expiredPage=1;function expiredContractsPanel(){const rows=sortTableRecords(registryVisibleRecords().filter(r=>registryExpired(state,r)).sort((a,b)=>effectiveEnd(a).localeCompare(effectiveEnd(b))),'expired',r=>[r.contract,r.title,effectiveEnd(r),days(today(),effectiveEnd(r))]),max=Math.max(1,Math.ceil(rows.length/tableSize('expired')));expiredPage=Math.min(expiredPage,max);return `<section class="card" id="expired-contracts"><h2>งานที่หมดอายุสัญญาและยังไม่แล้วเสร็จ <span class="pill warn">${rows.length}</span></h2><div class="table-scroll"><table data-table-owner="expired" data-selection-key="expired:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(rows.map(x=>x.id)))}"><thead><tr><th>เลขสัญญา</th><th>ชื่องาน</th><th>วันสิ้นสุด</th><th>เกินกำหนด (วัน)</th><th>จัดการ</th></tr></thead><tbody>${rows.slice((expiredPage-1)*tableSize('expired'),expiredPage*tableSize('expired')).map(r=>`<tr data-select-id="${r.id}"><td>${esc(r.contract)}</td><td>${esc(r.title)}</td><td>${fmt(effectiveEnd(r))}</td><td>${days(today(),effectiveEnd(r))}</td><td><button type="button" class="btn" data-registry-view="${r.id}">ดูรายละเอียด</button></td></tr>`).join('')||'<tr><td colspan="5">ไม่มีสัญญาที่หมดอายุในกลุ่มงบและปีนี้</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${expiredPage} / ${max}</span><button type="button" class="btn" data-expired-page="${expiredPage-1}" ${expiredPage===1?'disabled':''}>ก่อนหน้า</button><button type="button" class="btn" data-expired-page="${expiredPage+1}" ${expiredPage===max?'disabled':''}>ถัดไป</button></div></section>`;}
/** Decorative role marker; retain the original editable name node and label. */
function renderWeeklyPersonPrefix(kind,label){
 const path=kind==='contractor'?'M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 21v-6h6v6':'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z';
 return `<span class="pn-weekly-person-prefix"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg><span>${label}:</span></span>`;
}
function projectTable(rows,weekly=false){return weeklyPageRenderers?.table(rows,weekly)??'';}
let weeklyPaidCarry,weeklyPaidShowAllReport;
const noPaidCarry=new Set();
let renderedWeeklyPaidIds=noPaidCarry;
/**
 * Build a proof key only for a hydrated, clean, online weekly workspace.
 * @param {object} [s] Active workspace and revision.
 * @returns {{r: object, scope: {reportId:string,funding:string,year:number,revision:number}, key:string}|null} Exact scope or no eligible context.
 */
function weeklyPaidCarryContext(s=state){
 // No additional proof request before the matching server capability is released.
 if(typeof document==='undefined'||!document.querySelector('meta[name="pn-weekly-paid-carry"][content="enabled"]'))return null;
 if(view!=='weekly'||!cloudMode||!navigator.onLine||editDrafts.size||outbox.some(j=>j.kind!=='activity'))return null;
 const r=s.reports.find(item=>item.id===selected),scope=s.loadedScope;
 if(!r||r.locked||r.imported||r._unloaded||scope?.reportId!==r.id||scope?.funding!==funding||scope?.year!==year||!Number.isSafeInteger(s.revision)||!Object.values(r.entries||{}).some(e=>weeklyPaidCarryCandidate(e,r.end)))return null;
 return {r,scope:{reportId:r.id,funding,year,revision:s.revision},key:JSON.stringify([r.id,funding,year,s.revision])};
}
/**
 * Read verified paid ids without mutating state or using a receipt from a different scope.
 * @param {object} [s] Active workspace.
 * @returns {Set<string>} Verified ids or an empty set when the receipt is unavailable.
 */
function activePaidCarryIds(s=state){
 const ctx=weeklyPaidCarryContext(s);return ctx&&weeklyPaidCarry?.key===ctx.key?weeklyVerifiedPaidCarryIds(weeklyPaidCarry.response,ctx.scope,ctx.r):noPaidCarry;
}
/**
 * Update proof labels and inline controls after a weekly table is rendered.
 * @returns {void} Does not change entries or write to storage.
 */
function paintWeeklyPaidCarry(){
 const notice=$('#app [data-paid-carry-count]');if(view!=='weekly'||!notice)return;
 const ids=activePaidCarryIds(),r=report(),entries=Object.entries(r.entries||{}),exempt=entries.filter(([id,e])=>ids.has(id)&&!e.confirmed).length,pending=entries.filter(([,e])=>!e.confirmed&&weeklyReviewEligible(e)).length;
 notice.hidden=!ids.size;notice.textContent=ids.size?'เบิกจ่ายครบ '+ids.size+' รายการ · ไม่ต้องยืนยันซ้ำ '+exempt+' รายการ · ยังต้องยืนยัน '+pending+' รายการ ':'';
 const toggle=$('#app [data-paid-saved-show-all]');
 if(toggle){const showing=weeklyPaidShowAllReport===r.id;toggle.hidden=!ids.size||dashboardStage==='paid';toggle.textContent=showing?'เฉพาะงานที่ต้องอัปเดต':'ดูทั้งหมด รวมงานเบิกจ่ายแล้ว';toggle.setAttribute('aria-pressed',String(showing));}
 // Verified rows exposed by Show All are read-only in the inline grid. Their deliberate detail/edit action stays available.
 if(ids.size)for(const row of $$('#app .weekly-table tr[data-id]'))if(ids.has(row.dataset.id)){
  for(const field of row.querySelectorAll('[data-entry],[data-inline-name]')){
   const text=document.createElement('span');if(field.classList.contains('name'))text.className='name';
   text.textContent=field.matches('input,select,textarea')?field.value:field.textContent;field.replaceWith(text);
  }
 }
 $$('#app [data-paid-carry-row]').forEach(b=>{b.hidden=!ids.has(b.dataset.paidCarryRow);});
 const unconfirmed=$('#app [data-filter-unconfirmed]');if(unconfirmed){const count=activeRows().filter(row=>!row.e.confirmed&&weeklyReviewEligible(row.e)).length;const label=unconfirmed.querySelector('span');if(label)label.textContent='ยังไม่ยืนยัน ('+count+')';else unconfirmed.innerHTML='<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/></svg><span>ยังไม่ยืนยัน ('+count+')</span>';unconfirmed.hidden=!filterUnconfirmed&&count===0;}
}
/**
 * Rebuild the active queue when the verified ids differ from what the table used.
 * @returns {void} Preserves pending form edits through the normal render/restore flow.
 */
/** @returns {void} Reconcile the rendered rows with the current paid proof, without fetching. */
function reconcileWeeklyPaidQueue(){
 if(view!=='weekly')return;
 const ids=activePaidCarryIds();
 if(ids.size!==renderedWeeklyPaidIds.size||[...ids].some(id=>!renderedWeeklyPaidIds.has(id))){
  const input=document.activeElement;
  // A number input exposes no caret API. Leave its native editor in place until focusout.
  if(input?.matches('#app input[type=number][data-entry]')&&editDrafts.has(selected+'|'+input.closest('tr').dataset.id+'|'+input.dataset.entry)){
   paintWeeklyPaidCarry();return;
  }
  render();return;
 }
 paintWeeklyPaidCarry();
}
/**
 * Refresh the scoped proof receipt, using no exemptions for failed or invalid responses.
 * @param {{force?:boolean,paint?:boolean}} [options] Force a fresh request when idle; optionally reconcile the displayed queue.
 * @returns {Promise<Set<string>>} Ids still verified for the current scope.
 */
async function refreshWeeklyPaidCarry({force=false,paint=false}={}){
 const ctx=weeklyPaidCarryContext();if(!ctx){if(paint)reconcileWeeklyPaidQueue();return noPaidCarry;}
 let job=weeklyPaidCarry;
 if(job?.key!==ctx.key||force&&!job.promise){
  job={key:ctx.key,response:null,promise:null};weeklyPaidCarry=job;
  job.promise=cloud.loadPaidCarryProofCloud(ctx.scope).then(response=>{job.response=response;},()=>{}).finally(()=>{job.promise=null;});
 }
 await job.promise;
 if(paint&&weeklyPaidCarry===job)reconcileWeeklyPaidQueue();
 return activePaidCarryIds();
}
if(typeof window!=='undefined'){
 window.addEventListener('offline',reconcileWeeklyPaidQueue);
 window.addEventListener('online',()=>{void refreshWeeklyPaidCarry({force:true,paint:true});});
 document.addEventListener('input',e=>{
  if(view==='weekly'&&renderedWeeklyPaidIds.size&&e.target.matches?.('#app [data-entry]')&&!e.isComposing)reconcileWeeklyPaidQueue();
 });
 document.addEventListener('compositionend',e=>{
  if(view==='weekly'&&e.target.matches?.('#app [data-entry]'))reconcileWeeklyPaidQueue();
 });
 document.addEventListener('focusout',e=>{
  if(view==='weekly'&&e.target.matches?.('#app input[type=number][data-entry]')&&renderedWeeklyPaidIds.size)requestAnimationFrame(reconcileWeeklyPaidQueue);
 });
}
async function weeklyArchiveDialog(){
 await mutationTail;await new Promise(resolve=>requestAnimationFrame(resolve));if(editDrafts.size)throw Error('มีค่าที่ยังบันทึกไม่สำเร็จ กรุณาแก้ไขหรือลองบันทึกค่าที่ค้างก่อนเก็บรายงาน');const requested=selected;await ensureScope();if(view!=='weekly'||requested!==selected)throw Error('รายงานเปลี่ยนไป กรุณาเปิดรายการที่ต้องการใหม่');const id=selected,r=state.reports.find(x=>x.id===id);if(!r||r.locked)throw Error('รายงานถูกเก็บแล้วหรือไม่พบรายงาน กรุณาโหลดล่าสุด');if(outbox.some(job=>job.kind!=='activity'))throw Error('ข้อมูลยังรอส่ง กรุณาส่งข้อมูลให้สำเร็จก่อนเก็บรายงาน');if(view!=='weekly'||selected!==id||state.reports.find(x=>x.id===id)!==r)throw Error('รายงานเปลี่ยนไป กรุณาตรวจข้อมูลล่าสุดอีกครั้ง');const previous=Object.fromEntries(Object.keys(r.entries).map(pid=>[pid,previousEntry(r,pid)||{actual:0}])),issues=weeklyArchiveIssues(state,r,previous),grouped=new Map();for(const issue of issues){const list=grouped.get(issue.projectId)||[];list.push(issue);grouped.set(issue.projectId,list);}
 const rScopeRevision=state.revision;
 modal(issues.length?'ตรวจข้อมูลก่อนเก็บรายงาน':'เก็บรายงานเข้าคลัง',issues.length?`<p role="alert">ยังเก็บรายงานไม่ได้ พบข้อมูลที่ต้องเติม ${grouped.size} รายการ</p><div class="archive-issues">${[...grouped].map(([pid,list])=>`<div class="notice"><strong>${esc(list[0].contract)}</strong><ul>${list.map(x=>'<li>'+esc(x.message)+'</li>').join('')}</ul>${pid&&list.some(x=>x.kind!=='confirmation')?`<button type="button" class="btn" data-archive-fix="${esc(pid)}" data-archive-kind="${list.some(x=>x.kind!=='dates')?'entry':'dates'}">แก้ไขข้อมูลรายการนี้</button>`:''}</div>`).join('')}</div><div class="actions"><button type="button" class="btn" data-archive-back>กลับไปตรวจรายการ</button>${issues.every(x=>x.kind==='confirmation')?'<button type="button" class="btn primary" data-archive-confirm>ยืนยันรายการที่ตรวจแล้ว</button>':''}</div>`:`<form id="archive-weekly-form"><p>ยืนยันครบ ${Object.values(r.entries).filter(weeklyReviewEligible).length} รายการที่ต้องตรวจแล้ว พร้อมเก็บรายงานสัปดาห์ ${esc(fmt(r.start))} – ${esc(fmt(r.end))} เข้าคลัง</p><p class="hint">เก็บข้อมูลสัญญาและผลงาน ณ สัปดาห์นี้ไว้ สามารถแก้ย้อนหลังได้จากคลังรายงาน</p><div class="actions"><button type="button" class="btn" data-archive-back>กลับไปตรวจรายการ</button><button type="submit" class="btn primary">เก็บรายงานเข้าคลัง</button></div></form>`,issues.length?undefined:()=>withButtonLock($('#archive-weekly-form [type=submit]'),()=>mutate('เก็บรายงาน '+id,s=>{if(view!=='weekly'||selected!==id||s.revision!==rScopeRevision)throw Error('ข้อมูลรายงานเปลี่ยนไป กรุณาตรวจข้อมูลล่าสุดอีกครั้ง');const next=archivedWeeklyReport(s,id,previous);s.reports[s.reports.findIndex(x=>x.id===id)]=next;})));
 $('[data-archive-back]').onclick=()=>$('#modal').close();if($('[data-archive-confirm]'))$('[data-archive-confirm]').onclick=()=>withButtonLock($('[data-archive-confirm]'),()=>confirmWeeklySelection([...grouped.keys()].filter(Boolean)),e=>toast(e.message,true));$$('[data-archive-fix]').forEach(button=>button.onclick=()=>button.dataset.archiveKind==='dates'?archiveWeeklyDatesDialog(r,button.dataset.archiveFix):amendDialog(button.dataset.archiveFix));
}
/** Render weekly from the current validated scope. @returns {string} HTML; does not save business records. */
const getWeeklyRenderBindings=()=>({activePaidCarryIds,noPaidCarry,weeklyReviewEligible,weeklyPaidShowAllReport,selected,complete,statusKey,sortTableRecords,weeklyUpdateQueueRows,reportRowsMatching,weeklySort,compareData,sortRows,effectiveEnd,tableSize,getPage:()=>page,setPage:value=>{page=value;},esc,query,filterUnconfirmed,state,budgetFilter,category,filter,weeklyExpired,report,fmt,sortHead,openWeeklyLifecycle,weeklyInlinePaidLocked,miniIcon,renderIconAction,renderWeeklyPersonPrefix,effectiveDays,elapsed,expired,computeStatusDistribution,today,dashboardStage,renderPnStatusIcon});
function weekly(){
 if(!PN_PAGES.weekly){
  loadWeeklyPage(getWeeklyRenderBindings,()=>{if(view==='weekly')render();});
  return weeklyPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าอัปเดตรายสัปดาห์ไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าอัปเดตรายสัปดาห์…</div>';
 }
 return PN_PAGES.weekly(getPageContext());
}
/** Render projects from the current validated scope. @returns {string} HTML; does not save business records. */
const getProjectsRenderBindings=()=>({registryVisibleRecords,financialSummary,budgetFilter,esc,money,state,assignmentDetails,registryCurrent,fmt,effectiveEnd,dataChangeBadge,registryExpired,latestContractEntry,view,sharedRegistryRows,advancedFilterMatch,registryFilter,query,personnelNames,registryColumnDefinitions,registrySort,compareTableValues,tableSize,getPage:()=>page,setPage:value=>{page=value;},sortHead,funding,year,iconButton});
function registryTable(rows){return projectsPageRenderers?.table(rows)??'';}
function registrySummary(rows){return projectsPageRenderers?.summary(rows)??'';}
function projects(){
 if(!PN_PAGES.projects){
  loadProjectsPage(getProjectsRenderBindings,()=>{if(view==='projects')render();});
  return projectsPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าทะเบียนสัญญาไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าทะเบียนสัญญา…</div>';
 }
 return PN_PAGES.projects(getPageContext());
}

function archiveDateRange(start,end){if(!start||!end)return 'ยังไม่ระบุ';const a=new Date(start+'T00:00:00Z'),b=new Date(end+'T00:00:00Z');return a.getUTCFullYear()===b.getUTCFullYear()&&a.getUTCMonth()===b.getUTCMonth()?a.getUTCDate()+'–'+b.toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):fmt(start)+' – '+fmt(end);}
/** Render reports from the current validated scope. @returns {string} HTML; does not save business records. */
const getReportsBindings=() => ({ esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, renderIconAction });
function reports(){
 if(!PN_PAGES.reports){
  loadReportsPage(getReportsBindings,()=>{if(view==='reports')render();});
  return reportsPageFailed
   ? '<div class="notice" role="alert">โหลดหน้าคลังรายงานไม่สำเร็จ กรุณาเปิดหน้าใหม่แล้วลองอีกครั้ง</div>'
   : '<div class="notice" role="status">กำลังโหลดหน้าคลังรายงาน…</div>';
 }
 return PN_PAGES.reports(getPageContext());
}
function archiveFilters(){return `<div class="period-bar unified-toolbar filter-bar-inline archive-period"><div class="period-control"><label class="field">กลุ่มงบ<select name="archiveFunding">${state.fundingSources.map(x=>`<option value="${x.id}" ${x.id===funding?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label class="field">ปีงบประมาณ<select name="archiveYear">${[...state.years].sort((a,b)=>b-a).map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}</select></label></div><div class="search-box search-field"><span class="search-icon" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span><input id="archive-search" class="search" type="search" aria-label="ค้นหารายงาน" placeholder="ค้นหาสัปดาห์หรือช่วงวันที่ (กด / เพื่อค้นหา)" value="${esc(archiveQuery)}"><kbd class="search-shortcut" aria-hidden="true">/</kbd>${archiveQuery?'<button type="button" class="search-clear" id="clear-archive" aria-label="ล้างคำค้น"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>':''}</div></div>`;}
function bindArchive(){const f=$('[name=archiveFunding]'),y=$('[name=archiveYear]');if(f){f.value=funding;f.onchange=async()=>{funding=f.value;archivePage=1;try{await ensureScope();}catch(e){toast(e.message,true);}render();};}if(y){y.value=String(year);y.onchange=async()=>{year=+y.value;archivePage=1;try{await ensureScope();}catch(e){toast(e.message,true);}render();};}$('#clear-archive')?.addEventListener('click',()=>{archiveQuery='';archivePage=1;render();$('#archive-search').focus();});$$('[data-archive-page]').forEach(b=>b.onclick=()=>{archivePage=+b.dataset.archivePage;render();});$$('[data-amend-info]').forEach(b=>b.onclick=()=>{const r=state.reports.find(r=>r.id===b.dataset.amendInfo);modal('แก้ไขรายงานแล้ว',`<p>แก้ไขล่าสุด ${esc(new Date(r.modifiedAt).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}))}</p><p class="sub">แก้ไขแล้ว ${r.amendedVersion||1} ครั้ง</p>`);});}

let importHistoryPage=1,historyPageData,historyRequest=0;
async function loadHistoryPage(page=1){if(!cloudMode){historyPageData=null;importHistoryPage=page;return;}const token=++historyRequest;const result=await cloud.loadHistoryPageCloud(page,auditQuery,auditFilter);if(!Array.isArray(result?.rows)||!Number.isInteger(result.page))throw Error('รูปแบบประวัติไม่ถูกต้อง กรุณาอัปเดตฐานข้อมูลและโหลดหน้าใหม่');if(token!==historyRequest)return;historyPageData=result;importHistoryPage=result.page;}
async function openAuditHistoryDetail(trigger){
 const id=trigger.dataset.historyDetail,index=Number(trigger.dataset.historyIndex);
 if(trigger.getAttribute('aria-busy')==='true')return;
 const scoped=historyPageData?.rows.find(row=>row.run.id===id&&row.changeIndex===index);
 const run=scoped?.run||(state.importHistory||[]).find(item=>item.id===id);
 let change=scoped?.change||run?.changes?.[index];
 if(!run||!change)throw Error('ไม่พบรายการประวัติ กรุณาโหลดหน้าใหม่');
 if(change.before?._historyPreview||change.after?._historyPreview){
  trigger.setAttribute('aria-busy','true');
  try{change=(await cloud.loadHistoryChangeCloud(id,index))?.change;}
  finally{trigger.removeAttribute('aria-busy');}
  if(!change)throw Error('ไม่พบรายละเอียดของรายการนี้');
 }
 if(!trigger.isConnected||view!=='audit'||$('#modal').open)return;
 trigger.focus({preventScroll:true});
 modal('รายละเอียดการเปลี่ยนแปลง',importHistoryDetailHTML(run,change));
}
/** Render audit from the current validated scope. @returns {string} HTML; does not save business records. */
function audit(){return PN_PAGES.audit(getPageContext());}


let qualityPage=1;
let qualityMode='open';
/** Render quality from the current validated scope. @returns {string} HTML; does not save business records. */
function quality(){return PN_PAGES.quality(getPageContext());}
// Theme state controller lives in central module src/theme-system.js (UI_THEME_KEY, readUiTheme, applyUiTheme, saveUiTheme).
function mountDisplayPreferences(){const host=$('.theme-settings-controls');if(!host||$('#ui-font-size'))return;const current=readUiTheme();host.insertAdjacentHTML('beforeend',`<label class="field">ขนาดตัวอักษร<select id="ui-font-size">${[[14,'เล็ก'],[16,'ปกติ'],[18,'ใหญ่']].map(([v,l])=>`<option value="${v}" ${v===current.fontSize?'selected':''}>${l}</option>`).join('')}</select></label><label class="field">การเคลื่อนไหว<select id="ui-motion"><option value="on" ${current.motion?'selected':''}>เปิด</option><option value="off" ${!current.motion?'selected':''}>ลดการเคลื่อนไหว</option></select></label>`);$('#ui-font-size').onchange=e=>saveUiTheme({fontSize:+e.target.value});$('#ui-motion').onchange=e=>saveUiTheme({motion:e.target.value==='on'});}
function themeSettingsCard(){const current=readUiTheme(),isDark=resolveUiMode(current.mode)==='dark';return `<section class="card settings-section theme-settings" aria-labelledby="theme-settings-title"><div class="settings-card-heading"><div><h2 id="theme-settings-title">ธีมหน้าเว็บ</h2><p class="sub">เลือกชุดสีและดูตัวอย่างก่อนกดยืนยัน ใช้กับทุกหน้าบนอุปกรณ์นี้ เอกสารราชการใช้รูปแบบเดิม</p></div><button type="button" class="btn" id="theme-reset">คืนค่าเริ่มต้น</button></div><div class="theme-swatch-grid" role="group" aria-label="เลือกชุดสีแบบเห็นเฉดสี">${Object.entries(uiThemeOptions).map(([value,label])=>{const s=uiThemeSwatches[value];return `<button type="button" class="theme-swatch-card ${current.theme===value?'active':''}" data-theme-swatch="${value}" aria-pressed="${current.theme===value}"><span class="swatch-bar" aria-hidden="true">${s.colors.map(c=>`<i style="background:${c}"></i>`).join('')}</span><strong>${esc(label)}</strong><small>${esc(s.desc)}</small></button>`;}).join('')}</div><div class="form-grid theme-settings-controls"><label class="field">ชุดสี<select id="ui-theme" aria-describedby="theme-preview-note">${Object.entries(uiThemeOptions).map(([value,label])=>`<option value="${value}" ${current.theme===value?'selected':''}>${label}</option>`).join('')}</select></label><div class="field"><span>โหมดสี</span><button type="button" class="btn theme-mode-toggle" id="ui-theme-mode" aria-pressed="${isDark}" aria-label="${isDark?'ปิดโหมดมืด':'เปิดโหมดมืด'}" title="สลับโหมดสว่างและมืด"><span aria-hidden="true">${uiModeIconSVG(isDark)}</span><span>${isDark?'โหมดมืด':'โหมดสว่าง'}</span></button></div></div><div class="theme-live-preview" id="theme-preview-note" aria-live="polite"><span class="theme-preview-sidebar" aria-hidden="true"></span><span><strong>ตัวอย่างธีม</strong><small id="theme-preview-status">เลือกชุดสีเพื่อดูตัวอย่าง ยังไม่บันทึก</small></span><div class="theme-preview-actions"><button type="button" class="btn primary" id="theme-confirm">ยืนยันใช้ธีม</button><button type="button" class="btn" id="theme-cancel">ยกเลิก</button></div></div></section>`;}
/** Render settings from the current validated scope. @returns {string} HTML; does not save business records. */
function settings(){return PN_PAGES.settings(getPageContext());}
// Operational preference state belongs to this device; exports retain all business fields.
const registryColumnDefinitions=[['sourceId','ID Code'],['contract','เลขสัญญา'],['title','รหัสงาน / ชื่องาน'],['contractorName','ผู้รับจ้าง'],['committee','คณะกรรมการตรวจรับพัสดุ'],['supervisor','ผู้ควบคุมงาน']];
function registryHiddenColumns(){try{const stored=localStorage.getItem('pn-registry-hidden-columns-v1');const defaults=registryColumnDefinitions.map(([key])=>key).filter(key=>!['sourceId','contract','title','budgetAccount','contractorName','progress'].includes(key));return new Set((stored===null?defaults:JSON.parse(stored)).filter(k=>registryColumnDefinitions.some(([id])=>id===k)&&k!=='contract'));}catch{return new Set();}}
function mountRegistryColumns(){
 const table=$('#app .registry-table');if(!table)return;
 const hidden=registryHiddenColumns();for(const [key]of registryColumnDefinitions){const head=table.querySelector(`[data-sort-key="${key}"]`)?.closest('th');if(!head)continue;const index=head.cellIndex;for(const row of [table.tHead.rows[0],...table.tBodies[0].rows]){if(row.cells.length!==table.tHead.rows[0].cells.length)continue;row.cells[index].hidden=hidden.has(key);row.cells[index].dataset.columnKey=key;}}
 sizeOperationalColumns();pinIdentityColumns();requestAnimationFrame(pinIdentityColumns);
 const density=table.closest('.table-scroll')?.previousElementSibling;
 const host=density?.classList.contains('registry-density')?density:$('#registry-control-tools');
 const management=host?.querySelector(':scope > .selection-toolbar'),existing=$('#registry-column-settings');
 if(host&&existing&&existing.parentElement!==host)host.insertBefore(existing,management||null);
 if(host&&!existing){const button=document.createElement('button');button.type='button';button.className='btn icon-action registry-column-settings';button.id='registry-column-settings';button.setAttribute('aria-label','เลือกคอลัมน์ที่แสดง');button.title='เลือกคอลัมน์ที่แสดง';button.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16M3 10h18"/></svg><span class="registry-column-label">คอลัมน์</span>';button.onclick=()=>{const selected=registryHiddenColumns();modal('ตั้งค่าคอลัมน์ทะเบียนสัญญา',`<form id="registry-columns-form"><p class="hint">บันทึกเฉพาะอุปกรณ์นี้ ไม่เปลี่ยนข้อมูลและคอลัมน์ในไฟล์ส่งออก เลขสัญญาและปุ่มจัดการแสดงเสมอ</p><div class="column-choices">${registryColumnDefinitions.map(([key,label])=>`<label><input type="checkbox" name="column" value="${key}" ${selected.has(key)?'':'checked'} ${key==='contract'?'disabled':''}>${label}</label>`).join('')}</div>${buttons('นำไปใช้')}</form>`,f=>{const visible=new Set(f.getAll('column')),next=registryColumnDefinitions.filter(([key])=>key!=='contract'&&!visible.has(key)).map(([key])=>key);localStorage.setItem('pn-registry-hidden-columns-v1',JSON.stringify(next));render();});};host.insertBefore(button,management||null);}
}
let listSearchTimer,searchGeneration=0;
function bindWeeklyEntryInputs(){$$('[data-entry]').forEach(input=>{const reportId=selected,tr=input.closest('tr'),id=tr?.dataset.id,k=input.dataset.entry,key=reportId+'|'+id+'|'+k;if(!id)return;input.oninput=()=>{const rawVal=input.type==='checkbox'?input.checked:['plan','weekly','actual'].includes(k)?+input.value:input.value;editDrafts.set(key,{reportId,id,k,value:rawVal});const r=report(),e={...(r.entries?.[id]||{})};for(const field of ['plan','weekly','actual','payment','paymentDate','note']){const draft=editDrafts.get(reportId+'|'+id+'|'+field);if(draft)e[field]=draft.value;}const prev=previousEntry(r,id)||{actual:0};if(k==='weekly'){const act=+(Number(prev.actual||0)+Number(input.value||0)).toFixed(2);e.actual=act;const actInput=tr.querySelector('[data-entry="actual"]');if(actInput&&document.activeElement!==actInput)actInput.value=act;editDrafts.set(reportId+'|'+id+'|actual',{reportId,id,k:'actual',value:act});}else if(k==='actual'){const w=+(Number(input.value||0)-Number(prev.actual||0)).toFixed(2);e.weekly=w;const wInput=tr.querySelector('[data-entry="weekly"]');if(wInput&&document.activeElement!==wInput)wInput.value=w;editDrafts.set(reportId+'|'+id+'|weekly',{reportId,id,k:'weekly',value:w});}applyWeeklyAutoRules(e,k,rawVal,r,prev);const paySelect=tr.querySelector('[data-entry="payment"]');if(paySelect&&paySelect.value!==e.payment){paySelect.value=e.payment;editDrafts.set(reportId+'|'+id+'|payment',{reportId,id,k:'payment',value:e.payment});}const noteInput=tr.querySelector('[data-entry="note"]');if(noteInput&&document.activeElement!==noteInput&&noteInput.value!==(e.note||'')){noteInput.value=e.note||'';editDrafts.set(reportId+'|'+id+'|note',{reportId,id,k:'note',value:e.note||''});}if(weeklyBatchModeActive())for(const [draftKey,draft] of editDrafts)if(draftKey.startsWith(reportId+'|'+id+'|')&&!draft.token&&!draft.error&&Object.is(draft.value,r.entries?.[id]?.[draft.k]??(typeof draft.value==='number'?0:typeof draft.value==='boolean'?false:'')))editDrafts.delete(draftKey);const st=statusKey(e);tr.className=st==='paid'?'paid':st==='deliver'?'waiting-delivery':st==='pay'?'waiting-payment':'';persistEdits();updateSaveStatus();};input.onchange=()=>{const isBatch=weeklyBatchModeActive(),val=input.type==='checkbox'?input.checked:['plan','weekly','actual'].includes(k)?+input.value:input.value;if(isBatch)input.oninput?.();else submitWeeklyEdit(reportId,id,k,val);};});}
function bindListSearches(){
 for(const id of ['search','registry-search','archive-search','p301-search','audit-search']){const input=document.getElementById(id);if(!input)continue;
 const run=async()=>{const token=++searchGeneration;if(!input.isConnected)return;if(id==='audit-search'){auditQuery=input.value;await loadHistoryPage(1);if(token!==searchGeneration||!input.isConnected)return;}else if(id==='archive-search'){archiveQuery=input.value;archivePage=1;}else if(id==='p301-search'){p301Query=input.value;page=1;}else{query=input.value;page=1;}refreshListResults(id);};
 const schedule=e=>{if(e.isComposing)return;clearTimeout(listSearchTimer);clearTimeout(searchTimer);if(!input.value){void run().catch(e=>toast(e.message,true));return;}listSearchTimer=setTimeout(()=>void run().catch(e=>toast(e.message,true)),id==='audit-search'?300:120);};input.oninput=schedule;input.oncompositionend=schedule;
 }
}
function refreshListResults(id,{keepBudgetStrip=false}={}){
 const focused=document.getElementById(id),caret=focused?.selectionStart,end=focused?.selectionEnd;
 if(view==='dashboard'){const markup=document.createElement('template');markup.innerHTML=dashboard();const current=$('#app .dashboard-shell'),fresh=markup.content.querySelector('.dashboard-shell');if(current&&fresh){if($('#institutional-scope #funding-select'))fresh.querySelector('#funding-select')?.remove();if($('#institutional-scope #year'))fresh.querySelector('#year')?.remove();const tools=fresh.querySelector('.dash-reference-tools'),bar=fresh.querySelector('.dash-v25-filter');if(tools&&bar)bar.append(tools);const retainedSearch=current.querySelector('#search'),freshSearch=fresh.querySelector('#search');if(retainedSearch&&freshSearch)freshSearch.replaceWith(retainedSearch.closest('.search-field')||retainedSearch);current.replaceWith(fresh);bind();bindReferenceDashboardControls();mountSelections();mountTablePresentation();mountPNCompactFilters($('#app'),view);bindListSearches();if(focused?.isConnected){focused.focus({preventScroll:true});focused.setSelectionRange(caret,end);}scheduleOperationalLayout();}return;}
 const template=document.createElement('template');template.innerHTML=id==='audit-search'?audit():view==='projects'?registryTable():view==='reports'?reports():view==='p301'?p301():projectTable(activeRows(),view==='weekly',view==='dashboard');
 const current=id==='audit-search'?$('#app .import-history-table')?.closest('.table-scroll'):$('#app table[data-table-owner="'+(view==='projects'?'registry':view==='weekly'?'weekly':view==='reports'?'archive':view==='p301'?'p301':'projects')+'"]')?.closest('.table-scroll');
 const fresh=template.content.querySelector('.table-scroll');
 if(id==='audit-search'){const panel=$('#app .audit-panel'),toolbar=panel.querySelector('.audit-toolbar');for(const child of [...panel.children])if(child!==toolbar)child.remove();const source=template.content.querySelector('.audit-panel');for(const child of [...source.children])if(!child.matches('.audit-toolbar'))panel.append(child);}
 else if(current&&fresh){const key=current.querySelector('table')?.dataset.selectionKey;for(const bar of $$('#app .selection-toolbar'))if(bar.dataset.selectionFor===key)bar.remove();const density=current.previousElementSibling;let weeklyTools;if(density?.classList.contains('table-density')){weeklyTools=view==='weekly'?density.querySelector('.weekly-control-tools'):null;const field=density.querySelector('.search-field');if(weeklyTools)current.closest('.weekly-table-panel')?.insertBefore(weeklyTools,density);if(field&&!weeklyTools?.contains(field))density.before(field);density.remove();}const oldFoot=current.parentElement.querySelector(':scope>.table-foot'),newFoot=template.content.querySelector('.table-foot');current.replaceWith(fresh);if(oldFoot&&newFoot)oldFoot.replaceWith(newFoot);const total=JSON.parse(fresh.querySelector('table').dataset.selectionIds||'[]').length;const count=$('#registry-control-tools .selection-summary,#weekly-control-tools .selection-summary');if(count)count.textContent=total+' รายการ';}
 if(view==='weekly'){
  const target=$('#app .weekly-summary');if(target){target.outerHTML=weeklySummary(activeRows());
   $$('#app .weekly-summary [data-filter]').forEach(button=>button.onclick=()=>{setSharedContractStage(button.dataset.filter);filter='all';page=1;render();});}
 }else if(view==='projects'&&!keepBudgetStrip){
  const target=$('#app .registry-summary');if(target)target.outerHTML=registrySummary(sharedRegistryRows(registryVisibleRecords()));
 }
 if(view==='projects'){const metrics=$('[data-reference-metrics=projects]');if(metrics)metrics.outerHTML=renderReferenceMetrics(selectRegistryReferenceMetrics(state,sharedRegistryRows(registryVisibleRecords())),'projects');}
 bindSortHeaders();bindRegistry();for(const b of $$('[data-page]'))b.onclick=()=>{page=+b.dataset.page;render();};for(const b of $$('[data-import-history-page]'))b.onclick=()=>withButtonLock(b,async()=>{await loadHistoryPage(+b.dataset.importHistoryPage);render();},e=>toast(e.message,true));for(const b of $$('[data-edit]'))b.onclick=()=>projectDialog(b.dataset.edit);for(const b of $$('[data-linked-contract]'))b.onclick=()=>{const reg=findRegistryRecord(b.dataset.linkedContract);if(reg)registryDetailDialog(reg.id);};for(const b of $$('[data-contract-dates]'))b.onclick=()=>contractDatesDialog(b.dataset.contractDates);
 bindPaidEditButtons();
 bindArchive();bindP301();bindListSearches();bindResultReportButtons();mountSelections();mountTablePresentation();mountPNCompactFilters($('#app'),view);if(view==='weekly'){const tools=$('#app .weekly-control-tools'),density=$('#app .weekly-table-panel .table-density');if(tools&&density)density.append(tools);}mountRegistryColumns();bindInlineReportNames();bindWeeklyEntryInputs();bindInlineEntries();restoreEdits();if(view==='weekly')paintWeeklyPaidCarry();if(focused?.isConnected){focused.focus({preventScroll:true});if(caret!==null&&caret!==undefined)focused.setSelectionRange(caret,end);}scheduleOperationalLayout();
}
function bindResultReportButtons(){for(const b of $$('[data-preview-archive-report]'))b.onclick=()=>withButtonLock(b,()=>previewArchiveReport(b.dataset.previewArchiveReport),e=>toast(e.message,true));for(const b of $$('[data-open-report]'))b.onclick=()=>withButtonLock(b,async()=>{const r=state.reports.find(r=>r.id===b.dataset.openReport);if(!r)throw Error('ไม่พบรายงาน กรุณาโหลดล่าสุด');funding=r.funding||'DOH';year=r.year||year;const editArchive=r.locked&&b.hasAttribute('data-edit-week-from-archive');await ensureScope(r.id,{syncReport:!r.locked});selected=r.id;view='weekly';filter='all';page=1;render();if(editArchive)amendDialog();},e=>{toast(e.message,true);render();});}
function refreshCatalogResults(markup){
 const input=$('#catalog-search'),caret=input?.selectionStart,end=input?.selectionEnd;
 const template=document.createElement('template');template.innerHTML=markup;const fresh=template.content.querySelector('.table-scroll'),current=$('#app .catalog-table')?.closest('.table-scroll');if(!current||!fresh)return;
 const key=current.querySelector('table').dataset.selectionKey;for(const bar of $$('#app .selection-toolbar'))if(bar.dataset.selectionFor===key)bar.remove();const density=current.previousElementSibling;if(density?.classList.contains('table-density')){const field=density.querySelector('.search-field');if(field)density.before(field);density.remove();}
 const oldFoot=current.parentElement.querySelector('.table-foot'),foot=template.content.querySelector('.table-foot');current.replaceWith(fresh);if(oldFoot&&foot)oldFoot.replaceWith(foot);catalogManager.bind(fresh);if(foot)catalogManager.bind(foot);mountSelections();mountTablePresentation();if(input?.isConnected){input.focus({preventScroll:true});input.setSelectionRange(caret,end);}scheduleOperationalLayout();
}
const operationalMenuState=new Map();
let operationalDock,headerMirror,layoutFrame,operationalResizeObserver;
function scheduleOperationalLayout(){if(layoutFrame)return;layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layoutOperationalChrome();});}
function mountOperationalDock(){
 document.querySelector('.topbar .page-primary-actions')?.remove();
 headerMirror?.remove();headerMirror=null;operationalResizeObserver?.disconnect();
 const app=$('#app'),sources=[...app.querySelectorAll('.period-bar>.actions,.page-heading>.actions,.basic-data .table-top>.actions')].filter(el=>el.children.length),batch=app.querySelector('.weekly-batch-tools');
 const dock=document.createElement('div');dock.className='operational-dock';dock.setAttribute('aria-label','คำสั่งหลัก');
 for(const source of sources)for(const child of [...source.children])dock.append(child);
 if(batch){dock.prepend(batch);const next=dock.querySelector('[data-action=new-report]');if(next)dock.prepend(next);}
 // Move secondary commands into one disclosure; the existing button nodes/handlers survive.
 const secondary=document.createElement('details');secondary.className='command-menu operational-more';secondary.innerHTML='<summary class="btn">'+(view==='weekly'?miniIcon('tools'):'')+'<span>เครื่องมือเพิ่มเติม</span></summary><div class="command-menu-panel"></div>';const menuView=view;secondary.open=operationalMenuState.get(menuView)||false;secondary.ontoggle=()=>operationalMenuState.set(menuView,secondary.open);
 for(const child of [...dock.children])if(!child.matches('.primary,.weekly-batch-tools,details,[data-ref-visible]')&&!child.querySelector('.primary'))secondary.lastElementChild.append(child);
 // A preview opens its own dialog. Close its disclosure before rendering to
 // avoid leaving an invisible-to-keyboard, pointer-blocking menu after close.
 if(menuView==='weekly')secondary.addEventListener('click',event=>{
  const trigger=event.target instanceof Element?event.target.closest('button[data-action="preview"]:not(:disabled)'):null;
  if(trigger&&secondary.contains(trigger)){
   secondary.open=false;
   operationalMenuState.set(menuView,false);
  }
 },{capture:true});
 secondary.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented||!secondary.open||$('#modal').open)return;
  event.preventDefault();
  secondary.open=false;
  operationalMenuState.set(menuView,false);
  secondary.querySelector('summary').focus();
 });
 if(secondary.lastElementChild.children.length)dock.append(secondary);
 const settingsSave=app.querySelector('#settings-form [type=submit]');if(settingsSave){const shortcut=settingsSave.cloneNode(true);shortcut.setAttribute('form','settings-form');dock.append(shortcut);}if(dock.children.length){app.querySelector('.page-heading')?.after(dock);operationalDock=dock;}else operationalDock=null;
 for(const source of sources)if(!source.children.length)source.remove();
 // Put the weekly archival CTA beside Save, not inside a hidden menu.
 if(view==='weekly'){const primary=app.querySelector('[data-action=lock]');if(primary&&operationalDock){primary.classList.remove('primary');operationalDock.append(primary);}}
 if(view==='dashboard'){const target=app.querySelector('.dashboard-search-field'),input=app.querySelector('#search');if(target&&input)target.append(input.closest('.search-field')||input);}
 operationalResizeObserver=new ResizeObserver(scheduleOperationalLayout);for(const el of [operationalDock,$('.topbar'),...app.querySelectorAll('.table-scroll')])if(el)operationalResizeObserver.observe(el);
 scheduleOperationalLayout();
}
function layoutOperationalChrome(){
 const topbar=$('.institutional-header')||$('.topbar'),shell=Math.max(0,topbar?.getBoundingClientRect().bottom||0);document.documentElement.style.setProperty('--operational-shell-top',shell+'px');
 const dock=operationalDock?.isConnected&&getComputedStyle(operationalDock).position==='sticky'?operationalDock:null,dockBottom=dock?Math.max(shell,dock.getBoundingClientRect().bottom):shell;
 document.documentElement.style.setProperty('--operational-header-top',dockBottom+'px');
 const scrolled=window.scrollY>4||$('#app').scrollTop>4;const candidates=innerWidth>640&&scrolled?[...$('#app').querySelectorAll('table')].filter(t=>operationalTable(t)&&!t.closest('[hidden]')&&t.getBoundingClientRect().top<dockBottom+(t.tHead?.getBoundingClientRect().height||0)&&t.getBoundingClientRect().bottom>dockBottom+(t.tHead?.getBoundingClientRect().height||0)):[];
 const table=candidates[0];if(!table){headerMirror?.source?.classList.remove('sticky-head-docked');headerMirror?.remove();headerMirror=null;return;}
 const scroll=table.closest('.table-scroll')||table.parentElement,clip=scroll.getBoundingClientRect(),rect=table.getBoundingClientRect();
 if(headerMirror?.source!==table){headerMirror?.source?.classList.remove('sticky-head-docked');headerMirror?.remove();headerMirror=document.createElement('div');headerMirror.className='operational-table-head';headerMirror.source=table;table.classList.add('sticky-head-docked');headerMirror.setAttribute('aria-label','หัวตารางตรึง');document.body.append(headerMirror);}
 const signature=table.tHead.innerHTML+'|'+[...table.tHead.rows].flatMap(r=>[...r.cells]).map(c=>c.getBoundingClientRect().width).join(',');if(headerMirror.signature!==signature){headerMirror.signature=signature;const head=table.tHead.cloneNode(true);head.querySelectorAll('[id],[data-column-key]').forEach(el=>{el.removeAttribute('id');el.removeAttribute('data-column-key');});const orig=[...table.tHead.rows].flatMap(r=>[...r.cells]),copy=[...head.rows].flatMap(r=>[...r.cells]);copy.forEach((cell,i)=>{const width=orig[i].getBoundingClientRect().width;cell.style.width=width+'px';cell.style.minWidth=width+'px';cell.style.maxWidth=width+'px';cell.style.position='static';const originalInputs=[...orig[i].querySelectorAll('button,input')];[...cell.querySelectorAll('button,input')].forEach((el,j)=>{el.onclick=e=>{e.preventDefault();originalInputs[j]?.click();};if(el.type==='checkbox')el.checked=originalInputs[j]?.checked;});});
 const mirror=document.createElement('table');mirror.className='operational-table sticky-head-docked';mirror.style.cssText='width:'+rect.width+'px;table-layout:fixed;transform:translateX('+(rect.left-Math.max(clip.left,0))+'px)';mirror.append(head);headerMirror.replaceChildren(mirror);}headerMirror.firstElementChild.style.width=rect.width+'px';headerMirror.firstElementChild.style.transform='translateX('+(rect.left-Math.max(clip.left,0))+'px)';headerMirror.style.cssText='top:'+dockBottom+'px;left:'+Math.max(clip.left,0)+'px;width:'+Math.min(clip.width,innerWidth-Math.max(clip.left,0))+'px';
}
$('#app').addEventListener('scroll',scheduleOperationalLayout,{capture:true,passive:true});window.addEventListener('scroll',scheduleOperationalLayout,{passive:true});window.addEventListener('resize',scheduleOperationalLayout,{passive:true});

function mountGlobalScope(){
 // The previous render's scope lives outside #app. Discard it before resolving IDs.
 $('#institutional-scope')?.replaceChildren();
 $('.topbar .page-context')?.replaceChildren();
 const app=$('#app'),bar=document.createElement('section');bar.className='global-scope-bar period-bar';bar.setAttribute('aria-label','ขอบเขตข้อมูลทุกหน้า');
 const controls=document.createElement('div');controls.className='period-control';
 for(const id of ['funding-select','year']){const node=document.getElementById(id);if(!node)continue;let label=node.closest('label');if(!label){label=document.createElement('label');label.className='field';label.append(id==='year'?'ปีงบประมาณ':'กลุ่มงบ',node);}controls.append(label);}
 if(controls.children.length!==2){const template=document.createElement('template');template.innerHTML=periodBar(false);for(const label of template.content.querySelectorAll('label'))if(!controls.querySelector('#'+label.querySelector('select').id))controls.append(label);}
 bar.append(controls);const hint=document.createElement('span');hint.className='hint';hint.textContent='ใช้ขอบเขตนี้ร่วมกันทุกหน้า';bar.append(hint);app.prepend(bar);
}
// Read status is per open session; no notification, account or report data is written.
const executiveNoticeSeen=new Map();
let executiveNoticeSnapshot;
function paintExecutiveNoticeBadge(){
 const badge=$('#executiveCount');if(!badge||!executiveNoticeSnapshot)return;
 const {scope,signature,total}=executiveNoticeSnapshot;
 badge.textContent=total>99?'99+':String(total);
 badge.hidden=!total||executiveNoticeSeen.get(scope)===signature;
}
function positionExecutiveNotices(){
 const panel=$('#notificationPanel'),bell=$('#notifications');if(!panel||panel.hidden||!bell)return;
 const rect=bell.getBoundingClientRect(),width=document.documentElement.clientWidth;
 const right=Math.max(10,width-rect.right);
 panel.style.setProperty('--pn-notice-top',Math.max(10,Math.round(rect.bottom+7))+'px');
 panel.style.setProperty('--pn-notice-right',Math.round(right)+'px');
 panel.style.setProperty('--pn-notice-anchor',Math.round(Math.max(10,width-right-rect.left-rect.width/2))+'px');
}
window.addEventListener('resize',positionExecutiveNotices,{passive:true});
window.addEventListener('scroll',positionExecutiveNotices,{passive:true,capture:true});
function updateExecutiveNotifications(){
 const rows=activeRows(),expiredList=rows.filter(x=>!complete(x.e)&&expired(x.p)),laggingList=rows.filter(x=>!complete(x.e)&&!expired(x.p)&&x.e.plan>x.e.actual);
 const issuesList=(state.issues||[]).filter(i=>!i['กลุ่มงบ']||i['กลุ่มงบ']===funding),unconfirmedCount=rows.filter(x=>!x.e.confirmed).length;
 const totalCount=expiredList.length+laggingList.length+issuesList.length+(outbox.length?1:0);
 const scope=JSON.stringify([year,funding]);
 const byId=list=>list.map(({p,e})=>[p.id,e.actual,e.plan]).sort();
 executiveNoticeSnapshot={scope,total:totalCount,signature:JSON.stringify([byId(expiredList),byId(laggingList),issuesList,outbox.length])};
 paintExecutiveNoticeBadge();
 const body=$('#notificationBody');if(!body)return;
 const ic=p=>`<svg class="pn-inline-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`,icCloud=ic('<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>'),icLocal=ic('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>'),icWarn=ic('<path d="M10.3 4.8 3.2 18a1.6 1.6 0 0 0 1.4 2.3h14.8a1.6 1.6 0 0 0 1.4-2.3L13.7 4.8a2 2 0 0 0-3.4 0ZM12 9v4m0 3h.01"/>'),icClock=ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),icCheck=ic('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 2h6v4H9zm0 11 2 2 4-4"/>'),icInfo=ic('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 12v4"/>');
 body.innerHTML=`<div class="notice-system"><span class="notice-conn-state">${cloudMode?icCloud+'<span>เชื่อมต่อ Supabase</span>':icLocal+'<span>โหมดบนเครื่อง</span>'}${outbox.length?`<span class="notice-outbox-count">รอส่ง ${outbox.length}</span>`:''}</span><button type="button" class="btn-ghost notice-all-btn" id="notice-open-alerts">ดูศูนย์ตรวจสอบทั้งหมด</button></div>${expiredList.map(({p,e})=>`<button type="button" class="notice-detail" data-notice-contract="${esc(p.id)}"><strong>${icWarn}<span>หมดอายุสัญญา ${esc(p.contract)}</span></strong><small>${esc(p.title)} (หมดอายุ ${fmt(p.end)}, ผลงาน ${Number(e.actual||0).toFixed(2)}%)</small></button>`).join('')}${laggingList.slice(0,8).map(({p,e})=>`<button type="button" class="notice-detail" data-notice-contract="${esc(p.id)}"><strong>${icClock}<span>ต่ำกว่าแผน ${esc(p.contract)}</span></strong><small>${esc(p.title)} (ช้ากว่าแผน ${(Number(e.plan)-Number(e.actual)).toFixed(2)}%)</small></button>`).join('')}${unconfirmedCount?`<button type="button" class="notice-row" id="notice-go-weekly"><div><strong>${icCheck}<span>รอตรวจยืนยันรายสัปดาห์ (${unconfirmedCount} งาน)</span></strong><small>เปิดหน้าอัปเดตรายสัปดาห์เพื่อยืนยันข้อมูล</small></div></button>`:''}${issuesList.slice(0,5).map(i=>`<div class="notice-detail"><strong>${icInfo}<span>${esc(i.project||i['แผ่นงาน']||'ข้อมูลนำเข้า')}</span></strong><small>${esc(i.message||i['ประเด็น']||i.raw||'')}</small></div>`).join('')}${!totalCount&&!unconfirmedCount?'<p class="empty">ไม่มีรายการแจ้งเตือนค้างในขอบเขตนี้</p>':''}`;
 $('#notice-open-alerts')?.addEventListener('click',()=>{closeNotifications();alerts();});
 $('#notice-go-weekly')?.addEventListener('click',()=>{closeNotifications();view='weekly';page=1;render();const heading=$('#crumb');if(heading){heading.tabIndex=-1;heading.focus();}});
 body.querySelectorAll('[data-notice-contract]').forEach(b=>b.onclick=()=>{closeNotifications();projectDialog(b.dataset.noticeContract);if(!$('#modal')?.open)$('#notifications')?.focus({preventScroll:true});});
}
function closeNotifications({restoreFocus=false}={}){
 const panel=$('#notificationPanel'),backdrop=$('#notificationBackdrop'),bell=$('#notifications');
 if(!panel||panel.hidden)return;
 panel.hidden=true;if(backdrop)backdrop.hidden=true;bell?.setAttribute('aria-expanded','false');
 if(restoreFocus)bell?.focus({preventScroll:true});
}
function toggleNotificationPanel(){const p=$('#notificationPanel'),b=$('#notificationBackdrop'),btn=$('#notifications');if(!p)return alerts();const nextOpen=p.hidden;p.hidden=!nextOpen;if(b)b.hidden=!nextOpen;if(btn)btn.setAttribute('aria-expanded',String(nextOpen));if(nextOpen){positionExecutiveNotices();if(executiveNoticeSnapshot){executiveNoticeSeen.set(executiveNoticeSnapshot.scope,executiveNoticeSnapshot.signature);paintExecutiveNoticeBadge();}}}
/** Arrange existing controls in the owner's institutional reference shell.
 * @returns {void} Moves bound DOM nodes only; business state and handlers are preserved.
 */
function compactOperationalLayout(){
 const app=$('#app'),scope=app.querySelector('.global-scope-bar');app.classList.add('highways-ui');if(!scope)return;
 const topbar=$('.topbar'),context=topbar.querySelector('.page-context'),headerScope=$('#institutional-scope'),institutionalHeader=$('.institutional-header'),mobileMenu=$('#mobile-menu');
 if(institutionalHeader&&mobileMenu&&mobileMenu.parentElement!==institutionalHeader)institutionalHeader.insertBefore(mobileMenu,headerScope||null);
 context.replaceChildren();
 const controls=scope.querySelector('.period-control');
 if(headerScope&&controls){headerScope.replaceChildren(controls);controls.prepend(controls.querySelector('#year')?.closest('label'));scope.remove();}
 topbar.querySelector('.pn-week-under-reference')?.remove();
 for(const select of controls?.querySelectorAll('#year,#funding-select')||[]){
  const title=select.id==='year'?'ปีงบประมาณ':'กลุ่มงบ';select.setAttribute('aria-label',title);
  const label=select.closest('label');if(!label)continue;
  const token=document.createElement('span');token.className='pn-scope-label';token.setAttribute('aria-hidden','true');
  const sync=()=>{token.textContent=select.selectedOptions[0]?.textContent.trim()||'';};
  sync();select.addEventListener('change',sync);label.append(token);
 }
 if(view==='weekly'){const week=app.querySelector('#report-select')?.closest('label'),description=$('#page-description');if(week&&description){week.classList.add('pn-week-under-reference');description.after(week);}else if(week)context.append(week);}
 const EXECUTIVE_DESC={dashboard:'สรุปผลการดำเนินงานก่อสร้างและบำรุงรักษาทางหลวง',weekly:'อัปเดตผลงานรายสัปดาห์และตรวจยืนยันความถูกต้อง',projects:'บริหารจัดการสัญญา ก่อสร้างและบำรุงรักษาทางหลวง',p301:'ทะเบียนคุมทรัพย์สินและคำนวณค่าเสื่อมราคา',assetHistory:'ประวัติการซ่อมบำรุงรักษาตามทางหลวงและตอนควบคุม',highways:'ค้นหาสายทาง ตอนควบคุม และแผนที่แนวเส้นทางหลวง (ระยะที่ 1)',reports:'คลังรายงานประจำสัปดาห์และการส่งออกเอกสาร',catalog:'ข้อมูลพื้นฐาน ผู้รับจ้าง บุคลากร รหัสงาน และสายทาง',audit:'ประวัติการนำเข้าและแก้ไขข้อมูลทุกขั้นตอน',quality:'ตรวจสอบความครบถ้วนและความเชื่อมโยงของข้อมูล',settings:'ตั้งค่าธีม หน่วยงาน การเชื่อมต่อและสำรองข้อมูล'};
 const description=$('#page-description');if(description)description.textContent=app.querySelector('.page-description')?.textContent?.trim()||EXECUTIVE_DESC[view]||'';
 const dock=app.querySelector('.operational-dock');
 const primary=topbar.querySelector('.page-primary-actions');
 topbar.dataset.screen=view;context.hidden=!context.children.length;
 const help=$('#header-help');if(help)help.onclick=()=>$('#sidebar-help')?.click();
 const linkAudit=app.querySelector('.page-heading .registry-link');if(linkAudit){const menu=dock?.querySelector('.command-menu-panel');if(menu)menu.append(linkAudit);else if(dock)dock.prepend(linkAudit);else primary?.prepend(linkAudit);}
 const agency=$('#agency-name');if(agency)agency.textContent=state.settings.p301?.division||P301_DEFAULTS.division;
 for(const bar of app.querySelectorAll('.period-bar:not(.global-scope-bar)'))if(!bar.querySelector('input,select,button,details'))bar.remove();
 for(const wrapper of app.querySelectorAll('.period-control,.weekly-period,.week-management,.p301-scope,.registry-control-tools,.weekly-control-tools'))if(!wrapper.querySelector('input,select,button,details')&&!wrapper.textContent.trim())wrapper.remove();
 for(const field of app.querySelectorAll('[name=archiveFunding],[name=archiveYear]'))field.closest('label')?.setAttribute('hidden','');
 for(const bar of app.querySelectorAll('.archive-period:not(.global-scope-bar)'))if(!bar.querySelector('input,button,details'))bar.hidden=true;
 const unconfirmed=app.querySelector('[data-filter-unconfirmed]');if(unconfirmed&&/\(0\)/.test(unconfirmed.textContent))unconfirmed.hidden=true;
 updateExecutiveNotifications();
 mountReferenceLayout({$,view,state,report,weeklyRows:()=>reportRowsMatching(activeRows()),sharedRegistryRows:()=>sharedRegistryRows(registryVisibleRecords())});
 mountPNCompactFilters(app,view);
 if(view==='projects'){mountNativeSmartChoice($('#institutional-scope #year'),'registry-scope-year','ปีงบประมาณ');mountNativeSmartChoice($('#institutional-scope #funding-select'),'registry-scope-funding','กลุ่มงบ');mountNativeSmartChoice(app.querySelector('.registry-density select[data-table-size=registry]'),'registry-row-count','จำนวนแถวต่อหน้า');}if(view==='highways'){mountNativeSmartChoice($('#hw-row-section'),'hw-row-section-choice','ตอนควบคุม');mountNativeSmartChoice($('#hw-row-side'),'hw-row-side-choice','ฝั่งเขตทาง');}scheduleOperationalLayout();
}
let lastNormalizedState,navigatingPopstate=false,routeInitialized=false;

/** @returns {object|null} Snapshot the focused weekly editor before replacing the rendered table. */
function weeklyEditorFocus(){
 const input=document.activeElement;
 if(!input?.matches('#app [data-entry]'))return null;
 return {input,id:input.closest('tr').dataset.id,key:input.dataset.entry,reportId:selected,originalValue:input.dataset.originalValue,
  start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection,editing:input.matches('[data-inline-entry]:not([readonly])')};
}

/**
 * Restore an active inline edit after the paid queue paints its authoritative fallback.
 * @param {object|null} focused Previous editor focus and caret.
 * @returns {void}
 */
function restoreWeeklyEditorFocus(focused){
 if(view!=='weekly'||!focused||focused.reportId!==selected)return;
 const input=$$('#app [data-entry]').find(x=>x.closest('tr').dataset.id===focused.id&&x.dataset.entry===focused.key);
 if(!input)return;
 const r=report(),draftKey=selected+'|'+focused.id+'|'+focused.key;
 if(focused.editing&&!weeklyInlinePaidLocked(r,r.entries?.[focused.id])){
  input.readOnly=false;
  if(focused.originalValue!==undefined)input.dataset.originalValue=focused.originalValue;
  if(editDrafts.has(draftKey)&&input.onchange){
   // An unchanged replacement DOM input may not dispatch the native change on blur.
   const change=input.onchange,blur=input.onblur;let awaitingChange=true;
   input.onchange=event=>{awaitingChange=false;return change.call(input,event);};
   input.onblur=event=>{blur?.call(input,event);queueMicrotask(()=>{
    if(awaitingChange&&input.isConnected&&editDrafts.has(draftKey)&&selected===focused.reportId)input.onchange();
   });};
  }
 }
 input.focus({preventScroll:true});
 if(focused.start!=null&&input.selectionStart!=null)input.setSelectionRange(focused.start,focused.end,focused.direction);
}

function weeklyReviewTotalText(r){const entries=Object.values(r.entries||{}).filter(weeklyReviewEligible);return 'ฉบับร่าง · ยืนยันแล้ว '+entries.filter(e=>e.confirmed).length+' / '+entries.length+' รายการ';}
function getPageContext(){return {sharedContractFilters,sharedFilterSection,sharedRegistryRows,reportRowsMatching,state,year,funding,selected,filter,query,category,budgetFilter,dashboardRoute,dashboardSupervisor,dashboardStage,dashboardCompletion,dashboardPendingQuery,dashboardPendingMode,p301Filter,p301Query,p301StatusLabel,historyPayload,historyLoading,historyError,historyYear,historyFunding,historyRoute,historyControl,historySide,historyZoom,historyShowSegments,historyShowAllKm,historyQuery,historyRows,mergedAssetCatalog,highwayState,uiMode:resolveUiMode(),archiveQuery,importHistoryPage,historyPageData,auditQuery,auditFilter,qualityMode,cloudMode,cloud,outbox,catalogManager,getPage:()=>page,setPage:v=>{page=v;},getArchivePage:()=>archivePage,setArchivePage:v=>{archivePage=v;},getQualityPage:()=>qualityPage,setQualityPage:v=>{qualityPage=v;},header,periodBar,activeRows,latestScopeReport,report,weeklySummary,projectTable,registryVisibleRecords,registrySummary,registryTable,fileOperationsMenu,importResultCard,renderReferenceDashboardTools,renderDashboardVisualPanels,renderReferenceDashboardTable,archiveFilters,themeSettingsCard,field,selectField,miniIcon,missingPaymentDates,weeklyReviewTotalText,advancedFilterMatch,tableSize,weekLabel,archiveDateRange};}
function render(){const currentMenu=$('#app .operational-more');if(currentMenu)operationalMenuState.set($('#app').dataset.screen,currentMenu.open);document.querySelector('.topbar .page-primary-actions')?.remove();const focused=weeklyEditorFocus();activeRowsCache=undefined;if(lastNormalizedState!==state){normalizeState(state);lastNormalizedState=state;}try{localStorage.setItem('pn-weekly-filters',JSON.stringify({year,funding}));}catch{}applyUiTheme();applyBrand();const sidebarConnection=$('#sidebar-connection-state');if(sidebarConnection)sidebarConnection.textContent=(cloudMode?'เชื่อมต่อฐานข้อมูลแล้ว':'ข้อมูลบนอุปกรณ์')+(outbox.length?' (รอส่ง '+outbox.length+' รายการ)':'');if(!state.years.includes(year))year=state.years[0];if(report().id==='EMPTY'||(!report().year&&!reportMatchesScope(state,report(),year,funding))||(report().year&&report().year!==year)||((report().funding||'DOH')!==funding))selected=state.reports.find(r=>reportMatchesScope(state,r,year,funding))?.id;if(view==='dashboard'){const latest=latestScopeReport();if(latest)selected=latest.id;}const r=report();$('#app').dataset.screen=view;if(!navigatingPopstate){syncBrowserRoute(view,{replace:!routeInitialized});routeInitialized=true;}document.title=names[view]+' | '+state.settings.systemName;$('#crumb').textContent=names[view];$('#pending-count').textContent=activeRows().filter(x=>!complete(x.e)).length;if($('#storage-status'))$('#storage-status').textContent='';$('#mode-tag').textContent='';$$('[data-view]').forEach(b=>{const active=b.dataset.view===view;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(focused?.editing){focused.input.onchange=null;focused.input.onblur=null;}PN_PAGES.assetHistoryChoices?.dispose();$('#app').innerHTML=(registrySyncFailure?'<div class="notice" role="alert">'+esc(registrySyncFailure)+'</div>':'')+(storageWarning?'<div class="notice" role="alert">บันทึกสำรองบนอุปกรณ์ไม่ได้ ข้อมูลชั่วคราวอาจหายเมื่อปิดหน้า '+(cloudMode?'ข้อมูลที่ส่งสำเร็จยังอยู่บนฐานข้อมูล':'กรุณาสำรอง JSON ก่อนปิดหน้า')+'</div>':'')+`<button class="sync-status" id="sync-status" type="button" aria-live="polite">สถานะการส่งข้อมูล</button>`+(view==='highways'?highways():view==='weekly'?weekly():view==='projects'?projects():view==='assetHistory'?assetHistory():view==='p301'?p301():view==='reports'?reports():PN_PAGES[view](getPageContext()));$('#sync-status').onclick=outboxDialog;arrangeWeeklyControls();arrangeOperationalControls();mountGlobalScope();bind();bindP301();bindAssetHistory();bindInlineReportNames();bindInlineEntries();bindClearSearches();bindCatalogScroll();arrangeNextControls();mountSelections();mountTablePresentation();mountRegistryColumns();mountOperationalDock();mountAdvancedFilters();compactOperationalLayout();bindHighways();const qualityBadge=$('#quality-alert-count');if(qualityBadge){const count=qualityIssues(state,year,funding).filter(x=>!state.settings.qualityReviews?.[qualityReviewKey(x)]).length;qualityBadge.textContent=count;qualityBadge.hidden=!count;}bindListSearches();restoreEdits();if(view==='weekly'){renderedWeeklyPaidIds=activePaidCarryIds();paintWeeklyPaidCarry();requestAnimationFrame(()=>{void refreshWeeklyPaidCarry({paint:true});});}if(!weeklyColdIntent&&!workCatalogSyncing&&!workCatalogFailure&&state.settings.workCodeCatalog?.version!==DOH_WORK_CATALOG.version)void synchronizeWorkCatalog();restoreWeeklyEditorFocus(focused);}
function confirmAction(title,message,fn,{opener}={}){
 const parent=$('#modal'),danger=title.includes('ลบ'),confirmText=danger?'ยืนยันลบ':'ยืนยัน';
 if(!parent?.open){modal(title,`<p class="sub">${esc(message)}</p><form>${buttons(confirmText,danger?'delete':'confirm')}</form>`,fn);return;}
 const content=parent.querySelector('.dialog-body');
 void (async()=>{
  if(!await askActionConfirmation(parent,{kind:danger?'delete':'action',title,message:'<p>'+esc(message)+'</p>',confirmText,danger,opener}))return;
  if(!parent.open||parent.querySelector('.dialog-body')!==content)return;
  const controls=[...parent.querySelectorAll('button:not(:disabled)')];controls.forEach(b=>{b.disabled=true;});
  try{await fn();if(parent.open&&parent.querySelector('.dialog-body')===content)parent.close();}
  catch(e){toast(e.message,true);}
  finally{controls.forEach(b=>{b.disabled=false;});}
 })();
}
function editWeek(){const r=report();modal('แก้ไขช่วงสัปดาห์รายงาน',`<form><div class="form-grid">${field('วันเริ่มรอบ (อังคาร)','start',r.start,'date','required')}${field('วันสิ้นสุด (จันทร์)','end',r.end,'date','required')}</div><p class="hint">แก้ได้เฉพาะฉบับร่างล่าสุด เปอร์เซ็นต์สะสมคงเดิมและตรวจยืนยันใหม่</p>${buttons('บันทึกช่วงวันที่')}</form>`,f=>mutate('แก้ไขสัปดาห์รายงาน',s=>changeDraftWeek(s,r.id,{start:f.get('start'),end:f.get('end')})));$('#modal [name=start]').oninput=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))$('#modal [name=end]').value=addDays(e.target.value,6);};}
function cancelWeek(){const r=report();if(r.locked)return toast('ยกเลิกได้เฉพาะฉบับร่าง รายงานที่ปิดแล้วเก็บประวัติไว้',true);confirmAction('ยืนยันยกเลิกสัปดาห์รายงาน','ลบฉบับร่างนี้และผลงานที่กรอกในสัปดาห์นี้ รายงานเดิมอื่นๆคงอยู่',async()=>{await mutate('ยกเลิกสัปดาห์รายงาน',s=>{if(s.reports.some(x=>x.id!==r.id&&x.end&&x.end>r.end&&x.year===r.year&&(x.funding||'DOH')===funding))throw Error('มีสัปดาห์ถัดไปแล้ว ยกเลิกได้เฉพาะฉบับร่างล่าสุด');s.reports=s.reports.filter(x=>x.id!==r.id);if(!s.reports.length)s.reports.push(clone(BOOTSTRAP.reports[0]));});selected=state.reports.find(x=>x.end)?.id;render();});}
function newReport(){const last=state.reports.filter(r=>r.end&&reportMatchesScope(state,r,year,funding)).sort((a,b)=>b.end.localeCompare(a.end))[0];const range=last?{start:addDays(last.start,7),end:addDays(last.end,7)}:rangeFor(today());modal('สร้างสัปดาห์รายงาน',`<p class="sub">ระบบดึงข้อมูลล่าสุดที่เกิดก่อนสัปดาห์นี้ให้ทุกสัญญาในปี ${year}</p><form><div class="form-grid">${field('วันเริ่มรอบ (อังคาร)','start',range.start,'date','required')}${field('วันสิ้นสุด / วันอ้างอิง (จันทร์)','end',range.end,'date','required')}</div><p class="hint">ผลงานรายสัปดาห์เริ่มที่ 0 และรอยืนยันทุกแถว</p>${buttons('สร้างและเปิดสัปดาห์รายงาน')}</form>`,async f=>{if(cloudMode&&last&&f.get('start')<=last.end)state=await cloud.loadFullCloud();let id;await mutate('สร้างสัปดาห์รายงาน',s=>{const r=createReport(s,{start:f.get('start'),end:f.get('end'),reference:f.get('end')},year,funding);id=r.id;s.reports.unshift(r);},undefined,()=>{selected=id;view='weekly';filter='all';page=1;});});$('#modal [name=start]').oninput=e=>{if(/^\d{4}-\d{2}-\d{2}$/.test(e.target.value))$('#modal [name=end]').value=addDays(e.target.value,6);};}
function projectDialog(id){const r=findRegistryRecord(id);if(r)registryEditDialog(r.id);}
async function weeklyFormDialog(){if(scopePending)await scopePending.promise;const latest=state.reports.filter(x=>reportMatchesScope(state,x,year,funding)&&x.start&&x.end).sort((a,b)=>b.end.localeCompare(a.end))[0];if(!latest)throw Error('ยังไม่มีสัปดาห์รายงาน กรุณาสร้างสัปดาห์ก่อน');await ensureScope(latest.id);await document.fonts.load('18px "TH SarabunPSK"');reportLayoutEditor(clone(state.reports.find(x=>x.id===latest.id)),{formSettings:true});}
function reportLayoutEditor(initial,{formSettings=false}={}){let r=clone(initial);
 const group=r.funding||funding,key=reportLayoutKey(group),source={...state,activeFunding:group};
 const defaults=reportLayout({...source,settings:{...state.settings,[key]:null}},r,year).pixels.map(Math.ceil),suggested=fittedReportWidths(source,r,year);
 let useDefault=!reportLayout(source,r,year).custom,values=reportLayout(source,r,year).pixels.map(Math.ceil),format='pdf',generation=0,urls=[],imageBlobs=[],previewState=null,saving=false,baseline='';
 let draftTitle=state.settings.reportForms?.[group]?.title||state.settings.reportTitles[group],previewTimer;const fingerprint=()=>JSON.stringify([useDefault?null:values,formSettings?draftTitle:null]);
 baseline=fingerprint();
 const cleanup=()=>{urls.forEach(u=>URL.revokeObjectURL(u));urls=[];};
 const widthFields=reportColumnLabels.map((label,i)=>'<label class="layout-width-field"><span>'+esc(label)+'</span><input type="number" name="width'+i+'" data-layout-width="'+i+'" aria-describedby="layout-width-help" min="40" max="3000" step="1" required value="'+values[i]+'"></label>').join('');
 modal(formSettings?'ตั้งค่าแบบฟอร์ม รายงานประจำสัปดาห์':'ปรับรูปแบบตารางรายงาน',
 '<div class="layout-intro"><strong>'+esc(fundingName(state,group))+'</strong><span>'+esc(fmt(r.start))+' – '+esc(fmt(r.end))+' · '+Object.keys(r.entries).length+' สัญญา</span></div>'+
 '<p class="sub">กำหนดความกว้างแยกตามกลุ่มงบ ใช้ร่วมกันในตัวอย่างรายงาน Excel, PDF และรูปภาพ รวมรายงานย้อนหลัง โดยไม่เปลี่ยนข้อมูลสัญญา</p>'+
 '<form id="report-layout-form" novalidate><div class="layout-workspace"><section class="layout-controls" aria-label="ความกว้างคอลัมน์"><div class="layout-tools">'+renderModalAction('tools',{id:'layout-fit',label:'ปรับให้พอดีข้อความ'})+''+renderModalAction('retry',{id:'layout-default',label:'คืนค่าเริ่มต้น'})+'</div><p class="hint">ความกว้าง (พิกเซล) · 40–3,000 ต่อช่อง<br>ปรับพอดีข้อความอ้างอิงข้อมูลในรายงานนี้</p>'+(formSettings?field('ชื่อรายงาน','reportFormTitle',draftTitle,'text','required maxlength="300"')+selectField('สัปดาห์รายงาน','reportFormWeek',state.reports.filter(x=>reportMatchesScope(state,x,year,group)&&x.end).sort((a,b)=>b.end.localeCompare(a.end)).map(x=>({value:x.id,label:weekLabel(x)+' · '+archiveDateRange(x.start,x.end)})),r.id):'')+widthFields+
 '<p class="hint" id="layout-width-help">ช่องที่แคบกว่าข้อความอาจขึ้นบรรทัดใหม่ ใช้ “ปรับให้พอดีข้อความ” เพื่อแสดงข้อมูลเต็มบรรทัด</p></section>'+
 '<section class="layout-output" aria-label="ตัวอย่างไฟล์"><div class="layout-output-tools"><label class="field">ประเภทตัวอย่าง<select id="layout-format"><option value="pdf">PDF / พิมพ์</option><option value="image">รูปภาพ JPG</option><option value="excel">Excel</option></select></label>'+renderModalAction('preview',{id:'layout-preview',label:'แสดงตัวอย่าง'})+''+renderModalAction('export',{id:'layout-download',label:'ทดสอบพิมพ์ / PDF',disabled:true})+'</div><p id="layout-status" role="status" aria-live="polite"></p><p class="hint" id="layout-format-hint"></p><div id="layout-preview-area" class="layout-preview-area"></div></section></div>'+
 '<p class="form-error" role="alert" id="layout-error"></p><div class="layout-save-bar"><span id="layout-save-status" role="status">ยังไม่มีการเปลี่ยนแปลง</span>'+renderModalAction('previous',{id:'layout-back',label:'กลับไปดูรายงาน'})+''+renderModalAction('save',{id:'layout-save',label:'บันทึกและใช้รูปแบบ',type:'submit'})+'</div><div id="layout-leave" class="notice" hidden>มีรูปแบบที่ยังไม่ได้บันทึก<div class="actions">'+renderModalAction('edit',{id:'layout-stay',label:'ปรับต่อ'})+''+renderModalAction('close',{id:'layout-discard',label:'ออกโดยไม่บันทึก'})+'</div></div></form>');
 $('#modal').style.width='1440px';
 const form=$('#report-layout-form'),area=$('#layout-preview-area'),status=$('#layout-status'),error=$('#layout-error'),action=$('#layout-download');
 const active=()=>form.isConnected;
 const draft=()=>({...source,settings:{...source.settings,reportForms:{...source.settings.reportForms,[group]:{...source.settings.reportForms?.[group],title:draftTitle}},[key]:useDefault?null:{pixels:validateReportWidths([...values])}}});
 const read=()=>{values=[...form.querySelectorAll('[data-layout-width]')].map(el=>el.value.trim()===''?NaN:Number(el.value));validateReportWidths(values);return values;};
 const feedback=()=>{const dirty=fingerprint()!==baseline;$('#layout-save-status').textContent=dirty?'ยังไม่ได้บันทึกรูปแบบ':'รูปแบบตรงกับที่ใช้งานอยู่';$('#layout-save').disabled=!dirty||saving;$('#layout-leave').hidden=true;};
 const changed=()=>{generation++;previewState=null;action.disabled=true;imageBlobs=[];area.replaceChildren();cleanup();status.textContent='ปรับค่าแล้ว กด “แสดงตัวอย่าง” เพื่อตรวจรูปแบบล่าสุด';error.textContent='';feedback();};
 const setValues=next=>{values=next;form.querySelectorAll('[data-layout-width]').forEach((el,i)=>{el.value=values[i];el.removeAttribute('aria-invalid');});changed();};
 form.querySelectorAll('[data-layout-width]').forEach(el=>el.oninput=()=>{useDefault=false;el.removeAttribute('aria-invalid');values[+el.dataset.layoutWidth]=el.value.trim()===''?NaN:Number(el.value);changed();});
 $('#layout-fit').onclick=()=>{useDefault=false;setValues([...suggested]);};
 $('#layout-default').onclick=()=>{useDefault=true;setValues([...defaults]);};
 const showPreview=async()=>{
  const token=++generation;previewState=null;action.disabled=true;error.textContent='';status.textContent='กำลังสร้างตัวอย่าง…';area.setAttribute('aria-busy','true');
  const button=$('#layout-preview');button.disabled=true;cleanup();area.replaceChildren();
  try{
   read();const copy=draft(),layout=reportLayout(copy,r,year),narrow=values.filter((w,i)=>w+1<suggested[i]).length;
   if(format==='image'){
    const blobs=await exportImages(copy,r,year,{collect:true});if(!active()||token!==generation)return;imageBlobs=blobs;
    blobs.forEach((blob,i)=>{const url=URL.createObjectURL(blob);urls.push(url);const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');img.src=url;img.alt='ตัวอย่างภาพรายงาน หน้า '+(i+1);caption.textContent='หน้า '+(i+1)+' / '+blobs.length;figure.append(img,caption);area.append(figure);});
   }else if(format==='pdf'){
    const frame=document.createElement('iframe');frame.title='ตัวอย่างหน้าพิมพ์รายงาน';frame.className='layout-print-frame';
    let printRules='';for(const sheet of document.styleSheets){try{for(const rule of sheet.cssRules)if(rule.type===CSSRule.MEDIA_RULE&&rule.conditionText==='print')printRules+=[...rule.cssRules].map(x=>x.cssText).join('\n');}catch{/* Only application styles participate. */}}
    const cssURL=releasePrintStylesheet(appBaseHref(),import.meta.url,PN_OFFLINE_DIGESTS['styles.css']);
    const loaded=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('โหลดตัวอย่างพิมพ์ไม่สำเร็จ กรุณาลองใหม่')),15000);frame.onload=async()=>{try{await frame.contentDocument.fonts.load('18px "TH SarabunPSK"');await frame.contentDocument.fonts.ready;clearTimeout(timeout);resolve();}catch(e){clearTimeout(timeout);reject(e);}};});
    frame.srcdoc='<!doctype html><html lang="th"><head><meta charset="utf-8"><title>'+esc(weeklyExportStem(r))+'</title><link rel="stylesheet" href="'+esc(cssURL)+'"><style>'+printRules+' body{margin:0!important;display:block!important;min-width:0!important}.print-report{box-sizing:border-box;width:1122px;min-height:794px;padding:38px;background:white}@media print{.print-report{width:100%;min-height:0;padding:0}}</style></head><body><div class="print-report">'+reportHTML(copy,r,year,{includeDraftMark:false})+'</div></body></html>';
    area.append(frame);await loaded;
   }else area.innerHTML='<div class="report-preview">'+reportHTML(copy,r,year)+'</div>';
   if(!active()||token!==generation)return;
   previewState=copy;status.textContent='ตัวอย่างล่าสุด · ความกว้างรวม '+Math.ceil(layout.total).toLocaleString('th-TH')+' พิกเซล'+(narrow?' · '+narrow+' ช่องอาจขึ้นบรรทัดใหม่':' · ความกว้างรองรับข้อมูลทุกช่องในรายงานนี้');action.disabled=false;
  }catch(e){if(active()&&token===generation){error.textContent=e.message;status.textContent='สร้างตัวอย่างไม่สำเร็จ';}}
  finally{if(active()){button.disabled=false;area.removeAttribute('aria-busy');}}
 };
 const setFormat=()=>{format=$('#layout-format').value;changed();setModalActionLabel(action,{pdf:'ทดสอบพิมพ์ / PDF',image:'ดาวน์โหลดภาพ JPG',excel:'ดาวน์โหลด Excel ทดสอบ'}[format]);$('#layout-format-hint').textContent={pdf:'ตัวอย่างกระดาษ A4 แนวนอน เลื่อนดูด้านข้างได้ · ตรวจการแบ่งหน้าจริงที่ “ทดสอบพิมพ์ / PDF” แล้วเลือกบันทึกเป็น PDF ได้',image:'ภาพตัวอย่างสร้างจากไฟล์ JPG จริง ดาวน์โหลดได้ทุกหน้า',excel:'ตัวอย่างสัดส่วนตาราง Excel · ตรวจรูปแบบจริงด้วยไฟล์ทดสอบ เนื่องจากฟอนต์และการพิมพ์ขึ้นกับโปรแกรมที่เปิด'}[format];void showPreview();};
 $('#layout-format').onchange=setFormat;$('#layout-preview').onclick=()=>void showPreview();
 action.onclick=async()=>{
  if(!previewState)return;action.disabled=true;
  try{if(format==='pdf'){const frame=area.querySelector('iframe');frame.contentWindow.focus();frame.contentWindow.print();}
   else if(format==='image'){imageBlobs.forEach((blob,i)=>download(blob,weeklyImageFilename(r,i+1,imageBlobs.length),'image/jpeg',{timestamp:false}));status.textContent='ดาวน์โหลดภาพ '+imageBlobs.length+' หน้า · หากไม่ครบ ให้เบราว์เซอร์อนุญาตการดาวน์โหลดหลายไฟล์';}
   else download(xlsxBlob(previewState,r,year),'ตัวอย่างรายงาน-'+group+'-'+r.end+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }catch(e){error.textContent=e.message;}finally{if(active())action.disabled=!previewState;}
 };
 const leave=()=>{generation++;cleanup();$('#modal').close();if(!formSettings)void preview();else render();};
 const requestLeave=()=>{if(saving)return;if(fingerprint()!==baseline){$('#layout-leave').hidden=false;$('#layout-stay').focus();}else leave();};
 $('#layout-back').onclick=requestLeave;$('#modal [data-close]').onclick=requestLeave;
 $('#layout-stay').onclick=()=>{$('#layout-leave').hidden=true;$('#layout-back').focus();};$('#layout-discard').onclick=leave;
 $('#modal').addEventListener('close',()=>{generation++;cleanup();},{once:true});
 form.onsubmit=async event=>{
  event.preventDefault();if(saving)return;error.textContent='';
  try{read();}catch(e){error.textContent=e.message;const invalid=[...form.querySelectorAll('[data-layout-width]')].find(el=>!el.value.trim()||!Number.isFinite(+el.value)||+el.value<40||+el.value>3000);if(invalid){invalid.setAttribute('aria-invalid','true');invalid.focus();}return;}
  const preset=useDefault?null:{pixels:[...values]},before=clone(state.settings[key]||null);saving=true;
  await commitCSVForm($('#layout-save'),async()=>{
   await mutate('ปรับความกว้างรายงาน '+fundingName(state,group),s=>{if(canonicalData(s.settings[key]||null)!==canonicalData(before))throw Error('รูปแบบถูกเปลี่ยนแล้ว กรุณาเปิดหน้าปรับรูปแบบใหม่');s.settings[key]=preset;if(formSettings){if(!draftTitle.trim())throw Error('กรุณากรอกชื่อรายงาน');s.settings.reportForms={...s.settings.reportForms,[group]:{...s.settings.reportForms?.[group],title:draftTitle.trim()}};s.settings.reportTitles={...s.settings.reportTitles,[group]:draftTitle.trim()};}});
   if(active()){baseline=fingerprint();$('#layout-save-status').textContent=outbox.some(j=>j.kind!=='activity')?'บันทึกบนเครื่องแล้ว — รอส่งฐานข้อมูล':'บันทึกและใช้รูปแบบแล้ว';}
  });
  saving=false;if(active())$('#layout-save').disabled=fingerprint()===baseline;
 };
 if(formSettings){const title=$('#report-layout-form [name=reportFormTitle]'),week=$('#report-layout-form [name=reportFormWeek]');title.oninput=e=>{draftTitle=e.target.value;changed();clearTimeout(previewTimer);if(!e.isComposing)previewTimer=setTimeout(()=>void showPreview(),180);};title.addEventListener('compositionend',()=>{draftTitle=title.value;clearTimeout(previewTimer);previewTimer=setTimeout(()=>void showPreview(),180);});week.onchange=()=>withButtonLock(week,async()=>{await ensureScope(week.value);r=clone(state.reports.find(x=>x.id===week.value));await showPreview();},e=>{error.textContent=e.message;});}
 feedback();setFormat();
}

let archivePreviewRequest=0;
/** Read the exact archived week and reuse the official preview without backfilling it. */
async function previewArchiveReport(id){
 const archiveReport=state.reports.find(r=>r.id===id&&reportMatchesScope(state,r,year,funding));
 if(!archiveReport)throw Error('ไม่พบรายงานในปีและกลุ่มงบที่เลือก กรุณาโหลดล่าสุด');
 const request=++archivePreviewRequest,archiveYear=year,archiveFunding=funding;
 await ensureScope(id,{syncReport:false});
 if(request!==archivePreviewRequest||view!=='reports'||year!==archiveYear||funding!==archiveFunding)return;
 const loaded=state.reports.find(r=>r.id===id&&!r._unloaded);
 if(!loaded)throw Error('ยังโหลดรายงานฉบับนี้ไม่ครบ กรุณาลองใหม่');
 await preview(false,{archiveSnapshot:loaded});
 const dialog=$('#modal');
 if(dialog.open&&dialog.querySelector('.report-preview--document')){
  dialog.addEventListener('close',()=>{
   if(view!=='reports'||archiveYear!==year||archiveFunding!==funding)return;
   const opener=$$('[data-preview-archive-report]').find(button=>button.dataset.previewArchiveReport===id&&button.getClientRects().length&&!button.disabled);
   opener?.focus({preventScroll:true});
  },{once:true});
 }
}
/** Open the official report preview; weekly selection applies only outside the archive. */
async function preview(editLayout=false,{archiveSnapshot=null}={}){
 if(!archiveSnapshot){if(scopePending)await scopePending.promise;activeRowsCache=undefined;await synchronizeReport();if(report().id!=='EMPTY'&&reportLinkAudit(state,report(),year,funding).missing.length){render();return toast('ยังเชื่อมโยงสัญญาไม่ครบ กรุณากดไอคอนลิงก์เพื่อตรวจสอบก่อนออกรายงาน',true);}}
 const r=archiveSnapshot?clone(archiveSnapshot):selectedReport();if(!Object.keys(r.entries).length)return toast('กรุณาเลือกรายการที่จะส่งออก',true);if((r.funding||'DOH')!==funding||(r.year&&r.year!==year))return toast('ยังไม่มีรายงานสำหรับกลุ่มงบและปีที่เลือก',true);if(!r.start||!r.end||!r.reference)return toast('รายงานต้นฉบับนี้ยังไม่มีช่วงวันที่ที่ตรวจสอบแล้ว กรุณาสร้างสัปดาห์ใหม่',true);await document.fonts.load('18px "TH SarabunPSK"');if(editLayout===true)return reportLayoutEditor(r);modal('ตัวอย่างรายงานผู้บริหาร',`<div class="actions" style="margin-bottom:15px">${archiveSnapshot?'':renderModalAction('edit',{id:'edit-report-layout',label:'ปรับรูปแบบตาราง'})}${renderModalAction('print',{id:'print-report',label:'PDF / พิมพ์',variant:'primary'})}${renderModalAction('export',{id:'xlsx-report',label:'Excel .xlsx'})}${renderModalAction('export',{id:'jpg-report',label:'รูปภาพ JPG'})}</div>${!r.locked?'<div class="notice">ฉบับร่าง — ยังไม่ปิดรายงาน โปรดตรวจสอบก่อนนำเสนอ</div>':''}<div class="report-scope-note" role="status">${Object.keys(r.entries).length} สัญญา (${!archiveSnapshot&&tableModel('weekly:'+selected).active?'ตามรายการที่เลือก':'ทั้งรายงาน'})</div><p id="report-preview-pan-hint" class="hint report-preview-pan-hint">เลื่อนซ้าย–ขวาเพื่ออ่านตารางเต็ม</p><div class="report-preview report-preview--document" role="region" tabindex="0" aria-label="ตารางรายงาน" aria-describedby="report-preview-pan-hint">${reportHTML({...state,activeFunding:funding},r,year)}</div>`);$('#modal').style.width='1150px';$('#edit-report-layout')?.addEventListener('click',()=>reportLayoutEditor(r));$('#amend-preview')?.addEventListener('click',()=>{$('#modal').close();amendDialog();});$('#print-report').onclick=()=>{void logActivity('เปิดพิมพ์รายงาน PDF',[],{reportId:r.id,count:Object.keys(r.entries).length});let el=$('.print-report');if(!el){el=document.createElement('div');el.className='print-report';document.body.append(el);}el.innerHTML=reportHTML({...state,activeFunding:funding},r,year,{includeDraftMark:false});$('#modal').close();printWeeklyReport(window,r);};$('#jpg-report').onclick=async()=>{void logActivity('ส่งออกรายงานรูปภาพ',[],{reportId:r.id,count:Object.keys(r.entries).length});try{const n=await exportImages({...state,activeFunding:funding},r,year);toast('สร้างภาพแล้ว '+n+' หน้า หากดาวน์โหลดไม่ครบให้อนุญาตการดาวน์โหลดหลายไฟล์');}catch(e){toast(e.message,true);}};$('#xlsx-report').onclick=()=>{void logActivity('ส่งออกรายงาน Excel',[],{reportId:r.id,count:Object.keys(r.entries).length});download(xlsxBlob({...state,activeFunding:funding},r,year),'PN-weekly-'+year+'-'+funding+'-'+r.end+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');};}
function alerts(){const rows=activeRows();modal('รายการที่ควรตรวจสอบ',`<div class="notice">อายุสัญญาเทียบวันปัจจุบัน ${fmt(today())} ส่วนจำนวนวันดำเนินการเทียบจันทร์ท้ายสัปดาห์รายงาน</div>${rows.filter(x=>!complete(x.e)&&(expired(x.p)||x.e.plan>x.e.actual)).map(({p,e})=>`<div class="audit-item"><div><b>${esc(p.contract)} · ${esc(p.title)}</b><div class="sub">${expired(p)?'หมดอายุสัญญา '+fmt(p.end):''} · ผลงานต่ำกว่าแผน ${(e.plan-e.actual).toFixed(2)}%</div></div>${renderModalAction('detail',{hook:'data-alert-edit',value:p.id,label:'ดูสัญญา'})}</div>`).join('')||'<div class="empty">ไม่พบรายการที่ต้องติดตาม</div>'}<h3 style="margin-top:20px">ข้อมูลนำเข้าที่ต้องทบทวน</h3>${(state.issues||[]).filter(i=>!i['กลุ่มงบ']||i['กลุ่มงบ']===funding).map(i=>`<div class="audit-item"><div><b>${esc(i.project||[i['กลุ่มงบ']?fundingName(state,i['กลุ่มงบ']):'',i['แผ่นงาน'],i['แถว']?'แถว '+i['แถว']:''].filter(Boolean).join(' · '))}</b><div class="sub">${esc(i.message||i['ประเด็น']||'')}<br>${esc(i.raw||i['รายละเอียด']||'')}</div></div></div>`).join('')}<p class="sub">หัวรายงานเดิมระบุ พรบ.69 แต่เลขสัญญาเป็นปี 2568 • อ่านช่วงวันที่ได้ 56 จาก 57 รายงาน ส่วนรอบที่ 46 ต้องตรวจหัววันที่ในต้นฉบับ • หนังสือขยายสัญญาที่นำเข้ายังไม่มีเลขอ้างอิง</p>`);$$('[data-alert-edit]').forEach(b=>b.onclick=()=>{$('#modal').close();projectDialog(b.dataset.alertEdit);});}
const actions={'export-personnel-xlsx':async()=>{const records=requiredRegistryExport();if(records)download(await registryWorkbook(state,records,'personnel',year),'บุคลากรตามสัญญา-ก4.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},'personnel-template':()=>download(personnelExportXLSX(state,[]),'แม่แบบบุคลากร-ก4.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),'export-import-history':async()=>{const history=cloudMode?await cloud.loadHistoryCloud():{importHistory:state.importHistory||[]};download(importHistoryCSV(history.importHistory),'ประวัติการดำเนินการ.csv','text/csv;charset=utf-8');},'export-registry-xlsx':async()=>{const records=requiredRegistryExport();download(await registryWorkbook(state,records,'system',year),`ทะเบียนสัญญา-${funding}-${year}.xlsx`,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');void logActivity('ส่งออกทะเบียน Excel',[],{count:records.length,funding,year});},'registry-template':()=>download(registryXLSX([]),'แม่แบบทะเบียนสัญญา.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),'convert-g3':()=>registryImportDialog(true),'convert-emergency':()=>registryImportDialog('emergency'),'import-registry-csv':()=>registryImportDialog(false),'import-personnel':()=>personnelImportDialog(),'export-registry-csv':()=>download(registryCSV(registrySystemRows(state,requiredRegistryExport()),registrySystemColumns),`ทะเบียนสัญญา-${funding}-${year}.csv`,'text/csv;charset=utf-8'),'amend-report':()=>amendDialog(),'confirm-unchanged':()=>confirmAction('ยืนยันรายการที่ไม่เปลี่ยนแปลง','ยืนยันเฉพาะรายการที่แผน ผลงานสะสม หมายเหตุ และสถานะเบิกจ่ายตรงกับสัปดาห์ก่อน และผลงานรายสัปดาห์เป็น 0 กรุณาทบทวนก่อนยืนยัน',async()=>{const requested=selected;if(view!=='weekly'||selected!==requested)throw Error('รายงานเปลี่ยนไป กรุณาเลือกใหม่');const rev=state.revision;return mutate('ยืนยันผลงานที่ไม่เปลี่ยนแปลง',s=>{const r=s.reports.find(r=>r.id===selected);if(!r||r.locked||s.revision!==rev)throw Error('รายงานถูกปิดแล้ว');let count=0;for(const [id,e]of Object.entries(r.entries)){const prev=previousEntry(r,id);if(weeklyReviewEligible(e)&&prev&&e.weekly===0&&['plan','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'].every(k=>e[k]===prev[k])){validateEntry(e,prev);e.confirmed=true;count++;}}if(!count)throw Error('ไม่มีรายการที่ตรงกับสัปดาห์ก่อนทุกช่อง');});}),'new-report':newReport,'edit-week':editWeek,'cancel-week':cancelWeek,'new-project':()=>registryEditDialog(),preview,alerts,backup:async()=>{if(!cloudMode&&(state.reports.some(r=>r._unloaded)||state.importHistoryDeferred))throw Error('ข้อมูลบนอุปกรณ์ยังไม่มีประวัตินำเข้า กรุณาเชื่อมต่อฐานข้อมูลก่อนสำรองข้อมูลครบชุด');if((state.loadedScope||state.importHistoryDeferred)&&(!cloudMode||outbox.some(j=>j.kind!=='activity')))throw Error('สำรองทั้งระบบต้องเชื่อมต่อฐานข้อมูลและส่งงานค้างให้ครบก่อน ใช้ส่งออกรายงานที่เลือกสำหรับข้อมูลที่เปิดไว้บนเครื่องได้');const data=cloudMode&&!outbox.some(j=>j.kind!=='activity')?await cloud.loadFullCloud():state.importHistoryDeferred?{...state,importHistory:(await readStore())?.importHistory||[]}:state;void logActivity('ส่งออกสำรอง JSON');download(JSON.stringify(fileDates(data),null,2),'สำรองฐานข้อมูล PN Weekly.json','application/json');},restore:()=>{const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{try{const file=i.files[0];if(!file)return;if(file.size>30000000)throw Error('ไฟล์ JSON ต้องไม่เกิน30MB');const incoming=fileDates(JSON.parse(await file.text()),true);if(incoming.format==='PN-OFFLINE-RECOVERY-V1')throw Error('ไฟล์นี้เป็นคิวออฟไลน์ ให้ใช้เมนูสถานะการส่งข้อมูล > กู้คิวจากไฟล์');delete incoming.sourceArchive;validateBackup(incoming);const summary=summarizeWorkspaceImport(incoming),fundings=[...new Set(summary.map(x=>x.funding))],hasDupWeeks=summary.some(x=>x.duplicateWeeksCount>0);modal('นำเข้าทับข้อมูลจาก JSON',`<form><p class="sub">ตรวจพบข้อมูลแยกตามกลุ่มงบ ปีงบประมาณ และช่วงสัปดาห์ที่รายงานในไฟล์ <strong>${esc(file.name)}</strong> ดังนี้ (แทนชุดข้อมูลในกลุ่มงบและปีที่นำเข้า รวมรายงานที่ปิดแล้ว รายการที่ไม่มีในไฟล์จะออกจากชุดปัจจุบัน โดยเก็บค่าเดิมและข้อมูลที่เอาออกไว้ในประวัติ)</p><div class="table-scroll" style="margin:12px 0"><table><thead><tr><th>กลุ่มงบ</th><th>ปีงบประมาณ</th><th>สัญญา</th><th>สัปดาห์รายงาน</th><th>ช่วงสัปดาห์ที่รายงาน</th></tr></thead><tbody>${summary.map(g=>`<tr><td><strong>${esc(fundingName(state,g.funding))}</strong></td><td>${g.year}</td><td>${g.contractsCount} สัญญา</td><td>${g.reportsCount} รอบ${g.duplicateWeeksCount?` <span class="sub">(${g.uniqueWeeksCount} ช่วงวันที่)</span>`:''}</td><td>${g.minStart&&g.maxEnd?`${fmt(g.minStart)} – ${fmt(g.maxEnd)}`:'ตามต้นฉบับ'}</td></tr>`).join('')}</tbody></table></div><div class="form-grid">${selectField('กลุ่มงบที่ต้องการนำเข้า','targetFunding',[{value:'all',label:'ทุกกลุ่มงบตามข้อมูลในไฟล์อัตโนมัติ ('+fundings.map(f=>fundingName(state,f)).join(' + ')+')'},...fundings.map(f=>({value:f,label:'เฉพาะ'+fundingName(state,f)+' ('+f+')'}))],fundings.length>1?'all':(fundings[0]||'all'))}${selectField('การสร้างและอ้างอิงสัปดาห์รายงาน','mergeMode',[{value:'keep',label:'สร้างสัปดาห์ตามรอบรายงานและช่วงวันที่ในไฟล์ครบทุกรอบ ('+summary.reduce((n,x)=>n+x.reportsCount,0)+' รอบ)'},{value:'merge',label:'อ้างอิงตามช่วงสัปดาห์ที่รายงาน 1 ต่อ 1 ('+summary.reduce((n,x)=>n+x.uniqueWeeksCount,0)+' ช่วงสัปดาห์ · ยุบรอบที่ช่วงวันที่ซ้ำกันให้ใช้รอบล่าสุด)'}],hasDupWeeks?'keep':'keep')}</div>${buttons('ยืนยัน')}</form>`,async f=>{const tf=f?.get('targetFunding')||'all',mergeByDateRange=f?.get('mergeMode')==='merge',fromSettings=view==='settings';await mutate('นำเข้าทับ JSON '+file.name,s=>Object.assign(s,prepareWorkspaceImport(state,incoming,{targetFunding:tf,mergeByDateRange})),{fileName:file.name,format:'JSON'});const importedYears=[...new Set(summary.filter(g=>tf==='all'||g.funding===tf).map(g=>g.year))];if(importedYears.length&&!importedYears.includes(year))year=importedYears[0];if(tf!=='all')funding=tf;else if(fundings.length&&!fundings.includes(funding))funding=fundings[0];const matchingReports=state.reports.filter(r=>r.id!=='EMPTY'&&(r.funding||'DOH')===funding&&r.year===year).sort((a,b)=>(b.end||'').localeCompare(a.end||''));selected=matchingReports[0]?.id||state.reports[0]?.id;if(fromSettings)view='audit';render();});}catch(e){toast(e.message,true);}};i.click();},carry:()=>confirmAction('ดึงข้อมูลสัปดาห์ก่อน','ค่าฉบับร่างที่กรอกไว้จะถูกแทนที่ และต้องตรวจยืนยันใหม่ทุกแถว',()=>mutate('ดึงข้อมูลจากสัปดาห์ก่อน',s=>{const r=s.reports.find(x=>x.id===selected);if(r.locked)throw Error('รายงานถูกปิดแล้ว');for(const id of Object.keys(r.entries)){const prev=previousEntry(r,id);r.entries[id]={...clone(prev||entryFor({entries:{}},id)),paymentDate:prev?.paymentDate||parsePaymentDate(prev?.note),weekly:0,confirmed:false};}})),lock:()=>weeklyArchiveDialog(),'new-year':()=>modal('เพิ่มปีงบประมาณ',`<form>${field('ปี พ.ศ.','year',Math.max(...state.years)+1,'number','required min="2500" max="2700" step="1"')}${buttons('เพิ่มปี')}</form>`,f=>mutate('เพิ่มปีงบประมาณ',s=>{const y=+f.get('year');if(s.years.includes(y))throw Error('มีปีงบประมาณนี้แล้ว');s.years.push(y);s.years.sort();})),'refresh-cloud':async()=>{await mutationTail;const data=await loadWorkspace();if(data){validateLoadedWorkspace(data);normalizeState(data);state=data;cloudMode=true;connectionError='';historyCache.clear();historyPayload=null;selected=state.loadedScope?.reportId||state.reports[0].id;await cacheWorkspace(state);render();toast('โหลดข้อมูลล่าสุดแล้ว');}},disconnect:async()=>{cloud.disconnect();cloudMode=false;render();toast('เปลี่ยนเป็นโหมดบนอุปกรณ์แล้ว');}};

// Bind the newly rendered scope controls before relocating them to the header.
function bind(){bindSettings();const paidToggle=$('[data-paid-saved-show-all]');if(paidToggle)paidToggle.onclick=()=>{weeklyPaidShowAllReport=weeklyPaidShowAllReport===selected?undefined:selected;filterUnconfirmed=false;page=1;render();};$$('[data-pending-page]').forEach(button=>button.onclick=()=>{dashboardPendingPage=+button.dataset.pendingPage;render();});$$('[data-filter-unconfirmed]').forEach(b=>b.onclick=()=>{filterUnconfirmed=!filterUnconfirmed;if(view==='weekly'&&filterUnconfirmed&&dashboardStage==='paid')setSharedContractStage('all');page=1;render();});$$('[data-audit-filter]').forEach(b=>b.onclick=()=>withButtonLock(b,async()=>{auditFilter=b.dataset.auditFilter;await loadHistoryPage(1);render();},e=>toast(e.message,true)));$$('[data-table-size]').forEach(el=>{if(el.dataset.tableSize==='catalog')return;el.onchange=()=>{setTableSize(el.dataset.tableSize,el.value);page=1;archivePage=1;qualityPage=1;render();};});$$('[data-linked-contract]').forEach(b=>b.onclick=async()=>{const reg=state.contractRegistry.find(r=>r.projectId===b.dataset.linkedContract||r.id===projectAt(state,report(),b.dataset.linkedContract)?.registryId);if(!reg)return toast('ไม่พบทะเบียนสัญญาที่เชื่อมกับรายการนี้',true);weeklyReturn={selected,funding,year,query,filter,category,budgetFilter,page};view='projects';funding=reg.funding||'DOH';year=reg.year;query='';filter='all';budgetFilter='';page=1;try{await ensureScope();render();registryDetailDialog(reg.id);}catch(e){toast(e.message,true);}});$('#weekly-status')?.addEventListener('change',e=>{budgetFilter=e.target.value;page=1;render();});$$('[data-dashboard-status]').forEach(b=>b.onclick=async()=>{try{if(view==='dashboard'){const rail=b.closest('.tcard.table-card > .chips');const offset=rail&&rail.scrollWidth>rail.clientWidth?rail.scrollLeft:null;dashboardStage=b.dataset.dashboardStatus;page=1;dashboardPendingPage=1;render();if(offset!==null){const nextRail=$('#app .tcard.table-card > .chips');if(nextRail){nextRail.scrollLeft=offset;nextRail.querySelector('.chip.on')?.focus({preventScroll:true});}}$('#app .dash-table-grid')?.scrollIntoView({block:'start'});return;}await ensureScope();view='weekly';filter=b.dataset.dashboardStatus;page=1;query='';category='';render();window.scrollTo({top:0,behavior:'smooth'});}catch(e){toast(e.message,true);}});$$('[data-filter-budget]').forEach(b=>b.onclick=()=>{budgetFilter=b.dataset.filterBudget;page=1;render();$('#search')?.scrollIntoView({behavior:'smooth'});});$('#discard-edits')?.addEventListener('click',()=>confirmAction('ยกเลิกค่าที่ค้างบันทึก','ค่าที่ค้างบนอุปกรณ์จะถูกล้าง กรุณาตรวจให้แน่ใจว่าไม่ต้องการส่งค่าเหล่านี้',()=>{editDrafts.clear();persistEdits();render();}));$$('[data-import-history-page]').forEach(b=>b.onclick=async()=>{try{await loadHistoryPage(+b.dataset.importHistoryPage);render();}catch(e){toast(e.message,true);}});bindRegistry();bindArchive();bindPaidEditButtons();if($('#app #year'))$('#app #year').value=String(year);if($('#app #funding-select'))$('#app #funding-select').value=funding;bindCatalog();$$('[data-view]').forEach(b=>b.onclick=async()=>{if(b.dataset.view==='weekly'&&view==='weekly'&&$('#app .weekly-table-panel')&&!weeklyReturn&&!scopeLoading){closeMobileDrawer();return;}if(b.dataset.view==='weekly'&&weeklyReturn){({selected,funding,year,query,filter,category,budgetFilter,page}=weeklyReturn);weeklyReturn=null;view='weekly';closeMobileDrawer();try{await ensureScope(selected);render();}catch(e){toast(e.message,true);}return;}const keepShared=usesSharedContracts(view)&&usesSharedContracts(b.dataset.view);view=b.dataset.view;filter='all';page=1;if(!keepShared){query='';category='';budgetFilter='';resetSharedContracts();}closeMobileDrawer();const quick=!scopePending&&!pendingWrites&&view!=='weekly'&&view!=='audit'&&(!cloudMode||!state.loadedScope||(state.loadedScope.year===year&&state.loadedScope.funding===funding)),preRev=state.revision;if(quick)render();try{await ensureScope();if(view==='audit')await loadHistoryPage(1);await ensureFirstWeekly();if(!quick||state.revision!==preRev||view==='audit')render();}catch(e){toast(e.message,true);render();}});$$('[data-action]').forEach(b=>b.onclick=()=>withButtonLock(b,async()=>{if(['export-registry-xlsx','export-personnel-xlsx'].includes(b.dataset.action))toast('กำลังสร้างไฟล์…');await actions[b.dataset.action]?.();if((b.dataset.action.startsWith('export-')&&b.dataset.action!=='export-registry-xlsx')||b.dataset.action==='registry-template')void logActivity('ส่งออก '+b.textContent.trim(),[],{funding,year});},e=>toast(e.message,true)));$('#app #funding-select')?.addEventListener('change',async e=>{funding=e.target.value;budgetFilter='';filter='all';query='';category='';resetSharedContracts();page=1;try{await ensureScope();await ensureFirstWeekly();render();}catch(err){toast(err.message,true);render();}});$('#app #year')?.addEventListener('change',async e=>{year=+e.target.value;budgetFilter='';filter='all';query='';category='';resetSharedContracts();page=1;try{await ensureScope();await ensureFirstWeekly();render();}catch(err){toast(err.message,true);render();}});$('#app #report-select')?.addEventListener('change',async e=>{selected=e.target.value;filter='all';page=1;try{await ensureScope(selected);render();}catch(err){toast(err.message,true);}});$$('[data-filter]').forEach(b=>b.onclick=()=>{if(view==='weekly'){setSharedContractStage(b.dataset.filter);filter='all';}else filter=b.dataset.filter;page=1;render();});$('#category-filter')?.addEventListener('change',e=>{category=e.target.value;page=1;render();});$$('[data-page]').forEach(b=>b.onclick=()=>{page=+b.dataset.page;render();});$$('[data-edit]').forEach(b=>b.onclick=()=>projectDialog(b.dataset.edit));bindResultReportButtons();bindWeeklyEntryInputs();if(typeof window!=='undefined'&&!window.__pnWeeklySearchShortcut){window.__pnWeeklySearchShortcut=true;window.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const activeTag=document.activeElement?.tagName;if(!['INPUT','TEXTAREA','SELECT'].includes(activeTag)&&!document.activeElement?.isContentEditable&&!document.querySelector('#modal')?.open){const s=document.querySelector('#search')||document.querySelector('#registry-search')||document.querySelector('#archive-search')||document.querySelector('#catalog-search')||document.querySelector('#audit-search')||document.querySelector('#p301-search')||document.querySelector('#hw-search-query')||document.querySelector('#hw-routes-search')||document.querySelector('#hw-sections-search');if(s){e.preventDefault();s.focus();s.select?.();}}}});}
if(typeof window!=='undefined'&&!window.__pnWeeklyKeybound){window.__pnWeeklyKeybound=true;window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){if(view==='weekly'){const saveBtn=$('#save-weekly-drafts');if(saveBtn?.dataset.weeklyUpdate==='save'&&!saveBtn.disabled&&!saveBtn.closest('[inert]')){e.preventDefault();saveBtn.click();}}}});window.addEventListener('popstate',async()=>{const nextView=pathToView();if(nextView===view)return;navigatingPopstate=true;const keepShared=usesSharedContracts(view)&&usesSharedContracts(nextView);view=nextView;filter='all';page=1;if(!keepShared){query='';category='';budgetFilter='';resetSharedContracts();}closeMobileDrawer();try{await ensureScope();if(view==='audit')await loadHistoryPage(1);await ensureFirstWeekly();}catch(e){toast(e.message,true);}finally{render();navigatingPopstate=false;}});}$$('[data-quality-page]').forEach(b=>b.onclick=()=>{qualityPage=+b.dataset.qualityPage;render();});$('#retry-edits')?.addEventListener('click',async()=>{const failed=[...editDrafts.values()].filter(x=>x.error),first=failed[0];if(!first)return;const r=state.reports.find(x=>x.id===first.reportId);funding=r?.funding||funding;year=r?.year||year;try{await ensureScope(first.reportId);}catch(e){toast(e.message,true);render();return;}selected=first.reportId;view='weekly';filter='all';render();for(const x of failed.filter(x=>x.reportId===first.reportId))submitWeeklyEdit(x.reportId,x.id,x.k,['plan','weekly','actual'].includes(x.k)?+x.value:x.value);});}
function updateWeeklyRowDOM(id){const r=report(),e=r.entries[id];if(dashboardStage!=='all'){render();return;}if(filter!=='all'&&(filter==='expired'||statusKey(e)!==filter)){render();return;}const row=[...document.querySelectorAll('tr[data-id]')].find(x=>x.dataset.id===id);if(!row){render();return;}row.className=statusKey(e)==='paid'?'paid':statusKey(e)==='deliver'?'waiting-delivery':statusKey(e)==='pay'?'waiting-payment':'';row.querySelectorAll('[data-entry]').forEach(input=>{const key=r.id+'|'+id+'|'+input.dataset.entry;if(document.activeElement===input||editDrafts.has(key))return;if(input.type==='checkbox')input.checked=!!e[input.dataset.entry];else input.value=e[input.dataset.entry]??'';});const allRows=rowsFor(state,r,year),reviewRows=allRows.filter(x=>weeklyReviewEligible(x.e));const reviewed=document.querySelector('.review-count');if(reviewed)reviewed.textContent='ยืนยันแล้ว '+reviewRows.filter(x=>x.e.confirmed).length+'/'+reviewRows.length;const pending=document.querySelector('#pending-count');if(pending)pending.textContent=reviewRows.filter(x=>!x.e.confirmed).length||'';const reviewStatus=document.querySelector('.weekly-archive-status [data-weekly-review-total]');if(reviewStatus)reviewStatus.textContent=weeklyReviewTotalText(r);const summary=document.querySelector('.register-summary');if(summary){const template=document.createElement('template');template.innerHTML=weeklySummary(allRows);summary.replaceWith(template.content.firstElementChild);document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{setSharedContractStage(b.dataset.filter);filter='all';page=1;render();});}updateSaveStatus();restoreEdits();}
/**
 * @param {object} state Draft workspace. @param {object} report Open report.
 * @param {string} pid Project ID. @param {object} patch Accepted field changes.
 * @param {object} previous Entry used for cumulative progress.
 * @returns {void} Update entry and matching registry fields in one mutation.
 */
function persistOpenWeeklyEntry(state,report,pid,patch,previous,options){
 if(!report||report.locked)throw Error('รายงานถูกปิดแล้ว');
 const entry=report.entries[pid];
 if(!entry)throw Error('ไม่พบรายการในรายงานล่าสุด ค่าที่กรอกยังอยู่ กรุณาตรวจรายการก่อนบันทึกอีกครั้ง');
 const next=applyOpenWeeklyEntryPatch(entry,patch,previous,options);
 if(!Object.hasOwn(patch,'confirmed'))next.confirmed=false;
 if(Object.hasOwn(patch,'confirmed'))validateEntry(next,previous??{actual:0});
 const latest=!state.reports.some(later=>later.end>report.end&&later.entries?.[pid]);
 const synced=['note','payment','paymentDate','deliveryDate','acceptanceDate']
  .filter(key=>next[key]!==entry[key]&&(latest||!['note','payment'].includes(key)));
 Object.assign(entry,next);
 if(synced.length)syncContractDates(state,pid,entry,synced);
}
async function saveAllWeeklyDrafts(reportId=selected){
 const prefix=reportId+'|';
 const draftsToSave=[...editDrafts.entries()].filter(([k])=>k.startsWith(prefix));
 if(!draftsToSave.length)return;
 const r=state.reports.find(x=>x.id===reportId);
 if(!r)throw Error('ไม่พบรายงานที่เลือก');
 const paid=draftsToSave.find(([,draft])=>weeklyInlinePaidLocked(r,r.entries?.[draft.id]));
 if(paid){
  if(r.id!==selected)throw Error('กรุณาเปิดรายงานเดิมเพื่อแก้ไขรายการที่เบิกจ่ายแล้วแยกทีละรายการ');
  amendDialog(paid[1].id);return;
 }
 const patches={};
 for(const [key,draft] of draftsToSave){
  patches[draft.id]??={};
  patches[draft.id][draft.k]=draft.value;
 }
 if(r.locked){
  for(const [pid,patch] of Object.entries(patches)){
   const prev=previousEntry(r,pid)||{actual:0};
   const current={...(r.entries[pid]||{}),...patch};
   for(const [k,v] of Object.entries(patch)){
    applyWeeklyAutoRules(current,k,v,r,prev);
   }
   if(patch.weekly!==undefined&&patch.actual===undefined)patch.actual=current.actual;
   else if(patch.actual!==undefined&&patch.weekly===undefined)patch.weekly=current.weekly;
   if(current.payment!==undefined)patch.payment=current.payment;
   if(current.paymentDate!==undefined)patch.paymentDate=current.paymentDate;
   if(current.note!==undefined)patch.note=current.note;
  }
  await saveAmendment(reportId,patches);
 }else{
  await mutate('บันทึกผลงานรายสัปดาห์ '+Object.keys(patches).length+' รายการ',s=>{
   const rep=s.reports.find(x=>x.id===reportId);
   if(!rep||rep.locked)throw Error('รายงานถูกปิดแล้ว');
   for(const [pid,patch] of Object.entries(patches))
    persistOpenWeeklyEntry(s,rep,pid,patch,previousEntry(rep,pid));
  });
 }
 for(const [key,draft] of draftsToSave)if(editDrafts.get(key)===draft)editDrafts.delete(key);
 persistEdits();
 if(view==='weekly'&&selected===reportId)render();
 else restoreEdits();
 updateSaveStatus();
}
async function submitWeeklyEdit(reportId,id,k,value){
 const source=state.reports.find(r=>r.id===reportId);
 if(weeklyInlinePaidLocked(source,source?.entries?.[id]))throw Error('กรุณาใช้ปุ่มแก้ไขรายการที่เบิกจ่ายแล้ว และยืนยันเฉพาะรายการนั้น');
 const key=reportId+'|'+id+'|'+k,token=uid();editDrafts.set(key,{reportId,id,k,value,token});persistEdits();try{if(state.reports.find(r=>r.id===reportId)?.locked){const patch={[k]:value},r=state.reports.find(r=>r.id===reportId),prev=previousEntry(r,id)||{actual:0};const e={...(r.entries[id]||{}),[k]:value};applyWeeklyAutoRules(e,k,value,r,prev);if(k==='weekly')patch.actual=e.actual;if(k==='actual')patch.weekly=e.weekly;if(e.payment!==r.entries[id]?.payment)patch.payment=e.payment;if(e.paymentDate!==r.entries[id]?.paymentDate)patch.paymentDate=e.paymentDate;if(e.note!==r.entries[id]?.note)patch.note=e.note;await saveAmendment(reportId,{[id]:patch},{inlineId:id});}else await mutate('อัปเดตผลงาน '+id,s=>{const r=s.reports.find(x=>x.id===reportId);persistOpenWeeklyEntry(s,r,id,{[k]:value},r?previousEntry(r,id):undefined);},undefined,undefined,{reportId,id});if(editDrafts.get(key)?.token===token)editDrafts.delete(key);['payment','paymentDate','note','actual','weekly'].forEach(f=>{const compKey=reportId+'|'+id+'|'+f;if(editDrafts.get(compKey)?.token===token)editDrafts.delete(compKey);});persistEdits();if(view==='weekly'&&selected===reportId){if(['actual','weekly','paymentDate','deliveryDate','acceptanceDate'].includes(k)&&!report().locked)render();else{updateWeeklyRowDOM(id);void refreshWeeklyPaidCarry({paint:true});}}else restoreEdits();}catch(e){if(editDrafts.get(key)?.token===token)editDrafts.get(key).error=e.message;persistEdits();toast(e.message,true);restoreEdits();}}
function bindSettings(){mountDisplayPreferences();const theme=$('#ui-theme'),mode=$('#ui-theme-mode'),status=$('#theme-preview-status'),swatches=$$('[data-theme-swatch]');let draft={...readUiTheme()};const syncSwatches=()=>swatches.forEach(b=>{const on=b.dataset.themeSwatch===draft.theme;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});const preview=()=>{applyUiTheme(draft);syncSwatches();if(status)status.textContent='กำลังแสดงตัวอย่าง · กดยืนยันเพื่อบันทึก';};theme?.addEventListener('change',()=>{draft.theme=theme.value;preview();});swatches.forEach(b=>b.addEventListener('click',()=>{draft.theme=b.dataset.themeSwatch;if(theme)theme.value=draft.theme;preview();}));mode?.addEventListener('click',()=>{draft.mode=resolveUiMode(draft.mode)==='dark'?'light':'dark';mode.setAttribute('aria-pressed',String(draft.mode==='dark'));mode.setAttribute('aria-label',draft.mode==='dark'?'ปิดโหมดมืด':'เปิดโหมดมืด');mode.querySelector('[aria-hidden]').innerHTML=uiModeIconSVG(draft.mode==='dark');mode.querySelector('span:last-child').textContent=draft.mode==='dark'?'โหมดมืด':'โหมดสว่าง';preview();});$('#theme-confirm')?.addEventListener('click',()=>{saveUiTheme(draft);if(status)status.textContent='บันทึกธีม '+uiThemeOptions[draft.theme]+' แล้ว';toast('ใช้ธีม '+uiThemeOptions[draft.theme]+' แล้ว');});$('#theme-cancel')?.addEventListener('click',()=>{applyUiTheme();render();});$('#theme-reset')?.addEventListener('click',()=>{saveUiTheme({theme:'emerald',mode:'light'});render();toast('คืนค่าธีมมรกต–ทองแล้ว');});$('#settings-form')?.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{let logo='';const file=$('#logo-file').files?.[0];if(file){if(file.type!=='image/png'||file.size>500000)throw Error('เลือก PNG ขนาดไม่เกิน 500 KB');logo=await readPNG(file);}const saveSettings=()=>mutate('ตั้งค่าข้อมูลระบบ',s=>{s.settings.organization=f.get('organization');s.settings.systemName=String(f.get('systemName')).trim();if(f.get('removeLogo'))s.settings.logo='';if(logo)s.settings.logo=logo;});if(f.get('removeLogo'))confirmAction('ยืนยันลบโลโก้','ลบโลโก้ปัจจุบันออกจากระบบและบันทึกการตั้งค่านี้',saveSettings);else await saveSettings();}catch(err){toast(err.message,true);}});$('#cloud-form')?.addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;const f=new FormData(e.target);try{cloud.setConfig(f.get('url'),f.get('key'));const data=await loadWorkspace();if(data){validateLoadedWorkspace(data);state=data;selected=state.reports[0].id;year=state.years[0];await cacheWorkspace(state);cloudMode=true;render();toast('โหลดข้อมูลจาก Supabase แล้ว ไม่ต้องเข้าสู่ระบบ');}else{state.revision=0;cloudMode=true;render();toast('เชื่อมต่อแล้ว ฐานข้อมูลยังว่าง กดนำเข้าข้อมูล JSON เพื่อเริ่มใช้งาน');}}catch(err){toast(err.message,true);}finally{b.disabled=false;}});}
const catalogManager=catalogUI({getState:()=>state,getRoadCatalog:()=>{ensureHighwayRegistrySeed();return selectSyncedRoadCatalogRows(highwayState.registryData);},refreshCatalog:markup=>refreshCatalogResults(markup),editAssetRule:p301RuleDialog,editRoad:id=>openHighwaySectionDialog(id||null),deleteRoad:id=>toggleHighwayActiveRecord('section',id,false),importRoads:()=>{highwayState.tab='routes';highwayState.importState.kind='registry_bundle';highwayState.importDialogOpen=true;view='highways';page=1;render();if(!highwayState.loaded&&!highwayState.loading)void loadHighwayRegistry();},exportRoads:()=>exportRoads(selectSyncedRoadCatalogRows(highwayState.registryData)),selectedImportRows:ids=>selectionFor('import-master',ids),mountImportSelection:(preview,text)=>{tableSelections.delete('import-master');selectionAdapters.set('import-master',ids=>{const rows=parseCSVTable(text),q=v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"';download([rows[0],...rows.slice(1).filter((_,i)=>ids.includes(String(i)))].map(r=>r.map(q).join(',')).join('\r\n'),'ตัวอย่างข้อมูลพื้นฐานที่เลือก.csv','text/csv;charset=utf-8');});mountSelections();},esc,mutate,modal,field,buttons,selectField,render,toast,confirmAction,addYear:()=>actions['new-year']()});
let workCatalogSyncing=false,workCatalogFailure='';
async function synchronizeWorkCatalog(){if(workCatalogSyncing||workCatalogFailure||state.settings.workCodeCatalog?.version===DOH_WORK_CATALOG.version||!cloudMode||!navigator.onLine||outbox.length)return;workCatalogSyncing=true;try{await mutate('เพิ่มหมวดรหัสงานกรมทางหลวงจากเอกสารปี 2565',s=>{const next=applyWorkCodeCatalog(s);s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;},{format:'CSV',fileName:DOH_WORK_CATALOG.title});}catch(error){workCatalogFailure=error.message;toast('เพิ่มรหัสงานไม่สำเร็จ: '+error.message+' · เปิดหมวดรหัสงานแล้วกดลองอีกครั้ง',true);}finally{workCatalogSyncing=false;}}
function workCatalogDialog(opener){
 let query='',project='',activity='',account='',pageNo=1;modal('หมวดรหัสงานกรมทางหลวง',`<p class="hint">เอกสารรหัสงานปี 2565 และภาคผนวกแก้ไข 6 ส.ค. 2567 · ${DOH_WORK_CATALOG.nodes.length} หมวด/รายการ · ชื่อและหน่วยนับจากตารางต้นทาง</p><p class="notice">โครงการและกิจกรรมใช้หมวดตาม PDF บัญชีงบประมาณเชื่อมจากสัญญาที่มีรหัสตรงกัน หรือการผูกที่คุณบันทึกเอง รหัสที่ยังไม่มีความสัมพันธ์จะแสดงรอผูกบัญชี</p>${workCatalogFailure?'<p class="notice" role="alert">'+esc(workCatalogFailure)+'</p>':''}<div class="form-grid">${selectField('สำนัก / บัญชีงบประมาณ','catalogBudget',[{value:'',label:'ทุกบัญชี'},{value:'unlinked',label:'รอผูกบัญชีงบประมาณ'},...state.budgetAccounts.map(b=>({value:b.id,label:b.name}))],'')}${selectField('โครงการ','catalogProject',[{value:'',label:'ทุกโครงการ'},...DOH_WORK_CATALOG.nodes.filter(n=>n.kind==='project').map(n=>({value:n.id,label:n.name}))],'')}${selectField('กิจกรรม','catalogActivity',[{value:'',label:'ทุกกิจกรรม'}],'')}<label class="field">ค้นหารหัสงาน / ชื่องาน<input type="search" id="work-catalog-search"></label></div><div class="table-scroll"><table class="work-code-reference"><thead><tr><th>รหัสงาน / ชื่องาน</th><th>โครงการ / กิจกรรม</th><th>หน่วยนับ</th><th>รหัสค่าเสื่อม พ.3-01</th><th>บัญชีงบประมาณ / จัดการ</th></tr></thead><tbody></tbody></table></div><div class="table-foot"><span id="work-catalog-count" role="status"></span><div class="actions">${renderModalAction('previous',{id:'work-catalog-prev',label:'ก่อนหน้า'})}${renderModalAction('next',{id:'work-catalog-next',label:'ถัดไป'})}${renderModalAction('retry',{id:'work-catalog-install',label:'โหลด / ตรวจข้อมูลพื้นฐาน'})}</div></div>`);$('#modal').style.width='1280px';
 const paint=()=>{const links=workCodeBudgetLinks(state),nodes=DOH_WORK_CATALOG.nodes.filter(n=>!n.id.endsWith('-admin')),list=nodes.filter(n=>{const p=workCodePath(n.code),linked=links.filter(l=>l.code===n.code);return(!query||[n.code,n.name].join(' ').includes(query))&&(!project||p.project?.id===project)&&(!activity||p.activity?.id===activity)&&(!account||(account==='unlinked'?!linked.length:linked.some(l=>l.budgetAccountId===account)));}),max=Math.max(1,Math.ceil(list.length/25));pageNo=Math.min(max,pageNo);$('.work-code-reference tbody').innerHTML=list.slice((pageNo-1)*25,pageNo*25).map(n=>{const path=workCodePath(n.code),dep=depreciationWorkCode(n.code),linked=links.filter(l=>l.code===n.code);return `<tr><td><strong>${esc(n.code)}</strong><br>${esc(n.name)}</td><td>${esc(path.project?.name||'–')}<br><small>${esc(path.activity?.name||'–')}</small></td><td>${esc(n.units.join(' / ')||'ไม่ได้ระบุในตาราง')}${n.unitSourceId?'<small>ตามกลุ่มรหัสงาน</small>':''}</td><td>${esc(dep)}${dep!==n.code?'<small>เชื่อมจากรหัสงานรอง</small>':''}${!depreciationSourceRule(dep)?'<small>ยังไม่พบในชีตค่าเสื่อม</small>':''}</td><td>${esc(linked.map(l=>state.budgetAccounts.find(b=>b.id===l.budgetAccountId)?.name).join(' / ')||'รอผูกบัญชี')}<br><button type="button" class="text-link" data-work-budget="${esc(n.code)}">ผูกบัญชีงบประมาณ</button></td></tr>`;}).join('')||'<tr><td colspan="5" class="empty">ไม่พบข้อมูล ลองเปลี่ยนตัวกรอง</td></tr>';$('#work-catalog-count').textContent=list.length+' รายการ · หน้า '+pageNo+' / '+max;$('#work-catalog-prev').disabled=pageNo===1;$('#work-catalog-next').disabled=pageNo===max;$$('[data-work-budget]').forEach(b=>b.onclick=()=>workBudgetDialog(b.dataset.workBudget,opener));};
 bindReadDialogClose(opener);
 $('#work-catalog-search').oninput=e=>{query=e.target.value.trim();pageNo=1;paint();};$('[name=catalogBudget]').onchange=e=>{account=e.target.value;pageNo=1;paint();};$('[name=catalogProject]').onchange=e=>{project=e.target.value;activity='';const select=$('[name=catalogActivity]');select.innerHTML='<option value="">ทุกกิจกรรม</option>'+DOH_WORK_CATALOG.nodes.filter(n=>n.kind==='activity'&&(!project||workCodePath(n.code==='20000'?'20100':n.code).project?.id===project)).map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('');pageNo=1;paint();};$('[name=catalogActivity]').onchange=e=>{activity=e.target.value;pageNo=1;paint();};$('#work-catalog-prev').onclick=()=>{pageNo--;paint();};$('#work-catalog-next').onclick=()=>{pageNo++;paint();};$('#work-catalog-install').onclick=()=>withButtonLock($('#work-catalog-install'),async()=>{workCatalogFailure='';await mutate('ตรวจหมวดรหัสงานกรมทางหลวง',s=>{const next=applyWorkCodeCatalog(s);s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;},{format:'CSV',fileName:DOH_WORK_CATALOG.title});paint();},e=>toast(e.message,true));$('[name=catalogProject]').dispatchEvent(new Event('change'));paint();
}
function workBudgetDialog(code,opener){const node=workCodePath(code).node,links=workCodeBudgetLinks(state).filter(l=>l.code===code),registered=new Set(links.filter(l=>l.source==='registry').map(l=>l.budgetAccountId));modal('ผูกบัญชีงบประมาณ · '+code,`<form id="work-budget-form"><p>${esc(node.name)}</p><p class="hint">ความสัมพันธ์จากทะเบียนสัญญายังคงอยู่ เลือกเพิ่มบัญชีที่ใช้กับรหัสงานนี้ได้</p><div class="form-grid">${state.budgetAccounts.map(b=>`<label class="field"><span><input type="checkbox" name="budgetIds" value="${esc(b.id)}" ${links.some(l=>l.budgetAccountId===b.id)?'checked':''} ${registered.has(b.id)?'disabled':''}> ${esc(b.name)}${registered.has(b.id)?' · จากทะเบียนสัญญา':''}</span></label>`).join('')}</div><div class="actions">${renderModalAction('previous',{id:'work-budget-back',label:'กลับ'})}${renderModalAction('save',{type:'submit',label:'บันทึกความสัมพันธ์'})}</div></form>`,f=>withButtonLock($('#work-budget-form [type=submit]'),()=>mutate('ผูกบัญชีงบประมาณกับรหัสงาน '+code,s=>{const next=applyWorkCodeCatalog(s),path=workCodePath(code),ids=new Set([...f.getAll('budgetIds'),...registered]);next.settings.workCodeBudgetLinks=workCodeBudgetLinks(next).filter(l=>l.code!==code||l.source==='registry');for(const id of ids)if(!next.settings.workCodeBudgetLinks.some(l=>l.code===code&&l.budgetAccountId===id))next.settings.workCodeBudgetLinks.push({code,budgetAccountId:id,projectId:path.project?.id||'',activityId:path.activity?.id||'',source:'manual'});s.workCodes=next.workCodes;s.workNames=next.workNames;s.settings=next.settings;})));$('#work-budget-back').onclick=()=>workCatalogDialog(opener);}
function registryClassificationHTML(r){const path=workCodePath(r.workCode),account=state.budgetAccounts.find(b=>b.id===r.budgetAccountId)||state.budgetAccounts.find(b=>b.name===r.budgetAccount);return `<section class="registry-classification"><h3>หมวดงานกรมทางหลวง</h3><div class="form-grid">${selectField('สำนัก / บัญชีงบประมาณ','classificationBudget',[{value:'',label:'ทุกบัญชี / ยังไม่ผูกบัญชี'},...state.budgetAccounts.map(b=>({value:b.id,label:b.name}))],account?.id||'')}${selectField('โครงการ','classificationProject',[{value:'',label:'เลือกโครงการ'}],path.project?.id||'')}${selectField('กิจกรรม','classificationActivity',[{value:'',label:'เลือกกิจกรรม'}],path.activity?.id||'')}${smartChoiceField('รหัสงานตามหมวด','classification-code','classificationCode',r.workCode)}</div><p class="hint" id="classification-hint">เลือกตามลำดับเพื่อช่วยกรอกรหัสงานและหน่วยนับ ข้อมูลเดิมที่ยังไม่ตรงหมวดยังคงอยู่</p></section>`;}
function bindRegistryClassification(){
 const form=$('#contract-form'),budget=form.elements.classificationBudget,project=form.elements.classificationProject,activity=form.elements.classificationActivity,code=form.elements.classificationCode,work=form.elements.workCode,account=form.elements.budgetAccount,unit=form.elements.unit;
 const categoryChoice=bindSmartChoice(form, 'classification-code', code), syncChoices=mountContractNativeChoices(form,'parent'), options=(input,rows,value,empty)=>{input.innerHTML='<option value="">'+empty+'</option>'+rows.map(n=>'<option value="'+esc(n.value)+'">'+esc(n.label)+'</option>').join('');input.value=rows.some(n=>n.value===value)?value:'';};
 const refresh=(keep=true)=>{const lookup=code=>workCodePath(code,state.settings.workCodeCatalog||DOH_WORK_CATALOG),path=lookup(work.value),selectedCode=keep?work.value:code.value,nodes=workCodeOptions(state,{budgetAccountId:budget.value}),projects=[...new Map(nodes.map(n=>{const p=lookup(n.code).project;return p?[p.id,{value:p.id,label:p.name}]:[];}).filter(x=>x.length)).values()];options(project,projects,keep?(project.value||path.project?.id):project.value,'เลือกโครงการ');const activities=[...new Map(nodes.filter(n=>!project.value||lookup(n.code).project?.id===project.value).map(n=>{const a=lookup(n.code).activity;return a?[a.id,{value:a.id,label:a.name}]:[];}).filter(x=>x.length)).values()];options(activity,activities,keep?(activity.value||path.activity?.id):activity.value,'เลือกกิจกรรม');const codes=nodes.filter(n=>{const p=lookup(n.code);return(!project.value||p.project?.id===project.value)&&(!activity.value||p.activity?.id===activity.value);});categoryChoice.setOptions(codes.map(n=>({value:n.code,label:n.code+' · '+n.name})),codes.some(n=>n.code===selectedCode)?selectedCode:'');syncChoices();$('#classification-hint').textContent=nodes.length?'เลือกตามลำดับเพื่อกรอกรหัสงาน ชื่องาน และหน่วยนับ · ความสัมพันธ์บัญชีจากทะเบียนสัญญา / การผูกที่บันทึกไว้':'ยังไม่มีรหัสงานผูกกับบัญชีนี้ เลือกทุกบัญชีเพื่อค้นจาก PDF หรือผูกบัญชีในข้อมูลพื้นฐาน';};
 budget.onchange=()=>{if(budget.value){account.value=state.budgetAccounts.find(b=>b.id===budget.value)?.name||'';account.dispatchEvent(new Event('input'));}refresh(false);};project.onchange=activity.onchange=()=>refresh(false);code.onchange=()=>{if(!code.value)return;work.value=code.value;work.dispatchEvent(new Event('change'));};const setUnits=initial=>{const node=workCodePath(work.value).node,current=unit.value,units=node?.units.length?[...new Set([...node.units,...(initial&&current?[current]:[])])]:quantityUnits(state,current);options(unit,units.map(v=>({value:v,label:v})),node?.units.length===1&&!initial?node.units[0]:current,'เลือกหน่วยนับ');};work.addEventListener('change',()=>{refresh(true);setUnits(false);});refresh(true);setUnits(true);
}

/** Render catalog from the current validated scope. @returns {string} HTML; does not save business records. */
function catalog(){return PN_PAGES.catalog(getPageContext());}
function bindCatalog(){catalogManager.bind();$('#depreciation-reference')?.addEventListener('click',e=>depreciationCatalogDialog('',e.currentTarget));$('#work-catalog-reference')?.addEventListener('click',e=>workCatalogDialog(e.currentTarget));if(view==='catalog'&&!highwayState.loaded&&!highwayState.loading)void loadHighwayRegistry({silent:false});}
async function loadWorkspace(scope,{revalidate=false,allowRepair=true}={}){
 const cachedState=state;
 const requestScope={...scope||{funding,year},screen:true};
 const ordinary=()=>cloud.loadCloud(requestScope);
 const data=revalidate?await readWeeklyRevalidated({scope:requestScope,config:cloud.config,ordinary,request:cloud.revalidateWeeklyScreen,cache:weeklyRawScreenCache(),clean:async()=>!(await readOutbox()).some(j=>j.kind!=='activity')}):await ordinary();if(!data)return data;
 const jobs=[];
 if(data.referenceDeferred)jobs.push((async()=>{let cached;try{cached=JSON.parse(localStorage.getItem('pn-weekly-branding')||'null');}catch{}const branding=await cloud.loadBrandingCloud(cached?.hash),asset=branding?.notModified?cached:branding;if(asset&&typeof asset.logo==='string'){data.settings.logo=asset.logo;try{localStorage.setItem('pn-weekly-branding',JSON.stringify(asset));}catch{}}})());
 const r=data.loadedScope&&data.reports.find(r=>r.id===data.loadedScope.reportId);
 if(r?.locked&&Object.keys(r.entries||{}).length&&!Object.keys(r.snapshots||{}).length)jobs.push((async()=>{const detail=reusableReportDetail(data,cachedState)||await cloud.loadDetailCloud(r.id);if(!detail?.report||detail.revision!==data.revision)throw Error('ข้อมูลเปลี่ยนระหว่างโหลดรายงาน กรุณาโหลดล่าสุดอีกครั้ง');data.reports=data.reports.map(x=>x.id===r.id?detail.report:x);data.loadedScope={...data.loadedScope,previousEntries:detail.previousEntries||data.loadedScope.previousEntries||{}};})());
 const results=await Promise.allSettled(jobs);const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
 data.importHistoryDeferred=true;if(!data.contractors){if(!allowRepair)throw Error('ข้อมูลจากฐานไม่ครบ กรุณาลองโหลดใหม่');normalizeState(data);const result=await cloud.saveCloud(data,data.revision||0);data.revision=result.revision;}return data;
}

function weekLabel(r){if(/^สัปดาห์ที่/.test(r.title))return r.title;const n=r.title.match(/(?:รอบที่|สัปดาห์ที่)\s*(\d+)/);return 'สัปดาห์ที่ '+(n?.[1]||state.reports.filter(x=>(!x.year||x.year===year)&&(!x.funding||x.funding===funding)).slice().sort((a,b)=>(a.end||'').localeCompare(b.end||'')).findIndex(x=>x.id===r.id)+1);}
function applyBrand(){document.title=state.settings.systemName;$('#system-name').textContent=state.settings.systemName;const profileOrg=$('#profile-org');if(profileOrg)profileOrg.textContent=state.settings.organization||state.settings.p301?.division||P301_DEFAULTS.division;const logo=$('.brand .logo');logo.classList.toggle('uploaded-logo',!!state.settings.logo);logo.innerHTML=state.settings.logo?'<img alt="โลโก้" src="'+state.settings.logo+'">':'P<span>n</span>';let icon=document.querySelector('link[rel=icon]');if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon);}icon.href=state.settings.logo||'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#145744"/><text x="13" y="44" font-size="36" fill="white">P</text></svg>');document.querySelector('footer').textContent=state.settings.systemName;}
function readPNG(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const scale=Math.min(1,256/img.width,256/img.height);c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL('image/png'));};img.onerror=()=>reject(Error('อ่านภาพ PNG ไม่สำเร็จ'));img.src=reader.result;};reader.onerror=()=>reject(Error('อ่านไฟล์ไม่ได้'));reader.readAsDataURL(file);});}
const WEEKLY_AMEND_KEYS=['plan','weekly','actual','note','payment','paymentDate','deliveryDate','acceptanceDate'];
const PAID_OPEN_EDIT_KEYS=['plan','note','paymentDate','deliveryDate','acceptanceDate'];
const PAID_AMEND_FIELD_LABELS={plan:'แผนงานสะสม (%)',weekly:'ผลงานรายสัปดาห์ (%)',actual:'ผลงานสะสม (%)',note:'หมายเหตุ',payment:'สถานะเบิกจ่าย',paymentDate:'วันที่เบิกจ่าย',deliveryDate:'วันที่ส่งมอบงาน',acceptanceDate:'วันที่ตรวจรับงาน'};
const amendmentValue=(key,value)=>['plan','weekly','actual'].includes(key)?Number(value??0):String(value??'');
/**
 * Keep settled rows out of inline editing; the dedicated correction form remains available.
 * @param {object|null} report Report owning the entry.
 * @param {object|null} entry Saved entry with progress and lifecycle dates.
 * @returns {boolean} True for a paid entry with valid delivery, acceptance, and payment dates.
 */
function weeklyInlinePaidLocked(report,entry){
 return !!report&&!!entry&&openWeeklyLifecycle(entry).stage==='paid'&&!needsArchivePaymentDateRepair(entry)
  && isValidISODate(entry.deliveryDate)&&isValidISODate(entry.acceptanceDate)&&entry.deliveryDate<=entry.acceptanceDate;
}
/**
 * Bind the current table buttons to the dedicated form, without changing records.
 * @returns {void}
 */
function bindPaidEditButtons(){$$('[data-amend-entry]').forEach(button=>button.onclick=()=>amendDialog(button.dataset.amendEntry));}
/**
 * Check whether the submitted fields would change a settled entry after note normalization.
 * @param {object} entry Saved entry.
 * @param {object} patch Candidate changed fields.
 * @returns {boolean} True if at least one submitted field would change.
 */
function effectivePaidAmendment(entry,patch){
 const next={...entry,...patch};
 if(next.payment==='เบิกจ่ายแล้ว'&&next.paymentDate)next.note=paymentNote(next);
 return Object.keys(patch).some(key=>amendmentValue(key,next[key])!==amendmentValue(key,entry[key]));
}
/**
 * Prepare a per-entry preview and a guard against saving after the source changes.
 * @param {{id: string, locked?: boolean}} report Owning report.
 * @param {string} pid Project id to show and guard.
 * @param {object} entry Entry as it existed when the form opened.
 * @returns {{markup: string, bind: (form: HTMLFormElement) => void, accept: (patch: object, currentEntry?: object) => boolean, assertUnchanged: () => void}} Render markup, bind once, then call accept on submit. The first distinct patch shows its preview and returns false; a second identical submit may proceed. Run assertUnchanged again before persistence.
 */
function createPaidEditConfirmation(report,pid,entry){
 if(!weeklyInlinePaidLocked(report,entry))return {markup:'',bind(){},assertUnchanged(){},accept:()=>true};
 const fingerprint=item=>JSON.stringify(WEEKLY_AMEND_KEYS.map(key=>amendmentValue(key,item?.[key])));
 const initial=fingerprint(entry);
 const detail=projectAt(state,report,pid);
 let form,stamp='',review,button,originalLabel;
 const reset=()=>{
  stamp='';review.hidden=true;setModalActionLabel(button,originalLabel);
 };
 const assertUnchanged=()=>{
  const saved=state.reports.find(r=>r.id===report.id)?.entries?.[pid];
  if(!saved||fingerprint(saved)!==initial){
   reset();throw Error('รายการนี้เปลี่ยนจากที่เปิดไว้ กรุณาเปิดข้อมูลล่าสุดก่อนบันทึก');
  }
 };
 const cell=(key,value)=>value==null||value===''?'ยังไม่ระบุ':key.endsWith('Date')&&isValidISODate(value)?fmt(value):String(value);
 return {
  markup:`<section class="notice paid-edit-confirmation" data-paid-edit-review role="region" aria-label="ตรวจการเปลี่ยนแปลงรายการที่เบิกจ่ายแล้ว" tabindex="-1" hidden>
   <strong>ยืนยันการแก้ไขเฉพาะสัญญา ${esc(detail?.contract||pid)}</strong>
   <p>รายการนี้เบิกจ่ายแล้ว ตรวจค่าก่อนบันทึก การยืนยันนี้ไม่รวมสัญญาอื่น</p>
   <div data-paid-edit-diff></div>
  </section>`,
  bind(element){
   form=element;review=form.querySelector('[data-paid-edit-review]');button=form.querySelector('button[type=submit]');originalLabel=button.textContent;
   for(const event of ['input','change']) form.addEventListener(event,()=>{if(stamp)reset();});
  },
  assertUnchanged,
  accept(patch,currentEntry=entry){
   assertUnchanged();
   const key=JSON.stringify(WEEKLY_AMEND_KEYS.filter(field=>Object.hasOwn(patch,field)).map(field=>[field,patch[field]]));
   if(stamp===key)return true;
   stamp=key;
   review.querySelector('[data-paid-edit-diff]').innerHTML=rowFactsHTML(Object.entries(patch).map(([field,value])=>[
    PAID_AMEND_FIELD_LABELS[field],cell(field,currentEntry[field])+' → '+cell(field,value)
   ]));
   review.hidden=false;setModalActionLabel(button,'ยืนยันและบันทึกรายการนี้');review.focus({preventScroll:true});review.scrollIntoView({block:'nearest'});
   return false;
  }
 };
}
/**
 * Validate and apply one settled-entry correction to the mutation draft.
 * @param {object} workspace Mutation draft; applicable contract dates are synchronized here.
 * @param {object} report Open report in that draft.
 * @param {string} pid Entry to update.
 * @param {object} patch Allowed correction fields only.
 * @returns {void} Mutates only the addressed entry and applicable contract date fields.
 * @throws {Error} If the entry is no longer eligible, a field is unsupported, or dates fail validation.
 */
function persistOpenPaidCorrection(workspace,report,pid,patch){
 const entry=report?.entries?.[pid];
 if(report?.locked||!weeklyInlinePaidLocked(report,entry)||Object.keys(patch).some(k=>!PAID_OPEN_EDIT_KEYS.includes(k)))
  throw Error('รายการนี้เปลี่ยนจากที่เปิดไว้ กรุณาเปิดข้อมูลล่าสุดก่อนบันทึก');
 const next={...entry,...patch};
 if(['deliveryDate','acceptanceDate','paymentDate'].some(key=>!isValidISODate(next[key])))throw Error('กรุณาระบุวันส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ');
 validateDates(next);validateEntry(next);
 // Preserve imported note text when the confirmed correction changes other fields only.
 if(Object.hasOwn(patch,'note')||Object.hasOwn(patch,'paymentDate'))next.note=paymentNote(next);
 const latest=!workspace.reports.some(other=>other.end>report.end&&other.entries?.[pid]);
 const synced=['note','paymentDate','deliveryDate','acceptanceDate'].filter(key=>next[key]!==entry[key]&&(latest||key!=='note'));
 Object.assign(entry,next);
 if(synced.length)syncContractDates(workspace,pid,entry,synced);
}
/**
 * Open the amendment form, keeping a settled-entry correction bound to its reviewed project.
 * @param {string} [pid] Project to amend; defaults to the first active row.
 * @returns {void} Renders the form; cancellation and unconfirmed changes make no writes.
 */
function amendDialog(pid){
 const r=report(),rows=activeRows(),openedRevision=state.revision;
 if(r.locked&&(!navigator.onLine||!cloudMode))return toast('รายงานในคลังเปิดดูได้ กรุณาเชื่อมต่ออินเทอร์เน็ตเพื่อแก้ไข',true);
 if(!rows.length)return toast('ไม่มีรายการให้แก้ไข',true);
 pid||=rows[0].p.id;
 const e=entryFor(r,pid),prev=previousEntry(r,pid)||{actual:0},paid=weeklyInlinePaidLocked(r,e),openPaid=paid&&!r.locked;
 const review=createPaidEditConfirmation(r,pid,e);
 const keys=openPaid?PAID_OPEN_EDIT_KEYS:WEEKLY_AMEND_KEYS;
 const loadedDrafts=new Map(paid?keys.map(key=>[key,editDrafts.get(r.id+'|'+pid+'|'+key)]).filter(([,draft])=>draft):[]);
 const draft=(key,fallback)=>loadedDrafts.get(key)?.value??fallback;
 const patchValues=key=>key==='paymentDate'?e.paymentDate||parsePaymentDate(e.note):e[key];
 modal((openPaid?'แก้ไขรายการที่เบิกจ่ายแล้ว':'แก้ไขรายงานย้อนหลัง · '+weekLabel(r)),`<form id="amend-form">
  <div class="notice">${paid?'รายการที่เบิกจ่ายแล้วจะขอให้ยืนยันเฉพาะเมื่อแก้ค่าจริง':'แก้ข้อมูลแล้วกดบันทึกได้ทันที ประวัติจะเก็บให้อัตโนมัติ'}</div>
  ${selectField('สัญญาที่ต้องการแก้ไข','contractId',(openPaid?rows.filter(x=>x.p.id===pid):rows).map(x=>({value:x.p.id,label:x.p.contract+' · '+x.p.title})),pid)}
  ${openPaid?'<p class="sub">ผลงานสะสม 100% · เบิกจ่ายแล้ว</p>':''}
  <div class="form-grid">${field('แผนงานสะสม (%)','plan',draft('plan',e.plan),'number','min="0" max="100" step="0.01" required')}
  ${openPaid?'':field('ผลงานรายสัปดาห์ (%)','weekly',draft('weekly',e.weekly),'number','min="0" max="100" step="0.01" required')+
   field('ผลงานสะสม (%)','actual',draft('actual',e.actual),'number','min="0" max="100" step="0.01" required')+
   selectField('สถานะเบิกจ่าย','payment',['รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว'],draft('payment',e.payment))}
  ${field('วันที่ส่งมอบงาน','deliveryDate',draft('deliveryDate',e.deliveryDate||''),'date',openPaid?'required':'')}
  ${field('วันที่ตรวจรับงาน','acceptanceDate',draft('acceptanceDate',e.acceptanceDate||''),'date',openPaid?'required':'')}
  ${field('วันที่เบิกจ่าย','paymentDate',draft('paymentDate',e.paymentDate||parsePaymentDate(e.note)),'date',openPaid?'required':'')}
  ${field('หมายเหตุ','note',draft('note',e.note),'textarea',paid&&r.locked?'readonly':'')}</div>
  ${paid&&r.locked?'<p class="hint" data-payment-note-rule>หมายเหตุเบิกจ่ายในรายงานที่เก็บแล้วจะสร้างตามวันเบิกจ่าย</p>':''}
  ${review.markup}<p class="form-error" role="alert"></p>${buttons('บันทึกการแก้ไข')}</form>`,async f=>{
   const patch={};
   for(const key of keys){
    const value=amendmentValue(key,f.get(key));
    if(value!==amendmentValue(key,patchValues(key)))patch[key]=value;
   }
   if(!Object.keys(patch).length||(paid&&!effectivePaidAmendment(e,patch)))throw Error('ยังไม่มีข้อมูลเปลี่ยนแปลง');
   if(paid){
    const next={...e,...patch};
    if(openPaid&&['deliveryDate','acceptanceDate','paymentDate'].some(k=>!isValidISODate(next[k])))throw Error('กรุณาระบุวันส่งมอบ ตรวจรับ และเบิกจ่ายให้ครบ');
    validateDates(next);validateEntry(next);
    if(!r.locked&&!review.accept(patch))return KEEP_PAID_EDIT_FORM_OPEN;
   }
   if(r.locked){
    const show=value=>value==null||value===''?'ยังไม่ระบุ':String(value);
    const message='<p>บันทึกเฉพาะรายการนี้ใน '+esc(weekLabel(r))+'</p>'+rowFactsHTML(Object.entries(patch).map(([key,value])=>[PAID_AMEND_FIELD_LABELS[key],show(e[key])+' → '+show(value)]));
    if(!await askActionConfirmation($('#modal'),{kind:'archive-save',title:'ยืนยันการบันทึก',message,confirmText:'ยืนยันการบันทึก',opener:$('#amend-form [type=submit]')}))return KEEP_PAID_EDIT_FORM_OPEN;
   }
   if(openPaid){
    await mutate('แก้ไขรายการที่เบิกจ่ายแล้ว '+pid,workspace=>{
     review.assertUnchanged();
     persistOpenPaidCorrection(workspace,workspace.reports.find(item=>item.id===r.id),pid,patch);
    },undefined,undefined,{reportId:r.id,id:pid});
   }else await saveAmendment(r.id,{[pid]:patch},{beforeSave:()=>{
    if(r.locked&&(!navigator.onLine||!cloudMode||view!=='weekly'||selected!==r.id||state.revision!==openedRevision||outbox.some(j=>j.kind!=='activity')))throw Error('ยังบันทึกฉบับนี้ไม่ได้ กรุณาเชื่อมต่อและเปิดรายงานล่าสุดอีกครั้ง');
    review.assertUnchanged();
   }});
   if(paid){
    // Accepted form values supersede its captured drafts, even fields restored to the saved value.
    for(const [key,draft] of loadedDrafts){
     const id=r.id+'|'+pid+'|'+key;
     if(editDrafts.get(id)===draft)editDrafts.delete(id);
    }
    persistEdits();updateSaveStatus();
   }
   if(openPaid){activeRowsCache=undefined;render();}
  });
 const form=$('#amend-form');
 review.bind(form);
 form.addEventListener('input',ev=>{if(ev.target!==form.elements.contractId)form.elements.contractId.disabled=true;});
 form.elements.contractId.value=pid;
 form.elements.contractId.onchange=()=>amendDialog(form.elements.contractId.value);
 if(!openPaid){
  form.elements.payment.value=draft('payment',e.payment);
  form.elements.weekly.oninput=()=>{form.elements.actual.value=+(Number(prev.actual)+Number(form.elements.weekly.value)).toFixed(2);};
  form.elements.actual.oninput=()=>{form.elements.weekly.value=+(Number(form.elements.actual.value)-Number(prev.actual)).toFixed(2);};
  form.elements.payment.onchange=()=>{
   const settled=form.elements.payment.value==='เบิกจ่ายแล้ว';
   if(paid&&r.locked){form.elements.note.readOnly=settled;form.querySelector('[data-payment-note-rule]').hidden=!settled;}
   if(settled&&!form.elements.paymentDate.value)form.elements.paymentDate.value=r.reference||today();updateNote();
  };
 }
 const updateNote=()=>{
  if((openPaid||form.elements.payment.value==='เบิกจ่ายแล้ว')&&form.elements.paymentDate.value)
   form.elements.note.value=paymentNote({payment:'เบิกจ่ายแล้ว',paymentDate:form.elements.paymentDate.value,note:paid?form.elements.note.value:''});
 };
 form.elements.paymentDate.onchange=updateNote;
}
function showFormError(form,message,input){const info=saveFailureInfo(message);operationFeedback('error',{problem:message instanceof Error?message:Error(String(message))});let el=(form.id==='contract-form'?$('#modal .dialog-footer > .form-error'):null)||form.querySelector(':scope > .form-error');if(!el){el=document.createElement('p');el.className='form-error';el.setAttribute('role','alert');form.append(el);}el.id='active-form-error';el.textContent=info.reason+' · วิธีแก้: '+info.fix;const target=input||(info.field&&form.elements?.namedItem(info.field))||form.querySelector('input:not([type=hidden]),select,textarea');target?.setAttribute('aria-describedby',el.id);if(input||info.field)target?.setAttribute('aria-invalid','true');target?.focus();target?.scrollIntoView({block:'nearest'});}
function saveAmendment(id,patch,options){return enqueueSave(()=>{options?.beforeSave?.();return runAmendment(id,patch,options);});}
async function runAmendment(id,patch,options){const refresh=()=>{if(options?.inlineId&&view==='weekly'&&selected===id)updateWeeklyRowDOM(options.inlineId);else render();};busy=true;try{if(!navigator.onLine||!cloudMode||outbox.some(j=>j.kind!=='activity')){const before=state,next=amendReport(state,id,patch),delta=workspaceChanges(before,next);await saveLocalJob(before,next,delta,'แก้ไขรายงานย้อนหลัง',undefined,undefined,'amendment',{reportId:id,patch});state=next;activeRowsCache=undefined;refresh();toast('บันทึกการแก้ไขบนเครื่องแล้ว — รอส่ง');return;}if(!cloudMode&&cloud.config())throw Error('ยังไม่เชื่อมต่อฐานข้อมูล กรุณาโหลดข้อมูลล่าสุดก่อนบันทึก');let next;if(cloudMode){const result=await cloud.amendCloud(id,patch,state.revision||0);next=result.document||{...state,revision:result.revision,reports:state.reports.map(r=>{const changed=result.reports.find(x=>x.id===r.id);return changed?{...r,...changed.metadata,entries:{...r.entries,...changed.entries}}:r;}),contractRegistry:state.contractRegistry.map(r=>result.registry.find(x=>x.id===r.id)||r),amendments:[result.amendment,...(state.amendments||[])].slice(0,100),audit:[result.auditEntry,...state.audit].slice(0,2000)};}else{next=amendReport(state,id,patch);next.revision=(state.revision||0)+1;}normalizeState(next);try{await cacheWorkspace(next);}catch(e){if(!cloudMode)throw e;toast('บันทึกบน Supabase แล้ว แต่สำรองบนอุปกรณ์ไม่สำเร็จ',true);}state=next;activeRowsCache=undefined;refresh();toast('บันทึกการแก้ไขย้อนหลังแล้ว');}finally{busy=false;}}
// ==================== REGISTRY SCREEN AND IMPORT DIALOG ====================

const iconPaths={view:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',edit:'<path d="m16 3 5 5M3 21l5-1L21 7l-5-5L3 15v6Z"/>',delete:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',sort:'<path d="m8 8 4-4 4 4m-8 8 4 4 4-4"/>',asc:'<path d="m7 14 5-5 5 5"/>',desc:'<path d="m7 10 5 5 5-5"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>'};
const svgIcon=(name,size=18)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;
let registrySort={key:'sourceId',dir:1},weeklySort={key:'',dir:1},budgetFilter='',weeklyReturn=null;
const operationalAdvancedFilters={budget:'',workType:'',workCode:'',route:'',contractor:'',personnel:''};
const advancedFilterFields=[['budget','บัญชีงบประมาณ'],['workType','ประเภทงาน'],['workCode','รหัสงาน'],['route','ทางหลวง / ตอนควบคุม'],['contractor','ผู้รับจ้าง'],['personnel','บุคลากร']];
function advancedRegistryRecord(value){if(!value)return null;if(value.r)return value.r;if(value.contract&&value.year)return value;return state.contractRegistry.find(r=>r.id===value.registryId||r.projectId===value.id||r.projectId===value.p?.id)||null;}
function advancedFilterMatch(value){const r=advancedRegistryRecord(value);if(!r)return !Object.values(operationalAdvancedFilters).some(Boolean);const f=operationalAdvancedFilters,people=personnelNames(state,r),segments=r.segments||[];return(!f.budget||(r.budgetAccount||'ยังไม่ระบุ')===f.budget)&&(!f.workType||r.workTypeId===f.workType)&&(!f.workCode||r.workCode===f.workCode)&&(!f.route||segments.some(s=>[s.routeNumber||'',s.controlSection||''].join('\u001f')===f.route))&&(!f.contractor||(r.contractorId||r.contractorName||r.contractorRaw)===f.contractor)&&(!f.personnel||people.includes(f.personnel));}
function advancedFilterOptions(){const records=registryVisibleRecords(),type=operationalAdvancedFilters.workType,unique=(values)=>[...new Set(values.filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'th',{numeric:true}));return{
 budget:unique(records.map(r=>r.budgetAccount||'ยังไม่ระบุ')).map(value=>({value,label:value})),
 workType:state.workTypes.filter(x=>!x.deletedAt&&records.some(r=>r.workTypeId===x.id)).map(x=>({value:x.id,label:x.name})),
 workCode:unique(records.filter(r=>!type||r.workTypeId===type).map(r=>r.workCode)).map(value=>({value,label:value})),
 route:unique(records.flatMap(r=>(r.segments||[]).filter(s=>s.routeNumber||s.controlSection).map(s=>[s.routeNumber||'',s.controlSection||''].join('\u001f')))).map(value=>{const [route,control]=value.split('\u001f');const context=selectAssetHighwayContext({routeNumber:route,controlSection:control},highwayState.registryData);return{value,label:formatControlSectionOption(context.matched?context.section:{routeNumber:route,controlSection:control})};}),
 contractor:unique(records.map(r=>r.contractorId||r.contractorName||r.contractorRaw)).map(value=>({value,label:state.contractors.find(c=>c.id===value)?.name||records.find(r=>(r.contractorId||r.contractorName||r.contractorRaw)===value)?.contractorName||value})),
 personnel:unique(records.flatMap(r=>personnelNames(state,r))).map(value=>({value,label:value}))
};}
function advancedFilterHTML(){const options=advancedFilterOptions(),active=advancedFilterFields.filter(([key])=>operationalAdvancedFilters[key]);return `<details class="advanced-filter-menu" ${active.length?'open':''}><summary class="btn" aria-label="แสดงตัวกรองเพิ่มเติม">ตัวกรองเพิ่มเติม${active.length?` <span class="filter-count">${active.length}</span>`:''}</summary><div class="advanced-filter-panel"><div class="advanced-filter-grid">${advancedFilterFields.map(([key,label])=>`<label class="field">${label}<select data-advanced-filter="${key}"><option value="">ทั้งหมด</option>${options[key].map(option=>`<option value="${esc(option.value)}" ${operationalAdvancedFilters[key]===option.value?'selected':''}>${esc(option.label)}</option>`).join('')}</select></label>`).join('')}</div>${active.length?`<div class="active-filter-chips" aria-label="ตัวกรองที่ใช้อยู่">${active.map(([key,label])=>`<button type="button" data-clear-advanced="${key}" class="filter-chip" aria-label="ล้าง${label}"><span>${label}: ${esc(options[key].find(x=>x.value===operationalAdvancedFilters[key])?.label||operationalAdvancedFilters[key])}</span>${svgIcon('close',14)}</button>`).join('')}<button type="button" class="btn" data-clear-advanced="all">ล้างทั้งหมด</button></div>`:''}</div></details>`;}
function mountAdvancedFilters(){if(view==='weekly'||view==='projects'){bindSharedContractTools();return;}if(view!=='p301')return;const host=view==='weekly'?$('#app .command-search-row'):view==='projects'?$('#app .registry-control-tools'):$('#app .p301-table-tools');if(!host||host.querySelector('.advanced-filter-menu'))return;host.insertAdjacentHTML('beforeend',advancedFilterHTML());host.querySelectorAll('[data-advanced-filter]').forEach(select=>select.onchange=()=>{operationalAdvancedFilters[select.dataset.advancedFilter]=select.value;if(select.dataset.advancedFilter==='workType')operationalAdvancedFilters.workCode='';page=1;render();});host.querySelectorAll('[data-clear-advanced]').forEach(button=>button.onclick=()=>{if(button.dataset.clearAdvanced==='all')for(const [key]of advancedFilterFields)operationalAdvancedFilters[key]='';else operationalAdvancedFilters[button.dataset.clearAdvanced]='';page=1;render();});}
const sortHead=(label,key,scope,sort)=>`<th aria-sort="${sort.key===key?(sort.dir===1?'ascending':'descending'):'none'}"><button type="button" class="sort-head" data-sort-scope="${scope}" data-sort-key="${key}" aria-label="เรียงตาม${label}"><span>${label}</span>${svgIcon('sort',15)}<span class="sort-direction" aria-hidden="true">${sort.key===key?(sort.dir===1?svgIcon('asc',14):svgIcon('desc',14)):''}</span></button></th>`;
const iconButton=(action,label,attribute,id)=>renderIconAction(action,attribute,id,{label,className:'icon-button pn-registry-action-icon'+(action==='delete'?' pn-registry-action-danger':'')});
function enrichRegistryRecord(r,sortedReports){if(!r)return null;const out=registryCurrent(state,r);const p=state.projects.find(p=>p.id===r.projectId);const reports=sortedReports||state.reports.filter(x=>x.end).sort((a,b)=>b.end.localeCompare(a.end));const latest=p?reports.find(x=>x.entries?.[p.id])?.entries[p.id]:null;for(const [target,k]of [['finalPaymentDate','paymentDate'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate']])if(!out[target])out[target]=latest?.[k]||(k==='paymentDate'?parsePaymentDate(latest?.note):'');out.contractorName=state.contractors.find(x=>x.id===r.contractorId)?.name||r.contractorRaw||'';return out;}
function findRegistryRecord(id){if(!id)return null;ensureRegistry(state);const r=state.contractRegistry.find(x=>x.id===id||x.projectId===id);return enrichRegistryRecord(r);}
const registryViewCache=new WeakMap();function registryVisibleRecords(){const key=year+'|'+funding,cache=registryViewCache.get(state)||new Map();if(cache.has(key))return cache.get(key);const sortedReports=state.reports.filter(x=>x.end).sort((a,b)=>b.end.localeCompare(a.end));const rows=registryRecords(state,year,funding).map(r=>enrichRegistryRecord(r,sortedReports));cache.set(key,rows);registryViewCache.set(state,cache);return rows;}


const financeLabels=[['budgetAct','พ.ร.บ.'],['allocatedBudget','จัดสรร'],['poAmount','PO'],['carryBudget','เงินกันปีถัดไป'],['paidFiscal','เบิกจ่ายภายในปีงบประมาณ'],['paidCarry','เบิกจ่ายเงินกันปีถัดไป']];
const segmentFields=[['routeNumber','หมายเลขทางหลวง'],['controlSection','ตอนควบคุม'],['sectionName','ชื่อตอน'],['kmStart','กม.เริ่มต้น'],['kmEnd','กม.สิ้นสุด'],['direction','ฝั่งที่ทำงาน'],['workExtent','ลักษณะช่วงงาน'],['routeNote','หมายเหตุช่วงทาง']];
const segmentLinkFields=typeof HIGHWAY_SEGMENT_LINK_FIELDS!=='undefined'?HIGHWAY_SEGMENT_LINK_FIELDS:['highwaySectionId','highwayRouteId','highwaySectionLabel','highwayLinkedAt'];
function hwSegmentRegistryLists(){const reg=typeof highwayState==='object'?highwayState:null;const data=reg?.registryData||reg||{};return{routes:Array.isArray(data.routes)?data.routes:[],sections:Array.isArray(data.sections)?data.sections:[]};}
const contractWorkSides=Object.freeze([{value:'LT',label:'ซ้ายทาง'},{value:'RT',label:'ขวาทาง'},{value:'LT+RT',label:'ทั้งสองฝั่ง'}]);
function contractSegmentField(seg,index,key,label,direct){
 const name='seg_'+index+'_'+key,value=seg[key]||'';
 if(direct&&['routeNumber','controlSection','sectionName'].includes(key))return '<input type="hidden" name="'+esc(name)+'" value="'+esc(value)+'">';
 if(key==='workExtent')return selectField(label,name,[{value:'',label:'ช่วงที่ทำงานจริง'},{value:'coverage',label:'ช่วงครอบคลุม (ไม่ระบุ กม. ย่อย)'}],value);
 if(key==='direction'){
  const options=[{value:'',label:'ยังไม่ระบุฝั่ง'},...contractWorkSides];
  if(value&&!options.some(option=>option.value===value))options.push({value,label:'ค่าเดิม: '+value});
  return selectField('ฝั่งที่ทำงาน',name,options,value);
 }
 return field(label,name,value,'text');
}

function contractChildActions(index){
 return '<td class="management-column"><div class="row-actions">'+['detail','edit','delete'].map(action=>renderModalAction(action,{hook:'data-contract-child-'+action,value:index,iconOnly:true,className:'pn-icon-action'}).replace('<button ','<button data-pn-icon-action="'+action+'" ')).join('')+'</div></td>';
}
function contractChildTable(key,headings,add,tableClass='',label=''){
 const responsive=key!=='extensions',headingTag=key==='extensions'?'h3':'h4',button=renderModalAction('add',{hook:'data-contract-child-add',label:add,className:'pn-management-action contract-child-add'}).replace('<button ','<button data-pn-command-tone="add" ');
 return '<section class="registry-section '+(key==='extensions'?'extension-records':'')+'" data-contract-child-table="'+key+'"'+(responsive?' data-contract-child-responsive':'')+'>'+(label?'<'+headingTag+'>'+esc(label)+'</'+headingTag+'>':'')+(responsive?button:'')+'<div class="table-density">'+(responsive?'':button)+'</div><div class="table-scroll"><table class="'+tableClass+'" data-own-row-details data-contract-child-managed><thead><tr>'+headings.map(h=>'<th scope="col">'+h+'</th>').join('')+'<th scope="col">จัดการ</th></tr></thead><tbody></tbody></table></div><div hidden data-contract-child-values></div></section>';
}
function placeContractChildAdd(section,reset=false){
 if(!section?.hasAttribute('data-contract-child-responsive'))return;
 const add=section.querySelector('[data-contract-child-add]'),footer=section.querySelector('[data-contract-add-footer]'),table=section.querySelector('table'),rows=[...table.tBodies[0].rows];
 const last=(!reset&&matchMedia('(max-width:640px)').matches)?rows.findLast(row=>row.style.display!=='none'&&!row.hidden):null;
 if(last&&footer?.parentElement===last)return;
 if(footer){section.querySelector('h4').after(add);footer.remove();}
 if(last){const cell=last.insertCell();cell.dataset.contractAddFooter='';cell.colSpan=table.tHead.rows[0].cells.length;cell.append(add);}
}
function segmentsEditorHTML(){return '<div class="route-editor">'+contractChildTable('segments',['สาย / ช่วง',...segmentFields.slice(0,6).map(([,label])=>label)],'เพิ่มช่วงทาง','segment-edit-table','ช่วงทาง')+'</div>';}
function personnelEditorHTML(){return '<div class="personnel-editor"><datalist id="personnel-full-names">'+state.supervisors.map(p=>'<option value="'+esc(p.name)+'"></option>').join('')+'</datalist>'+[['inspection','คณะกรรมการตรวจรับพัสดุ','เพิ่มกรรมการ'],['supervision','ผู้ควบคุมงาน','เพิ่มผู้ควบคุมงาน']].map(([key,label,add])=>contractChildTable(key,['ลำดับ','ชื่อ–สกุล','ตำแหน่ง','บทบาท'],add,'personnel-edit-table',label)).join('')+'<p class="hint">ตำแหน่ง ลำดับ และบทบาทเก็บเฉพาะสัญญานี้</p></div>';}
function extensionRowsHTML(){return contractChildTable('extensions',['ครั้งที่','สิ้นสุดเดิม','ประเภท','จำนวนวัน','สิ้นสุดหลังปรับ'],'เพิ่มรายการ','','บันทึกการขยาย / ลดอายุสัญญา');}
function openContractChild(opener,{title,markup='',setup,save,remove,removeMessage,facts}){
 const parent=$('#modal'),dialog=document.createElement('dialog');dialog.dataset.contractChildPopup='';dialog.className='pn-action-confirmation';
 const closeIcon=renderModalAction('close',{hook:'data-contract-child-cancel',iconOnly:true});
 dialog.setAttribute('aria-labelledby','contract-child-title');
 dialog.innerHTML='<div class="dialog-head"><h2 id="contract-child-title">'+esc(title)+'</h2>'+closeIcon+'</div><div class="dialog-body">'+(facts?rowFactsHTML(facts)+'<div class="dialog-actions">'+renderModalAction('close',{hook:'data-contract-child-cancel'})+'</div>':'<form><div class="form-grid">'+markup+'</div><p class="form-error" role="alert"></p><div class="dialog-actions">'+renderModalAction('cancel',{hook:'data-contract-child-cancel'})+(remove?renderModalAction('delete',{hook:'data-contract-child-remove'}):'')+renderModalAction('save',{hook:'data-contract-child-save',type:'submit'})+'</div></form>')+'</div>';
 let busy=false;
 const fallback=opener.closest('[data-contract-child-table]')?.querySelector('[data-contract-child-add]');
 const restore=()=>{if(!parent.open)return;(opener.isConnected&&!opener.matches(':disabled')?opener:fallback)?.focus({preventScroll:true});};
 const cleanup=()=>{dialog.removeEventListener('close',cleanup);parent.removeEventListener('close',cleanup);if(dialog.open)dialog.close();dialog.remove();restore();};
 parent.addEventListener('close',cleanup,{once:true});dialog.addEventListener('close',cleanup,{once:true});
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy&&facts)cleanup();});
 dialog.querySelectorAll('[data-contract-child-cancel]').forEach(button=>button.onclick=()=>{if(!busy)cleanup();});
 parent.append(dialog);dialog.showModal();const form=dialog.querySelector('form');if(!form)return;
 bindThaiDates(form);setup?.(form);bindClearSearches(form);
 const perform=async(action,button,prepare)=>{
  if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');const error=form.querySelector('.form-error');error.textContent='';
  try{const apply=prepare();const danger=action==='ลบ';if(!await askActionConfirmation(dialog,{kind:danger?'delete':'save',title:'ยืนยัน'+action,message:'<p>'+esc(danger?removeMessage:'เก็บรายการไว้ในฉบับแก้ไข เมื่อพร้อมแล้วให้กดบันทึกสัญญา')+'</p>',confirmText:'ยืนยัน'+action,danger,opener:button}))return;if(!parent.open||!dialog.open)return;apply();cleanup();}
  catch(err){error.textContent=err.message;}
  finally{busy=false;dialog.removeAttribute('aria-busy');}
 };
 form.onsubmit=e=>{e.preventDefault();const button=form.querySelector('[data-contract-child-save]');void perform('บันทึก',button,()=>save(form));};
 const del=form.querySelector('[data-contract-child-remove]');if(del)del.onclick=()=>perform('ลบ',del,()=>remove);
}
function contractSegmentPopup(seg,index,direct){
 const prefix='seg_'+index+'_',hidden=(key,value)=>'<input type="hidden" name="'+key+'" value="'+esc(value??'')+'">';
 const markup='<label class="field">สายทางจากทะเบียน<select data-reg-route></select></label><label class="field">ตอนควบคุมจากทะเบียน<select data-reg-section></select></label><p class="hint" data-contract-section-waiting role="status" hidden>รอเลือกตอนควบคุม</p><p class="hint" data-contract-section-derived role="status" hidden>แสดงตามข้อมูลช่วงทางที่ตรงกับทะเบียนปัจจุบัน โดยไม่ได้บันทึกการจับคู่เพิ่ม</p>'+segmentFields.map(([k,l])=>contractSegmentField(seg,index,k,l,direct)).join('')+segmentLinkFields.map(k=>hidden(prefix+k,seg[k])).join('')+(direct?hidden(prefix+'requireSection','1'):'');
 const setup=form=>{
  const route=form.querySelector('[data-reg-route]'),section=form.querySelector('[data-reg-section]'),syncChoices=mountContractNativeChoices(form,'span'),value=k=>form.elements[prefix+k],active=x=>(x.isActive??x.is_active)!==false;
  const waiting=form.querySelector('[data-contract-section-waiting]');let choosing=false;const showWaiting=()=>{waiting.hidden=!(choosing&&route.value&&!value('highwaySectionId').value);};const clearLink=()=>segmentLinkFields.forEach(k=>{value(k).value='';});
  const fill=(select,list,label,chosen)=>{select.replaceChildren(new Option(label,''),...list);select.value=chosen??'';if(select.selectedIndex<0)select.selectedIndex=0;};
  const refresh=(routeId=value('highwayRouteId').value,sectionId=value('highwaySectionId').value)=>{
   const registry=highwayState.isSyntheticFallback?{routes:[],sections:[]}:hwSegmentRegistryLists(),routes=registry.routes.filter(active);
   const inferred=!choosing&&!sectionId?resolveImportedContractSection({...Object.fromEntries(['routeNumber','controlSection','sectionName','kmStart','kmEnd'].map(k=>[k,value(k).value===String(seg[k]??'')?seg[k]:value(k).value])),highwayRouteId:routeId},registry):null;
   const linked=inferred??registry.sections.find(x=>String(x.id)===sectionId),current=routes.find(x=>String(x.id)===(routeId||String(linked?.routeId??linked?.route_id??'')));
   form.querySelector('[data-contract-section-derived]').hidden=!inferred;
   fill(route,routes.map(x=>new Option('ทล.'+(x.routeCode??x.route_code)+' · '+(x.officialName??x.official_name??''),String(x.id))),'เลือกสายทาง',current?.id);
   const children=registry.sections.filter(x=>current&&active(x)&&String(x.routeId??x.route_id)===route.value);
   fill(section,children.map(x=>new Option(formatControlSectionOption(x,current.routeCode??current.route_code),String(x.id))),'เลือกตอนควบคุม',inferred?.id??sectionId);section.disabled=!children.length;syncChoices();showWaiting();
  };
  const resetIdentity=()=>{if(direct)for(const k of ['routeNumber','controlSection','sectionName'])value(k).value='';clearLink();};
  route.onchange=()=>{choosing=true;const id=route.value;resetIdentity();refresh(id,'');};
  section.onchange=()=>{choosing=true;const {routes,sections}=hwSegmentRegistryLists(),rt=routes.find(x=>active(x)&&String(x.id)===route.value),sc=sections.find(x=>active(x)&&String(x.id)===section.value&&String(x.routeId??x.route_id)===route.value);if(!rt||!sc||highwayState.isSyntheticFallback){resetIdentity();showWaiting();return;}for(const [k,v]of Object.entries({routeNumber:rt.routeCode??rt.route_code,controlSection:sc.sectionCode??sc.section_code,sectionName:sc.sectionName??sc.section_name}))value(k).value=v??'';const source=segmentsFromForm(new FormData(form))[0]||{};const next=computeReversibleSectionLink(source,sc,rt);segmentLinkFields.forEach(k=>{value(k).value=next?.[k]||'';});form.querySelector('[data-contract-section-derived]').hidden=true;showWaiting();};
  if(!direct)for(const k of ['routeNumber','controlSection','sectionName','kmStart','kmEnd'])value(k).oninput=()=>{if(k==='routeNumber'||k==='controlSection')clearLink();if(!value('highwaySectionId').value){choosing=false;refresh();}};
  refresh();if(!highwayState?.loaded)void loadHighwayRegistry({silent:true}).then(()=>{if(form.isConnected&&!route.value)refresh();});
 };return {markup,setup};
}
const contractPersonLabels={inspection:'คณะกรรมการตรวจรับพัสดุ',supervision:'ผู้ควบคุมงาน'};
const contractPersonDuties=group=>group==='inspection'?['ประธาน','กรรมการ']:['ผู้ควบคุมงาน','ผู้ช่วยผู้ควบคุมงาน'];
function contractPersonPopup(member,group,people){
 const ordinal=member.ordinal||people[group].length+1;
 return {markup:selectField('ประเภทบุคลากร','group',Object.entries(contractPersonLabels).map(([value,label])=>({value,label})),group)+field('ลำดับ','ordinal',ordinal,'number','required min="1" step="1"')+field('ชื่อ–สกุล','name',member.name||'','text','required list="personnel-full-names"')+field('ตำแหน่ง','position',member.position||'')+selectField('บทบาท','duty',contractPersonDuties(group),member.duty||personnelDuty(group,ordinal)),setup:form=>{const {group,ordinal,name,position,duty}=form.elements,syncChoices=mountContractNativeChoices(form,'person');const fill=()=>{const match=state.supervisors.find(p=>p.name===name.value.trim());if(match?.position&&!position.value.trim())position.value=match.position;};name.oninput=fill;name.onchange=fill;group.onchange=()=>{ordinal.value=people[group.value].length+1;duty.replaceChildren(...contractPersonDuties(group.value).map(x=>new Option(x,x)));duty.value=personnelDuty(group.value,+ordinal.value);syncChoices();};}};
}
function bindContractChildTables(form,record,draft){
 const parent=form.closest('dialog'),keyOf=section=>section.dataset.contractChildTable,extensionBase=()=>({...record,end:form.elements.end.value||record.end});
 const config={
  segments:{rows:draft.segments,label:'ช่วงทาง',facts:(row,i)=>[['สาย / ช่วง','สาย / ช่วงที่ '+(i+1)],...segmentFields.map(([key,label])=>[label,contractSegmentDisplay(inferSegmentDirectionSide,key,row[key])])],display:(row,i)=>['สาย / ช่วงที่ '+(i+1),...segmentFields.slice(0,6).map(([key])=>contractSegmentDisplay(inferSegmentDirectionSide,key,row[key]))],edit:(row,i,added,done)=>({...contractSegmentPopup(row,i,added||!!row.requireSection),save:child=>{const fd=new FormData(child);validateNewContractSegmentLinks(fd);const next=segmentsFromForm(fd)[0];if(!next)throw Error('กรุณากรอกช่วงงาน');return ()=>done({...next,requireSection:added||!!row.requireSection});}})},
  extensions:{rows:draft.extensions,label:'การปรับอายุสัญญา',display:(x,i)=>[x.sequence||i+1,fmt(x.previousEnd||''),x.type==='reduce'||x.type==='ลด'?'ลด':'ขยาย',x.days,fmt(x.end||'')],edit:(row,i,added,done)=>{
   const sequence=row.sequence||Math.max(0,...draft.extensions.map(x=>Number(x.sequence)||0))+1,days=Math.abs(Number(row.days)||7),type=row.type==='reduce'||row.type==='ลด'?'reduce':'extend';
   const preview=(seq,t,d)=>recalculateExtensionChain(extensionBase(),[...draft.extensions.filter((_,idx)=>idx!==i),{id:'preview',sequence:seq,type:t,days:d,approved:true}]).extensions.find(x=>x.id==='preview');
   const initial=preview(sequence,type,days);
   return {markup:(!added&&!row.approved?'<p class="hint">เมื่อยืนยันและบันทึกสัญญา ระบบจะนับรายการที่รออนุมัตินี้ในอายุสัญญา</p>':'')+field('ครั้งที่','sequence',sequence,'number','required min="1" step="1"')+field('วันสิ้นสุดสัญญาเดิม','previousEnd',initial.previousEnd,'date','readonly')+selectField('ประเภทการปรับ','type',[{value:'extend',label:'ขยาย'},{value:'reduce',label:'ลด'}],type)+field('จำนวนวัน','days',days,'number','required min="1" step="1"')+field('วันสิ้นสุดหลังขยาย / ลด','end',initial.end,'date','readonly'),setup:child=>{mountContractNativeChoices(child,'extension');const update=()=>{const x=preview(+child.elements.sequence.value,child.elements.type.value,+child.elements.days.value);for(const k of ['previousEnd','end']){const input=child.elements[k];input.value=x[k];input.dispatchEvent(new Event('change'));}};child.oninput=e=>{if(['sequence','days'].includes(e.target.name))update();};child.elements.type.onchange=update;},save:child=>{const fd=new FormData(child),sequence=+fd.get('sequence'),days=+fd.get('days'),type=fd.get('type');if(!Number.isInteger(sequence)||sequence<1||!Number.isInteger(days)||days<1)throw Error('ครั้งที่และจำนวนวันต้องเป็นจำนวนเต็มบวก');if(draft.extensions.some((x,idx)=>idx!==i&&Number(x.sequence)===sequence))throw Error('ครั้งที่ซ้ำ');return ()=>done({...row,id:row.id||uid(),sequence,type,days,reference:row.reference??'',approved:true});}};
  }}
 };
 for(const group of Object.keys(contractPersonLabels))config[group]={rows:draft.people[group],label:contractPersonLabels[group],display:x=>[x.ordinal,x.name,x.position||'ยังไม่ระบุ',x.duty],edit:(row,i,added,done)=>({...contractPersonPopup(row,group,draft.people),save:child=>{const fd=new FormData(child),target=String(fd.get('group')),ordinal=+fd.get('ordinal'),name=String(fd.get('name')).trim();if(!name||ordinal<1||!Number.isInteger(ordinal))throw Error('กรุณาระบุชื่อ–สกุลและลำดับ');if(draft.people[target].some((x,idx)=>(target!==group||idx!==i)&&x.ordinal===ordinal))throw Error('ลำดับบุคลากรซ้ำในประเภทเดียวกัน');return ()=>done({name,ordinal,position:String(fd.get('position')).trim(),duty:String(fd.get('duty'))},target);}})};
 const serialize=(prefix,keys,row)=>keys.map(k=>'<input type="hidden" name="'+prefix+k+'" value="'+esc(row[k]??'')+'">').join('');
 const paint=section=>{
  const key=keyOf(section),{rows,display}=config[key],body=section.querySelector('tbody'),n=section.querySelector('thead tr').cells.length;
  placeContractChildAdd(section,true);
  body.innerHTML=rows.map((row,i)=>{const cells=display(row,i);return '<tr>'+cells.map((value,j)=>j===0?'<th scope="row">'+esc(value??'')+'</th>':'<td>'+esc(value??'')+'</td>').join('')+contractChildActions(i)+'</tr>';}).join('')||'<tr><td colspan="'+n+'" class="empty">ยังไม่มีรายการ</td></tr>';
  section.querySelector('[data-contract-child-values]').innerHTML=key==='segments'?rows.map((x,i)=>serialize('seg_'+i+'_',[...segmentFields.map(([k])=>k),...segmentLinkFields,...(x.requireSection?['requireSection']:[])],x)).join(''):key==='extensions'?'':rows.map((x,i)=>serialize('person_'+key+'_'+i+'_',['group','name','position','ordinal','duty'],{...x,group:key})).join('');
  refreshReadTableRows.get(body.closest('table'))?.();mountResponsiveRows(section);placeContractChildAdd(section);
 };
 const sections=[...parent.querySelectorAll('[data-contract-child-table]')],sectionFor=key=>sections.find(x=>keyOf(x)===key);
 const compact=matchMedia('(max-width:640px)'),moveAdd=()=>sections.filter(section=>section.isConnected).forEach(section=>placeContractChildAdd(section));compact.addEventListener('change',moveAdd);parent.addEventListener('close',()=>compact.removeEventListener('change',moveAdd),{once:true});

 const syncPeople=key=>config[key].rows.sort((a,b)=>a.ordinal-b.ordinal).forEach((row,index)=>row.ordinal=index+1);
 const repaint=key=>paint(sectionFor(key));
 for(const section of sections){paint(section);section.addEventListener('click',event=>{
  const button=event.target.closest('button[data-contract-child-add],button[data-contract-child-detail],button[data-contract-child-edit],button[data-contract-child-delete]');if(!button)return;
  const key=keyOf(section),{rows,label,display,facts,edit}=config[key],added=button.hasAttribute('data-contract-child-add'),i=added?rows.length:+(button.dataset.contractChildDetail??button.dataset.contractChildEdit??button.dataset.contractChildDelete),row=rows[i]||{},stableOpener=section.querySelector('[data-contract-child-add]');
  if(button.hasAttribute('data-contract-child-detail')){const heads=[...section.querySelectorAll('thead th')];openContractChild(button,{title:'รายละเอียด'+label,facts:facts?.(row,i)||display(row,i).map((v,j)=>[heads[j].textContent,v])});return;}
  const update=(next,target=key)=>{if(added)config[target].rows.push(next);else if(target===key)rows[i]=next;else{rows.splice(i,1);config[target].rows.push(next);}if(target!==key){syncPeople(target);repaint(target);}if(key==='extensions'){draft.extensions.splice(0,draft.extensions.length,...recalculateExtensionChain(extensionBase(),draft.extensions).extensions);draft.extensionsChanged=true;}else if(key!=='segments')syncPeople(key);repaint(key);};
  const removal=()=>{rows.splice(i,1);if(key==='extensions'){draft.extensions.splice(0,draft.extensions.length,...recalculateExtensionChain(extensionBase(),draft.extensions).extensions);draft.extensionsChanged=true;}else if(key!=='segments'){rows.forEach((x,index)=>{x.ordinal=index+1;x.duty=personnelDuty(key,index+1);});}repaint(key);stableOpener.focus({preventScroll:true});};
  const removeMessage=(key in contractPersonLabels?'นำออกจากสัญญานี้เท่านั้น ไม่ลบบุคคลจากข้อมูลพื้นฐาน':'นำรายการออกจากฉบับแก้ไข')+' จะมีผลเมื่อกดบันทึกสัญญา';
  if(button.hasAttribute('data-contract-child-delete')){void askActionConfirmation(parent,{kind:'delete',title:'ยืนยันลบ'+label,message:'<p>'+esc(removeMessage)+'</p>',confirmText:'ยืนยันลบ',danger:true,opener:button}).then(ok=>{if(ok&&parent.open&&section.isConnected)removal();});return;}
  openContractChild(button,{title:(added?'เพิ่ม':'แก้ไข')+label,...edit(row,i,added,update),remove:!added&&removal,removeMessage});
 });}
}

function personnelImportDialog(){let records=[],preview=[],sourceName='';modal('นำเข้าคณะกรรมการตรวจรับพัสดุและผู้ควบคุมงาน · ก-4',`<form id="personnel-import"><p class="hint">อ่านเฉพาะรายชื่อคณะกรรมการตรวจรับพัสดุและผู้ควบคุมงาน จับคู่ ID Code ในปีและกลุ่มงบที่เลือก ไม่ทับรหัสงานหรือข้อมูลสัญญาจาก ก-3 แยกชื่อ ตำแหน่งในวงเล็บ และลำดับ กำหนดประธาน/กรรมการและผู้ควบคุม/ผู้ช่วยตามลำดับ ชื่อเดิมใช้คีย์เดิม</p><div class="form-grid">${selectField('กลุ่มงบ','funding',state.fundingSources.map(x=>({value:x.id,label:x.name})),funding)}${selectField('ปีงบประมาณ','year',[...state.years].sort((a,b)=>b-a),year)}<label class="field wide">ไฟล์ ก-4 (.xlsx)<input id="personnel-file" type="file" accept=".xlsx" required></label></div><button class="btn primary" id="read-personnel" type="button">อ่านและตรวจรายชื่อ</button><div id="personnel-preview"></div><p class="form-error" role="alert"></p></form>`);const form=$('#personnel-import');mountNativeSmartChoice(form.elements.funding,'personnel-import-funding','กลุ่มงบ');mountNativeSmartChoice(form.elements.year,'personnel-import-year','ปีงบประมาณ');$('#read-personnel').onclick=async()=>{const b=$('#read-personnel');b.disabled=true;try{const file=$('#personnel-file').files[0];if(!file)throw Error('เลือกไฟล์ ก-4 ก่อน');records=(await readG3Workbook(await file.arrayBuffer(),'personnel')).records;sourceName=file.name;if(await ensureImportScope(form))show();}catch(e){showFormError(form,e.message);}finally{b.disabled=false;}};const show=()=>{preview=previewPersonnelImport(state,records,+form.elements.year.value,form.elements.funding.value);$('#personnel-preview').innerHTML=`<div class="notice">อ่าน ${preview.length} โครงการ (มีปัญหา ${preview.filter(x=>x.errors.length).length}, เปลี่ยน ${preview.filter(x=>x.changes.length&&!x.errors.length).length})</div><div class="table-scroll"><table data-selection-key="import-personnel" data-selection-ids="${esc(JSON.stringify(preview.map(x=>String(x.index))))}"><thead><tr><th>ID Code / สัญญา</th><th>คณะกรรมการตรวจรับพัสดุ</th><th>ผู้ควบคุมงาน</th><th>ผลตรวจ</th></tr></thead><tbody>${preview.map(x=>`<tr data-select-id="${x.index}"><td>${esc(x.record.sourceId)}<br>${esc(x.record.contract)}</td><td>${x.record.committeeMembers.map(a=>esc(a.ordinal+'. '+a.name+' ('+(a.position||'ยังไม่ระบุตำแหน่ง')+', '+a.duty+')')).join('<br>')}</td><td>${x.record.supervisorMembers.map(a=>esc(a.ordinal+'. '+a.name+' ('+(a.position||'ยังไม่ระบุตำแหน่ง')+', '+a.duty+')')).join('<br>')}</td><td>${esc(x.errors.join(', ')||(!x.changes.length?'เหมือนเดิม (ไม่เขียนซ้ำ)':'พร้อมอัปเดต'))}${!x.errors.length?csvChangeHTML(x.changes,state):''}</td></tr>`).join('')}</tbody></table></div><div class="dialog-actions"><button type="button" class="btn primary" id="commit-personnel">นำเข้ารายชื่อและเชื่อมสัญญา</button></div>`;tableSelections.delete('import-personnel');mountSelections();$('#personnel-preview [data-selection-export]')?.remove();$('#commit-personnel').onclick=()=>commitCSVForm($('#commit-personnel'),async()=>{const chosen=selectionFor('import-personnel',preview.map(x=>String(x.index)));let result;await mutate('นำเข้าคณะกรรมการและผู้ควบคุมงาน',s=>{const before=cloneForMutation(s);result=applyPersonnelImport(s,preview,chosen);Object.assign(s,result.state);if(result.updated)captureImportResult(s,'contractRegistry',before,sourceName);},{format:'XLSX',fileName:sourceName});$('#modal').close();render();toast(`เชื่อม ${result.updated} สัญญา · บุคคลใหม่ ${result.created} · เติมตำแหน่ง ${result.updatedPeople||0} · เหมือนเดิม ${result.unchanged}`);},e=>showFormError(form,e.message));};form.elements.year.onchange=form.elements.funding.onchange=async()=>{try{if(await ensureImportScope(form)&&records.length)show();}catch(e){showFormError(form,e.message);}};$('#personnel-file').onchange=()=>{records=[];preview=[];$('#personnel-preview').innerHTML='';};}

function personnelLibraryDialog(role='inspection'){const people=state.supervisors.filter(x=>x.personRoles?.includes(role));modal(role==='inspection'?'ข้อมูลพื้นฐาน · คณะกรรมการตรวจรับพัสดุ':'ข้อมูลพื้นฐาน · ผู้ควบคุมงาน',`<p class="hint">ชื่อเต็มใช้เชื่อมหลายสัญญา โดยไม่สร้างบุคคลซ้ำ</p><button class="btn" type="button" id="export-personnel-library">ส่งออกรายชื่อ CSV</button><div class="table-scroll"><table><thead><tr><th>ชื่อบุคคล</th><th>ตำแหน่งปัจจุบัน</th><th>สัญญาที่เกี่ยวข้อง</th><th>จัดการ</th></tr></thead><tbody>${people.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.position||'ยังไม่ระบุ')}</td><td>${state.contractRegistry.filter(r=>(role==='inspection'?r.committeeIds:r.supervisorIds)?.includes(p.id)).length}</td><td><button class="btn" type="button" data-edit-library-person="${esc(p.id)}">แก้ไข</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty">ยังไม่มีรายชื่อ นำเข้าแบบ ก-4 เพื่อเพิ่มได้</td></tr>'}</tbody></table></div>`);$$('[data-edit-library-person]').forEach(b=>b.onclick=()=>{const person=state.supervisors.find(p=>p.id===b.dataset.editLibraryPerson);modal('แก้ไขข้อมูลบุคลากร',`<form>${field('ชื่อ–สกุล','name',person.name,'text','required')}${field('ตำแหน่งปัจจุบัน','position',person.position||'')}${buttons()}</form>`,f=>mutate('แก้ไขบุคลากร',s=>{const p=s.supervisors.find(p=>p.id===person.id),name=String(f.get('name')).trim();if(s.supervisors.some(x=>x.id!==p.id&&x.name===name))throw Error('ชื่อซ้ำ');p.name=name;p.position=String(f.get('position')||'').trim();updateMasterReferences(s,'supervisors',p);}));});$('#export-personnel-library').onclick=()=>{download(masterCSV({...state,supervisors:people},'supervisors'),'คณะกรรมการตรวจรับพัสดุ.csv','text/csv;charset=utf-8');void logActivity('ส่งออกรายชื่อคณะกรรมการ CSV',[],{count:people.length});};}


function registryDelete(id,opener){return confirmRegistryHardDelete([id],{opener});}
function registryDetailDialog(id){const r=findRegistryRecord(id);if(!r)return;modal('รายละเอียดสัญญา',registryDetailHTML(state,r)+`<div class="dialog-actions record-actions">${renderModalAction('delete',{id:'detail-delete',label:'ลบสัญญา'})}${renderModalAction('close',{id:'detail-close',label:'ปิด'})}${renderModalAction('edit',{id:'detail-edit',label:'แก้ไขสัญญา',variant:'primary'})}</div>`);$('#modal').style.width='1040px';$('#detail-edit').onclick=()=>registryEditDialog(r.id);$('#detail-delete').onclick=e=>registryDelete(r.id,e.currentTarget);$('#detail-close').onclick=()=>$('#modal').close();$$('[data-toggle-detail-tools]').forEach(b=>b.onclick=()=>{const section=b.closest('section'),show=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(show));section.querySelectorAll('[data-detail-tools]').forEach(el=>el.hidden=!show);});const openChild=(key,action,index)=>{
 registryEditDialog(r.id);
 const section=$('#modal [data-contract-child-table="'+key+'"]');if(!section)return;
 if(action==='add'){section.querySelector('[data-contract-child-add]')?.click();return;}
 const manage=section.querySelector('[data-selection-mode]');
 if(manage?.getAttribute('aria-expanded')==='false')manage.click();
 if(!action){manage?.focus({preventScroll:true});section.scrollIntoView({block:'start'});return;}
 section.querySelector('[data-contract-child-'+action+'="'+index+'"]')?.click();
 };
 $$('[data-manage-people]').forEach(button=>button.onclick=()=>openChild(button.dataset.managePeople));
 $$('[data-open-route-editor]').forEach(button=>button.onclick=()=>openChild('segments','edit',+button.dataset.openRouteEditor));
 $$('[data-request-route-delete]').forEach(button=>button.onclick=()=>openChild('segments','delete',+button.dataset.requestRouteDelete));
 $('#detail-add-route')?.addEventListener('click',()=>openChild('segments','add'));
}

function registryMasterField(label,name,key,value,required=false,placeholder=''){return `<label class="field"><span>${label}${required?' <em class="req-mark" aria-hidden="true">*</em>':''}</span><div class="master-control"><input name="${name}" value="${esc(value||'')}" ${required?'required':''} ${placeholder?`placeholder="${esc(placeholder)}"`:''} list="registry-list-${key}" autocomplete="off" data-master-key="${key}"><button type="button" class="btn inline-add pn-management-action" data-registry-add-master="${key}" hidden>${miniIcon('add')}<span>เพิ่มชื่อนี้</span></button></div><datalist id="registry-list-${key}"></datalist></label>`;}

function registryWorkCodeField(value){
 return smartChoiceField('รหัสงาน','registry-work-code','workCode',value,'','data-master-key="workCodes"');
}
const registrySaveReconciliation=new Set();function lockRegistrySave(form){if(!form)return;form.setAttribute('data-save-reconciliation','');[...form.elements].find(x=>x.type==='submit')?.setAttribute('disabled','');const message=document.createElement('p');message.className='form-error';message.setAttribute('role','status');form.append(message);{const link=document.createElement('a');link.href=location.href;link.target='_blank';link.rel='noopener';link.textContent='เปิดทะเบียนสัญญาในแท็บใหม่';message.replaceChildren('ยังยืนยันผลบนฐานข้อมูลไม่ได้ เก็บฟอร์มนี้ไว้ แล้วตรวจสัญญาในปีและกลุ่มงบเดิมก่อนบันทึกอีกครั้ง: ',link);}}function registryEditDialog(id){const saveKey=id||'add:'+year+':'+funding,existing=findRegistryRecord(id),r=existing||{id:'REG-'+uid(),year,funding,start:today(),end:today(),duration:90,extensions:[]};const childDraft={segments:clone(r.segments||[]),extensions:clone(r.extensions||[]),people:Object.fromEntries(Object.keys(contractPersonLabels).map(key=>[key,clone(assignmentDetails(state,r,key))]))};const masterName=(key,id)=>state[key].find(x=>x.id===id)?.name||'';const sec=(num,sid,title,desc,body)=>`<section class="form-section-card" id="cf-sec-${sid}" data-form-section tabindex="-1"><header class="form-section-head"><span class="form-step-badge" aria-hidden="true">${num}</span><div><h3>${title}</h3>${desc?`<p class="form-section-desc">${desc}</p>`:''}</div></header>${body}</section>`;const navItems=[['1','โครงการ'],['2','สัญญาและเวลา'],['3','งบประมาณ'],['4','เบิกจ่าย'],['5','ส่งมอบ/ตรวจรับ'],['6','ผู้รับจ้าง/บุคลากร'],['7','ช่วงทาง/ปริมาณ'],['8','หมายเหตุ']];modal(existing?'แก้ไขสัญญา · '+r.contract:'เพิ่มสัญญาใหม่',`<form id="contract-form" novalidate${existing?' data-confirm-save':''}><div class="form-guide-banner"><p class="hint">ช่องที่มีเครื่องหมาย <em class="req-mark">*</em> จำเป็นต้องกรอก · วันที่แสดงเป็น พ.ศ. และบันทึกเป็น ค.ศ. อัตโนมัติ</p></div><nav class="form-section-rail" aria-label="ข้ามไปยังหมวดข้อมูล">${navItems.map(([n,t],i)=>`<button type="button" class="btn form-nav-pill${i===0?' primary active':''}" aria-controls="cf-sec-${n}"${i===0?' aria-current="location"':''} data-form-jump="cf-sec-${n}">${n}. ${t}</button>`).join('')}</nav>${registryClassificationHTML(r)}${sec(1,'1','รายละเอียดโครงการ','เลือกหมวดงานด้านบนหรือกรอกรหัสงานและชื่องานเพื่อเชื่อมข้อมูลอัตโนมัติ',`<div class="form-grid">${field('ID Code จากแพลนเน็ต','sourceId',r.sourceId||'','text','placeholder="เช่น 69000123 (เว้นว่างได้)"')}${selectField('กลุ่มงบ','funding',state.fundingSources.map(x=>({value:x.id,label:x.name})),r.funding)}${selectField('ปีงบประมาณ','year',[...state.years].sort((a,b)=>b-a),r.year)}${registryWorkCodeField(r.workCode)}${registryMasterField('ประเภทงาน (เว้นว่างได้)','workTypeName','workTypes',masterName('workTypes',r.workTypeId),false,'เลือกประเภทงาน')}${registryMasterField('ลักษณะงาน / ชื่องาน','title','workNames',r.title,true,'พิมพ์หรือเลือกชื่องานตามสัญญา')}</div>`)}${sec(2,'2','สัญญาและระยะเวลา','ระบุเลขสัญญาและช่วงวันที่ตามสัญญา หากมีการขยายเวลา ให้ตรวจวันสิ้นสุดล่าสุดที่อนุมัติ',`<div class="form-grid">${field('เลขสัญญา *','contract',r.contract||'','text','required placeholder="เช่น ปน.1/2569"')}${field('วันที่ลงนาม','signedAt',r.signedAt||'','date')}${field('เริ่มต้นสัญญา *','start',r.start,'date','required')}${field('วันสิ้นสุดสัญญาล่าสุด *','end',r.end,'date','required')}${field('ระยะเวลาเดิม (วัน) *','duration',r.duration,'number','required min="1" step="1" placeholder="เช่น 90"')}</div>${existing?`<p class="hint">สิ้นสุดเดิม ${fmt(r.originalEnd||r.end)} · ขยายอนุมัติแล้ว ${(r.extensions||[]).filter(x=>x.approved).reduce((n,x)=>n+x.days,0)} วัน ใช้ปุ่มบันทึกการขยายสัญญาด้านล่างสำหรับเพิ่มการอนุมัติ</p>`:''}`)}${sec(3,'3','งบประมาณและวงเงิน','ระบุบัญชีงบประมาณและวงเงินเป็นตัวเลข (บาท) ไม่ต้องใส่เครื่องหมายจุลภาค',`<div class="form-grid">${registryMasterField('บัญชีงบประมาณ','budgetAccount','budgetAccounts',r.budgetAccount,false,'เช่น สป., สผ., สร.')}${['budgetAct','allocatedBudget'].map(k=>field(financeLabels.find(x=>x[0]===k)[1]+' (บาท)',k,r[k]??'','number','min="0" step="0.01" placeholder="0.00"')).join('')}${field('วงเงินค่างานตามสัญญา (บาท)','contractValue',r.contractValue??'','number','min="0" step="0.01" placeholder="0.00"')}${['poAmount','carryBudget'].map(k=>field(financeLabels.find(x=>x[0]===k)[1]+' (บาท)',k,r[k]??'','number','min="0" step="0.01" placeholder="0.00"')).join('')}</div>`)}${sec(4,'4','การเบิกจ่าย','บันทึกยอดเบิกจ่ายจริงและสถานะการเบิกจ่ายงวดสุดท้าย',`<div class="form-grid">${['paidFiscal','paidCarry'].map(k=>field(financeLabels.find(x=>x[0]===k)[1]+' (บาท)',k,r[k]??'','number','min="0" step="0.01" placeholder="0.00"')).join('')}${field('ยอดเบิกจ่ายรวมโครงการ (บาท)','actualCost',r.actualCost??'','number','min="0" step="0.01" placeholder="0.00"')}${field('เดือน / ปีเบิกจ่าย (ถ้าไม่ทราบวันที่)','paymentMonth',registryPaymentMonthFieldValue(r.paymentMonth),'text','placeholder="เช่น 12/2566"')}${field('วันที่เบิกเงินงวดสุดท้าย','finalPaymentDate',r.finalPaymentDate||'','date','aria-describedby="contract-payment-date-review"')}${selectField('สถานะเบิกจ่าย','payment',['รอส่งมอบงาน','รอเบิกจ่าย','เบิกจ่ายแล้ว'],r.payment||latestContractEntry(state,r)?.entry?.payment||'รอส่งมอบงาน')}</div><p id="contract-payment-date-review" class="hint" aria-live="polite">${esc(paymentDateReviewHint(r.paymentMonth,r.finalPaymentDate)||'วันที่เสนอไม่ใช่วันที่เบิกจ่ายจริง')}</p>`)}${sec(5,'5','ความก้าวหน้าและการส่งมอบ','ผลงานสะสมล่าสุด '+registryCurrent(state,r).currentActual+'% · ปรับผลงานรายสัปดาห์ได้ที่หน้าอัปเดตรายสัปดาห์',`<div class="form-grid">${field('วันส่งมอบงาน','deliveryDate',r.deliveryDate||'','date')}${field('วันตรวจรับงาน','acceptanceDate',r.acceptanceDate||'','date')}${field('วันที่หมดประกันตามสัญญา','warrantyExpiryDate',r.warrantyExpiryDate||'','date')}</div>`)}${sec(6,'6','ผู้รับจ้างและบุคลากร','ระบุชื่อผู้รับจ้าง คณะกรรมการตรวจรับพัสดุ และผู้ควบคุมงานของสัญญานี้',`${r.contractorNeedsReview?`<p class="notice">ชื่อผู้ดำเนินการตามต้นฉบับ: ${esc(r.contractorRaw)}</p>`:''}<div class="form-grid">${registryMasterField('ผู้รับจ้าง','contractorName','contractors',masterName('contractors',r.contractorId),true,'พิมพ์หรือเลือกชื่อผู้รับจ้าง')}</div>${personnelEditorHTML(r)}`)}${sec(7,'7','ช่วงทางและปริมาณงาน','ระบุปริมาณงานและสายทาง / กม. เพื่อเชื่อมโยงทะเบียนประวัติทรัพย์สินอัตโนมัติ',`<div class="form-grid">${field('ปริมาณงาน','quantity',r.quantity??'','number','min="0" step="0.0001" placeholder="เช่น 1.500"')}<label class="field">หน่วยนับ<div class="master-control"><input name="unit" list="registry-unit-options" value="${esc(r.unit||'')}" autocomplete="off" placeholder="เลือกหรือพิมพ์หน่วยนับ"></div><datalist id="registry-unit-options">${quantityUnits(state,r.unit).map(x=>`<option value="${esc(x.value||x)}">`).join('')}</datalist></label></div>${segmentsEditorHTML(r)}`)}${sec(8,'8','หมายเหตุและข้อมูลเพิ่มเติม','บันทึกข้อสังเกตหรือข้อมูลเพิ่มเติมของสัญญา',`<div class="form-grid">${field('หมายเหตุทะเบียน / รายงานล่าสุด','note',r.note||'','textarea')}${(state.settings.customFields||[]).map(c=>field(c.name,'extra_'+c.id,r.extras?.[c.id]||'')).join('')}</div><p class="hint">รายงานเก่าที่ปิดแล้วเก็บข้อมูล ณ สัปดาห์นั้นไว้ การแก้ทะเบียนใช้กับข้อมูลปัจจุบันและสัปดาห์ใหม่</p>`)}<p class="form-error" role="alert"></p><div class="dialog-actions">${existing?'<button type="button" class="btn danger" id="contract-delete">ลบสัญญา</button>':''}<button type="button" class="btn" data-cancel-contract>ยกเลิก</button><button type="submit" class="btn primary">บันทึกสัญญา</button></div></form>${existing?extensionRowsHTML(r):''}`,async f=>{let receipt='';const owner=$('#contract-form'),openedYear=year,openedFunding=funding,feedback=(phase,title,detail,progress)=>{if(view==='projects'&&year===openedYear&&funding===openedFunding&&owner?.isConnected&&owner.closest('dialog')?.open)operationFeedback(phase,{title,detail,progress});};feedback('loading','กำลังบันทึกสัญญา','กำลังตรวจข้อมูลสัญญา',0);try{const outcome=await mutate(existing?'แก้ไขทะเบียนสัญญา':'เพิ่มทะเบียนสัญญา',s=>{
 const n={...clone(existing?s.contractRegistry.find(x=>x.id===r.id):r),year:+f.get('year'),funding:String(f.get('funding'))};for(const k of ['sourceId','contract','title','workCode','budgetAccount','signedAt','start','end','unit','finalPaymentDate','deliveryDate','acceptanceDate'])n[k]=String(f.get(k)||'').trim();if(f.has('paymentMonth')){const raw=String(f.get('paymentMonth')||'').trim();if(raw!==registryPaymentMonthFieldValue(r.paymentMonth)){const month=parsePaymentMonth(raw);if(month!==canonicalPaymentMonth(r.paymentMonth))n.paymentMonth=month;}}for(const k of ['duration','contractValue','actualCost','quantity'])n[k]=f.get(k)===''?'':+f.get(k);
 n.extras={...r.extras};for(const c of(s.settings.customFields||[]))n.extras[c.id]=String(f.get('extra_'+c.id)||'');let newJob=false;for(const [key,input,link]of [['budgetAccounts','budgetAccount','budgetAccountId'],['workCodes','workCode','workCodeId'],['workNames','title','workNameId'],['workTypes','workTypeName','workTypeId'],['contractors','contractorName','contractorId'],['supervisors','supervisorName','supervisorId']]){const name=String(f.get(input)||'').trim(),recorded=['budgetAccounts','workCodes','workNames'].includes(key);if(recorded&&r[link]&&name===String(r[input]||'').trim()){n[link]=r[link];continue;}const same=s[key].filter(x=>x.name===name),matches=same.filter(x=>recorded?!x.archived&&!x.deletedAt:!x.archived||x.id===r[link]),item=matches[0];if(recorded&&(matches.length>1||name&&same.length&&!item))throw Error('ข้อมูลกลางซ้ำหรือถูกเก็บเข้าคลัง กรุณาเลือกรายการที่ใช้งานอยู่: '+name);if(name&&!item){const created={id:key.toUpperCase()+'-'+uid(),name};s[key].push(created);n[link]=created.id;if(key==='workNames')newJob=true;}else n[link]=item?.id||'';}
 if(!n.contractorId&&!n.contractorRaw)throw Error('เลือกผู้รับจ้าง หรือเพิ่มชื่อผู้รับจ้างก่อน');if(n.contractorId){const c=s.contractors.find(x=>x.id===n.contractorId);if(n.contractorRaw){const owners=contractorCandidates(s,n.contractorRaw).matches;if(!owners.some(x=>x.id!==c.id&&!x.needsNameReview))rememberContractorAlias(s,c.id,n.contractorRaw);}else n.contractorRaw=c.name;c.needsNameReview=false;}n.contractorNeedsReview=!n.contractorId;
 const warrantyExpiryDate=String(f.get('warrantyExpiryDate')||'');if(warrantyExpiryDate){if(!isValidISODate(warrantyExpiryDate))throw Error('กรุณาระบุวันที่หมดประกันให้ถูกต้อง');n.warrantyExpiryDate=warrantyExpiryDate;}else delete n.warrantyExpiryDate;n.note=String(f.get('note')||'');n.payment=String(f.get('payment')||'รอส่งมอบงาน');if(n.payment==='เบิกจ่ายแล้ว'&&(!n.finalPaymentDate||registryCurrent(s,r).currentActual<100))throw Error('เบิกจ่ายแล้วต้องมีผลงานสะสม 100% และวันที่เบิกจ่ายครบ');for(const key of ['budgetAct','allocatedBudget','poAmount','carryBudget','paidFiscal','paidCarry']){const raw=f.get(key);n[key]=raw===''?'':Number(raw);if(raw!==''&&(!Number.isFinite(n[key])||n[key]<0))throw Error('วงเงินต้องเป็นตัวเลขไม่ติดลบ');}validateNewContractSegmentLinks(f);n.segments=segmentsFromForm(f);if(childDraft.extensionsChanged)Object.assign(n,recalculateExtensionChain(n,childDraft.extensions));const members=personnelFromForm(f);for(const group of ['inspection','supervision'])setContractPersonnel(s,n,group,members[group]);if(r.personnelImported||n.supervisorIds?.length){n.supervisorId=n.supervisorIds?.[0]||'';n.supervisor=s.supervisors.find(x=>x.id===n.supervisorId)?.name||'';}const check=previewRegistryImport(s,[n],n.year,n.funding)[0];if(check.errors.length)throw Error(check.errors.join(', '));validateDates({deliveryDate:n.deliveryDate,acceptanceDate:n.acceptanceDate,paymentDate:n.finalPaymentDate,payment:n.finalPaymentDate?'เบิกจ่ายแล้ว':'รอเบิกจ่าย'});
 if(s.contractRegistry.some(x=>x.id!==n.id&&x.year===n.year&&(x.funding||'DOH')===n.funding&&contractKey(x.contract)===contractKey(n.contract)))throw Error('เลขสัญญาซ้ำในกลุ่มงบและปีนี้');const p=s.projects.find(x=>x.id===r.projectId);if(p&&s.reports.some(x=>x.entries[p.id])&&(p.year!==n.year||(p.funding||'DOH')!==n.funding))throw Error('สัญญามีรายงานแล้ว ไม่สามารถย้ายกลุ่มงบหรือปีได้');n.originalEnd=n.originalEnd||addDays(n.end,-(n.extensions||[]).filter(x=>x.approved).reduce((total,x)=>total+(x.type==='reduce'||x.type==='ลด'?-Math.abs(Number(x.days)||0):Math.abs(Number(x.days)||0)),0));n.updatedAt=new Date().toISOString();const i=s.contractRegistry.findIndex(x=>x.id===n.id);if(i<0)s.contractRegistry.push(n);else s.contractRegistry[i]=n;
 const job=newJob&&s.workNames.find(x=>x.id===n.workNameId);if(job){job.typeId=n.workTypeId;job.codeIds||=[];if(n.workCodeId&&!job.codeIds.includes(n.workCodeId))job.codeIds.push(n.workCodeId);}
 if(p){const projection=projectFromRegistry(s,n);s.projects[s.projects.findIndex(x=>x.id===p.id)]=projection;for(const draft of s.reports.filter(x=>!x.locked&&x.entries[p.id]).sort((a,b)=>b.end.localeCompare(a.end)).slice(0,1))syncDatesToEntry(draft.entries[p.id],n,r);}
 },undefined,()=>{if(String(f.get('warrantyExpiryDate')||'')!==String(r.warrantyExpiryDate||'')){historyToken++;historyPayload=null;historyLoading=false;historyError='';}},undefined,false,stage=>{receipt=stage;if(stage==='request')feedback('loading','กำลังบันทึกสัญญา','กำลังรอผลจากฐานข้อมูล…');if(stage==='acknowledged')feedback('loading','บันทึกบนฐานข้อมูลแล้ว','กำลังอัปเดตทะเบียนสัญญา…');});if(outcome==='acknowledged')feedback('success','บันทึกสัญญาสำเร็จ','ครบ 100% · อัปเดตทะเบียนสัญญาแล้ว');else if(outcome==='queued')feedback('notice','บันทึกบนเครื่องแล้ว','รอส่งฐานข้อมูลเมื่อเชื่อมต่อ');else feedback('notice','ไม่มีข้อมูลเปลี่ยนแปลง','ไม่ได้ส่งคำขอบันทึก');}catch(error){if(receipt==='acknowledged'){feedback('notice','บันทึกบนฐานข้อมูลแล้ว','แสดงทะเบียนล่าสุดไม่สำเร็จ กรุณาโหลดหน้าใหม่โดยไม่ต้องบันทึกซ้ำ');return;}if(receipt==='queued'){feedback('notice','บันทึกบนเครื่องแล้ว','รอส่งฐานข้อมูล · แสดงทะเบียนล่าสุดไม่สำเร็จ ไม่ต้องบันทึกซ้ำ');return;}if(receipt==='uncertain'){registrySaveReconciliation.add(saveKey);lockRegistrySave(owner);feedback('notice','ยังยืนยันผลบนฐานข้อมูลไม่ได้','ไม่ได้ส่งซ้ำ เก็บฟอร์มนี้ไว้และเปิดทะเบียนอีกแท็บเพื่อตรวจผล');return KEEP_PAID_EDIT_FORM_OPEN;}throw error;}});$('#modal [data-cancel-contract]').onclick=()=>$('#modal').close();$$('#contract-form [data-form-jump]').forEach(btn=>btn.onclick=()=>{const target=$('#'+btn.dataset.formJump);if(target){target.focus({preventScroll:true});target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});$$('#contract-form [data-form-jump]').forEach(b=>{const active=b===btn;b.classList.toggle('active',active);b.classList.toggle('primary',active);if(active)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current');});}});if(existing)$('#contract-delete').onclick=()=>registryDelete(r.id);bindRegistryMasters();bindRegistryClassification();const form=$('#contract-form');if(registrySaveReconciliation.has(saveKey))lockRegistrySave(form);bindRegistryWorkCode(form,state,workCodeOptions(state));const refreshPaymentHint=()=>{const month=form.elements.namedItem('paymentMonth')?.value,actual=form.elements.namedItem('finalPaymentDate')?.value;$('#contract-payment-date-review').textContent=paymentDateReviewHint(month,actual)||'วันที่เสนอไม่ใช่วันที่เบิกจ่ายจริง';}; for(const kind of ['input','change'])form.addEventListener(kind,event=>{if(['paymentMonth','finalPaymentDate'].includes(event.target.name))refreshPaymentHint();});bindContractChildTables(form,r,childDraft);}
function syncDatesToEntry(e,r,before={}){for(const [target,key]of [['note','note'],['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['paymentDate','finalPaymentDate'],['payment','payment']])if(r[key]!==before[key])e[target]=r[key]||'';if(e.payment==='เบิกจ่ายแล้ว'){if(!e.paymentDate)throw Error('รายงานฉบับร่างที่เบิกจ่ายแล้วต้องมีวันที่เบิกจ่าย');e.note=paymentNote(e);}}
function bindRegistryMasters(){const form=$('#contract-form');const inputFor=key=>form.querySelector(`[data-master-key="${key}"]`);const refresh=()=>{const code=state.workCodes.find(x=>!x.archived&&!x.deletedAt&&x.name===inputFor('workCodes').value.trim()),type=state.workTypes.find(x=>x.name===inputFor('workTypes').value.trim());$$('#contract-form [data-master-key]').forEach(input=>{const key=input.dataset.masterKey;if(key==='workCodes')return;const recorded=['budgetAccounts','workCodes','workNames'].includes(key);let rows=state[key].filter(x=>!x.deletedAt&&(!recorded||!x.archived));if(key==='workNames')rows=rows.filter(x=>(!type||x.typeId===type.id)&&(!code||x.codeIds?.includes(code.id)));const text=input.value.trim();$('#registry-list-'+key).innerHTML=rows.filter(x=>!text||x.name.toLowerCase().includes(text.toLowerCase())).map(x=>`<option value="${esc(x.name)}">`).join('');form.querySelector(`[data-registry-add-master="${key}"]`).hidden=!text||state[key].some(x=>x.name===text&&(recorded||!x.archived));});};
 $$('#contract-form [data-master-key]').forEach(input=>{input.oninput=refresh;input.onchange=()=>{if(input.dataset.masterKey==='workCodes'){const code=state.workCodes.find(x=>!x.archived&&!x.deletedAt&&x.name===input.value.trim()),jobs=state.workNames.filter(x=>!x.archived&&!x.deletedAt&&x.codeIds?.includes(code?.id));if(jobs.length===1){inputFor('workNames').value=jobs[0].name;inputFor('workTypes').value=state.workTypes.find(x=>x.id===jobs[0].typeId)?.name||inputFor('workTypes').value;}}refresh();};});
 $$('#contract-form [data-registry-add-master]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const key=b.dataset.registryAddMaster,input=inputFor(key),name=input.value.trim();await mutate('เพิ่มรายการพื้นฐาน '+name,s=>{if(!name||s[key].some(x=>x.name===name&&!x.archived))throw Error('ชื่อว่างหรือมีอยู่แล้ว');const archivedItem=s[key].find(x=>x.name===name&&x.archived);if(archivedItem){archivedItem.archived=false;return;}const item={id:key.toUpperCase()+'-'+uid(),name,archived:false};if(key==='workNames'){item.typeId=s.workTypes.find(x=>x.name===inputFor('workTypes').value.trim())?.id||'';const code=s.workCodes.find(x=>x.name===inputFor('workCodes').value.trim());if(!code)throw Error('กรุณาเลือกรหัสงานก่อนเพิ่มชื่องาน');if(s.workNames.some(w=>w.codeIds?.includes(code.id)))throw Error('รหัสงานนี้จับคู่กับชื่องานอื่นแล้ว');item.codeIds=[code.id];}s[key].push(item);});refresh();input.focus();}catch(e){showFormError(form,e.message);}finally{b.disabled=false;}});refresh();}
async function ensureFirstWeekly(){if(view!=='weekly')return;const found=state.reports.find(r=>reportMatchesScope(state,r,year,funding));selected=found?.id;}
function weeklySummary(rows){return weeklyPageRenderers?.summary(rows)??'';}
/** @param {object} report The open report. @param {string} pid Project ID. @returns {void} Open only the current stage's date form. */
function archiveWeeklyDatesDialog(report,pid){
 if(!report.locked&&needsArchivePaymentDateRepair(report.entries[pid]))return openWeeklyStageDateDialog(report,pid,{archivePaymentRepair:true});
 return contractDatesDialog(pid);
}

function openWeeklyStageDateDialog(report,pid,{archivePaymentRepair=false}={}){
 const entry=report.entries[pid],project=projectAt(state,report,pid);
 if(!entry||!project)return;
 const {stage,action:stageAction}=openWeeklyLifecycle(entry);
 if(archivePaymentRepair&&!needsArchivePaymentDateRepair(entry))return;
 const action=archivePaymentRepair?'แก้ไขวันที่เบิกจ่ายเดิม':stageAction;
 if(!action)return;
 const payment=archivePaymentRepair||stage==='pay';
 const fields=payment?[['วันที่เบิกจ่าย','paymentDate']]:[['วันส่งมอบงาน','deliveryDate'],['วันตรวจรับงาน','acceptanceDate']];
 modal(action+' · '+project.contract,`<form${fields.length===1?' data-compact-entry-form':''}><div class="form-grid">${fields.map(([label,key])=>field(label,key,entry[key]||'','date','required')).join('')}</div>${payment?registryPaymentDateReview(state.contractRegistry.find(x=>x.projectId===pid)?.paymentMonth,entry.paymentDate||state.contractRegistry.find(x=>x.projectId===pid)?.finalPaymentDate):''}${buttons(action)}</form>`,async form=>{
  const patch=Object.fromEntries(fields.map(([,key])=>[key,String(form.get(key)||'')]));
  await mutate(action,draft=>{
   const current=draft.reports.find(item=>item.id===report.id);
   persistOpenWeeklyEntry(draft,current,pid,patch,current?previousEntry(current,pid):undefined,{archivePaymentRepair});
  });
 });
}
function registryPaymentMonthFieldValue(raw){const value=String(raw||'').trim();return /^\d{4}-\d{2}$/.test(value)?value.slice(5)+'/'+(+value.slice(0,4)+543):value;} function registryPaymentDateReview(month,actual){const hint=paymentDateReviewHint(month,actual);return hint?`<p class="hint">${esc(hint)}</p>`:'';} function importExistingFinalPaymentDate(id){const r=state.contractRegistry.find(r=>r.id===id);return r&&(r.finalPaymentDate||latestContractEntry(state,r)?.entry?.paymentDate);} function contractDatesDialog(pid){const r=report();if(!r.locked)return openWeeklyStageDateDialog(r,pid);const saved=r.entries[pid],reg=state.contractRegistry.find(x=>x.projectId===pid),e={...saved,...Object.fromEntries([['deliveryDate','deliveryDate'],['acceptanceDate','acceptanceDate'],['paymentDate','finalPaymentDate']].map(([k,rk])=>[k,reg?.[rk]||saved[k]||'']))},p=projectAt(state,r,pid),review=createPaidEditConfirmation(r,pid,saved);modal('วันที่ส่งมอบ ตรวจรับ และเบิกจ่าย · '+p.contract,`<form><div class="form-grid">${field('วันส่งมอบงาน','deliveryDate',e.deliveryDate||'','date')}${field('วันตรวจรับงาน','acceptanceDate',e.acceptanceDate||'','date')}${field('วันที่เบิกจ่าย','paymentDate',e.paymentDate||'','date',e.payment==='เบิกจ่ายแล้ว'?'required':'')}</div>${registryPaymentDateReview(reg?.paymentMonth,e.paymentDate)}${review.markup}${buttons('บันทึกวันที่')}</form>`,async f=>{const patch=contractDatePatch(e,Object.fromEntries(['deliveryDate','acceptanceDate','paymentDate'].map(k=>[k,String(f.get(k)||'')])));if(!Object.keys(patch).length)throw Error('ยังไม่มีข้อมูลเปลี่ยนแปลง');validateDates({...e,...patch});if(!review.accept(patch,e))return KEEP_PAID_EDIT_FORM_OPEN;if(r.locked)await saveAmendment(r.id,{[pid]:patch},{beforeSave:review.assertUnchanged});else await mutate('บันทึกวันที่สัญญา',s=>{const entry=s.reports.find(x=>x.id===r.id).entries[pid];Object.assign(entry,patch);if(entry.payment==='เบิกจ่ายแล้ว')entry.note=paymentNote(entry);entry.confirmed=false;syncContractDates(s,pid,entry,[...Object.keys(patch),...(entry.payment==='เบิกจ่ายแล้ว'?['note']:[])]);});});review.bind($('#modal form'));}
function bindRegistry(){bindSortHeaders();$$('[data-budget-filter]').forEach(b=>b.onclick=()=>{budgetFilter=b.dataset.budgetFilter;page=1;for(const card of b.parentElement.children){const picked=card===b;card.classList.toggle('selected',picked);card.setAttribute('aria-pressed',String(picked));}refreshListResults('',{keepBudgetStrip:true});});$$('[data-registry-filter]').forEach(b=>b.onclick=()=>{registryFilter=b.dataset.registryFilter;if(b.dataset.budgetFilter!==undefined)budgetFilter=b.dataset.budgetFilter;page=1;render();});$$('[data-registry-view]').forEach(b=>b.onclick=e=>{e.stopPropagation();b.focus({preventScroll:true});registryDetailDialog(b.dataset.registryView);});$$('[data-registry-edit]').forEach(b=>b.onclick=e=>{e.stopPropagation();registryEditDialog(b.dataset.registryEdit);});$$('[data-registry-delete]').forEach(b=>b.onclick=e=>{e.stopPropagation();registryDelete(b.dataset.registryDelete);});$$('[data-registry-row]').forEach(row=>{row.onclick=e=>{if(!window.getSelection?.()?.toString()&&!e.target.closest('button,a,input,select,textarea,label,.row-actions'))registryDetailDialog(row.dataset.registryRow);};row.onkeydown=e=>{if(e.target===row&&['Enter',' '].includes(e.key)){e.preventDefault();registryDetailDialog(row.dataset.registryRow);}};});$$('[data-registry-page]').forEach(b=>b.onclick=()=>{page=+b.dataset.registryPage;render();});$$('[data-contract-dates]').forEach(b=>b.onclick=()=>contractDatesDialog(b.dataset.contractDates));}
function bindSortHeaders(){$$('[data-sort-scope]').forEach(b=>b.onclick=()=>{const sort=b.dataset.sortScope==='registry'?registrySort:weeklySort;sort.dir=sort.key===b.dataset.sortKey?-sort.dir:1;sort.key=b.dataset.sortKey;page=1;render();});}

let importScopeRequest=0;async function ensureImportScope(form,isCurrent=()=>form.isConnected){const token=++importScopeRequest,requested={funding:form.elements.funding.value,year:+form.elements.year.value};if(cloudMode&&state.loadedScope&&(state.loadedScope.funding!==requested.funding||state.loadedScope.year!==requested.year||state.referenceDeferred)){const loaded=await cloud.loadCloud(requested);if(token!==importScopeRequest||!isCurrent()||form.elements.funding.value!==requested.funding||+form.elements.year.value!==requested.year)return false;state=loaded;normalizeState(state);funding=requested.funding;year=requested.year;selected=state.loadedScope.reportId;await cacheWorkspace(state);}return token===importScopeRequest&&isCurrent();}

function contractorMatchField(item){const name=item.record.contractorRaw;if(!String(name||'').trim())return '';const {exact,automatic,incumbent,suggestions}=item.contractorMatch,ids=[...new Set([...exact,...suggestions,...state.contractors].map(c=>c.id))],hint=automatic?'ใช้ '+automatic.name:exact.length>1?'พบชื่อซ้ำ เลือกผู้รับจ้างหรือข้าม':incumbent?'ตรวจชื่อกับผู้รับจ้างเดิมก่อนเปลี่ยน':'เลือกผู้รับจ้างในทะเบียนหรือข้าม';return `<div class="contractor-match"><div>ผู้รับจ้างจากไฟล์: ${esc(name)}</div><label>จับคู่ผู้รับจ้าง<select data-contractor-choice="${item.index}" aria-label="จับคู่ผู้รับจ้างแถว ${item.index+1}"><option value="">${esc(hint)}</option>${ids.map(id=>{const c=state.contractors.find(x=>x.id===id);return !c||c.needsNameReview||c.archived||c.deletedAt?'':`<option value="${esc(id)}">${esc(c.name)}${id===incumbent?.id?' (ผู้รับจ้างเดิม)':suggestions.some(x=>x.id===id)?' (ชื่อใกล้เคียง)':''}</option>`;}).join('')}</select></label>${incumbent?`<div class="sub">ผู้รับจ้างเดิม: ${esc(incumbent.name)}</div>`:''}<label><input type="checkbox" data-contractor-remember="${item.index}" disabled> บันทึกชื่อจากไฟล์เป็นชื่อเรียกอื่นของผู้รับจ้างที่เลือก</label></div>`;}
function registryImportDialog(excel=false){let records=[],preview=[],sourceName='',roadRegistry=null;modal(excel==='emergency'?'นำเข้าแบบ ก-3 งบฉุกเฉิน':excel?'นำเข้าแบบ ก-3':'นำเข้ารูปแบบระบบ',`<form id="registry-import"><div class="form-grid">${selectField('กลุ่มงบ','funding',state.fundingSources.map(x=>({value:x.id,label:x.name})),funding)}${selectField('ปีงบประมาณ','year',[...state.years].sort((a,b)=>b-a),year)}<label class="field wide">${excel?'ไฟล์ Excel แบบ ก-3 (.xlsx / .xls)':'ไฟล์รูปแบบระบบ (.xlsx / .csv)'}<input id="registry-file" type="file" accept="${excel?'.xlsx,.xls':'.xlsx,.csv'}" required></label></div><p class="hint">จำเป็น: เลขสัญญา ชื่องาน เริ่มต้นสัญญา วันสิ้นสุดปัจจุบัน ระยะเวลาเดิม (วัน) ปีและกลุ่มงบเว้นว่างเพื่อใช้ค่าที่เลือกได้ ${excel?'จับคู่ด้วย ID ก่อนแล้วจึงเลขสัญญา ':''}รายการนอกไฟล์และช่องว่างคงค่าเดิม ${excel?'รายการใหม่เว้น ID และ workspace_id ว่างเพื่อให้ระบบสร้างอัตโนมัติ แบบ ก-3 ใช้วงเงินสัญญาแยกจาก PO และใช้รวมโครงการเป็นยอดเบิกจ่ายสะสม':'ระบบใช้ ID Code หรือเลขสัญญาในปีและกลุ่มงบเดียวกัน ไม่ใช้ ID ภายในไฟล์ ช่วงเดียวกรอกคอลัมน์ช่วงทางตามปกติ หลายช่วงใช้ช่วงทาง JSON เท่านั้น ไม่ต้องกรอกวันจ่ายเมื่อทราบเพียงเดือนและปี'}</p>${renderModalAction('preview',{id:'load-registry-file',label:'อ่านไฟล์และตรวจข้อมูล',variant:'primary'})}<div id="registry-import-preview"></div><p class="form-error" role="alert"></p></form>`);const form=$('#registry-import'),input=form.querySelector('#registry-file'),read=form.querySelector('#load-registry-file'),box=form.querySelector('#registry-import-preview'),session=csvPreviewSession(form,input);mountNativeSmartChoice(form.elements.funding,'registry-import-funding','กลุ่มงบ');const syncImportYear=mountNativeSmartChoice(form.elements.year,'registry-import-year','ปีงบประมาณ');let parsedTicket=null,scopeVersion=0,parsedProvince=false;form.elements.funding.value=funding;form.elements.year.value=String(year);const clear=()=>{preview=[];box.replaceChildren();form.querySelector('.form-error').textContent='';};const show=ticket=>{if(!session.show(ticket))return;let provinceReviewed=null;const approvedScope=[form.elements.year.value,form.elements.funding.value],approvedRevision=state.revision;const requireCurrent=()=>{session.require(ticket);if(form.elements.year.value!==approvedScope[0]||form.elements.funding.value!==approvedScope[1])throw Error('ชุดข้อมูลเปลี่ยน กรุณาตรวจใหม่ก่อนนำเข้า');};preview=previewRegistryImport(state,records,+form.elements.year.value,form.elements.funding.value,true).map(x=>{const old=state.contractRegistry.find(r=>r.id===x.duplicateId),contractorMatch=registryImportContractorMatch(state,x.record.contractorRaw,old),contractorReview=!!String(x.record.contractorRaw||'').trim()&&!contractorMatch.automatic,inapplicable=p301WorkRule(x.record.workCode||old?.workCode).assetCategory==='สิ่งก่อสร้าง';return {...x,contractorMatch,contractorReview,proposals:inapplicable?[]:x.importRoadSegments?.map(seg=>contractImportSplitProposal(seg,roadRegistry)),changes:contractorReview||x.record.sourceProfile==='pn-province-g3'&&!x.record.title?[]:csvPreviewChanges(state,'registry',x,null,{})};});const duplicates=preview.filter(x=>x.duplicateId||x.fileDuplicate).length,errors=preview.filter(x=>x.errors.length).length;$('#registry-import-preview').innerHTML=`<div class="notice">อ่านได้ ${records.length} รายการ ${parsedProvince?'จากแบบ ก-3 งบจังหวัด ':''}(ซ้ำ ${duplicates}, มีปัญหา ${errors}, เพิ่มประเภทงานจากไฟล์ ${new Set(preview.map(x=>x.record.pendingWorkTypeName).filter(Boolean)).size} รายการ)</div>${parsedProvince?'<p class="hint">กรอกชื่องานจริงก่อนนำเข้า ช่องข้อมูลเสริมที่ไม่มีในไฟล์จะคงว่างหรือคงค่าเดิม</p>':''}<div class="table-scroll import-scroll"><table data-selection-key="import-registry" data-selection-ids="${esc(JSON.stringify(preview.map(x=>String(x.index))))}"><thead><tr><th>แถว / สัญญา</th><th>ชื่องาน</th><th>ตรวจสอบ</th><th>การนำเข้า</th></tr></thead><tbody>${preview.map(item=>`<tr data-select-id="${item.index}"><td>${item.sourceRow||item.record.sourceRow||item.record.csvRow||item.index+1}<br>${esc(item.record.contract)}</td><td>${item.record.sourceProfile==='pn-province-g3'?`<label>ชื่องาน<input type="text" data-province-title="${item.index}" placeholder="กรอกชื่องาน" aria-label="กรอกชื่องานแถว ${item.sourceRow}" value="${esc(item.record.title)}"></label>`:esc(item.record.title)}${contractorMatchField(item)}${!item.errors.length&&!item.fileDuplicate?(parsedProvince?'<span class="hint">ยังไม่ได้ตรวจค่าเดิม / ค่าใหม่</span>':csvChangeHTML(item.changes,state)):''}</td><td>${esc(item.errors.join(' | ')||((item.duplicateId||item.fileDuplicate)?'เลขสัญญาซ้ำ':'')||(Array.isArray(item.record.warnings)?item.record.warnings.join(' | '):String(item.record.warnings||'')))}${item.errors.length?'':`<div class="sub">${esc(item.roadNote)}</div>${registryPaymentDateReview(item.record.paymentMonth,item.record.finalPaymentDate||importExistingFinalPaymentDate(item.duplicateId))}${contractImportSplitMarkup(item.proposals,item.index,esc)}`}</td><td>${(item.duplicateId||item.fileDuplicate||item.errors.length||item.contractorReview)?`<label>การนำเข้าแถว <select data-import-choice="${item.index}">${!item.errors.length?`<option value="overwrite">${item.duplicateId?'บันทึกทับค่าเดิม':'นำเข้ารายการ'}</option>`:''}<option value="skip" ${item.fileDuplicate?'selected':''}>ข้าม</option></select></label>`:'เพิ่มใหม่'}</td></tr>`).join('')}</tbody></table></div>${parsedProvince?'<section data-province-review tabindex="-1" aria-live="polite" hidden></section>':''}<div class="dialog-actions">${renderModalAction('export',{id:'download-registry-csv',label:'ดาวน์โหลด Excel'})}${renderModalAction('import',{id:'commit-registry-import',label:parsedProvince?'ตรวจค่าเดิม / ค่าใหม่':'นำเข้าเพิ่ม / อัปเดตทะเบียน',variant:'primary'})}</div>`;selectionAdapters.set('import-registry',ids=>download(registryXLSX(registrySystemRows(state,records.filter((_,index)=>ids.includes(String(index)))),{columns:registrySystemColumns}),'ตัวอย่างทะเบียนที่เลือก.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));mountSelections();if(excel){$('#download-registry-csv').remove();$('#registry-import-preview').querySelector('[data-selection-export]')?.remove();}else $('#download-registry-csv').onclick=()=>download(registryXLSX(registrySystemRows(state,records),{columns:registrySystemColumns}),'ทะเบียนสัญญา.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');box.querySelectorAll('[data-province-title]').forEach(el=>el.oninput=()=>{if(el.value.trim()){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');const error=form.querySelector('#province-title-error');if(error)error.textContent='';}});box.querySelectorAll('[data-contractor-choice]').forEach(el=>{const check=box.querySelector(`[data-contractor-remember="${el.dataset.contractorChoice}"]`);el.onchange=()=>{check.checked=false;check.disabled=!el.value;};});box.querySelectorAll('select[data-contractor-choice],select[data-import-choice],select[data-import-split]').forEach(el=>{const {contractorChoice,importChoice,importSplit}=el.dataset;const [key,index,part]=contractorChoice!==undefined?['contractor',contractorChoice]:importChoice!==undefined?['choice',importChoice]:['split',...importSplit.split(':')];const label=el.getAttribute('aria-label')||(key==='choice'?'การนำเข้าแถว '+(Number(index)+1):'ทางเลือกช่วงทาง '+(Number(part)+1)+' แถว '+(Number(index)+1));mountNativeSmartChoice(el,'registry-import-'+key+'-'+index+(part===undefined?'':'-'+part),label);});const commit=box.querySelector('#commit-registry-import'),provinceReview=box.querySelector('[data-province-review]');const invalidateProvinceReview=()=>{if(!provinceReview||!provinceReviewed)return;provinceReviewed=null;provinceReview.hidden=true;provinceReview.replaceChildren();setModalActionLabel(commit,'ตรวจค่าเดิม / ค่าใหม่');};if(provinceReview){box.oninput=invalidateProvinceReview;box.onchange=invalidateProvinceReview;}else{box.oninput=null;box.onchange=null;}commit.onclick=async()=>{if(!commit.isConnected||!session.current(ticket))return;if(parsedProvince){const selected=new Set(selectionFor('import-registry',preview.map(x=>x.index))),missing=preview.find(item=>selected.has(String(item.index))&&box.querySelector('[data-import-choice="'+item.index+'"]')?.value!=='skip'&&!box.querySelector('[data-province-title="'+item.index+'"]')?.value.trim());if(missing){const error=form.querySelector('.form-error'),title=box.querySelector('[data-province-title="'+missing.index+'"]');error.id='province-title-error';error.textContent='กรอกชื่องานแถว '+missing.sourceRow+' หรือเลือกข้าม';title?.setAttribute('aria-invalid','true');title?.setAttribute('aria-describedby',error.id);title?.focus();return;}}await commitCSVForm(commit,async()=>{requireCurrent();const approved=preview,approvedName=sourceName,chosen=new Set(selectionFor('import-registry',preview.map(x=>x.index))),choices={};for(const item of preview)if(!chosen.has(String(item.index)))choices[item.index]='skip';$$('[data-import-choice]').forEach(x=>{if(chosen.has(x.dataset.importChoice))choices[+x.dataset.importChoice]=x.value;});const contractors={};box.querySelectorAll('[data-contractor-choice]').forEach(el=>{const i=el.dataset.contractorChoice,remember=box.querySelector(`[data-contractor-remember="${i}"]`)?.checked===true;if(chosen.has(i))contractors[i]={id:el.value,remember};});const split=new Map([...box.querySelectorAll('[data-import-split]')].filter(el=>choices[el.dataset.importSplit.split(':')[0]]!=='skip').map(el=>[el.dataset.importSplit,el.value]));const reviewContractors=approved.some(x=>choices[x.index]!=='skip'&&!!String(x.record.contractorRaw||'').trim());if(reviewContractors&&(!cloudMode||!navigator.onLine||outbox.some(j=>j.kind!=='activity')))throw Error('เชื่อมต่อฐานข้อมูลและส่งงานที่ค้างให้เสร็จ เพื่อตรวจผู้รับจ้างก่อนนำเข้า');const [splitRegistry,fresh]=await Promise.all([split.size?cloud.loadHighwayRegistryCloud():null,reviewContractors?cloud.loadCloud({year:+approvedScope[0],funding:approvedScope[1]}):null]);requireCurrent();if(reviewContractors&&fresh?.revision!==approvedRevision)throw Error('ข้อมูลทะเบียนเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนนำเข้า');const titles=new Map([...box.querySelectorAll('[data-province-title]')].map(el=>[+el.dataset.provinceTitle,el.value.trim()]));const confirmed=contractImportConfirmSplits(approved,chosen,split,splitRegistry,canonicalData);const finalFor=s=>{if(!parsedProvince)return confirmed;const checked=previewRegistryImport(s,records.map((r,i)=>({...r,title:titles.get(i)||''})),+approvedScope[0],approvedScope[1],true);return confirmed.map(item=>{const verified=checked[item.index];return {...item,errors:verified.errors,catalogLinks:verified.catalogLinks,record:{...item.record,title:verified.record.title,workTypeId:verified.record.workTypeId}};});};const fingerprint=parsedProvince?canonicalData([Array.from(chosen).sort(),choices,contractors,[...split],[...titles]]):null;if(parsedProvince&&provinceReviewed!==fingerprint){const staged=applyRegistryImport(state,finalFor(state),choices,contractors).state;provinceReview.innerHTML=`<h3>ค่าเดิม / ค่าใหม่ก่อนยืนยันนำเข้า</h3>${approved.filter(item=>choices[item.index]!=='skip').map(item=>{const r=item.record,prior=state.contractRegistry.find(row=>row.id===item.duplicateId),next=staged.contractRegistry.find(row=>row.year===r.year&&row.funding===r.funding&&String(row.sourceId)===String(r.sourceId));const fields=importChanges(prior||{},next||{}).filter(c=>!['id','year','funding','updatedAt','reviewedAt'].includes(c.path));return `<section><h4>แถว ${item.sourceRow} · ${esc(r.contract)}</h4>${csvChangeHTML(fields,staged).replace('<details class="csv-diff"','<details open class="csv-diff"')}</section>`;}).join('')||'<p>ไม่มีรายการที่เลือกนำเข้า</p>'}`;provinceReviewed=fingerprint;provinceReview.hidden=false;provinceReview.focus();return;}let result;await mutate('นำเข้าทะเบียนสัญญา',s=>{requireCurrent();if(s.revision!==approvedRevision)throw Error('ข้อมูลทะเบียนเปลี่ยนหลังตรวจไฟล์ กรุณาตรวจใหม่ก่อนนำเข้า');const prior=cloneForMutation(s);result=applyRegistryImport(s,finalFor(s),choices,contractors);Object.assign(s,result.state);if(result.added+result.updated)captureImportResult(s,'contractRegistry',prior,sourceName);},{fileName:approvedName||'ทะเบียนสัญญา.csv',format:/\.xlsx$/i.test(approvedName)?'XLSX':'CSV'},undefined,undefined,reviewContractors);year=+form.elements.year.value;funding=form.elements.funding.value;$('#modal').close();render();toast(`นำเข้าแล้ว: เพิ่ม ${result.added} ทับ ${result.updated} ข้าม ${result.skipped} ไม่เปลี่ยน ${result.unchanged}`);},e=>toast(e.message,true));if(parsedProvince&&provinceReviewed&&commit.isConnected)setModalActionLabel(commit,'ยืนยันนำเข้า');};};read.onclick=async()=>{
 const ticket=session.begin(),file=ticket.file;scopeVersion++;parsedTicket=null;records=[];sourceName='';parsedProvince=false;clear();read.disabled=true;
 try{
  if(!file)throw Error('เลือกไฟล์ก่อน');let parsed;const fileScope=[form.elements.funding.value,form.elements.year.value],province=!!excel&&excel!=='emergency'&&fileScope[0]==='PROVINCE';if(province&&!/\.xlsx?$/i.test(file.name))throw Error('งบจังหวัดต้องใช้ไฟล์ Excel แบบ ก-3 (.xls หรือ .xlsx)');
  if(/\.xlsx?$/i.test(file.name)){
   const data=await file.arrayBuffer();if(!session.current(ticket))return;
   const result=await readG3Workbook(data,province?'province':excel==='emergency'?'emergency':excel?'plannet':'system',+fileScope[1]);if(!session.current(ticket))return;if((province||excel&&excel!=='emergency'&&form.elements.funding.value==='PROVINCE')&&fileScope.some((v,i)=>v!==[form.elements.funding.value,form.elements.year.value][i]))throw Error('ปีหรือกลุ่มงบเปลี่ยน กรุณาอ่านไฟล์ใหม่');parsedProvince=province;
   parsed=excel==='emergency'?result.records.map(r=>({...r,budgetAccount:'งบฉุกเฉิน',budgetAccountSource:'งบฉุกเฉิน'})):result.records;
   if(result.fiscalYear){if(![...form.elements.year.options].some(o=>+o.value===result.fiscalYear))form.elements.year.add(new Option(String(result.fiscalYear),String(result.fiscalYear)));form.elements.year.value=String(result.fiscalYear);syncImportYear?.();}
  }else{if(file.size>10000000)throw Error('CSV ต้องไม่เกิน 10 MB');const data=await file.text();if(!session.current(ticket))return;parsed=parseRegistryCSV(data,!excel);}
  if(!await ensureImportScope(form,()=>session.current(ticket))||!session.current(ticket))return;
  roadRegistry=cloudMode&&navigator.onLine?await cloud.loadHighwayRegistryCloud().catch(()=>null):null;if(!session.current(ticket))return;records=parsed;sourceName=file.name;parsedTicket=ticket;tableSelections.delete('import-registry');show(ticket);
 }catch(e){if(session.current(ticket))showFormError(form,e.message);}finally{if(session.current(ticket))read.disabled=false;}
};
input.onchange=()=>{scopeVersion++;session.invalidate();parsedTicket=null;records=[];sourceName='';clear();read.disabled=false;};
form.elements.year.onchange=form.elements.funding.onchange=async()=>{
 const version=++scopeVersion,ticket=parsedTicket;session.clear();clear();if(excel&&excel!=='emergency'&&(parsedProvince||form.elements.funding.value==='PROVINCE')){parsedTicket=null;records=[];if(ticket)form.querySelector('.form-error').textContent='กรุณาอ่านไฟล์อีกครั้งหลังเปลี่ยนปีหรือกลุ่มงบ';return;}
 const current=()=>version===scopeVersion&&form.isConnected&&form.closest('dialog')?.open&&(!ticket||session.current(ticket));
 try{if(await ensureImportScope(form,current)&&current()&&ticket&&records.length)show(ticket);}catch(e){if(current())showFormError(form,e.message);}
};}
let responsiveMountFrame;const responsiveRowsObserver=new MutationObserver(()=>{cancelAnimationFrame(responsiveMountFrame);responsiveMountFrame=requestAnimationFrame(()=>mountResponsiveRows());});for(const root of [$('#app'),$('#modal-content')])responsiveRowsObserver.observe(root,{childList:true,subtree:true});
$('[data-brand-home],.brand')?.addEventListener('click',e=>{e.preventDefault();view='dashboard';filter='all';page=1;query='';category='';budgetFilter='';closeMobileDrawer();render();});$('#sidebar-profile-btn')?.addEventListener('click',outboxDialog);$('#notifications')?.addEventListener('click',toggleNotificationPanel);const dismissNotifications=()=>closeNotifications({restoreFocus:true});$('#notification-close')?.addEventListener('click',dismissNotifications);$('#notificationBackdrop')?.addEventListener('click',dismissNotifications);$('#executiveTheme')?.addEventListener('click',()=>{const cur=readUiTheme();saveUiTheme({mode:resolveUiMode(cur.mode)==='dark'?'light':'dark'});if(view==='settings'||view==='assetHistory')render();});$('#modal').addEventListener('cancel',handleOperationalModalCancel);window.addEventListener('beforeunload',e=>{if(pendingWrites||editDrafts.size||storageWarning){e.preventDefault();e.returnValue='';}});$('#modal').addEventListener('close',()=>{thaiCalendar?.destroy();thaiCalendar=null;$('#modal').style.width='';});document.addEventListener('click',e=>{const history=e.target.closest('[data-history-detail]');if(history){void openAuditHistoryDetail(history).catch(e=>toast(e.message,true));return;}const review=e.target.closest('[data-review-import]');if(review){reviewLastImport();return;}const ep=e.target.closest('[data-expired-page]');if(ep){expiredPage=+ep.dataset.expiredPage;render();return;}const library=e.target.closest('[data-personnel-library]');if(library){personnelLibraryDialog();return;}const title=e.target.closest('[data-report-name]');if(title){e.preventDefault();e.stopPropagation();startInlineReportName(title.dataset.reportName,title.dataset.nameKind||'title');return;}const qm=e.target.closest('[data-quality-mode]');if(qm){qualityMode=qm.dataset.qualityMode;qualityPage=1;render();return;}const qr=e.target.closest('[data-quality-review]');if(qr){const id=qr.dataset.qualityReview;void withButtonLock(qr,()=>mutate('ตรวจประเด็นข้อมูล',s=>{s.settings.qualityReviews||={};if(qualityMode==='reviewed')delete s.settings.qualityReviews[id];else s.settings.qualityReviews[id]={at:new Date().toISOString()};}),err=>toast(err.message,true));return;}const b=e.target.closest('[data-review-record]');if(b){e.preventDefault();e.stopPropagation();changeReviewDialog(b.dataset.reviewRecord);}},true);document.addEventListener('click',e=>{if(!e.target.closest('.file-menu')||e.target.closest('.file-menu button'))$$('.file-menu[open]').forEach(m=>m.open=false);});document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||$('dialog[open],.tour-overlay'))return;if($('#notificationPanel:not([hidden])')){dismissNotifications();return;}const menu=$('.file-menu[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();}});try{if(location.pathname!==startupPath)selectStartupRoute();if(!weeklyColdIntent)await synchronizeReport();if(location.pathname!==startupPath)selectStartupRoute();render();if(weeklyColdIntent&&view==='weekly'&&selected===weeklyColdIntent.reportId)amendDialog(weeklyColdIntent.projectId);}finally{startupNav.abort();}queuedView?.click();if(navigator.onLine&&outbox.length)void flushOutbox();if(connectionError)toast('ยังไม่เชื่อมต่อ Supabase: '+connectionError,true);
}
if(typeof document!=='undefined'&&document.querySelector('#app')&&!globalThis.__pnWeeklyUIStarted){globalThis.__pnWeeklyUIStarted=true;void initializeUI();}
// The same maintained bundle is also the offline service worker.
if(typeof document==='undefined'&&typeof self!=='undefined'&&typeof self.skipWaiting==='function')void startOfflineAppPrecache(self,caches,fetch);

export function miniSparklineSVG(values, stroke = '#10b981', fill = null) {
  if (!values || values.length < 2) return '';
  const min = Math.min(...values), max = Math.max(...values), range = max - min || 1;
  const pts = values.map((v, i) => (i * (60 / (values.length - 1))).toFixed(1) + ',' + (20 - ((v - min) / range) * 16 + 2).toFixed(1)).join(' ');
  const fillPath = fill ? `<polygon fill="${fill}" points="0,24 ${pts} 60,24"/>` : '';
  return `<svg class="mini-sparkline" viewBox="0 0 60 24" aria-hidden="true">${fillPath}<polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
}
export function deltaBadge(delta, invert = false) {
  if (delta === 0) return '<span class="delta-badge neutral">0</span>';
  const isPos = delta > 0;
  const cls = (isPos !== invert) ? 'pos' : 'neg';
  const sign = isPos ? '+' : '';
  return `<span class="delta-badge ${cls}">${sign}${delta.toFixed(delta % 1 === 0 ? 0 : 1)}</span>`;
}

export function historyRowMatches(run,change,query='',kind='all'){
 const needle=String(query).trim().toLocaleLowerCase('th');
 return (!needle||[run.fileName,run.format,run.source,change.path].join(' ').toLocaleLowerCase('th').includes(needle))&&(kind==='all'||change.kind===({new:'added',updated:'updated',removed:'removed'}[kind]));
}

export function calcPipelineWeights(ongoing,deliver,pay,paid){
 const counts={ongoing,deliver,pay,paid},total=Object.values(counts).reduce((sum,n)=>sum+Math.max(0,Number(n)||0),0);
 return {...Object.fromEntries(Object.entries(counts).map(([key,n])=>[key,total?Math.max(0,Number(n)||0)*100/total:0])),expired:0};
}
export function financialSummary(records){
 const known=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));
 const sum=key=>records.reduce((total,r)=>total+(known(r[key])?Number(r[key]):0),0);
 const contractValue=sum('contractValue'),actualCost=sum('actualCost'),missing=records.filter(r=>!known(r.actualCost)).length;
 return {contractValue,actualCost,missing,known:records.length-missing,percent:contractValue>0?actualCost*100/contractValue:null};
}
