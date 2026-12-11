// Separate from identity/login. This helper never reads identity data or updates Auth.
const MAX_AVATAR=65536;
const MAX_INPUT=2*1024*1024;
const ALLOWED=new Set(['image/png','image/jpeg','image/webp']);
const key=(data)=>data===null?null:{
 displayName:data.displayName,about:data.about,avatarBase64:data.avatarBase64,updatedAt:data.updatedAt,
};
export function createPnOwnerProfileClient({client}){
 if(typeof client?.rpc!=='function')throw Error('Profile requires the site owner session client');
 async function rpc(name,args){
  const {data,error}=await client.rpc(name,args);
  if(error)throw Error(error.code==='42501'?'กรุณายืนยันบัญชีเจ้าของ':error.code==='PGRST202'?'ระบบโปรไฟล์ยังไม่พร้อม':'อัปเดตโปรไฟล์ไม่สำเร็จ');
  return key(data);
 }
 return Object.freeze({
  loadProfile:()=>rpc('pn2_owner_display_profile',{}),
  saveProfile(profile){
   const displayName=String(profile.displayName??'').trim(),about=String(profile.about??'').trim();
   if(!displayName||Array.from(displayName).length>80||Array.from(about).length>160||/[\u0000-\u001f\u007f-\u009f]/.test(displayName+about))
    throw Error('กรอกชื่อไม่เกิน 80 ตัวอักษร และข้อความแนะนำตัวไม่เกิน 160 ตัวอักษร');
   const change=Object.hasOwn(profile,'avatarBase64'),avatar=change?profile.avatarBase64:null;
   if(avatar!==null&&(typeof avatar!=='string'||avatar.length>87384||!/^[A-Za-z0-9+/]+={0,2}$/.test(avatar)))throw Error('รูปโปรไฟล์ไม่ถูกต้อง');
   return rpc('pn2_save_owner_display_profile',{p_display_name:displayName,p_about:about,p_avatar_update:change,p_avatar_base64:avatar});
  },
  removeAvatar:()=>rpc('pn2_remove_owner_display_avatar',{}),
 });
}

async function bytesFor(file){
 if(!file||!ALLOWED.has(file.type)||file.size<12||file.size>MAX_INPUT)throw Error('เลือกไฟล์ PNG, JPEG หรือ WebP ขนาดไม่เกิน 2 MB');
 const signature=new Uint8Array(await file.slice(0,12).arrayBuffer());
 const match=file.type==='image/png'?signature.slice(0,8).join() === '137,80,78,71,13,10,26,10'
  :file.type==='image/jpeg'?signature[0]===255&&signature[1]===216&&signature[2]===255
  :String.fromCharCode(...signature.slice(0,4))==='RIFF'&&String.fromCharCode(...signature.slice(8,12))==='WEBP';
 if(!match)throw Error('ชนิดไฟล์รูปไม่ตรงกับนามสกุล');
}
function pngPixelsOnly(buffer){
 const bytes=new Uint8Array(buffer),view=new DataView(buffer);
 const keep=[bytes.slice(0,8)];let offset=8,done=false,found=false;
 while(offset+12<=bytes.length){
  const len=view.getUint32(offset),end=offset+len+12;
  if(end>bytes.length)break;
  const kind=String.fromCharCode(...bytes.slice(offset+4,offset+8));
  if(['IHDR','IDAT','IEND'].includes(kind))keep.push(bytes.slice(offset,end));
  if(kind==='IDAT')found=true;
  if(kind==='IEND'){done=end===bytes.length;break;}
  offset=end;
 }
 if(!done||!found)throw Error('เตรียมรูปโปรไฟล์ไม่สำเร็จ');
 return new Blob(keep,{type:'image/png'});
}
export async function preparePnOwnerAvatar(file){
 await bytesFor(file);
 const image=await createImageBitmap(file);
 try{
  const side=Math.min(image.width,image.height);
  if(!side)throw Error('รูปโปรไฟล์ไม่ถูกต้อง');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('เบราว์เซอร์ยังเตรียมรูปโปรไฟล์ไม่ได้');
  for(const size of [160,128,96]){
   canvas.width=size;canvas.height=size;
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
   ctx.drawImage(image,Math.floor((image.width-side)/2),Math.floor((image.height-side)/2),side,side,0,0,size,size);
   const src=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
   if(!src)continue;
   const png=pngPixelsOnly(await src.arrayBuffer());
   if(png.size>MAX_AVATAR)continue;
   const bytes=new Uint8Array(await png.arrayBuffer());let binary='';
   for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
   return btoa(binary);
  }
  throw Error('รูปใหญ่เกินกำหนด กรุณาเลือกรูปอื่น');
 }finally{image.close();}
}
// Avatar URLs are local opaque blob references, never storage/public URLs.
export function pnOwnerAvatarUrl(base64){
 if(typeof base64!=='string'||base64.length>87384||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))return null;
 let raw;try{raw=atob(base64);}catch{return null;}
 if(raw.length>MAX_AVATAR||raw.length<45||raw.slice(0,8)!=='\x89PNG\r\n\x1a\n')return null;
 const url=URL.createObjectURL(new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:'image/png'}));
 return Object.freeze({url,revoke:()=>URL.revokeObjectURL(url)});
}
