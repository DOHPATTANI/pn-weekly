import {preparePnOwnerAvatar,pnOwnerAvatarUrl} from './owner-profile-client.mjs';

/** Mount a private display-only profile/editor. The caller supplies server-verified owner state. */
export function mountPnOwnerProfilePane({root,profileClient,readVerifiedEmail,onName=()=>{}}){
 const doc=root.ownerDocument,dialog=root.closest('dialog');
 function node(tag,attributes={},text=''){
  const el=doc.createElement(tag);for(const [k,v] of Object.entries(attributes))el.setAttribute(k,v);el.textContent=text;return el;
 }
 const heading=node('h3',{},'โปรไฟล์เจ้าของ'),identity=node('p',{'data-pn-profile-identity':''}),summary=node('div',{'class':'pn-owner-summary'});
 const image=node('img',{alt:'รูปโปรไฟล์',width:'48',height:'48'}),fallback=node('span',{'class':'pn-owner-avatar-fallback','aria-hidden':'true'},'PN');
 const name=node('strong',{'data-pn-profile-name':''}),about=node('p',{'data-pn-profile-about':''});
 const metadata=node('div');metadata.append(name,about);summary.append(image,fallback,metadata);
 const edit=node('button',{type:'button',class:'btn'},'แก้ไขโปรไฟล์');
 const form=node('form',{'aria-label':'แก้ไขโปรไฟล์เจ้าของ'});
 const nameField=node('label',{class:'field'},'ชื่อที่แสดง'),nameInput=node('input',{name:'displayName',required:'',maxlength:'80',autocomplete:'name'});
 const aboutField=node('label',{class:'field'},'แนะนำตัว'),aboutInput=node('textarea',{name:'about',rows:'2',maxlength:'160'});
 const photoField=node('label',{class:'field'},'รูปโปรไฟล์ (ไม่บังคับ)'),photoInput=node('input',{type:'file',accept:'image/png,image/jpeg,image/webp'});
 const remove=node('button',{type:'button',class:'btn'},'นำรูปออก');
 const save=node('button',{type:'submit',class:'btn primary'},'บันทึกโปรไฟล์'),cancel=node('button',{type:'button',class:'btn'},'ยกเลิกการแก้ไข');
 const actions=node('div',{class:'dialog-actions'});actions.append(remove,cancel,save);
 const status=node('p',{'role':'status','class':'hint'});
 nameField.append(nameInput);aboutField.append(aboutInput);photoField.append(photoInput);
 form.append(nameField,aboutField,photoField,actions);root.append(heading,identity,summary,edit,form,status);
 let allowed=false,disposed=false,ready=false,editing=false,saving=false,preparing=false,loaded=null;
 let authRun=0,photoRun=0,draftAvatar,avatarHandle=null;
 const currentAvatar=()=>editing&&draftAvatar!==undefined?draftAvatar:loaded?.avatarBase64;
 function paintAvatar(){
  avatarHandle?.revoke();avatarHandle=null;image.removeAttribute('src');
  avatarHandle=pnOwnerAvatarUrl(currentAvatar());image.hidden=!avatarHandle;fallback.hidden=!!avatarHandle;
  if(avatarHandle)image.src=avatarHandle.url;
 }
 function show(){
  root.hidden=!allowed;form.hidden=!editing;edit.hidden=!ready||editing;
  name.textContent=loaded?.displayName||'บัญชีเจ้าของ';about.textContent=loaded?.about||'';
  about.hidden=!about.textContent;edit.disabled=saving;
  save.disabled=saving||preparing;cancel.disabled=saving;photoInput.disabled=saving;
  remove.disabled=saving||!currentAvatar();form.setAttribute('aria-busy',String(saving||preparing));
  dialog?.toggleAttribute('data-pn-profile-saving',saving);
 }
 function endEdit(focus=false){
  photoRun++;editing=false;preparing=false;draftAvatar=undefined;photoInput.value='';nameInput.value='';aboutInput.value='';
  paintAvatar();show();if(focus&&!edit.hidden)edit.focus();
 }
 async function setAuthorized(next){
  if(disposed||allowed===(next===true))return;
  allowed=next===true;const run=++authRun;ready=false;loaded=null;saving=false;identity.textContent='';status.textContent='';onName('');
  endEdit();
  if(!allowed)return;
  status.textContent='กำลังโหลดโปรไฟล์…';
  const [profileResult,identityResult]=await Promise.allSettled([profileClient.loadProfile(),readVerifiedEmail()]);
  if(disposed||run!==authRun||!allowed)return;
  identity.textContent=identityResult.status==='fulfilled'&&identityResult.value?'อีเมลยืนยัน: '+identityResult.value:'ยังแสดงอีเมลยืนยันไม่ได้';
  if(profileResult.status==='fulfilled'){loaded=profileResult.value;ready=true;status.textContent='';onName(loaded?.displayName||'');}
  else status.textContent='ระบบโปรไฟล์ยังไม่พร้อม การเข้าสู่ระบบและสิทธิ์เดิมไม่เปลี่ยน';
  paintAvatar();show();
 }
 edit.addEventListener('click',()=>{
  if(!allowed||!ready||editing)return;
  editing=true;draftAvatar=undefined;nameInput.value=loaded?.displayName||'';aboutInput.value=loaded?.about||'';
  status.textContent='';show();nameInput.focus();
 });
 cancel.addEventListener('click',()=>{if(!saving){status.textContent='';endEdit(true);}});
 remove.addEventListener('click',()=>{if(allowed&&editing&&!saving){photoRun++;draftAvatar=null;preparing=false;photoInput.value='';paintAvatar();show();}});
 photoInput.addEventListener('change',async()=>{
  if(!allowed||!editing||saving||!photoInput.files?.[0])return;
  const run=++photoRun;preparing=true;show();
  try{
   const value=await preparePnOwnerAvatar(photoInput.files[0]);
   if(run===photoRun&&allowed&&editing){draftAvatar=value;status.textContent='พร้อมบันทึกรูปใหม่';paintAvatar();}
  }catch{if(run===photoRun)status.textContent='ใช้รูป PNG, JPEG หรือ WebP ที่เปิดได้และขนาดไม่เกิน 2 MB';}
  finally{if(run===photoRun){preparing=false;show();}}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!allowed||!ready||!editing||saving||preparing)return;
  const displayName=nameInput.value.trim(),aboutText=aboutInput.value.trim();
  if(!displayName||Array.from(displayName).length>80||Array.from(aboutText).length>160){status.textContent='กรอกชื่อ 1–80 ตัวอักษร และแนะนำตัวไม่เกิน 160 ตัวอักษร';return;}
  const update={displayName,about:aboutText};if(draftAvatar!==undefined)update.avatarBase64=draftAvatar;
  const run=authRun;saving=true;status.textContent='กำลังบันทึกโปรไฟล์…';show();
  try{
   const saved=await profileClient.saveProfile(update);
   if(disposed||!allowed||run!==authRun)return;
   loaded=saved;onName(loaded?.displayName||'');status.textContent='บันทึกโปรไฟล์แล้ว';endEdit(true);
  }catch{if(!disposed&&allowed&&run===authRun)status.textContent='บันทึกโปรไฟล์ไม่สำเร็จ โปรดลองใหม่';}
  finally{if(!disposed&&run===authRun){saving=false;show();if(!editing&&!edit.hidden)edit.focus();}}
 });
 const onClose=()=>{if(editing&&!saving){status.textContent='';endEdit();}};
 dialog?.addEventListener('close',onClose);show();
 return {setAuthorized,dispose(){disposed=true;allowed=false;authRun++;photoRun++;saving=false;onName('');avatarHandle?.revoke();dialog?.removeEventListener('close',onClose);dialog?.removeAttribute('data-pn-profile-saving');root.replaceChildren();root.hidden=true;}};
}
