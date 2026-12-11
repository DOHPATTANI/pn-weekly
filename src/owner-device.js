// Shared representation for PN Weekly device proofs. No private keys leave this browser.
const PN_OWNER_DEVICE_SCOPE='PN Weekly owner device v1';
function pnDeviceB64(bytes){
 return btoa(Array.from(bytes,x=>String.fromCharCode(x)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
function pnDeviceBytes(value,n){
 if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value)||value.length!==Math.ceil(n*8/6))throw Error('invalid_device_proof');
 const data=Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0));
 if(data.length!==n||pnDeviceB64(data)!==value)throw Error('invalid_device_proof');
 return data;
}
export async function pnOwnerDeviceKeyHash(publicKey){
 const raw=pnDeviceBytes(publicKey,65);
 if(raw[0]!==4)throw Error('invalid_device_key');
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');
}
function pnDeviceMessage(project,keyHash,nonce){
 if(!/^[a-z0-9]{20}$/.test(project)||!/^[a-f0-9]{64}$/.test(keyHash))throw Error('invalid_device_scope');
 pnDeviceBytes(nonce,32);
 return new TextEncoder().encode([PN_OWNER_DEVICE_SCOPE,project,keyHash,nonce].join('\n'));
}
export function pnOwnerDeviceNonce(){
 return pnDeviceB64(crypto.getRandomValues(new Uint8Array(32)));
}
export async function pnOwnerDeviceSign(privateKey,project,keyHash,nonce){
 if(!privateKey||privateKey.type!=='private'||privateKey.extractable)throw Error('invalid_browser_key');
 return pnDeviceB64(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},privateKey,pnDeviceMessage(project,keyHash,nonce))));
}
export async function pnOwnerDeviceVerify({publicKey,project,keyHash,nonce,signature}){
 try{
  if(await pnOwnerDeviceKeyHash(publicKey)!==keyHash)return false;
  const key=await crypto.subtle.importKey('raw',pnDeviceBytes(publicKey,65),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,pnDeviceBytes(signature,64),pnDeviceMessage(project,keyHash,nonce));
 }catch{return false;}
}
export async function pnOwnerDeviceNewKey(){
 const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
 const publicKey=pnDeviceB64(new Uint8Array(await crypto.subtle.exportKey('raw',keys.publicKey)));
 return {privateKey:keys.privateKey,publicKey,keyHash:await pnOwnerDeviceKeyHash(publicKey)};
}
export async function pnOwnerDeviceDigest(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
}
