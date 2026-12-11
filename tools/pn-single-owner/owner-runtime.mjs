import {mountPnSelfProfile} from './self-profile.mjs';
import {createPnOwnerSession} from './session-client.mjs';
import {mountPnOwnerPanel,bindPnOwnerLoginDialog} from './owner-panel.mjs';
import {createPnOwnerTransport,isPnCanonicalOwnerWrite,registryOwnerCommand} from './owner-transport.mjs';

const SUPABASE_URL='https://iiuearxdsbilcpsfzhyp.supabase.co';
const REDIRECT='https://dohpattani.github.io/pn-weekly/';
function publicKey(key){
 if(typeof key!=='string')return false;
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 try{return JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}
 catch{return false;}
}

/** Use only the public Auth capability; new-account sign-in is a separate opt-in from owner access. */
export async function verifyPnOAuthProviders({network,projectKey,verifiedLineProvider=null,ownerLinking=false,directSocialSignIn=false}){
 const disabled=()=>({google:false,facebook:false,line:false});
 if(typeof network!=='function'||!publicKey(projectKey))return disabled();
 try{
  const response=await network(SUPABASE_URL+'/auth/v1/settings',{
   method:'GET',headers:{apikey:projectKey,accept:'application/json'},cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000),
  });
  if(!response?.ok)return disabled();
  const settings=await response.json();
  if(ownerLinking===true)return {google:settings?.external?.google===true,facebook:settings?.external?.facebook===true};
  if(directSocialSignIn===true)return {google:settings?.external?.google===true,facebook:settings?.external?.facebook===true,
   line:verifiedLineProvider==='custom:line'&&settings?.external?.['custom:line']!==false};
  if(settings?.disable_signup!==true)return disabled();
  return {google:settings.external?.google===true,facebook:settings.external?.facebook===true,
   line:verifiedLineProvider==='custom:line'&&settings.external?.['custom:line']!==false};
 }catch{return disabled();}
}

/** Treat a callback as a UI hint only; it never grants access. */
function isPnOwnerCallback(location){
 try{
  const current=new URL(location.href),target=new URL(REDIRECT);
  if(current.origin!==target.origin||current.pathname!==target.pathname)return false;
  const fragment=new URLSearchParams(current.hash.slice(1));
  return ['code','error','error_code'].some(key=>current.searchParams.has(key)||fragment.has(key));
 }catch{return false;}
}

// Unmounted until the staged site and scoped backend are qualified together.
// This module owns one SDK session and all owner paths reuse that session.
export function startPnOwnerRuntime({enabled=false,projectUrl,projectKey,createClient,root,storage,legacyRequest,onOwnerState,loginTrigger,loginDialog,profileHost,profileLoginTrigger,profileAuthDialog,verifiedLineProvider=null,allowIdentityLinking=false,directSocialSignIn=false,network=fetch}){
 if(enabled!==true)return {active:false,request:legacyRequest,registryRequest:null,ledgerRequest:null,dispose(){}};
 if(projectUrl!==SUPABASE_URL||!publicKey(projectKey)||typeof createClient!=='function'||!root||!storage)
  throw Error('Invalid PN owner runtime configuration');
 const callback=isPnOwnerCallback(root.ownerDocument.defaultView?.location);
 const client=createClient(SUPABASE_URL,projectKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage,storageKey:'pn-weekly-site-owner'}});
 const session=createPnOwnerSession({client,redirectTo:REDIRECT,verifiedLineProvider,checkOAuthProviders:()=>verifyPnOAuthProviders({network,projectKey,verifiedLineProvider,directSocialSignIn}),checkLinkProviders:()=>allowIdentityLinking===true?verifyPnOAuthProviders({network,projectKey,ownerLinking:true}):{}});
 const send=createPnOwnerTransport({enabled:true,client,legacyRequest});
 let allowed=false, disposed=false;
 const chooser=loginTrigger&&loginDialog?bindPnOwnerLoginDialog({trigger:loginTrigger,dialog:loginDialog,openOnStart:callback}):null;
 const panel=mountPnOwnerPanel({
  root,session,callback,directSocialSignIn,allowIdentityLinking:allowIdentityLinking===true,
  watchAuth(fn){const {data}=client.auth.onAuthStateChange(fn);return ()=>data.subscription.unsubscribe();},
  onOwnerState(ok){allowed=ok===true;chooser?.showOwnerState(allowed);onOwnerState?.(allowed);},
 });
 const profile=profileHost&&profileLoginTrigger?mountPnSelfProfile({client,session,host:profileHost,
  loginTrigger:profileLoginTrigger,authDialog:profileAuthDialog,canLink:()=>allowed&&allowIdentityLinking===true}):null;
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
  dispose(){disposed=true;allowed=false;chooser?.dispose();profile?.dispose();panel.dispose();},
 };
}
