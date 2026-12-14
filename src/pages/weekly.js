// Page module: /weekly (/pn-weekly/weekly)
export const createWeeklyPage = getBindings => ctx => {
 const { fmt } = getBindings();
 const {
  year, funding, header, periodBar,
  weeklySummary, projectTable, report, activeRows, missingPaymentDates, weeklyReviewEligible, miniIcon, sharedFilterSection
 } = ctx;
 const r = report();
 if (r.id === 'EMPTY' || (r.funding || 'DOH') !== funding || (r.year && r.year !== year)) {
  return header('อัปเดตรายสัปดาห์', 'ติดตามและอัปเดตความก้าวหน้าประจำสัปดาห์', '<button class="btn" data-action="restore">↑ นำเข้า JSON</button><button class="btn primary" data-action="new-report" data-ref-visible="true">＋ สร้างสัปดาห์รายงาน</button>')
   + periodBar()
   + sharedFilterSection()
   + '<div class="card notice">เพิ่มสัญญาหรือใช้เมนูนำเข้า / ส่งออกในทะเบียนสัญญา แล้วกดสร้างสัปดาห์รายงาน</div>';
 }
 const rows = activeRows();
 return header('อัปเดตรายสัปดาห์', 'วันอ้างอิงคำนวณ: ' + fmt(r.reference) + ' · สัปดาห์อังคาร–จันทร์', `<button class="btn" data-action="restore">↑ นำเข้า JSON</button><button class="btn" data-action="preview">ดูตัวอย่างรายงาน</button>${r.locked ? '<button class="btn" data-action="amend-report" data-ref-visible="true">แก้ไขรายงานนี้</button><button class="btn primary" data-action="new-report" data-ref-visible="true">＋ สร้างสัปดาห์ถัดไป</button>' : '<button class="btn" data-action="carry">ดึงค่าสัปดาห์ก่อน</button><button class="btn" data-action="confirm-unchanged">ยืนยันรายการที่ไม่เปลี่ยน</button><button class="btn primary" data-action="lock" data-ref-visible="true">✓ ตรวจสอบและเก็บรายงาน</button>'}`)
  + periodBar()
  + weeklyArchiveStatus(r,weeklyReviewEligible)
  + (!r.locked ? `<div class="week-management"><button class="btn" data-action="edit-week">${miniIcon('edit')} แก้ไขช่วงสัปดาห์</button><button class="btn danger" data-action="cancel-week">${miniIcon('delete')} ยกเลิกสัปดาห์</button></div>` : '')
  + (!r.locked && missingPaymentDates(r).length ? `<div class="notice" role="status">ข้อมูลเดิมมีสถานะเบิกจ่ายแล้วแต่ยังไม่ระบุวันที่ ${missingPaymentDates(r).length} สัญญา สร้างและแก้ไขฉบับร่างได้ กรุณากดบันทึกวันที่ให้ครบก่อนปิดรายงาน <button class="text-link" data-filter="paid">ดูสัญญาที่เบิกจ่ายแล้ว</button></div>` : '')
  + weeklySummary(rows)
  + sharedFilterSection()
  + projectTable(rows, true);
};

function weeklyArchiveStatus(r,weeklyReviewEligible){const entries=Object.values(r.entries||{}).filter(weeklyReviewEligible),count=entries.filter(e=>e.confirmed).length;if(r.locked)return '';return `<div class="notice weekly-archive-status" role="status"><span><strong>ฉบับร่าง · ยืนยันแล้ว ${count} / ${entries.length} รายการ</strong><br><span data-paid-carry-count hidden></span><button class="btn" type="button" data-paid-saved-show-all hidden>ดูทั้งหมด รวมงานเบิกจ่ายแล้ว</button>ยืนยันรายการแล้วต้องกดเก็บรายงานเพื่อบันทึกเข้าคลัง</span><button type="button" class="btn" data-action="lock">ตรวจข้อมูลก่อนเก็บรายงาน</button></div>`;}
