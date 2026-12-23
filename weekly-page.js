// Page module: /weekly (/pn-weekly/weekly)
export const createWeeklyPage = getBindings => ctx => {
 const { fmt } = getBindings();
 const {
  year, funding, header, periodBar,
  weeklySummary, projectTable, report, activeRows, missingPaymentDates, weeklyReviewTotalText, miniIcon, sharedFilterSection
 } = ctx;
 const r = report();
 if (r.id === 'EMPTY' || (r.funding || 'DOH') !== funding || (r.year && r.year !== year)) {
  return header('อัปเดตรายสัปดาห์', 'ติดตามและอัปเดตความก้าวหน้าประจำสัปดาห์', `<button type="button" class="btn" data-action="restore">${miniIcon('import')}<span>นำเข้า JSON</span></button><button type="button" class="btn primary" data-action="new-report" data-ref-visible="true">${miniIcon('add')}<span>สร้างสัปดาห์รายงาน</span></button>`)
   + periodBar()
   + sharedFilterSection()
   + '<div class="card notice">เพิ่มสัญญาหรือใช้เมนูนำเข้า / ส่งออกในทะเบียนสัญญา แล้วกดสร้างสัปดาห์รายงาน</div>';
 }
 const rows = activeRows();
 return header('อัปเดตรายสัปดาห์', 'วันอ้างอิงคำนวณ: ' + fmt(r.reference) + ' (สัปดาห์อังคาร–จันทร์)', `<button type="button" class="btn" data-action="restore">${miniIcon('import')}<span>นำเข้า JSON</span></button><button type="button" class="btn" data-action="preview">ดูตัวอย่างรายงาน</button>${r.locked ? `<button type="button" class="btn" data-action="amend-report">แก้ไขรายงานนี้</button><button type="button" class="btn primary" data-action="new-report" data-ref-visible="true">${miniIcon('add')}<span>สร้างสัปดาห์ถัดไป</span></button>` : `<button type="button" class="btn" data-action="carry">ดึงค่าสัปดาห์ก่อน</button><button type="button" class="btn" data-action="confirm-unchanged">ยืนยันรายการที่ไม่เปลี่ยน</button><button type="button" class="btn primary" data-action="lock" data-ref-visible="true">${miniIcon('confirm')}<span>ตรวจสอบและเก็บรายงาน</span></button>`}`)
  + periodBar()
  + weeklyArchiveStatus(r,weeklyReviewTotalText)
  + (!r.locked ? `<div class="week-management"><button type="button" class="btn" data-action="edit-week">${miniIcon('edit')}<span>แก้ไขช่วงสัปดาห์</span></button><button type="button" class="btn danger" data-action="cancel-week">${miniIcon('delete')}<span>ยกเลิกสัปดาห์</span></button></div>` : '')
  + (!r.locked && missingPaymentDates(r).length ? `<div class="notice" role="status">ข้อมูลเดิมมีสถานะเบิกจ่ายแล้วแต่ยังไม่ระบุวันที่ ${missingPaymentDates(r).length} สัญญา สร้างและแก้ไขฉบับร่างได้ กรุณากดบันทึกวันที่ให้ครบก่อนปิดรายงาน <button type="button" class="text-link" data-filter="paid">ดูสัญญาที่เบิกจ่ายแล้ว</button></div>` : '')
  + weeklySummary(rows)
  + sharedFilterSection()
  + projectTable(rows, true);
};

function weeklyArchiveStatus(r,weeklyReviewTotalText){if(r.locked)return '';return `<div class="notice weekly-archive-status" role="status"><span><strong data-weekly-review-total>${weeklyReviewTotalText(r)}</strong><br><span data-paid-carry-count hidden></span><button class="btn" type="button" data-paid-saved-show-all hidden>ดูทั้งหมด รวมงานเบิกจ่ายแล้ว</button>ยืนยันรายการแล้วต้องกดเก็บรายงานเพื่อบันทึกเข้าคลัง</span><button type="button" class="btn" data-action="lock">ตรวจข้อมูลก่อนเก็บรายงาน</button></div>`;}

