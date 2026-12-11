const PN_OWNER_DEVICE_ENABLED=false; // Release the matching, separately verified SQL and Edge first.
const PN_DEVICE_PROJECT='iiuearxdsbilcpsfzhyp';
let pnDeviceSession=null,pnDeviceAttempt=null,pnDeviceRestored=false;
function pnDeviceToken(){return pnDeviceSession?.until>Date.now()?pnDeviceSession.token:'';}
async function pnDeviceStorage(mode,operation){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('pn-weekly-owner-device-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('keys');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('keys',mode),request=operation(tx.objectStore('keys'));
  tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });}finally{db.close();}
}
async function pnDeviceHttp(path,value,token=''){
 const headers={'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetch('https://'+PN_DEVICE_PROJECT+'.supabase.co/functions/v1/pn-owner-device/roadnet/device/'+path,{method:'POST',headers,body:JSON.stringify(value),cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok){if(token&&r.status===403)pnDeviceSession=null;throw Error(r.status===403?(path==='challenge'?'เบราว์เซอร์นี้ยังไม่เชื่อมกับสิทธิ์เจ้าของ':'สิทธิ์เจ้าของหมดอายุหรือยังไม่พร้อม'):'บันทึกไม่ได้ กรุณาตรวจการเชื่อมต่อ');}
 return data;
}
async function pnDeviceConnect(keys){
 if(!keys||!PN_OWNER_DEVICE_ENABLED)return false;
 if(pnDeviceAttempt)return pnDeviceAttempt;
 const action=(async()=>{
  const {nonce}=await pnDeviceHttp('challenge',{keyHash:keys.keyHash});
  const signature=await pnOwnerDeviceSign(keys.privateKey,PN_DEVICE_PROJECT,keys.keyHash,nonce);
  const ready=await pnDeviceHttp('session',{keyHash:keys.keyHash,nonce,signature});
  if(typeof ready.token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(ready.token)||ready.expiresIn!==600)throw Error('สิทธิ์ที่ได้รับไม่ถูกต้อง');
  pnDeviceSession={token:ready.token,until:Date.now()+590000};
  return true;
 })();
 pnDeviceAttempt=action;
 try{return await action;}finally{if(pnDeviceAttempt===action)pnDeviceAttempt=null;}
}
async function pnDeviceResumeOnce(){
 if(!PN_OWNER_DEVICE_ENABLED||pnDeviceRestored)return false;
 pnDeviceRestored=true;
 try{return await pnDeviceConnect(await pnDeviceStorage('readonly',store=>store.get('owner')));}catch{return false;}
}
async function pnDeviceRefreshToken(){
 if(!PN_OWNER_DEVICE_ENABLED)return '';
 if(pnDeviceToken())return pnDeviceToken();
 const saved=await pnDeviceStorage('readonly',s=>s.get('owner'));
 if(!saved)return '';
 await pnDeviceConnect(saved);return pnDeviceToken();
}
async function pnDeviceSaveRegistry(kind,value){
 const token=await pnDeviceRefreshToken();
 if(!token)throw Error('สิทธิ์เจ้าของยังไม่พร้อม กรุณาโหลดหน้าเดิมอีกครั้ง');
 return pnDeviceHttp('registry',{kind,value},token);
}
