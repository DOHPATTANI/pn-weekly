import {pnOwnerDeviceNonce,pnOwnerDeviceDigest,pnOwnerDeviceVerify} from '../../src/owner-device.js';
const pathPrefix='/roadnet/device/';
const registry=new Set(['route','section','active']);
const allowed=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const validKey=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validProof=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s);
export function createPnOwnerDeviceRoutes({projectRef,origin,rpc}){
 if(new URL(origin).origin!==origin||!/^[a-z0-9]{20}$/.test(projectRef)||typeof rpc!=='function')throw Error('missing_device_binding');
 return async function deviceRoute(request){
  const u=new URL(request.url);
  const path=u.pathname.replace(/^\/(?:functions\/v1\/)?(?:pn-owner-csv-intake|pn-owner-device)(?=\/)/,'');
  if(!path.startsWith(pathPrefix))return null;
  const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
   'content-type':'application/json; charset=utf-8','cache-control':'no-store',
   'x-content-type-options':'nosniff','vary':'Origin','access-control-allow-origin':origin,
   'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization,content-type'
  }});
  if(request.headers.get('origin')!==origin)return reply({code:'not_authorized'},403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:reply(null).headers});
  if(request.method!=='POST'||!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply({code:'invalid_request'},400);
  let body;
  try{
   const read=request.body?.getReader();if(!read)throw Error();
   const chunks=[];let len=0;try{while(true){const x=await read.read();if(x.done)break;len+=x.value.byteLength;if(len>262144){await read.cancel();return reply({code:'body_limit'},413);}chunks.push(x.value);}}finally{read.releaseLock();}
   const bytes=new Uint8Array(len);let i=0;for(const x of chunks){bytes.set(x,i);i+=x.byteLength;}
   body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }catch{return reply({code:'invalid_request'},400);}
  try{
   switch(path.slice(pathPrefix.length)){
    case 'challenge':{
     if(!allowed(body,['keyHash'])||!validKey(body.keyHash))return reply({code:'invalid_request'},400);
     const nonce=pnOwnerDeviceNonce();
     const ok=await rpc('pn2_owner_device_begin',{p_key:body.keyHash,p_nonce:await pnOwnerDeviceDigest(nonce)});
     return ok===true?reply({nonce}):reply({code:'not_paired_or_busy'},403);
    }
    case 'session':{
     if(!allowed(body,['keyHash','nonce','signature'])||!validKey(body.keyHash)||!validProof(body.nonce)||typeof body.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(body.signature))return reply({code:'invalid_request'},400);
     const digest=await pnOwnerDeviceDigest(body.nonce);
     const key=await rpc('pn2_owner_device_challenge_key',{p_key:body.keyHash,p_nonce:digest});
     if(!key||!await pnOwnerDeviceVerify({publicKey:key,project:projectRef,keyHash:body.keyHash,nonce:body.nonce,signature:body.signature}))return reply({code:'invalid_device_proof'},403);
     const token=pnOwnerDeviceNonce();
     const ok=await rpc('pn2_owner_device_exchange',{p_key:body.keyHash,p_nonce:digest,p_session:await pnOwnerDeviceDigest(token)});
     return ok===true?reply({token,expiresIn:600}):reply({code:'invalid_device_proof'},403);
    }
    case 'registry':{
     const bearer=request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
     if(!bearer)return reply({code:'not_authorized'},403);
     if(!allowed(body,['kind','value'])||!registry.has(body.kind))return reply({code:'invalid_request'},400);
     if(body.kind==='active'){
      const a=body.value;
      if(!allowed(a,['entity_kind','target_id','next_active'])||!['route','section'].includes(a.entity_kind)||typeof a.target_id!=='string'||a.target_id.length<1||a.target_id.length>200||typeof a.next_active!=='boolean')return reply({code:'invalid_request'},400);
     }
     const a=body.value;
     if(!a||Array.isArray(a)||typeof a!=='object'||!Object.keys(a).length||Object.keys(a).some(k=>['workspace_id','workspaceId','role','__proto__','prototype','constructor'].includes(k)))return reply({code:'invalid_request'},400);
     const result=await rpc('pn2_owner_device_registry',{p_session:await pnOwnerDeviceDigest(bearer),p_kind:body.kind,p_value:a});
     return reply(result,result?.code==='not_authorized'?403:result?.code==='invalid_request'?400:200);
    }
    default:return reply({code:'not_found'},404);
   }
  }catch{return reply({code:'device_unavailable'},503);}
 };
}
