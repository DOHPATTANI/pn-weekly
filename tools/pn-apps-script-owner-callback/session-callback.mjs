const ownerCallbackFields='flowId,issuedAt,provider,receiptId,subject,v';
const ownerCallbackId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ownerCallbackProvider=new Set(['google','facebook','line']);
const ownerCallbackEncoder=new TextEncoder();
export async function verifyOwnerCallback({text,signature,secret,now=Date.now()}){
 const deny=()=>{throw new Error('owner_callback_rejected');};
 if(typeof text!=='string'||text.length>1024||typeof secret!=='string'||secret.length<43
   ||typeof signature!=='string'||!/^[0-9a-f]{64}$/.test(signature))return deny();
 const raw=ownerCallbackEncoder.encode(text);
 if(raw.length>1024)return deny();
 const key=await crypto.subtle.importKey('raw',ownerCallbackEncoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const mac=Uint8Array.from(signature.match(/../g),b=>parseInt(b,16));
 if(!await crypto.subtle.verify('HMAC',key,mac,raw))return deny();
 let p;
 try{p=JSON.parse(text);}catch{return deny();}
 if(!p||Array.isArray(p)||Object.keys(p).sort().join(',')!==ownerCallbackFields
  ||p.v!==1||typeof p.flowId!=='string'||!ownerCallbackId.test(p.flowId)
  ||typeof p.receiptId!=='string'||!ownerCallbackId.test(p.receiptId)
  ||!Number.isSafeInteger(p.issuedAt)||p.issuedAt<now-120000||p.issuedAt>now+5000
  ||!ownerCallbackProvider.has(p.provider)||typeof p.subject!=='string'||!p.subject.trim()
  ||p.subject.length>180)return deny();
 return {flowId:p.flowId, receiptId:p.receiptId, provider:p.provider, subject:p.subject, issuedAt:p.issuedAt};
}
