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
