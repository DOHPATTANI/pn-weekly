// Page module: /reports (/pn-weekly/reports)
PN_PAGES.reports = ctx => {
 const {
  state, year, funding, archiveQuery, getArchivePage, setArchivePage,
  header, archiveFilters, tableSize, weekLabel, archiveDateRange
 } = ctx;
 const scopedAll = state.reports.filter(r => reportMatchesScope(state, r, year, funding));
 const list = sortTableRecords(
  scopedAll.filter(r => !archiveQuery || (weekLabel(r) + ' ' + fmt(r.start) + ' ' + fmt(r.end)).includes(archiveQuery))
   .sort((a, b) => (b.end || '').localeCompare(a.end || '')),
  'archive',
  r => [weekLabel(r), r.start, r._entryCount ?? Object.keys(r.entries || {}).length, r.locked ? 'เก็บรายงานแล้ว' : 'ฉบับร่าง']
 );
 const size = tableSize('archive');
 const max = Math.max(1, Math.ceil(list.length / size));
 const currentPage = Math.min(max, getArchivePage());
 setArchivePage(currentPage);
 const shown = list.slice((currentPage - 1) * size, currentPage * size);
 const summaryMetrics = renderReferenceMetrics(selectReportsReferenceMetrics(scopedAll), 'reports');

 return header('คลังรายงาน', 'รายงานประจำสัปดาห์ เรียงจากล่าสุดก่อน', '')
  + summaryMetrics
  + archiveFilters()
  + `<div class="card archive-panel"><div class="table-scroll"><table class="archive-table" data-table-owner="archive" data-selection-key="reports:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(list.map(x => x.id)))}"><thead><tr><th>สัปดาห์</th><th>ช่วงวันที่</th><th>จำนวนงาน</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>${shown.map(r => `<tr data-select-id="${r.id}"><td class="archive-week"><strong>${esc(weekLabel(r))}</strong></td><td class="archive-dates">${r.end ? archiveDateRange(r.start, r.end) : 'ต้นฉบับไม่ระบุช่วงวันที่'}${r.modifiedAt ? `<button class="amended-indicator" data-amend-info="${r.id}" aria-label="ดูวันที่แก้ไขล่าสุด">✎ แก้ไขแล้ว</button>` : ''}</td><td class="archive-count">${r._entryCount ?? rowsFor({ ...state, activeFunding: funding }, r, year).length}<span class="mobile-unit"> งาน</span></td><td class="archive-status"><span class="pill ${r.locked ? '' : 'warn'}">${r.locked ? 'เก็บรายงานแล้ว' : 'ฉบับร่าง'}</span></td><td class="archive-open"><button class="btn primary" data-open-report="${r.id}">เปิดรายงาน</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">ไม่พบรายงาน ลองเปลี่ยนปี กลุ่มงบ หรือคำค้น</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${max}</span><div class="actions"><button class="btn" data-archive-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button class="btn" data-archive-page="${currentPage + 1}" ${currentPage === max ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
};