const WEEKLY_LIFECYCLE_SAVE_MESSAGES = {
 acknowledged:['success','บันทึกวันที่สำเร็จ','ฐานข้อมูลยืนยันการบันทึกแล้ว'],
 'acknowledged-cache-warning':['notice','ฐานข้อมูลบันทึกวันที่แล้ว','สำรองข้อมูลบนอุปกรณ์ไม่สำเร็จ ไม่ต้องกดบันทึกซ้ำ'],
 queued:['notice','บันทึกบนอุปกรณ์แล้ว','รอส่งฐานข้อมูลเมื่อเชื่อมต่อได้'],
 'unconfirmed-queued':['notice','ยังยืนยันผลบนฐานข้อมูลไม่ได้','เก็บรายการรอส่งบนอุปกรณ์แล้ว ไม่ต้องกดบันทึกซ้ำ'],
 unchanged:['notice','ไม่มีข้อมูลเปลี่ยนแปลง','ไม่ได้ส่งคำขอบันทึก'],
 unknown:['notice','ยังยืนยันผลบนฐานข้อมูลไม่ได้','กรุณาโหลดข้อมูลล่าสุดเพื่อตรวจสอบก่อนลองใหม่'],
};

/** Presentation only: the existing queue and receipt semantics remain in the mutation. */
export function createWeeklyLifecycleSaveFeedback(dialog,isCurrent,notify,keepOpen){
 const owner=dialog.querySelector('[data-weekly-lifecycle-save]');
 const owns=()=>owner?.isConnected&&dialog.open&&isCurrent();
 const blockCancel=event=>{if(owner?.isConnected&&owner.matches('[aria-busy=true]'))event.preventDefault();};
 dialog.addEventListener('cancel',blockCancel);
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',blockCancel),{once:true});
 let outcome;
 return {
  observe(value){outcome=value;},
  async submit(save){
   let refreshFailed=false;outcome=undefined;
   try{await save();}
   catch(error){if(!owns())return keepOpen;if(!outcome)throw error;refreshFailed=outcome!=='unknown';}
   if(!owns())return keepOpen;
   const [phase,title,detail]=WEEKLY_LIFECYCLE_SAVE_MESSAGES[outcome]||WEEKLY_LIFECYCLE_SAVE_MESSAGES.unknown;
   notify(refreshFailed?'notice':phase,{title,detail:refreshFailed?'แสดงข้อมูลล่าสุดไม่สำเร็จ กรุณาโหลดใหม่เพื่อตรวจผล ไม่ต้องกดบันทึกซ้ำ':detail});
  }
 };
}
// Weekly table and summary markup: all scope and mutation ownership stays with the shell.
export function createWeeklyRenderers(getBindings){
function projectTable(rows,weekly=false){
 const {activePaidCarryIds,noPaidCarry,weeklyReviewEligible,weeklyPaidShowAllReport,selected,dashboardStage,complete,statusKey,sortTableRecords,weeklyUpdateQueueRows,reportRowsMatching,weeklySort,compareData,sortRows,effectiveEnd,tableSize,getPage,setPage,esc,query,filterUnconfirmed,state,budgetFilter,category,filter,weeklyExpired,report,fmt,sortHead,openWeeklyLifecycle,weeklyInlinePaidLocked,miniIcon,renderIconAction,renderPnStatusBadge,renderWeeklyPersonPrefix,effectiveDays,elapsed,expired}=getBindings();
 /** @param {object} entry Weekly entry. @returns {string} Escaped lifecycle badge markup. */
 function weeklyLifecycleBadge(entry){
  const {stage,label}=openWeeklyLifecycle(entry);
  return renderPnStatusBadge(stage==='paid'?'success':stage==='expired'?'danger':'warning',label,'pn-weekly-lifecycle pn-weekly-lifecycle-'+stage);
 }
 /** @param {string} id Project ID. @param {object} entry Weekly entry. @returns {string} Current stage action or no control. */
 function weeklyLifecycleAction(id,entry){
  const current=report();if(!current.locked&&weeklyInlinePaidLocked(current,entry))return renderIconAction('edit','data-amend-entry',id,{label:'แก้ไขรายการที่เบิกจ่ายแล้ว',text:'แก้ไขรายการ'});
  const step=openWeeklyLifecycle(entry),action=step.action||(current.locked&&step.stage==='paid'?'แก้ไขวันที่เบิกจ่าย':'');
  return action?renderIconAction('date','data-contract-dates',id,{label:action,text:action}):'';
 }
 const paid=weekly?activePaidCarryIds():noPaidCarry,showAll=weekly&&(weeklyPaidShowAllReport===selected||dashboardStage==='paid');const counts={all:rows.length,ongoing:rows.filter(x=>!complete(x.e)).length,deliver:rows.filter(x=>statusKey(x.e)==='deliver').length,pay:rows.filter(x=>statusKey(x.e)==='pay').length,paid:rows.filter(x=>x.e.payment==='เบิกจ่ายแล้ว').length};const filtered=sortTableRecords(weeklyUpdateQueueRows(reportRowsMatching(rows),paid,showAll).slice().sort(weekly&&weeklySort.key?(a,b)=>Number(complete(a.e))-Number(complete(b.e))||Number(a.e.payment==='เบิกจ่ายแล้ว')-Number(b.e.payment==='เบิกจ่ายแล้ว')||compareData(a,b,weeklySort.key,weeklySort.dir):sortRows),weekly?'weekly-inline':'projects',x=>[x.p.contract,x.p.title,effectiveEnd(x.p),x.e.actual,statusKey(x.e)]);const size=tableSize(weekly?'weekly':'projects');const max=Math.max(1,Math.ceil(filtered.length/size));const page=Math.min(getPage(),max);setPage(page);const slice=filtered.slice((page-1)*size,page*size);return `<div class="card table-card"><div class="table-top"><div><h2>${weekly?'บันทึกผลงานประจำสัปดาห์':'ทะเบียนโครงการ'}</h2></div>${weekly?`<span class="review-count">ยืนยันแล้ว ${rows.filter(x=>weeklyReviewEligible(x.e)&&x.e.confirmed).length}/${rows.filter(x=>weeklyReviewEligible(x.e)).length}</span>`:`<button type="button" class="text-link" data-view="projects"><span>ดูทะเบียนทั้งหมด</span>${miniIcon('open')}</button>`}</div>${weekly?`<div class="filters"><input id="search" class="search" type="search" aria-label="ค้นหาชื่องาน เลขสัญญา หรือผู้รับจ้าง" placeholder="ค้นหาชื่องาน เลขสัญญา หรือผู้รับจ้าง" value="${esc(query)}"><button type="button" class="btn pill-toggle ${filterUnconfirmed?'active':''}" data-filter-unconfirmed="true" aria-pressed="${filterUnconfirmed?'true':'false'}" title="แสดงเฉพาะรายการที่ยังไม่ได้ยืนยัน">${miniIcon('warning')}<span>ยังไม่ยืนยัน (${rows.filter(x=>weeklyReviewEligible(x.e)&&!x.e.confirmed).length})</span></button><select id="weekly-status" aria-label="กรองบัญชีงบประมาณ"><option value="">ทุกบัญชีงบประมาณ</option>${[...new Set(rows.map(x=>state.contractRegistry.find(r=>r.projectId===x.p.id)?.budgetAccount||'ยังไม่ระบุ'))].sort((a,b)=>a.localeCompare(b,'th')).map(v=>`<option value="${esc(v)}" ${budgetFilter===v?'selected':''}>${esc(v)}</option>`).join('')}</select><select id="category-filter"><option value="">ทุกประเภทงาน</option>${state.workTypes.filter(c=>!c.deletedAt).map(c=>`<option value="${c.id}" ${category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select><span class="sub" style="margin-left:auto">${filtered.length} รายการ</span></div>`:`<div class="table-toolbar-row"><div class="tabs">${[['all','ทั้งหมด'],['ongoing','กำลังดำเนินการ'],['deliver','รอส่งมอบงาน'],['pay','รอเบิกจ่าย'],['paid','เบิกจ่ายแล้ว']].map(([v,t])=>`<button type="button" data-filter="${v}" class="${filter===v?'active':''}">${t}<b>${counts[v]}</b></button>`).join('')}</div><div class="filters"><input id="search" class="search" type="search" placeholder="ค้นหาชื่องาน เลขสัญญา หรือผู้รับจ้าง" value="${esc(query)}"><select id="category-filter"><option value="">ทุกประเภทงาน</option>${state.workTypes.filter(c=>!c.deletedAt).map(c=>`<option value="${c.id}" ${category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select><span class="sub" style="margin-left:auto">${filtered.length} รายการ</span></div></div>`}<div class="table-scroll"><table class="${weekly?'weekly-table':''}" data-table-owner="${weekly?'weekly':'projects'}" data-column-values="${esc(JSON.stringify(filtered.map(({p,e})=>weekly?[p.contract,[[p.title,weeklyExpired(p,e,report().reference||report().end)?'หมดอายุสัญญา':''].filter(Boolean).join(' '),p.contractor].join('\n'),p.supervisor,e.plan,e.weekly,e.actual,e.note]:[p.contract,p.title,fmt(p.end),e.actual,e.payment])))}" data-selection-key="weekly:${selected}" data-selection-ids="${esc(JSON.stringify(filtered.map(x=>x.p.id)))}"><thead><tr>${weekly?sortHead('เลขสัญญา','p.contract','weekly',weeklySort)+sortHead('งาน / ผู้รับจ้าง','p.title','weekly',weeklySort)+sortHead('ผู้ควบคุมงาน','p.supervisor','weekly',weeklySort):'<th>สัญญา / รหัส</th><th>โครงการ / ผู้รับจ้าง</th>'}${weekly?[['แผนสะสม %','e.plan'],['ผลงานสัปดาห์ %','e.weekly'],['ผลงานสะสม %','e.actual'],['หมายเหตุ','e.note']].map(([l,k])=>sortHead(l,k,'weekly',weeklySort)).join('')+'<th scope="col">จัดการ</th>':'<th>ระยะเวลาสัญญา</th><th>ความก้าวหน้า</th><th>สถานะ</th><th>จัดการ</th>'}</tr></thead><tbody>${slice.map(({p,e})=>`<tr class="${statusKey(e)==='paid'?'paid':statusKey(e)==='deliver'?'waiting-delivery':statusKey(e)==='pay'?'waiting-payment':''}" data-id="${p.id}"><td>${weekly?'<span class="pn-weekly-contract-id">':''}<button type="button" class="code contract-link pn-identity-badge pn-id-contract" data-linked-contract="${p.id}" title="เปิดรายละเอียดสัญญา">${esc(p.contract)}</button>${weekly?`${weeklyExpired(p,e,report().reference||report().end)?renderPnStatusBadge('danger','หมดอายุสัญญา','pn-weekly-contract-expired'):weeklyLifecycleBadge(e)}${report().locked?'':`<small class="sub" data-paid-carry-row="${esc(p.id)}" title="ยืนยันการเบิกจ่ายในรายงานก่อนหน้าแล้ว" hidden>ไม่ต้องยืนยันซ้ำ</small>`}</span>`:''}</td><td><div class="weekly-name-line">${weekly?`<span class="name inline-report-text" tabindex="0" data-inline-name="${p.id}" data-name-kind="title" title="ดับเบิลคลิกเพื่อแก้ชื่องานในรายงาน">${esc(p.title)}</span>`:`<div class="contract-title-progress"><button type="button" class="name contract-open" data-edit="${p.id}" title="ดูข้อมูลสัญญา">${esc(p.title)}</button><div class="inline-contract-progress" aria-label="ผลงานสะสมล่าสุด ${Number(e.actual||0).toFixed(2)} เปอร์เซ็นต์"><span style="width:${Math.max(0,Math.min(100,Number(e.actual)||0))}%"></span><small>ผลงานล่าสุด ${Number(e.actual||0).toFixed(2)}%</small></div></div>`}${!weekly&&weeklyExpired(p,e,report().reference||report().end)?renderPnStatusBadge('danger','หมดอายุสัญญา'):''}</div><div class="sub">${weekly?`${renderWeeklyPersonPrefix('contractor','ผู้รับจ้าง')}<span class="inline-report-text" tabindex="0" data-inline-name="${p.id}" data-name-kind="contractor" title="ดับเบิลคลิกเพื่อแก้ชื่อผู้รับจ้างในรายงาน">${esc(p.contractor)}</span>`:esc(p.contractor)}</div></td>${weekly?`<td>${renderWeeklyPersonPrefix('supervisor','ผู้ควบคุมงาน')}<span class="inline-report-text" tabindex="0" data-inline-name="${p.id}" data-name-kind="supervisor" title="ดับเบิลคลิกเพื่อแก้ชื่อผู้ควบคุมงานในรายงาน">${esc(p.supervisor||'ยังไม่ระบุ')}</span></td>`:''}${weekly?['plan','weekly','actual'].map(k=>`<td><input aria-label="${({plan:'แผนสะสม %',weekly:'ผลงานสัปดาห์ %',actual:'ผลงานสะสม %'})[k]} ${esc(p.contract)}" data-entry="${k}" class="weekly-input" type="number" min="0" max="100" step="0.01" value="${e[k]}" readonly data-inline-entry title="ดับเบิลคลิกเพื่อแก้ไข"></td>`).join('')+`<td><input aria-label="หมายเหตุ ${esc(p.contract)}" data-entry="note" class="weekly-note" value="${esc(e.note)}" readonly data-inline-entry title="ดับเบิลคลิกเพื่อแก้ไข"></td><td class="management-column"><div class="row-actions" data-weekly-row-actions>${weeklyLifecycleAction(p.id,e)}</div></td>`:`<td>${fmt(p.end)}<div class="sub">${effectiveDays(p)} วัน (ดำเนินการ ${report().reference?elapsed(p,e,report().reference):'ไม่ระบุ'} วัน)</div></td><td><div class="progress"><div class="track"><span style="width:${e.actual}%"></span></div>${Number(e.actual).toFixed(2)}%</div><div class="sub">แผน ${Number(e.plan).toFixed(2)}%</div></td><td>${renderPnStatusBadge(complete(e)?'success':expired(p)?'danger':'warning',complete(e)?'แล้วเสร็จ':'อยู่ระหว่างดำเนินการ')}<div class="sub">${e.payment}</div></td><td><button type="button" class="edit" data-edit="${p.id}"><span>รายละเอียด</span>${miniIcon('open')}</button></td>`}</tr>`).join('')||'<tr><td colspan="'+(weekly?8:6)+'" class="empty">ไม่พบโครงการในเงื่อนไขที่เลือก</td></tr>'}</tbody></table></div><div class="table-foot"><span>แสดง ${filtered.length?((page-1)*size+1):0}–${Math.min(page*size,filtered.length)} จาก ${filtered.length} รายการ</span><div class="actions"><button type="button" data-page="${page-1}" aria-label="หน้าก่อนหน้า" ${page<=1?'disabled':''}>${miniIcon('previous')}</button><span>หน้า ${page} / ${max}</span><button type="button" data-page="${page+1}" aria-label="หน้าถัดไป" ${page>=max?'disabled':''}>${miniIcon('next')}</button></div></div></div>`;}
function weeklySummary(rows){
 const {reportRowsMatching,computeStatusDistribution,report,today,dashboardStage,renderPnStatusIcon,renderPnMetricCard}=getBindings();
 rows=reportRowsMatching(rows,{omitStatus:true});
 const total=rows.length,byStage=new Map(computeStatusDistribution(rows,report().reference||report().end||today()).map(x=>[x.key,x.count]));
 const cards=[['all','ทั้งหมด','สัญญาในรายงานรอบนี้'],['ongoing','กำลังดำเนินการ','อยู่ระหว่างการก่อสร้าง'],['deliver','รอส่งมอบงาน','งานแล้วเสร็จ รอส่งมอบ'],['pay','รอเบิกจ่าย','ตรวจรับงานงวดสุดท้าย'],['paid','เบิกจ่ายแล้ว','เสร็จสิ้นสมบูรณ์'],['expired','หมดอายุสัญญา','ต้องเร่งรัดและติดตาม']];
 return `<section class="register-summary weekly-summary" aria-label="สรุปสถานะสัญญา"><div class="summary-items weekly-bento-grid">${cards.map(([key,label,sub])=>{
  const count=key==='all'?total:(byStage.get(key)||0);
  const exact=total?100*count/total:0,percent=Number(exact.toFixed(1))+'%';
  return renderPnMetricCard({
   tag:'button',iconRole:key,className:`summary-count weekly-bento-card card-${key} status-${key} ${dashboardStage===key?'selected':''}`,
   attrs:`type="button" data-filter="${key}" aria-pressed="${dashboardStage===key}" aria-label="${label} ${count} สัญญา ${percent} ของทั้งหมด"`,
   heading:`<div class="bento-top"><span class="bento-title">${label}</span></div>`,
   metric:`<strong class="stat-number bento-number">${count.toLocaleString('th-TH')}</strong>`,visual:`<span class="pn-week-bar" aria-hidden="true" style="--pn-week-position:${Math.min(100,Math.max(0,exact))}%"><span class="pn-week-bar-fill" style="--pn-week-fill:${count?`max(1px, ${exact}%)`:'0%'}"></span><span class="pn-week-bar-number">${percent}</span></span>`,
   detail:`<div class="bento-foot"><span class="bento-subtext">${sub}</span></div>`
  });
 }).join('')}</div></section>`;
}
 /** Render the selected weekly snapshot once; capabilities and writes belong to the shell. */
 function weeklyDetail({project,entry,week,range,expired,fmt}){
  const {esc,openWeeklyLifecycle,renderPnStatusBadge}=getBindings();
  const {stage,label}=openWeeklyLifecycle(entry||{});
  const facts=items=>'<dl>'+items.map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value||'ยังไม่ระบุ')+'</dd></div>').join('')+'</dl>';
  const metrics=[['แผนสะสม',entry?.plan],['ผลงานสัปดาห์นี้',entry?.weekly],['ผลงานสะสม',entry?.actual]];
  const date=value=>value?fmt(value):'';
  return `<header class="pn-week-detail-hero"><p>${esc(week)} · ${esc(range)}</p><div><h3>${esc(project?.contract||'ไม่ระบุเลขสัญญา')}</h3>${expired?renderPnStatusBadge('danger','หมดอายุสัญญา','pn-weekly-contract-expired'):''}${renderPnStatusBadge(stage==='paid'?'success':stage==='expired'?'danger':'warning',label,'pn-weekly-lifecycle pn-weekly-lifecycle-'+stage)}</div><strong>${esc(project?.title||'ไม่ระบุชื่องาน')}</strong></header>
    <section><h4>ความก้าวหน้า</h4><dl class="pn-week-detail-metrics">${metrics.map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value==null||value===''?'–':String(value)+'%')+'</dd></div>').join('')}</dl></section>
    <div class="pn-week-detail-pair"><section><h4>ผู้เกี่ยวข้อง</h4>${facts([['ผู้รับจ้าง',project?.contractor],['ผู้ควบคุมงาน',project?.supervisor]])}</section><section><h4>ส่งมอบ ตรวจรับ และเบิกจ่าย</h4>${facts([['วันส่งมอบงาน',date(entry?.deliveryDate)],['วันตรวจรับงาน',date(entry?.acceptanceDate)],['วันเบิกจ่าย',date(entry?.paymentDate)]])}</section></div>
    <section class="pn-week-detail-note"><h4>หมายเหตุ</h4><p>${esc(entry?.note||'ไม่มีหมายเหตุ')}</p></section>`;
 }
 /** Layout only: all permissions, modal controls and event binding remain in the application shell. */
 function weeklyDetailDialog(extra,deleteReason,open,datesLabel,weeklyAction){
  const {esc}=getBindings();
  return `<article class="row-detail pn-week-detail">${extra}<p class="hint" id="row-detail-limits">${esc(deleteReason)}</p><div class="dialog-actions record-actions pn-week-detail-actions" role="group" aria-label="คำสั่งรายละเอียดรายสัปดาห์">${weeklyAction('close','close','ปิดหน้าต่าง')}${open?weeklyAction('open','open','เปิดรายงาน'):''}${datesLabel?weeklyAction('date','dates',datesLabel):''}${weeklyAction('delete','delete','ลบ')}${weeklyAction('edit','edit','แก้ไข')}</div></article>`;
 }
 return {table:projectTable,summary:weeklySummary,detail:weeklyDetail,detailDialog:weeklyDetailDialog};
}
const shape=['projects','reports','contractRegistry','contractors','workNames'];
const fail=reason=>({status:'full-workspace-required',reason});
const same=(a,b)=>!!a&&!!b&&a.connection===b.connection&&a.reportId===b.reportId&&a.funding===b.funding&&a.year===b.year&&a.revision===b.revision;

/**
 * Own the first edit click after a read-only weekly projection.
 * Never send a projection to a writer. Install a verified canonical workspace
 * synchronously, then open the original editor. An action is not a save command.
 * `begin(projectId)` resolves asynchronously with the outcome. Concurrent calls in
 * the same scope share the first intent's promise; they do not switch projects.
 * `installFullWorkspace(data, scope)` must return literal `true` synchronously
 * after installation. A promise or any other value leaves the editor closed.
 * @param {object} callbacks Host integration for the current weekly screen.
 * @param {() => ({connection: object,reportId:string,funding:string,year:number,revision:number,online:boolean}|null)} callbacks.readContext Current scope; its connection identity must stay stable.
 * @param {() => Promise<object>} callbacks.loadFullWorkspace Reads the canonical workspace, not a projection.
 * @param {(data:object,scope:object) => boolean} callbacks.installFullWorkspace Installs synchronously and returns literal true on success.
 * @param {(target:{reportId:string,projectId:string,revision:number}) => void} callbacks.openEditor Opens the original editor; must not save.
 * @returns {{begin:(projectId:string)=>Promise<object>,cancel:()=>void}} Edit trigger and pending-intent cancellation.
 */
export function createWeeklyEditHandoff({readContext,loadFullWorkspace,installFullWorkspace,openEditor}){
 let pending=null, generation=0;
 /** @param {string} projectId Canonical project to open. @returns {Promise<object>} First pending intent's result for the same scope; never saves. */
 function begin(projectId){
  const current=readContext();
  // Capture scalar scope values; the host may mutate its context object in place.
  const scope=current?{...current}:current;
  if(!scope?.connection||!scope.reportId||!scope.funding||!Number.isSafeInteger(scope.year)||
     !Number.isSafeInteger(scope.revision)||typeof projectId!=='string'||!projectId)
    return Promise.resolve(fail('missing-scope'));
  if(!scope.online)return Promise.resolve(fail('offline'));
  if(pending&&same(scope,pending.scope))return pending.promise;
  const request={scope,generation,projectId,promise:null};
  const stillCurrent=()=>request===pending&&generation===request.generation&&same(scope,readContext())&&readContext().online===true;
  pending=request;
  request.promise=Promise.resolve().then(async()=>{
   try{
    const d=await loadFullWorkspace();
    if(!stillCurrent())return fail('superseded');
    if(!d||d.version==='weekly-scope-v2'||d.loadedScope||d.referenceDeferred||
       d.revision!==scope.revision||shape.some(k=>!Array.isArray(d[k])))return fail('invalid-full-workspace');
    const report=d.reports.find(r=>r.id===scope.reportId&&r.year===scope.year&&(r.funding||'DOH')===scope.funding);
    if(!report||report.locked!==false||!report.entries||!Object.prototype.hasOwnProperty.call(report.entries,projectId)||
       !d.projects.some(p=>p.id===projectId&&p.year===scope.year&&(p.funding||'DOH')===scope.funding))return fail('invalid-edit-target');
    if(installFullWorkspace(d,scope)!==true)return fail('workspace-not-installed');
    if(!stillCurrent())return fail('superseded');
    openEditor({reportId:scope.reportId,projectId,revision:scope.revision});
    return {status:'editor-opened',projectId};
   }catch{return fail('full-workspace-load-failed');}
   finally{if(pending===request)pending=null;}
  });
  return request.promise;
 }
 return {begin,cancel(){generation++;pending=null;}};
}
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
