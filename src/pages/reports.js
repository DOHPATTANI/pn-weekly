// Page module: /reports (/pn-weekly/reports)
export const createReportsPage = getBindings => ctx => {
 const { esc, fmt, reportMatchesScope, rowsFor, sortTableRecords, renderIconAction, renderPnStatusBadge } = getBindings();
 const {
  state, year, funding, archiveQuery, archiveStatus, getArchivePage, setArchivePage,
  header, archiveFilters, tableSize, weekLabel, archiveDateRange
 } = ctx;
 const scopedAll = state.reports.filter(r => reportMatchesScope(state, r, year, funding));
 const list = sortTableRecords(
  scopedAll.filter(r => (!archiveStatus || (archiveStatus==='locked'?r.locked:!r.locked)) && (!archiveQuery || (weekLabel(r) + ' ' + fmt(r.start) + ' ' + fmt(r.end)).includes(archiveQuery)))
   .sort((a, b) => (b.end || '').localeCompare(a.end || '')),
  'archive',
  r => [weekLabel(r), r.start, r._entryCount ?? Object.keys(r.entries || {}).length, r.locked ? 'เก็บรายงานแล้ว' : 'ฉบับร่าง']
 );
 const size = tableSize('archive');
 const max = Math.max(1, Math.ceil(list.length / size));
 const currentPage = Math.min(max, getArchivePage());
 setArchivePage(currentPage);
 const shown = list.slice((currentPage - 1) * size, currentPage * size);

 const addIcon = '<svg class="pn-inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
 const editIcon = '<svg class="pn-inline-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 4.8 4.7 4.7L8.2 20.5 3.5 21.4l.9-4.7Z"/></svg>';
 return header('คลังรายงานประจำสัปดาห์', 'รวบรวมและค้นหารายงานประจำสัปดาห์', `<button type="button" class="btn primary pn-management-action" data-action="new-report" data-ref-visible="true">${addIcon}<span>สร้างสัปดาห์รายงาน</span></button>`)
  + `<div class="card archive-panel">${archiveFilters()}<div class="table-scroll"><table class="archive-table" data-table-owner="archive" data-selection-key="reports:${funding}:${year}" data-selection-ids="${esc(JSON.stringify(list.map(x => x.id)))}"><thead><tr><th>สัปดาห์</th><th>ช่วงวันที่</th><th>จำนวนงาน</th><th>สถานะ</th><th scope="col" data-table-action-header>จัดการ</th></tr></thead><tbody>${shown.map(r => `<tr data-select-id="${r.id}"><td class="archive-week"><strong>${esc(weekLabel(r))}</strong></td><td class="archive-dates tabular-nums">${r.end ? archiveDateRange(r.start, r.end) : 'ต้นฉบับไม่ระบุช่วงวันที่'}${r.modifiedAt ? `<button type="button" class="amended-indicator" data-amend-info="${r.id}" aria-label="ดูวันที่แก้ไขล่าสุด">${editIcon}<span>แก้ไขแล้ว</span></button>` : ''}</td><td class="archive-count tabular-nums">${r._entryCount ?? rowsFor({ ...state, activeFunding: funding }, r, year).length} สัญญา</td><td class="archive-status">${renderPnStatusBadge(r.locked?'success':'warning',r.locked?'เก็บแล้ว (แก้ไขได้)':'กำลังตรวจยืนยัน')}</td><td class="archive-open"><div class="actions archive-actions">${renderIconAction('preview', 'data-preview-archive-report', r.id)}${r.locked ? renderIconAction('edit', 'data-edit-week-from-archive data-open-report', r.id, {label:'เปิดเพื่อแก้ไข'}) : renderIconAction('open', 'data-open-report', r.id)}</div></td></tr>`).join('') || '<tr><td colspan="5" class="empty">ไม่พบรายงาน ลองเปลี่ยนปี กลุ่มงบ หรือคำค้น</td></tr>'}</tbody></table></div><div class="table-foot"><span>หน้า ${currentPage} / ${max}</span><div class="actions"><button type="button" class="btn" data-archive-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>ก่อนหน้า</button><button type="button" class="btn" data-archive-page="${currentPage + 1}" ${currentPage === max ? 'disabled' : ''}>ถัดไป</button></div></div></div>`;
};
