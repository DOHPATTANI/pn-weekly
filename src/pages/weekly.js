// Page module: /weekly (/pn-weekly/weekly)
PN_PAGES.weekly = ctx => {
 const {
  state, year, funding, header, periodBar, weeklyArchiveStatus,
  weeklySummary, projectTable, report, activeRows, missingPaymentDates, miniIcon
 } = ctx;
 const r = report();
 if (r.id === 'EMPTY' || (r.funding || 'DOH') !== funding || (r.year && r.year !== year)) {
  return header('อัปเดตรายสัปดาห์', 'ยังไม่มีรายงานของกลุ่มงบและปีที่เลือก', '<button class="btn" data-action="restore">↑ นำเข้า JSON</button><button class="btn primary" data-action="new-report">＋ สร้างสัปดาห์รายงาน</button>')
   + periodBar()
   + '<div class="notice">เพิ่มสัญญาหรือใช้เมนูนำเข้า / ส่งออกในทะเบียนสัญญา แล้วกดสร้างสัปดาห์รายงาน</div>';
 }
 const rows = activeRows();
 const records = registryRecords(state, year, funding);
 const budgetStrip = renderScopeBudgetStrip(selectScopeBudgetSummary(state, records, rows));
 return header('อัปเดตรายสัปดาห์', 'วันอ้างอิงคำนวณ: ' + fmt(r.reference) + ' · สัปดาห์อังคาร–จันทร์', `<button class="btn" data-action="restore">↑ นำเข้า JSON</button><button class="btn" data-action="preview">ดูตัวอย่างรายงาน</button>${r.locked ? '<button class="btn primary" data-action="new-report">＋ สร้างสัปดาห์ถัดไป</button>' : '<button class="btn" data-action="carry">ดึงค่าสัปดาห์ก่อน</button><button class="btn" data-action="confirm-unchanged">ยืนยันรายการที่ไม่เปลี่ยน</button><button class="btn primary" data-action="lock">✓ ตรวจสอบและเก็บรายงาน</button>'}`)
  + periodBar()
  + weeklyArchiveStatus()
  + (!r.locked ? `<div class="week-management"><button class="btn" data-action="edit-week">${miniIcon('edit')} แก้ไขช่วงสัปดาห์</button><button class="btn danger" data-action="cancel-week">${miniIcon('delete')} ยกเลิกสัปดาห์</button></div>` : '')
  + (!r.locked && missingPaymentDates(r).length ? `<div class="notice" role="status">ข้อมูลเดิมมีสถานะเบิกจ่ายแล้วแต่ยังไม่ระบุวันที่ ${missingPaymentDates(r).length} สัญญา สร้างและแก้ไขฉบับร่างได้ กรุณากดบันทึกวันที่ให้ครบก่อนปิดรายงาน <button class="text-link" data-filter="paid">ดูสัญญาที่เบิกจ่ายแล้ว</button></div>` : '')
  + budgetStrip
  + weeklySummary(rows)
  + projectTable(rows, true);
};
