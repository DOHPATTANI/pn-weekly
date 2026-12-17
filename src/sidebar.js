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
