import {createPnOwnerSession} from './session-client.mjs';
import {mountPnOwnerPanel} from './owner-panel.mjs';
import {createPnOwnerTransport,isPnCanonicalOwnerWrite,registryOwnerCommand} from './owner-transport.mjs';

const SUPABASE_URL='https://iiuearxdsbilcpsfzhyp.supabase.co';
const REDIRECT='https://dohpattani.github.io/pn-weekly/';
function publicKey(key){
 if(typeof key!=='string')return false;
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 try{return JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}
 catch{return false;}
}

// Unmounted until the staged site and scoped backend are qualified together.
// This module owns one SDK session and all owner paths reuse that session.
export function startPnOwnerRuntime({enabled=false,projectUrl,projectKey,createClient,root,storage,legacyRequest,onOwnerState,network=fetch}){
 if(enabled!==true)return {active:false,request:legacyRequest,registryRequest:null,ledgerRequest:null,dispose(){}};
 if(projectUrl!==SUPABASE_URL||!publicKey(projectKey)||typeof createClient!=='function'||!root||!storage)
  throw Error('Invalid PN owner runtime configuration');
 const client=createClient(SUPABASE_URL,projectKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage,storageKey:'pn-weekly-site-owner'}});
 const session=createPnOwnerSession({client,redirectTo:REDIRECT});
 const send=createPnOwnerTransport({enabled:true,client,legacyRequest});
 let allowed=false, disposed=false;
 const panel=mountPnOwnerPanel({
  root,session,
  watchAuth(fn){const {data}=client.auth.onAuthStateChange(fn);return ()=>data.subscription.unsubscribe();},
  onOwnerState(ok){allowed=ok===true;onOwnerState?.(allowed);},
 });
 function requireOwner(){
  if(disposed||!allowed)throw Error('ยืนยันสิทธิ์เจ้าของก่อนบันทึก');
 }
 async function request(action,args){
  if(isPnCanonicalOwnerWrite(action))requireOwner();
  return send(action,args);
 }
 async function registryRequest(kind,value){
  return request(...registryOwnerCommand(kind,value));
 }
 async function ledgerRequest(action,body){
  requireOwner();
  if(!['review','confirm'].includes(action))throw Error('ยืนยันสิทธิ์เจ้าของก่อนจัดการบัญชีผิวทางหรือเขตทาง');
  const status=await client.auth.getSession();
  const token=status.data?.session?.access_token;
  if(disposed||!allowed||status.error||!token)throw Error('ยืนยันสิทธิ์เจ้าของก่อนจัดการบัญชีผิวทางหรือเขตทาง');
  const res=await network(SUPABASE_URL+'/functions/v1/pn-owner-site-ledger/roadnet/csv/'+action,{
   method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body),
   cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(25000),
  });
  if(res.status===401||res.status===403)throw Error('เซสชันเจ้าของหมดอายุหรือไม่มีสิทธิ์');
  if(!res.ok)throw Error('ยังส่งคำขอไม่ได้ กรุณาตรวจสถานะก่อนลองใหม่');
  return res.json();
 }
 return {
  get active(){return allowed&&!disposed;},
  request,registryRequest,ledgerRequest,
  dispose(){disposed=true;allowed=false;panel.dispose();},
 };
}
