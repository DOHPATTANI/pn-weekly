// Page module: /quality (/pn-weekly/quality)
PN_PAGES.quality = ctx => {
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
 const summaryMetrics = renderReferenceMetrics(
  selectManagementReferenceMetrics({
   openIssues: openCount,
   reviewedIssues: reviewedCount,
   importCount: (state.importHistory || []).length,
   auditCount: (state.audit || []).length
  }),
  'quality'
 );

 return header('ตรวจข้อมูล', 'ตรวจแล้วสามารถซ่อนจากรายการค้างตรวจ และเปิดดูย้อนหลังได้', '')
  + summaryMetrics
  + periodBar(false)
  + `<div class="card"><div class="tabs"><button data-quality-mode="open" class="${qualityMode === 'open' ? 'active' : ''}">รอตรวจ ${openCount}</button><button data-quality-mode="reviewed" class="${qualityMode === 'reviewed' ? 'active' : ''}">ตรวจแล้ว ${reviewedCount}</button></div><div class="table-scroll"><table data-table-owner="quality" data-selection-key="quality" data-selection-ids="${esc(JSON.stringify(issues.map(qualityReviewKey)))}"><thead><tr><th>ประเด็น</th><th>รายการ</th><th>ดำเนินการ</th></tr></thead><tbody>${issues.slice((currentPage - 1) * size, currentPage * size).map(x => `<tr data-select-id="${esc(qualityReviewKey(x))}"><td>${esc(x.type)}</td><td>${esc(x.label)}</td><td>${x.contractorId ? `<button class="btn" data-transfer-contractor="${esc(x.contractorId)}">ตรวจและย้ายผู้รับจ้าง</button>` : x.reportId ? `<button class="btn" data-open-report="${esc(x.reportId)}">เปิดรายงาน</button>` : `<button class="btn" data-registry-edit="${esc(x.registryId)}">ตรวจสัญญา</button>`}<button class="btn" data-quality-review="${esc(qualityReviewKey(x))}">${qualityMode === 'reviewed' ? 'นำกลับไปรอตรวจ' : 'ตรวจแล้ว / ผ่าน'}</button></td></tr>`).join('') || '<tr><td colspan="3" class="empty">ไม่มีรายการในหมวดนี้</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${pages}</span><div class="actions"><button class="btn" data-quality-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button class="btn" data-quality-page="${currentPage + 1}" ${currentPage === pages ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
};
