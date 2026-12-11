const escapeCsvReview = value => String(value).replace(/[&<>"']/g, ch => ({
 '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const formatCsvReviewValue = value => value == null || value === '' ? 'ไม่ระบุ' :
 Array.isArray(value) ? value.map(formatCsvReviewValue).join(', ') :
 typeof value === 'object' ? JSON.stringify(value) : String(value);
const formatCell = value => escapeCsvReview(formatCsvReviewValue(value));

export function renderCsvReviewPanel({ rows, omittedColumns = [], blankWidthCount = 0, manual = false, allowConfirm = false, stale = false, showUpdatedPopup = false }) {
 const groups = { new:[], changed:[], unchanged:[], conflict:[] };
 for (const row of rows) {
  if (!Object.hasOwn(groups,row.status)) throw Error('สถานะการตรวจไฟล์ไม่ถูกต้อง');
  groups[row.status].push(row);
 }
 const heading=manual?'ตรวจค่าที่แก้ในทะเบียน':'ตรวจข้อมูลก่อนนำเข้า CSV';
 const tableName=manual?'เปรียบเทียบค่าที่แก้':'รายการข้อมูลเดิมและข้อมูลจาก CSV';
 const ready = allowConfirm && !stale && !groups.conflict.length && !!(groups.new.length + groups.changed.length);
 const statuses = ['เพิ่มใหม่','เปลี่ยน','เหมือนเดิม (ข้าม)','ขัดกัน'];
 const diffRows = ['new','changed'].flatMap(status => groups[status].flatMap(row =>
  (row.changes?.length ? row.changes : [{label:'ข้อมูลใหม่',before:null,after:row.summary}]).map(change =>
   `<tr><td>${formatCell(row.label)}</td><td>${formatCell(change.label||change.field)}</td><td>${formatCell(change.before)}</td><td>${formatCell(change.after)}</td></tr>`
  )
 )).join('');
 const errors = groups.conflict.map(r => `<li>${formatCell(r.label)}: ${formatCell(r.reason)}</li>`).join('');
 return `<section class="hw-import-card" style="background:var(--bg-surface);color:var(--text-primary)" aria-label="${heading}">
  <h2>${heading}</h2>
  <p role="status">ยังไม่ได้บันทึกข้อมูล • ${Object.values(groups).map((group, i) => `${statuses[i]} ${group.length}`).join(' · ')}</p>
  ${stale ? '<p role="alert">กำลังตรวจข้อมูลล่าสุด ยังไม่ได้บันทึก</p>' : showUpdatedPopup ? (manual?'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ตรวจค่าล่าสุดเทียบกับค่าที่กรอก แล้วกดยืนยันอีกครั้ง</p>':'<p role="alert">ข้อมูลในทะเบียนเปลี่ยนตั้งแต่รอบก่อน ด้านล่างคือค่าล่าสุดเทียบกับ CSV หากต้องการใช้ค่าจาก CSV ให้กดยืนยันและบันทึก</p>') : ''}
  ${omittedColumns.length ? `<div role="note"><strong>คอลัมน์จากไฟล์ที่รอบนี้ไม่บันทึก</strong><p>ปุ่มยืนยันจะบันทึกเฉพาะค่าที่แสดงในตารางเปรียบเทียบด้านล่าง เก็บ CSV ต้นฉบับไว้สำหรับข้อมูลที่ยังไม่ลงทะเบียน</p><ul>${omittedColumns.map(c=>`<li><strong>${formatCell(c.header)}</strong> · แถวข้อมูล ${formatCell(c.rowNumbers.join(', '))} · ${formatCell(c.availability)}</li>`).join('')}</ul></div>` : ''}
  ${blankWidthCount ? `<p role="note">ช่วงผิวทางใหม่ ${formatCell(blankWidthCount)} แถวไม่มีความกว้างในไฟล์ ระบบจะไม่ใส่ค่าแทน</p>` : ''}
  ${errors ? `<div role="alert"><strong>พบช่วงที่ต้องตรวจ ไม่สามารถยืนยันชุดนี้</strong><ul>${errors}</ul></div>` : ''}
  ${diffRows ? `<div class="hw-table-scroll"><table aria-label="${tableName}"><thead><tr><th scope="col">รายการ</th><th scope="col">ช่องข้อมูล</th><th scope="col">ค่าเดิม</th><th scope="col">ค่าใหม่</th></tr></thead><tbody>${diffRows}</tbody></table></div>` : ''}
  <button type="button" class="btn primary" data-hw-action="confirm-csv-review"${ready?'':' disabled'}>ยืนยันและบันทึก</button>
 </section>`;
}
