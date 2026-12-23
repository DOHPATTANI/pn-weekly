// Page module: /quality (/pn-weekly/quality)
export const createQualityPage = getBindings => ctx => {
 const { esc, managementActionIcon, renderIconAction, qualityIssues, qualityReviewKey, sortTableRecords } = getBindings();
 const {
  state, year, funding, qualityMode, getQualityPage, setQualityPage,
  header, periodBar, tableSize
 } = ctx;
 const all = qualityIssues(state, year, funding);
 const reviewed = state.settings.qualityReviews || {};
 const openCount = all.filter(x => !reviewed[qualityReviewKey(x)]).length;
 const reviewedCount = all.filter(x => reviewed[qualityReviewKey(x)]).length;
 const issues = sortTableRecords(
  all.filter(x => qualityMode === 'reviewed' ? !!reviewed[qualityReviewKey(x)] : !reviewed[qualityReviewKey(x)]),
  'quality',
  x => [x.type, x.label]
 );
 const size = tableSize('quality');
 const pages = Math.max(1, Math.ceil(issues.length / size));
 const currentPage = Math.min(getQualityPage(), pages);
 setQualityPage(currentPage);

 return header('ตรวจข้อมูลและแก้ไขประเด็น', 'ตรวจสอบความถูกต้องและติดตามประเด็นข้อมูล', '')
  + periodBar(false)
  + `<div class="card quality-panel"><div class="tabs"><button type="button" data-quality-mode="open" class="${qualityMode === 'open' ? 'active' : ''}">รอตรวจ (${openCount})</button><button type="button" data-quality-mode="reviewed" class="${qualityMode === 'reviewed' ? 'active' : ''}">ตรวจแล้ว (${reviewedCount})</button></div><div class="table-scroll"><table data-table-owner="quality" data-selection-key="quality" data-selection-ids="${esc(JSON.stringify(issues.map(qualityReviewKey)))}"><thead><tr><th>ประเด็น</th><th>รายการ</th><th>จัดการ</th></tr></thead><tbody>${issues.slice((currentPage - 1) * size, currentPage * size).map(x => `<tr data-select-id="${esc(qualityReviewKey(x))}"><td><span class="quality-issue-badge">${esc(x.type)}</span></td><td>${esc(x.label)}</td><td><div class="actions">${x.contractorId ? `<button type="button" class="btn" data-transfer-contractor="${esc(x.contractorId)}">ตรวจและย้ายผู้รับจ้าง</button>` : x.reportId ? `<button type="button" class="btn pn-management-action" data-open-report="${esc(x.reportId)}">${managementActionIcon('open')}<span>เปิดรายงาน</span></button>` : renderIconAction('edit','data-registry-edit',x.registryId,{label:'ตรวจสัญญา',text:'ตรวจสัญญา'})}<button type="button" class="btn pn-management-action" data-quality-review="${esc(qualityReviewKey(x))}">${managementActionIcon(qualityMode === 'reviewed' ? 'archive' : 'confirm')}<span>${qualityMode === 'reviewed' ? 'นำกลับไปรอตรวจ' : 'ตรวจแล้ว'}</span></button></div></td></tr>`).join('') || '<tr><td colspan="3" class="empty">ไม่มีรายการในหมวดนี้</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${pages}</span><div class="actions"><button type="button" class="btn" data-quality-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button type="button" class="btn" data-quality-page="${currentPage + 1}" ${currentPage === pages ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
};
