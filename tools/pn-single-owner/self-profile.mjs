/* Presentation-only: auth.getUser selects the visible account; never set permissions here. */
const text=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/gu,'').trim().slice(0,n):'';
const bytesEqual=(a,b)=>b.every((byte,i)=>a[i]===byte);
const png64=/^[0-9A-Za-z+/]+={0,2}$/u;

export function safeProviderImage(value,provider){
 if(typeof value!=='string'||value.length>2048||/[\s\\#]/u.test(value))return '';
 try{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash)return '';
  const host=url.hostname;
  const valid=provider==='google'?/^(lh[3-6]\.googleusercontent\.com|[a-z0-9-]+\.ggpht\.com)$/u.test(host):
   provider==='facebook'?/(^|\.)(fbcdn\.net|fbsbx\.com)$/u.test(host):
   ['line','custom:line'].includes(provider)&&host==='profile.line-scdn.net';
  return valid&&url.pathname!=='/'?url.href:'';
 }catch{return '';}
}

export function accountDefaults(account){
 const entries=Array.isArray(account.identities)?account.identities.filter(i=>['google','facebook','line','custom:line'].includes(i?.provider)):[];
 const latest=entries.slice().sort((a,b)=>String(b.last_sign_in_at||'').localeCompare(String(a.last_sign_in_at||'')))[0];
 const provider=latest?.provider||null,info=latest?.identity_data||{};
 const email=account.email_confirmed_at?text(account.email,254):'';
 return {displayName:text(info.full_name||info.name||info.displayName,80),email,provider,avatarBase64:null,
  providerAvatarUrl:safeProviderImage(info.avatar_url||info.picture||info.pictureUrl,provider)};
}

export function mergeProfile(defaults,result){
 if(!result||typeof result!=='object')return defaults;
 return {displayName:text(result.displayName,80)||defaults.displayName,email:Object.hasOwn(result,'email')?text(result.email,254):defaults.email,
  avatarBase64:typeof result.avatarBase64==='string'&&result.avatarBase64.length<=87384&&png64.test(result.avatarBase64)?result.avatarBase64:null,
  provider:result.provider||defaults.provider,providerAvatarUrl:safeProviderImage(result.providerAvatarUrl,result.provider)||defaults.providerAvatarUrl};
}

function rasterFormat(bytes){
 if(bytesEqual(bytes,[137,80,78,71,13,10,26,10]))return 'image/png';
 if(bytesEqual(bytes,[255,216,255]))return 'image/jpeg';
 if(bytesEqual(bytes,[82,73,70,70])&&bytesEqual(bytes.slice(8),[87,69,66,80]))return 'image/webp';
 return '';
}

export async function prepareProfilePhoto(file,doc){
 if(!file||file.size<12||file.size>2*1024*1024)throw Error('รูปต้องไม่เกิน 2 MB');
 const type=rasterFormat(new Uint8Array(await file.slice(0,12).arrayBuffer()));
 if(!type)throw Error('เลือกรูป PNG, JPEG หรือ WebP เท่านั้น');
 let image;
 try{image=await doc.defaultView.createImageBitmap(file,{resizeWidth:256,resizeQuality:'high'});}
 catch{throw Error('เปิดรูปนี้ไม่ได้ กรุณาเลือกรูปอื่น');}
 try{
  const canvas=doc.createElement('canvas');canvas.width=128;canvas.height=128;
  const context=canvas.getContext('2d',{alpha:false});
  if(!context)throw Error('เบราว์เซอร์นี้เตรียมรูปไม่ได้');
  const side=Math.min(image.width,image.height);
  context.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,128,128);
  const encoded=canvas.toDataURL('image/png').split(',')[1];
  if(!encoded||!png64.test(encoded))throw Error('สร้างรูปโปรไฟล์ไม่ได้');
  // Canvas encoders may add sRGB/pHYs ancillary chunks. Keep only the raster
  // header, compressed pixels and terminator (including original chunk CRCs).
  const binary=doc.defaultView.atob(encoded),view=i=>binary.charCodeAt(i);
  let filtered=binary.slice(0,8),end=false;
  for(let i=8;i+12<=binary.length;){
   const n=view(i)*16777216+view(i+1)*65536+view(i+2)*256+view(i+3),limit=i+12+n,type=binary.slice(i+4,i+8);
   if(limit>binary.length)break;
   if(['IHDR','IDAT','IEND'].includes(type))filtered+=binary.slice(i,limit);
   if(type==='IEND'){end=true;break;}i=limit;
  }
  if(!end||filtered.length>65536)throw Error('รูปใหญ่เกินไป กรุณาเลือกรูปอื่น');
  return doc.defaultView.btoa(filtered);
 }finally{image.close?.();}
}

