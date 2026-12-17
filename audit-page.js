// Page module: /audit (/pn-weekly/audit)
export const createAuditPage = getBindings => ctx => {
 const { esc, historyRowMatches, importHistoryHTML } = getBindings();
 const { state, auditQuery, auditFilter, importHistoryPage, historyPageData, header } = ctx;
 const local = (state.importHistory || []).flatMap(run => (run.changes || []).map((change, changeIndex) => ({ run, change, changeIndex })))
  .filter(({ run, change }) => historyRowMatches(run, change, auditQuery, auditFilter));
 const result = historyPageData || {
  rows: local.slice((importHistoryPage - 1) * 25, importHistoryPage * 25),
  page: importHistoryPage,
  total: local.length,
  pages: Math.max(1, Math.ceil(local.length / 25))
 };

 const downloadIcon = '<svg class="pn-inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
 return header('ประวัติการเปลี่ยนแปลง', 'บันทึกกิจกรรมและการแก้ไขข้อมูล', `<button type="button" class="btn pn-management-action" data-action="export-import-history" data-ref-visible="true">${downloadIcon}<span>ส่งออกประวัติ CSV</span></button>`)
  + `<div class="card audit-panel"><div class="audit-toolbar"><input id="audit-search" class="search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" aria-label="ค้นหาประวัติ" placeholder="ค้นหาชื่อไฟล์ การดำเนินการ หรือชื่อช่อง" value="${esc(auditQuery)}"><div class="audit-filter-tabs actions" role="group" aria-label="ประเภทการเปลี่ยนแปลง">${[['all', 'ทั้งหมด'], ['updated', 'อัปเดต'], ['new', 'เพิ่มใหม่'], ['removed', 'เอาออก']].map(([k, l]) => `<button type="button" class="pill-toggle ${auditFilter === k ? 'active' : ''}" data-audit-filter="${k}" aria-pressed="${auditFilter === k}">${l}</button>`).join('')}</div></div>${importHistoryHTML(result, result.page)}</div><div class="card"><h2>บันทึกกิจกรรมล่าสุด</h2>${(historyPageData?.audit || state.audit).slice(0, 20).map(a => `<div class="audit-item"><span>${esc(a.action)}</span><span class="sub">${new Date(a.at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</span></div>`).join('') || '<p class="empty">ยังไม่มีประวัติ</p>'}</div>`;
};
