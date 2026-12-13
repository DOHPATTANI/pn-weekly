// Page module: /reports (/pn-weekly/reports)
export const createReportsPage = getBindings => ctx => {
 const { esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, miniIcon } = getBindings();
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

 return header('คลังรายงานประจำสัปดาห์', 'รวบรวมและค้นหารายงานประจำสัปดาห์', '<button class="btn primary" data-action="new-report" data-ref-visible="true">＋ สร้างสัปดาห์รายงาน</button>')
  + `<div class="card archive-panel">${archiveFilters()}<div class="table-scroll"><table class="archive-table" data-table-owner="archive" data-selection-key="reports:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(list.map(x => x.id)))}"><thead><tr><th>สัปดาห์</th><th>ช่วงวันที่</th><th>จำนวนงาน</th><th>สถานะ</th><th scope="col" data-table-action-header>รายงาน</th></tr></thead><tbody>${shown.map(r => `<tr data-select-id="${r.id}"><td class="archive-week"><strong>${esc(weekLabel(r))}</strong></td><td class="archive-dates tabular-nums">${r.end ? archiveDateRange(r.start, r.end) : 'ต้นฉบับไม่ระบุช่วงวันที่'}${r.modifiedAt ? `<button class="amended-indicator" data-amend-info="${r.id}" aria-label="ดูวันที่แก้ไขล่าสุด">✎ แก้ไขแล้ว</button>` : ''}</td><td class="archive-count tabular-nums">${r._entryCount ?? rowsFor({ ...state, activeFunding: funding }, r, year).length} สัญญา</td><td class="archive-status"><span class="pill ${r.locked ? 'archive-locked' : 'warn'}">${r.locked ? 'เก็บแล้ว · แก้ไขได้' : 'กำลังตรวจยืนยัน'}</span></td><td class="archive-open"><div class="actions archive-actions"><button class="btn pn-management-action" type="button" data-preview-archive-report="${esc(r.id)}">${miniIcon('eye')}<span>ดูตัวอย่างรายงาน</span></button><button class="btn pn-management-action" type="button" data-open-report="${esc(r.id)}"${r.locked ? ' data-edit-week-from-archive' : ''}>${miniIcon(r.locked ? 'edit' : 'open')}<span>${r.locked ? 'เปิดเพื่อแก้ไข' : 'เปิดข้อมูลรายสัปดาห์'}</span></button></div></td></tr>`).join('') || '<tr><td colspan="5" class="empty">ไม่พบรายงาน ลองเปลี่ยนปี กลุ่มงบ หรือคำค้น</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${max}</span><div class="actions"><button class="btn" data-archive-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button class="btn" data-archive-page="${currentPage + 1}" ${currentPage === max ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
};