export function mountPnSelfProfile({client,session,host,authDialog,loginTrigger,canLink=()=>false}){
 const doc=host.ownerDocument,win=doc.defaultView,region=host.querySelector('[data-pn-self-account]'),
  open=host.querySelector('[data-pn-self-open]'),logout=host.querySelector('[data-pn-self-logout]'),
  dialog=doc.getElementById('pn-self-profile'),form=dialog.querySelector('form'),
  nameField=form.elements.displayName,email=dialog.querySelector('[data-pn-self-email]'),
  file=form.elements.photo,reset=form.querySelector('[data-pn-self-reset]'),save=form.querySelector('[type=submit]'),
  close=form.querySelector('[data-pn-self-close]'),link=form.querySelector('[data-pn-self-link]'),notice=dialog.querySelector('[role=status]');
 const sidebarLabel=open.querySelector('strong'),sidebarMail=open.querySelector('small');
 let urls=new Map(),account=null,defaults=null,data=null,editable=false,change=null,busy=false,disposed=false,serial=0,photoSerial=0;
 const fallback=(s)=>Array.from(s.trim()).slice(0,1).join('')||'•';
 function showAvatar(wrap,label,custom,provider){
  const old=urls.get(wrap);if(old){win.URL.revokeObjectURL(old);urls.delete(wrap);}
  const img=wrap.querySelector('img'), initials=wrap.querySelector('span');
  img.removeAttribute('src');img.hidden=true;initials.hidden=false;initials.textContent=fallback(label);
  let src=provider;
  if(custom){try{
   const b=win.atob(custom),obj=win.URL.createObjectURL(new win.Blob([Uint8Array.from(b,x=>x.charCodeAt(0))],{type:'image/png'}));
   urls.set(wrap,obj);src=obj;
  }catch{}}
  if(src){img.onload=()=>{if(img.getAttribute('src')===src){initials.hidden=true;img.hidden=false;}};
   img.onerror=()=>{if(img.getAttribute('src')===src){img.hidden=true;initials.hidden=false;}};img.src=src;}
 }
 function redraw(){
  const label=data?.displayName||'บัญชีของฉัน';
  region.hidden=!account;loginTrigger.hidden=Boolean(account);
  sidebarLabel.textContent=account?label:'';sidebarMail.textContent=data?.email||'';sidebarMail.hidden=!data?.email;
  open.setAttribute('aria-label',account?'โปรไฟล์ '+label:'โปรไฟล์');
  showAvatar(open.querySelector('[data-pn-avatar]'),label,data?.avatarBase64,data?.providerAvatarUrl);
 }
 function clearSession(){
  photoSerial++; account=null;defaults=null;data=null;editable=false;change=null;busy=false;
  if(dialog.open)dialog.close();showAvatar(form.querySelector('[data-pn-avatar]'),'',null,'');redraw();
 }
 function controls(){
  nameField.disabled=!editable||busy;file.disabled=!editable||busy;reset.disabled=!editable||busy;
  save.disabled=!editable||busy;close.disabled=busy;link.hidden=!canLink();
 }
 function updatePreview(){showAvatar(form.querySelector('[data-pn-avatar]'),nameField.value||data?.displayName||'',
  change===null?data?.avatarBase64:change.base64,data?.providerAvatarUrl);}
 async function refresh(){
  const run=++serial;
  let user;
  try{const result=await client.auth.getUser();if(!result.error)user=result.data?.user;}catch{}
  if(disposed||serial!==run)return;
  if(!user?.id||user.is_anonymous===true){clearSession();return;}
  if(account&&account!==user.id)clearSession();
  const previous=account===user.id;account=user.id;defaults=accountDefaults(user);if(!previous){data=defaults;editable=false;}redraw();
  if(authDialog?.open&&!canLink())authDialog.close();
  try{
   const result=await client.rpc('pn2_my_display_profile');
   if(disposed||run!==serial||account!==user.id)return;
   if(!result.error&&result.data){editable=true;data=mergeProfile(defaults,result.data);redraw();}
  }catch{}
  if(dialog.open){
   controls();
   if(!editable)notice.textContent='ยังเปิดใช้การแก้โปรไฟล์ไม่ได้ คุณยังใช้งานบัญชีเดิมได้';
  }
 }
 const {data:sub}=client.auth.onAuthStateChange((event,activeSession)=>{
  if(event==='SIGNED_OUT'){serial++;clearSession();return;}
  if(account&&activeSession?.user?.id&&activeSession.user.id!==account){serial++;clearSession();}
  // A re-emitted SIGNED_IN on tab focus must not discard a valid in-progress form.
  win.setTimeout(()=>{if(!disposed)void refresh();},0);
 });
 open.addEventListener('click',()=>{
  if(!account)return;
  change=null;nameField.value=data?.displayName||'';file.value='';
  email.textContent=data?.email||'';email.hidden=!data?.email;
  notice.textContent=editable?'':'ยังเปิดใช้การแก้โปรไฟล์ไม่ได้ คุณยังใช้งานบัญชีเดิมได้';
  controls();updatePreview();dialog.showModal();
 });
 file.addEventListener('change',async()=>{
  const attachment=file.files?.[0],run=++photoSerial;
  if(!attachment)return;
  try{
   const base64=await prepareProfilePhoto(attachment,doc);
   if(run!==photoSerial||!dialog.open||disposed)return;
   change={base64};notice.textContent='รูปตัวอย่าง ยังไม่ได้บันทึก';updatePreview();
  }catch(error){if(run===photoSerial&&dialog.open)notice.textContent=error.message;}
  finally{file.value='';}
 });
 reset.addEventListener('click',()=>{photoSerial++;change={base64:null};notice.textContent='ใช้รูปจากบัญชีเดิมเมื่อกดบันทึก';updatePreview();});
 nameField.addEventListener('input',updatePreview);
 close.addEventListener('click',()=>dialog.close());
 link.addEventListener('click',()=>{if(canLink()&&authDialog){dialog.close();authDialog.showModal();}});
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 dialog.addEventListener('close',()=>{photoSerial++;change=null;notice.textContent='';form.reset();showAvatar(form.querySelector('[data-pn-avatar]'),'',null,'');if(!region.hidden)open.focus({preventScroll:true});});
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!editable||busy||!account)return;
  const expected=account,encoded=change?.base64??null,update=change!==null;
  busy=true;controls();notice.textContent='กำลังบันทึก…';
  try{
   const res=await client.rpc('pn2_save_my_display_profile',{p_expected_user:expected,p_display_name:nameField.value.trim(),p_avatar_update:update,p_avatar_base64:encoded});
   if(account!==expected||disposed)return;
   if(res.error||!res.data)throw Error();
   data=mergeProfile(defaults,res.data);change=null;nameField.value=data.displayName;redraw();updatePreview();notice.textContent='บันทึกโปรไฟล์แล้ว';
  }catch{if(account===expected&&!disposed)notice.textContent='บันทึกไม่ได้ กรุณาลองใหม่';}
  finally{if(account===expected&&!disposed){busy=false;controls();}}
 });
 logout.addEventListener('click',async()=>{
  if(!account||logout.disabled)return;
  logout.disabled=true;
  try{await session.signOut();if(!disposed){serial++;clearSession();loginTrigger.focus({preventScroll:true});}}
  catch{if(!disposed)host.querySelector('[data-pn-self-status]').textContent='ออกจากระบบไม่สำเร็จ กรุณาลองใหม่';}
  finally{logout.disabled=false;}
 });
 void refresh();
 return {dispose(){disposed=true;serial++;sub?.subscription?.unsubscribe();clearSession();}};
}
