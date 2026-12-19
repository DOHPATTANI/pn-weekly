// Page module: /settings (/pn-weekly/settings)
export const createSettingsPage = () => ctx => {
 const { state, cloudMode, cloud, outbox, header, themeSettingsCard, field } = ctx;
 const cloudText = cloudMode ? 'ออนไลน์ (เชื่อมต่อ Supabase แล้ว)' : cloud.config() ? 'ออฟไลน์ (มีการตั้งค่า Cloud พร้อมซิงค์)' : 'โหมดบนเครื่อง (Local)';
 const outboxText = outbox.length ? `มีงานรอส่ง ${outbox.length} รายการ` : 'ซิงค์ครบถ้วน';
 const downloadIcon = '<svg class="pn-inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
 const uploadIcon = '<svg class="pn-inline-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 16v5h16v-5"/></svg>';
 return header('ตั้งค่าระบบ', 'กำหนดการแสดงผลและการตั้งค่าระบบ')
  + `<div class="settings-stack">${themeSettingsCard()}<div class="card settings-section"><h2>ข้อมูลระบบส่วนกลาง</h2><form id="settings-form"><div class="form-grid">${field('หน่วยงาน', 'organization', state.settings.organization, 'text', 'required')}${field('ชื่อระบบ', 'systemName', state.settings.systemName, 'text', 'required')}<label class="field">โลโก้ PNG (ไม่เกิน 500 KB)<input id="logo-file" type="file" accept="image/png"><span class="hint">ใช้ทั้งหน้าเว็บและไอคอนแท็บ</span></label>${state.settings.logo ? `<div class="field"><img src="${state.settings.logo}" alt="โลโก้ปัจจุบัน" width="56" height="56" class="settings-logo-preview"><label><input type="checkbox" name="removeLogo"> ลบโลโก้</label></div>` : ''}</div><div class="settings-footer"><div class="sync-info"><span>สถานะ Cloud: ${cloudText}</span><span class="sync-outbox">${outboxText}</span></div><div class="dialog-actions"><button class="btn primary" type="submit">บันทึกข้อมูลระบบส่วนกลาง</button></div></div></form></div><section class="card backup-settings"><h2>สำรองและกู้คืนข้อมูลขั้นสูง (JSON)</h2><p class="sub">ส่งออกทะเบียนสัญญา รายงานประจำสัปดาห์ และประวัติการเปลี่ยนแปลงเป็นไฟล์ JSON (ปัจจุบัน ${state.projects.length} สัญญา และ ${state.reports.filter(r => r.id !== 'EMPTY').length} รายงาน)</p><div class="actions"><button type="button" class="btn pn-management-action" data-action="backup">${downloadIcon}<span>สำรองข้อมูลทั้งหมด (JSON)</span></button><button type="button" class="btn pn-management-action" data-action="restore">${uploadIcon}<span>นำเข้าข้อมูล JSON</span></button></div></section></div>`;
};


/** One non-modal notice per failed-persistence episode. Never blocks an unsaved form. */
export function createWeeklyDraftRiskNotice() {
 let shown=false,notice;
 return (enabled,atRisk)=>{
  if(!atRisk)shown=false;
  if(!enabled||!atRisk){if(notice)notice.hidden=true;return;}
  if(shown)return;
  if(!notice){
   notice=document.createElement('aside');
   notice.id='weekly-draft-risk';
   notice.hidden=true;
   notice.innerHTML='<p role="alert" aria-atomic="true"></p><button type="button" class="btn" aria-label="ปิดการแจ้งเตือน">ปิด</button>';
   const dismiss=notice.querySelector('button');
   dismiss.onpointerdown=event=>event.preventDefault(); // Do not blur/save the active inline editor.
   dismiss.onclick=()=>{notice.hidden=true;};
   document.body.append(notice);
  }
  shown=true;
  const message=notice.querySelector('p');
  message.textContent='';
  notice.hidden=false;
  message.textContent='เก็บร่างบนอุปกรณ์นี้ไม่ได้ ค่าที่ยังไม่ได้บันทึกอาจหายเมื่อปิดหรือรีเฟรชหน้าเว็บ กรุณาเก็บค่าที่กรอกไว้หรือตรวจผลการบันทึกก่อนออก';
 };
}
