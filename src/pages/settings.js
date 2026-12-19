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

/**
 * Only bypass the old blocking startup when the first report is fully present
 * and its existing linking audit proves no automatic repair is needed.
 */
export function canDeferStartupBranding(data, report, normalize, audit) {
 const scope=data.loadedScope;
 if(!scope||!report||!report.entries||report._unloaded||report.year!==scope.year||(report.funding||'DOH')!==scope.funding||!Array.isArray(data.contractors))return false;
 if(report.locked&&Object.keys(report.entries).length&&!Object.keys(report.snapshots||{}).length)return false;
 try{
  // Audit the same normalized shape as synchronizeReport without mutating the incoming workspace.
  const normalized=normalize(structuredClone(data)),candidate=normalized.reports.find(item=>item.id===scope.reportId);
  return !!candidate&&audit(normalized,candidate,scope.year,scope.funding).missing.length===0;
 }catch{return false;}
}

const startupBrandingCacheKey=connection=>'pn-weekly-branding:'+connection.url;
const validStartupLogo=value=>/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value)?value:'';
const cachedBrandingScope=data=>data.loadedScope&&JSON.stringify([data.revision,data.loadedScope.year,data.loadedScope.funding,data.loadedScope.reportId]);
function readStartupBrandingCache(connection){
 try{return JSON.parse(localStorage.getItem(startupBrandingCacheKey(connection))||'null');}catch{return null;}
}
/** Restore only proven artwork for the same device snapshot; never replace an explicit blank. */
export function restoreStartupBrandingCache(data,connection){
 if(!data?.referenceDeferred||!data.settings||typeof data.settings!=='object'||data.settings.logo!==undefined||!connection)return;
 const asset=readStartupBrandingCache(connection),scope=cachedBrandingScope(data);
 if(scope&&asset?.scope===scope&&typeof asset.logo==='string')data.settings.logo=validStartupLogo(asset.logo);
}

/** Wait for the existing read only while early browser history points to Settings. */
export async function settleStartupSettingsBranding(finish,isSettings,owns){
 if(!finish)return;
 let settled=false;
 const pending=finish(owns,false).finally(()=>{settled=true;});
 while(isSettings()&&!settled){
  const route=new AbortController();
  const moved=new Promise(resolve=>window.addEventListener('popstate',resolve,{once:true,signal:route.signal}));
  try{await Promise.race([pending,moved]);}finally{route.abort();}
 }
}

/**
 * Fetch the optional logo without delaying the operational workspace. Only use cache
 * owned by this connection, and wait for the owning screen to install before applying it.
 * @returns {Function} Deferred, guarded logo update to call after the first render.
 */
export function prepareStartupBranding(data, cloud) {
 const connection=cloud.config(),cached=readStartupBrandingCache(connection);
 const settings=data.settings, revision=data.revision,scope=cachedBrandingScope(data);
 if(scope&&cached?.scope===scope&&typeof cached.logo==='string')settings.logo=validStartupLogo(cached.logo);
 const initialLogo=settings.logo;
 const response=cloud.loadBrandingCloud(cached?.hash,{quiet:true}).catch(()=>null);
 return async (isCurrent,paint=true)=>{
  const branding=await response,asset=branding?.notModified?cached:branding;
  if(typeof asset?.logo!=='string'||!navigator.onLine||cloud.config()!==connection||!isCurrent(data)||data.settings!==settings||data.revision!==revision||settings.logo!==initialLogo)return;
  const logo=validStartupLogo(asset.logo);
  try{localStorage.setItem(startupBrandingCacheKey(connection),JSON.stringify({...asset,logo,scope}));}catch{}
  settings.logo=logo;
  if(paint&&(initialLogo||'')!==logo)paintWorkspaceLogo(logo);
 };
}

/** Update the brand logo and favicon without touching the current page title or body. */
export function paintWorkspaceLogo(value) {
 const logo=document.querySelector('.brand .logo');
 logo.classList.toggle('uploaded-logo',!!value);
 if(value){
  const image=document.createElement('img');
  image.alt='โลโก้';image.src=value;logo.replaceChildren(image);
 }else logo.innerHTML='P<span>n</span>';
 let icon=document.querySelector('link[rel=icon]');
 if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon);}
 icon.href=value||'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#145744"/><text x="13" y="44" font-size="36" fill="white">P</text></svg>');
}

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
