import {startPnOwnerRuntime} from './owner-runtime.mjs';
import {isPnCanonicalOwnerWrite} from './owner-transport.mjs';

const projectUrl='https://iiuearxdsbilcpsfzhyp.supabase.co';
const token='preview-owner-session';
const registryActions=Object.freeze({route:'pn2_highway_upsert_route',section:'pn2_highway_upsert_control_section',active:'pn2_highway_toggle_active'});
const approved=new Set(['pn2_save_entry',...Object.values(registryActions)]);

/** The ONLY SDK available to this preview is a synthetic stand-in. */
export function createOwnerPreviewBridge({hostname,root,storage,onOwnerState}){
 if(!['127.0.0.1','localhost'].includes(hostname)||!root)
  throw Error('Owner preview only runs on loopback');
 const doc=root.ownerDocument;
 const status=doc.createElement('output');status.setAttribute('aria-live','polite');status.textContent='ยังไม่ยืนยันบัญชี';
 const confirm=doc.createElement('button');confirm.type='button';confirm.textContent='จำลองเปิดลิงก์อีเมล';confirm.disabled=true;
 const actionBar=doc.createElement('div');
 root.append(confirm,actionBar,status);
 let signed=false, sent=false, authChanged=()=>{}, lastOwner=false;
 const actions=[];
 const runtime=startPnOwnerRuntime({
  enabled:true,projectUrl,projectKey:'sb_publishable_fixture',root,storage,
  createClient(){
   return {
    auth:{
     async getSession(){return {data:{session:signed?{access_token:token}:null}};},
     onAuthStateChange(fn){authChanged=fn;return {data:{subscription:{unsubscribe(){authChanged=()=>{};}}}};},
     async signInWithOtp({email,options}){
      if(email!=='owner@example.invalid'||options.shouldCreateUser!==false) return {error:Error('Synthetic test only')};
      sent=true;confirm.disabled=false;return {error:null};
     },
     async signOut(){signed=false;authChanged('SIGNED_OUT',null);return {error:null};}
    },
    async rpc(name,payload){
     if(name==='pn2_site_owner_access')return {data:signed};
     if(!signed||name!=='pn2_site_owner_write'||!approved.has(payload.p_action))throw Error('Unexpected preview write');
     const args=payload.p_arguments;
     if(payload.p_action===registryActions.route&&args?.payload?.routeCode!=='0042' ||
        payload.p_action===registryActions.section&&args?.payload?.sectionCode!=='0201' ||
        payload.p_action===registryActions.active&&(args?.entity_kind!=='route'||args?.target_id!=='preview-route'||args?.next_active!==false)) throw Error('Unexpected registry sample payload');
     return {data:{saved:payload.p_action}};
    }
   };
  },
  legacyRequest(){throw Error('Preview must not fall back to a legacy writer');},
  async network(url,params){
   if(!signed||!url.endsWith('/roadnet/csv/review')||params.headers.authorization!=='Bearer '+token)
    return new Response(null,{status:403});
   return Response.json({saved:'บัญชีผิวทาง: ตรวจตัวอย่างแล้ว'});
  },
  onOwnerState(ok){status.textContent=ok?'ยืนยันบัญชีสมมุติแล้ว':'ยังไม่ยืนยันบัญชี';for(const button of actions)button.disabled=!ok;if(ok!==lastOwner){lastOwner=ok;onOwnerState?.(ok);}}
 });
 confirm.addEventListener('click',()=>{
  if(!sent)return;sent=false;signed=true;confirm.disabled=true;authChanged('SIGNED_IN',{access_token:token});
 });
 return {
  canManage(){return runtime.active;},
  route(name,body){return isPnCanonicalOwnerWrite(name)?runtime.request(name,body):undefined;},
  ledger(action,body){return runtime.ledgerRequest(action,body);},
  registry(kind,value){
   if(!Object.hasOwn(registryActions,kind))throw Error('Unexpected registry action');
   return runtime.request(registryActions[kind],kind==='active'?value:{payload:value});
  },
  setSampleActions(entries){
   if(actions.length)throw Error('Preview samples already bound');
   for(const [label,execute] of entries){
    const button=doc.createElement('button');button.type='button';button.textContent=label;button.disabled=!runtime.active;
    button.addEventListener('click',async()=>{
     try{status.textContent=(await execute()).saved;}catch(error){status.textContent=error.message;}
    });
    actions.push(button);actionBar.append(button);
   }
  }
 };
}
