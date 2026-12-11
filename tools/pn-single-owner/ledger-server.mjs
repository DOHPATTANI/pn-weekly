import {createPnOwnerLedgerBridge} from './ledger-bridge.mjs';
import {createEdgeCsvHandler} from '../pn-csv-review/pn-owner-csv-edge.mjs';

const REF='iiuearxdsbilcpsfzhyp', ORIGIN='https://dohpattani.github.io';
const URL_BASE='https://'+REF+'.supabase.co';
const RPCS=new Set(['pn2_site_owner_ledger_lease','pn2_owner_csv_authorize','pn2_owner_csv_snapshot','pn2_owner_csv_issue_review','pn2_owner_csv_apply_review']);
function claims(token){
 try{
  const part=token.split('.')[1];
  const raw=atob(part.replace(/-/g,'+').replace(/_/g,'/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,x=>x.charCodeAt(0))));
 }catch{return null;}
}

export function createPnOwnerLedgerServer({enabled=false,projectUrl,publishableKey,serviceKey,bridgeKey,transport=fetch}) {
 if(enabled!==true)return ()=>new Response(null,{status:404});
 if(projectUrl!==URL_BASE||!publishableKey||!serviceKey||publishableKey===serviceKey)
  throw Error('Invalid PN ledger server binding');

 async function rpc(name,args){
  if(!RPCS.has(name))throw Error('Unexpected PN ledger action');
  const r=await transport(URL_BASE+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:serviceKey,authorization:'Bearer '+serviceKey,'content-type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('PN ledger RPC unavailable');
  return r.json();
 }
 const legacyIntake=createEdgeCsvHandler({projectRef:REF,origin:ORIGIN,rpc});
 return createPnOwnerLedgerBridge({origin:ORIGIN,serverKey:bridgeKey,legacyIntake,
  async verifyOwner(token){
   // Claims are not trusted until this exact scoped Auth server verifies
   // the same bearer. The SQL lease then checks current ownership/session.
   const response=await transport(URL_BASE+'/auth/v1/user',{headers:{apikey:publishableKey,authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!response.ok)return null;
   const user=await response.json();
   const c=claims(token);
   if(!user?.email_confirmed_at||user.is_anonymous===true||!c||c.sub!==user.id||
      c.iss!==URL_BASE+'/auth/v1'||typeof c.session_id!=='string')return null;
   return {uid:user.id,sessionId:c.session_id};
  },
  ensureScopedInvite:({uid,sessionId,digest})=>rpc('pn2_site_owner_ledger_lease',{p_owner:uid,p_session:sessionId,p_digest:digest}),
 });
}
