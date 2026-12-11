// A local rehearsal for the owner UI. No real SDK or network is used;
// production builds never copy files from this directory.
import {startPnOwnerRuntime} from './owner-runtime.mjs';
const fixture = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
if (!fixture) throw Error('Local synthetic staging only');

const projectUrl = 'https://iiuearxdsbilcpsfzhyp.supabase.co';
const at = id => document.getElementById(id);
const fakeToken = 'synthetic-session';
const result = at('result');
let state = false, requested = false;
let notify = () => {};
const buttons = ['weekly', 'register', 'ledger'].map(at);

const runtime = startPnOwnerRuntime({
 enabled:true, projectUrl, projectKey:'sb_publishable_fixture', root:at('owner'), storage:sessionStorage,
 legacyRequest:async () => {throw Error('Fixture must not use a legacy writer');},
 onOwnerState(ok){for (const button of buttons) button.disabled=!ok;},
 createClient(url,key,{auth:{flowType,storageKey}}){
  if (url!==projectUrl || key!=='sb_publishable_fixture' || flowType!=='pkce' || storageKey!=='pn-weekly-site-owner')
   throw Error('Unexpected fixture client settings');
  return {
   auth:{
    async getSession(){return {data:{session:state?{access_token:fakeToken}:null}};},
    onAuthStateChange(cb){notify=cb;return {data:{subscription:{unsubscribe(){notify=()=>{};}}}};},
    async signInWithOtp({email,options}){
     if (email!=='owner@example.invalid' || options.shouldCreateUser!==false ||
         options.emailRedirectTo!=='https://dohpattani.github.io/pn-weekly/') return {error:Error('Fixture only')};
     requested=true;at('verify').disabled=false;return {error:null};
    },
    async signOut(){state=false;notify('SIGNED_OUT',null);return {error:null};},
   },
   async rpc(action,args){
    if (action==='pn2_site_owner_access') return {data:state};
    if (state && action==='pn2_site_owner_write' && args.p_arguments.id==='fixture-001')
     return {data:args.p_action};
    throw Error('Unexpected synthetic request');
   },
  };
 },
 async network(url,params){
  if (!state || url!==projectUrl+'/functions/v1/pn-owner-site-ledger/roadnet/csv/review' ||
      params.headers.authorization!=='Bearer '+fakeToken || JSON.parse(params.body).id!=='fixture-001')
   return new Response(null,{status:403});
  return Response.json({status:'reviewed'});
 },
});
at('verify').addEventListener('click',()=>{
 if (!requested) return;
 state=true;requested=false;at('verify').disabled=true;notify('SIGNED_IN',{access_token:fakeToken});
});
const key = {id:'fixture-001'};
at('weekly').addEventListener('click', async()=>{result.textContent=await runtime.request('pn2_save_entry',key);});
at('register').addEventListener('click', async()=>{result.textContent=await runtime.request('pn2_highway_upsert_route',key);});
at('ledger').addEventListener('click', async()=>{result.textContent=(await runtime.ledgerRequest('review',key)).status;});
