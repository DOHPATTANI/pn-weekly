// Same-site UI for one owner session. Authentication never grants writer access on its own.
/** Bind the existing release profile's one sidebar trigger to a native modal dialog. */
export function bindPnOwnerLoginDialog({trigger,dialog,openOnStart=false}){
 const title=dialog.querySelector('[data-pn-owner-dialog-title-label]'),close=dialog.querySelector('[data-pn-owner-dialog-close]');
 const label=trigger.querySelector('[data-pn-owner-trigger-label]');
 let restoreFocus=false;
 const open=()=>{if(!dialog.open)dialog.showModal();trigger.setAttribute('aria-expanded','true');};
 const onTrigger=()=>{restoreFocus=true;open();};
 const onCloseButton=()=>dialog.close();
 const onDialogKey=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dialog.close();}};
 const onClose=()=>{trigger.setAttribute('aria-expanded','false');if(restoreFocus){restoreFocus=false;trigger.focus({preventScroll:true});}};
 trigger.addEventListener('click',onTrigger);close?.addEventListener('click',onCloseButton);dialog.addEventListener('close',onClose);dialog.addEventListener('keydown',onDialogKey);
 trigger.disabled=false;if(openOnStart)open();
 return {
  showOwnerState(allowed){const text=allowed?'บัญชีเจ้าของ':'เข้าสู่ระบบ';trigger.setAttribute('aria-label',text);if(label)label.textContent=text;if(title)title.textContent=text;},
  dispose(){
   trigger.removeEventListener('click',onTrigger);close?.removeEventListener('click',onCloseButton);
   dialog.removeEventListener('close',onClose);dialog.removeEventListener('keydown',onDialogKey);if(dialog.open)dialog.close();
   trigger.setAttribute('aria-expanded','false');trigger.disabled=true;
  },
 };
}
export function mountPnOwnerPanel({root,session,watchAuth,onOwnerState=()=>{},callback=false,allowIdentityLinking=false,directSocialSignIn=false}){
 if(!root||!session||typeof watchAuth!=='function')throw Error('Missing owner panel wiring');
 const doc=root.ownerDocument;
 const make=(tag,text='')=>{const e=doc.createElement(tag);e.textContent=text;return e;};
 const wrap=make('section');wrap.setAttribute('aria-label','ยืนยันบัญชีเจ้าของ');
 const form=make('form'),label=make('label','อีเมลเจ้าของ PN Weekly'),email=make('input');
 email.type='email';email.name='email';email.autocomplete='email';email.inputMode='email';email.required=true;
 label.append(email);
 const send=make('button','ส่งลิงก์ยืนยัน');send.type='submit';send.className='btn';
 const signOut=make('button','ออกจากโหมดเจ้าของ');signOut.type='button';signOut.className='btn';signOut.hidden=true;
 const status=make('p');status.setAttribute('role','status');status.className='hint';
 const choiceGroup=make('div');choiceGroup.className='pn-owner-provider-choices';choiceGroup.setAttribute('role','group');choiceGroup.setAttribute('aria-label','ช่องทางเข้าสู่ระบบ');
 const socialOptions=[['google','Google'],['facebook','Facebook'],['line','LINE']].map(([id,name])=>{
  const row=make('div'),mark=make('span'),icon=make('img'),button=make('button','ลงชื่อเข้าใช้ด้วย '+name),hint=make('p');
  row.className='pn-owner-provider-choice';mark.className='pn-owner-provider-mark pn-owner-mark-'+id;mark.setAttribute('aria-hidden','true');
  icon.alt='';icon.src=new URL('./owner-brand-'+id+'.png',import.meta.url).href;mark.append(icon);
  button.type='button';button.className='btn';button.disabled=true;
  hint.className='hint';hint.id='pn-owner-'+id+'-availability';button.setAttribute('aria-describedby',hint.id);
  row.append(button,hint,mark);choiceGroup.append(row);return{id,name,row,button,hint};
 });
 form.append(label,send);wrap.append(form,signOut,status,choiceGroup);root.append(wrap);
 let disposed=false,serial=0,allowed=false,signedIn=false,busy='',available={},linkable={},capabilityChecked=false,redirectTimer;
 const syncControls=()=>{
  const link=allowed&&allowIdentityLinking===true;
  form.hidden=allowed||signedIn;choiceGroup.hidden=(allowed||signedIn)&&!link;signOut.hidden=!allowed&&!signedIn;
  if(directSocialSignIn)signOut.textContent='ออกจากระบบ';
  choiceGroup.setAttribute('aria-label',link?'เชื่อมช่องทางกับบัญชีเจ้าของเดิม':'ช่องทางเข้าสู่ระบบ');
  send.disabled=Boolean(busy);
  for(const {id,name,row,button,hint} of socialOptions){
   const enabled=(link?linkable:available)[id]===true;
   row.hidden=link&&!['google','facebook'].includes(id);
   button.textContent=(link?'เชื่อมบัญชี ':'ลงชื่อเข้าใช้ด้วย ')+name;
   button.disabled=Boolean(busy)||!enabled;
   button.setAttribute('aria-busy',String(busy===id));
   hint.hidden=enabled;
   hint.textContent=id==='line'?'LINE ยังไม่พร้อมสำหรับบัญชีเจ้าของ':capabilityChecked?name+' ยังไม่พร้อม ใช้ลิงก์ยืนยันทางอีเมลได้':'กำลังตรวจการลงชื่อเข้าใช้ '+name;
  }
 };
 async function refreshProviders(){
  let configured,links;
  try{configured=await session.availableProviders?.();}catch{}
  try{if(allowIdentityLinking)links=await session.availableLinkProviders?.();}catch{}
  if(disposed)return;
  available=configured||{};linkable=links||{};capabilityChecked=true;syncControls();
 }
 async function refresh(){
  const run=++serial;
  let access=false;
  try{access=(await session.status())===true;}catch{}
  let authenticated=false;
  if(directSocialSignIn&&!access)try{authenticated=(await session.isSignedIn?.())===true;}catch{}
  if(disposed||run!==serial)return;
  allowed=access;signedIn=access||authenticated;
  if(authenticated)status.textContent='ลงชื่อเข้าใช้แล้ว สิทธิ์การจัดการขึ้นอยู่กับบัญชีนี้';
  if(callback&&!signedIn&&!status.textContent)status.textContent=directSocialSignIn?'ยังลงชื่อเข้าใช้ไม่สำเร็จ กรุณาลองอีกครั้ง':'ยังยืนยันบัญชีเจ้าของไม่ได้ กรุณาเลือกบัญชีเดิมหรือใช้ลิงก์ยืนยันทางอีเมล';
  callback=false;syncControls();
  onOwnerState(allowed);
 }
 const unsubscribe=watchAuth(()=>{setTimeout(()=>{if(!disposed)void refresh();},0);});
 for(const {id,name,button} of socialOptions)button.addEventListener('click',async ()=>{
  const link=allowed&&allowIdentityLinking===true;
  if(disposed||((allowed||signedIn)&&!link)||busy||(link?linkable:available)[id]!==true)return;
  busy=id;syncControls();status.textContent='กำลังเปิด '+name+(link?' เพื่อเชื่อมกับบัญชีเจ้าของเดิม…':' เพื่อเลือกบัญชี…');
  try{if(link)await session.requestOAuthLink(id);else await session.requestOAuthSignIn(id);if(!disposed)redirectTimer=setTimeout(recoverOAuth,10000);}
  catch{if(!disposed){busy='';available={};capabilityChecked=false;status.textContent='ลงชื่อเข้าใช้ด้วย '+name+' ไม่สำเร็จ ลองใหม่หรือใช้ลิงก์ยืนยันทางอีเมล';syncControls();void refreshProviders();}}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||allowed||signedIn||disposed)return;
  busy='email';syncControls();
  try{await session.requestSignIn(email.value);if(!disposed)status.textContent='ตรวจอีเมล แล้วเปิดลิงก์ยืนยันในเบราว์เซอร์นี้';}
  catch{if(!disposed)status.textContent='ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่';}
  finally{if(!disposed){busy='';syncControls();}}
 });
 signOut.addEventListener('click',async ()=>{
  if(signOut.disabled||disposed)return;
  signOut.disabled=true;serial++;busy='';
  try{await session.signOut();if(!disposed){status.textContent=directSocialSignIn?'ออกจากระบบแล้ว':'ออกจากโหมดเจ้าของแล้ว';await refresh();}}
  catch{if(!disposed)status.textContent='ออกจากโหมดเจ้าของไม่สำเร็จ กรุณาลองใหม่';}
  finally{if(!disposed)signOut.disabled=false;}
 });
 function recoverOAuth(){
  if(disposed||!['google','facebook','line'].includes(busy))return;
  clearTimeout(redirectTimer);busy='';available={};capabilityChecked=false;
  status.textContent='ยังไม่ได้ยืนยันบัญชี ลองใหม่หรือใช้ลิงก์ยืนยันทางอีเมล';syncControls();void refreshProviders();
 }
 const onPageShow=event=>{if(event.persisted)recoverOAuth();};
 doc.defaultView?.addEventListener('pageshow',onPageShow);
 syncControls();void refresh();void refreshProviders();
 return {refresh,dispose(){disposed=true;serial++;clearTimeout(redirectTimer);unsubscribe?.();doc.defaultView?.removeEventListener('pageshow',onPageShow);wrap.remove();}};
}
