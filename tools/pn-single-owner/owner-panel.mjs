// Same-site UI adapter, unmounted until the staged Auth provider is approved.
// The auth SDK shall use PKCE, fixed project URL, and no public signup.
export function mountPnOwnerPanel({root,session,watchAuth,onOwnerState=()=>{}}){
 if(!root||!session||typeof watchAuth!=='function')throw Error('Missing owner panel wiring');
 const doc=root.ownerDocument;
 const make=(tag,text='')=>{const e=doc.createElement(tag);e.textContent=text;return e;};
 const wrap=make('section');wrap.setAttribute('aria-label','ยืนยันบัญชีเจ้าของ');
 const form=make('form'),label=make('label','อีเมลเจ้าของ PN Weekly'),email=make('input');
 email.type='email';email.name='email';email.autocomplete='email';email.inputMode='email';email.required=true;
 label.append(email);
 const send=make('button','ส่งลิงก์ยืนยัน');send.type='submit';
 const signOut=make('button','ออกจากโหมดเจ้าของ');signOut.type='button';signOut.hidden=true;
 const status=make('p');status.setAttribute('role','status');
 form.append(label,send);wrap.append(form,signOut,status);root.append(wrap);
 let disposed=false,serial=0;
 async function refresh(){
  const run=++serial;
  let allowed=false;
  try{allowed=(await session.status())===true;}catch{}
  if(disposed||run!==serial)return;
  form.hidden=allowed;signOut.hidden=!allowed;
  onOwnerState(allowed);
 }
 const unsubscribe=watchAuth(()=>{setTimeout(()=>{if(!disposed)void refresh();},0);});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(send.disabled||disposed)return;
  send.disabled=true;
  try{await session.requestSignIn(email.value);if(!disposed)status.textContent='ตรวจอีเมล แล้วเปิดลิงก์ยืนยันในเบราว์เซอร์นี้';}
  catch{if(!disposed)status.textContent='ส่งลิงก์ไม่สำเร็จ กรุณาลองใหม่';}
  finally{if(!disposed)send.disabled=false;}
 });
 signOut.addEventListener('click',async ()=>{
  if(signOut.disabled||disposed)return;
  signOut.disabled=true;serial++;
  try{await session.signOut();if(!disposed){status.textContent='ออกจากโหมดเจ้าของแล้ว';await refresh();}}
  catch{if(!disposed)status.textContent='ออกจากโหมดเจ้าของไม่สำเร็จ กรุณาลองใหม่';}
  finally{if(!disposed)signOut.disabled=false;}
 });
 void refresh();
 return {refresh,dispose(){disposed=true;serial++;unsubscribe?.();wrap.remove();}};
}
